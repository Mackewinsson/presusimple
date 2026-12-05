/**
 * Shared robots.txt / AEO crawl rules for public marketing vs authenticated app routes.
 */

/** Crawlers used for AI search and answer engines — explicitly allowed on public pages. */
export const AI_SEARCH_BOT_USER_AGENTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "ClaudeBot",
  "Google-Extended",
] as const;

/** Paths that must not be indexed or used for training (app, API, admin). */
export const ROBOTS_DISALLOW_PATHS = [
  "/api/",
  "/admin/",
  "/budget/",
  "/es/budget/",
  "/dashboard/",
  "/history/",
  "/es/history/",
  "/dev-tools/",
  "/admin-access-denied/",
  "/_offline/",
] as const;

/** Public marketing and content paths (explicit allow for AI crawlers). */
export const ROBOTS_PUBLIC_ALLOW_PATHS = [
  "/",
  "/blog",
  "/es",
  "/developers",
  "/es/developers",
  "/privacy",
  "/es/privacy",
  "/terms",
  "/es/terms",
  "/api-docs",
  "/llms.txt",
  "/sitemap.xml",
  "/opengraph-image",
] as const;