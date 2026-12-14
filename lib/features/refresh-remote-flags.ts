/**
 * Client-side bridge so API denials (and checkout success) can force a
 * remote feature-flag refetch without coupling callers to the React hook.
 */

export const REMOTE_FEATURE_FLAGS_REFRESH_EVENT =
  "sinfuga:remote-feature-flags-refresh";

export function requestRemoteFeatureFlagsRefresh(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(REMOTE_FEATURE_FLAGS_REFRESH_EVENT));
}
