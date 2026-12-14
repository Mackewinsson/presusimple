import {
  REMOTE_FEATURE_FLAGS_REFRESH_EVENT,
  requestRemoteFeatureFlagsRefresh,
} from "@/lib/features/refresh-remote-flags";

describe("requestRemoteFeatureFlagsRefresh", () => {
  it("dispatches the refresh event on window", () => {
    const spy = jest.fn();
    window.addEventListener(REMOTE_FEATURE_FLAGS_REFRESH_EVENT, spy);
    requestRemoteFeatureFlagsRefresh();
    expect(spy).toHaveBeenCalledTimes(1);
    window.removeEventListener(REMOTE_FEATURE_FLAGS_REFRESH_EVENT, spy);
  });
});
