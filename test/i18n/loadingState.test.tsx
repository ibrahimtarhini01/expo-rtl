import React from "react";
import { act, render, renderHook, screen } from "@testing-library/react-native";
import { RTLProvider, Text, useRTL } from "../../src";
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

describe("loadingFallback", () => {
  it("shows from the first render and on a locale change, never raw keys", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const painted: string[] = [];
    let setLocale!: (locale: string) => void;
    const Greeting = () => {
      const { t, setLocale: set } = useRTL();
      setLocale = set;
      painted.push(t("hello"));
      return <Text>{t("hello")}</Text>;
    };
    const loadTranslations = async (locale: string) => ({ hello: locale === "fr" ? "Bonjour" : "Hello" });
    render(
      <RTLProvider defaultLocale="en" loadTranslations={loadTranslations} loadingFallback={<Loading />}>
        <Greeting />
      </RTLProvider>
    );
    expect(screen.getByTestId("loading")).toBeTruthy();
    await act(async () => {});
    await act(async () => setLocale("fr"));

    expect(screen.getByText("Bonjour")).toBeTruthy();
    expect(new Set(painted)).toEqual(new Set(["Hello", "Bonjour"]));
    expect(warn).not.toHaveBeenCalled();
  });

  it("gives way to the children when a load fails", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    render(
      <RTLProvider
        defaultLocale="en"
        loadTranslations={() => Promise.reject(new Error("offline"))}
        loadingFallback={<Loading />}
      >
        <Text testID="child">x</Text>
      </RTLProvider>
    );
    await act(async () => {});
    expect(screen.getByTestId("child")).toBeTruthy();
    expect(screen.queryByTestId("loading")).toBeNull();
  });
});

const Loading = () => <Text testID="loading">…</Text>;
