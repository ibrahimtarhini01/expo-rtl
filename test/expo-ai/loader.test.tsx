import React from "react";
import { AppState, Platform } from "react-native";
import { act, renderHook } from "@testing-library/react-native";
import * as ExpoAI from "expo-ai";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { RTLProvider, useRTL } from "../../src";
import { createExpoAITranslationLoader, type ExpoAITranslationOptions } from "../../src/expo-ai";

jest.mock("expo-ai", () => ({
  getAvailabilityAsync: jest.fn(),
  generateAsync: jest.fn(),
}));

jest.mock("@react-native-async-storage/async-storage", () => {
  const store = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      store,
      getItem: async (key: string) => store.get(key) ?? null,
      setItem: async (key: string, value: string) => void store.set(key, value),
    },
  };
});

const store = (AsyncStorage as unknown as { store: Map<string, string> }).store;
const getAvailability = ExpoAI.getAvailabilityAsync as unknown as jest.Mock;
const generate = ExpoAI.generateAsync as unknown as jest.Mock;

const base = {
  home: { title: "Home", greeting: "Hi {{name}}" },
  save: "Save",
};

const options = (extra: Partial<ExpoAITranslationOptions> = {}): ExpoAITranslationOptions => ({
  baseLocale: "en",
  baseTranslations: base,
  locales: ["fr", "de", "ar"],
  ...extra,
});
const loaderWith = (extra: Partial<ExpoAITranslationOptions> = {}) =>
  createExpoAITranslationLoader(options(extra));

const available = {
  status: "available",
  capabilities: { contextTokens: 8192 },
};

/** The JSON object in a prompt. Except on Android, a line that states the task comes first. */
const payload = (input: string) => JSON.parse(input.slice(input.indexOf("{"))) as Record<string, string>;
/** The strings sent in one `generateAsync` call. */
const sent = (call: unknown[]) => Object.values(payload(call[0] as string));
const allSent = () => generate.mock.calls.flatMap(sent);

/** A model that "translates" by prefixing each string. */
function translateWith(fn: (text: string) => string) {
  generate.mockImplementation(async (input: string) => ({
    value: Object.fromEntries(
      Object.entries(payload(input)).map(([key, text]) => [key, fn(text)])
    ),
  }));
}
const prefix = (text: string) => `FR ${text}`;

const modelError = (code: string) => Object.assign(new Error(code), { code });

/** Fails every request that contains `text` with `code`; translates the others. */
function failOn(text: string, code: string) {
  generate.mockImplementation(async (input: string) => {
    const chunk = payload(input);
    if (Object.values(chunk).includes(text)) throw modelError(code);
    return {
      value: Object.fromEntries(Object.entries(chunk).map(([k, v]) => [k, prefix(v)])),
    };
  });
}

const french = {
  home: { title: "FR Home", greeting: "FR Hi {{name}}" },
  save: "FR Save",
};

beforeEach(() => {
  store.clear();
  getAvailability.mockReset().mockResolvedValue(available);
  generate.mockReset();
  translateWith(prefix);
});

describe("locales that never reach the model", () => {
  it("returns the base translations for the base locale", async () => {
    await expect(loaderWith()("en")).resolves.toBe(base);
    expect(getAvailability).not.toHaveBeenCalled();
    expect(generate).not.toHaveBeenCalled();
  });

  it("returns {} for a bundled locale, even when it is also listed", async () => {
    await expect(loaderWith({ bundledLocales: ["ar"] })("ar")).resolves.toEqual({});
    expect(getAvailability).not.toHaveBeenCalled();
    expect(generate).not.toHaveBeenCalled();
  });

  it.each(["fr-CA", "es"])("returns {} for %s, which isn't listed", async (locale) => {
    await expect(loaderWith()(locale)).resolves.toEqual({});
    expect(getAvailability).not.toHaveBeenCalled();
    expect(generate).not.toHaveBeenCalled();
  });

  it("returns {} on Android for a locale that isn't in androidLocales", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    await expect(loaderWith()("fr")).resolves.toEqual({});
    await expect(loaderWith({ androidLocales: ["de"] })("fr")).resolves.toEqual({});
    expect(getAvailability).not.toHaveBeenCalled();
    expect(generate).not.toHaveBeenCalled();
  });
});

