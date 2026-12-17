/**
 * What a `loadTranslations` function may expose to `RTLProvider`, keyed by a
 * symbol on the function itself, so loaders written by apps are untouched.
 * `expo-rtl/expo-ai` attaches one; the core never imports it.
 * @internal
 */
export interface LoaderController {
  /** The user picked `locale` (`setLocale`, a new controlled `locale`, or a retry). */
  pick(locale: string): void;
  /** Whether the last load of `locale` failed in a way a new load may fix. */
  isStale(locale: string): boolean;
  /** Calls `listener` when stale locales may load now. */
  subscribe(listener: () => void): () => void;
}

const KEY = Symbol.for("expo-rtl.loaderController");

/** @internal */
export function attachLoaderController<T extends object>(loader: T, controller: LoaderController): T {
  Object.defineProperty(loader, KEY, { value: controller });
  return loader;
}

/** @internal */
export function getLoaderController(loader: unknown): LoaderController | undefined {
  if (typeof loader !== "function") return undefined;
  return (loader as unknown as Record<symbol, LoaderController | undefined>)[KEY];
}
