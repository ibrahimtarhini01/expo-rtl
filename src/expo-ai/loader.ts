import { Platform } from "react-native";
import type { ModelAvailability } from "expo-ai";
import { attachLoaderController, type LoaderController } from "../i18n/loaderController";
import type { TranslationMap } from "../i18n/types";
import { getExpoAI, getExpoAITranslationAvailability, languageRequirements } from "./availability";
import { cacheKey, readCache, writeCache } from "./cache";
import { MAX_BACKGROUND_RETRIES, errorCode, inForeground, waitForForeground } from "./foreground";
import {
  canPrepareModel,
  isModelDownloadRunning,
  isModelDownloadStalled,
  retryModelDownload,
  startModelDownload,
  subscribeModelRevision,
  waitForModelDownload,
} from "./model";
import { languageName } from "./languageName";
import { isAILocale, type ExpoAITranslationOptions } from "./options";
import {
  buildEntries,
  buildMap,
  chunkEntries,
  hashTranslations,
  isMostlyCopied,
  isValidTranslation,
  type Entry,
} from "./strings";

const languageOf = (locale: string) => locale.toLowerCase().split(/[-_]/)[0];

const DEFAULT_CHUNK_SIZE = 30;
const DEFAULT_CHUNK_CHARS = 2000;
const DEFAULT_TIMEOUT_MS = 120_000;

// The system model is shared, and Apple rejects overlapping requests. One queue
// for the whole app, held per request so a newly picked language isn't stuck
// behind the rest of the previous one.
let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(run: () => Promise<T>): Promise<T> {
  const result = queue.then(run);
  queue = result.catch(() => {});
  return result;
}

function buildInstructions(locale: string, options: ExpoAITranslationOptions): string {
  const lines = [
    `Translate the user interface text of a mobile app from ${languageName(options.baseLocale)} into ${languageName(locale)} (${locale}).`,
    "The input is a JSON object. Translate each value and return it under the same key.",
    "Copy placeholders such as {{name}} or {{count}} exactly as written. Never translate, rename or add them.",
    "Keep line breaks, emoji and brand names. Keep labels and buttons short.",
  ];
  // Apple's model ends Japanese strings with 」 and then writes on inside the string.
  if (Platform.OS !== "android") {
    lines.push('Close every value with a plain double quote ("), whatever quotation marks the language uses.');
  }
  if (options.context) lines.push(`About the app: ${options.context}`);
  return lines.join("\n");
}

/**
 * The names the strings of one request go by. Padded to the same length: on iOS
 * expo-ai sorts a schema's properties by name, and `s10` sorts before `s2`. The
 * model would then be asked for the strings in another order than it reads them,
 * and write some under the wrong name.
 */
function chunkKeys(chunk: Entry[]): string[] {
  const width = String(chunk.length - 1).length;
  return chunk.map((_, i) => `s${String(i).padStart(width, "0")}`);
}

/**
 * Apple's model has to be told the task here too. Given only the JSON object, it
 * copies the object back in the base language, whatever the instructions say.
 * Gemini Nano translates the bare object, so its request stays as it was tested.
 */
function buildPrompt(input: Record<string, string>, locale: string, baseLocale: string): string {
  const json = JSON.stringify(input);
  if (Platform.OS === "android") return json;
  return `Translate every value of this JSON object from ${languageName(baseLocale)} into ${languageName(locale)}:\n${json}`;
}

/**
 * The most a reply may take on iOS, in tokens. Apple's model sometimes doesn't
 * stop, and holds up every later request until the deadline. A reply needs less
 * than half a token per character of its input. One that is cut off is either
 * missing strings (ERR_RESPONSE_INVALID) or has one that fails validation.
 * Browsers reject the option, and Android was tested without it.
 */
function outputLimit(input: Record<string, string>): { maximumOutputTokens?: number } {
  return Platform.OS === "ios" ? { maximumOutputTokens: Math.max(200, JSON.stringify(input).length) } : {};
}

type Generate = (
  input: string,
  options: {
    instructions: string;
    schema: unknown;
    timeoutMs: number;
    maximumOutputTokens?: number;
    outputLanguage?: string;
  }
) => Promise<{ value: unknown }>;

