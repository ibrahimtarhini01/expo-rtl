/**
 * Static mapping tables for RTL style flipping.
 *
 * Property swaps: physical left/right properties swap with each other.
 * Value flips: certain property values reverse meaning in RTL.
 */

// Properties whose keys swap in RTL
export const PROPERTY_SWAP: Record<string, string> = {
  // Physical left/right
  marginLeft: "marginRight",
  marginRight: "marginLeft",
  paddingLeft: "paddingRight",
  paddingRight: "paddingLeft",
  borderLeftWidth: "borderRightWidth",
  borderRightWidth: "borderLeftWidth",
  borderLeftColor: "borderRightColor",
  borderRightColor: "borderLeftColor",
  borderTopLeftRadius: "borderTopRightRadius",
  borderTopRightRadius: "borderTopLeftRadius",
  borderBottomLeftRadius: "borderBottomRightRadius",
  borderBottomRightRadius: "borderBottomLeftRadius",
  left: "right",
  right: "left",
  // Logical start/end — these tables are for when RN lays out LTR, where it
  // resolves them as LTR, so we must swap them manually for per-component RTL.
  marginStart: "marginEnd",
  marginEnd: "marginStart",
  paddingStart: "paddingEnd",
  paddingEnd: "paddingStart",
  borderStartWidth: "borderEndWidth",
  borderEndWidth: "borderStartWidth",
  borderStartColor: "borderEndColor",
  borderEndColor: "borderStartColor",
  borderTopStartRadius: "borderTopEndRadius",
  borderTopEndRadius: "borderTopStartRadius",
  borderBottomStartRadius: "borderBottomEndRadius",
  borderBottomEndRadius: "borderBottomStartRadius",
  start: "end",
  end: "start",
  marginInlineStart: "marginInlineEnd",
  marginInlineEnd: "marginInlineStart",
  paddingInlineStart: "paddingInlineEnd",
  paddingInlineEnd: "paddingInlineStart",
  insetInlineStart: "insetInlineEnd",
  insetInlineEnd: "insetInlineStart",
  // border-{block side}-{inline side}-radius: only the inline side swaps.
  borderStartStartRadius: "borderStartEndRadius",
  borderStartEndRadius: "borderStartStartRadius",
  borderEndStartRadius: "borderEndEndRadius",
  borderEndEndRadius: "borderEndStartRadius",
};

// Properties whose string values flip in RTL
export const VALUE_FLIP: Record<string, Record<string, string>> = {
  flexDirection: {
    row: "row-reverse",
    "row-reverse": "row",
  },
  textAlign: {
    left: "right",
    right: "left",
    start: "end",
    end: "start",
  },
};

// These only flip when flexDirection is vertical (column/column-reverse/unset),
// because in row layouts the cross-axis is vertical and flipping would swap top↔bottom.
export const CROSS_AXIS_FLIP: Record<string, Record<string, string>> = {
  alignSelf: {
    "flex-start": "flex-end",
    "flex-end": "flex-start",
  },
  alignItems: {
    "flex-start": "flex-end",
    "flex-end": "flex-start",
  },
};

// Transform keys that get their numeric values negated in RTL
export const NEGATE_TRANSFORMS = new Set(["translateX", "scaleX"]);
