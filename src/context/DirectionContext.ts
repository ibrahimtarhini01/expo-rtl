import React, { createContext, useContext, useEffect, useMemo } from "react";
import { I18nManager } from "react-native";
import { detectDeviceLocale } from "../i18n/detectLocale";
import { directionForLocale } from "../i18n/localeDirection";
import type { Direction, DirectionProp } from "../types";

const UNSET = Symbol("DirectionContext not provided");

const DirectionContext = createContext<Direction | typeof UNSET>(UNSET);

/**
 * Direction of the device language. Apps turn React Native's own RTL off (see
 * `warnIfNativeRTL`), so `I18nManager.isRTL` alone would always say LTR.
 */
function deviceDirection(): Direction {
  return I18nManager.isRTL ? "rtl" : directionForLocale(detectDeviceLocale());
}

let hasWarnedNativeRTL = false;

/**
 * React Native mirrors the whole app by itself when the phone's language is RTL
 * and the app allows it, which is the default. expo-rtl then flips a layout
 * that is already flipped: Arabic shows left-to-right and English right-to-left.
 */
function warnIfNativeRTL() {
  if (!__DEV__ || hasWarnedNativeRTL || !I18nManager.isRTL) return;
  hasWarnedNativeRTL = true;
  console.warn(
    "[expo-rtl] React Native's own RTL layout is on (I18nManager.isRTL is true), so layouts are flipped twice. " +
    "Turn it off: set `supportsRTL: false` on the expo-localization config plugin and rebuild the app. " +
    "See https://github.com/ibrahimtarhini01/expo-rtl#turn-off-react-natives-own-rtl"
  );
}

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
  useEffect(warnIfNativeRTL, []);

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

export { DirectionContext };
