import {
  AI_ADVISOR_SUBJECTS,
  isAiAdvisorSubject,
  aiAdvisorSubjectLabelKey,
} from "@/lib/constants/ai-advisor-subjects";

describe("ai advisor subjects", () => {
  it("validates fixed subject ids", () => {
    expect(isAiAdvisorSubject("cut_expenses")).toBe(true);
    expect(isAiAdvisorSubject("not-a-subject")).toBe(false);
    expect(AI_ADVISOR_SUBJECTS.length).toBeGreaterThanOrEqual(4);
  });

  it("builds i18n label keys", () => {
    expect(aiAdvisorSubjectLabelKey("save_more")).toBe(
      "aiAdvisorSubject_save_more"
    );
  });
});
