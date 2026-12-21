import { KEYBOARD_REVEAL_PADDING_PX } from "@/lib/constants/keyboard";
import { readKeyboardOpenState } from "@/lib/keyboard/viewport-keyboard";

const NON_TEXT_INPUT_TYPES = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "hidden",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
]);

export interface RectEdges {
  top: number;
  bottom: number;
  height: number;
}

export interface VisibleBand {
  top: number;
  bottom: number;
}

export interface VisualViewportMetrics {
  layoutHeight: number;
  visualHeight: number;
  offsetTop: number;
}

/**
 * How far the layout viewport is covered at the bottom by the keyboard,
 * accounting for iOS visual-viewport panning (`offsetTop`).
 */
export function getKeyboardInset({
  layoutHeight,
  visualHeight,
  offsetTop,
}: VisualViewportMetrics): number {
  return Math.max(0, layoutHeight - (offsetTop + visualHeight));
}

export function readVisualViewportMetrics(
  win: Window = window
): VisualViewportMetrics {
  const layoutHeight = win.innerHeight;
  const visual = win.visualViewport;
  return {
    layoutHeight,
    visualHeight: visual?.height ?? layoutHeight,
    offsetTop: visual?.offsetTop ?? 0,
  };
}

export function getVisibleBand(metrics: VisualViewportMetrics): VisibleBand {
  return {
    top: metrics.offsetTop,
    bottom: metrics.offsetTop + metrics.visualHeight,
  };
}

/**
 * Scroll delta (px) that moves `field` fully into `visible`.
 * Positive = scroll down (field sits too low). Negative = scroll up.
 * A field that is only partly covered is treated as covered: the whole
 * control must clear the keyboard, including short inputs.
 */
export function computeRevealDelta(
  field: RectEdges,
  visible: VisibleBand,
  padding: number = KEYBOARD_REVEAL_PADDING_PX
): number {
  const visibleTop = visible.top + padding;
  const visibleBottom = visible.bottom - padding;
  const bandHeight = visibleBottom - visibleTop;

  if (bandHeight <= 0) {
    return 0;
  }

  // Taller than the remaining band: pin the top so typing stays in view.
  if (field.height >= bandHeight) {
    return field.top - visibleTop;
  }

  if (field.bottom > visibleBottom) {
    return field.bottom - visibleBottom;
  }

  if (field.top < visibleTop) {
    return field.top - visibleTop;
  }

  return 0;
}

export function isTextEntryElement(
  target: EventTarget | null
): target is HTMLElement {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  if (target.isContentEditable) {
    return true;
  }

  if (target instanceof HTMLTextAreaElement) {
    return !target.disabled && !target.readOnly;
  }

  if (target instanceof HTMLInputElement) {
    if (target.disabled || target.readOnly) {
      return false;
    }
    return !NON_TEXT_INPUT_TYPES.has(target.type);
  }

  return false;
}

function isScrollableY(element: HTMLElement): boolean {
  const overflowY = window.getComputedStyle(element).overflowY;
  if (overflowY !== "auto" && overflowY !== "scroll" && overflowY !== "overlay") {
    return false;
  }
  return element.scrollHeight > element.clientHeight + 1;
}

export function findScrollParent(element: HTMLElement): HTMLElement | Window {
  let parent = element.parentElement;
  while (parent) {
    if (isScrollableY(parent)) {
      return parent;
    }
    parent = parent.parentElement;
  }
  return window;
}

function isWindowScroller(scroller: HTMLElement | Window): scroller is Window {
  return scroller === window;
}

function scrollByDelta(scroller: HTMLElement | Window, delta: number): void {
  if (isWindowScroller(scroller)) {
    window.scrollTo(window.scrollX, window.scrollY + delta);
    return;
  }
  scroller.scrollTop += delta;
}

/**
 * Scroll the focused field until its full box sits inside the visual viewport.
 * Walks nested scrollers so a short input inside a sheet is not left half-covered.
 */
export function revealFieldFully(
  field: HTMLElement,
  padding: number = KEYBOARD_REVEAL_PADDING_PX
): void {
  const metrics = readVisualViewportMetrics();
  if (!readKeyboardOpenState().isKeyboardOpen) {
    return;
  }

  const visible = getVisibleBand(metrics);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const rect = field.getBoundingClientRect();
    const delta = computeRevealDelta(
      { top: rect.top, bottom: rect.bottom, height: rect.height },
      visible,
      padding
    );

    if (Math.abs(delta) < 1) {
      return;
    }

    const scroller = findScrollParent(field);
    const before = isWindowScroller(scroller)
      ? window.scrollY
      : scroller.scrollTop;
    scrollByDelta(scroller, delta);
    const after = isWindowScroller(scroller)
      ? window.scrollY
      : scroller.scrollTop;

    if (before === after) {
      // This scroller cannot move further; try the next ancestor.
      if (isWindowScroller(scroller)) {
        return;
      }
      const outer = findScrollParent(scroller);
      if (outer === scroller) {
        return;
      }
      scrollByDelta(outer, delta);
    }
  }
}
