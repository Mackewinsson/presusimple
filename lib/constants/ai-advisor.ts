/** Remote Feature key in admin `/admin/feature-flags` (staged rollout). */
export const AI_ADVISOR_REMOTE_FLAG_KEY = "ai-advisor";

/** sessionStorage: dismiss teaser for a given ISO week. */
export const AI_ADVISOR_TEASER_DISMISSED_PREFIX = "ai-advisor-teaser-dismissed:";

/** Max general (weekly/auto + general refresh) generations per ISO week. */
export const AI_ADVISOR_MAX_GENERATIONS_PER_WEEK = 3;

/**
 * Separate on-demand (subject) allowance per ISO week, tracked via
 * BudgetAdvice rows with source "on_demand".
 */
export const AI_ADVISOR_MAX_ON_DEMAND_PER_WEEK = 5;

/** Max stored advice documents per user (oldest pruned after generate). */
export const AI_ADVISOR_MAX_STORED_ADVICE = 40;

/** Burst protection for advisor API (requests per minute). */
export const AI_ADVISOR_BURST_LIMIT_PER_MINUTE = 10;