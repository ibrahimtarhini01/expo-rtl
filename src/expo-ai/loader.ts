import { AppState } from "react-native";
import type { TranslationMap } from "../i18n/types";
import { getExpoAI, getExpoAITranslationAvailability, languageRequirements } from "./availability";
import { cacheKey, readCache, writeCache } from "./cache";
import { isAILocale, type ExpoAITranslationOptions } from "./options";
import {
  buildEntries,
  buildMap,
  chunkEntries,
  hashTranslations,
  isValidTranslation,
  type Entry,
} from "./strings";

const DEFAULT_CHUNK_SIZE = 30;
const DEFAULT_CHUNK_CHARS = 2000;
const DEFAULT_TIMEOUT_MS = 120_000;
const MAX_BACKGROUND_RETRIES = 5;

// The system model is shared, and Apple rejects overlapping requests. One queue
// for the whole app, held per request so a newly picked language isn't stuck
// behind the rest of the previous one.
let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(run: () => Promise<T>): Promise<T> {
  const result = queue.then(run);
  queue = result.catch(() => {});
  return result;
}

function waitForForeground(): Promise<void> {
  return new Promise((resolve) => {
    // The native "went to background" error can arrive before AppState changes.
    setTimeout(() => {
      const state = AppState.currentState;
      if (state !== "background" && state !== "inactive") return resolve();
      const subscription = AppState.addEventListener("change", (next) => {
        if (next !== "active") return;
        subscription.remove();
        resolve();
      });
    }, 300);
  });
}

function errorCode(error: unknown): string | undefined {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : undefined;
}

function languageName(locale: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(locale) ?? locale;
  } catch {
    return locale;
  }
}

function buildInstructions(locale: string, options: ExpoAITranslationOptions): string {
  const lines = [
    `Translate the user interface text of a mobile app from ${languageName(options.baseLocale)} into ${languageName(locale)} (${locale}).`,
    "The input is a JSON object. Translate each value and return it under the same key.",
    "Copy placeholders such as {{name}} or {{count}} exactly as written. Never translate, rename or add them.",
    "Keep line breaks, emoji and brand names. Keep labels and buttons short.",
  ];
  if (options.context) lines.push(`About the app: ${options.context}`);
  return lines.join("\n");
}

type Generate = (
  input: string,
  options: {
    instructions: string;
    schema: unknown;
    timeoutMs: number;
    outputLanguage?: string;
  }
) => Promise<{ value: unknown }>;

async function requestChunk(
  chunk: Entry[],
  locale: string,
  options: ExpoAITranslationOptions
): Promise<Record<string, unknown>> {
  const ai = getExpoAI();
  if (!ai) throw new Error("[expo-rtl] expo-ai is not installed.");

  const input: Record<string, string> = {};
  const properties: Record<string, { type: "string"; description?: string }> = {};
  chunk.forEach((entry, i) => {
    input[`s${i}`] = entry.text;
    properties[`s${i}`] = entry.description
      ? { type: "string", description: entry.description }
      : { type: "string" };
  });

  const generate = ai.generateAsync as unknown as Generate;
  const result = await enqueue(() =>
    generate(JSON.stringify(input), {
      ...languageRequirements(locale),
      instructions: buildInstructions(locale, options),
      schema: {
        type: "object",
        properties,
        required: Object.keys(properties),
        additionalProperties: false,
      },
      timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    })
  );
  return result.value as Record<string, unknown>;
}

/**
 * Creates a `loadTranslations` function for `RTLProvider` that translates
 * `baseTranslations` with the device's own language model (`expo-ai`).
 *
 * Create it once, at module scope: `RTLProvider` restarts loading whenever the
 * function's identity changes.
 *
 * The returned function resolves to `{}` when the locale can't be translated on
 * this device (so the fallback language shows), and rejects when it can't be
 * translated *yet* (model downloading, rate limited, …), so it is retried the
 * next time the locale is selected.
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

  async function translateLocale(locale: string): Promise<TranslationMap> {
    const entries = buildEntries(baseTranslations, locale);
    const key = cacheKey(locale, baseHash);
    const saved = useCache ? await readCache(key) : null;
    const strings: Record<string, string> = { ...saved?.strings };
    const dropped = new Set(saved?.dropped);

    const finish = () => {
      const map = buildMap(entries, strings);
      finished.set(locale, map);
      return map;
    };
    if (saved?.done) return finish();

    const availability = await getExpoAITranslationAvailability(locale);
    if (availability.status === "unavailable") return {};
    if (availability.status !== "available") {
      throw new Error(`[expo-rtl] The on-device model is ${availability.status}; "${locale}" can't be translated yet.`);
    }

    const translatable = entries.filter((entry) => entry.text.trim() !== "");
    const save = (done: boolean) =>
      useCache ? writeCache(key, { done, strings, dropped: Array.from(dropped) }) : Promise.resolve();

    const reportProgress = () => {
      try {
        const handled = translatable.filter((e) => e.id in strings || dropped.has(e.id)).length;
        options.onProgress?.(locale, handled, translatable.length);
      } catch (error) {
        if (__DEV__) console.warn("[expo-rtl] onProgress threw:", error);
      }
    };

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
          return (await getExpoAITranslationAvailability(locale)).status === "available";
        default:
          return false;
      }
    };

    const translateChunk = async (chunk: Entry[], backgroundRetries = 0): Promise<void> => {
      let values: Record<string, unknown>;
      try {
        values = await requestChunk(chunk, locale, options);
      } catch (error) {
        const code = errorCode(error);
        if (code === "ERR_APP_BACKGROUND" && backgroundRetries < MAX_BACKGROUND_RETRIES) {
          await waitForForeground();
          return translateChunk(chunk, backgroundRetries + 1);
        }
        const aboutTheStrings = await isAboutTheStrings(code);
        if (chunk.length > 1 && (aboutTheStrings || code === "ERR_TIMEOUT")) {
          const middle = Math.ceil(chunk.length / 2);
          await translateChunk(chunk.slice(0, middle));
          await translateChunk(chunk.slice(middle));
          return;
        }
        if (!aboutTheStrings) throw error;
        dropped.add(chunk[0].id);
        await save(false);
        reportProgress();
        return;
      }

      chunk.forEach((entry, i) => {
        const value = values[`s${i}`];
        if (isValidTranslation(value, entry)) strings[entry.id] = value;
        else dropped.add(entry.id);
      });
      await save(false);
      reportProgress();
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

  return (locale: string) => {
    if (locale === baseLocale) return Promise.resolve(baseTranslations);
    if (!isAILocale(locale, options)) return Promise.resolve({});

    const ready = finished.get(locale);
    if (ready) return Promise.resolve(ready);

    let job = running.get(locale);
    if (!job) {
      job = translateLocale(locale).finally(() => running.delete(locale));
      running.set(locale, job);
    }
    return job;
  };
}
