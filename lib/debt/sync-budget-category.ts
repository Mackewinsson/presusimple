import Budget from "@/models/Budget";
import Category from "@/models/Category";
import Debt from "@/models/Debt";
import {
  CATEGORY_TYPE_DEBT,
  CATEGORY_TYPE_RECEIVABLE,
} from "@/lib/constants/category-types";
import { recalculateBudgetTotals } from "@/lib/budget/recalculate-budget-totals";
import { buildExactNameRegex } from "@/lib/utils/normalizeName";
import { getDebtPaidAmount, toMoneyAmount } from "@/lib/debt/progress";
import { getDebtPartyIds } from "@/lib/debt/parties";

type SyncableDebt = {
  _id: { toString(): string };
  ownerId: { toString(): string };
  name: string;
  kind?: string;
  direction?: string;
  originalAmount: number;
  remainingAmount: number;
  cyclePayment?: number;
  linkedCategoryId?: string | null;
  creditorLinkedCategoryId?: string | null;
  collaborator?: {
    user?: { toString(): string } | null;
    status?: string | null;
  } | null;
  save: () => Promise<unknown>;
};

export async function findUserActiveBudget(userId: string) {
  return Budget.findOne({ user: userId }).sort({ createdAt: -1 });
}

async function upsertLinkedCategory(params: {
  userId: string;
  debt: SyncableDebt;
  existingCategoryId?: string | null;
  type: typeof CATEGORY_TYPE_DEBT | typeof CATEGORY_TYPE_RECEIVABLE;
  budgeted: number;
}) {
  const budget = await findUserActiveBudget(params.userId);
  if (!budget) return null;

  const paidAmount = getDebtPaidAmount({
    originalAmount: params.debt.originalAmount,
    remainingAmount: params.debt.remainingAmount,
  });

  const duplicate = await Category.findOne({
    budgetId: budget._id,
    name: buildExactNameRegex(params.debt.name.trim()),
    ...(params.existingCategoryId
      ? { _id: { $ne: params.existingCategoryId } }
      : {}),
  });
  if (duplicate) {
    throw new Error("A category with this name already exists");
  }

  if (params.budgeted > 0) {
    const categories = await Category.find({ budgetId: budget._id });
    const othersBudgeted = categories
      .filter(
        (cat) => String(cat._id) !== String(params.existingCategoryId || "")
      )
      .reduce((sum, cat) => sum + (Number(cat.budgeted) || 0), 0);
    const envelope = budget.totalBudgeted + budget.totalAvailable;
    if (othersBudgeted + params.budgeted > envelope) {
      throw new Error("Budgeted amount exceeds available envelope");
    }
  }

  if (params.existingCategoryId) {
    const existing = await Category.findById(params.existingCategoryId);
    if (existing && String(existing.budgetId) === String(budget._id)) {
      existing.name = params.debt.name.trim();
      existing.budgeted = params.budgeted;
      existing.plannedBudgeted = params.budgeted;
      existing.spent = paidAmount;
      existing.type = params.type;
      existing.debtId = String(params.debt._id);
      await existing.save();
      await recalculateBudgetTotals(String(budget._id));
      return existing;
    }
    if (existing) {
      await Category.findByIdAndDelete(existing._id);
      await recalculateBudgetTotals(String(existing.budgetId));
    }
  }

  const maxOrderCategory = (await Category.findOne({ budgetId: budget._id })
    .sort({ order: -1 })
    .select("order")
    .lean()) as { order?: number } | null;

  const category = await Category.create({
    name: params.debt.name.trim(),
    budgeted: params.budgeted,
    plannedBudgeted: params.budgeted,
    spent: paidAmount,
    budgetId: String(budget._id),
    order: (maxOrderCategory?.order ?? -1) + 1,
    type: params.type,
    debtId: String(params.debt._id),
  });

  await recalculateBudgetTotals(String(budget._id));
  return category;
}

async function deleteLinkedCategory(categoryId?: string | null) {
  if (!categoryId) return;
  const category = await Category.findByIdAndDelete(categoryId);
  if (category?.budgetId) {
    await recalculateBudgetTotals(String(category.budgetId));
  }
}

export async function syncDebtBudgetCategory(debt: SyncableDebt) {
  const parties = getDebtPartyIds(debt);
  const cyclePayment = Math.max(0, toMoneyAmount(debt.cyclePayment));

  const debtorCategory = await upsertLinkedCategory({
    userId: parties.debtorId,
    debt,
    existingCategoryId: debt.linkedCategoryId,
    type: CATEGORY_TYPE_DEBT,
    budgeted: cyclePayment,
  });
  debt.linkedCategoryId = debtorCategory ? String(debtorCategory._id) : null;

  if (parties.creditorId) {
    const creditorCategory = await upsertLinkedCategory({
      userId: parties.creditorId,
      debt,
      existingCategoryId: debt.creditorLinkedCategoryId,
      type: CATEGORY_TYPE_RECEIVABLE,
      budgeted: 0,
    });
    debt.creditorLinkedCategoryId = creditorCategory
      ? String(creditorCategory._id)
      : null;
  } else if (debt.creditorLinkedCategoryId) {
    await deleteLinkedCategory(debt.creditorLinkedCategoryId);
    debt.creditorLinkedCategoryId = null;
  }

  await debt.save();
  return debtorCategory;
}

export async function removeDebtBudgetCategory(debt: {
  linkedCategoryId?: string | null;
  creditorLinkedCategoryId?: string | null;
}) {
  await deleteLinkedCategory(debt.linkedCategoryId);
  await deleteLinkedCategory(debt.creditorLinkedCategoryId);
}

export async function linkUserDebtsToBudget(userId: string) {
  const debts = await Debt.find({
    $or: [{ ownerId: userId }, { "collaborator.user": userId }],
  });
  for (const debt of debts) {
    await syncDebtBudgetCategory(debt);
  }
}
