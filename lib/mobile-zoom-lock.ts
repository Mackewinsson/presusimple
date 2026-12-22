import {
  MOBILE_LOCKED_VIEWPORT_CONTENT,
  MOBILE_ZOOM_LOCK_MEDIA_QUERY,
  VIEWPORT_META_SELECTOR,
} from "@/lib/constants/mobile-zoom";

export function isMobileZoomLockViewport(
  media: Pick<MediaQueryList, "matches"> | null = null
): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const query = media ?? window.matchMedia(MOBILE_ZOOM_LOCK_MEDIA_QUERY);
  return query.matches;
}

export function lockMobileViewportMeta(
  doc: Document = document
): HTMLMetaElement | null {
  const meta = doc.querySelector(VIEWPORT_META_SELECTOR);
  if (!(meta instanceof HTMLMetaElement)) {
    return null;
  }
  meta.setAttribute("content", MOBILE_LOCKED_VIEWPORT_CONTENT);
  return meta;
}

function preventDefault(event: Event): void {
  event.preventDefault();
}

function preventMultiTouchMove(event: TouchEvent): void {
  if (event.touches.length > 1) {
    event.preventDefault();
  }
}

/**
 * Block iOS gesture zoom and Android multitouch resize on mobile chrome.
 * Returns a cleanup function.
 */
export function attachMobileZoomLock(
  doc: Document = document
): () => void {
  lockMobileViewportMeta(doc);

  const gestureEvents = ["gesturestart", "gesturechange", "gestureend"] as const;
  for (const eventName of gestureEvents) {
    doc.addEventListener(eventName, preventDefault, { passive: false });
  }
  doc.addEventListener("touchmove", preventMultiTouchMove, { passive: false });

  return () => {
    for (const eventName of gestureEvents) {
      doc.removeEventListener(eventName, preventDefault);
    }
    doc.removeEventListener("touchmove", preventMultiTouchMove);
  };
}
