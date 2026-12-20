import {
  computeRevealDelta,
  getKeyboardInset,
  getVisibleBand,
  isTextEntryElement,
  revealFieldFully,
} from "@/lib/keyboard/avoidance";
import { KEYBOARD_REVEAL_PADDING_PX } from "@/lib/constants/keyboard";
import { resetRestingViewportHeight } from "@/lib/keyboard/viewport-keyboard";

describe("getKeyboardInset", () => {
  it("uses the covered layout bottom, including visual-viewport pan", () => {
    expect(
      getKeyboardInset({
        layoutHeight: 800,
        visualHeight: 500,
        offsetTop: 0,
      })
    ).toBe(300);

    expect(
      getKeyboardInset({
        layoutHeight: 800,
        visualHeight: 500,
        offsetTop: 80,
      })
    ).toBe(220);
  });
});

describe("computeRevealDelta", () => {
  const visible = getVisibleBand({
    layoutHeight: 800,
    visualHeight: 500,
    offsetTop: 0,
  });

  it("leaves a fully visible field alone", () => {
    expect(
      computeRevealDelta({ top: 120, bottom: 156, height: 36 }, visible)
    ).toBe(0);
  });

  it("scrolls a short field until its bottom edge clears the keyboard", () => {
    const shortField = { top: 478, bottom: 510, height: 32 };
    const delta = computeRevealDelta(shortField, visible);

    expect(delta).toBe(
      shortField.bottom - (visible.bottom - KEYBOARD_REVEAL_PADDING_PX)
    );
    expect(shortField.bottom - delta).toBeLessThanOrEqual(
      visible.bottom - KEYBOARD_REVEAL_PADDING_PX
    );
    expect(shortField.top - delta).toBeGreaterThanOrEqual(
      visible.top + KEYBOARD_REVEAL_PADDING_PX
    );
  });

  it("scrolls a partly covered short field fully into view, not just the visible slice", () => {
    const partlyCovered = { top: 470, bottom: 502, height: 32 };
    const delta = computeRevealDelta(partlyCovered, visible);

    expect(delta).toBeGreaterThan(0);
    expect(partlyCovered.top - delta).toBeGreaterThan(visible.top);
    expect(partlyCovered.bottom - delta).toBe(
      visible.bottom - KEYBOARD_REVEAL_PADDING_PX
    );
  });

  it("pins a tall field to the top of the visible band", () => {
    const tall = { top: 40, bottom: 560, height: 520 };
    expect(computeRevealDelta(tall, visible)).toBe(
      tall.top - (visible.top + KEYBOARD_REVEAL_PADDING_PX)
    );
  });
});

describe("isTextEntryElement", () => {
  it("treats category selects as non-text so they do not trigger keyboard avoidance", () => {
    const select = document.createElement("select");
    expect(isTextEntryElement(select)).toBe(false);
  });

  it("accepts text and decimal inputs", () => {
    const text = document.createElement("input");
    text.type = "text";
    const amount = document.createElement("input");
    amount.type = "number";
    expect(isTextEntryElement(text)).toBe(true);
    expect(isTextEntryElement(amount)).toBe(true);
  });
});

describe("revealFieldFully", () => {
  const originalInnerHeight = window.innerHeight;
  const originalVisualViewport = window.visualViewport;

  beforeEach(() => {
    resetRestingViewportHeight();
  });

  afterEach(() => {
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: originalInnerHeight,
    });
    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      value: originalVisualViewport,
    });
    document.body.innerHTML = "";
  });

  it("scrolls a short covered input until the whole field is above the keyboard", () => {
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 800,
    });
    Object.defineProperty(window, "visualViewport", {
      configurable: true,
      value: { height: 500, offsetTop: 0 },
    });

    const input = document.createElement("input");
    input.type = "text";
    document.body.appendChild(input);

    let top = 478;
    input.getBoundingClientRect = () =>
      ({
        top,
        bottom: top + 32,
        height: 32,
        left: 0,
        right: 100,
        width: 100,
        x: 0,
        y: top,
        toJSON: () => ({}),
      }) as DOMRect;

    const scrollTo = jest
      .spyOn(window, "scrollTo")
      .mockImplementation((_x: number, y: number) => {
        const delta = y - window.scrollY;
        top -= delta;
        Object.defineProperty(window, "scrollY", {
          configurable: true,
          value: y,
        });
      });

    revealFieldFully(input);

    expect(scrollTo).toHaveBeenCalled();
    expect(top + 32).toBeLessThanOrEqual(500 - KEYBOARD_REVEAL_PADDING_PX);
    expect(top).toBeGreaterThanOrEqual(KEYBOARD_REVEAL_PADDING_PX);

    scrollTo.mockRestore();
  });
});
