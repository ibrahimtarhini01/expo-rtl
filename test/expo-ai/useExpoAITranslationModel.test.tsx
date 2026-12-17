import { AppState, Platform } from "react-native";
import { act, renderHook } from "@testing-library/react-native";
import * as ExpoAI from "expo-ai";
import {
  useExpoAITranslationLocales,
  useExpoAITranslationModel,
  type ExpoAITranslationModelOptions,
  type ExpoAITranslationOptions,
} from "../../src/expo-ai";
import { resetExpoAITranslationModel } from "../../src/expo-ai/model";

jest.mock("expo-ai", () => ({
  getAvailabilityAsync: jest.fn(),
  generateAsync: jest.fn(),
  prepareAsync: jest.fn(),
}));

const getAvailability = ExpoAI.getAvailabilityAsync as unknown as jest.Mock;
const prepare = ExpoAI.prepareAsync as unknown as jest.Mock;

const available = { status: "available", capabilities: { contextTokens: 8192 } };
const unavailable = (reason: string) => ({ status: "unavailable", reason });
const pending = (status: string, progress: number | null = null) => ({ status, progress });
const coded = (code: string, message = code) => Object.assign(new Error(message), { code });

/** One `prepareAsync` call, which the test settles by hand. */
interface Download {
  options: {
    allowDownload: boolean;
    signal: AbortSignal;
    onProgress: (progress: number | null) => void;
  };
  resolve: (availability: unknown) => void;
  reject: (error: unknown) => void;
}
let downloads: Download[];

let appStateListeners: Set<(state: string) => void>;
const returnToApp = () =>
  act(async () => {
    appStateListeners.forEach((listener) => listener("active"));
  });

beforeEach(() => {
  resetExpoAITranslationModel();
  jest.replaceProperty(Platform, "OS", "android");
  appStateListeners = new Set();
  jest.spyOn(AppState, "addEventListener").mockImplementation(((_: string, listener: (state: string) => void) => {
    appStateListeners.add(listener);
    return { remove: () => void appStateListeners.delete(listener) };
  }) as unknown as typeof AppState.addEventListener);

  getAvailability.mockReset().mockResolvedValue(pending("downloadable"));
  downloads = [];
  prepare.mockReset().mockImplementation(
    (options: Download["options"]) =>
      new Promise((resolve, reject) => {
        downloads.push({ options, resolve, reject });
        // Like expo-ai: aborting the signal rejects the call
        options.signal.addEventListener("abort", () => reject(coded("ERR_ABORTED")));
      })
  );
});

afterEach(() => {
  jest.useRealTimers();
});

async function mount(options?: ExpoAITranslationModelOptions) {
  const hook = renderHook(() => useExpoAITranslationModel(options));
  await act(async () => {});
  return hook;
}

type Hook = Awaited<ReturnType<typeof mount>>;
const download = (hook: Hook) => act(async () => hook.result.current.download());
const progress = (attempt: Download, value: number | null) => act(async () => attempt.options.onProgress(value));
const finish = (attempt: Download, availability: unknown = available) => act(async () => attempt.resolve(availability));
const fail = (attempt: Download, error: unknown) => act(async () => attempt.reject(error));
const wait = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

describe("the model's status", () => {
  it("is checking until the model answers", async () => {
    getAvailability.mockReturnValue(new Promise(() => {}));
    const { result } = await mount();
    expect(result.current).toEqual({
      status: "checking",
      progress: null,
      error: null,
      reason: null,
      canDownload: false,
      download: expect.any(Function),
    });
  });

  it("asks without naming a language", async () => {
    await mount();
    expect(getAvailability.mock.calls).toEqual([[{}]]);
  });

  it("is available, with nothing to download", async () => {
    getAvailability.mockResolvedValue(available);
    const { result } = await mount();
    expect(result.current).toMatchObject({ status: "available", canDownload: false });
  });

  it("is unavailable, with expo-ai's reason", async () => {
    getAvailability.mockResolvedValue(unavailable("unsupported-device"));
    const { result } = await mount();
    expect(result.current).toMatchObject({ status: "unavailable", reason: "unsupported-device", canDownload: false });
  });

  it("is downloadable on Android", async () => {
    const { result } = await mount();
    expect(result.current).toMatchObject({ status: "downloadable", canDownload: true });
  });

  it("is downloading after a relaunch in the middle of a download, and can be picked up again", async () => {
    getAvailability.mockResolvedValue(pending("downloading", 0.4));
    const hook = await mount();
    expect(hook.result.current).toMatchObject({ status: "downloading", progress: 0.4, canDownload: true });

    await download(hook);
    expect(downloads).toHaveLength(1);
    expect(hook.result.current).toMatchObject({ status: "downloading", canDownload: false });
  });

  it("is an error when the check fails", async () => {
    getAvailability.mockRejectedValue(coded("ERR_AVAILABILITY_FAILED", "Could not read it"));
    const { result } = await mount();
    expect(result.current).toMatchObject({
      status: "error",
      error: { code: "ERR_AVAILABILITY_FAILED", message: "Could not read it" },
      canDownload: true,
    });
  });
});

