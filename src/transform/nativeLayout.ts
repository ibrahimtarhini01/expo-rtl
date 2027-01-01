import { I18nManager, Platform } from "react-native";
import type { Direction } from "../types";
import { flipTransforms } from "./flipStyle";
import { PROPERTY_SWAP } from "./propertyMap";

/**
 * Layout when React Native itself is in RTL mode (`I18nManager.isRTL`).
 *
 * That happens without the app asking for it: Expo SDK 58+ turns native RTL on
 * by default, so an Arabic or Hebrew phone starts the app mirrored. Flipping
 * styles on top of that would mirror them back. So in native RTL expo-rtl does
 * not flip layout styles: it lets React Native resolve them, and sets the
 * `direction` style on the outermost component and on every component whose
 * direction differs from the one its parent is laid out in.
 *
 * In native LTR (every other phone) none of this runs; see `flipStyle`.
 */
export interface NativeLayout {
  /** Direction React Native lays this component's box and children out in. */
  own: Direction;
  /**
   * Direction its parent is laid out in, or null when it has no expo-rtl
   * component above it. That is normally the native direction, but plain views
   * (a navigator, say) can set another one.
   */
  parent: Direction | null;
}

type AnyStyle = Record<string, any>;

/** The direction React Native lays the app out in. Fixed until the app reloads. */
export function getNativeDirection(): Direction {
  return I18nManager.isRTL ? "rtl" : "ltr";
}

const LEFT_RIGHT_KEY = /left|right/i;
const INSET_KEYS = ["left", "right", "start", "end", "insetInlineStart", "insetInlineEnd"];
const MARGIN_KEYS = [
  "marginLeft",
  "marginRight",
  "marginStart",
  "marginEnd",
  "marginInlineStart",
  "marginInlineEnd",
];

/**
 * Prepares a flattened style, written for LTR, for native RTL mode.
 * Returns the input itself when nothing has to change; never mutates it.
 *
 * `physicalTextAlign`: TextInput's `textAlign` is not mirrored by React Native
 * (Text's is), so it has to be flipped here.
 */
export function layoutStyle(
  style: AnyStyle | undefined,
  { own, parent }: NativeLayout,
  physicalTextAlign = false
): AnyStyle | undefined {
  if (own === parent && (own === "ltr" || !style)) return style;

  const result: AnyStyle = { ...style };

  if (own === "rtl") {
    // React Native never mirrors transforms
    if (Array.isArray(result.transform)) {
      result.transform = flipTransforms(result.transform);
    }
    if (Platform.OS === "android") redrawRoundedCorners(result);
    if (physicalTextAlign) {
      if (result.textAlign === "left") result.textAlign = "right";
      else if (result.textAlign === "right") result.textAlign = "left";
    }
  }

  // React Native treats left/right as start/end in RTL, unless the app turned
  // that off with I18nManager.swapLeftAndRightInRTL(false).
  const nativeSwapsLeftRight = I18nManager.doLeftAndRightSwapInRTL !== false;

  if (own !== parent) {
    result.direction = own;
    if (own !== (parent ?? getNativeDirection())) {
      placeInParent(result, own, nativeSwapsLeftRight);
    }
  }
  if (own === "rtl") {
    if (!nativeSwapsLeftRight) {
      swapKeys(result, Object.keys(result).filter((key) => LEFT_RIGHT_KEY.test(key)));
    } else if (Platform.OS === "ios") {
      // iOS makes room for a borderLeftWidth on the right but still draws it on the
      // left; borderStartWidth is right in both. Not on Android, which draws it
      // correctly and whose TextInput has no borderStartWidth.
      renameKey(result, "borderLeftWidth", "borderStartWidth");
      renameKey(result, "borderRightWidth", "borderEndWidth");
    }
  }
  return result;
}

/**
 * Yoga resolves the edges that place a component inside its parent partly with
 * the parent's direction and partly with the component's own, so when the two
 * differ:
 * - plain margins already land on the right side (own direction);
 * - offsets and margins of an absolute component, and `auto` margins, use the
 *   parent's direction and have to be swapped;
 * - a relative offset goes either way depending on the parent's flexDirection,
 *   which is unknown here, so it becomes the equivalent translateX.
 */
function placeInParent(style: AnyStyle, own: Direction, nativeSwapsLeftRight: boolean) {
  // Left/right keys React Native does not swap don't depend on any direction
  const directional = (keys: string[]) =>
    nativeSwapsLeftRight ? keys : keys.filter((key) => !LEFT_RIGHT_KEY.test(key));

  if (style.position === "absolute") {
    swapKeys(style, directional([...INSET_KEYS, ...MARGIN_KEYS]));
    return;
  }

  if (MARGIN_KEYS.some((key) => style[key] === "auto")) {
    swapKeys(style, directional(MARGIN_KEYS));
  }

  const start = style.left ?? style.start ?? style.insetInlineStart;
  const end = style.right ?? style.end ?? style.insetInlineEnd;
  const offset = start ?? (typeof end === "number" ? -end : end);
  const { transform } = style;
  if (typeof offset === "number" && (transform == null || Array.isArray(transform))) {
    for (const key of INSET_KEYS) delete style[key];
    if (offset !== 0) {
      const translateX = own === "rtl" ? -offset : offset;
      style.transform = [{ translateX }, ...(transform ?? [])];
    }
  }
}

/**
 * Android caches the outline of a view with rounded corners, and React Native
 * doesn't refresh it when only the direction changes: after a live switch the
 * corners stay on the old side and a one-sided border disappears. A radius that
 * differs between the directions, by too little to see, makes it redraw.
 */
function redrawRoundedCorners(style: AnyStyle) {
  for (const key of Object.keys(style)) {
    if (/^border.*Radius$/.test(key) && typeof style[key] === "number") style[key] += 0.001;
  }
}

function renameKey(style: AnyStyle, from: string, to: string) {
  // An undefined value must not replace a real one under the other name
  if (style[from] === undefined) return;
  style[to] = style[from];
  delete style[from];
}

/** Renames each of `keys` present in `style` to its left/right or start/end opposite. */
function swapKeys(style: AnyStyle, keys: string[]) {
  const swapped: AnyStyle = {};
  for (const key of keys) {
    if (!(key in style) || !(key in PROPERTY_SWAP)) continue;
    swapped[PROPERTY_SWAP[key]] = style[key];
    delete style[key];
  }
  Object.assign(style, swapped);
}
