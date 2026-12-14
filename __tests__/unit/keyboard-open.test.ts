import {
  KEYBOARD_OPEN_THRESHOLD_PX,
  isKeyboardOpenFromHeights,
} from "@/lib/constants/keyboard";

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
