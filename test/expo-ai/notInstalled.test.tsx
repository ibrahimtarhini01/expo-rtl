import { act, renderHook } from "@testing-library/react-native";
import {
  createExpoAITranslationLoader,
  getExpoAITranslationAvailability,
  useExpoAITranslationLocales,
  useExpoAITranslationModel,
  type ExpoAITranslationOptions,
} from "../../src/expo-ai";

// What `require("expo-ai")` does in an app that never installed the package
jest.mock("expo-ai", () => {
  throw new Error("Cannot find module 'expo-ai'");
});

const options: ExpoAITranslationOptions = {
  baseLocale: "en",
  baseTranslations: { save: "Save" },
  locales: ["fr", "de"],
  bundledLocales: ["ar"],
  cache: false,
};

describe("without the expo-ai package", () => {
  it("reports the model as unavailable", async () => {
    await expect(getExpoAITranslationAvailability("fr")).resolves.toEqual({
      status: "unavailable",
      reason: "module-unavailable",
    });
  });

  it("loads nothing, so the fallback language shows", async () => {
    await expect(createExpoAITranslationLoader(options)("fr")).resolves.toEqual({});
  });

  it("reports the model as unavailable to the model hook, with nothing to download", async () => {
    const { result } = renderHook(() => useExpoAITranslationModel());
    await act(async () => {});
    expect(result.current).toMatchObject({ status: "unavailable", reason: "module-unavailable", canDownload: false });
    act(() => result.current.download());
    expect(result.current.status).toBe("unavailable");
  });

  it("offers only the base and bundled locales", async () => {
    const { result } = renderHook(() => useExpoAITranslationLocales(options));
    await act(async () => {});
    expect(result.current).toEqual({ locales: ["en", "ar"], isChecking: false });
  });
});
