// i18n-only entry point: import { RTLProvider, useRTL } from "expo-rtl/i18n"
export { RTLProvider } from "./I18nProvider";
export type { RTLProviderProps } from "./I18nProvider";
export { useRTL } from "../hooks/useRTL";
export type { UseRTLReturn } from "../hooks/useRTL";
export { useIsRTL } from "../hooks/useIsRTL";
export { directionForLocale } from "./localeDirection";
export { translate } from "./translate";
export { interpolate } from "./interpolate";
export { formatNumber, formatDate } from "./formatting";
export { buildFallbackChain } from "./buildFallbackChain";
export { detectDeviceLocale } from "./detectLocale";
export type { TranslationMap, TranslationValue, Translations, DotPaths, TranslationKeys } from "./types";
