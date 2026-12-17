import { useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { I18nLoaderContext } from "../i18n/I18nProvider";
import { getExpoAILoaderInternals, type ExpoAIJob } from "./loader";
import { isModelDownloadStalled, useModelState, watch } from "./model";

export type ExpoAITranslationStatusValue =
  | "downloading"
  | "translating"
  | "ready"
  | "error"
  | "unavailable";

export interface ExpoAITranslationStatus {
  /**
   * - `downloading`: the on-device model is downloading (Android), then the language is translated.
   * - `translating`: the language is being translated, or its strings are being applied.
   * - `ready`: the strings on screen are the language's own (or no AI language is selected).
   * - `error`: the download or the translation failed or got stuck. `retry()` starts it again.
   * - `unavailable`: this device can't translate into the language. The fallback language shows.
   */
  status: ExpoAITranslationStatusValue;
  /** From 0 to 1 while `downloading` or `translating`. `null` when unknown. */
  progress: number | null;
  /** Starts again after `error` (a stuck download included), or checks again after `unavailable`. */
  retry: () => void;
}

const noSubscription = () => () => {};
const noJob = (): ExpoAIJob | undefined => undefined;

/**
 * Where the selected language's AI translation is: downloading the model,
 * translating, ready, failed or not possible here. Reads the loader that
 * `createExpoAITranslationLoader` made and `RTLProvider` was given.
 *
 * `ready` is never reported before the translated strings are on screen.
 *
 * @example
 * const { status, progress, retry } = useExpoAITranslationStatus();
 * if (status === "translating") return <Splash />;
 */
export function useExpoAITranslationStatus(): ExpoAITranslationStatus {
  const ctx = useContext(I18nLoaderContext);
  const internals = getExpoAILoaderInternals(ctx?.loadTranslations);
  const locale = ctx?.locale ?? "";
  const target = internals ? internals.target(locale) : null;

  const subscribe = useMemo(() => (internals ? internals.subscribe : noSubscription), [internals]);
  const getJob = useMemo(
    () => (internals && target ? () => internals.getJob(target) : noJob),
    [internals, target]
  );
  const job = useSyncExternalStore(subscribe, getJob, getJob);
  const model = useModelState();
  useEffect(() => (internals ? watch() : undefined), [internals]);

  const retryLocale = ctx?.retry;
  let status: ExpoAITranslationStatusValue;
  let progress: number | null = null;
  if (!ctx || !internals) {
    status = "ready";
  } else if (!ctx.isLocaleReady) {
    status = "translating";
  } else if (!target) {
    status = "ready";
  } else if (!internals.isAILocale(target)) {
    status = "unavailable";
  } else if (!job || job.phase === "checking") {
    status = "translating";
  } else if (job.phase === "downloading") {
    if (isModelDownloadStalled()) {
      status = "error";
    } else {
      status = "downloading";
      progress = model.status === "downloading" ? model.progress : null;
    }
  } else if (job.phase === "translating") {
    status = "translating";
    progress = job.total > 0 ? job.handled / job.total : null;
  } else if (job.phase === "done") {
    // Not ready until the provider has applied the strings.
    if (ctx.loaded[target] === job.map) {
      status = "ready";
    } else {
      status = "translating";
      progress = 1;
    }
  } else {
    status = job.phase;
  }

  const canRetry = status === "error" || status === "unavailable";
  const retry = useCallback(() => {
    if (canRetry) retryLocale?.(locale);
  }, [canRetry, retryLocale, locale]);

  return useMemo(() => ({ status, progress, retry }), [status, progress, retry]);
}
