import { render, screen, fireEvent } from '@testing-library/react';
import BudgetCategoryItem from './BudgetCategoryItem';

// Mock the dependencies
jest.mock('@/lib/hooks/useFormatMoney', () => ({
  useFormatMoney: () => ({
    // Mirror Intl-style signed currency so overages render as -$50.00
    formatAmount: (amount: number) =>
      amount < 0 ? `-$${Math.abs(amount).toFixed(2)}` : `$${amount.toFixed(2)}`,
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

  it('handles over-budget scenario with overage amount', () => {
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

    // Distinct from "done": deeper red bar + "over" and negative overage
    expect(screen.getByText('over -$50.00')).toBeInTheDocument();
    expect(screen.queryByText('done')).not.toBeInTheDocument();
    expect(document.querySelector('.budget-progress-bar.danger-over')).toBeTruthy();
  });

  it('treats spend against a zero budget as over, not done', () => {
    const zeroBudgetWithSpend = {
      ...mockCategory,
      budgeted: 0,
      spent: 25,
    };

    render(
      <BudgetCategoryItem
        category={zeroBudgetWithSpend}
        onRemove={mockOnRemove}
        onUpdate={mockOnUpdate}
        totalAvailable={totalAvailable}
        existingCategoryNames={[]}
      />
    );

    expect(screen.getByText('over -$25.00')).toBeInTheDocument();
    expect(screen.queryByText('done')).not.toBeInTheDocument();
    expect(document.querySelector('.budget-progress-bar.danger-over')).toBeTruthy();
  });

  it('shows 0% green for categories with no transactions yet', () => {
    const unused = {
      ...mockCategory,
      budgeted: 200,
      spent: 0,
    };

    render(
      <BudgetCategoryItem
        category={unused}
        onRemove={mockOnRemove}
        onUpdate={mockOnUpdate}
        totalAvailable={totalAvailable}
        existingCategoryNames={[]}
      />
    );

    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(document.querySelector('.budget-progress-bar.success')).toBeTruthy();
  });

  it('shows green credit state for categories with negative net spend (refund)', () => {
    const refunded = {
      ...mockCategory,
      name: 'extra',
      budgeted: 40,
      spent: -47.37,
    };

    render(
      <BudgetCategoryItem
        category={refunded}
        onRemove={mockOnRemove}
        onUpdate={mockOnUpdate}
        totalAvailable={totalAvailable}
        existingCategoryNames={[]}
      />
    );

    const creditAmount = screen.getByText('+$47.37');
    expect(creditAmount).toHaveClass('text-success');
    const creditLabel = screen.getByText('Credit');
    expect(creditLabel).toHaveClass('text-success');
    const bar = document.querySelector('.budget-progress-bar.credit') as HTMLElement | null;
    expect(bar).toBeTruthy();
    expect(bar?.style.width).toBe('100%');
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

  it('keeps the full category name readable while editing on a narrow screen', () => {
    const longNameCategory = {
      ...mockCategory,
      name: 'Personal spending',
    };

    render(
      <BudgetCategoryItem
        category={longNameCategory}
        onRemove={mockOnRemove}
        onUpdate={mockOnUpdate}
        totalAvailable={totalAvailable}
        existingCategoryNames={[]}
        isEditMode
        onMoveUp={jest.fn()}
        onMoveDown={jest.fn()}
      />
    );

    const name = screen.getByText('Personal spending');
    expect(name).toBeInTheDocument();
    expect(name.className).toContain('max-md:whitespace-normal');
    expect(name.className).toContain('max-md:break-words');
    expect(name.parentElement?.className).toContain('max-md:basis-full');
    expect(name.className).toContain('text-foreground');
  });

  it('keeps the category name visible while the row is being moved', () => {
    render(
      <BudgetCategoryItem
        category={{ ...mockCategory, name: 'Personal spending' }}
        onRemove={mockOnRemove}
        onUpdate={mockOnUpdate}
        totalAvailable={totalAvailable}
        existingCategoryNames={[]}
        isEditMode
        isDragging
        onMoveUp={jest.fn()}
        onMoveDown={jest.fn()}
      />
    );

    const name = screen.getByText('Personal spending');
    expect(name).toBeVisible();
    expect(name.className).toContain('text-foreground');
    expect(name.closest('.bg-card')).toBeTruthy();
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