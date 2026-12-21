import React from "react";
import {
  SectionList as RNSectionList,
  type SectionListProps,
} from "react-native";
import { DirectionProvider } from "../context/DirectionContext";
import { useRTLListProps } from "../hooks/useRTLListProps";
import type { DirectionProp } from "../types";

type Props<T> = SectionListProps<T> & { dir?: DirectionProp; noFlip?: boolean; className?: string };

function SectionListInner<T>(props: Props<T>, forwardedRef: React.Ref<RNSectionList<T>>) {
  const { dir } = props;
  const { listProps, direction } = useRTLListProps(props);
  const element = React.createElement(RNSectionList, { ...listProps, ref: forwardedRef });

  if (dir) {
    return React.createElement(DirectionProvider, {
      dir: direction,
      children: element,
    });
  }

  return element;
}

export const SectionList = React.forwardRef(SectionListInner) as <T>(
  props: Props<T> & React.RefAttributes<RNSectionList<T>>
) => React.ReactElement | null;

(SectionList as any).displayName = "RTL(SectionList)";
