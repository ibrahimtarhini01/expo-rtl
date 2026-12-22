import React from "react";
import { AppState, Platform, Text } from "react-native";
import { act, render, renderHook, screen } from "@testing-library/react-native";
import * as ExpoAI from "expo-ai";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { RTLProvider, useRTL, type RTLProviderProps } from "../../src";
import {
  createExpoAITranslationLoader,
  useExpoAITranslationStatus,
  type ExpoAITranslationOptions,
} from "../../src/expo-ai";
import { resetExpoAITranslationModel } from "../../src/expo-ai/model";

jest.mock("expo-ai", () => ({
  getAvailabilityAsync: jest.fn(),
  generateAsync: jest.fn(),
  prepareAsync: jest.fn(),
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

let mockDeviceLocale = "en";
jest.mock("expo-localization", () => ({ getLocales: () => [{ languageTag: mockDeviceLocale }] }), {
  virtual: true,
});

const store = (AsyncStorage as unknown as { store: Map<string, string> }).store;
const getAvailability = ExpoAI.getAvailabilityAsync as unknown as jest.Mock;
const generate = ExpoAI.generateAsync as unknown as jest.Mock;
const prepare = ExpoAI.prepareAsync as unknown as jest.Mock;
const coded = (code: string) => Object.assign(new Error(code), { code });

const options: ExpoAITranslationOptions = {
  baseLocale: "en",
  baseTranslations: { save: "Save" },
  locales: ["fr"],
  androidLocales: ["fr"],
  cache: false,
};

interface Download {
  options: { signal: AbortSignal; onProgress: (progress: number | null) => void };
  resolve: (availability: unknown) => void;
  reject: (error: unknown) => void;
}
let downloads: Download[];
let modelStatus: string;
let appStateListeners: Set<(state: string) => void>;

let rtl: ReturnType<typeof useRTL>;
let status: ReturnType<typeof useExpoAITranslationStatus>;
/** Each render's status and string, as `status:text`. */
let seen: string[];

function Probe() {
  rtl = useRTL();
  status = useExpoAITranslationStatus();
  const text = rtl.t("save");
  seen.push(`${status.status}:${text}`);
  return <Text>{text}</Text>;
}

function App(props: Omit<RTLProviderProps, "children">) {
  return (
    <RTLProvider fallbackLocale="en" {...props}>
      <Probe />
    </RTLProvider>
  );
}

const flush = () =>
  act(async () => {
    for (let i = 0; i < 50; i++) await Promise.resolve();
  });
const pick = async (locale: string) => {
  act(() => rtl.setLocale(locale));
  await flush();
};
const finishDownload = async (download: Download) => {
  modelStatus = "available";
  await act(async () => download.resolve({ status: "available", capabilities: {} }));
  await flush();
};

beforeEach(() => {
  resetExpoAITranslationModel();
  store.clear();
  mockDeviceLocale = "en";
  seen = [];
  jest.replaceProperty(Platform, "OS", "android");
  jest.spyOn(console, "warn").mockImplementation(() => {});
  appStateListeners = new Set();
  jest.spyOn(AppState, "addEventListener").mockImplementation(((_: string, listener: (state: string) => void) => {
    appStateListeners.add(listener);
    return { remove: () => void appStateListeners.delete(listener) };
  }) as unknown as typeof AppState.addEventListener);

  modelStatus = "downloadable";
  getAvailability
    .mockReset()
    .mockImplementation(async () =>
      modelStatus === "available"
        ? { status: "available", capabilities: {} }
        : { status: modelStatus, progress: null }
    );
  generate.mockReset().mockImplementation(async (input: string) => ({
    value: Object.fromEntries(Object.entries(JSON.parse(input.slice(input.indexOf("{")))).map(([k, v]) => [k, `~${v}`])),
  }));
  downloads = [];
  prepare.mockReset().mockImplementation(
    (opts: Download["options"]) =>
      new Promise((resolve, reject) => {
        downloads.push({ options: opts, resolve, reject });
        opts.signal.addEventListener("abort", () => reject(coded("ERR_ABORTED")));
      })
  );
});

afterEach(() => {
  jest.useRealTimers();
});

describe("picking a language", () => {
  it("downloads the model, then translates and shows the language", async () => {
    render(<App loadTranslations={createExpoAITranslationLoader(options)} defaultLocale="en" />);
    await flush();
    expect(prepare).not.toHaveBeenCalled();
    expect(status.status).toBe("ready");

    const from = seen.length;
    await pick("fr");
    expect(prepare).toHaveBeenCalledTimes(1);
    expect(status).toMatchObject({ status: "downloading", progress: null });
    // The base language shows during the download
    expect(screen.getByText("Save")).toBeTruthy();

    await act(async () => downloads[0].options.onProgress(0.4));
    expect(status).toMatchObject({ status: "downloading", progress: 0.4 });

    await finishDownload(downloads[0]);
    expect(screen.getByText("~Save")).toBeTruthy();
    expect(status).toMatchObject({ status: "ready" });
    // Never ready before the translated strings are on screen
    expect(seen.slice(from)).not.toContain("ready:Save");
    expect(seen.slice(from)).toContain("translating:Save");
  });

  it("downloads when a controlled locale changes", async () => {
    const loadTranslations = createExpoAITranslationLoader(options);
    const view = render(<App loadTranslations={loadTranslations} locale="en" />);
    await flush();
    view.rerender(<App loadTranslations={loadTranslations} locale="fr" />);
    await flush();
    expect(prepare).toHaveBeenCalledTimes(1);
    await finishDownload(downloads[0]);
    expect(screen.getByText("~Save")).toBeTruthy();
  });

  it("doesn't download when a controlled locale first arrives after mount", async () => {
    const loadTranslations = createExpoAITranslationLoader(options);
    const view = render(<App loadTranslations={loadTranslations} />);
    await flush();
    view.rerender(<App loadTranslations={loadTranslations} locale="fr" />);
    await flush();
    expect(prepare).not.toHaveBeenCalled();
    expect(status.status).toBe("error");

    view.rerender(<App loadTranslations={loadTranslations} locale="en" />);
    await flush();
    view.rerender(<App loadTranslations={loadTranslations} locale="fr" />);
    await flush();
    expect(prepare).toHaveBeenCalledTimes(1);
  });

  it("doesn't download with autoDownload: false", async () => {
    render(
      <App loadTranslations={createExpoAITranslationLoader({ ...options, autoDownload: false })} defaultLocale="en" />
    );
    await flush();
    await pick("fr");
    expect(prepare).not.toHaveBeenCalled();
    expect(status.status).toBe("unavailable");
    expect(screen.getByText("Save")).toBeTruthy();
  });

  it("never prepares on iOS", async () => {
    jest.replaceProperty(Platform, "OS", "ios");
    render(<App loadTranslations={createExpoAITranslationLoader(options)} defaultLocale="en" />);
    await flush();
    await pick("fr");
    act(() => status.retry());
    await flush();
    expect(prepare).not.toHaveBeenCalled();
    expect(status.status).toBe("unavailable");
  });

  it("keeps downloading after switching back to the base language", async () => {
    render(<App loadTranslations={createExpoAITranslationLoader(options)} defaultLocale="en" />);
    await flush();
    await pick("fr");
    await pick("en");
    expect(status.status).toBe("ready");
    expect(downloads[0].options.signal.aborted).toBe(false);

    await finishDownload(downloads[0]);
    await pick("fr");
    expect(screen.getByText("~Save")).toBeTruthy();
    expect(prepare).toHaveBeenCalledTimes(1);
  });
});

describe("launching", () => {
  it("doesn't download for a persisted language, and retry() does", async () => {
    store.set("@expo-rtl/locale", "fr");
    render(<App loadTranslations={createExpoAITranslationLoader(options)} defaultLocale="en" persistLocale />);
    await flush();
    expect(rtl.locale).toBe("fr");
    expect(prepare).not.toHaveBeenCalled();
    expect(status.status).toBe("error");

    act(() => status.retry());
    await flush();
    expect(prepare).toHaveBeenCalledTimes(1);
    expect(status.status).toBe("downloading");
    await finishDownload(downloads[0]);
    expect(screen.getByText("~Save")).toBeTruthy();
  });

  it("doesn't download for the device's language", async () => {
    mockDeviceLocale = "fr-FR";
    render(<App loadTranslations={createExpoAITranslationLoader(options)} />);
    await flush();
    expect(rtl.locale).toBe("fr-FR");
    expect(prepare).not.toHaveBeenCalled();
    expect(status.status).toBe("error");
  });

  it("translates once the model is downloaded some other way", async () => {
    render(<App loadTranslations={createExpoAITranslationLoader(options)} defaultLocale="fr" />);
    await flush();
    expect(status.status).toBe("error");
    modelStatus = "available";
    await act(async () => appStateListeners.forEach((listener) => listener("active")));
    await flush();
    expect(screen.getByText("~Save")).toBeTruthy();
    expect(status.status).toBe("ready");
  });

  it("shows the base strings while a download that was already running goes on", async () => {
    modelStatus = "downloading";
    render(<App loadTranslations={createExpoAITranslationLoader(options)} defaultLocale="fr" />);
    await flush();
    expect(prepare).toHaveBeenCalledTimes(1);
    expect(status.status).toBe("downloading");
    expect(screen.getByText("Save")).toBeTruthy();
  });
});

describe("a failed download", () => {
  it("doesn't start again by itself, only on retry()", async () => {
    const loadTranslations = createExpoAITranslationLoader(options);
    const view = render(<App loadTranslations={loadTranslations} defaultLocale="en" />);
    await flush();
    await pick("fr");
    await act(async () => downloads[0].reject(coded("ERR_PREPARATION_FAILED")));
    await flush();
    expect(status.status).toBe("error");

    // A re-render with a new fallback array re-runs the load effect
    view.rerender(<App loadTranslations={loadTranslations} defaultLocale="en" fallbackLocale={["en"]} />);
    await flush();
    await act(async () => appStateListeners.forEach((listener) => listener("active")));
    await flush();
    expect(prepare).toHaveBeenCalledTimes(1);

    act(() => status.retry());
    await flush();
    expect(prepare).toHaveBeenCalledTimes(2);
    expect(status.status).toBe("downloading");
    await finishDownload(downloads[1]);
    expect(screen.getByText("~Save")).toBeTruthy();
  });

  it("reports a stalled download as an error, and retry() starts a new one", async () => {
    jest.useFakeTimers();
    render(<App loadTranslations={createExpoAITranslationLoader(options)} defaultLocale="en" />);
    await flush();
    await pick("fr");
    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });
    expect(status.status).toBe("error");

    act(() => status.retry());
    await flush();
    expect(prepare).toHaveBeenCalledTimes(2);
    expect(downloads[0].options.signal.aborted).toBe(true);
    expect(status.status).toBe("downloading");
    await finishDownload(downloads[1]);
    expect(screen.getByText("~Save")).toBeTruthy();
  });

  it("goes on after the app was in the background", async () => {
    jest.useFakeTimers();
    const appState = AppState as unknown as { currentState: unknown };
    const original = appState.currentState;
    appState.currentState = "background";
    try {
      render(<App loadTranslations={createExpoAITranslationLoader(options)} defaultLocale="en" />);
      await flush();
      await pick("fr");
      await act(async () => downloads[0].reject(coded("ERR_APP_BACKGROUND")));
      await act(async () => {
        jest.advanceTimersByTime(300);
      });
      expect(status.status).toBe("downloading");

      appState.currentState = "active";
      await act(async () => appStateListeners.forEach((listener) => listener("active")));
      await flush();
      expect(prepare).toHaveBeenCalledTimes(2);
      await finishDownload(downloads[1]);
      expect(screen.getByText("~Save")).toBeTruthy();
    } finally {
      appState.currentState = original;
    }
  });
});

describe("useExpoAITranslationStatus", () => {
  it("is ready outside RTLProvider", () => {
    const { result } = renderHook(() => useExpoAITranslationStatus());
    expect(result.current).toMatchObject({ status: "ready", progress: null });
  });

  it("is ready with a loader that isn't expo-ai's", async () => {
    render(<App loadTranslations={async () => ({ save: "Sauver" })} defaultLocale="fr" />);
    await flush();
    expect(status.status).toBe("ready");
    expect(getAvailability).not.toHaveBeenCalled();
  });

  it("is unavailable for a language Android isn't allowed to translate into", async () => {
    render(
      <App loadTranslations={createExpoAITranslationLoader({ ...options, androidLocales: [] })} defaultLocale="fr" />
    );
    await flush();
    expect(status.status).toBe("unavailable");
  });
});