describe("downloading", () => {
  it("never starts by itself", async () => {
    await mount();
    await returnToApp();
    expect(prepare).not.toHaveBeenCalled();
  });

  it("starts with download(), allowing the download and naming no language", async () => {
    const hook = await mount();
    await download(hook);
    expect(prepare.mock.calls).toEqual([
      [{ allowDownload: true, signal: expect.anything(), onProgress: expect.any(Function) }],
    ]);
    expect(hook.result.current).toMatchObject({ status: "downloading", progress: null, canDownload: false });
  });

  it("reports progress, known or not", async () => {
    const hook = await mount();
    await download(hook);
    await progress(downloads[0], 0.25);
    expect(hook.result.current.progress).toBe(0.25);
    await progress(downloads[0], null);
    expect(hook.result.current.progress).toBeNull();
  });

  it("is available when the download finishes", async () => {
    const hook = await mount();
    await download(hook);
    await finish(downloads[0]);
    expect(hook.result.current).toMatchObject({ status: "available", progress: null, error: null, canDownload: false });
  });

  it("ignores download() while a download is running", async () => {
    const hook = await mount();
    await download(hook);
    await download(hook);
    expect(prepare).toHaveBeenCalledTimes(1);
    expect(downloads[0].options.signal.aborted).toBe(false);
  });

  it("starts once when download() is called twice in the same tick", async () => {
    const hook = await mount();
    await act(async () => {
      hook.result.current.download();
      hook.result.current.download();
    });
    expect(prepare).toHaveBeenCalledTimes(1);
  });

  it("ignores download() when the model is already available", async () => {
    getAvailability.mockResolvedValue(available);
    const hook = await mount();
    await download(hook);
    expect(prepare).not.toHaveBeenCalled();
  });

  it("is unavailable when the download call says so", async () => {
    const hook = await mount();
    await download(hook);
    await finish(downloads[0], unavailable("unsupported-device"));
    expect(hook.result.current).toMatchObject({ status: "unavailable", reason: "unsupported-device", canDownload: false });
  });

  it.each(["downloadable", "downloading"])("is an error when the call ends with the model still %s", async (status) => {
    const hook = await mount();
    await download(hook);
    await finish(downloads[0], pending(status));
    expect(hook.result.current).toMatchObject({
      status: "error",
      error: { code: "ERR_DOWNLOAD_INCOMPLETE", message: expect.stringContaining(status) },
      canDownload: true,
    });
  });

  it.each([
    ["an error with a code", coded("ERR_PREPARATION_FAILED", "Preparation failed"), { code: "ERR_PREPARATION_FAILED", message: "Preparation failed" }],
    ["an error without one", new Error("boom"), { code: "ERR_DOWNLOAD_FAILED", message: "boom" }],
    ["something that isn't an error", "nope", { code: "ERR_DOWNLOAD_FAILED", message: "nope" }],
  ])("is an error after %s", async (_, thrown, error) => {
    const hook = await mount();
    await download(hook);
    await fail(downloads[0], thrown);
    expect(hook.result.current).toMatchObject({ status: "error", error, canDownload: true });
  });

  it("is an error when prepareAsync throws synchronously", async () => {
    prepare.mockImplementation(() => {
      throw coded("ERR_OPTIONS_INVALID");
    });
    const hook = await mount();
    await download(hook);
    expect(hook.result.current).toMatchObject({ status: "error", error: { code: "ERR_OPTIONS_INVALID" } });
  });

  it("can be retried after a failure", async () => {
    const hook = await mount();
    await download(hook);
    await fail(downloads[0], coded("ERR_PREPARATION_FAILED"));

    await download(hook);
    expect(downloads).toHaveLength(2);
    expect(hook.result.current).toMatchObject({ status: "downloading", error: null });
    await finish(downloads[1]);
    expect(hook.result.current.status).toBe("available");
  });

  it("keeps going when the screen that started it is closed", async () => {
    const first = await mount();
    await download(first);
    first.unmount();

    await progress(downloads[0], 0.7);
    getAvailability.mockResolvedValue(pending("downloading"));
    const second = await mount();
    expect(second.result.current).toMatchObject({ status: "downloading", progress: 0.7, canDownload: false });
    expect(downloads[0].options.signal.aborted).toBe(false);
  });

  it("is shared by every component that uses the hook", async () => {
    const one = await mount();
    const two = await mount();
    await download(one);
    await progress(downloads[0], 0.5);
    expect(two.result.current).toMatchObject({ status: "downloading", progress: 0.5 });
  });
});

