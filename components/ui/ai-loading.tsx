'use client';

import { Brain, CheckCircle, Zap } from 'lucide-react';

import {
  AppBottomSheet,
  AppBottomSheetDescription,
  AppBottomSheetHeader,
  AppBottomSheetTitle,
} from '@/components/ui/app-bottom-sheet';
import { AIProgressContent } from '@/components/ui/ai-progress-content';
import { useTranslation } from '@/lib/i18n';

interface AILoadingProps {
  isProcessing: boolean;
  currentStep?: 'extracting' | 'creating' | 'saving' | 'complete';
  className?: string;
}

export const AILoading = ({
  isProcessing,
  currentStep = 'extracting',
}: AILoadingProps) => {
  const { t } = useTranslation();

  const steps = [
    { key: 'extracting', label: t('stepAnalyzingDescription'), icon: Brain },
    { key: 'creating', label: t('stepCreatingBudgetStructure'), icon: Zap },
    { key: 'saving', label: t('stepSavingToDatabase'), icon: CheckCircle },
  ];

  const currentStepIndex =
    currentStep === 'complete'
      ? steps.length
      : Math.max(
          0,
          steps.findIndex((step) => step.key === currentStep)
        );

  return (
    <AppBottomSheet
      open={isProcessing}
      onOpenChange={() => {
        /* Non-dismissible while AI is working */
      }}
      dismissible={false}
      hideCloseButton
      contentClassName="sm:max-w-md"
    >
      <AppBottomSheetHeader className="sr-only">
        <AppBottomSheetTitle>{t('aiAssistantWorking')}</AppBottomSheetTitle>
        <AppBottomSheetDescription>
          {t('creatingYourPerfectBudget')}
        </AppBottomSheetDescription>
      </AppBottomSheetHeader>
      <AIProgressContent
        title={t('aiAssistantWorking')}
        subtitle={t('creatingYourPerfectBudget')}
        steps={steps}
        currentStepIndex={currentStepIndex}
        centerIcon={Brain}
      />
    </AppBottomSheet>
  );
};