describe("translating", () => {
  it("returns the translated map in the shape of the base", async () => {
    await expect(loaderWith()("fr")).resolves.toEqual(french);
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("asks for a closed schema with exactly the keys of the chunk", async () => {
    await loaderWith()("fr");
    const [input, { schema }] = generate.mock.calls[0];
    const keys = Object.keys(payload(input));
    expect(keys).toEqual(["s0", "s1", "s2"]);
    expect(schema).toEqual({
      type: "object",
      properties: { s0: { type: "string" }, s1: { type: "string" }, s2: { type: "string" } },
      required: keys,
      additionalProperties: false,
    });
  });

  it("names the strings so that sorting the names keeps their order", async () => {
    // expo-ai sorts a schema's properties by name on iOS
    const baseTranslations = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`key${i}`, `Text ${i}`]));
    const map = await loaderWith({ baseTranslations })("fr");
    const [input, { schema }] = generate.mock.calls[0];
    const keys = Object.keys(payload(input));
    expect([...keys].sort()).toEqual(keys);
    expect(keys).toEqual(expect.arrayContaining(["s00", "s09", "s11"]));
    expect(schema.required).toEqual(keys);
    expect(map.key2).toBe("FR Text 2");
    expect(map.key10).toBe("FR Text 10");
  });

  it("states the task in the prompt on iOS, where the model copies a bare object back", async () => {
    await loaderWith()("fr");
    const [task, json] = generate.mock.calls[0][0].split("\n");
    expect(task).toBe("Translate every value of this JSON object from English into French:");
    expect(Object.values(JSON.parse(json))).toEqual(["Home", "Hi {{name}}", "Save"]);
  });

  it("sends Gemini Nano the bare object", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    await loaderWith({ androidLocales: ["fr"] })("fr");
    expect(Object.values(JSON.parse(generate.mock.calls[0][0]))).toEqual(["Home", "Hi {{name}}", "Save"]);
  });

  it("names the output language on iOS, in the check and in the request", async () => {
    await loaderWith()("fr");
    expect(getAvailability).toHaveBeenCalledWith({ outputLanguage: "fr" });
    expect(generate.mock.calls[0][1].outputLanguage).toBe("fr");
  });

  it("names no output language on Android", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    await expect(loaderWith({ androidLocales: ["fr"] })("fr")).resolves.toEqual(french);
    expect(getAvailability).toHaveBeenCalledWith({});
    expect(generate).toHaveBeenCalledTimes(1);
    expect(generate.mock.calls[0][1]).not.toHaveProperty("outputLanguage");
  });

  it("passes the app context and the timeout on", async () => {
    await loaderWith({ context: "A banking app", timeoutMs: 5000 })("fr");
    const request = generate.mock.calls[0][1];
    expect(request.instructions).toContain("into French (fr)");
    expect(request.instructions).toContain("About the app: A banking app");
    expect(request.timeoutMs).toBe(5000);
  });

  it("names the languages in words on an engine without Intl.DisplayNames", async () => {
    const native = Object.getOwnPropertyDescriptor(Intl, "DisplayNames")!;
    Object.defineProperty(Intl, "DisplayNames", { ...native, value: undefined });
    try {
      await loaderWith()("fr");
    } finally {
      Object.defineProperty(Intl, "DisplayNames", native);
    }
    expect(generate.mock.calls[0][1].instructions).toContain("from English into French (fr)");
  });

  it("leaves out a string whose placeholders came back wrong", async () => {
    translateWith((text) => (text === "Hi {{name}}" ? "Salut {{nom}}" : prefix(text)));
    await expect(loaderWith()("fr")).resolves.toEqual({
      home: { title: "FR Home" },
      save: "FR Save",
    });
  });

  it("asks for the plural categories Arabic has and English doesn't", async () => {
    const baseTranslations = { items_one: "1 item", items_other: "{{count}} items" };
    const map = await loaderWith({ baseTranslations })("ar");
    expect(Object.keys(map).sort()).toEqual([
      "items_few", "items_many", "items_one", "items_other", "items_two", "items_zero",
    ]);
    const { properties } = generate.mock.calls[0][1].schema;
    expect(properties.s2.description).toContain('Plural form "zero"');
  });

  it("asks once more for a string that came back broken", async () => {
    generate.mockImplementationOnce(async (input: string) => ({
      value: Object.fromEntries(
        Object.entries(payload(input)).map(([k, v]) => [k, v === "Hi {{name}}" ? "Salut {{name}!" : prefix(v)])
      ),
    }));
    await expect(loaderWith()("fr")).resolves.toEqual(french);
    expect(generate.mock.calls.map(sent)).toEqual([["Home", "Hi {{name}}", "Save"], ["Hi {{name}}"]]);
  });

  it("gives up on a string that is broken twice", async () => {
    translateWith((text) => (text === "Save" ? "Enregistrer」} {" : prefix(text)));
    await expect(loaderWith()("fr")).resolves.toEqual({ home: french.home });
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it("caps the reply on iOS only", async () => {
    await loaderWith()("fr");
    expect(generate.mock.calls[0][1].maximumOutputTokens).toBe(200);
    for (const os of ["android", "web"] as const) {
      jest.replaceProperty(Platform, "OS", os as typeof Platform.OS);
      generate.mockClear();
      await loaderWith({ androidLocales: ["fr"], cache: false })("fr");
      expect(generate.mock.calls[0][1]).not.toHaveProperty("maximumOutputTokens");
    }
  });

  it("splits requests by chunkSize and reports progress", async () => {
    const onProgress = jest.fn();
    await loaderWith({ chunkSize: 2, onProgress })("fr");
    expect(generate.mock.calls.map(sent)).toEqual([["Home", "Hi {{name}}"], ["Save"]]);
    expect(onProgress.mock.calls).toEqual([["fr", 2, 3], ["fr", 3, 3]]);
  });

  it("still finishes when onProgress throws", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const onProgress = () => {
      throw new Error("boom");
    };
    await expect(loaderWith({ onProgress })("fr")).resolves.toEqual(french);
  });
});

