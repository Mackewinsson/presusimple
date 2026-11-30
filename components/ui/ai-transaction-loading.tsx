"use client";

import { Sparkles, Brain, Zap, CheckCircle, MessageSquare, Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";

interface AITransactionLoadingProps {
  isProcessing: boolean;
  currentStep?: "analyzing" | "parsing" | "matching" | "complete";
  inputMode?: "text" | "image" | "voice";
  className?: string;
}

export const AITransactionLoading = ({
  isProcessing,
  currentStep = "analyzing",
  inputMode = "text",
  className,
}: AITransactionLoadingProps) => {
  const { t } = useTranslation();

  if (!isProcessing) return null;

  const steps = [
    { key: "analyzing", label: t("stepAnalyzingDescription"), icon: Brain },
    { key: "parsing", label: t("stepExtractingTransactions"), icon: MessageSquare },
    { key: "matching", label: t("stepMatchingCategories"), icon: Zap },
  ];

  const currentStepIndex =
    currentStep === "complete"
      ? steps.length
      : Math.max(0, steps.findIndex((step) => step.key === currentStep));
  const progressPercent = Math.min(100, ((currentStepIndex + 1) / steps.length) * 100);
  const CenterIcon = inputMode === "voice" ? Mic : MessageSquare;

  return (
    <div
      className={cn(
        "fixed inset-0 z-[110] flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm",
        className
      )}
    >
      <div className="w-full max-w-sm rounded-2xl border border-border/70 bg-card p-6 text-card-foreground shadow-2xl sm:max-w-md sm:p-8">
        <div className="mb-6 text-center">
          <div className="relative mb-4 inline-flex h-16 w-16 items-center justify-center">
            <Sparkles className="absolute -top-1 -left-1 h-5 w-5 animate-pulse text-success" />
            <Sparkles
              className="absolute -bottom-1 -right-1 h-4 w-4 animate-pulse text-success/80"
              style={{ animationDelay: "0.5s" }}
            />
            <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-lg">
              <CenterIcon className="h-7 w-7 animate-pulse" />
            </div>
          </div>
          <h3 className="mb-1.5 text-lg font-semibold text-foreground sm:text-xl">
            {t("aiTransactionProcessing")}
          </h3>
          <p className="text-sm text-muted-foreground">
            {inputMode === "voice"
              ? t("convertingVoiceToEntries")
              : t("convertingTextToEntries")}
          </p>
        </div>

        <div className="space-y-3">
          {steps.map((step, index) => {
            const StepIcon = step.icon;
            const isActive = index === currentStepIndex;
            const isCompleted = index < currentStepIndex;

            return (
              <div
                key={step.key}
                className={cn(
                  "flex items-center gap-3 rounded-xl border p-3 transition-all duration-300",
                  isActive && "border-accent/50 bg-accent/10",
                  isCompleted && "border-success/30 bg-success/10",
                  !isActive && !isCompleted && "border-border/50 bg-muted/30"
                )}
              >
                <div
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-all duration-300",
                    isActive && "bg-accent text-accent-foreground animate-pulse",
                    isCompleted && "bg-success text-success-foreground",
                    !isActive && !isCompleted && "bg-muted text-muted-foreground"
                  )}
                >
                  {isCompleted ? (
                    <CheckCircle className="h-4 w-4" />
                  ) : (
                    <StepIcon className="h-4 w-4" />
                  )}
                </div>
                <p
                  className={cn(
                    "flex-1 text-sm font-medium transition-colors duration-300",
                    isActive && "text-foreground",
                    isCompleted && "text-success",
                    !isActive && !isCompleted && "text-muted-foreground"
                  )}
                >
                  {step.label}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-5">
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-2 rounded-full bg-accent transition-all duration-500 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
