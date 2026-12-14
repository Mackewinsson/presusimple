/**
 * E2E-style flow tests for Savings / Ahorros (CI-safe, jsdom).
 *
 * Coverage map (savings + key budget envelope rules):
 * 1) Fully allocated budget → block create, never propose 10% on top
 * 2) Partial room → amount picker clamps to available (slice of top total)
 * 3) Confirm create → passes whole-unit amount + percent (no envelope inflate)
 * 4) Lifetime card → uses private-mode blur (existing eye mechanism)
 */
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { SavingsCategoryPrompt } from "@/components/budget/SavingsCategoryPrompt";
import { LifetimeSavingsCard } from "@/components/budget/LifetimeSavingsCard";
import { PrivateModeProvider } from "@/components/PrivateModeProvider";
import { LIFETIME_SAVINGS_CARD_HIDDEN_KEY } from "@/lib/constants/lifetime-savings-privacy";
import { PRIVATE_MODE_STORAGE_KEY } from "@/lib/constants/private-mode";
import {
  clampSavingsAmount,
  savingsAmountFromPercent,
} from "@/lib/budget/savings-amount";
import {
  addToLifetimeTotal,
  cycleSavingsContribution,
} from "@/lib/budget/lifetime-savings";

jest.mock("@/lib/hooks/useFormatMoney", () => ({
  useFormatMoney: () => ({
    formatAmount: (amount: number) => `$${Math.floor(amount)}`,
    formatPercent: () => "0%",
    isPrivateMode: false,
  }),
}));

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <PrivateModeProvider>{ui}</PrivateModeProvider>
    </QueryClientProvider>
  );
}

describe("E2E: Savings category flows", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe("fully allocated budget (1000 / 1000)", () => {
    it("blocks savings and does not open the percent picker", async () => {
      const onConfirmCreate = jest.fn();
      render(
        <SavingsCategoryPrompt
          open
          totalAvailable={0}
          totalBudget={1000}
          onDismiss={jest.fn()}
          onConfirmCreate={onConfirmCreate}
        />
      );

      expect(screen.getByText("Do you want to create a Savings category?")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: /Yes \/ Sí/i }));

      await waitFor(() => {
        expect(screen.getByText("No room for savings")).toBeInTheDocument();
      });

      expect(
        screen.getByText(/Free up some available amount before adding Savings/i)
      ).toBeInTheDocument();
      expect(screen.queryByRole("slider")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "10%" })).not.toBeInTheDocument();
      expect(onConfirmCreate).not.toHaveBeenCalled();
    });

    it("math never suggests adding 10% on top of a full envelope", () => {
      const envelope = 1000;
      const otherBudgeted = 1000;
      const raw = savingsAmountFromPercent(envelope, 10);
      expect(raw).toBe(100);
      const clamped = clampSavingsAmount({
        target: raw,
        spent: 0,
        envelopeTotal: envelope,
        otherCategoriesBudgeted: otherBudgeted,
      });
      expect(clamped).toBe(0);
    });
  });

  describe("partial available room (slice of top total)", () => {
    it("opens amount step and caps suggestion to remaining available", async () => {
      const onConfirmCreate = jest.fn();
      render(
        <SavingsCategoryPrompt
          open
          totalAvailable={50}
          totalBudget={1000}
          onDismiss={jest.fn()}
          onConfirmCreate={onConfirmCreate}
        />
      );

      fireEvent.click(screen.getByRole("button", { name: /Yes \/ Sí/i }));

      await waitFor(() => {
        expect(screen.getByText("Set savings amount")).toBeInTheDocument();
      });

      // Default 20% of 1000 = 200, but only 50 available → capped
      expect(screen.getByText(/Capped to available-to-budget/i)).toBeInTheDocument();
      expect(screen.getByText("$50")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: /Create savings/i }));

      await waitFor(() => {
        expect(onConfirmCreate).toHaveBeenCalledWith({
          budgeted: 50,
          savingsPercent: 20,
        });
      });
    });

    it("10/20/30 presets stay within the same top envelope", async () => {
      render(
        <SavingsCategoryPrompt
          open
          totalAvailable={400}
          totalBudget={1000}
          onDismiss={jest.fn()}
          onConfirmCreate={jest.fn()}
        />
      );

      fireEvent.click(screen.getByRole("button", { name: /Yes \/ Sí/i }));
      await waitFor(() => {
        expect(screen.getByRole("button", { name: "10%" })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole("button", { name: "10%" }));
      expect(screen.getByText("$100")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "30%" }));
      expect(screen.getByText("$300")).toBeInTheDocument();
    });
  });

  describe("reset cycle accrual (no rollover of category)", () => {
    it("accrues cycle savings into lifetime and starts next cycle at zero contribution", () => {
      const closedCycle = [
        { type: "standard", budgeted: 700 },
        { type: "savings", budgeted: 200 },
      ];
      const contribution = cycleSavingsContribution(closedCycle);
      expect(contribution).toBe(200);

      const lifetime = addToLifetimeTotal(100, contribution);
      expect(lifetime).toBe(300);

      // Next cycle has no savings category yet → contribution 0 until re-prompted
      expect(cycleSavingsContribution([{ type: "standard", budgeted: 700 }])).toBe(
        0
      );
    });
  });

  describe("LifetimeSavingsCard privacy", () => {
    it("card eye hides only the savings card and defaults to hidden", async () => {
      renderWithProviders(<LifetimeSavingsCard total={1250} />);

      expect(screen.getByText("Lifetime savings")).toBeInTheDocument();

      await waitFor(() => {
        expect(localStorage.getItem(LIFETIME_SAVINGS_CARD_HIDDEN_KEY)).toBe(
          "true"
        );
      });

      const eye = screen.getByRole("button", {
        name: /Lifetime savings hidden/i,
      });
      expect(eye).toHaveAttribute("aria-pressed", "true");

      // Unhide via card eye — does not enable global private mode
      fireEvent.click(eye);
      await waitFor(() => {
        expect(localStorage.getItem(LIFETIME_SAVINGS_CARD_HIDDEN_KEY)).toBe(
          "false"
        );
      });
      expect(localStorage.getItem(PRIVATE_MODE_STORAGE_KEY)).not.toBe("true");
      expect(
        screen.getByRole("button", { name: /Lifetime savings visible/i })
      ).toHaveAttribute("aria-pressed", "false");
    });

    it("main private mode still hides the card even when card eye is unlocked", async () => {
      localStorage.setItem(LIFETIME_SAVINGS_CARD_HIDDEN_KEY, "false");
      localStorage.setItem(PRIVATE_MODE_STORAGE_KEY, "true");

      renderWithProviders(<LifetimeSavingsCard total={1250} />);

      await waitFor(() => {
        expect(
          screen.getByText(/Hidden by app private mode/i)
        ).toBeInTheDocument();
      });

      // Card eye stays independent (unlocked) while global private hides amount
      expect(
        screen.getByRole("button", { name: /Lifetime savings visible/i })
      ).toHaveAttribute("aria-pressed", "false");
    });
  });
});
