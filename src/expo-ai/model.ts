import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { AppState, Platform } from "react-native";
import type { ModelAvailability } from "expo-ai";
import { getExpoAI } from "./availability";
import { MAX_BACKGROUND_RETRIES, errorCode, waitForForeground } from "./foreground";

export type ExpoAITranslationModelStatus =
  | "checking"
  | "available"
  | "downloadable"
  | "downloading"
  | "not-ready"
  | "unavailable"
  | "error";

export interface ExpoAITranslationModelOptions {
  /**
   * How long a download may go without reporting progress before `status`
   * becomes `"error"` and a retry is offered, in milliseconds. Defaults to 60 000.
   */
  stallTimeoutMs?: number;
}

export interface ExpoAITranslationModel {
  status: ExpoAITranslationModelStatus;
  /** Downloaded fraction from 0 to 1, while `status` is `"downloading"`. `null` when unknown. */
  progress: number | null;
  /** Why the download (or the check) failed, while `status` is `"error"`. */
  error: { code: string; message: string } | null;
  /** expo-ai's reason, while `status` is `"unavailable"`, e.g. `"unsupported-device"`. */
  reason: string | null;
  /** Whether `download()` does anything right now: show a download or retry button. */
  canDownload: boolean;
  /** Starts the model download, or retries it. Does nothing unless `canDownload` is true. */
  download: () => void;
}

type State = Omit<ExpoAITranslationModel, "download">;
type ModelError = NonNullable<State["error"]>;

/** One `prepareAsync` call. */
interface Attempt {
  controller: AbortController;
  timer: ReturnType<typeof setTimeout> | undefined;
  /** No progress for `stallTimeoutMs`. Still running until it settles or is retried. */
  stalled: boolean;
}

type Prepare = (options: {
  allowDownload: true;
  signal: AbortSignal;
  onProgress: (progress: number | null) => void;
}) => Promise<ModelAvailability>;

const DEFAULT_STALL_TIMEOUT_MS = 60_000;

// There is one system model, so there is one state for the whole app: a
// download keeps going when the screen that started it is closed.
const INITIAL: State = { status: "checking", progress: null, error: null, reason: null, canDownload: false };

let state = INITIAL;
let attempt: Attempt | null = null;
/** The error on show came from a download, so a re-check doesn't clear it. */
let downloadFailed = false;
/** Only the answer to the newest availability check counts. */
let checkId = 0;
/** Goes up each time the model becomes available. The language picker re-checks on it. */
let revision = 0;
let watchers = 0;
let appStateSubscription: { remove: () => void } | null = null;
const listeners = new Set<() => void>();

/** Android downloads through ML Kit, browsers through the Prompt API. Apple's system downloads by itself. */
function canTriggerDownloads(): boolean {
  return Platform.OS === "android" || Platform.OS === "web";
}

function getPrepare(): Prepare | null {
  if (!canTriggerDownloads()) return null;
  const prepare = (getExpoAI() as { prepareAsync?: unknown } | null)?.prepareAsync;
  return typeof prepare === "function" ? (prepare as Prepare) : null;
}

function setState(
  status: ExpoAITranslationModelStatus,
  details: { progress?: number | null; error?: ModelError; reason?: string } = {}
): void {
  const running = attempt !== null && !attempt.stalled;
  const next: State = {
    status,
    progress: details.progress ?? null,
    error: details.error ?? null,
    reason: details.reason ?? null,
    canDownload:
      !running &&
      (status === "downloadable" || status === "downloading" || status === "error") &&
      getPrepare() !== null,
  };
  if (
    next.status === state.status &&
    next.progress === state.progress &&
    next.error?.code === state.error?.code &&
    next.error?.message === state.error?.message &&
    next.reason === state.reason &&
    next.canDownload === state.canDownload
  ) {
    return;
  }
  if (status !== "error") downloadFailed = false;
  if (status === "available" && state.status !== "available") revision++;
  state = next;
  listeners.forEach((listener) => listener());
}

function toError(error: unknown, fallbackCode: string): ModelError {
  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown };
  return {
    code: typeof code === "string" ? code : fallbackCode,
    message: typeof message === "string" ? message : String(error),
  };
}

