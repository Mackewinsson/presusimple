import { KEYBOARD_OPEN_THRESHOLD_PX } from "@/lib/constants/keyboard";

let restingVisibleHeight = 0;
let lastLayoutWidth = 0;

export function getVisibleViewportHeight(
  layoutHeight: number,
  visualHeight: number
): number {
  return Math.min(layoutHeight, visualHeight);
}

/**
 * Remember the pre-keyboard viewport height.
 * Android adjustResize shrinks layout + visual together, so comparing those
 * two against each other would miss the keyboard. iOS keeps layout height
 * and shrinks only the visual viewport.
 */
export function syncRestingViewportHeight(
  layoutWidth: number,
  layoutHeight: number,
  visualHeight: number
): number {
  const visible = getVisibleViewportHeight(layoutHeight, visualHeight);
  const orientationChanged =
    lastLayoutWidth > 0 && Math.abs(layoutWidth - lastLayoutWidth) >= 40;

  if (restingVisibleHeight === 0 || orientationChanged) {
    restingVisibleHeight = Math.max(layoutHeight, visualHeight);
    lastLayoutWidth = layoutWidth;
    return restingVisibleHeight;
  }

  lastLayoutWidth = layoutWidth;

  const keyboardLikely =
    restingVisibleHeight - visible >= KEYBOARD_OPEN_THRESHOLD_PX;
  if (!keyboardLikely) {
    restingVisibleHeight = Math.max(restingVisibleHeight, visible, layoutHeight);
  }

  return restingVisibleHeight;
}

export function isKeyboardOpenFromRestingHeight(
  restingHeight: number,
  visibleHeight: number
): boolean {
  return restingHeight - visibleHeight >= KEYBOARD_OPEN_THRESHOLD_PX;
}

export function readKeyboardOpenState(win: Window = window): {
  restingHeight: number;
  visibleHeight: number;
  isKeyboardOpen: boolean;
} {
  const layoutHeight = win.innerHeight;
  const visualHeight = win.visualViewport?.height ?? layoutHeight;
  const restingHeight = syncRestingViewportHeight(
    win.innerWidth,
    layoutHeight,
    visualHeight
  );
  const visibleHeight = getVisibleViewportHeight(layoutHeight, visualHeight);

  return {
    restingHeight,
    visibleHeight,
    isKeyboardOpen: isKeyboardOpenFromRestingHeight(
      restingHeight,
      visibleHeight
    ),
  };
}

/** Test-only: clear remembered pre-keyboard height. */
export function resetRestingViewportHeight(): void {
  restingVisibleHeight = 0;
  lastLayoutWidth = 0;
}
