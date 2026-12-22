import { Platform } from "react-native";
import { act, renderHook } from "@testing-library/react-native";
import * as ExpoAI from "expo-ai";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createExpoAITranslationLoader,
  useExpoAITranslationLocales,
  type ExpoAITranslationOptions,
} from "../../src/expo-ai";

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

const base = { save: "Save", cancel: "Cancel" };
const options: ExpoAITranslationOptions = {
  baseLocale: "en",
  baseTranslations: base,
  locales: ["fr", "de", "ja"],
  bundledLocales: ["ar"],
};

const available = { status: "available", capabilities: { contextTokens: 8192 } };
const unavailable = (reason: string) => ({ status: "unavailable", reason });

async function offered(opts: ExpoAITranslationOptions = options) {
  const { result } = renderHook(() => useExpoAITranslationLocales(opts));
  await act(async () => {});
  expect(result.current.isChecking).toBe(false);
  return result.current.locales;
}

beforeEach(() => {
  store.clear();
  getAvailability.mockReset().mockResolvedValue(available);
  generate.mockReset().mockImplementation(async (input: string) => ({ value: JSON.parse(input.slice(input.indexOf("{"))) }));
});

describe("on iOS", () => {
  it("adds the locales the model can translate into", async () => {
    await expect(offered()).resolves.toEqual(["en", "ar", "fr", "de", "ja"]);
  });

  it("checks each language by name and hides the ones the model rejects", async () => {
    getAvailability.mockImplementation(async ({ outputLanguage }) =>
      outputLanguage === "de" ? unavailable("unsupported-language") : available
    );
    await expect(offered()).resolves.toEqual(["en", "ar", "fr", "ja"]);
    expect(getAvailability.mock.calls).toEqual([
      [{ outputLanguage: "fr" }],
      [{ outputLanguage: "de" }],
      [{ outputLanguage: "ja" }],
    ]);
  });

  it.each(["intelligence-disabled", "unsupported-device", "module-unavailable"])(
    "offers only the base and bundled locales when the model is unavailable (%s)",
    async (reason) => {
      getAvailability.mockResolvedValue(unavailable(reason));
      await expect(offered()).resolves.toEqual(["en", "ar"]);
    }
  );

  it.each(["downloadable", "downloading", "not-ready"])("offers nothing while the model is %s", async (status) => {
    getAvailability.mockResolvedValue({ status, progress: null });
    await expect(offered()).resolves.toEqual(["en", "ar"]);
  });

  it("offers nothing when the availability check fails", async () => {
    getAvailability.mockRejectedValue(new Error("ERR_AVAILABILITY_FAILED"));
    await expect(offered()).resolves.toEqual(["en", "ar"]);
  });

  it("doesn't check the base or bundled locales, even when they are listed", async () => {
    await expect(offered({ ...options, locales: ["en", "ar", "fr"] })).resolves.toEqual(["en", "ar", "fr"]);
    expect(getAvailability.mock.calls).toEqual([[{ outputLanguage: "fr" }]]);
  });
});

describe("on Android", () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, "OS", "android");
  });

  it("offers no AI locales by default, without asking the model", async () => {
    await expect(offered()).resolves.toEqual(["en", "ar"]);
    expect(getAvailability).not.toHaveBeenCalled();
  });

  it("offers androidLocales after one check that names no language", async () => {
    await expect(offered({ ...options, androidLocales: ["fr", "de"] })).resolves.toEqual(["en", "ar", "fr", "de"]);
    expect(getAvailability.mock.calls).toEqual([[{}]]);
  });

  describe("while the model isn't downloaded", () => {
    const module = jest.requireMock("expo-ai") as { prepareAsync?: unknown };
    const android = { ...options, androidLocales: ["fr", "de"] };
    beforeEach(() => {
      module.prepareAsync = jest.fn();
    });
    afterEach(() => {
      delete module.prepareAsync;
    });

    it.each(["downloadable", "downloading"])("offers them while the model is %s, since a pick downloads it", async (status) => {
      getAvailability.mockResolvedValue({ status, progress: null });
      await expect(offered(android)).resolves.toEqual(["en", "ar", "fr", "de"]);
    });

    it("offers none of them with autoDownload: false", async () => {
      getAvailability.mockResolvedValue({ status: "downloadable", progress: null });
      await expect(offered({ ...android, autoDownload: false })).resolves.toEqual(["en", "ar"]);
    });

    it("offers none of them when expo-ai can't download the model", async () => {
      delete module.prepareAsync;
      getAvailability.mockResolvedValue({ status: "downloadable", progress: null });
      await expect(offered(android)).resolves.toEqual(["en", "ar"]);
    });

    it("offers none of them while the model is unavailable", async () => {
      getAvailability.mockResolvedValue(unavailable("unsupported-device"));
      await expect(offered(android)).resolves.toEqual(["en", "ar"]);
    });
  });
});

