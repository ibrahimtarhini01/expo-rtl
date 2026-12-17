import { useEffect, useMemo, useState } from "react";
import { Platform } from "react-native";
import { getExpoAITranslationAvailability } from "./availability";
import { cacheKey, readCache } from "./cache";
import { useModelRevision } from "./model";
import { isAILocale, type ExpoAITranslationOptions } from "./options";
import { hashTranslations } from "./strings";

async function isReady(locale: string): Promise<boolean> {
  try {
    return (await getExpoAITranslationAvailability(locale)).status === "available";
  } catch {
    return false;
  }
}

async function findOfferedLocales(
  candidates: string[],
  baseHash: string,
  useCache: boolean
): Promise<string[]> {
  // Android's answer doesn't depend on the language, so it is asked once.
  let androidCheck: Promise<boolean> | undefined;
  const offered = await Promise.all(
    candidates.map(async (locale) => {
      // A finished translation needs no model, even if AI was turned off since.
      if (useCache && (await readCache(cacheKey(locale, baseHash)))?.done) return true;
      if (Platform.OS === "android") return (androidCheck ??= isReady(locale));
      return isReady(locale);
    })
  );
  return candidates.filter((_, i) => offered[i]);
}

/**
 * Returns the locales to show in a language picker: the base locale, the
 * bundled locales, and those of `options.locales` that this device can
 * translate into (or has already translated).
 *
 * While `isChecking` is true, only the base and bundled locales are listed.
 * The list is checked again when `useExpoAITranslationModel` sees the model
 * become available, for example after a download.
 *
 * @example
 * const { locales, isChecking } = useExpoAITranslationLocales(aiOptions);
 * const { locale, setLocale } = useRTL();
 */
export function useExpoAITranslationLocales(options: ExpoAITranslationOptions): {
  locales: string[];
  isChecking: boolean;
} {
  const { baseLocale, baseTranslations, bundledLocales } = options;
  const useCache = options.cache ?? true;
  const baseHash = useMemo(() => hashTranslations(baseTranslations), [baseTranslations]);
  const candidates = options.locales.filter((locale) => isAILocale(locale, options));

  // Options are often written inline, so the effect keys on their content.
  const signature = JSON.stringify([candidates, baseHash, useCache]);
  const [result, setResult] = useState<{ signature: string; offered: string[] } | null>(null);
  // Not part of the signature: the current list stays up while this re-checks.
  const modelRevision = useModelRevision();

  useEffect(() => {
    let cancelled = false;
    findOfferedLocales(candidates, baseHash, useCache).then((offered) => {
      if (!cancelled) setResult({ signature, offered });
    });
    return () => { cancelled = true; };
  }, [signature, modelRevision]);

  const offered = result?.signature === signature ? result.offered : null;
  const fixedKey = JSON.stringify([baseLocale, bundledLocales ?? []]);
  const locales = useMemo(
    () => Array.from(new Set([baseLocale, ...(bundledLocales ?? []), ...(offered ?? [])])),
    [fixedKey, offered]
  );

  return { locales, isChecking: offered === null };
}
