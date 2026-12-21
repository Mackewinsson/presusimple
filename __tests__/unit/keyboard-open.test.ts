import {
  KEYBOARD_OPEN_THRESHOLD_PX,
  isKeyboardOpenFromHeights,
} from "@/lib/constants/keyboard";
import {
  isKeyboardOpenFromRestingHeight,
  resetRestingViewportHeight,
  syncRestingViewportHeight,
} from "@/lib/keyboard/viewport-keyboard";

describe("isKeyboardOpenFromHeights", () => {
  it("ignores small visual-viewport shrinks from browser chrome", () => {
    expect(isKeyboardOpenFromHeights(800, 780)).toBe(false);
    expect(
      isKeyboardOpenFromHeights(800, 800 - (KEYBOARD_OPEN_THRESHOLD_PX - 1))
    ).toBe(false);
  });

  it("detects a real on-screen keyboard", () => {
    expect(
      isKeyboardOpenFromHeights(800, 800 - KEYBOARD_OPEN_THRESHOLD_PX)
    ).toBe(true);
    expect(isKeyboardOpenFromHeights(800, 500)).toBe(true);
  });
});

describe("Android resize keyboard detection", () => {
  beforeEach(() => {
    resetRestingViewportHeight();
  });

  it("detects adjustResize when layout and visual heights shrink together", () => {
    const resting = syncRestingViewportHeight(412, 915, 915);
    expect(isKeyboardOpenFromRestingHeight(resting, 915)).toBe(false);

    const restingAfter = syncRestingViewportHeight(412, 560, 560);
    expect(isKeyboardOpenFromRestingHeight(restingAfter, 560)).toBe(true);
  });

  it("still detects an iOS overlay where only the visual viewport shrinks", () => {
    const resting = syncRestingViewportHeight(390, 844, 844);
    const restingAfter = syncRestingViewportHeight(390, 844, 480);
    expect(isKeyboardOpenFromRestingHeight(restingAfter, 480)).toBe(true);
    expect(resting).toBe(844);
  });
});
