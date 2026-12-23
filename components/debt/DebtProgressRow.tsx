"use client";

import { useState } from "react";
import { Check, Edit2, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Icon } from "@/components/ui/icon";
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
import { cn } from "@/lib/utils";
import { useFormatMoney } from "@/lib/hooks/useFormatMoney";
import { useCurrentCurrency } from "@/lib/hooks/useCurrencyQueries";
import { useCurrentDecimalSeparator } from "@/lib/hooks/useDecimalSeparatorQueries";
import { useTranslation } from "@/lib/i18n";
import { useIsMobileChrome } from "@/hooks/useMediaQuery";
import { triggerHaptic } from "@/lib/haptics";
import { toast } from "sonner";
import {
  getDebtProgressPercent,
  isDebtPaidOff,
  toMoneyAmount,
} from "@/lib/debt/progress";
import { getCategoryProgressBarClass } from "@/lib/budget/category-progress-color";

interface DebtProgressRowProps {
  name: string;
  paidAmount: number;
  originalAmount: number;
  remainingAmount: number;
  cyclePayment?: number;
  badge?: string;
  positive?: boolean;
  isEditMode?: boolean;
  canManage?: boolean;
  onUpdate?: (
    name: string,
    originalAmount: number,
    cyclePayment: number
  ) => void | Promise<void>;
  onDelete?: () => void | Promise<void>;
}

