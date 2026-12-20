import { render, screen, fireEvent } from "@testing-library/react";
import { CategoryOverBudgetFixSheet } from "./CategoryOverBudgetFixSheet";

jest.mock("@/lib/hooks/useFormatMoney", () => ({
  useFormatMoney: () => ({
    formatAmount: (amount: number) => `$${amount.toFixed(2)}`,
    isPrivateMode: false,
  }),
}));

jest.mock("@/lib/hooks", () => ({
  useCurrentCurrency: () => "USD",
  useCurrentDecimalSeparator: () => ".",
}));

jest.mock("@/lib/hooks/useExpenseQueries", () => ({
  useUpdateExpense: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useDeleteExpense: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));

jest.mock("@/lib/haptics", () => ({
  triggerHaptic: jest.fn(),
}));

describe("CategoryOverBudgetFixSheet", () => {
  const target = {
    id: "food",
    name: "Food",
    budgeted: 100,
    spent: 150,
    type: "standard",
  };

  it("requires a period choice before confirming a raise", async () => {
    const onRaiseBudget = jest.fn();

    render(
      <CategoryOverBudgetFixSheet
        open
        onOpenChange={jest.fn()}
        target={target}
        categories={[target]}
        expenses={[]}
        totalAvailable={200}
        onRaiseBudget={onRaiseBudget}
        onConfirmTransfer={jest.fn()}
      />
    );

    fireEvent.click(screen.getByText("Raise this budget"));
    fireEvent.click(screen.getByText("Review"));
    fireEvent.click(screen.getByText("Confirm"));

    expect(onRaiseBudget).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("Only this budget"));
    fireEvent.click(screen.getByText("Confirm"));

    expect(onRaiseBudget).toHaveBeenCalledWith(150, false);
  });
});
