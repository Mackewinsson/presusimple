"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Coffee, Utensils, Bus, ShoppingCart, Sparkles } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { formatMoney } from "@/lib/utils/formatMoney";

export interface PresetItem {
  id: string;
  labelKey: string;
  defaultDescription: string;
  defaultAmount: number;
  icon: React.ComponentType<{ className?: string }>;
  keywords: string[];
}

const PRESETS: PresetItem[] = [
  {
    id: "coffee",
    labelKey: "coffeePreset",
    defaultDescription: "Coffee",
    defaultAmount: 3.5,
    icon: Coffee,
    keywords: ["coffee", "café", "cafe", "drinks", "bebidas", "desayuno"],
  },
  {
    id: "lunch",
    labelKey: "lunchPreset",
    defaultDescription: "Lunch",
    defaultAmount: 12.0,
    icon: Utensils,
    keywords: ["food", "lunch", "almuerzo", "comida", "restaurant", "restaurante"],
  },
  {
    id: "transit",
    labelKey: "transitPreset",
    defaultDescription: "Transit",
    defaultAmount: 2.5,
    icon: Bus,
    keywords: ["transit", "transport", "transporte", "bus", "metro", "uber", "taxi"],
  },
  {
    id: "groceries",
    labelKey: "groceriesPreset",
    defaultDescription: "Groceries",
    defaultAmount: 40.0,
    icon: ShoppingCart,
    keywords: ["groceries", "supermarket", "supermercado", "compras", "food"],
  },
];

interface QuickPresetChipsProps {
  categories: { _id?: string; id?: string; name: string }[];
  onSelectPreset: (preset: {
    description: string;
    amount: string;
    categoryId: string;
  }) => void;
}

export function QuickPresetChips({ categories, onSelectPreset }: QuickPresetChipsProps) {
  const { t } = useTranslation();

  const handleChipClick = (preset: PresetItem) => {
    // Find matching category by keyword
    const matchedCategory = categories.find((cat) =>
      preset.keywords.some((kw) => cat.name.toLowerCase().includes(kw.toLowerCase()))
    );

    const categoryId = matchedCategory?._id || matchedCategory?.id || categories[0]?._id || categories[0]?.id || "";

    onSelectPreset({
      description: preset.defaultDescription,
      amount: preset.defaultAmount.toString(),
      categoryId,
    });
  };

  return (
    <div className="space-y-2 py-1">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
        <Sparkles className="h-3.5 w-3.5 text-success shrink-0" />
        <span>{t("quickPresets")}</span>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:px-0 sm:flex-wrap sm:overflow-visible sm:pb-0">
        {PRESETS.map((preset) => {
          const IconComponent = preset.icon;
          return (
            <Button
              key={preset.id}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleChipClick(preset)}
              className="btn-compact h-8 shrink-0 touch-manipulation gap-1.5 rounded-full border-border/70 px-3 text-xs transition-all duration-150 active:scale-[0.97] hover:bg-accent hover:text-accent-foreground"
            >
              <IconComponent className="h-3.5 w-3.5 shrink-0" />
              <span>{t(preset.labelKey as any) || preset.defaultDescription}</span>
              <span className="text-[11px] opacity-75 font-mono tabular-nums">
                {formatMoney(preset.defaultAmount)}
              </span>
            </Button>
          );
        })}
      </div>
    </div>
  );
}
