import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { MonthlyBudgetSliderCard } from "./MonthlyBudgetSliderCard";

jest.mock("@/lib/hooks/useFormatMoney", () => ({
  useFormatMoney: () => ({
    formatAmount: (amount: number) => `$${amount.toLocaleString("en-US")}`,
    isPrivateMode: false,
  }),
}));

const mockCurrency = { code: "USD", symbol: "$", name: "US Dollar" };

describe("MonthlyBudgetSliderCard", () => {
  it("renders the current budget total and slider", () => {
    render(
      <MonthlyBudgetSliderCard
        currentTotal={2000}
        minBudgeted={500}
        currency={mockCurrency}
        decimalSeparator="dot"
        onSave={jest.fn()}
        onCancel={jest.fn()}
      />
    );

    expect(screen.getByText("$2,000")).toBeInTheDocument();
    expect(screen.getByRole("slider")).toBeInTheDocument();
    expect(screen.getByText(/\$500/)).toBeInTheDocument();
  });

  it("allows tapping the amount to type an exact value and save", () => {
    const onSave = jest.fn();
    render(
      <MonthlyBudgetSliderCard
        currentTotal={2000}
        minBudgeted={500}
        currency={mockCurrency}
        decimalSeparator="dot"
        onSave={onSave}
        onCancel={jest.fn()}
      />
    );

    fireEvent.click(screen.getByText("$2,000"));
    const input = screen.getByRole("spinbutton");
    fireEvent.change(input, { target: { value: "3500" } });
    fireEvent.blur(input);

    expect(screen.getByText("$3,500")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(onSave).toHaveBeenCalledWith(3500);
  });

  it("calls onCancel when cancel button is clicked", () => {
    const onCancel = jest.fn();
    render(
      <MonthlyBudgetSliderCard
        currentTotal={2000}
        minBudgeted={0}
        currency={mockCurrency}
        decimalSeparator="dot"
        onSave={jest.fn()}
        onCancel={onCancel}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
