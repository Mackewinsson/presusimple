/** Mobile chrome breakpoint used by header, tabs, and zoom lock. */
export const MOBILE_ZOOM_LOCK_MEDIA_QUERY = "(max-width: 767px)";

/**
 * Viewport meta used on mobile so the installed app cannot pinch-zoom
 * or resize from multitouch. Desktop keeps the default zoomable viewport.
 */
export const MOBILE_LOCKED_VIEWPORT_CONTENT =
  "width=device-width, initial-scale=1, maximum-scale=1, minimum-scale=1, user-scalable=no, viewport-fit=cover, interactive-widget=overlays-content";

export const VIEWPORT_META_SELECTOR = 'meta[name="viewport"]';
