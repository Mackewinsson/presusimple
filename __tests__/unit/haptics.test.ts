import { triggerHaptic } from "@/lib/haptics";

describe("triggerHaptic", () => {
  const originalVibrate = navigator.vibrate;

  afterEach(() => {
    Object.defineProperty(navigator, "vibrate", {
      configurable: true,
      value: originalVibrate,
    });
  });

  it("calls navigator.vibrate when available", () => {
    const vibrate = jest.fn(() => true);
    Object.defineProperty(navigator, "vibrate", {
      configurable: true,
      value: vibrate,
    });

    triggerHaptic("light");
    expect(vibrate).toHaveBeenCalledWith(10);

    triggerHaptic("success");
    expect(vibrate).toHaveBeenCalledWith([10, 40, 10]);
  });

  it("no-ops when vibrate is unavailable", () => {
    Object.defineProperty(navigator, "vibrate", {
      configurable: true,
      value: undefined,
    });

    expect(() => triggerHaptic("medium")).not.toThrow();
  });
});
