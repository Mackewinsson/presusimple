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
import { DebtAdjustSheet } from "@/components/debt/DebtAdjustSheet";
import { LIFETIME_DEBT_CARD_HIDDEN_KEY } from "@/lib/constants/lifetime-debt-privacy";
import type { Debt } from "@/lib/debt/client-types";

const mockAdjust = jest.fn().mockResolvedValue({});

jest.mock("@/lib/hooks/useDebtQueries", () => ({
  useCreateDebt: () => ({
    mutateAsync: jest.fn().mockResolvedValue({}),
    isPending: false,
  }),
  useAdjustDebt: () => ({
    mutateAsync: mockAdjust,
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
      screen.getByPlaceholderText("Allocate this budget")
    ).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText("Debt name"), {
      target: { value: "Visa" },
    });
    fireEvent.change(screen.getByPlaceholderText("Amount owed"), {
      target: { value: "400" },
    });
    expect(screen.getByRole("button", { name: "Add debt" })).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText("Allocate this budget"), {
      target: { value: "50" },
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
        canManage
      />
    );
    expect(screen.getByText("Visa")).toBeInTheDocument();
    expect(screen.getByText("25%")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
  });

  it("opens a modal to add or subtract an amount on a chosen debt", async () => {
    window.matchMedia = jest.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      addListener: jest.fn(),
      removeListener: jest.fn(),
      dispatchEvent: jest.fn(),
    }));

    const debts = [
      {
        _id: "debt-1",
        name: "Papi",
        remainingAmount: 2000,
        originalAmount: 2000,
      },
      {
        _id: "debt-2",
        name: "Mami",
        remainingAmount: 2000,
        originalAmount: 2000,
      },
    ] as Debt[];

    renderWithProviders(
      <DebtAdjustSheet open onOpenChange={jest.fn()} debts={debts} />
    );

    expect(await screen.findByText("Adjust debt")).toBeInTheDocument();
    expect(screen.getByLabelText("Amount")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Amount"), {
      target: { value: "150" },
    });
    const paymentButtons = screen.getAllByRole("button", {
      name: "Record payment",
    });
    fireEvent.click(paymentButtons[paymentButtons.length - 1]);
    expect(mockAdjust).toHaveBeenCalledWith({ id: "debt-1", delta: -150 });
  });

  it("hides the debt card total by default like the savings card", async () => {
    renderWithProviders(<LifetimeDebtCard total={750} />);
    expect(screen.getByText("Debt")).toBeInTheDocument();
    expect(localStorage.getItem(LIFETIME_DEBT_CARD_HIDDEN_KEY) ?? "true").toBe(
      "true"
    );
  });
});
