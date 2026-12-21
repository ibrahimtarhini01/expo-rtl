import React from "react";
import { I18nManager } from "react-native";
import { render } from "@testing-library/react-native";
import { DirectionProvider, useDirection, type Direction } from "../../src";

let mockLanguageTag = "en-US";
jest.mock("expo-localization", () => ({
  getLocales: () => [{ languageTag: mockLanguageTag }],
}));

/** Renders two `<DirectionProvider dir="auto">` on a phone with these settings. */
function renderAuto(phone: { nativeRTL: boolean; languageTag: string }) {
  mockLanguageTag = phone.languageTag;
  jest.replaceProperty(I18nManager, "isRTL", phone.nativeRTL);
  const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  const directions: Direction[] = [];
  const Probe = () => {
    directions.push(useDirection());
    return null;
  };
  render(
    <>
      <DirectionProvider dir="auto">
        <Probe />
      </DirectionProvider>
      <DirectionProvider dir="auto">
        <Probe />
      </DirectionProvider>
    </>
  );
  return { directions, warn };
}

describe("dir=auto follows the device language when React Native's own RTL is off", () => {
  it.each([["ar-EG", "rtl"], ["en-US", "ltr"]] as const)("%s is %s", (languageTag, expected) => {
    const { directions, warn } = renderAuto({ nativeRTL: false, languageTag });
    expect(directions).toEqual([expected, expected]);
    expect(warn).not.toHaveBeenCalled();
  });
});

it("warns once when React Native's own RTL is on, because layouts flip twice", () => {
  const { warn } = renderAuto({ nativeRTL: true, languageTag: "ar-EG" });
  expect(warn).toHaveBeenCalledTimes(1);
  expect(warn.mock.calls[0]![0]).toMatch(/supportsRTL: false/);
});
