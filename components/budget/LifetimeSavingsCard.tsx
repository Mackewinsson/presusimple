"use client";

import { PiggyBank } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import {
  LIFETIME_SAVINGS_CARD_HIDDEN_DEFAULT,
  LIFETIME_SAVINGS_CARD_HIDDEN_KEY,
} from "@/lib/constants/lifetime-savings-privacy";
import { LifetimeAmountCard } from "@/components/budget/LifetimeAmountCard";

interface LifetimeSavingsCardProps {
  total: number;
  className?: string;
}

export function LifetimeSavingsCard({
  total,
  className,
}: LifetimeSavingsCardProps) {
  const { t } = useTranslation();

  return (
    <LifetimeAmountCard
      title={t("lifetimeSavings")}
      hint={t("lifetimeSavingsHint")}
      totalLabel={t("lifetimeSavingsTotal")}
      hiddenLabel={t("lifetimeSavingsCardHidden")}
      visibleLabel={t("lifetimeSavingsCardVisible")}
      hiddenByGlobalLabel={t("lifetimeSavingsHiddenByGlobalPrivate")}
      storageKey={LIFETIME_SAVINGS_CARD_HIDDEN_KEY}
      hiddenDefault={LIFETIME_SAVINGS_CARD_HIDDEN_DEFAULT}
      total={total}
      icon={<PiggyBank className="h-5 w-5" />}
      className={className}
    />
  );
}
