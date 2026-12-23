import {
  applyDebtDelta,
  getDebtPaidAmount,
  getDebtProgressPercent,
  getMaxDebtIncrease,
  getMaxDebtPayment,
  toMoneyAmount,
} from "@/lib/debt/progress";
import { validateDebtCreate } from "@/lib/debt/create-rules";
import {
  getInviteRespondError,
  isInviteExpired,
} from "@/lib/debt/invitations";
import { getDebtPartyIds } from "@/lib/debt/parties";

describe("debt amounts", () => {
  it("snaps to whole units like savings", () => {
    expect(toMoneyAmount(10.9)).toBe(10);
    expect(toMoneyAmount(-3)).toBe(0);
  });

  it("caps payments at the original remaining amount", () => {
    expect(
      applyDebtDelta({
        originalAmount: 100,
        remainingAmount: 40,
        delta: -50,
      })
    ).toEqual({ originalAmount: 100, remainingAmount: 0 });
    expect(getMaxDebtPayment(40)).toBe(40);
  });

  it("does not let remaining exceed the original amount", () => {
    expect(
      applyDebtDelta({
        originalAmount: 100,
        remainingAmount: 40,
        delta: 80,
      })
    ).toEqual({ originalAmount: 100, remainingAmount: 100 });
    expect(
      getMaxDebtIncrease({ originalAmount: 100, remainingAmount: 40 })
    ).toBe(60);
  });

  it("reports paid amount and progress", () => {
    expect(
      getDebtPaidAmount({ originalAmount: 200, remainingAmount: 50 })
    ).toBe(150);
    expect(
      getDebtProgressPercent({ originalAmount: 200, remainingAmount: 50 })
    ).toBe(75);
  });
});

describe("debt creation rules", () => {
  const base = {
    name: "Visa",
    originalAmount: 300,
    hasActiveBudget: true,
    wantsShare: false,
    ownerIsPro: false,
    cyclePayment: 25,
  };

  it("requires an amount for this budget", () => {
    expect(validateDebtCreate({ ...base, cyclePayment: undefined })).toBe(
      "Amount for this budget is required"
    );
    expect(validateDebtCreate({ ...base, cyclePayment: 0 })).toBe(
      "Amount for this budget is required"
    );
    expect(validateDebtCreate({ ...base, cyclePayment: 25 })).toBeNull();
  });

  it("requires an active budget", () => {
    expect(validateDebtCreate({ ...base, hasActiveBudget: false })).toBe(
      "An active budget is required to create a debt"
    );
  });

  it("requires Pro to share", () => {
    expect(
      validateDebtCreate({
        ...base,
        wantsShare: true,
        ownerIsPro: false,
        shareEmail: "friend@example.com",
        invitedUserExists: true,
      })
    ).toBe("Sharing debts requires Pro");
  });

  it("requires the invited person to have an account", () => {
    expect(
      validateDebtCreate({
        ...base,
        wantsShare: true,
        ownerIsPro: true,
        shareEmail: "missing@example.com",
        invitedUserExists: false,
      })
    ).toBe("That person needs a SinFuga account");
  });
});

describe("debt invitations", () => {
  it("detects expired, accepted, and revoked invitations", () => {
    expect(
      getInviteRespondError({
        status: "pending",
        expiresAt: new Date(Date.now() - 1000),
      })
    ).toBe("expired");
    expect(getInviteRespondError({ status: "accepted" })).toBe(
      "already_accepted"
    );
    expect(getInviteRespondError({ status: "revoked" })).toBe("revoked");
    expect(isInviteExpired(new Date(Date.now() + 60_000))).toBe(false);
  });
});

describe("debt parties", () => {
  it("keeps the owner as debtor and the accepted collaborator as creditor", () => {
    expect(
      getDebtPartyIds({
        ownerId: "owner-1",
        collaborator: { user: "friend-1", status: "accepted" },
      })
    ).toEqual({ debtorId: "owner-1", creditorId: "friend-1" });
  });
});
