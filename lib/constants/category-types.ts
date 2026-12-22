export const CATEGORY_TYPE_STANDARD = "standard" as const;
export const CATEGORY_TYPE_SAVINGS = "savings" as const;
export const CATEGORY_TYPE_DEBT = "debt" as const;
export const CATEGORY_TYPE_RECEIVABLE = "receivable" as const;

export const CATEGORY_TYPES = [
  CATEGORY_TYPE_STANDARD,
  CATEGORY_TYPE_SAVINGS,
  CATEGORY_TYPE_DEBT,
  CATEGORY_TYPE_RECEIVABLE,
] as const;

export type CategoryType = (typeof CATEGORY_TYPES)[number];

export function isCategoryType(value: unknown): value is CategoryType {
  return (
    value === CATEGORY_TYPE_STANDARD ||
    value === CATEGORY_TYPE_SAVINGS ||
    value === CATEGORY_TYPE_DEBT ||
    value === CATEGORY_TYPE_RECEIVABLE
  );
}

export function isSavingsCategory(type: unknown): boolean {
  return type === CATEGORY_TYPE_SAVINGS;
}

export function isDebtCategory(type: unknown): boolean {
  return type === CATEGORY_TYPE_DEBT;
}

export function isReceivableCategory(type: unknown): boolean {
  return type === CATEGORY_TYPE_RECEIVABLE;
}

export function isLinkedMoneyCategory(type: unknown): boolean {
  return isDebtCategory(type) || isReceivableCategory(type);
}

/** Sort savings first, then receivables, then debts, then by order/createdAt. */
export function sortCategoriesWithSavingsFirst<T>(categories: T[]): T[] {
  return [...categories].sort((a, b) => {
    const left = a as {
      type?: string;
      order?: number;
      createdAt?: string | Date;
    };
    const right = b as {
      type?: string;
      order?: number;
      createdAt?: string | Date;
    };
    const aSavings = isSavingsCategory(left.type);
    const bSavings = isSavingsCategory(right.type);
    if (aSavings && !bSavings) return -1;
    if (!aSavings && bSavings) return 1;
    const aReceivable = isReceivableCategory(left.type);
    const bReceivable = isReceivableCategory(right.type);
    if (aReceivable && !bReceivable) return -1;
    if (!aReceivable && bReceivable) return 1;
    const aDebt = isDebtCategory(left.type);
    const bDebt = isDebtCategory(right.type);
    if (aDebt && !bDebt) return -1;
    if (!aDebt && bDebt) return 1;
    const orderDiff = (left.order ?? 0) - (right.order ?? 0);
    if (orderDiff !== 0) return orderDiff;
    const aTime = left.createdAt ? new Date(left.createdAt).getTime() : 0;
    const bTime = right.createdAt ? new Date(right.createdAt).getTime() : 0;
    return aTime - bTime;
  });
}

/**
 * Reorder categories from `sourceIndex` to `destinationIndex` while keeping
 * pinned groups (savings when enabled, then receivables, then debts) ahead of
 * standard categories and reassigning sequential `order` values so subsequent
 * `sortCategoriesWithSavingsFirst` calls preserve the new order.
 */
export function reorderCategories<
  T extends { type?: string; order?: number }
>(
  categories: T[],
  sourceIndex: number,
  destinationIndex: number,
  options: { pinSavingsFirst?: boolean } = {}
): T[] {
  if (
    sourceIndex === destinationIndex ||
    sourceIndex < 0 ||
    destinationIndex < 0 ||
    sourceIndex >= categories.length ||
    destinationIndex >= categories.length
  ) {
    return categories;
  }

  const { pinSavingsFirst = true } = options;
  const moved = categories[sourceIndex];
  if (
    (pinSavingsFirst && isSavingsCategory(moved.type)) ||
    isLinkedMoneyCategory(moved.type)
  ) {
    return categories;
  }

  const spliced = [...categories];
  const [removed] = spliced.splice(sourceIndex, 1);
  spliced.splice(destinationIndex, 0, removed);

  const savings: T[] = [];
  const receivables: T[] = [];
  const debts: T[] = [];
  const rest: T[] = [];

  for (const cat of spliced) {
    if (pinSavingsFirst && isSavingsCategory(cat.type)) {
      savings.push(cat);
    } else if (isReceivableCategory(cat.type)) {
      receivables.push(cat);
    } else if (isDebtCategory(cat.type)) {
      debts.push(cat);
    } else {
      rest.push(cat);
    }
  }

  return [...savings, ...receivables, ...debts, ...rest].map((cat, index) => ({
    ...cat,
    order: index,
  }));
}
