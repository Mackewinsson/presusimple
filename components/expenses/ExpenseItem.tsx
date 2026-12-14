"use client";

import React, { useRef, useState } from "react";
import { parseDecimalInput } from "@/lib/utils/formatMoney";
import { useFormatMoney } from "@/lib/hooks/useFormatMoney";
import { useCurrentCurrency, useCurrentDecimalSeparator } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Edit2,
  Save,
  Trash2,
  X,
  ArrowUpCircle,
  ArrowDownCircle,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  AppBottomSheet,
  AppBottomSheetDescription,
  AppBottomSheetFooter,
  AppBottomSheetHeader,
  AppBottomSheetTitle,
} from "@/components/ui/app-bottom-sheet";
import { toast } from "sonner";
import { useUpdateExpense, useDeleteExpense } from "@/lib/hooks";
import { triggerHaptic } from "@/lib/haptics";
import { useIsMobileChrome } from "@/hooks/useMediaQuery";

interface Category {
  _id?: string;
  id?: string;
  name: string;
  budgeted: number;
  spent: number;
  budgetId: string;
}

interface Expense {
  _id: string;
  categoryId: string;
  amount: number;
  description: string;
  date: string;
  type: "expense" | "income";
}

type TransactionType = "expense" | "income";

interface ExpenseItemProps {
  expense: Expense;
  categories: Category[];
}

const SWIPE_ACTION_WIDTH = 72;
const SWIPE_THRESHOLD = 48;

