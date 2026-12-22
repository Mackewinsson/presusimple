"use client";

import { useEffect } from "react";

import { MOBILE_ZOOM_LOCK_MEDIA_QUERY } from "@/lib/constants/mobile-zoom";
import {
  attachMobileZoomLock,
  isMobileZoomLockViewport,
} from "@/lib/mobile-zoom-lock";

/**
 * Prevents pinch-zoom and multitouch resize on mobile chrome.
 * Desktop keeps normal browser zoom.
 */
export function MobileZoomLock() {
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const media = window.matchMedia(MOBILE_ZOOM_LOCK_MEDIA_QUERY);
    let detach: (() => void) | undefined;

    const syncLock = () => {
      detach?.();
      detach = undefined;
      if (isMobileZoomLockViewport(media)) {
        detach = attachMobileZoomLock();
      }
    };

    syncLock();
    media.addEventListener("change", syncLock);

    return () => {
      media.removeEventListener("change", syncLock);
      detach?.();
    };
  }, []);

  return null;
}