async function requestChunk(
  chunk: Entry[],
  locale: string,
  options: ExpoAITranslationOptions
): Promise<unknown[]> {
  const ai = getExpoAI();
  if (!ai) throw new Error("[expo-rtl] expo-ai is not installed.");

  const keys = chunkKeys(chunk);
  const input: Record<string, string> = {};
  const properties: Record<string, { type: "string"; description?: string }> = {};
  chunk.forEach((entry, i) => {
    input[keys[i]] = entry.text;
    properties[keys[i]] = entry.description
      ? { type: "string", description: entry.description }
      : { type: "string" };
  });

  const generate = ai.generateAsync as unknown as Generate;
  const result = await enqueue(() =>
    generate(buildPrompt(input, locale, options.baseLocale), {
      ...languageRequirements(locale),
      ...outputLimit(input),
      instructions: buildInstructions(locale, options),
      schema: {
        type: "object",
        properties,
        required: keys,
        additionalProperties: false,
      },
      timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    })
  );
  const values = result.value as Record<string, unknown>;
  return keys.map((key) => values[key]);
}

/**
 * Creates a `loadTranslations` function for `RTLProvider` that translates
 * `baseTranslations` with the device's own language model (`expo-ai`).
 *
 * Create it once, at module scope, and pass it to `loadTranslations` as is:
 * `RTLProvider` restarts loading whenever the function's identity changes, and
 * a wrapper hides what it needs to know which language the user picked.
 *
 * On Android, when the user picks a language while the model is downloadable,
 * the model is downloaded first (unless `autoDownload` is false). A language
 * restored on launch never starts a download.
 *
 * The returned function resolves to `{}` when the locale can't be translated on
 * this device (so the fallback language shows), and rejects when it can't be
 * translated *yet* (model not downloaded, rate limited, …), so it is retried the
 * next time the locale is picked.
 *
 * @example
 * const loadTranslations = createExpoAITranslationLoader({
 *   baseLocale: "en",
 *   baseTranslations: en,
 *   locales: ["fr", "de", "es"],
 * });
 *
 * <RTLProvider fallbackLocale="en" loadTranslations={loadTranslations}>
 */
