# AI Advisor & related locked product rules

Product decisions locked for the AI Spending Advisor control plane and related budget UI.

## Admin UI

- **Features list:** `/admin` → **Features** — tap a feature card → bottom sheet to enable the remote flag, set audience (all / free / paid / pro), and platforms. Creates the remote flag if missing (e.g. `aiAdvisor` → `ai-advisor`).
- **Feature Flags tab / page:** `/admin` → **Feature Flags** or `/admin/feature-flags` — full remote-flag CRUD (same audience model).
- **Per-user overrides:** `/admin` → **Users** → open user → feature toggles

Remote AI Advisor key: `ai-advisor` (not the static plan key `aiAdvisor`).

## On-demand subject advice (list page)

- Weekly/auto + “Get fresh advice” stay **general** (no subject); share the general weekly generation cap (3).
- List page: **subject dropdown** (fixed list) + **Request advice** (disabled until subject chosen).
- On-demand uses source `on_demand`, stores `subject`, sits **alongside** weekly items in history.
- Separate on-demand weekly allowance in DB (`AI_ADVISOR_MAX_ON_DEMAND_PER_WEEK` = 5).
- Max stored advice docs per user: `AI_ADVISOR_MAX_STORED_ADVICE` = 40 (oldest pruned).
- Subject influences prompt focus + tone/length; reallocations still allowed; invest subject is educational/disclaimer-only.
- `subjectCounts` returned on history for product analytics; Pro-gated.

## Feature-flag evaluation (remote `ai-advisor`)

1. **Per-user force-on** can enable a feature even when it is globally off.
2. **paid** audience = `isPaid === true` only (excludes trial). **pro** audience = effective Pro (paid + trial + permanent grants).
3. **Personal override** beats audience mode; clearing the override falls back to audience (+ allowlist/rollout).
4. **User override** wins over the feature allowlist (`targetUsers`).

Additional decisions locked later (see PR #18):

- Plan/trial free ↔ paid/pro: grant/revoke **immediately**
- Mid-session flags: refetch on **focus + navigation**
- Advisor API `403`: **force** remote-flag refresh
- Dual gate: keep Pro `aiAdvisor` **and** remote `ai-advisor`
- Collaborators: gate by **signed-in user**
- Orphans on allowlists/overrides: **leave** (no auto-cleanup)
- No separate **admin** audience mode
- Platform mismatch (web-only on mobile / reverse): **always off**
- Unfinished “and also…” item: **dropped**

## Savings category display (budget UI)

**Applies only to the savings category** — not other budget categories.

When a savings goal is fully achieved (the savings category is filled: `spent >= budgeted` and `budgeted > 0`), the progress label must show **“done”** in **green** (`text-success`).

It must **not** show `"0% over"` (or any `"N% over"`) for a filled savings category.

Standard and other non-savings categories keep the existing over-budget `"N% over"` behavior unchanged.

Implementation: `lib/budget/category-progress-label.ts`, `components/budget/BudgetCategoryItem.tsx`, i18n key `savingsGoalDone`.
