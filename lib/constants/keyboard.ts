/**
 * Shrink in visual viewport (px) that counts as the on-screen keyboard.
 * Smaller deltas are browser chrome (URL bar) and must not hide app chrome.
 */
export const KEYBOARD_OPEN_THRESHOLD_PX = 120;

/** Extra space (px) kept around a focused field so it sits fully above the keyboard. */
export const KEYBOARD_REVEAL_PADDING_PX = 16;

/** CSS custom properties written while the mobile keyboard is open. */
export const KEYBOARD_INSET_CSS_VAR = "--keyboard-inset";
export const VISUAL_VIEWPORT_HEIGHT_CSS_VAR = "--visual-viewport-height";
export const VISUAL_VIEWPORT_OFFSET_TOP_CSS_VAR = "--visual-viewport-offset-top";

/** Attribute set on `<html>` while the on-screen keyboard is open. */
export const KEYBOARD_OPEN_DATA_ATTR = "data-keyboard-open";

/** True when the visual viewport shrink is large enough to be a keyboard. */
export function isKeyboardOpenFromHeights(
  layoutHeight: number,
  visualHeight: number
): boolean {
  const delta = Math.max(0, layoutHeight - visualHeight);
  return delta >= KEYBOARD_OPEN_THRESHOLD_PX;
}