describe("a download that stalls", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  async function startDownload(options?: ExpoAITranslationModelOptions) {
    const hook = await mount(options);
    await download(hook);
    return hook;
  }

  it("is an error after a minute without progress", async () => {
    const hook = await startDownload();
    await wait(59_999);
    expect(hook.result.current.status).toBe("downloading");
    await wait(1);
    expect(hook.result.current).toMatchObject({
      status: "error",
      error: { code: "ERR_DOWNLOAD_STALLED", message: expect.stringContaining("60 seconds") },
      canDownload: true,
    });
  });

  it("is not cancelled", async () => {
    await startDownload();
    await wait(60_000);
    expect(downloads[0].options.signal.aborted).toBe(false);
  });

  it.each([0.1, null])("counts the minute from the last progress event (%p)", async (value) => {
    const hook = await startDownload();
    await wait(50_000);
    await progress(downloads[0], value);
    await wait(50_000);
    expect(hook.result.current.status).toBe("downloading");
    await wait(10_000);
    expect(hook.result.current.status).toBe("error");
  });

  it("takes stallTimeoutMs", async () => {
    const hook = await startDownload({ stallTimeoutMs: 5_000 });
    await wait(5_000);
    expect(hook.result.current.error?.code).toBe("ERR_DOWNLOAD_STALLED");
  });

  it("is downloading again when progress arrives late", async () => {
    const hook = await startDownload();
    await wait(60_000);
    await progress(downloads[0], 0.9);
    expect(hook.result.current).toMatchObject({ status: "downloading", progress: 0.9, error: null, canDownload: false });
    await wait(60_000);
    expect(hook.result.current.error?.code).toBe("ERR_DOWNLOAD_STALLED");
  });

  it("is available when it finishes late", async () => {
    const hook = await startDownload();
    await wait(60_000);
    await finish(downloads[0]);
    expect(hook.result.current).toMatchObject({ status: "available", error: null });
  });

  it("is cancelled by a retry, and nothing it says afterwards counts", async () => {
    const hook = await startDownload();
    await wait(60_000);
    await download(hook);

    expect(downloads).toHaveLength(2);
    expect(downloads[0].options.signal.aborted).toBe(true);
    expect(downloads[1].options.signal.aborted).toBe(false);
    expect(hook.result.current).toMatchObject({ status: "downloading", progress: null, error: null });

    await progress(downloads[0], 0.99);
    expect(hook.result.current.progress).toBeNull();
    await progress(downloads[1], 0.2);
    expect(hook.result.current).toMatchObject({ status: "downloading", progress: 0.2 });
  });

  it.each([
    ["finishes", () => finish(downloads[0]), "available"],
    ["fails", () => fail(downloads[0], coded("ERR_PREPARATION_FAILED")), "error"],
    ["is found done by a re-check", () => (getAvailability.mockResolvedValue(available), returnToApp()), "available"],
  ])("doesn't time out after it %s", async (_, end, status) => {
    const hook = await startDownload();
    await end();
    const settled = hook.result.current;
    expect(settled.status).toBe(status);
    await wait(600_000);
    expect(hook.result.current).toBe(settled);
  });

  it("is over when a re-check finds the model unavailable", async () => {
    const hook = await startDownload();
    await wait(60_000);
    getAvailability.mockResolvedValue(unavailable("intelligence-disabled"));
    await returnToApp();
    expect(hook.result.current).toMatchObject({ status: "unavailable", reason: "intelligence-disabled" });
    expect(downloads[0].options.signal.aborted).toBe(true);
  });
});

