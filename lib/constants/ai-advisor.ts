/** Remote Feature key in admin `/admin/feature-flags` (staged rollout). */
export const AI_ADVISOR_REMOTE_FLAG_KEY = "ai-advisor";

/** sessionStorage: dismiss teaser for a given ISO week. */
export const AI_ADVISOR_TEASER_DISMISSED_PREFIX = "ai-advisor-teaser-dismissed:";

/** Max Gemini generations per user per ISO week. */
export const AI_ADVISOR_MAX_GENERATIONS_PER_WEEK = 3;

/** Burst protection for advisor API (requests per minute). */
export const AI_ADVISOR_BURST_LIMIT_PER_MINUTE = 10;