"use client";

import { useEffect, useMemo, useState } from "react";
import { compareDesc, format, parseISO } from "date-fns";
import { ArrowLeftRight, Pencil, Scissors, Trash2, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  AppBottomSheet,
  AppBottomSheetDescription,
  AppBottomSheetFooter,
  AppBottomSheetHeader,
  AppBottomSheetTitle,
} from "@/components/ui/app-bottom-sheet";
import { useTranslation } from "@/lib/i18n";
import { useFormatMoney } from "@/lib/hooks/useFormatMoney";
import { useCurrentCurrency, useCurrentDecimalSeparator } from "@/lib/hooks";
import { useDeleteExpense, useUpdateExpense } from "@/lib/hooks/useExpenseQueries";
import { cn } from "@/lib/utils";
import { parseDecimalInput } from "@/lib/utils/formatMoney";
import {
  buildCoverOverageTransfer,
  defaultTransferAmount,
  getCategoryRemaining,
  listOverageTransferSources,
  suggestedRaisedBudgeted,
  type CoverOverageTransferPlan,
  type TransferCategory,
} from "@/lib/budget/cover-overage-transfer";
import { getCategoryOverageAmount } from "@/lib/budget/category-progress-label";
import { triggerHaptic } from "@/lib/haptics";

export type FixSheetExpense = {
  _id: string;
  categoryId: string;
  amount: number;
  description: string;
  date: string;
  type: "expense" | "income";
};

type Step =
  | "menu"
  | "raise"
  | "raise-confirm"
  | "trim"
  | "transfer"
  | "transfer-confirm";

interface CategoryOverBudgetFixSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: TransferCategory;
  categories: TransferCategory[];
  expenses: FixSheetExpense[];
  totalAvailable: number;
  isSubmitting?: boolean;
  onRaiseBudget: (
    nextBudgeted: number,
    applyToNextBudget: boolean
  ) => Promise<void> | void;
  onConfirmTransfer: (
    plan: CoverOverageTransferPlan,
    applyToNextBudget: boolean
  ) => Promise<void> | void;
}

