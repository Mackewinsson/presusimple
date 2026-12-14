"use client";

import {
  AppBottomSheet,
  AppBottomSheetHeader,
  AppBottomSheetTitle,
} from "@/components/ui/app-bottom-sheet";
import { Button } from "@/components/ui/button";
import { Flame } from "lucide-react";
import { STREAK_MODAL_DISMISSED_KEY } from "@/lib/constants/streak";
import { useTranslation } from "@/lib/i18n";
import type { TranslationKey } from "@/lib/i18n";

const ENCOURAGEMENT_KEYS: Record<number, TranslationKey> = {
  1: "streakEncouragement1",
  2: "streakEncouragement2",
  3: "streakEncouragement3",
  5: "streakEncouragement5",
  7: "streakEncouragement7",
  10: "streakEncouragement10",
  14: "streakEncouragement14",
  30: "streakEncouragement30",
};

function getEncouragementKey(streakCount: number): TranslationKey {
  const exact = ENCOURAGEMENT_KEYS[streakCount];
  if (exact) return exact;
  if (streakCount >= 30) return "streakEncouragementDaysMaster";
  if (streakCount >= 14) return "streakEncouragementDaysIncredible";
  if (streakCount >= 7) return "streakEncouragementDaysKeepItUp";
  if (streakCount >= 3) return "streakEncouragementDaysWellDone";
  return "streakEncouragementDaysGreat";
}

function interpolateCount(text: string, count: number): string {
  return text.replace(/\{\{count\}\}/g, String(count));
}

interface StreakEncouragementModalProps {
  streakCount: number;
  isOpen: boolean;
  onDismiss: () => void;
}

export function StreakEncouragementModal({
  streakCount,
  isOpen,
  onDismiss,
}: StreakEncouragementModalProps) {
  const { t } = useTranslation();

  const handleContinue = () => {
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem(STREAK_MODAL_DISMISSED_KEY, "true");
    }
    onDismiss();
  };

  const encouragementKey = getEncouragementKey(streakCount);
  const message = interpolateCount(t(encouragementKey), streakCount);
  const title = interpolateCount(t("streakTitle"), streakCount);

  return (
    <AppBottomSheet
      open={isOpen}
      onOpenChange={(open) => !open && handleContinue()}
      contentClassName="overflow-hidden border-warning/20 sm:max-w-md"
    >
      <div className="relative pb-2">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-warning/10 to-transparent" />
        <AppBottomSheetHeader className="relative flex flex-col items-center pb-3 pt-3 pr-10">
          <div className="mb-4 flex h-24 w-24 items-center justify-center rounded-full bg-warning shadow-lg">
            <Flame
              className="h-14 w-14 text-warning-foreground drop-shadow-md"
              strokeWidth={1.5}
            />
          </div>
          <AppBottomSheetTitle className="text-center text-2xl font-bold text-foreground">
            {title}
          </AppBottomSheetTitle>
        </AppBottomSheetHeader>
        <div className="relative pb-6 text-center">
          <p className="text-lg font-medium text-foreground">{message}</p>
          <p className="mt-3 text-sm text-muted-foreground">
            {t("streakSubtitle")}
          </p>
        </div>
        <div className="relative flex justify-center pb-2">
          <Button
            onClick={handleContinue}
            size="lg"
            className="px-8 font-semibold"
          >
            {t("streakCta")}
          </Button>
        </div>
      </div>
    </AppBottomSheet>
  );
}
