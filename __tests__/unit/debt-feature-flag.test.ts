import { isDebtFeatureTestAccount } from "@/lib/debt/feature-access";
import { DEBT_REMOTE_FLAG_KEY } from "@/lib/constants/debt-feature";

describe("debt feature flag", () => {
  it("uses the remote key debt", () => {
    expect(DEBT_REMOTE_FLAG_KEY).toBe("debt");
  });

  it("keeps the caller test account enabled before public rollout", () => {
    expect(isDebtFeatureTestAccount("mackewinsson@gmail.com")).toBe(true);
    expect(isDebtFeatureTestAccount("someone@example.com")).toBe(false);
  });
});
