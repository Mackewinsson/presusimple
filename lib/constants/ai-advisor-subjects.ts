/**
 * Fixed on-demand advice subjects (user-custom subjects deferred).
 * Weekly/auto advice stays general (no subject).
 */
export const AI_ADVISOR_SUBJECTS = [
  "cut_expenses",
  "save_more",
  "spare_to_invest",
  "be_more_effective",
  "stick_to_budget",
  "reduce_impulse_spending",
] as const;

export type AiAdvisorSubject = (typeof AI_ADVISOR_SUBJECTS)[number];

export function isAiAdvisorSubject(value: unknown): value is AiAdvisorSubject {
  return (
    typeof value === "string" &&
    (AI_ADVISOR_SUBJECTS as readonly string[]).includes(value)
  );
}

/** i18n key for a subject label */
export function aiAdvisorSubjectLabelKey(
  subject: AiAdvisorSubject
): `aiAdvisorSubject_${AiAdvisorSubject}` {
  return `aiAdvisorSubject_${subject}`;
}

/** Prompt focus + tone hints (EN; Spanish handled by system locale rule). */
export const AI_ADVISOR_SUBJECT_PROMPT: Record<
  AiAdvisorSubject,
  { focus: string; tone: string }
> = {
  cut_expenses: {
    focus: "cutting discretionary and avoidable expenses this month",
    tone: "Be direct and concrete; prioritize the biggest cuts first; keep the teaser punchy and the summary concise.",
  },
  save_more: {
    focus: "increasing savings and protecting the savings category",
    tone: "Encouraging but practical; show how to free envelope room for savings without breaking spent floors.",
  },
  spare_to_invest: {
    focus:
      "freeing a small surplus that could later support long-term investing goals",
    tone:
      "Cautious and educational only — never recommend specific securities, brokers, or returns. Emphasize emergency buffer and budget surplus first. Remind this is not investment advice.",
  },
  be_more_effective: {
    focus: "spending effectiveness — better allocation vs goals for the rest of the month",
    tone: "Coach-like and structured; slightly fuller summary with clear priorities.",
  },
  stick_to_budget: {
    focus: "staying within category budgets and avoiding further overspend",
    tone: "Firm pacing guidance; short teaser; emphasize days left and overspent categories.",
  },
  reduce_impulse_spending: {
    focus: "reducing impulse and unplanned spending patterns",
    tone: "Behavioral tips first; reallocations secondary; calm and non-judgmental.",
  },
};

export const AI_ADVISOR_LAST_SUBJECT_STORAGE_KEY =
  "ai-advisor-last-subject";
