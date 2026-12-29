"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseDecimalInput } from "@/lib/utils/formatMoney";
import { useFormatMoney } from "@/lib/hooks/useFormatMoney";
import { useCurrentCurrency, useCurrentDecimalSeparator } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import {
  Edit2,
  Trash2,
  Check,
  X,
  GripVertical,
  Lock,
  Save,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { toast } from "sonner";
import { useTranslation } from "@/lib/i18n";
import { hasDuplicateName } from "@/lib/utils/normalizeName";
import { triggerHaptic } from "@/lib/haptics";
import { useIsMobileChrome } from "@/hooks/useMediaQuery";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  AppBottomSheet,
  AppBottomSheetDescription,
  AppBottomSheetFooter,
  AppBottomSheetHeader,
  AppBottomSheetTitle,
} from "@/components/ui/app-bottom-sheet";
import { CategoryCollaboratorsModal } from "./CategoryCollaboratorsModal";
import {
  getCategoryConsumptionPercent,
  getCategoryOverageAmount,
  isCategoryCredit,
  isCategoryFullySpent,
  isCategoryOverBudget,
  isSavingsGoalAchieved,
} from "@/lib/budget/category-progress-label";
import {
  getCategoryProgressBarClass,
  getCategoryProgressLabelTone,
} from "@/lib/budget/category-progress-color";
import {
  CategoryOverBudgetFixSheet,
  type FixSheetExpense,
} from "@/components/budget/CategoryOverBudgetFixSheet";
import {
  isDebtCategory,
  isLinkedMoneyCategory,
  isReceivableCategory,
} from "@/lib/constants/category-types";
import type {
  CoverOverageTransferPlan,
  TransferCategory,
} from "@/lib/budget/cover-overage-transfer";

interface BudgetCategoryItemProps {
  category: any;
  onRemove: (categoryId: string) => void;
  onUpdate: (categoryId: string, name: string, budgeted: number) => void;
  totalAvailable: number;
  existingCategoryNames: string[];
  isEditMode?: boolean;
  /** When false, treat savings like a normal category (no lock/rainbow/badge). */
  savingsFeatureEnabled?: boolean;
  /** Sibling categories for over-budget transfer sources. */
  siblingCategories?: TransferCategory[];
  /** Expenses used by the over-budget trim nudge. */
  categoryExpenses?: FixSheetExpense[];
  onTransferBudget?: (
    plan: CoverOverageTransferPlan,
    applyToNextBudget: boolean
  ) => Promise<void> | void;
  onRaiseBudgetFix?: (
    categoryId: string,
    nextBudgeted: number,
    applyToNextBudget: boolean
  ) => Promise<void> | void;
  dragHandleProps?: any;
  draggableProps?: any;
  innerRef?: (element: HTMLElement | null) => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  /** True while this row is being dragged to a new position. */
  isDragging?: boolean;
}

