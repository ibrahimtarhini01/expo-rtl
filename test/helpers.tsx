import React from "react";
import { StyleSheet } from "react-native";
import { render, screen } from "@testing-library/react-native";
import { DirectionProvider, type Direction } from "../src";

/** Flattened style prop (default `style`) of the host element with this testID. */
export const styleOf = (testID: string, prop = "style") =>
  StyleSheet.flatten(screen.getByTestId(testID).props[prop]) ?? {};

/** Renders `el` inside a DirectionProvider with the given direction. */
export const renderInDir = (dir: Direction, el: React.ReactElement) =>
  render(<DirectionProvider dir={dir}>{el}</DirectionProvider>);
