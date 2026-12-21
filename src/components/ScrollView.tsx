import React, { useEffect, useImperativeHandle, useRef } from "react";
import {
  ScrollView as RNScrollView,
  StyleSheet,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { DirectionProvider } from "../context/DirectionContext";
import { useRTLDirection } from "../hooks/useRTLDirection";
import { resolveStyle } from "../transform/resolveStyle";
import type { DirectionProp } from "../types";

type Props = ScrollViewProps & { dir?: DirectionProp; noFlip?: boolean; className?: string };

// See Image.tsx for why the ref type is spelled this way.
type ScrollViewRef = React.ComponentRef<typeof RNScrollView>;

/**
 * Content narrower than a horizontal scroll view sits at its left-hand end. An
 * auto margin (flipped to the left in RTL) moves it to the right-hand end, and
 * is 0 when the content is wider. Unlike `flexGrow`, it leaves the content's
 * size alone. Content with a horizontal margin of its own keeps that instead.
 */
function alignToStart(contentContainerStyle: StyleProp<ViewStyle>): ViewStyle | null {
  const style = StyleSheet.flatten(contentContainerStyle) ?? {};
  const hasMargin = Object.keys(style).some((key) =>
    /^margin($|Horizontal|Inline|Left|Right|Start|End)/.test(key)
  );
  return hasMargin ? null : { marginRight: "auto" };
}

export const ScrollView: React.ForwardRefExoticComponent<
  React.PropsWithoutRef<Props> & React.RefAttributes<ScrollViewRef>
> = React.forwardRef<ScrollViewRef, Props>(
  (props, forwardedRef) => {
    // Strip all custom props so they never reach the native component
    const {
      dir,
      noFlip,
      style,
      contentContainerStyle,
      horizontal,
      onLayout,
      onContentSizeChange,
      onScrollBeginDrag,
      ...rest
    } = props as any;

    const { direction, shouldFlip, effectiveDirection } = useRTLDirection(dir, noFlip);
    const isRTLHorizontal = !!horizontal && shouldFlip;

    const scrollRef = useRef<React.ComponentRef<typeof RNScrollView>>(null);
    useImperativeHandle(forwardedRef, () => scrollRef.current!, []);

    // RTL horizontal content is laid out with row-reverse, so its first item sits at the
    // right-hand end, but the native scroll view still opens at offset 0 (the left-hand
    // end). Keep the offset at the right-hand end until the user drags, unless the app
    // set its own starting `contentOffset`.
    const sizes = useRef({ layout: 0, content: 0 });
    const pinnedToStart = useRef(rest.contentOffset == null);

    const scrollToRTLStart = () => {
      const { layout, content } = sizes.current;
      if (layout > 0 && content > layout) {
        scrollRef.current?.scrollTo({ x: content - layout, animated: false });
      }
    };

    // Direction toggled at runtime (dir, noFlip or the provider changed): reopen at the
    // start of the new direction. The sizes are already known and usually unchanged, so
    // no new layout event would arrive to trigger the scroll.
    const wasRTLHorizontal = useRef(isRTLHorizontal);
    useEffect(() => {
      if (wasRTLHorizontal.current === isRTLHorizontal) return;
      wasRTLHorizontal.current = isRTLHorizontal;
      pinnedToStart.current = true;
      if (!horizontal) return;
      // Wait a frame so the content has been relaid out in the new direction
      const frame = requestAnimationFrame(() => {
        if (isRTLHorizontal) scrollToRTLStart();
        else scrollRef.current?.scrollTo({ x: 0, animated: false });
      });
      return () => cancelAnimationFrame(frame);
    }, [isRTLHorizontal]);

    // Only horizontal scroll views pay for the extra layout events
    const positionHandlers = horizontal
      ? {
          onLayout: (e: LayoutChangeEvent) => {
            sizes.current.layout = e.nativeEvent.layout.width;
            if (isRTLHorizontal && pinnedToStart.current) scrollToRTLStart();
            onLayout?.(e);
          },
          onContentSizeChange: (w: number, h: number) => {
            sizes.current.content = w;
            if (isRTLHorizontal && pinnedToStart.current) scrollToRTLStart();
            onContentSizeChange?.(w, h);
          },
          onScrollBeginDrag: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
            pinnedToStart.current = false;
            onScrollBeginDrag?.(e);
          },
        }
      : { onLayout, onContentSizeChange, onScrollBeginDrag };

    const resolvedStyle = resolveStyle(style, effectiveDirection);
    // Horizontal content is a row, which flips to row-reverse so items render
    // right-to-left. Saying so before the flip also keeps `alignItems`, which is
    // vertical here, from being flipped.
    const resolvedContentStyle = resolveStyle(
      isRTLHorizontal
        ? [alignToStart(contentContainerStyle), contentContainerStyle, { flexDirection: "row" }]
        : contentContainerStyle,
      effectiveDirection
    );

    const element = React.createElement(RNScrollView, {
      ...rest,
      ...positionHandlers,
      horizontal,
      style: resolvedStyle,
      contentContainerStyle: resolvedContentStyle,
      ref: scrollRef,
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
