import React, { useCallback, useRef } from "react";
import {
  ScrollView as RNScrollView,
  type ScrollViewProps,
  type LayoutChangeEvent,
} from "react-native";
import { DirectionProvider, useDirection } from "../context/DirectionContext";
import { resolveStyle } from "../transform/resolveStyle";
import type { Direction, DirectionProp } from "../types";

type Props = ScrollViewProps & { dir?: DirectionProp; noFlip?: boolean; className?: string };

export const ScrollView = React.forwardRef<RNScrollView, Props>(
  (props, forwardedRef) => {
    // Strip all custom props so they never reach the native component
    const { dir, noFlip, style, contentContainerStyle, horizontal, onContentSizeChange, ...rest } =
      props as any;

    const parentDirection = useDirection();
    const direction: Direction = dir
      ? dir === "auto"
        ? parentDirection
        : dir
      : parentDirection;

    const shouldFlip = !noFlip && direction === "rtl";
    const effectiveDirection: Direction = shouldFlip ? "rtl" : "ltr";
    const isRTLHorizontal = horizontal && shouldFlip;

    const innerRef = useRef<RNScrollView>(null);
    const scrolledRef = useRef(false);
    const contentWidthRef = useRef(0);
    const layoutWidthRef = useRef(0);

    const setRef = useCallback(
      (node: RNScrollView | null) => {
        (innerRef as any).current = node;
        if (typeof forwardedRef === "function") forwardedRef(node);
        else if (forwardedRef) (forwardedRef as any).current = node;
      },
      [forwardedRef]
    );

    const handleContentSizeChange = useCallback(
      (w: number, h: number) => {
        contentWidthRef.current = w;
        if (isRTLHorizontal && innerRef.current && layoutWidthRef.current > 0) {
          const offset = w - layoutWidthRef.current;
          if (offset > 0) {
            innerRef.current.scrollTo({ x: offset, animated: false });
            scrolledRef.current = true;
          }
        }
        onContentSizeChange?.(w, h);
      },
      [isRTLHorizontal, onContentSizeChange]
    );

    const handleLayout = useCallback(
      (e: LayoutChangeEvent) => {
        layoutWidthRef.current = e.nativeEvent.layout.width;
        if (
          isRTLHorizontal &&
          !scrolledRef.current &&
          innerRef.current &&
          contentWidthRef.current > layoutWidthRef.current
        ) {
          const offset = contentWidthRef.current - layoutWidthRef.current;
          innerRef.current.scrollTo({ x: offset, animated: false });
          scrolledRef.current = true;
        }
        props.onLayout?.(e);
      },
      [isRTLHorizontal, props.onLayout]
    );

    React.useEffect(() => {
      scrolledRef.current = false;
      // Delay scroll until after native layout has settled for the new flexDirection
      const raf = requestAnimationFrame(() => {
        if (isRTLHorizontal && innerRef.current && contentWidthRef.current > layoutWidthRef.current) {
          const offset = contentWidthRef.current - layoutWidthRef.current;
          innerRef.current.scrollTo({ x: offset, animated: false });
          scrolledRef.current = true;
        } else if (!isRTLHorizontal && innerRef.current) {
          innerRef.current.scrollTo({ x: 0, animated: false });
        }
      });
      return () => cancelAnimationFrame(raf);
    }, [isRTLHorizontal]);

    const resolvedStyle = resolveStyle(style, effectiveDirection);
    const resolvedContentStyle = resolveStyle(contentContainerStyle, effectiveDirection);

    const element = React.createElement(RNScrollView, {
      ...rest,
      horizontal,
      style: resolvedStyle,
      contentContainerStyle: resolvedContentStyle,
      ref: setRef,
      onContentSizeChange: isRTLHorizontal ? handleContentSizeChange : onContentSizeChange,
      onLayout: isRTLHorizontal ? handleLayout : props.onLayout,
    });

    if (dir) {
      return React.createElement(DirectionProvider, {
        dir: direction,
        children: element,
      });
    }

    return element;
  }
);

ScrollView.displayName = "RTL(ScrollView)";
