"use client";

import { useEffect } from "react";

import {
  KEYBOARD_INSET_CSS_VAR,
  KEYBOARD_OPEN_DATA_ATTR,
  VISUAL_VIEWPORT_HEIGHT_CSS_VAR,
  VISUAL_VIEWPORT_OFFSET_TOP_CSS_VAR,
} from "@/lib/constants/keyboard";
import { readKeyboardOpenState } from "@/lib/keyboard/viewport-keyboard";
import {
  getKeyboardInset,
  isTextEntryElement,
  readVisualViewportMetrics,
  revealFieldFully,
} from "@/lib/keyboard/avoidance";
import { useIsMobileChrome } from "@/hooks/useMediaQuery";

const KEYBOARD_SETTLE_MS = 280;
const MOBILE_CHROME_QUERY = "(max-width: 767px)";

function clearKeyboardCssVars(root: HTMLElement): void {
  root.style.setProperty(KEYBOARD_INSET_CSS_VAR, "0px");
  root.style.removeProperty(VISUAL_VIEWPORT_HEIGHT_CSS_VAR);
  root.style.removeProperty(VISUAL_VIEWPORT_OFFSET_TOP_CSS_VAR);
  root.removeAttribute(KEYBOARD_OPEN_DATA_ATTR);
}

function syncKeyboardCssVars(root: HTMLElement): boolean {
  const metrics = readVisualViewportMetrics();
  const keyboardOpen = readKeyboardOpenState().isKeyboardOpen;
  // Android resize already shrinks the layout, so inset stays ~0.
  // iOS overlays the keyboard, so inset lifts sheets and sticky actions.
  const inset = keyboardOpen ? getKeyboardInset(metrics) : 0;

  root.style.setProperty(KEYBOARD_INSET_CSS_VAR, `${inset}px`);
  root.style.setProperty(
    VISUAL_VIEWPORT_HEIGHT_CSS_VAR,
    `${metrics.visualHeight}px`
  );
  root.style.setProperty(
    VISUAL_VIEWPORT_OFFSET_TOP_CSS_VAR,
    `${metrics.offsetTop}px`
  );

  if (keyboardOpen) {
    root.setAttribute(KEYBOARD_OPEN_DATA_ATTR, "true");
  } else {
    root.removeAttribute(KEYBOARD_OPEN_DATA_ATTR);
  }

  return keyboardOpen;
}

function revealActiveField(): void {
  const active = document.activeElement;
  if (isTextEntryElement(active)) {
    revealFieldFully(active);
  }
}

/**
 * Mobile/PWA keyboard avoidance: keep the layout viewport stable, lift sheets
 * with CSS vars, and scroll the focused field fully above the keyboard.
 * Desktop is a no-op.
 */
export function KeyboardAvoidance() {
  const isMobileChrome = useIsMobileChrome();

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const root = document.documentElement;
    const media = window.matchMedia(MOBILE_CHROME_QUERY);

    const isActive = () => media.matches;

    let settleTimer = 0;
    let frame = 0;

    const scheduleReveal = () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(settleTimer);
      frame = window.requestAnimationFrame(() => {
        revealActiveField();
        settleTimer = window.setTimeout(revealActiveField, KEYBOARD_SETTLE_MS);
      });
    };

    const handleViewportChange = () => {
      if (!isActive()) {
        clearKeyboardCssVars(root);
        return;
      }
      const keyboardOpen = syncKeyboardCssVars(root);
      if (keyboardOpen) {
        scheduleReveal();
      }
    };

    const handleFocusIn = (event: FocusEvent) => {
      if (!isActive() || !isTextEntryElement(event.target)) {
        return;
      }
      handleViewportChange();
      scheduleReveal();
    };

    handleViewportChange();

    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("orientationchange", handleViewportChange);
    window.visualViewport?.addEventListener("resize", handleViewportChange);
    window.visualViewport?.addEventListener("scroll", handleViewportChange);
    document.addEventListener("focusin", handleFocusIn);
    media.addEventListener("change", handleViewportChange);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(settleTimer);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("orientationchange", handleViewportChange);
      window.visualViewport?.removeEventListener("resize", handleViewportChange);
      window.visualViewport?.removeEventListener("scroll", handleViewportChange);
      document.removeEventListener("focusin", handleFocusIn);
      media.removeEventListener("change", handleViewportChange);
      clearKeyboardCssVars(root);
    };
  }, [isMobileChrome]);

  return null;
}
