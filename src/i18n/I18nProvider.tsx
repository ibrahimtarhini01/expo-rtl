import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DirectionProvider } from "../context/DirectionContext";
import { directionForLocale } from "./localeDirection";
import { buildFallbackChain } from "./buildFallbackChain";
import { detectDeviceLocale } from "./detectLocale";
import { getLoaderController } from "./loaderController";
import { loadPersistedLocale, persistLocale } from "./localeStorage";
import type { TranslationMap, Translations } from "./types";

/** @internal */
export interface I18nStateValue {
  locale: string;
  fallbackChain: string[];
  translations: Translations;
  isLocaleReady: boolean;
  isLoadingTranslations: boolean;
}

/** @internal */
export interface I18nActionsValue {
  setLocale: (locale: string) => void;
}

/** @internal — merged shape returned by useI18nContext */
export interface I18nContextValue extends I18nStateValue, I18nActionsValue {}

const UNSET = Symbol("I18nContext not provided");

/**
 * Stable context — only changes when setLocale identity changes (almost never).
 * Components that only need setLocale can read this and skip re-renders caused
 * by locale/translation state updates.
 * @internal
 */
export const I18nActionsContext = createContext<I18nActionsValue | typeof UNSET>(UNSET);

/**
 * Dynamic context — updates on locale and translation changes.
 * @internal
 */
export const I18nStateContext = createContext<I18nStateValue | typeof UNSET>(UNSET);

/**
 * What `useExpoAITranslationStatus` reads about the loader.
 * @internal
 */
export interface I18nLoaderValue {
  loadTranslations: ((locale: string) => Promise<TranslationMap>) | undefined;
  locale: string;
  isLocaleReady: boolean;
  /** The maps the provider has applied, by locale, as the loader returned them. */
  loaded: Translations;
  /** Loads `locale` again if its last load failed, as if the user picked it. */
  retry: (locale: string) => void;
}

/** @internal */
export const I18nLoaderContext = createContext<I18nLoaderValue | null>(null);

export interface RTLProviderProps {
  /** Controlled locale — app manages state externally */
  locale?: string;
  /** Uncontrolled locale — library manages state via setLocale() */
  defaultLocale?: string;
  /**
   * Fallback locale(s) used when a key is missing in the current locale.
   * Supports a single string or an array for a full fallback chain.
   * Regional subtags are auto-expanded: "ar-EG" tries ar-EG → ar → fallback.
   */
  fallbackLocale?: string | string[];
  /** Static translation strings keyed by locale (supports nested objects) */
  translations?: Translations;
  /**
   * Async loader for translations. Called when the locale changes.
   * Results are cached — each locale is loaded only once.
   */
  loadTranslations?: (locale: string) => Promise<TranslationMap>;
  /** Rendered while async translations are loading. Defaults to showing children with stale translations. */
  loadingFallback?: React.ReactNode;
  /**
   * When true, persists the locale to AsyncStorage and restores it on mount.
   * Requires @react-native-async-storage/async-storage as an optional peer dep.
   */
  persistLocale?: boolean;
  children: React.ReactNode;
}

/**
 * The main provider for expo-rtl. Provides i18n context (translations, locale)
 * and automatically wraps children in a DirectionProvider with the correct
 * direction for the locale.
 *
 * Supports controlled and uncontrolled modes:
 * - Controlled: pass `locale` (app manages state)
 * - Uncontrolled: pass `defaultLocale` (library manages state, use `setLocale` from `useRTL()`)
 *
 * Features:
 * - Auto-detects device locale via expo-localization when no locale is specified
 * - Persists locale to AsyncStorage when `persistLocale` is true
 * - Builds a regional fallback chain (ar-EG → ar → fallback)
 * - Supports async translation loading via `loadTranslations`
 *
 * @example
 * // Uncontrolled with auto-detect (recommended)
 * <RTLProvider fallbackLocale="en" translations={translations}>
 *   <App />
 * </RTLProvider>
 *
 * // With persistence
 * <RTLProvider defaultLocale="en" persistLocale translations={translations}>
 *   <App />
 * </RTLProvider>
 *
 * // With async loading
 * <RTLProvider
 *   defaultLocale="en"
 *   loadTranslations={(locale) => fetch(`/i18n/${locale}.json`).then(r => r.json())}
 * >
 *   <App />
 * </RTLProvider>
 */
