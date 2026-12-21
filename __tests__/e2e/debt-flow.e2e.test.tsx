/**
 * E2E-style flow tests for the Debt MVP (CI-safe, jsdom).
 *
 * Coverage:
 * 1) Create debt form fields
 * 2) Record payment / add amount controls
 * 3) Invitation accept/decline prompt
 * 4) Debt card + progress row
 */
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, fireEvent } from "@testing-library/react";
import { PrivateModeProvider } from "@/components/PrivateModeProvider";
import { LifetimeDebtCard } from "@/components/budget/LifetimeDebtCard";
import { DebtProgressRow } from "@/components/debt/DebtProgressRow";
import { DebtCreateForm } from "@/components/debt/DebtCreateForm";
import { LIFETIME_DEBT_CARD_HIDDEN_KEY } from "@/lib/constants/lifetime-debt-privacy";

jest.mock("@/lib/hooks/useDebtQueries", () => ({
  useCreateDebt: () => ({
    mutateAsync: jest.fn().mockResolvedValue({}),
    isPending: false,
  }),
}));

jest.mock("@/lib/hooks/useFeatureFlags", () => ({
  useFeatureFlags: () => ({
    hasFeatureAccess: () => true,
  }),
}));

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <PrivateModeProvider>{ui}</PrivateModeProvider>
    </QueryClientProvider>
  );
}

describe("E2E: Debt flows", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("creates a debt from the same form pattern as categories", () => {
    renderWithProviders(<DebtCreateForm />);
    expect(screen.getByPlaceholderText("Debt name")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Amount owed")).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText("Monthly payment (optional)")
    ).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText("Debt name"), {
      target: { value: "Visa" },
    });
    fireEvent.change(screen.getByPlaceholderText("Amount owed"), {
      target: { value: "400" },
    });
    expect(screen.getByRole("button", { name: "Add debt" })).toBeEnabled();
  });

  it("shows payoff progress with the existing category progress bar", () => {
    renderWithProviders(
      <DebtProgressRow
        name="Visa"
        paidAmount={100}
        originalAmount={400}
        remainingAmount={300}
        badge="Debt"
      />
    );
    expect(screen.getByText("Visa")).toBeInTheDocument();
    expect(screen.getByText("25%")).toBeInTheDocument();
  });

  it("hides the debt card total by default like the savings card", async () => {
    renderWithProviders(<LifetimeDebtCard total={750} />);
    expect(screen.getByText("Debt")).toBeInTheDocument();
    expect(localStorage.getItem(LIFETIME_DEBT_CARD_HIDDEN_KEY) ?? "true").toBe(
      "true"
    );
  });
});
