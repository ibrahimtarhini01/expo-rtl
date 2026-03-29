/**
 * For RTL horizontal lists, toggles the `inverted` prop to reverse scroll direction.
 * Keeps FlatList and SectionList behaviour in sync.
 * @internal
 */
export function getEffectiveInverted(
  inverted: boolean | null | undefined,
  isRTLHorizontal: boolean
): boolean | null | undefined {
  return isRTLHorizontal ? !inverted : inverted;
}
