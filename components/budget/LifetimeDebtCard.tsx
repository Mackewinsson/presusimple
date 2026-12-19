"use client";

import { CreditCard } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import {
  LIFETIME_DEBT_CARD_HIDDEN_DEFAULT,
  LIFETIME_DEBT_CARD_HIDDEN_KEY,
} from "@/lib/constants/lifetime-debt-privacy";
import { LifetimeAmountCard } from "@/components/budget/LifetimeAmountCard";

interface LifetimeDebtCardProps {
  total: number;
  className?: string;
  onOpen?: () => void;
}

export function LifetimeDebtCard({
  total,
  className,
  onOpen,
}: LifetimeDebtCardProps) {
  const { t } = useTranslation();

  return (
    <LifetimeAmountCard
      title={t("lifetimeDebt")}
      hint={t("lifetimeDebtHint")}
      totalLabel={t("lifetimeDebtTotal")}
      hiddenLabel={t("lifetimeDebtCardHidden")}
      visibleLabel={t("lifetimeDebtCardVisible")}
      hiddenByGlobalLabel={t("lifetimeSavingsHiddenByGlobalPrivate")}
      storageKey={LIFETIME_DEBT_CARD_HIDDEN_KEY}
      hiddenDefault={LIFETIME_DEBT_CARD_HIDDEN_DEFAULT}
      total={total}
      icon={<CreditCard className="h-5 w-5" />}
      className={className}
      onOpen={onOpen}
    />
  );
}