const ExpenseItem: React.FC<ExpenseItemProps> = ({ expense, categories }) => {
  const { t } = useTranslation();
  const currentCurrency = useCurrentCurrency();
  const decimalSeparator = useCurrentDecimalSeparator();
  const { formatAmount, isPrivateMode } = useFormatMoney();
  const updateExpenseMutation = useUpdateExpense();
  const deleteExpenseMutation = useDeleteExpense();
  const isMobileChrome = useIsMobileChrome();
  const useNativeEditSheet = isMobileChrome === true;

  const [isEditing, setIsEditing] = useState(false);
  const [editedAmount, setEditedAmount] = useState(expense.amount.toString());
  const [editedDescription, setEditedDescription] = useState(
    expense.description
  );
  const [editedCategoryId, setEditedCategoryId] = useState(expense.categoryId);
  const [editedDate, setEditedDate] = useState(expense.date);
  const [editedType, setEditedType] = useState<TransactionType>(expense.type);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const offsetRef = useRef(0);
  const lockingRef = useRef<"none" | "h" | "v">("none");

  const category = categories.find(
    (cat) => cat._id === expense.categoryId || cat.id === expense.categoryId
  );

  const handleRemoveExpense = async () => {
    try {
      triggerHaptic("warning");
      await deleteExpenseMutation.mutateAsync(expense._id);
      triggerHaptic("success");
      setSwipeOffset(0);
    } catch (error) {
      console.error("Error deleting expense:", error);
      triggerHaptic("error");
    }
  };

  const handleSaveEdit = async () => {
    const newAmount = parseDecimalInput(editedAmount);

    if (newAmount <= 0) {
      toast.error(t("enterValidAmount"));
      return;
    }

    try {
      await updateExpenseMutation.mutateAsync({
        id: expense._id,
        updates: {
          amount: newAmount,
          description: editedDescription.trim(),
          categoryId: editedCategoryId,
          date: editedDate,
          type: editedType,
        },
      });

      triggerHaptic("success");
      setIsEditing(false);
    } catch (error) {
      console.error("Error updating expense:", error);
      triggerHaptic("error");
    }
  };

  const handleCancelEdit = () => {
    setEditedAmount(expense.amount.toString());
    setEditedDescription(expense.description);
    setEditedCategoryId(expense.categoryId);
    setEditedDate(expense.date);
    setEditedType(expense.type);
    setIsEditing(false);
  };

  const handleTouchStart = (event: React.TouchEvent) => {
    if (!isMobileChrome) return;
    startXRef.current = event.touches[0].clientX;
    startYRef.current = event.touches[0].clientY;
    offsetRef.current = swipeOffset;
    lockingRef.current = "none";
  };

  const handleTouchMove = (event: React.TouchEvent) => {
    if (!isMobileChrome) return;
    const dx = event.touches[0].clientX - startXRef.current;
    const dy = event.touches[0].clientY - startYRef.current;

    if (lockingRef.current === "none") {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      lockingRef.current = Math.abs(dx) > Math.abs(dy) ? "h" : "v";
    }

    if (lockingRef.current !== "h") return;

    const next = Math.min(0, Math.max(-SWIPE_ACTION_WIDTH, offsetRef.current + dx));
    setSwipeOffset(next);
  };

  const handleTouchEnd = () => {
    if (!isMobileChrome) return;
    if (lockingRef.current !== "h") {
      lockingRef.current = "none";
      return;
    }

    const open = swipeOffset <= -SWIPE_THRESHOLD;
    setSwipeOffset(open ? -SWIPE_ACTION_WIDTH : 0);
    if (open) triggerHaptic("light");
    lockingRef.current = "none";
  };

  const formattedDate = format(new Date(expense.date), "MMM dd, yyyy");

  const editFields = (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 overflow-hidden sm:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <label className="text-sm font-medium">{t("amount")}</label>
          <Input
            type="number"
            inputMode="decimal"
            value={editedAmount}
            onChange={(e) => setEditedAmount(e.target.value)}
            min="0"
            step="0.01"
          />
        </div>
        <div className="min-w-0 space-y-2">
          <label className="text-sm font-medium">{t("type")}</label>
          <Select
            value={editedType}
            onValueChange={(value: TransactionType) => setEditedType(value)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="expense">{t("expense")}</SelectItem>
              <SelectItem value="income">{t("income")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">{t("description")}</label>
        <Input
          value={editedDescription}
          onChange={(e) => setEditedDescription(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 overflow-hidden sm:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <label className="text-sm font-medium">{t("category")}</label>
          <Select value={editedCategoryId} onValueChange={setEditedCategoryId}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map((cat) => (
                <SelectItem
                  key={cat._id || cat.id}
                  value={cat._id || cat.id || ""}
                >
                  {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="min-w-0 space-y-2">
          <label className="text-sm font-medium">{t("date")}</label>
          <Input
            type="date"
            value={editedDate}
            onChange={(e) => setEditedDate(e.target.value)}
            className="min-w-0 max-w-full"
          />
        </div>
      </div>
    </div>
  );

  // Desktop: keep inline expand (unchanged). Mobile: native bottom sheet.
  if (isEditing && !useNativeEditSheet) {
    return (
      <div className="rounded-lg border bg-card p-4">
        <div className="space-y-4">
          {editFields}
          <div className="flex gap-2">
            <Button onClick={handleSaveEdit} size="sm">
              <Save className="mr-1 h-4 w-4" />
              {t("save")}
            </Button>
            <Button onClick={handleCancelEdit} variant="outline" size="sm">
              <X className="mr-1 h-4 w-4" />
              {t("cancel")}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-lg border bg-card">
      <div
        className="absolute inset-y-0 right-0 flex w-[72px] items-center justify-center bg-destructive md:hidden"
        aria-hidden={swipeOffset === 0}
      >
        <Button
          type="button"
          variant="ghost"
          className="h-full w-full rounded-none text-destructive-foreground hover:bg-destructive/90 hover:text-destructive-foreground"
          onClick={() => {
            triggerHaptic("light");
            setIsDeleteOpen(true);
          }}
          aria-label={t("delete")}
        >
          <Trash2 className="h-5 w-5" />
        </Button>
      </div>

      <div
        className="relative bg-card transition-transform duration-150 ease-out touch-pan-y md:transform-none"
        style={
          isMobileChrome
            ? { transform: `translateX(${swipeOffset}px)` }
            : undefined
        }
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => {
          if (!isMobileChrome) return;
          lockingRef.current = "none";
          setSwipeOffset(0);
        }}
      >
        <div className="flex items-start justify-between p-4 transition-colors hover:bg-accent-muted">
          <div className="space-y-1">
            <div className="font-medium">
              {expense.description ||
                `${expense.type === "expense" ? t("expense") : t("income")} ${t("for")} ${
                  category?.name || t("unknown")
                }`}
            </div>
            <div className="text-sm text-muted-foreground">
              {category?.name || t("unknown")} • {formattedDate}
            </div>
          </div>
          <div className="flex items-start space-x-2">
            <div className="text-right">
              <div
                className={cn(
                  "flex items-center gap-1 font-medium",
                  expense.type === "expense" ? "text-destructive" : "text-success"
                )}
              >
                {expense.type === "expense" ? (
                  <ArrowUpCircle className="h-4 w-4 text-destructive" />
                ) : (
                  <ArrowDownCircle className="h-4 w-4 text-success" />
                )}
                <span className={cn(isPrivateMode && "sensitive-amount")}>
                  {formatAmount(expense.amount, currentCurrency, decimalSeparator)}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSwipeOffset(0);
                  setEditedAmount(expense.amount.toString());
                  setEditedDescription(expense.description);
                  setEditedCategoryId(expense.categoryId);
                  setEditedDate(expense.date);
                  setEditedType(expense.type);
                  setIsEditing(true);
                }}
                className="h-8 w-8 p-0"
                aria-label={t("edit") || "Edit"}
              >
                <Edit2 className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="hidden h-8 w-8 p-0 text-destructive hover:text-destructive md:inline-flex"
                aria-label={t("delete")}
                onClick={() => setIsDeleteOpen(true)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {useNativeEditSheet && (
        <AppBottomSheet
          open={isEditing}
          onOpenChange={(open) => {
            if (!open) handleCancelEdit();
            else setIsEditing(true);
          }}
          contentClassName="sm:max-w-md"
        >
          <AppBottomSheetHeader className="shrink-0 space-y-1.5 border-b border-border/60 pb-3 text-left">
            <AppBottomSheetTitle>{t("editTransaction")}</AppBottomSheetTitle>
            <AppBottomSheetDescription className="sr-only">
              {t("editTransaction")}
            </AppBottomSheetDescription>
          </AppBottomSheetHeader>
          <div className="max-h-[70dvh] overflow-y-auto px-1 py-4">{editFields}</div>
          <AppBottomSheetFooter className="gap-2 border-t border-border/60 pt-3 sm:flex-row">
            <Button
              onClick={handleSaveEdit}
              className="w-full sm:w-auto"
              disabled={updateExpenseMutation.isPending}
            >
              <Save className="mr-1 h-4 w-4" />
              {t("save")}
            </Button>
            <Button
              onClick={handleCancelEdit}
              variant="outline"
              className="w-full sm:w-auto"
            >
              <X className="mr-1 h-4 w-4" />
              {t("cancel")}
            </Button>
          </AppBottomSheetFooter>
        </AppBottomSheet>
      )}

      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteTransaction")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("areYouSureDeleteTransaction")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemoveExpense}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ExpenseItem;
