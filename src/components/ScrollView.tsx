import React, { useEffect, useImperativeHandle, useRef } from "react";
import {
  ScrollView as RNScrollView,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { provideDirection, useRTLDirection } from "../hooks/useRTLDirection";
import { resolveComponentStyle, resolveInnerStyle } from "../transform/resolveStyle";
import type { DirectionProp } from "../types";

type Props = ScrollViewProps & { dir?: DirectionProp; noFlip?: boolean; className?: string };

// See Image.tsx for why the ref type is spelled this way.
type ScrollViewRef = React.ComponentRef<typeof RNScrollView>;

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

    const { direction, shouldFlip, effectiveDirection, layout } = useRTLDirection(dir, noFlip);
    const isRTLHorizontal = !!horizontal && shouldFlip;

    const scrollRef = useRef<React.ComponentRef<typeof RNScrollView>>(null);
    useImperativeHandle(forwardedRef, () => scrollRef.current!, []);

    // RTL horizontal content is laid out with row-reverse, so its first item sits at the
    // right-hand end, but the native scroll view still opens at offset 0 (the left-hand
    // end). Keep the offset at the right-hand end until the user drags, unless the app
    // set its own starting `contentOffset`.
    const sizes = useRef({ viewport: 0, content: 0 });
    const pinnedToStart = useRef(rest.contentOffset == null);

    const scrollToRTLStart = () => {
      const { viewport, content } = sizes.current;
      if (viewport > 0 && content > viewport) {
        scrollRef.current?.scrollTo({ x: content - viewport, animated: false });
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
            sizes.current.viewport = e.nativeEvent.layout.width;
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

    const resolvedStyle = resolveComponentStyle(style, effectiveDirection, layout);
    const resolvedContentStyle = resolveInnerStyle(contentContainerStyle, effectiveDirection, layout);

    // For RTL horizontal, reverse content direction so items render right-to-left
    // (in native RTL, React Native already does)
    const finalContentStyle: StyleProp<ViewStyle> = isRTLHorizontal && !layout
      ? [resolvedContentStyle, { flexDirection: "row-reverse" }]
      : resolvedContentStyle;

    const element = React.createElement(RNScrollView, {
      ...rest,
      ...positionHandlers,
      horizontal,
      style: resolvedStyle,
      contentContainerStyle: finalContentStyle,
      ref: scrollRef,
    });

    return provideDirection(element, dir, direction, layout);
  }
);

ScrollView.displayName = "RTL(ScrollView)";
