/**
 * Shrink in visual viewport (px) that counts as the on-screen keyboard.
 * Smaller deltas are browser chrome (URL bar) and must not hide app chrome.
 */
export const KEYBOARD_OPEN_THRESHOLD_PX = 120;

/** True when the visual viewport shrink is large enough to be a keyboard. */
export function isKeyboardOpenFromHeights(
  layoutHeight: number,
  visualHeight: number
): boolean {
  const delta = Math.max(0, layoutHeight - visualHeight);
  return delta >= KEYBOARD_OPEN_THRESHOLD_PX;
}
