import React, { createContext, useContext, useMemo } from "react";
import { I18nManager } from "react-native";
import { detectDeviceLocale } from "../i18n/detectLocale";
import { directionForLocale } from "../i18n/localeDirection";
import type { Direction, DirectionProp } from "../types";

const UNSET = Symbol("DirectionContext not provided");

const DirectionContext = createContext<Direction | typeof UNSET>(UNSET);

/**
 * Direction of the device language. `I18nManager.isRTL` alone would say LTR on
 * an Arabic phone when the app turned React Native's own RTL off.
 */
function deviceDirection(): Direction {
  return I18nManager.isRTL ? "rtl" : directionForLocale(detectDeviceLocale());
}

/**
 * The direction the nearest expo-rtl component lays its children out in. Only
 * provided when React Native itself is in RTL mode; null until the first
 * component. See `transform/nativeLayout.ts`.
 * @internal
 */
export const NativeLayoutContext = createContext<Direction | null>(null);

export interface DirectionProviderProps {
  /** Explicit direction. Takes precedence over `lang`. */
  dir?: DirectionProp;
  /** BCP 47 locale tag — auto-resolves direction (e.g. "ar" → RTL, "en" → LTR). */
  lang?: string;
  children: React.ReactNode;
}

/**
 * Provides text/layout direction to all expo-rtl components in its subtree.
 * Must wrap your app (or the subtree where you use expo-rtl components).
 *
 * - `dir="auto"` — resolves from the device language (via expo-localization)
 * - `dir="rtl"` / `dir="ltr"` — explicit direction
 * - `lang="ar"` — auto-resolves direction from locale
 * - If both `dir` and `lang` are provided, `dir` takes precedence
 *
 * Can be nested: a child provider overrides the parent's direction for its subtree.
 */
export function DirectionProvider({ dir, lang, children }: DirectionProviderProps) {
  const parent = useContext(DirectionContext);
  const parentDir = parent === UNSET ? undefined : parent;

  const explicitDir = useMemo(() => (dir === "auto" ? deviceDirection() : dir), [dir]);

  let resolved: Direction;
  if (explicitDir) {
    resolved = explicitDir;
  } else if (lang) {
    resolved = directionForLocale(lang);
  } else {
    resolved = parentDir ?? "ltr";
  }

  return React.createElement(
    DirectionContext.Provider,
    { value: resolved },
    children
  );
}

/**
 * Returns the current direction from the nearest DirectionProvider.
 * Throws if used outside a DirectionProvider.
 */
export function useDirection(): Direction {
  const value = useContext(DirectionContext);
  if (value === UNSET) {
    throw new Error(
      "useDirection: No DirectionProvider found. Wrap your app (or subtree) with <DirectionProvider dir=\"auto\">."
    );
  }
  return value;
}

let warnedAboutMissingProvider = false;

/**
 * Direction for expo-rtl's own components. Without a provider they render in
 * React Native's direction, like the components they replace: code outside the
 * provider, such as an error screen, must not crash.
 * @internal
 */
export function useInheritedDirection(): Direction {
  const value = useContext(DirectionContext);
  if (value !== UNSET) return value;
  if (__DEV__ && !warnedAboutMissingProvider) {
    warnedAboutMissingProvider = true;
    console.warn(
      "[expo-rtl] A component rendered outside RTLProvider, so it follows the phone's direction, not your app's locale."
    );
  }
  return I18nManager.isRTL ? "rtl" : "ltr";
}

export { DirectionContext };