function endAttempt(): void {
  if (!attempt) return;
  clearTimeout(attempt.timer);
  attempt = null;
  // A check that is still out was asked before this, so its answer is old.
  checkId++;
}

/** Reads the model's status. Never starts a download. */
async function check(): Promise<void> {
  const id = ++checkId;
  const ai = getExpoAI();
  if (!ai) return setState("unavailable", { reason: "module-unavailable" });

  let availability: ModelAvailability;
  try {
    availability = await ai.getAvailabilityAsync({});
  } catch (error) {
    // A check that fails later on says nothing new; keep the last answer.
    if (id === checkId && state.status === "checking") {
      setState("error", { error: toError(error, "ERR_AVAILABILITY_FAILED") });
    }
    return;
  }
  if (id !== checkId) return;

  if (availability.status === "available") {
    endAttempt();
    return setState("available");
  }
  // While a download is running, it decides what the status is.
  if (attempt && !attempt.stalled) return;
  if (availability.status === "unavailable") {
    const stalled = attempt;
    endAttempt();
    stalled?.controller.abort();
    return setState("unavailable", { reason: availability.reason });
  }
  if (state.status === "error" && downloadFailed) return;
  if (availability.status === "downloadable" && !canTriggerDownloads()) return setState("not-ready");
  setState(availability.status, { progress: availability.progress });
}

function failDownload(error: ModelError): void {
  setState("error", { error });
  downloadFailed = true;
}

/**
 * Starts a `prepareAsync` call, cancelling a stalled one. Not gated on
 * `canDownload`: the state may still be "checking" when a picked language
 * starts the download.
 */
function begin(stallTimeoutMs: number): void {
  const prepare = getPrepare();
  if (!prepare) return;

  const stalled = attempt;
  endAttempt();
  stalled?.controller.abort();

  const current: Attempt = { controller: new AbortController(), timer: undefined, stalled: false };
  attempt = current;
  let backgroundRetries = 0;

  // A stalled download isn't cancelled: it may only have stopped reporting, and
  // late progress or a late finish still counts. A retry cancels it.
  const restartStallTimer = () => {
    clearTimeout(current.timer);
    current.timer = setTimeout(() => {
      current.stalled = true;
      failDownload({
        code: "ERR_DOWNLOAD_STALLED",
        message: `The model download has made no progress for ${Math.round(stallTimeoutMs / 1000)} seconds.`,
      });
    }, stallTimeoutMs);
  };

  const run = () => {
    // The executor turns a synchronous throw into a rejection
    new Promise<ModelAvailability>((resolve) =>
      resolve(
        prepare({
          allowDownload: true,
          signal: current.controller.signal,
          onProgress: (progress) => {
            if (attempt !== current) return;
            current.stalled = false;
            backgroundRetries = 0;
            restartStallTimer();
            setState("downloading", { progress });
          },
        })
      )
    ).then(
      (result) => {
        if (attempt !== current) return;
        endAttempt();
        if (result.status === "available") return setState("available");
        if (result.status === "unavailable") return setState("unavailable", { reason: result.reason });
        failDownload({
          code: "ERR_DOWNLOAD_INCOMPLETE",
          message: `The download ended, but the on-device model is still ${result.status}.`,
        });
      },
      (error) => {
        if (attempt !== current) return;
        // Leaving the app cancels the download. It goes on when the app comes
        // back: calling prepareAsync again re-attaches to ML Kit's download.
        if (errorCode(error) === "ERR_APP_BACKGROUND" && backgroundRetries < MAX_BACKGROUND_RETRIES) {
          backgroundRetries++;
          clearTimeout(current.timer);
          waitForForeground().then(() => {
            if (attempt !== current) return;
            current.controller = new AbortController();
            restartStallTimer();
            run();
          });
          return;
        }
        endAttempt();
        failDownload(toError(error, "ERR_DOWNLOAD_FAILED"));
      }
    );
  };

  restartStallTimer();
  setState("downloading");
  run();
}

