import type { ImageStyle, TextStyle, ViewStyle } from "react-native";
import { CROSS_AXIS_FLIP, NEGATE_TRANSFORMS, PROPERTY_SWAP, VALUE_FLIP } from "./propertyMap";

type AnyStyle = ViewStyle & TextStyle & ImageStyle;

const cache = new WeakMap<object, AnyStyle>();

const HORIZONTAL_FLEX = new Set(["row", "row-reverse"]);

/**
 * Flips a flattened style object for RTL.
 * - Swaps physical left/right property keys
 * - Flips directional string values (flexDirection, textAlign, etc.)
 * - Flips alignItems/alignSelf only in vertical (column) layouts
 * - Negates translateX and scaleX in transforms
 * - Swaps logical start/end properties too (marginStart, paddingEnd, etc.),
 *   because RN would otherwise resolve them as LTR
 *
 * Only for when React Native lays out LTR. In native RTL it mirrors styles
 * itself; see `nativeLayout.ts`.
 *
 * Returns a new object — never mutates the input.
 */
export function flipStyle<T extends AnyStyle>(style: T): T {
  const cached = cache.get(style);
  if (cached) return cached as T;

  // Check if this style uses a horizontal flex direction.
  // RN defaults to "column", so alignItems/alignSelf control horizontal alignment
  // only when flexDirection is vertical (column/unset).
  const fd = (style as Record<string, unknown>).flexDirection;
  const isHorizontalFlex = typeof fd === "string" && HORIZONTAL_FLEX.has(fd);

  const flipped: Record<string, unknown> = {};

  for (const key in style) {
    const value = (style as Record<string, unknown>)[key];

    // Handle transform array
    if (key === "transform" && Array.isArray(value)) {
      flipped.transform = flipTransforms(value);
      continue;
    }

    // Swap property key if it's in the swap map
    const targetKey = PROPERTY_SWAP[key] ?? key;

    // Flip value if the property has value mappings
    const valueMappings = VALUE_FLIP[key];
    if (valueMappings && typeof value === "string" && value in valueMappings) {
      flipped[targetKey] = valueMappings[value];
      continue;
    }

    // Flip cross-axis alignment only in vertical layouts
    if (!isHorizontalFlex) {
      const crossMappings = CROSS_AXIS_FLIP[key];
      if (crossMappings && typeof value === "string" && value in crossMappings) {
        flipped[targetKey] = crossMappings[value];
        continue;
      }
    }

    flipped[targetKey] = value;
  }

  const result = flipped as T;
  cache.set(style, result);
  return result;
}

export function flipTransforms(
  transforms: Array<Record<string, unknown>>
): Array<Record<string, unknown>> {
  return transforms.map((t) => {
    const entries = Object.entries(t);
    if (entries.length === 0) return t;

    const [key, value] = entries[0];
    if (NEGATE_TRANSFORMS.has(key) && typeof value === "number") {
      return { [key]: -value };
    }
    return t;
  });
}