describe("cached translations", () => {
  it("keeps offering a language that was translated before AI was turned off", async () => {
    await createExpoAITranslationLoader(options)("fr");
    expect(generate).toHaveBeenCalledTimes(1);

    getAvailability.mockResolvedValue(unavailable("intelligence-disabled"));
    await expect(offered()).resolves.toEqual(["en", "ar", "fr"]);
  });

  it("doesn't count a half-finished translation", async () => {
    generate
      .mockImplementationOnce(async (input: string) => ({ value: JSON.parse(input.slice(input.indexOf("{"))) }))
      .mockRejectedValue(Object.assign(new Error("busy"), { code: "ERR_RATE_LIMITED" }));
    await expect(createExpoAITranslationLoader({ ...options, chunkSize: 1 })("fr")).rejects.toThrow("busy");
    expect(store.size).toBe(1);

    getAvailability.mockResolvedValue(unavailable("intelligence-disabled"));
    await expect(offered()).resolves.toEqual(["en", "ar"]);
  });

  it("doesn't count a translation of older base translations", async () => {
    await createExpoAITranslationLoader(options)("fr");

    getAvailability.mockResolvedValue(unavailable("intelligence-disabled"));
    await expect(offered({ ...options, baseTranslations: { save: "Save all" } })).resolves.toEqual(["en", "ar"]);
  });

  it("ignores the cache with cache: false", async () => {
    await createExpoAITranslationLoader(options)("fr");

    getAvailability.mockResolvedValue(unavailable("intelligence-disabled"));
    await expect(offered({ ...options, cache: false })).resolves.toEqual(["en", "ar"]);
  });
});

describe("state", () => {
  it("lists only the base and bundled locales while checking", async () => {
    let answer: (value: typeof available) => void = () => {};
    getAvailability.mockReturnValue(new Promise((resolve) => (answer = resolve)));

    const { result } = renderHook(() => useExpoAITranslationLocales({ ...options, locales: ["fr"] }));
    await act(async () => {});
    expect(result.current).toEqual({ locales: ["en", "ar"], isChecking: true });

    await act(async () => answer(available));
    expect(result.current).toEqual({ locales: ["en", "ar", "fr"], isChecking: false });
  });

  it("checks once when the options are written inline, and keeps `locales` stable", async () => {
    const { result, rerender } = renderHook(() =>
      useExpoAITranslationLocales({ ...options, locales: ["fr"], bundledLocales: ["ar"] })
    );
    await act(async () => {});
    const first = result.current.locales;

    rerender({});
    await act(async () => {});
    expect(getAvailability).toHaveBeenCalledTimes(1);
    expect(result.current.locales).toBe(first);
  });

  it("checks again when the listed locales change", async () => {
    const { result, rerender } = renderHook(
      (locales: string[]) => useExpoAITranslationLocales({ ...options, locales }),
      { initialProps: ["fr"] }
    );
    await act(async () => {});
    expect(result.current.locales).toEqual(["en", "ar", "fr"]);

    rerender(["de"]);
    expect(result.current).toEqual({ locales: ["en", "ar"], isChecking: true });
    await act(async () => {});
    expect(result.current.locales).toEqual(["en", "ar", "de"]);
  });
});