/** The manual download behind `download()`, offered only while `canDownload` is true. */
function download(stallTimeoutMs: number): void {
  if (!getPrepare() || !state.canDownload) return;
  begin(stallTimeoutMs);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getState = () => state;
const getRevision = () => revision;

/**
 * Checks the model now and whenever the app comes back to the foreground.
 * @internal
 */
export function watch(): () => void {
  if (watchers++ === 0) {
    appStateSubscription = AppState.addEventListener("change", (next) => {
      if (next === "active") check();
    });
  }
  check();
  return () => {
    if (--watchers === 0) {
      appStateSubscription?.remove();
      appStateSubscription = null;
    }
  };
}

/** Whether this platform and expo-ai can download the model from the app. @internal */
export function canPrepareModel(): boolean {
  return getPrepare() !== null;
}

/** Starts the download for a picked language, unless one is already running. @internal */
export function startModelDownload(): void {
  if (attempt === null) begin(DEFAULT_STALL_TIMEOUT_MS);
}

/** Whether a download is running, stalled ones included. @internal */
export function isModelDownloadRunning(): boolean {
  return attempt !== null;
}

/** Whether the running download has made no progress for a while. @internal */
export function isModelDownloadStalled(): boolean {
  return attempt?.stalled === true;
}

/** Cancels a stalled download and starts a new one, or starts one after a failure. @internal */
export function retryModelDownload(): void {
  download(DEFAULT_STALL_TIMEOUT_MS);
}

/**
 * Settles when the running download does: resolves once the model is available
 * or unavailable, rejects with the download's error. Keeps waiting while the
 * download is stalled, since late progress or a retry may still finish it.
 * @internal
 */
export function waitForModelDownload(): Promise<"available" | "unavailable"> {
  return new Promise((resolve, reject) => {
    let unsubscribe: () => void = () => {};
    let settled = false;
    const settle = () => {
      if (settled) return;
      if (state.status === "available" || state.status === "unavailable") {
        settled = true;
        unsubscribe();
        resolve(state.status);
      } else if (attempt === null) {
        settled = true;
        unsubscribe();
        const error = state.error ?? { code: "ERR_DOWNLOAD_FAILED", message: "The model download ended." };
        reject(Object.assign(new Error(error.message), { code: error.code }));
      }
    };
    unsubscribe = subscribe(settle);
    settle();
  });
}

/** Calls `listener` each time the model becomes available. @internal */
export function subscribeModelRevision(listener: () => void): () => void {
  let seen = revision;
  return subscribe(() => {
    if (revision === seen) return;
    seen = revision;
    listener();
  });
}

/** @internal */
export function useModelState(): Omit<ExpoAITranslationModel, "download"> {
  return useSyncExternalStore(subscribe, getState, getState);
}

/**
 * A number that changes each time the model becomes available.
 * @internal
 */
export function useModelRevision(): number {
  return useSyncExternalStore(subscribe, getRevision, getRevision);
}

/** For tests, which share this module's state. @internal */
export function resetExpoAITranslationModel(): void {
  clearTimeout(attempt?.timer);
  state = INITIAL;
  attempt = null;
  downloadFailed = false;
  checkId++;
  revision = 0;
  watchers = 0;
  appStateSubscription = null;
  listeners.clear();
}

/**
 * The state of the phone's translation model, and the function that downloads
 * it. On a new Android phone the model may not be downloaded yet.
 *
 * On Android a download also starts when the user picks an AI language (see
 * `autoDownload`), never on launch. `download()` starts one from your own
 * button. Once the model is ready, `useExpoAITranslationLocales` lists its
 * languages without being remounted.
 *
 * All components share one state. The `stallTimeoutMs` of the hook whose
 * `download()` is called applies to that download.
 *
 * @example
 * const model = useExpoAITranslationModel();
 *
 * {model.canDownload && (
 *   <Button
 *     title={model.status === "error" ? "Try again" : "Download more languages"}
 *     onPress={model.download}
 *   />
 * )}
 */
export function useExpoAITranslationModel(
  options: ExpoAITranslationModelOptions = {}
): ExpoAITranslationModel {
  const stallTimeoutMs = options.stallTimeoutMs ?? DEFAULT_STALL_TIMEOUT_MS;
  const snapshot = useSyncExternalStore(subscribe, getState, getState);
  useEffect(watch, []);
  const start = useCallback(() => download(stallTimeoutMs), [stallTimeoutMs]);
  return useMemo(() => ({ ...snapshot, download: start }), [snapshot, start]);
}
