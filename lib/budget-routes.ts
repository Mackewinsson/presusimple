/**
 * Shared route helpers for budget-related paths.
 * Single source of truth for locale-aware budget routes (used by MobileBottomTab, MobileHeader, add page).
 */

const BUDGET_BASE = "/budget";
const BUDGET_ADD = "/budget/add";
const BUDGET_AI_ADVISOR = "/budget/ai-advisor";
const BUDGET_DEBT = "/budget/debt";
const ES_BUDGET_BASE = "/es/budget";
const ES_BUDGET_ADD = "/es/budget/add";
const ES_BUDGET_AI_ADVISOR = "/es/budget/ai-advisor";
const ES_BUDGET_DEBT = "/es/budget/debt";

/**
 * Returns the budget base path for the current locale from pathname.
 * Use for building links and redirect targets.
 */
export function getBudgetBasePath(pathname: string): string {
  return pathname.startsWith("/es") ? ES_BUDGET_BASE : BUDGET_BASE;
}

/**
 * Returns whether the pathname is the budget add (transaction) route.
 */
export function isBudgetAddPath(pathname: string): boolean {
  return pathname === BUDGET_ADD || pathname === ES_BUDGET_ADD;
}

/**
 * Returns the AI advisor list path for the current locale from pathname.
 */
export function getBudgetAiAdvisorPath(pathname: string): string {
  return pathname.startsWith("/es") ? ES_BUDGET_AI_ADVISOR : BUDGET_AI_ADVISOR;
}

export function getBudgetDebtPath(pathname: string): string {
  return pathname.startsWith("/es") ? ES_BUDGET_DEBT : BUDGET_DEBT;
}

export function isBudgetDebtPath(pathname: string): boolean {
  return pathname === BUDGET_DEBT || pathname === ES_BUDGET_DEBT;
}

/**
 * Returns the AI advisor detail path for an advice id.
 */
export function getBudgetAiAdvisorDetailPath(
  pathname: string,
  adviceId: string
): string {
  return `${getBudgetAiAdvisorPath(pathname)}/${adviceId}`;
}

/**
 * True when pathname is the AI advisor list page.
 */
export function isBudgetAiAdvisorListPath(pathname: string): boolean {
  return pathname === BUDGET_AI_ADVISOR || pathname === ES_BUDGET_AI_ADVISOR;
}

/**
 * True when pathname is an AI advisor detail page.
 */
export function isBudgetAiAdvisorDetailPath(pathname: string): boolean {
  return (
    /^\/budget\/ai-advisor\/[^/]+$/.test(pathname) ||
    /^\/es\/budget\/ai-advisor\/[^/]+$/.test(pathname)
  );
}

/**
 * True when pathname is any AI advisor route (list or detail).
 */
export function isBudgetAiAdvisorPath(pathname: string): boolean {
  return (
    isBudgetAiAdvisorListPath(pathname) || isBudgetAiAdvisorDetailPath(pathname)
  );
}

const HISTORY_BASE = "/history";
const ES_HISTORY_BASE = "/es/history";

/**
 * Returns the history list path for the current locale from pathname.
 */
export function getHistoryBasePath(pathname: string): string {
  return pathname.startsWith("/es") ? ES_HISTORY_BASE : HISTORY_BASE;
}

/**
 * True when pathname is the history list page (not detail or insights).
 */
export function isHistoryListPath(pathname: string): boolean {
  return pathname === HISTORY_BASE || pathname === ES_HISTORY_BASE;
}

/**
 * True when pathname is a history sub-route (detail or insights).
 */
export function isHistorySubPath(pathname: string): boolean {
  return (
    /^\/history\/[^/]+/.test(pathname) ||
    /^\/es\/history\/[^/]+/.test(pathname)
  );
}