export function createExpoAITranslationLoader(
  options: ExpoAITranslationOptions
): (locale: string) => Promise<TranslationMap> {
  const { baseLocale, baseTranslations } = options;
  const useCache = options.cache ?? true;
  const baseHash = hashTranslations(baseTranslations);
  const running = new Map<string, Promise<TranslationMap>>();
  const finished = new Map<string, TranslationMap>();
  /** The newest job's state per locale. Each object is replaced, never changed. */
  const jobs = new Map<string, ExpoAIJob>();
  /** Which job may write `jobs[locale]`. */
  const owners = new Map<string, object>();
  /** Locales the user picked, so their job may start the model download. */
  const grants = new Set<string>();
  const listeners = new Set<() => void>();

  const checkAvailability = (locale: string): Promise<ModelAvailability> =>
    inForeground(() => getExpoAITranslationAvailability(locale));

  async function translateLocale(locale: string, setJob: (job: ExpoAIJob) => void): Promise<TranslationMap> {
    setJob({ phase: "checking" });
    const entries = buildEntries(baseTranslations, locale);
    const key = cacheKey(locale, baseHash);
    const saved = useCache ? await readCache(key) : null;
    const strings: Record<string, string> = { ...saved?.strings };
    const dropped = new Set(saved?.dropped);

    const finish = () => {
      const map = buildMap(entries, strings);
      finished.set(locale, map);
      setJob({ phase: "done", map });
      return map;
    };
    if (saved?.done) return finish();

    let availability = await checkAvailability(locale);
    if (availability.status !== "available" && availability.status !== "unavailable") {
      // Only a picked language may start a download, never a restored one.
      const picked = grants.delete(locale);
      const autoDownload = Platform.OS === "android" && options.autoDownload !== false && canPrepareModel();
      if (
        isModelDownloadRunning() ||
        (autoDownload && (availability.status === "downloading" || (availability.status === "downloadable" && picked)))
      ) {
        startModelDownload();
        setJob({ phase: "downloading" });
        await waitForModelDownload();
        availability = await checkAvailability(locale);
      } else {
        setJob({ phase: autoDownload && availability.status === "downloadable" ? "error" : "unavailable" });
        throw new Error(`[expo-rtl] The on-device model is ${availability.status}; "${locale}" can't be translated yet.`);
      }
    }
    if (availability.status === "unavailable") {
      setJob({ phase: "unavailable" });
      return {};
    }
    if (availability.status !== "available") {
      throw new Error(`[expo-rtl] The on-device model is ${availability.status}; "${locale}" can't be translated yet.`);
    }

    const translatable = entries.filter((entry) => entry.text.trim() !== "");
    const save = (done: boolean) =>
      useCache ? writeCache(key, { done, strings, dropped: Array.from(dropped) }) : Promise.resolve();

    const reportProgress = () => {
      const handled = translatable.filter((e) => e.id in strings || dropped.has(e.id)).length;
      setJob({ phase: "translating", handled, total: translatable.length });
      try {
        options.onProgress?.(locale, handled, translatable.length);
      } catch (error) {
        if (__DEV__) console.warn("[expo-rtl] onProgress threw:", error);
      }
    };
    setJob({
      phase: "translating",
      handled: translatable.filter((e) => e.id in strings || dropped.has(e.id)).length,
      total: translatable.length,
    });

    // Whether a failure is about these particular strings, so that asking for
    // fewer of them at a time can get past it.
    const isAboutTheStrings = async (code: string | undefined) => {
      switch (code) {
        case "ERR_CONTEXT_WINDOW_EXCEEDED":
        case "ERR_MODEL_REFUSAL":
        case "ERR_RESPONSE_INVALID":
        case "ERR_VALIDATION_RETRIES_EXHAUSTED":
          return true;
        case "ERR_UNSUPPORTED_LANGUAGE":
          // Also raised for source text in a script the model doesn't read,
          // such as a language name written in Arabic.
          return (await checkAvailability(locale)).status === "available";
        default:
          return false;
      }
    };

    // From en into en-GB, most strings are right as they are.
    const sameLanguage = languageOf(locale) === languageOf(baseLocale);

    /** `again` is set when `chunk` holds strings whose first translation was rejected. */
    const translateChunk = async (chunk: Entry[], again = false, backgroundRetries = 0): Promise<void> => {
      const inHalves = async () => {
        const middle = Math.ceil(chunk.length / 2);
        await translateChunk(chunk.slice(0, middle), again);
        await translateChunk(chunk.slice(middle), again);
      };

      let values: unknown[];
      try {
        values = await requestChunk(chunk, locale, options);
      } catch (error) {
        const code = errorCode(error);
        if (code === "ERR_APP_BACKGROUND" && backgroundRetries < MAX_BACKGROUND_RETRIES) {
          await waitForForeground();
          return translateChunk(chunk, again, backgroundRetries + 1);
        }
        const aboutTheStrings = await isAboutTheStrings(code);
        if (chunk.length > 1 && (aboutTheStrings || code === "ERR_TIMEOUT")) {
          return inHalves();
        }
        if (!aboutTheStrings) throw error;
        dropped.add(chunk[0].id);
        await save(false);
        reportProgress();
        return;
      }

      // The model copied its input instead of translating it. Don't save that as
      // a translation: ask for fewer strings, and give up on those still copied.
      const copied = !sameLanguage && isMostlyCopied(chunk, values);
      if (copied && chunk.length > 1) return inHalves();

      const rejected: Entry[] = [];
      chunk.forEach((entry, i) => {
        const value = values[i];
        if (!copied && isValidTranslation(value, entry)) strings[entry.id] = value;
        else rejected.push(entry);
      });
      // A broken placeholder is often right the second time.
      const askAgain = rejected.length > 0 && !copied && !again;
      if (!askAgain) rejected.forEach((entry) => dropped.add(entry.id));
      await save(false);
      reportProgress();
      if (askAgain) await translateChunk(rejected, true);
    };

    const remaining = translatable.filter((e) => !(e.id in strings) && !dropped.has(e.id));
    const contextTokens = availability.capabilities.contextTokens;
    const chunks = chunkEntries(
      remaining,
      Math.max(1, options.chunkSize ?? DEFAULT_CHUNK_SIZE),
      contextTokens ? Math.floor(contextTokens / 2) : DEFAULT_CHUNK_CHARS
    );
    for (const chunk of chunks) await translateChunk(chunk);

    if (translatable.length > 0 && !translatable.some((e) => e.id in strings)) {
      // Nothing usable came back. Don't record the language as translated.
      dropped.clear();
      await save(false);
      throw new Error(`[expo-rtl] The on-device model couldn't translate any string into "${locale}".`);
    }

    await save(true);
    return finish();
  }

  /** The first of `locale`'s tags (fr-FR, then fr) that this loader translates, or null. */
  const target = (locale: string): string | null => {
    const parts = locale.split("-");
    for (let n = parts.length; n > 0; n--) {
      const tag = parts.slice(0, n).join("-");
      if (tag === baseLocale || options.bundledLocales?.includes(tag)) return null;
      if (options.locales.includes(tag)) return tag;
    }
    return null;
  };

  const loader = (locale: string): Promise<TranslationMap> => {
    if (locale === baseLocale) return Promise.resolve(baseTranslations);
    if (!isAILocale(locale, options)) return Promise.resolve({});

    const ready = finished.get(locale);
    if (ready) return Promise.resolve(ready);

    let job = running.get(locale);
    if (!job) {
      const owner = {};
      owners.set(locale, owner);
      const setJob = (next: ExpoAIJob) => {
        if (owners.get(locale) !== owner) return;
        jobs.set(locale, next);
        listeners.forEach((listener) => listener());
      };
      job = translateLocale(locale, setJob)
        .catch((error: unknown) => {
          const phase = jobs.get(locale)?.phase;
          if (phase !== "error" && phase !== "unavailable") setJob({ phase: "error" });
          throw error;
        })
        .finally(() => {
          grants.delete(locale);
          if (owners.get(locale) !== owner) return;
          owners.delete(locale);
          running.delete(locale);
        });
      running.set(locale, job);
    }
    return job;
  };

  const controller: LoaderController = {
    pick(locale) {
      const tag = target(locale);
      if (!tag || !isAILocale(tag, options)) return;
      const phase = jobs.get(tag)?.phase;
      if (phase === "done") return;
      if (running.has(tag) && phase === "downloading") {
        // The job is already waiting for the download: only a stuck one needs help.
        if (isModelDownloadStalled()) retryModelDownload();
        return;
      }
      if (running.has(tag) && phase === "translating") return;
      grants.add(tag);
    },
    isStale(locale) {
      const phase = jobs.get(locale)?.phase;
      return !running.has(locale) && (phase === "error" || phase === "unavailable");
    },
    subscribe: subscribeModelRevision,
  };

  internalsByLoader.set(loader, {
    target,
    isAILocale: (locale) => isAILocale(locale, options),
    getJob: (locale) => jobs.get(locale),
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  });
  return attachLoaderController(loader, controller);
}

/**
 * Where one locale's translation is. Each change is a new object.
 * @internal
 */
export type ExpoAIJob =
  | { phase: "checking" | "downloading" | "error" | "unavailable" }
  | { phase: "translating"; handled: number; total: number }
  | { phase: "done"; map: TranslationMap };

/** What `useExpoAITranslationStatus` reads from a loader. @internal */
export interface ExpoAILoaderInternals {
  target(locale: string): string | null;
  isAILocale(locale: string): boolean;
  getJob(locale: string): ExpoAIJob | undefined;
  subscribe(listener: () => void): () => void;
}

const internalsByLoader = new WeakMap<object, ExpoAILoaderInternals>();

/** @internal */
export function getExpoAILoaderInternals(loader: unknown): ExpoAILoaderInternals | undefined {
  return typeof loader === "function" ? internalsByLoader.get(loader) : undefined;
}
