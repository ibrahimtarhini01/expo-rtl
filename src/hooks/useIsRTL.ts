import { useDirection } from "../context/DirectionContext";

/** Returns `true` if the current direction is RTL */
export function useIsRTL(): boolean {
  return useDirection() === "rtl";
}