export function DebtProgressRow({
  name,
  paidAmount,
  originalAmount,
  remainingAmount,
  cyclePayment = 0,
  badge,
  positive = false,
  isEditMode = true,
  canManage = false,
  onUpdate,
  onDelete,
}: DebtProgressRowProps) {
  const { t } = useTranslation();
  const { formatAmount, isPrivateMode } = useFormatMoney();
  const currency = useCurrentCurrency();
  const decimalSeparator = useCurrentDecimalSeparator();
  const isMobileChrome = useIsMobileChrome();
  const useNativeEditSheet = isMobileChrome === true;
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(name);
  const [editAmount, setEditAmount] = useState(String(originalAmount));
  const [editCyclePayment, setEditCyclePayment] = useState(String(cyclePayment));

  const percentage = getDebtProgressPercent({
    originalAmount,
    remainingAmount,
  });
  const done = isDebtPaidOff({ originalAmount, remainingAmount });
  const progressBarClass = getCategoryProgressBarClass({
    percentage,
    isSavings: true,
  });

  const beginEditing = () => {
    setEditName(name);
    setEditAmount(String(originalAmount));
    setEditCyclePayment(String(cyclePayment));
    setIsEditing(true);
  };

  const handleCancel = () => {
    setEditName(name);
    setEditAmount(String(originalAmount));
    setEditCyclePayment(String(cyclePayment));
    setIsEditing(false);
  };

  const handleSave = async () => {
    const trimmedName = editName.trim();
    const nextAmount = toMoneyAmount(editAmount);
    const nextCyclePayment = toMoneyAmount(editCyclePayment);
    if (!trimmedName) {
      toast.error(t("fillAllFields"));
      return;
    }
    if (nextAmount <= 0) {
      toast.error(t("enterValidAmount"));
      return;
    }
    if (nextCyclePayment < 0) {
      toast.error(t("enterValidAmount"));
      return;
    }
    await onUpdate?.(trimmedName, nextAmount, nextCyclePayment);
    setIsEditing(false);
    triggerHaptic("success");
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Enter") {
      void handleSave();
    } else if (event.key === "Escape") {
      handleCancel();
    }
  };

  const editFields = (
    <div className="space-y-3">
      <div className="space-y-2">
        <label className="text-sm font-medium">{t("debtNamePlaceholder")}</label>
        <Input
          type="text"
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          onKeyDown={handleKeyDown}
          className="h-10 text-sm"
          placeholder={t("debtNamePlaceholder")}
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
            inputMode="numeric"
            value={editAmount}
            onChange={(e) => setEditAmount(e.target.value)}
            onKeyDown={handleKeyDown}
            className="h-10 pl-9 text-sm"
            min="1"
            step="1"
          />
        </div>
      </div>
      <div className="space-y-2">
        <label className="text-sm font-medium">{t("debtAllocationLabel")}</label>
        <div className="relative">
          <Icon
            size={16}
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="number"
            inputMode="numeric"
            value={editCyclePayment}
            onChange={(e) => setEditCyclePayment(e.target.value)}
            onKeyDown={handleKeyDown}
            className="h-10 pl-9 text-sm"
            min="0"
            step="1"
          />
        </div>
      </div>
    </div>
  );

  const desktopInlineEditor = (
    <div className="flex-1 space-y-2">
      <Input
        type="text"
        value={editName}
        onChange={(e) => setEditName(e.target.value)}
        onKeyDown={handleKeyDown}
        className="h-9 flex-1 text-sm"
        placeholder={t("debtNamePlaceholder")}
        autoFocus
      />
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Icon
            size={16}
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="number"
            inputMode="numeric"
            value={editAmount}
            onChange={(e) => setEditAmount(e.target.value)}
            onKeyDown={handleKeyDown}
            className="h-9 pl-9 text-sm"
            min="1"
            step="1"
          />
        </div>
        <div className="relative flex-1">
          <Icon
            size={16}
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="number"
            inputMode="numeric"
            value={editCyclePayment}
            onChange={(e) => setEditCyclePayment(e.target.value)}
            onKeyDown={handleKeyDown}
            className="h-9 pl-9 text-sm"
            min="0"
            step="1"
            aria-label={t("debtAllocationLabel")}
          />
        </div>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => void handleSave()}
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
    <div className="px-3.5 py-2.5 transition-colors hover:bg-muted/20 sm:rounded-xl sm:border sm:bg-card/50 sm:p-4 sm:hover-card">
      <div className="space-y-1.5 sm:space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
            {isEditing && !useNativeEditSheet ? (
              desktopInlineEditor
            ) : (
              <>
                <span className="truncate text-sm font-medium text-foreground sm:text-base">
                  {name}
                </span>
                {badge && (
                  <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent-foreground">
                    {badge}
                  </span>
                )}
                {canManage && (
                  <div
                    className={cn(
                      "items-center gap-0.5 shrink-0",
                      isEditMode ? "flex" : "hidden sm:flex"
                    )}
                  >
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={beginEditing}
                      title={t("edit")}
                      aria-label={t("edit")}
                      className="btn-compact h-7 w-7 p-0 text-muted-foreground hover:text-foreground sm:h-8 sm:w-8"
                    >
                      <Edit2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </Button>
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
                            {t("debtDeleteTitle")}
                          </AlertDialogTitle>
                          <AlertDialogDescription className="text-sm sm:text-base">
                            {t("debtDeleteConfirm")}
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel className="text-sm sm:text-base">
                            {t("cancel")}
                          </AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => void onDelete?.()}
                            className="text-sm sm:text-base"
                          >
                            {t("delete")}
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                )}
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
              {positive ? "+" : ""}
              {formatAmount(paidAmount, currency, decimalSeparator)} of{" "}
              {formatAmount(originalAmount, currency, decimalSeparator)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2.5">
          <div className="budget-progress flex-1">
            <div
              className={`budget-progress-bar ${progressBarClass}`}
              style={{
                width: `${Math.min(100, Math.max(0, percentage))}%`,
              }}
            />
          </div>
          <span className="shrink-0 text-[11px] font-medium tabular-nums text-muted-foreground sm:text-xs">
            {done ? t("savingsGoalDone") : `${percentage.toFixed(0)}%`}
          </span>
        </div>
      </div>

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
            <AppBottomSheetTitle>{t("debtEditTitle")}</AppBottomSheetTitle>
            <AppBottomSheetDescription className="sr-only">
              {t("debtEditDescription")}
            </AppBottomSheetDescription>
          </AppBottomSheetHeader>
          <div className="px-1 py-4">{editFields}</div>
          <AppBottomSheetFooter className="gap-2 border-t border-border/60 pt-3 sm:flex-row">
            <Button onClick={() => void handleSave()} className="w-full sm:w-auto">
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
}
