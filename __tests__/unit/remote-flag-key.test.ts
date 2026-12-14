import { featureKeyToRemoteFlagKey } from "@/lib/features/remote-flag-key";

describe("featureKeyToRemoteFlagKey", () => {
  it("maps aiAdvisor to ai-advisor", () => {
    expect(featureKeyToRemoteFlagKey("aiAdvisor")).toBe("ai-advisor");
  });

  it("kebab-cases other FeatureKeys", () => {
    expect(featureKeyToRemoteFlagKey("aiBudgeting")).toBe("ai-budgeting");
    expect(featureKeyToRemoteFlagKey("transactionTextInput")).toBe(
      "transaction-text-input"
    );
  });
});
