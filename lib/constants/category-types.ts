export const CATEGORY_TYPE_STANDARD = "standard" as const;
export const CATEGORY_TYPE_SAVINGS = "savings" as const;

export const CATEGORY_TYPES = [
  CATEGORY_TYPE_STANDARD,
  CATEGORY_TYPE_SAVINGS,
] as const;

export type CategoryType = (typeof CATEGORY_TYPES)[number];

export function isCategoryType(value: unknown): value is CategoryType {
  return (
    value === CATEGORY_TYPE_STANDARD || value === CATEGORY_TYPE_SAVINGS
  );
}

export function isSavingsCategory(type: unknown): boolean {
  return type === CATEGORY_TYPE_SAVINGS;
}

/** Sort savings categories first, then by order/createdAt. */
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
    const orderDiff = (left.order ?? 0) - (right.order ?? 0);
    if (orderDiff !== 0) return orderDiff;
    const aTime = left.createdAt ? new Date(left.createdAt).getTime() : 0;
    const bTime = right.createdAt ? new Date(right.createdAt).getTime() : 0;
    return aTime - bTime;
  });
}