describe("coming back to the app", () => {
  it("checks the model again", async () => {
    const { result } = await mount();
    getAvailability.mockResolvedValue(available);
    await returnToApp();
    expect(result.current.status).toBe("available");
  });

  it("doesn't check when the app goes to the background", async () => {
    await mount();
    await act(async () => appStateListeners.forEach((listener) => listener("background")));
    expect(getAvailability).toHaveBeenCalledTimes(1);
  });

  it("doesn't hide a running download", async () => {
    const hook = await mount();
    await download(hook);
    await progress(downloads[0], 0.3);
    await returnToApp();
    expect(hook.result.current).toMatchObject({ status: "downloading", progress: 0.3, canDownload: false });

    getAvailability.mockResolvedValue(unavailable("unsupported-device"));
    await returnToApp();
    expect(hook.result.current).toMatchObject({ status: "downloading", progress: 0.3 });
  });

  it.each(["downloadable", "downloading"])("keeps a download's error while the model is %s", async (status) => {
    const hook = await mount();
    await download(hook);
    await fail(downloads[0], coded("ERR_PREPARATION_FAILED"));
    getAvailability.mockResolvedValue(pending(status));
    await returnToApp();
    expect(hook.result.current).toMatchObject({ status: "error", error: { code: "ERR_PREPARATION_FAILED" } });
  });

  it.each([
    ["available", available],
    ["unavailable", unavailable("unsupported-device")],
  ])("replaces a download's error once the model is %s", async (status, answer) => {
    const hook = await mount();
    await download(hook);
    await fail(downloads[0], coded("ERR_PREPARATION_FAILED"));
    getAvailability.mockResolvedValue(answer);
    await returnToApp();
    expect(hook.result.current).toMatchObject({ status, error: null });
  });

  it("replaces a failed check's error with any answer", async () => {
    getAvailability.mockRejectedValueOnce(coded("ERR_AVAILABILITY_FAILED"));
    const { result } = await mount();
    await returnToApp();
    expect(result.current).toMatchObject({ status: "downloadable", error: null });
  });

  it("keeps the last answer when a later check fails", async () => {
    getAvailability.mockResolvedValue(available);
    const { result } = await mount();
    getAvailability.mockRejectedValue(coded("ERR_AVAILABILITY_FAILED"));
    await returnToApp();
    expect(result.current).toMatchObject({ status: "available", error: null });
  });

  it("ignores a check that was asked before the download finished", async () => {
    const hook = await mount();
    await download(hook);
    let answer: (value: unknown) => void = () => {};
    getAvailability.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await returnToApp();
    await finish(downloads[0]);
    await act(async () => answer(pending("downloadable")));
    expect(hook.result.current.status).toBe("available");
  });

  it("is listened for once, and only while the hook is mounted", async () => {
    const one = await mount();
    const two = await mount();
    expect(appStateListeners.size).toBe(1);
    one.unmount();
    expect(appStateListeners.size).toBe(1);
    two.unmount();
    expect(appStateListeners.size).toBe(0);
  });
});

describe("where the app can't start a download", () => {
  it.each(["downloadable", "not-ready"])("iOS reports %s as not-ready", async (status) => {
    jest.replaceProperty(Platform, "OS", "ios");
    getAvailability.mockResolvedValue(pending(status));
    const hook = await mount();
    expect(hook.result.current).toMatchObject({ status: "not-ready", canDownload: false });

    await download(hook);
    expect(prepare).not.toHaveBeenCalled();
  });

  it.each([
    ["downloading", () => getAvailability.mockResolvedValue(pending("downloading"))],
    ["error", () => getAvailability.mockRejectedValue(coded("ERR_AVAILABILITY_FAILED"))],
  ])("iOS offers no button while %s", async (status, arrange) => {
    jest.replaceProperty(Platform, "OS", "ios");
    arrange();
    const { result } = await mount();
    expect(result.current).toMatchObject({ status, canDownload: false });
  });

  it("web can", async () => {
    jest.replaceProperty(Platform, "OS", "web");
    const hook = await mount();
    expect(hook.result.current.canDownload).toBe(true);
  });

  it("an expo-ai without prepareAsync offers no button", async () => {
    const module = jest.requireMock("expo-ai") as { prepareAsync?: unknown };
    module.prepareAsync = undefined;
    try {
      const { result } = await mount();
      expect(result.current).toMatchObject({ status: "downloadable", canDownload: false });
    } finally {
      module.prepareAsync = prepare;
    }
  });
});

