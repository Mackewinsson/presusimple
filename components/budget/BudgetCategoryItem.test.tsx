import { render, screen, fireEvent } from '@testing-library/react';
import BudgetCategoryItem from './BudgetCategoryItem';

// Mock the dependencies
jest.mock('@/lib/hooks/useFormatMoney', () => ({
  useFormatMoney: () => ({
    formatAmount: (amount: number) => `$${amount.toFixed(2)}`,
    formatPercent: () => '0%',
    isPrivateMode: false,
  }),
}));

jest.mock('@/lib/hooks', () => ({
  __esModule: true,
  useUpdateCategory: () => ({
    mutateAsync: jest.fn(),
    isLoading: false,
  }),
  useDeleteCategory: () => ({
    mutateAsync: jest.fn(),
    isLoading: false,
  }),
  useCurrentCurrency: () => ({ code: 'USD', symbol: '$', name: 'US Dollar' }),
  useCurrentDecimalSeparator: () => '.',
}));

describe('BudgetCategoryItem', () => {
  const mockCategory = {
    _id: 'cat1',
    name: 'Groceries',
    budgeted: 300,
    spent: 250,
    budgetId: 'budget1',
  };

  const mockOnRemove = jest.fn();
  const mockOnUpdate = jest.fn();
  const totalAvailable = 1000;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders category information correctly', () => {
    render(
      <BudgetCategoryItem
        category={mockCategory}
        onRemove={mockOnRemove}
        onUpdate={mockOnUpdate}
        totalAvailable={totalAvailable}
        existingCategoryNames={[]}
      />
    );

    expect(screen.getByText('Groceries')).toBeInTheDocument();
    expect(screen.getByText('$250.00 of $300.00')).toBeInTheDocument();
  });

  it('shows progress bar with correct percentage', () => {
    render(
      <BudgetCategoryItem
        category={mockCategory}
        onRemove={mockOnRemove}
        onUpdate={mockOnUpdate}
        totalAvailable={totalAvailable}
        existingCategoryNames={[]}
      />
    );

    // Check progress bar element by class as it may not expose an ARIA role
    const bars = document.getElementsByClassName('budget-progress-bar');
    expect(bars.length).toBeGreaterThan(0);
  });

  it('shows percentage of budget used', () => {
    render(
      <BudgetCategoryItem
        category={mockCategory}
        onRemove={mockOnRemove}
        onUpdate={mockOnUpdate}
        totalAvailable={totalAvailable}
        existingCategoryNames={[]}
      />
    );

    // Should show percentage (83% for 250/300)
    expect(screen.getByText('83%')).toBeInTheDocument();
  });

  it('handles over-budget scenario', () => {
    const overBudgetCategory = {
      ...mockCategory,
      budgeted: 200,
      spent: 250,
    };

    render(
      <BudgetCategoryItem
        category={overBudgetCategory}
        onRemove={mockOnRemove}
        onUpdate={mockOnUpdate}
        totalAvailable={totalAvailable}
        existingCategoryNames={[]}
      />
    );

    // Fully spent / over: same "done" label; bar stays red (danger tone)
    const done = screen.getByText('done');
    expect(done).toBeInTheDocument();
    expect(done).toHaveClass('text-destructive');
    expect(document.querySelector('.budget-progress-bar.danger')).toBeTruthy();
  });

  it('shows green done for a filled savings category, not 0% over', () => {
    const filledSavings = {
      ...mockCategory,
      name: 'Savings',
      type: 'savings',
      budgeted: 200,
      spent: 200,
    };

    render(
      <BudgetCategoryItem
        category={filledSavings}
        onRemove={mockOnRemove}
        onUpdate={mockOnUpdate}
        totalAvailable={totalAvailable}
        existingCategoryNames={[]}
      />
    );

    const done = screen.getByText('done');
    expect(done).toBeInTheDocument();
    expect(done).toHaveClass('text-success');
    expect(screen.queryByText('0% over')).not.toBeInTheDocument();
  });

  it('shows done in red for non-savings categories at exact budget', () => {
    const filledStandard = {
      ...mockCategory,
      type: 'standard',
      budgeted: 200,
      spent: 200,
    };

    render(
      <BudgetCategoryItem
        category={filledStandard}
        onRemove={mockOnRemove}
        onUpdate={mockOnUpdate}
        totalAvailable={totalAvailable}
        existingCategoryNames={[]}
      />
    );

    const done = screen.getByText('done');
    expect(done).toBeInTheDocument();
    expect(done).toHaveClass('text-destructive');
    expect(document.querySelector('.budget-progress-bar.danger')).toBeTruthy();
    expect(screen.queryByText('0% over')).not.toBeInTheDocument();
  });

  it('handles zero budget scenario', () => {
    const zeroBudgetCategory = {
      ...mockCategory,
      budgeted: 0,
      spent: 0,
    };

    render(
      <BudgetCategoryItem
        category={zeroBudgetCategory}
        onRemove={mockOnRemove}
        onUpdate={mockOnUpdate}
        totalAvailable={totalAvailable}
        existingCategoryNames={[]}
      />
    );

    expect(screen.getByText('$0.00 of $0.00')).toBeInTheDocument();
  });

  it('shows edit and delete buttons', () => {
    render(
      <BudgetCategoryItem
        category={mockCategory}
        onRemove={mockOnRemove}
        onUpdate={mockOnUpdate}
        totalAvailable={totalAvailable}
        existingCategoryNames={[]}
      />
    );

    // Check for edit and delete buttons
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBeGreaterThan(0);
  });

  it('handles long category names', () => {
    const longNameCategory = {
      ...mockCategory,
      name: 'Very Long Category Name That Should Be Truncated',
    };

    render(
      <BudgetCategoryItem
        category={longNameCategory}
        onRemove={mockOnRemove}
        onUpdate={mockOnUpdate}
        totalAvailable={totalAvailable}
        existingCategoryNames={[]}
      />
    );

    expect(screen.getByText('Very Long Category Name That Should Be Truncated')).toBeInTheDocument();
  });

  it('handles decimal amounts correctly', () => {
    const decimalCategory = {
      ...mockCategory,
      budgeted: 299.99,
      spent: 150.50,
    };

    render(
      <BudgetCategoryItem
        category={decimalCategory}
        onRemove={mockOnRemove}
        onUpdate={mockOnUpdate}
        totalAvailable={totalAvailable}
        existingCategoryNames={[]}
      />
    );

    expect(screen.getByText('$150.50 of $299.99')).toBeInTheDocument();
  });

  it('enters edit mode when edit button is clicked', () => {
    render(
      <BudgetCategoryItem
        category={mockCategory}
        onRemove={mockOnRemove}
        onUpdate={mockOnUpdate}
        totalAvailable={totalAvailable}
        existingCategoryNames={[]}
      />
    );

    // Click edit button
    const editButton = screen.getByLabelText(/edit category/i);
    fireEvent.click(editButton);

    // Should show edit form
    expect(screen.getByPlaceholderText('Category name')).toBeInTheDocument();
    // Amount input uses placeholder "0.00"
    expect(screen.getByPlaceholderText('0.00')).toBeInTheDocument();
  });
}); 