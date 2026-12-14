import { createHash } from "crypto";
import {
  getDaysLeftInMonth,
  getIsoWeekKey,
} from "@/lib/budget/week-key";

export { getDaysLeftInMonth, getIsoWeekKey };

export type AdviceSnapshotCategory = {
  id: string;
  name: string;
  budgeted: number;
  spent: number;
  remaining: number;
};

export type AdviceSnapshot = {
  budgetId: string;
  month: number;
  year: number;
  daysLeftInMonth: number;
  envelopeTotal: number;
  totalBudgeted: number;
  totalAvailable: number;
  totalSpent: number;
  categories: AdviceSnapshotCategory[];
  overspentCategories: Array<{
    name: string;
    budgeted: number;
    spent: number;
    overBy: number;
  }>;
  expenseCount: number;
};

export type ExpenseLike = {
  categoryId: string;
  amount: number;
  type: "expense" | "income";
};

export type CategoryLike = {
  _id: { toString(): string } | string;
  name: string;
  budgeted: number;
};

export type BudgetLike = {
  _id: { toString(): string } | string;
  month: number;
  year: number;
  totalBudgeted: number;
  totalAvailable: number;
};

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeCategorySpent(
  expenses: ExpenseLike[],
  categoryId: string
): number {
  return roundMoney(
    expenses
      .filter((e) => e.categoryId === categoryId && e.type === "expense")
      .reduce((sum, e) => sum + e.amount, 0)
  );
}

export function buildAdviceSnapshot(
  budget: BudgetLike,
  categories: CategoryLike[],
  expenses: ExpenseLike[],
  now: Date = new Date()
): AdviceSnapshot {
  const budgetId = budget._id.toString();
  const envelopeTotal = roundMoney(budget.totalBudgeted + budget.totalAvailable);

  const snapshotCategories: AdviceSnapshotCategory[] = categories.map((cat) => {
    const id = cat._id.toString();
    const spent = computeCategorySpent(expenses, id);
    const budgeted = roundMoney(cat.budgeted);
    return {
      id,
      name: cat.name,
      budgeted,
      spent,
      remaining: roundMoney(budgeted - spent),
    };
  });

  const totalSpent = roundMoney(
    snapshotCategories.reduce((sum, c) => sum + c.spent, 0)
  );

  const overspentCategories = snapshotCategories
    .filter((c) => c.spent > c.budgeted)
    .map((c) => ({
      name: c.name,
      budgeted: c.budgeted,
      spent: c.spent,
      overBy: roundMoney(c.spent - c.budgeted),
    }));

  return {
    budgetId,
    month: budget.month,
    year: budget.year,
    daysLeftInMonth: getDaysLeftInMonth(now),
    envelopeTotal,
    totalBudgeted: roundMoney(budget.totalBudgeted),
    totalAvailable: roundMoney(budget.totalAvailable),
    totalSpent,
    categories: snapshotCategories,
    overspentCategories,
    expenseCount: expenses.length,
  };
}

export function hashAdviceSnapshot(snapshot: AdviceSnapshot): string {
  const payload = JSON.stringify({
    budgetId: snapshot.budgetId,
    envelopeTotal: snapshot.envelopeTotal,
    totalAvailable: snapshot.totalAvailable,
    expenseCount: snapshot.expenseCount,
    categories: snapshot.categories.map((c) => ({
      id: c.id,
      budgeted: c.budgeted,
      spent: c.spent,
    })),
  });
  return createHash("sha256").update(payload).digest("hex");
}

export function snapshotToPromptJson(snapshot: AdviceSnapshot): string {
  return JSON.stringify(snapshot, null, 2);
}
