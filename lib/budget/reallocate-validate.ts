export type ReallocationInput = {
  categoryId: string;
  newBudgeted: number;
};

export type CategoryState = {
  id: string;
  name: string;
  budgeted: number;
  spent: number;
};

export type ReallocationValidationSuccess = {
  ok: true;
  envelopeTotal: number;
  nextTotalBudgeted: number;
  nextTotalAvailable: number;
  updates: Array<{
    categoryId: string;
    name: string;
    previousBudgeted: number;
    newBudgeted: number;
    spent: number;
  }>;
};

export type ReallocationValidationFailure = {
  ok: false;
  error: string;
};

export type ReallocationValidationResult =
  | ReallocationValidationSuccess
  | ReallocationValidationFailure;

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Validates a redistribute-only plan across existing categories.
 * Envelope (totalBudgeted + totalAvailable) is conserved.
 * Each newBudgeted must be >= spent for that category.
 */
export function validateReallocations(params: {
  categories: CategoryState[];
  totalBudgeted: number;
  totalAvailable: number;
  reallocations: ReallocationInput[];
}): ReallocationValidationResult {
  const { categories, reallocations } = params;
  const envelopeTotal = roundMoney(params.totalBudgeted + params.totalAvailable);

  if (!Array.isArray(reallocations) || reallocations.length === 0) {
    return { ok: false, error: "No reallocations provided" };
  }

  if (categories.length === 0) {
    return { ok: false, error: "Budget has no categories to reallocate" };
  }

  const byId = new Map(categories.map((c) => [c.id, c]));
  const proposed = new Map<string, number>();

  for (const item of reallocations) {
    if (!item || typeof item.categoryId !== "string") {
      return { ok: false, error: "Invalid reallocation categoryId" };
    }
    if (typeof item.newBudgeted !== "number" || Number.isNaN(item.newBudgeted)) {
      return { ok: false, error: "Invalid newBudgeted amount" };
    }
    if (!byId.has(item.categoryId)) {
      return {
        ok: false,
        error: `Unknown categoryId: ${item.categoryId}`,
      };
    }
    if (proposed.has(item.categoryId)) {
      return {
        ok: false,
        error: `Duplicate reallocation for categoryId: ${item.categoryId}`,
      };
    }
    const rounded = roundMoney(item.newBudgeted);
    if (rounded < 0) {
      return { ok: false, error: "newBudgeted cannot be negative" };
    }
    proposed.set(item.categoryId, rounded);
  }

  for (const cat of categories) {
    if (!proposed.has(cat.id)) {
      proposed.set(cat.id, roundMoney(cat.budgeted));
    }
  }

  const updates: ReallocationValidationSuccess["updates"] = [];

  for (const cat of categories) {
    const newBudgeted = proposed.get(cat.id)!;
    if (newBudgeted < roundMoney(cat.spent)) {
      return {
        ok: false,
        error: `Cannot set "${cat.name}" below already spent (${cat.spent})`,
      };
    }
    updates.push({
      categoryId: cat.id,
      name: cat.name,
      previousBudgeted: roundMoney(cat.budgeted),
      newBudgeted,
      spent: roundMoney(cat.spent),
    });
  }

  const nextTotalBudgeted = roundMoney(
    updates.reduce((sum, u) => sum + u.newBudgeted, 0)
  );
  const nextTotalAvailable = roundMoney(envelopeTotal - nextTotalBudgeted);

  if (nextTotalAvailable < 0) {
    return {
      ok: false,
      error: "Reallocations exceed the monthly envelope",
    };
  }

  return {
    ok: true,
    envelopeTotal,
    nextTotalBudgeted,
    nextTotalAvailable,
    updates,
  };
}
