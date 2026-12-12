import React from "react";
import { ScrollView as RNScrollView } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { DirectionProvider, ScrollView, type Direction } from "../../src";

// RTL horizontal content is laid out with row-reverse, so the first item is at the
// right-hand end. These tests check that the scroll view is moved there once both its
// own width and its content width are known.

type ScrollViewProps = React.ComponentProps<typeof ScrollView>;
// Works with both the legacy and the strict (RN 0.87+) React Native types
type ScrollViewRef = React.ComponentRef<typeof RNScrollView>;

const VIEWPORT = 300;
const CONTENT = 800;

function renderScrollView(dir: Direction, props: ScrollViewProps = {}) {
  const ref = React.createRef<ScrollViewRef>();
  const tree = (d: Direction, p: ScrollViewProps) => (
    <DirectionProvider dir={d}>
      <ScrollView ref={ref} testID="s" horizontal {...p} />
    </DirectionProvider>
  );
  const { rerender } = render(tree(dir, props));
  // The Jest mock's scrollTo is one jest.fn shared by every instance; give this one its own.
  // defineProperty because the strict RN types mark instance methods read-only.
  const scrollTo = jest.fn();
  Object.defineProperty(ref.current!, "scrollTo", { value: scrollTo });
  return {
    scrollTo,
    rerender: (d: Direction, p: ScrollViewProps = props) => rerender(tree(d, p)),
  };
}

const layout = (width = VIEWPORT) =>
  fireEvent(screen.getByTestId("s"), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width, height: 56 } },
  });
const contentSize = (width = CONTENT) =>
  fireEvent(screen.getByTestId("s"), "contentSizeChange", width, 56);
const beginDrag = () =>
  fireEvent(screen.getByTestId("s"), "scrollBeginDrag", {
    nativeEvent: { contentOffset: { x: 0, y: 0 } },
  });

describe("ScrollView RTL horizontal start position", () => {
  it("scrolls to the right-hand end once its content size is known", () => {
    const { scrollTo } = renderScrollView("rtl");
    layout();
    expect(scrollTo).not.toHaveBeenCalled();

    contentSize();
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({ x: CONTENT - VIEWPORT, animated: false });
  });

  it("does not depend on which size arrives first", () => {
    const { scrollTo } = renderScrollView("rtl");
    contentSize();
    expect(scrollTo).not.toHaveBeenCalled();

    layout();
    expect(scrollTo).toHaveBeenCalledWith({ x: CONTENT - VIEWPORT, animated: false });
  });

  it("follows the end while the content grows, until the user drags", () => {
    const { scrollTo } = renderScrollView("rtl");
    layout();
    contentSize();
    contentSize(1000);
    expect(scrollTo).toHaveBeenLastCalledWith({ x: 1000 - VIEWPORT, animated: false });

    beginDrag();
    scrollTo.mockClear();
    contentSize(1200);
    layout(320);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("does not scroll when the content fits", () => {
    const { scrollTo } = renderScrollView("rtl");
    layout();
    contentSize(200);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it.each([
    ["LTR", "ltr", {}],
    ["noFlip", "rtl", { noFlip: true }],
    ["an explicit contentOffset", "rtl", { contentOffset: { x: 40, y: 0 } }],
  ] as const)("leaves the offset alone with %s", (_, dir, props) => {
    const { scrollTo } = renderScrollView(dir, props);
    layout();
    contentSize();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("still calls the app's own handlers", () => {
    const onLayout = jest.fn();
    const onContentSizeChange = jest.fn();
    const onScrollBeginDrag = jest.fn();
    renderScrollView("rtl", { onLayout, onContentSizeChange, onScrollBeginDrag });
    layout();
    contentSize();
    beginDrag();
    expect(onLayout).toHaveBeenCalledTimes(1);
    expect(onContentSizeChange).toHaveBeenCalledWith(CONTENT, 56);
    expect(onScrollBeginDrag).toHaveBeenCalledTimes(1);
  });

  describe("when the direction toggles at runtime", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it("moves to the start of the new direction, even after a drag", () => {
      const { scrollTo, rerender } = renderScrollView("ltr");
      layout();
      contentSize();
      beginDrag();
      expect(scrollTo).not.toHaveBeenCalled();

      // Same sizes, so no new layout events: the toggle itself must scroll
      rerender("rtl");
      act(() => jest.runAllTimers());
      expect(scrollTo).toHaveBeenLastCalledWith({ x: CONTENT - VIEWPORT, animated: false });

      rerender("ltr");
      act(() => jest.runAllTimers());
      expect(scrollTo).toHaveBeenLastCalledWith({ x: 0, animated: false });
    });

    it("never scrolls a vertical ScrollView", () => {
      const { scrollTo, rerender } = renderScrollView("ltr", { horizontal: false });
      rerender("rtl");
      act(() => jest.runAllTimers());
      rerender("ltr");
      act(() => jest.runAllTimers());
      expect(scrollTo).not.toHaveBeenCalled();
    });
  });

  it("forwards its ref to the React Native ScrollView", () => {
    const ref = React.createRef<ScrollViewRef>();
    render(
      <DirectionProvider dir="rtl">
        <ScrollView ref={ref} horizontal />
      </DirectionProvider>
    );
    expect(ref.current).toBeInstanceOf(RNScrollView);
  });
});