export function CategoryOverBudgetFixSheet({
  open,
  onOpenChange,
  target,
  categories,
  expenses,
  totalAvailable,
  isSubmitting = false,
  onRaiseBudget,
  onConfirmTransfer,
}: CategoryOverBudgetFixSheetProps) {
  const { t } = useTranslation();
  const { formatAmount, isPrivateMode } = useFormatMoney();
  const currency = useCurrentCurrency();
  const decimalSeparator = useCurrentDecimalSeparator();
  const updateExpenseMutation = useUpdateExpense();
  const deleteExpenseMutation = useDeleteExpense();

  const sources = useMemo(
    () => listOverageTransferSources({ categories, targetId: target.id }),
    [categories, target.id]
  );

  const overage = getCategoryOverageAmount({
    spent: target.spent,
    budgeted: target.budgeted,
  });

  const categoryExpenses = useMemo(() => {
    return expenses
      .filter(
        (e) =>
          e.categoryId === target.id &&
          e.type === "expense"
      )
      .sort((a, b) => compareDesc(new Date(a.date), new Date(b.date)));
  }, [expenses, target.id]);

  const [step, setStep] = useState<Step>("menu");
  const [raiseText, setRaiseText] = useState("");
  const [sourceId, setSourceId] = useState("");
  const [transferText, setTransferText] = useState("");
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [editExpenseAmount, setEditExpenseAmount] = useState("");
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [applyToNextBudget, setApplyToNextBudget] = useState<boolean | null>(
    null
  );

  const selectedSource = sources.find((s) => s.id === sourceId) ?? null;

  useEffect(() => {
    if (!open) return;
    setStep("menu");
    setErrorKey(null);
    setRaiseText(String(suggestedRaisedBudgeted(target)));
    setEditingExpenseId(null);
    setPendingDeleteId(null);
    setApplyToNextBudget(null);
    const first = listOverageTransferSources({
      categories,
      targetId: target.id,
    })[0];
    if (first) {
      setSourceId(first.id);
      setTransferText(
        String(defaultTransferAmount({ target, source: first }))
      );
    } else {
      setSourceId("");
      setTransferText("");
    }
  }, [open, categories, target]);

  useEffect(() => {
    if (!selectedSource || step !== "transfer") return;
    setTransferText(
      String(defaultTransferAmount({ target, source: selectedSource }))
    );
    setErrorKey(null);
  }, [sourceId]); // eslint-disable-line react-hooks/exhaustive-deps

  const goMenu = () => {
    setStep("menu");
    setErrorKey(null);
    setEditingExpenseId(null);
    setPendingDeleteId(null);
    setApplyToNextBudget(null);
  };

  const reviewRaise = () => {
    const next = parseDecimalInput(raiseText);
    if (!Number.isFinite(next) || next < 0) {
      setErrorKey("invalid_amount");
      triggerHaptic("error");
      return;
    }
    const increase = next - target.budgeted;
    if (increase > totalAvailable + 1e-9) {
      setErrorKey("insufficient_available");
      triggerHaptic("error");
      return;
    }
    if (next < target.spent) {
      setErrorKey("raise_below_spent");
      triggerHaptic("error");
      return;
    }
    setErrorKey(null);
    setApplyToNextBudget(null);
    setStep("raise-confirm");
    triggerHaptic("light");
  };

  const confirmRaise = async () => {
    if (applyToNextBudget === null) {
      setErrorKey("scope_required");
      triggerHaptic("error");
      return;
    }
    const next = parseDecimalInput(raiseText);
    await onRaiseBudget(next, applyToNextBudget);
    triggerHaptic("success");
    onOpenChange(false);
  };

  const reviewTransfer = () => {
    const result = buildCoverOverageTransfer({
      categories,
      targetId: target.id,
      sourceId,
      amount: parseDecimalInput(transferText),
    });
    if (!result.ok) {
      setErrorKey(result.error);
      triggerHaptic("error");
      return;
    }
    setErrorKey(null);
    setApplyToNextBudget(null);
    setStep("transfer-confirm");
    triggerHaptic("light");
  };

  const confirmTransfer = async () => {
    const result = buildCoverOverageTransfer({
      categories,
      targetId: target.id,
      sourceId,
      amount: parseDecimalInput(transferText),
    });
    if (!result.ok) {
      setErrorKey(result.error);
      setStep("transfer");
      return;
    }
    if (applyToNextBudget === null) {
      setErrorKey("scope_required");
      triggerHaptic("error");
      return;
    }
    await onConfirmTransfer(result.plan, applyToNextBudget);
    triggerHaptic("success");
    onOpenChange(false);
  };

  const confirmExpenseEdit = async () => {
    if (!editingExpenseId) return;
    const amount = parseDecimalInput(editExpenseAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      setErrorKey("invalid_amount");
      return;
    }
    await updateExpenseMutation.mutateAsync({
      id: editingExpenseId,
      updates: { amount },
    });
    setEditingExpenseId(null);
    triggerHaptic("success");
  };

  const confirmExpenseDelete = async () => {
    if (!pendingDeleteId) return;
    await deleteExpenseMutation.mutateAsync(pendingDeleteId);
    setPendingDeleteId(null);
    triggerHaptic("success");
  };

  const errorMessage =
    errorKey === "insufficient_remaining"
      ? t("coverOverageInsufficient")
      : errorKey === "insufficient_available"
        ? t("cannotIncreaseBudgetByMore")
        : errorKey === "invalid_amount"
          ? t("enterValidAmount")
          : errorKey === "raise_below_spent"
            ? t("coverOverageRaiseDesc")
            : errorKey === "not_over_budget"
              ? t("coverOverageNotNeeded")
            : errorKey === "scope_required"
              ? t("coverOverageScopeRequired")
              : errorKey
                ? t("coverOverageFailed")
                : null;

  const title =
    step === "raise" || step === "raise-confirm"
      ? t("coverOverageRaiseTitle")
      : step === "trim"
        ? t("coverOverageTrimTitle")
        : step === "transfer" || step === "transfer-confirm"
          ? t("coverOverageTransferTitle")
          : t("coverOverageTitle");

  return (
    <AppBottomSheet
      open={open}
      onOpenChange={onOpenChange}
      contentClassName="sm:max-w-md"
    >
      <AppBottomSheetHeader className="shrink-0 space-y-1.5 border-b border-border/60 pb-3 text-left">
        <AppBottomSheetTitle>{title}</AppBottomSheetTitle>
        <AppBottomSheetDescription>
          {t("coverOverageDesc")}{" "}
          <span
            className={cn(
              "font-medium tabular-nums",
              isPrivateMode && "sensitive-amount"
            )}
          >
            {formatAmount(-overage, currency, decimalSeparator)}
          </span>
          {" · "}
          {target.name}
        </AppBottomSheetDescription>
      </AppBottomSheetHeader>

      <div className="max-h-[65dvh] space-y-4 overflow-y-auto px-1 py-4">
        {step === "menu" && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setStep("raise")}
              className="flex w-full items-start gap-3 rounded-xl border border-border bg-card px-3 py-3 text-left transition-colors hover:bg-muted/40"
            >
              <TrendingUp className="mt-0.5 h-5 w-5 shrink-0 text-foreground" />
              <span>
                <span className="block font-medium">
                  {t("coverOverageRaiseTitle")}
                </span>
                <span className="mt-0.5 block text-sm text-muted-foreground">
                  {t("coverOverageRaiseDesc")}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStep("trim")}
              className="flex w-full items-start gap-3 rounded-xl border border-border bg-card px-3 py-3 text-left transition-colors hover:bg-muted/40"
            >
              <Scissors className="mt-0.5 h-5 w-5 shrink-0 text-foreground" />
              <span>
                <span className="block font-medium">
                  {t("coverOverageTrimTitle")}
                </span>
                <span className="mt-0.5 block text-sm text-muted-foreground">
                  {t("coverOverageTrimDesc")}
                </span>
              </span>
            </button>

            <div className="relative py-1">
              <div className="absolute inset-x-0 top-1/2 border-t border-border/70" />
              <p className="relative mx-auto w-fit bg-background px-2 text-xs text-muted-foreground">
                {t("coverOverageTransferSecondary")}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setStep("transfer")}
              className="flex w-full items-start gap-3 rounded-xl border border-dashed border-border bg-transparent px-3 py-3 text-left transition-colors hover:bg-muted/30"
            >
              <ArrowLeftRight className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
              <span>
                <span className="block font-medium text-muted-foreground">
                  {t("coverOverageTransferTitle")}
                </span>
                <span className="mt-0.5 block text-sm text-muted-foreground">
                  {t("coverOverageTransferDesc")}
                </span>
              </span>
            </button>
          </div>
        )}

        {(step === "raise" || step === "raise-confirm") && (
          <div className="space-y-3">
            {step === "raise" ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="raise-budget-amount">
                    {t("coverOverageRaiseAmount")}
                  </Label>
                  <Input
                    id="raise-budget-amount"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={raiseText}
                    onChange={(e) => setRaiseText(e.target.value)}
                    className="h-10"
                  />
                </div>
                {errorMessage && (
                  <p className="text-sm text-destructive">{errorMessage}</p>
                )}
              </>
            ) : (
              <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-3 text-sm">
                <p className="font-medium">{t("coverOverageRaiseConfirmTitle")}</p>
                <p className={cn("tabular-nums", isPrivateMode && "sensitive-amount")}>
                  {formatAmount(target.budgeted, currency, decimalSeparator)}
                  {" → "}
                  {formatAmount(
                    parseDecimalInput(raiseText),
                    currency,
                    decimalSeparator
                  )}
                </p>
              </div>
            )}
            {step === "raise-confirm" && (
              <FixScopeChoice
                value={applyToNextBudget}
                onChange={setApplyToNextBudget}
              />
            )}
            {step === "raise-confirm" && errorMessage && (
              <p className="text-sm text-destructive">{errorMessage}</p>
            )}
          </div>
        )}

        {step === "trim" && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {t("coverOverageTrimDesc")}
            </p>
            {categoryExpenses.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("coverOverageTrimEmpty")}
              </p>
            ) : (
              <ul className="space-y-2">
                {categoryExpenses.map((expense) => {
                  const isEditing = editingExpenseId === expense._id;
                  const isDeleting = pendingDeleteId === expense._id;
                  return (
                    <li
                      key={expense._id}
                      className="rounded-xl border border-border bg-card px-3 py-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-medium">
                            {expense.description || t("amount")}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {format(
                              parseISO(expense.date),
                              "MMM d, yyyy"
                            )}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 text-sm tabular-nums",
                            isPrivateMode && "sensitive-amount"
                          )}
                        >
                          {formatAmount(
                            expense.amount,
                            currency,
                            decimalSeparator
                          )}
                        </span>
                      </div>

                      {isEditing ? (
                        <div className="mt-3 space-y-2">
                          <Label>{t("amount")}</Label>
                          <Input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="0.01"
                            value={editExpenseAmount}
                            onChange={(e) =>
                              setEditExpenseAmount(e.target.value)
                            }
                            className="h-9"
                          />
                          <p className="text-xs text-muted-foreground">
                            {t("coverOverageTrimEditConfirm")}
                          </p>
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              size="sm"
                              onClick={confirmExpenseEdit}
                              disabled={updateExpenseMutation.isPending}
                            >
                              {t("coverOverageConfirm")}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setEditingExpenseId(null)}
                            >
                              {t("cancel")}
                            </Button>
                          </div>
                        </div>
                      ) : isDeleting ? (
                        <div className="mt-3 space-y-2">
                          <p className="text-sm">
                            {t("coverOverageTrimDeleteConfirm")}
                          </p>
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              onClick={confirmExpenseDelete}
                              disabled={deleteExpenseMutation.isPending}
                            >
                              {t("delete")}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setPendingDeleteId(null)}
                            >
                              {t("cancel")}
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-2 flex gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8"
                            onClick={() => {
                              setPendingDeleteId(null);
                              setEditingExpenseId(expense._id);
                              setEditExpenseAmount(String(expense.amount));
                            }}
                          >
                            <Pencil className="mr-1 h-3.5 w-3.5" />
                            {t("edit")}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8"
                            onClick={() => {
                              setEditingExpenseId(null);
                              setPendingDeleteId(expense._id);
                            }}
                          >
                            <Trash2 className="mr-1 h-3.5 w-3.5" />
                            {t("delete")}
                          </Button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {errorMessage && (
              <p className="text-sm text-destructive">{errorMessage}</p>
            )}
          </div>
        )}

        {(step === "transfer" || step === "transfer-confirm") && (
          <div className="space-y-3">
            {step === "transfer" ? (
              <>
                {sources.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t("coverOverageNoSources")}
                  </p>
                ) : (
                  <div className="space-y-2">
                    <Label>{t("coverOveragePickSource")}</Label>
                    <ul className="space-y-2">
                      {sources.map((source) => {
                        const remaining = getCategoryRemaining(source);
                        const selected = source.id === sourceId;
                        return (
                          <li key={source.id}>
                            <button
                              type="button"
                              onClick={() => setSourceId(source.id)}
                              className={cn(
                                "flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors",
                                selected
                                  ? "border-accent bg-accent/15"
                                  : "border-border bg-card hover:bg-muted/40"
                              )}
                            >
                              <span className="min-w-0 truncate font-medium">
                                {source.name}
                              </span>
                              <span
                                className={cn(
                                  "shrink-0 text-sm tabular-nums text-muted-foreground",
                                  isPrivateMode && "sensitive-amount"
                                )}
                              >
                                {t("remaining")}:{" "}
                                {formatAmount(
                                  remaining,
                                  currency,
                                  decimalSeparator
                                )}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                {selectedSource && (
                  <div className="space-y-2">
                    <Label htmlFor="transfer-amount">
                      {t("coverOverageAmount")}
                    </Label>
                    <Input
                      id="transfer-amount"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={transferText}
                      onChange={(e) => setTransferText(e.target.value)}
                      className="h-10"
                    />
                    <p className="text-xs text-muted-foreground">
                      {t("coverOverageAmountHint")}
                    </p>
                  </div>
                )}
                {errorMessage && (
                  <p className="text-sm text-destructive">{errorMessage}</p>
                )}
              </>
            ) : (
              <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-3 text-sm">
                <p className="font-medium">{t("coverOverageConfirmTitle")}</p>
                <p>
                  <span className="text-muted-foreground">
                    {t("coverOverageFrom")}:{" "}
                  </span>
                  {selectedSource?.name}
                </p>
                <p>
                  <span className="text-muted-foreground">
                    {t("coverOverageTo")}:{" "}
                  </span>
                  {target.name}
                </p>
                <p
                  className={cn(
                    "tabular-nums",
                    isPrivateMode && "sensitive-amount"
                  )}
                >
                  <span className="text-muted-foreground">
                    {t("coverOverageAmount")}:{" "}
                  </span>
                  {formatAmount(
                    parseDecimalInput(transferText),
                    currency,
                    decimalSeparator
                  )}
                </p>
              </div>
            )}
            {step === "transfer-confirm" && (
              <FixScopeChoice
                value={applyToNextBudget}
                onChange={setApplyToNextBudget}
              />
            )}
            {step === "transfer-confirm" && errorMessage && (
              <p className="text-sm text-destructive">{errorMessage}</p>
            )}
          </div>
        )}
      </div>

      <AppBottomSheetFooter className="gap-2 border-t border-border/60 pt-3 sm:flex-row">
        {step === "menu" && (
          <Button
            type="button"
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => onOpenChange(false)}
          >
            {t("cancel")}
          </Button>
        )}

        {step === "raise" && (
          <>
            <Button
              type="button"
              className="w-full sm:w-auto"
              onClick={reviewRaise}
              disabled={isSubmitting}
            >
              {t("coverOverageReview")}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              onClick={goMenu}
            >
              {t("back")}
            </Button>
          </>
        )}

        {step === "raise-confirm" && (
          <>
            <Button
              type="button"
              className="w-full sm:w-auto"
              onClick={confirmRaise}
              disabled={isSubmitting || applyToNextBudget === null}
            >
              {t("coverOverageConfirm")}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              disabled={isSubmitting}
              onClick={() => setStep("raise")}
            >
              {t("back")}
            </Button>
          </>
        )}

        {step === "trim" && (
          <Button
            type="button"
            variant="outline"
            className="w-full sm:w-auto"
            onClick={goMenu}
          >
            {t("back")}
          </Button>
        )}

        {step === "transfer" && (
          <>
            <Button
              type="button"
              className="w-full sm:w-auto"
              disabled={!selectedSource || sources.length === 0 || isSubmitting}
              onClick={reviewTransfer}
            >
              {t("coverOverageReview")}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              onClick={goMenu}
            >
              {t("back")}
            </Button>
          </>
        )}

        {step === "transfer-confirm" && (
          <>
            <Button
              type="button"
              className="w-full sm:w-auto"
              disabled={isSubmitting || applyToNextBudget === null}
              onClick={confirmTransfer}
            >
              {t("coverOverageConfirm")}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              disabled={isSubmitting}
              onClick={() => setStep("transfer")}
            >
              {t("back")}
            </Button>
          </>
        )}
      </AppBottomSheetFooter>
    </AppBottomSheet>
  );
}

function FixScopeChoice({
  value,
  onChange,
}: {
  value: boolean | null;
  onChange: (next: boolean) => void;
}) {
  const { t } = useTranslation();
  const selected = value === null ? undefined : value ? "next" : "period";

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{t("coverOverageScopeQuestion")}</p>
      <RadioGroup
        value={selected}
        onValueChange={(next) => onChange(next === "next")}
        className="gap-2"
      >
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card px-3 py-2.5">
          <RadioGroupItem value="period" id="fix-scope-period" className="mt-0.5" />
          <span>
            <span className="block text-sm font-medium">
              {t("coverOverageScopePeriodOnly")}
            </span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {t("coverOverageScopePeriodOnlyDesc")}
            </span>
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card px-3 py-2.5">
          <RadioGroupItem value="next" id="fix-scope-next" className="mt-0.5" />
          <span>
            <span className="block text-sm font-medium">
              {t("coverOverageScopeNextBudget")}
            </span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {t("coverOverageScopeNextBudgetDesc")}
            </span>
          </span>
        </label>
      </RadioGroup>
    </div>
  );
}