export function RTLProvider({
  locale: controlledLocale,
  defaultLocale,
  fallbackLocale,
  translations: staticTranslations,
  loadTranslations,
  loadingFallback,
  persistLocale: shouldPersist,
  children,
}: RTLProviderProps) {
  useEffect(() => {
    if (__DEV__ && controlledLocale != null && defaultLocale != null) {
      console.warn(
        "[expo-rtl] RTLProvider received both `locale` and `defaultLocale`. " +
        "Use one or the other. `locale` (controlled) will take precedence."
      );
    }
  }, [controlledLocale, defaultLocale]);

  const isControlled = controlledLocale != null;

  // Auto-detect device locale if no locale is provided (lazy init avoids calling
  // detectDeviceLocale on every render — useState ignores the value after mount)
  const [internalLocale, setInternalLocale] = useState(
    () => defaultLocale ?? detectDeviceLocale()
  );
  const activeLocale = isControlled ? controlledLocale : internalLocale;

  // Persistence: restore on mount
  const [isLocaleReady, setIsLocaleReady] = useState(!shouldPersist || isControlled);
  useEffect(() => {
    if (!shouldPersist || isControlled) return;
    let cancelled = false;
    loadPersistedLocale().then((stored) => {
      if (cancelled) return;
      if (stored) setInternalLocale(stored);
      setIsLocaleReady(true);
    });
    return () => { cancelled = true; };
  }, []); // Only on mount

  // Fallback chain: ar-EG → ar → fallbackLocale
  const fallbackChain = useMemo(
    () => buildFallbackChain(activeLocale, fallbackLocale),
    [activeLocale, fallbackLocale]
  );

  // Async translations
  const [asyncTranslations, setAsyncTranslations] = useState<Translations>({});
  const [isLoadingTranslations, setIsLoadingTranslations] = useState(false);
  const loadedRef = useRef<Set<string>>(new Set());

  // Only loaders that expose a controller (expo-rtl/expo-ai's) learn which
  // locale the user picked. Other loaders are called exactly as before.
  const controller = useMemo(() => getLoaderController(loadTranslations), [loadTranslations]);
  const controllerRef = useRef(controller);
  controllerRef.current = controller;
  const [reloadNonce, setReloadNonce] = useState(0);

  /** Loads again the locales whose last load failed in a way a new load may fix. */
  const reloadStale = useCallback(() => {
    const current = controllerRef.current;
    if (!current) return;
    let dropped = false;
    for (const loc of Array.from(loadedRef.current)) {
      if (!current.isStale(loc)) continue;
      loadedRef.current.delete(loc);
      dropped = true;
    }
    if (dropped) setReloadNonce((n) => n + 1);
  }, []);

  const pick = useCallback(
    (loc: string) => {
      if (!controllerRef.current) return;
      controllerRef.current.pick(loc);
      reloadStale();
    },
    [reloadStale]
  );

  useEffect(() => controller?.subscribe(reloadStale), [controller, reloadStale]);

  // A controlled `locale` that changes is a pick. The first value after none is
  // the app restoring its saved locale, which is not. Declared before the load
  // effect, so the pick is known when the load starts.
  const previousControlledRef = useRef(controlledLocale);
  useEffect(() => {
    const previous = previousControlledRef.current;
    if (previous === controlledLocale) return;
    previousControlledRef.current = controlledLocale;
    if (previous != null && controlledLocale != null) pick(controlledLocale);
  }, [controlledLocale, pick]);

  useEffect(() => {
    if (!loadTranslations) return;

    // Load all locales in the fallback chain that haven't been loaded yet
    const toLoad = fallbackChain.filter((loc) => !loadedRef.current.has(loc));
    if (toLoad.length === 0) {
      // A load for the previous locale may have been cancelled while pending
      setIsLoadingTranslations(false);
      return;
    }

    let cancelled = false;
    // Only show loading state for the active locale
    setIsLoadingTranslations(!loadedRef.current.has(activeLocale));

    const loads = toLoad.map((loc) =>
      loadTranslations(loc)
        .then((map) => ({ loc, map }))
        .catch((err) => {
          if (__DEV__) {
            console.warn(`[expo-rtl] Failed to load translations for "${loc}":`, err);
          }
          return { loc, map: null };
        })
    );

    if (controller) {
      // A locale may take minutes (a model download): apply each one as it
      // arrives, so the base language shows meanwhile. A failed locale counts as
      // loaded too, so effect re-runs don't retry it; a pick or the controller does.
      let pending = loads.length;
      for (const load of loads) {
        load.then(({ loc, map }) => {
          if (cancelled) return;
          loadedRef.current.add(loc);
          if (map) setAsyncTranslations((prev) => ({ ...prev, [loc]: map }));
          if (--pending === 0) setIsLoadingTranslations(false);
        });
      }
      return () => { cancelled = true; };
    }

    Promise.all(loads).then((results) => {
      if (cancelled) return;
      // Mutate the ref outside the setState updater — updaters must be pure
      // (React may call them more than once in Strict Mode).
      for (const { loc, map } of results) {
        if (map) loadedRef.current.add(loc);
      }
      setAsyncTranslations((prev) => {
        const next = { ...prev };
        for (const { loc, map } of results) {
          if (map) next[loc] = map;
        }
        return next;
      });
      setIsLoadingTranslations(false);
    });

    return () => { cancelled = true; };
  }, [fallbackChain, activeLocale, loadTranslations, controller, reloadNonce]);

  // Merge static + async translations (static takes precedence)
  const mergedTranslations = useMemo(() => {
    const base = { ...asyncTranslations };
    if (staticTranslations) {
      for (const loc of Object.keys(staticTranslations)) {
        base[loc] = { ...(base[loc] ?? {}), ...staticTranslations[loc] };
      }
    }
    return base;
  }, [staticTranslations, asyncTranslations]);

  const setLocale = useCallback(
    (newLocale: string) => {
      if (isControlled) {
        if (__DEV__) {
          console.warn(
            "[expo-rtl] setLocale() called in controlled mode. " +
            "Pass `defaultLocale` instead of `locale` to use setLocale(), " +
            "or manage the locale state externally."
          );
        }
        return;
      }
      pick(newLocale);
      setInternalLocale(newLocale);
      if (shouldPersist) {
        persistLocale(newLocale);
      }
    },
    [isControlled, shouldPersist, pick]
  );

  const direction = useMemo(() => directionForLocale(activeLocale), [activeLocale]);

  // Stable context value — setLocale identity only changes when isControlled/shouldPersist
  // changes, which is extremely rare. Components reading only this context are immune
  // to re-renders caused by locale/translation state updates.
  const actionsValue = useMemo<I18nActionsValue>(
    () => ({ setLocale }),
    [setLocale]
  );

  // Dynamic context value — updates on locale and translation changes.
  const stateValue = useMemo<I18nStateValue>(
    () => ({
      locale: activeLocale,
      fallbackChain,
      translations: mergedTranslations,
      isLocaleReady,
      isLoadingTranslations,
    }),
    [activeLocale, fallbackChain, mergedTranslations, isLocaleReady, isLoadingTranslations]
  );

  const loaderValue = useMemo<I18nLoaderValue>(
    () => ({
      loadTranslations,
      locale: activeLocale,
      isLocaleReady,
      loaded: asyncTranslations,
      retry: pick,
    }),
    [loadTranslations, activeLocale, isLocaleReady, asyncTranslations, pick]
  );

  const content =
    isLoadingTranslations && loadingFallback != null ? loadingFallback : children;

  return React.createElement(
    I18nActionsContext.Provider,
    { value: actionsValue },
    React.createElement(
      I18nStateContext.Provider,
      { value: stateValue },
      React.createElement(
        I18nLoaderContext.Provider,
        { value: loaderValue },
        React.createElement(DirectionProvider, { dir: direction, children: content })
      )
    )
  );
}

/**
 * Returns the merged i18n context if available, or undefined if not inside an RTLProvider.
 * @internal — used by useRTL
 */
export function useI18nContext(): I18nContextValue | undefined {
  const state = useContext(I18nStateContext);
  const actions = useContext(I18nActionsContext);
  if (state === UNSET || actions === UNSET) return undefined;
  return useMemo(() => ({ ...state, ...actions }), [state, actions]);
}