describe("availability", () => {
  it("returns {} when the model is unavailable, and checks again next time", async () => {
    getAvailability.mockResolvedValueOnce({ status: "unavailable", reason: "intelligence-disabled" });
    const load = loaderWith();
    await expect(load("fr")).resolves.toEqual({});
    expect(generate).not.toHaveBeenCalled();
    await expect(load("fr")).resolves.toEqual(french);
  });

  it.each(["downloadable", "downloading", "not-ready"])(
    "rejects while the model is %s, and succeeds once it is ready",
    async (status) => {
      getAvailability.mockResolvedValueOnce({ status, progress: null });
      const load = loaderWith();
      await expect(load("fr")).rejects.toThrow(status);
      expect(generate).not.toHaveBeenCalled();
      await expect(load("fr")).resolves.toEqual(french);
    }
  );

  it("rejects when the availability check itself fails", async () => {
    getAvailability.mockRejectedValueOnce(modelError("ERR_AVAILABILITY_FAILED"));
    await expect(loaderWith()("fr")).rejects.toThrow("ERR_AVAILABILITY_FAILED");
  });
});

describe("failed requests", () => {
  it("splits a request that doesn't fit the context window", async () => {
    generate.mockRejectedValueOnce(modelError("ERR_CONTEXT_WINDOW_EXCEEDED"));
    await expect(loaderWith()("fr")).resolves.toEqual(french);
    expect(generate.mock.calls.map(sent)).toEqual([
      ["Home", "Hi {{name}}", "Save"],
      ["Home", "Hi {{name}}"],
      ["Save"],
    ]);
  });

  it("splits a request that timed out", async () => {
    generate.mockRejectedValueOnce(modelError("ERR_TIMEOUT"));
    await expect(loaderWith()("fr")).resolves.toEqual(french);
    expect(generate).toHaveBeenCalledTimes(3);
  });

  it("rejects when a single string times out", async () => {
    failOn("Save", "ERR_TIMEOUT");
    await expect(loaderWith()("fr")).rejects.toThrow("ERR_TIMEOUT");
  });

  it.each([
    "ERR_CONTEXT_WINDOW_EXCEEDED",
    "ERR_MODEL_REFUSAL",
    "ERR_RESPONSE_INVALID",
    "ERR_VALIDATION_RETRIES_EXHAUSTED",
    "ERR_UNSUPPORTED_LANGUAGE",
  ])("gives up on the one string behind %s and finishes the rest", async (code) => {
    failOn("Save", code);
    await expect(loaderWith()("fr")).resolves.toEqual({ home: french.home });

    // Recorded as finished: a new loader neither retries the string nor needs the model
    generate.mockClear();
    getAvailability.mockClear();
    await expect(loaderWith()("fr")).resolves.toEqual({ home: french.home });
    expect(generate).not.toHaveBeenCalled();
    expect(getAvailability).not.toHaveBeenCalled();
  });

  it("rejects on ERR_UNSUPPORTED_LANGUAGE when the target language is the problem", async () => {
    getAvailability
      .mockResolvedValueOnce(available)
      .mockResolvedValue({ status: "unavailable", reason: "unsupported-language" });
    generate.mockRejectedValue(modelError("ERR_UNSUPPORTED_LANGUAGE"));
    await expect(loaderWith({ chunkSize: 1 })("fr")).rejects.toThrow("ERR_UNSUPPORTED_LANGUAGE");
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it.each(["ERR_RATE_LIMITED", "ERR_MODEL_NOT_READY", "ERR_GENERATION_FAILED", "ERR_ABORTED"])(
    "rejects on %s without splitting",
    async (code) => {
      generate.mockRejectedValue(modelError(code));
      await expect(loaderWith()("fr")).rejects.toThrow(code);
      expect(generate).toHaveBeenCalledTimes(1);
    }
  );

  describe("when the model copies its input", () => {
    const phrases = { empty: "Your cart is empty", out: "Log out", name: "Fresh Basket" };

    it("asks again for fewer strings", async () => {
      generate.mockImplementationOnce(async (input: string) => ({ value: payload(input) }));
      await expect(loaderWith({ baseTranslations: phrases })("fr")).resolves.toEqual({
        empty: "FR Your cart is empty", out: "FR Log out", name: "FR Fresh Basket",
      });
      expect(generate.mock.calls.map((call) => sent(call).length)).toEqual([3, 2, 1]);
    });

    it("keeps a few unchanged strings, such as names", async () => {
      translateWith((text) => (text === "Fresh Basket" ? text : prefix(text)));
      const map = await loaderWith({ baseTranslations: phrases })("fr");
      expect(map.name).toBe("Fresh Basket");
      expect(generate).toHaveBeenCalledTimes(1);
    });

    it("fails, and saves nothing as translated, when it only ever copies", async () => {
      translateWith((text) => text);
      const load = loaderWith({ baseTranslations: phrases });
      await expect(load("fr")).rejects.toThrow("couldn't translate any string");

      translateWith(prefix);
      await expect(load("fr")).resolves.toHaveProperty("out", "FR Log out");
    });

    it("accepts copies between variants of one language", async () => {
      translateWith((text) => text);
      const load = loaderWith({ baseTranslations: phrases, locales: ["en-GB"] });
      await expect(load("en-GB")).resolves.toEqual(phrases);
      expect(generate).toHaveBeenCalledTimes(1);
    });
  });

  it("doesn't record a language as translated when no string came back usable", async () => {
    translateWith(() => "");
    const load = loaderWith();
    await expect(load("fr")).rejects.toThrow("couldn't translate any string");

    translateWith(prefix);
    await expect(load("fr")).resolves.toEqual(french);
  });
});

describe("going to the background", () => {
  // The preset's AppState mock has a jest.fn where the real module has a string.
  const appState = AppState as unknown as { currentState: unknown };
  const original = appState.currentState;
  afterEach(() => {
    appState.currentState = original;
  });

  it("waits until the app is active again, then retries", async () => {
    let onChange: ((state: string) => void) | undefined;
    const remove = jest.fn();
    jest.spyOn(AppState, "addEventListener").mockImplementation(((
      _type: string,
      listener: (state: string) => void
    ) => {
      onChange = listener;
      return { remove };
    }) as unknown as typeof AppState.addEventListener);
    appState.currentState = "background";
    generate.mockRejectedValueOnce(modelError("ERR_APP_BACKGROUND"));

    const job = loaderWith()("fr");
    await new Promise((resolve) => setTimeout(resolve, 450));
    expect(onChange).toBeDefined();
    expect(generate).toHaveBeenCalledTimes(1);

    onChange!("inactive");
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(generate).toHaveBeenCalledTimes(1);

    onChange!("active");
    await expect(job).resolves.toEqual(french);
    expect(generate).toHaveBeenCalledTimes(2);
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("stops retrying after a few interruptions", async () => {
    appState.currentState = "active";
    generate.mockRejectedValue(modelError("ERR_APP_BACKGROUND"));
    await expect(loaderWith()("fr")).rejects.toThrow("ERR_APP_BACKGROUND");
    expect(generate).toHaveBeenCalledTimes(6);
  });
});

describe("jobs and cache", () => {
  it("shares one job between calls for the same locale", async () => {
    const load = loaderWith();
    const [first, second] = await Promise.all([load("fr"), load("fr")]);
    expect(first).toEqual(french);
    expect(second).toBe(first);
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("sends one request at a time, across locales", async () => {
    let active = 0;
    let most = 0;
    generate.mockImplementation(async (input: string) => {
      most = Math.max(most, ++active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active--;
      return { value: payload(input) };
    });
    const load = loaderWith({ chunkSize: 1 });
    await Promise.all([load("fr"), load("de")]);
    expect(generate).toHaveBeenCalledTimes(6);
    expect(most).toBe(1);
  });

  it("serves a finished translation from the cache without asking the model anything", async () => {
    await loaderWith()("fr");
    generate.mockClear();
    getAvailability.mockReset().mockResolvedValue({ status: "unavailable", reason: "intelligence-disabled" });

    await expect(loaderWith()("fr")).resolves.toEqual(french);
    expect(generate).not.toHaveBeenCalled();
    expect(getAvailability).not.toHaveBeenCalled();
  });

  it("translates again when the base translations change", async () => {
    await loaderWith()("fr");
    generate.mockClear();

    const map = await loaderWith({ baseTranslations: { save: "Save all" } })("fr");
    expect(map).toEqual({ save: "FR Save all" });
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("resumes an interrupted job from the strings already translated", async () => {
    failOn("Save", "ERR_RATE_LIMITED");
    const load = loaderWith({ chunkSize: 2 });
    await expect(load("fr")).rejects.toThrow("ERR_RATE_LIMITED");

    translateWith(prefix);
    generate.mockClear();
    await expect(load("fr")).resolves.toEqual(french);
    expect(allSent()).toEqual(["Save"]);
  });

  it("ignores a cache record it can't read", async () => {
    await loaderWith()("fr");
    for (const key of store.keys()) store.set(key, "{not json");
    generate.mockClear();

    await expect(loaderWith()("fr")).resolves.toEqual(french);
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("writes nothing with cache: false, and still translates once per loader", async () => {
    const load = loaderWith({ cache: false });
    await expect(load("fr")).resolves.toEqual(french);
    await expect(load("fr")).resolves.toEqual(french);
    expect(generate).toHaveBeenCalledTimes(1);
    expect(store.size).toBe(0);
  });
});

describe("with RTLProvider", () => {
  it("flips to RTL on setLocale and then shows the translated strings", async () => {
    translateWith((text) => `ع ${text}`);
    const load = loaderWith();
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <RTLProvider defaultLocale="en" fallbackLocale="en" loadTranslations={load}>
        {children}
      </RTLProvider>
    );
    const { result } = renderHook(() => useRTL(), { wrapper });
    await act(async () => {});
    expect(result.current.t("save")).toBe("Save");

    await act(async () => {
      result.current.setLocale("ar");
      await load("ar");
    });
    expect(result.current.direction).toBe("rtl");
    expect(result.current.t("save")).toBe("ع Save");
    expect(result.current.t("home.greeting", { name: "Ali" })).toBe("ع Hi Ali");
    expect(generate).toHaveBeenCalledTimes(1);
  });
});
