import { Platform } from "react-native";
import type { ModelAvailability } from "expo-ai";

type ExpoAI = typeof import("expo-ai");

/**
 * Loaded with a guarded require, so an app without `expo-ai` installed offers
 * no AI languages instead of crashing. (With the package installed but no native
 * module, as in Expo Go, `expo-ai` itself reports `module-unavailable`.)
 * @internal
 */
export function getExpoAI(): ExpoAI | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require("expo-ai") as ExpoAI;
  } catch {
    return null;
  }
}

/**
 * Apple's model and browsers report support per language. Android can't: it
 * answers `language-support-unknown` whenever a language is named, so none is.
 * @internal
 */
export function languageRequirements(locale: string): { outputLanguage?: string } {
  return Platform.OS === "android" ? {} : { outputLanguage: locale };
}

/**
 * Reports whether the on-device model can translate into `locale` right now.
 * Never starts a model download. On Android the answer only says whether the
 * model is ready, not whether it knows the language.
 */
export async function getExpoAITranslationAvailability(locale: string): Promise<ModelAvailability> {
  const ai = getExpoAI();
  if (!ai) return { status: "unavailable", reason: "module-unavailable" };
  return ai.getAvailabilityAsync(languageRequirements(locale));
}