const BudgetCategoryItem: React.FC<BudgetCategoryItemProps> = ({
  category,
  onRemove,
  onUpdate,
  totalAvailable,
  existingCategoryNames,
  isEditMode = true,
  savingsFeatureEnabled = true,
  siblingCategories = [],
  categoryExpenses = [],
  onTransferBudget,
  onRaiseBudgetFix,
  dragHandleProps,
  draggableProps,
  innerRef,
  canMoveUp = false,
  canMoveDown = false,
  onMoveUp,
  onMoveDown,
  isDragging = false,
}) => {
  const { t } = useTranslation();
  const currentCurrency = useCurrentCurrency();
  const decimalSeparator = useCurrentDecimalSeparator();
  const { formatAmount, formatPercent, isPrivateMode } = useFormatMoney();
  const isMobileChrome = useIsMobileChrome();
  const useNativeEditSheet = isMobileChrome === true;
  const [isEditing, setIsEditing] = useState(false);
  const [isFixOpen, setIsFixOpen] = useState(false);
  const [isFixSubmitting, setIsFixSubmitting] = useState(false);
  const [editName, setEditName] = useState(category.name);
  const [editBudgeted, setEditBudgeted] = useState(category.budgeted.toString());

  const handleRemoveCategory = () => {
    triggerHaptic("warning");
    onRemove(category._id || category.id);
    triggerHaptic("success");
    toast.success(t("categoryRemoved"));
  };

  const beginEditing = () => {
    setEditName(category.name);
    setEditBudgeted(category.budgeted.toString());
    setIsEditing(true);
  };

  const handleStartEdit = () => {
    if (savingsFeatureEnabled && category.type === "savings") return;
    if (isReceivableCategory(category.type)) return;
    beginEditing();
  };

  const handleSave = () => {
    const trimmedName = editName.trim();
    const budgetAmount = parseDecimalInput(editBudgeted);

    if (trimmedName === "") {
      toast.error(t("pleaseEnterCategoryName"));
      return;
    }

    if (hasDuplicateName(trimmedName, existingCategoryNames, category.name)) {
      toast.error(t("categoryNameAlreadyExists"));
      return;
    }

    if (isNaN(budgetAmount) || budgetAmount < 0) {
      toast.error(t("budgetedAmountCannotBeNegative"));
      return;
    }

    const budgetDiff = budgetAmount - category.budgeted;
    if (budgetDiff > totalAvailable) {
      toast.error(
        `${t("cannotIncreaseBudgetByMore")} (${formatAmount(
          totalAvailable,
          currentCurrency,
          decimalSeparator
        )})`
      );
      return;
    }

    onUpdate(category._id || category.id, trimmedName, budgetAmount);
    setIsEditing(false);
    triggerHaptic("success");
    toast.success(t("categoryUpdated"));
  };

  const handleCancel = () => {
    setEditName(category.name);
    setEditBudgeted(category.budgeted.toString());
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSave();
    } else if (e.key === "Escape") {
      handleCancel();
    }
  };

  const safePercentage = getCategoryConsumptionPercent({
    spent: category.spent,
    budgeted: category.budgeted,
  });

  const isLinkedMoney = isLinkedMoneyCategory(category.type);
  const isSavings =
    (savingsFeatureEnabled && category.type === "savings") ||
    isReceivableCategory(category.type);
  const savingsGoalDone = isSavingsGoalAchieved({
    type: category.type,
    spent: category.spent,
    budgeted: category.budgeted,
    savingsFeatureEnabled,
  });
  const categoryFullySpent = isCategoryFullySpent({
    spent: category.spent,
    budgeted: category.budgeted,
  });
  const categoryCredit = !isSavings && isCategoryCredit({ spent: category.spent });
  const categoryOverBudget =
    !isSavings &&
    isCategoryOverBudget({
      spent: category.spent,
      budgeted: category.budgeted,
    });
  const overageAmount = getCategoryOverageAmount({
    spent: category.spent,
    budgeted: category.budgeted,
  });
  /** At-budget (not over): same "done" word as savings. */
  const showDoneLabel =
    savingsGoalDone || (!isSavings && categoryFullySpent && !categoryOverBudget);

  const progressBarClass = getCategoryProgressBarClass({
    percentage: safePercentage,
    isSavings,
    isOverBudget: categoryOverBudget,
    isCredit: categoryCredit,
  });
  const progressLabelTone = getCategoryProgressLabelTone({
    percentage: safePercentage,
    isFullySpent: categoryFullySpent && !isSavings && !categoryOverBudget,
    isOverBudget: categoryOverBudget,
    isSavingsDone: savingsGoalDone,
    isCredit: categoryCredit,
  });
  const progressLabelToneClass =
    progressLabelTone === "success"
      ? "text-success"
      : progressLabelTone === "danger-over"
        ? "text-red-800 dark:text-red-500"
        : progressLabelTone === "danger"
          ? "text-destructive"
          : progressLabelTone === "warning"
            ? "text-orange-500"
            : progressLabelTone === "caution"
              ? "text-yellow-500"
              : "text-muted-foreground";
  // Always go through formatAmount so privacy mode uses maskMoney.
  const overageDisplay = formatAmount(
    -overageAmount,
    currentCurrency,
    decimalSeparator
  );

  const editFields = (
    <div className="space-y-3">
      <div className="space-y-2">
        <label className="text-sm font-medium">{t("categoryName")}</label>
        <Input
          type="text"
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          onKeyDown={handleKeyDown}
          className="h-10 text-sm"
          placeholder={t("categoryName")}
          autoFocus={!useNativeEditSheet}
        />
      </div>
      <div className="space-y-2">
        <label className="text-sm font-medium">{t("amount")}</label>
        <div className="relative">
          <Icon
            size={16}
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="number"
            inputMode="decimal"
            value={editBudgeted}
            onChange={(e) => setEditBudgeted(e.target.value)}
            onKeyDown={handleKeyDown}
            className="h-10 pl-9 text-sm"
            placeholder="0.00"
            min="0"
            step="0.01"
          />
        </div>
      </div>
    </div>
  );

  /** Desktop-only inline editor — unchanged compact row layout. */
  const desktopInlineEditor = (
    <div className="flex-1 space-y-2">
      <div className="flex items-center gap-2">
        <Input
          type="text"
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          onKeyDown={handleKeyDown}
          className="h-9 flex-1 text-sm"
          placeholder={t("categoryName")}
          autoFocus
        />
      </div>
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Icon
            size={16}
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="number"
            inputMode="decimal"
            value={editBudgeted}
            onChange={(e) => setEditBudgeted(e.target.value)}
            onKeyDown={handleKeyDown}
            className="h-9 pl-9 text-sm"
            placeholder="0.00"
            min="0"
            step="0.01"
          />
        </div>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={handleSave}
          className="btn-compact h-8 w-8 p-0 text-success hover:text-success/80"
        >
          <Check className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={handleCancel}
          className="btn-compact h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );

  return (
    <div
      ref={innerRef}
      {...(draggableProps || {})}
      className={cn(
        "px-3.5 py-2.5 text-foreground transition-colors hover:bg-muted/20 sm:rounded-xl sm:border sm:bg-card/50 sm:p-4 sm:hover-card",
        isDragging && "rounded-xl border border-border bg-card text-foreground shadow-lg"
      )}
    >
      <div className="space-y-1.5 sm:space-y-2.5">
        <div
          className={cn(
            "flex items-center justify-between gap-2",
            isEditMode && "max-md:flex-col max-md:items-stretch"
          )}
        >
          <div
            className={cn(
              "flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2",
              isEditMode && "max-md:flex-wrap"
            )}
          >
            {(dragHandleProps || onMoveUp || onMoveDown) && (
              <div
                className={cn(
                  "flex-shrink-0 items-center gap-0.5",
                  isEditMode ? "flex" : "hidden sm:flex"
                )}
              >
                {dragHandleProps && (
                  <div
                    {...dragHandleProps}
                    className="cursor-grab touch-none rounded p-1 -m-1 text-muted-foreground hover:text-foreground active:cursor-grabbing"
                    aria-label="Drag to reorder"
                  >
                    <GripVertical className="h-4 w-4" />
                  </div>
                )}
                {(onMoveUp || onMoveDown) && (
                  <div className="flex items-center sm:flex-col sm:gap-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={!canMoveUp}
                      onClick={() => {
                        triggerHaptic("light");
                        onMoveUp?.();
                      }}
                      title={t("moveCategoryUp")}
                      aria-label={t("moveCategoryUp")}
                      className="btn-compact h-7 w-7 p-0 text-muted-foreground hover:text-foreground disabled:opacity-30 sm:h-6 sm:w-6"
                    >
                      <ChevronUp className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={!canMoveDown}
                      onClick={() => {
                        triggerHaptic("light");
                        onMoveDown?.();
                      }}
                      title={t("moveCategoryDown")}
                      aria-label={t("moveCategoryDown")}
                      className="btn-compact h-7 w-7 p-0 text-muted-foreground hover:text-foreground disabled:opacity-30 sm:h-6 sm:w-6"
                    >
                      <ChevronDown className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                    </Button>
                  </div>
                )}
              </div>
            )}
            {isEditing && !useNativeEditSheet ? (
              desktopInlineEditor
            ) : (
              <>
                <div
                  className={cn(
                    "flex min-w-0 items-center gap-1.5",
                    isEditMode && "max-md:order-last max-md:w-full max-md:basis-full"
                  )}
                >
                  <span
                    className={cn(
                      "truncate text-sm font-medium text-foreground sm:text-base",
                      isEditMode &&
                        "max-md:overflow-visible max-md:whitespace-normal max-md:break-words max-md:text-foreground"
                    )}
                  >
                    {category.name}
                  </span>
                  {savingsFeatureEnabled && category.type === "savings" && (
                    <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent-foreground">
                      {t("categoryTypeSavingsBilingual")}
                    </span>
                  )}
                  {isDebtCategory(category.type) && (
                    <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent-foreground">
                      {t("debtBadge")}
                    </span>
                  )}
                  {isReceivableCategory(category.type) && (
                    <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent-foreground">
                      {t("receivableBadge")}
                    </span>
                  )}
                </div>
                <div
                  className={cn(
                    "items-center gap-0.5 shrink-0",
                    isEditMode ? "flex" : "hidden sm:flex"
                  )}
                >
                  <CategoryCollaboratorsModal
                    categoryId={category._id || category.id}
                    categoryName={category.name}
                    collaboratorsCount={category.collaborators?.length || 0}
                  />
                  {isLinkedMoney ? null : savingsFeatureEnabled && category.type === "savings" ? (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          title={t("savingsUnlockEdit")}
                          aria-label={t("savingsUnlockEdit")}
                          className="btn-compact h-7 w-7 p-0 text-muted-foreground hover:text-foreground sm:h-8 sm:w-8"
                        >
                          <Lock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent className="sm:max-w-md">
                        <AlertDialogHeader>
                          <AlertDialogTitle>
                            {t("savingsModifyConfirmTitle")}
                          </AlertDialogTitle>
                          <AlertDialogDescription>
                            {t("savingsModifyConfirmDesc")}
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                          <AlertDialogAction onClick={beginEditing}>
                            {t("savingsModifyConfirmYes")}
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleStartEdit}
                      title="Edit category"
                      aria-label="Edit category"
                      className="btn-compact h-7 w-7 p-0 text-muted-foreground hover:text-foreground sm:h-8 sm:w-8"
                    >
                      <Edit2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </Button>
                  )}
                  {!isLinkedMoney && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="btn-compact h-7 w-7 p-0 text-destructive/80 hover:text-destructive sm:h-8 sm:w-8"
                      >
                        <Trash2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="sm:max-w-md">
                      <AlertDialogHeader>
                        <AlertDialogTitle className="text-lg sm:text-xl">
                          {t("deleteCategory")}
                        </AlertDialogTitle>
                        <AlertDialogDescription className="text-sm sm:text-base">
                          {t("areYouSureDeleteCategory")}
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel className="text-sm sm:text-base">
                          {t("cancel")}
                        </AlertDialogCancel>
                        <AlertDialogAction
                          onClick={handleRemoveCategory}
                          className="text-sm sm:text-base"
                        >
                          {t("delete")}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                  )}
                </div>
              </>
            )}
          </div>

          {!(isEditing && !useNativeEditSheet) && (
            <span
              className={cn(
                "shrink-0 text-xs font-medium tabular-nums text-muted-foreground sm:text-sm",
                isPrivateMode && "sensitive-amount"
              )}
            >
              {categoryCredit ? (
                <>
                  <span className="text-success">
                    +{formatAmount(Math.abs(category.spent), currentCurrency, decimalSeparator)}
                  </span>{" "}
                  of {formatAmount(category.budgeted, currentCurrency, decimalSeparator)}
                </>
              ) : (
                <>
                  {formatAmount(category.spent, currentCurrency, decimalSeparator)} of{" "}
                  {formatAmount(category.budgeted, currentCurrency, decimalSeparator)}
                </>
              )}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="budget-progress flex-1">
            <div
              className={`budget-progress-bar ${progressBarClass}`}
              style={{
                width: categoryCredit
                  ? "100%"
                  : `${Math.min(100, Math.max(0, safePercentage))}%`,
              }}
            />
          </div>
          {categoryOverBudget ? (
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setIsFixOpen(true);
              }}
              className={cn(
                "shrink-0 rounded-md px-1.5 py-0.5 text-left text-[11px] font-medium tabular-nums transition-colors hover:bg-destructive/10 sm:text-xs",
                progressLabelToneClass
              )}
              aria-label={t("fixOverBudget")}
            >
              <span className="block">
                {t("over")} {overageDisplay}
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-wide sm:text-[11px]">
                {t("fixOverBudget")}
              </span>
            </button>
          ) : (
            <span
              className={cn(
                "shrink-0 text-[11px] font-medium tabular-nums sm:text-xs",
                progressLabelToneClass
              )}
            >
              {categoryCredit
                ? t("categoryCreditLabel")
                : showDoneLabel
                  ? t("savingsGoalDone")
                  : isPrivateMode
                    ? formatPercent(category.spent, category.budgeted)
                    : `${safePercentage.toFixed(0)}%`}
            </span>
          )}
        </div>
      </div>

      {categoryOverBudget && isFixOpen && (
        <CategoryOverBudgetFixSheet
          open={isFixOpen}
          onOpenChange={setIsFixOpen}
          target={{
            id: category._id || category.id,
            name: category.name,
            budgeted: category.budgeted,
            spent: category.spent,
            type: category.type,
          }}
          categories={siblingCategories}
          expenses={categoryExpenses}
          totalAvailable={totalAvailable}
          isSubmitting={isFixSubmitting}
          onRaiseBudget={async (nextBudgeted, applyToNextBudget) => {
            setIsFixSubmitting(true);
            try {
              const categoryId = category._id || category.id;
              if (onRaiseBudgetFix) {
                await onRaiseBudgetFix(
                  categoryId,
                  nextBudgeted,
                  applyToNextBudget
                );
              } else {
                await onUpdate(categoryId, category.name, nextBudgeted);
              }
              toast.success(t("coverOverageRaiseSuccess"));
            } finally {
              setIsFixSubmitting(false);
            }
          }}
          onConfirmTransfer={async (plan, applyToNextBudget) => {
            if (!onTransferBudget) return;
            setIsFixSubmitting(true);
            try {
              await onTransferBudget(plan, applyToNextBudget);
              toast.success(t("coverOverageTransferSuccess"));
            } finally {
              setIsFixSubmitting(false);
            }
          }}
        />
      )}

      {useNativeEditSheet && (
        <AppBottomSheet
          open={isEditing}
          onOpenChange={(open) => {
            if (!open) handleCancel();
            else setIsEditing(true);
          }}
          contentClassName="sm:max-w-md"
        >
          <AppBottomSheetHeader className="shrink-0 space-y-1.5 border-b border-border/60 pb-3 text-left">
            <AppBottomSheetTitle>{t("editCategory")}</AppBottomSheetTitle>
            <AppBottomSheetDescription className="sr-only">
              {t("editCategory")}
            </AppBottomSheetDescription>
          </AppBottomSheetHeader>
          <div className="px-1 py-4">{editFields}</div>
          <AppBottomSheetFooter className="gap-2 border-t border-border/60 pt-3 sm:flex-row">
            <Button onClick={handleSave} className="w-full sm:w-auto">
              <Save className="mr-1 h-4 w-4" />
              {t("save")}
            </Button>
            <Button
              onClick={handleCancel}
              variant="outline"
              className="w-full sm:w-auto"
            >
              <X className="mr-1 h-4 w-4" />
              {t("cancel")}
            </Button>
          </AppBottomSheetFooter>
        </AppBottomSheet>
      )}
    </div>
  );
};

export default BudgetCategoryItem;
