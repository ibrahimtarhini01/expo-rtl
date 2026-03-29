import { useMemo } from "react";
import { useDirection } from "../context/DirectionContext";
import type { Direction, DirectionProp } from "../types";

/**
 * Resolves the effective RTL direction for a component.
 * Encapsulates the direction inheritance + noFlip logic shared across all RTL components.
 * @internal
 */
export function useRTLDirection(dir?: DirectionProp, noFlip?: boolean) {
  const parentDirection = useDirection();
  return useMemo(() => {
    const direction: Direction = dir
      ? dir === "auto"
        ? parentDirection
        : dir
      : parentDirection;
    const shouldFlip = !noFlip && direction === "rtl";
    const effectiveDirection: Direction = shouldFlip ? "rtl" : "ltr";
    return { direction, shouldFlip, effectiveDirection };
  }, [dir, noFlip, parentDirection]);
}
