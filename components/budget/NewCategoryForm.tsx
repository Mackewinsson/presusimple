"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { X } from "lucide-react";
import { toast } from "sonner";
import { parseDecimalInput } from "@/lib/utils/formatMoney";
import { useFormatMoney } from "@/lib/hooks/useFormatMoney";
import { useTranslation } from "@/lib/i18n";
import { useCurrentCurrency, useCurrentDecimalSeparator } from "@/lib/hooks";
import { hasDuplicateName } from "@/lib/utils/normalizeName";
import type { CategoryType } from "@/lib/api";
import {
  CATEGORY_TYPE_SAVINGS,
  CATEGORY_TYPE_STANDARD,
} from "@/lib/constants/category-types";
import { savingsAmountFromPercent } from "@/lib/budget/savings-amount";

interface NewCategoryFormProps {
  onComplete: (
    name: string,
    budgeted: number,
    type: CategoryType,
    savingsPercent?: number | null
  ) => void;
  onCancel: () => void;
  totalAvailable: number;
  existingCategoryNames: string[];
  hasSavingsCategory?: boolean;
  /** When false, hide the savings type option entirely. */
  savingsFeatureEnabled?: boolean;
  /** Full envelope for savings % of total (budget currency only). */
  totalBudget?: number;
}

const NewCategoryForm: React.FC<NewCategoryFormProps> = ({
  onComplete,
  onCancel,
  totalAvailable,
  existingCategoryNames,
  hasSavingsCategory = false,
  savingsFeatureEnabled = true,
  totalBudget = 0,
}) => {
  const { t } = useTranslation();
  const currentCurrency = useCurrentCurrency();
  const decimalSeparator = useCurrentDecimalSeparator();
  const { formatAmount } = useFormatMoney();
  const [name, setName] = useState("");
  const [budgeted, setBudgeted] = useState("");
  const [type, setType] = useState<CategoryType>(CATEGORY_TYPE_STANDARD);
  const [savingsPercent, setSavingsPercent] = useState(20);

  const handleTypeChange = (value: string) => {
    const nextType =
      value === CATEGORY_TYPE_SAVINGS
        ? CATEGORY_TYPE_SAVINGS
        : CATEGORY_TYPE_STANDARD;
    setType(nextType);
    if (nextType === CATEGORY_TYPE_SAVINGS && !name.trim()) {
      setName(t("savingsCategoryDefaultName"));
    }
    if (nextType === CATEGORY_TYPE_SAVINGS) {
      const envelope = totalBudget > 0 ? totalBudget : totalAvailable;
      const whole = savingsAmountFromPercent(envelope, savingsPercent);
      setBudgeted(String(Math.min(whole, Math.floor(totalAvailable))));
    }
  };

  const handleSavingsPercentChange = (pct: number) => {
    setSavingsPercent(pct);
    const envelope = totalBudget > 0 ? totalBudget : totalAvailable;
    const whole = savingsAmountFromPercent(envelope, pct);
    setBudgeted(String(Math.min(whole, Math.floor(totalAvailable))));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (name.trim() === "" || budgeted === "") {
      toast.error(t("fillAllFields"));
      return;
    }

    if (hasDuplicateName(name.trim(), existingCategoryNames)) {
      toast.error(t("categoryNameAlreadyExists"));
      return;
    }

    if (type === CATEGORY_TYPE_SAVINGS && hasSavingsCategory) {
      toast.error(t("savingsAlreadyExists"));
      return;
    }

    let budgetAmount = parseDecimalInput(budgeted);
    // Savings targets are whole currency units in the budget's own currency
    if (type === CATEGORY_TYPE_SAVINGS) {
      budgetAmount = Math.floor(budgetAmount);
    }

    if (budgetAmount <= 0) {
      toast.error(t("enterValidAmount"));
      return;
    }

    if (budgetAmount > totalAvailable) {
      toast.error(
        `${t("cannotBudgetMoreThanAvailable")} (${formatAmount(
          totalAvailable,
          currentCurrency,
          decimalSeparator
        )})`
      );
      return;
    }

    const percentToSave =
      type === CATEGORY_TYPE_SAVINGS ? savingsPercent : null;

    setName("");
    setBudgeted("");
    setType(CATEGORY_TYPE_STANDARD);
    setSavingsPercent(20);
    onComplete(name.trim(), budgetAmount, type, percentToSave);

    toast.success(t("categoryCreatedSuccess"));
  };

  return (
    <Card className="w-full p-3 border">
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="space-y-3">
          {savingsFeatureEnabled && (
            <div className="space-y-1.5">
              <Label htmlFor="category-type" className="text-xs text-muted-foreground">
                {t("categoryTypeLabel")}
              </Label>
              <Select value={type} onValueChange={handleTypeChange}>
                <SelectTrigger id="category-type" className="h-9 sm:h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={CATEGORY_TYPE_STANDARD}>
                    {t("categoryTypeStandard")}
                  </SelectItem>
                  <SelectItem
                    value={CATEGORY_TYPE_SAVINGS}
                    disabled={hasSavingsCategory}
                  >
                    {t("categoryTypeSavingsBilingual")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <Input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("categoryNamePlaceholder")}
            className="w-full h-9 sm:h-8 text-sm sm:text-base"
            autoFocus
          />

          {type === CATEGORY_TYPE_SAVINGS ? (
            <div className="space-y-2 rounded-lg border border-border p-3">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium tabular-nums">{savingsPercent}%</span>
                <span className="text-muted-foreground">
                  {formatAmount(
                    parseDecimalInput(budgeted || "0"),
                    currentCurrency,
                    decimalSeparator
                  )}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={100}
                step={1}
                value={savingsPercent}
                onChange={(e) =>
                  handleSavingsPercentChange(Number(e.target.value))
                }
                className="w-full accent-foreground"
                aria-label={t("savingsAmountTitle")}
              />
              <p className="text-xs text-muted-foreground">
                {t("savingsWholeUnitsHint")}
              </p>
            </div>
          ) : (
            <div className="relative">
              <Input
                type="number"
                inputMode="decimal"
                value={budgeted}
                onChange={(e) => setBudgeted(e.target.value)}
                placeholder={t("budgetAmountPlaceholder")}
                min="0"
                max={totalAvailable}
                step="0.01"
                className="w-full h-9 sm:h-8 text-sm sm:text-base"
              />
              <div className="absolute right-0 top-0 h-9 sm:h-8 px-2 flex items-center text-xs sm:text-sm text-muted-foreground pointer-events-none">
                {t("availableLabel")}:{" "}
                {formatAmount(totalAvailable, currentCurrency, decimalSeparator)}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row justify-end gap-2 sm:space-x-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCancel}
            className="h-9 sm:h-8 text-sm sm:text-base"
          >
            <X className="h-4 w-4 mr-1" />
            {t('cancel')}
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={name.trim() === "" || budgeted === ""}
            className="h-9 sm:h-8 text-sm sm:text-base"
          >
            {t('add')}
          </Button>
        </div>
      </form>
    </Card>
  );
};

export default NewCategoryForm;
