/**
 * @jest-environment jsdom
 */
import { MOBILE_LOCKED_VIEWPORT_CONTENT } from "@/lib/constants/mobile-zoom";
import {
  attachMobileZoomLock,
  lockMobileViewportMeta,
} from "@/lib/mobile-zoom-lock";

describe("mobile zoom lock", () => {
  beforeEach(() => {
    document.head.innerHTML = "";
    const meta = document.createElement("meta");
    meta.name = "viewport";
    meta.content = "width=device-width, initial-scale=1";
    document.head.appendChild(meta);
  });

  it("locks the viewport meta so the app cannot pinch-zoom", () => {
    lockMobileViewportMeta();
    const meta = document.querySelector('meta[name="viewport"]');
    expect(meta?.getAttribute("content")).toBe(MOBILE_LOCKED_VIEWPORT_CONTENT);
    expect(meta?.getAttribute("content")).toContain("user-scalable=no");
    expect(meta?.getAttribute("content")).toContain("maximum-scale=1");
  });

  it("prevents iOS gesture zoom and multitouch move", () => {
    const detach = attachMobileZoomLock();

    const gesture = new Event("gesturestart", { cancelable: true });
    document.dispatchEvent(gesture);
    expect(gesture.defaultPrevented).toBe(true);

    const multiTouch = new Event("touchmove", { cancelable: true }) as TouchEvent;
    Object.defineProperty(multiTouch, "touches", {
      value: [{}, {}],
    });
    document.dispatchEvent(multiTouch);
    expect(multiTouch.defaultPrevented).toBe(true);

    const singleTouch = new Event("touchmove", { cancelable: true }) as TouchEvent;
    Object.defineProperty(singleTouch, "touches", {
      value: [{}],
    });
    document.dispatchEvent(singleTouch);
    expect(singleTouch.defaultPrevented).toBe(false);

    detach();
  });
});