describe("leaving the app during a download", () => {
  // The preset's AppState mock has a jest.fn where the real module has a string.
  const appState = AppState as unknown as { currentState: unknown };
  const original = appState.currentState;
  beforeEach(() => {
    jest.useFakeTimers();
    appState.currentState = "background";
  });
  afterEach(() => {
    appState.currentState = original;
  });

  const leave = async (attempt: Download) => {
    await fail(attempt, coded("ERR_APP_BACKGROUND"));
    await wait(300);
  };

  it("goes on when the app comes back, without showing an error", async () => {
    const hook = await mount();
    await download(hook);
    await progress(downloads[0], 0.3);
    await leave(downloads[0]);
    expect(downloads).toHaveLength(1);
    expect(hook.result.current).toMatchObject({ status: "downloading", progress: 0.3, canDownload: false });

    appState.currentState = "active";
    await returnToApp();
    expect(downloads).toHaveLength(2);
    expect(downloads[1].options.signal.aborted).toBe(false);
    await finish(downloads[1]);
    expect(hook.result.current.status).toBe("available");
  });

  it("doesn't count the time in the background as a stall", async () => {
    const hook = await mount();
    await download(hook);
    await leave(downloads[0]);
    await wait(10 * 60_000);
    expect(hook.result.current.status).toBe("downloading");
  });

  it("gives up after five times in a row", async () => {
    const hook = await mount();
    await download(hook);
    for (let i = 0; i < 5; i++) {
      await leave(downloads[i]);
      await returnToApp();
    }
    expect(downloads).toHaveLength(6);
    await fail(downloads[5], coded("ERR_APP_BACKGROUND"));
    expect(hook.result.current).toMatchObject({ status: "error", error: { code: "ERR_APP_BACKGROUND" } });
  });

  it("counts again after progress", async () => {
    const hook = await mount();
    await download(hook);
    for (let i = 0; i < 5; i++) {
      await leave(downloads[i]);
      await returnToApp();
    }
    await progress(downloads[5], 0.5);
    await leave(downloads[5]);
    await returnToApp();
    expect(downloads).toHaveLength(7);
    expect(hook.result.current.status).toBe("downloading");
  });
});

describe("the language picker", () => {
  const options: ExpoAITranslationOptions = {
    baseLocale: "en",
    baseTranslations: { save: "Save" },
    locales: ["fr", "de"],
    androidLocales: ["fr", "de"],
    bundledLocales: ["ar"],
    cache: false,
    // Otherwise a downloadable model is offered already: picking it downloads it.
    autoDownload: false,
  };

  it("lists the AI languages once the download finishes, without being remounted", async () => {
    const picker = renderHook(() => useExpoAITranslationLocales(options));
    const hook = await mount();
    expect(picker.result.current).toEqual({ locales: ["en", "ar"], isChecking: false });

    await download(hook);
    getAvailability.mockResolvedValue(available);
    await finish(downloads[0]);
    expect(picker.result.current).toEqual({ locales: ["en", "ar", "fr", "de"], isChecking: false });
  });

  it("lists them when coming back to the app finds the model ready", async () => {
    const picker = renderHook(() => useExpoAITranslationLocales(options));
    await mount();
    getAvailability.mockResolvedValue(available);
    await returnToApp();
    expect(picker.result.current.locales).toEqual(["en", "ar", "fr", "de"]);
  });

  it("keeps its list while it checks again", async () => {
    getAvailability.mockResolvedValue(available);
    const picker = renderHook(() => useExpoAITranslationLocales(options));
    await act(async () => {});
    expect(picker.result.current.locales).toEqual(["en", "ar", "fr", "de"]);

    let answer: (value: unknown) => void = () => {};
    getAvailability
      .mockReturnValueOnce(Promise.resolve(available)) // the model hook's own check
      .mockReturnValue(new Promise((resolve) => (answer = resolve))); // the picker's second look
    await mount();
    expect(getAvailability).toHaveBeenCalledTimes(3);
    expect(picker.result.current).toEqual({ locales: ["en", "ar", "fr", "de"], isChecking: false });
    await act(async () => answer(available));
  });

  it("doesn't check again for progress or for a failed download", async () => {
    renderHook(() => useExpoAITranslationLocales(options));
    const hook = await mount();
    const checks = getAvailability.mock.calls.length;

    await download(hook);
    await progress(downloads[0], 0.5);
    await fail(downloads[0], coded("ERR_PREPARATION_FAILED"));
    expect(getAvailability).toHaveBeenCalledTimes(checks);
  });
});
