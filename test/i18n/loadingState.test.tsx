import React from "react";
import { act, renderHook } from "@testing-library/react-native";
import { RTLProvider, useRTL } from "../../src";
import type { TranslationMap } from "../../src";

function setup() {
  const pending: Record<string, (map: TranslationMap) => void> = {};
  const loadTranslations = (locale: string) =>
    locale === "en"
      ? Promise.resolve({ hello: "Hello" })
      : new Promise<TranslationMap>((resolve) => {
          pending[locale] = resolve;
        });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <RTLProvider defaultLocale="en" fallbackLocale="en" loadTranslations={loadTranslations}>
      {children}
    </RTLProvider>
  );
  return { pending, ...renderHook(() => useRTL(), { wrapper }) };
}

describe("isLoadingTranslations", () => {
  it("clears when the user switches back to a loaded locale mid-load", async () => {
    const { result } = setup();
    await act(async () => {});

    await act(async () => result.current.setLocale("fr"));
    expect(result.current.isLoadingTranslations).toBe(true);

    await act(async () => result.current.setLocale("en"));
    expect(result.current.isLoadingTranslations).toBe(false);
  });

  it("stays on for a second slow locale and clears when that one arrives", async () => {
    const { result, pending } = setup();
    await act(async () => {});

    await act(async () => result.current.setLocale("fr"));
    await act(async () => result.current.setLocale("de"));
    await act(async () => pending.fr!({ hello: "Bonjour" }));
    expect(result.current.isLoadingTranslations).toBe(true);

    await act(async () => pending.de!({ hello: "Hallo" }));
    expect(result.current.isLoadingTranslations).toBe(false);
    expect(result.current.t("hello")).toBe("Hallo");
  });
});
