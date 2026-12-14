'use client';

import { Brain, MessageSquare, Mic, Zap } from 'lucide-react';

import {
  AppBottomSheet,
  AppBottomSheetDescription,
  AppBottomSheetHeader,
  AppBottomSheetTitle,
} from '@/components/ui/app-bottom-sheet';
import { AIProgressContent } from '@/components/ui/ai-progress-content';
import { useTranslation } from '@/lib/i18n';

interface AITransactionLoadingProps {
  isProcessing: boolean;
  currentStep?: 'analyzing' | 'parsing' | 'matching' | 'complete';
  inputMode?: 'text' | 'image' | 'voice';
  className?: string;
}

export const AITransactionLoading = ({
  isProcessing,
  currentStep = 'analyzing',
  inputMode = 'text',
}: AITransactionLoadingProps) => {
  const { t } = useTranslation();

  const steps = [
    { key: 'analyzing', label: t('stepAnalyzingDescription'), icon: Brain },
    {
      key: 'parsing',
      label: t('stepExtractingTransactions'),
      icon: MessageSquare,
    },
    { key: 'matching', label: t('stepMatchingCategories'), icon: Zap },
  ];

  const currentStepIndex =
    currentStep === 'complete'
      ? steps.length
      : Math.max(
          0,
          steps.findIndex((step) => step.key === currentStep)
        );

  const CenterIcon = inputMode === 'voice' ? Mic : MessageSquare;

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
        <AppBottomSheetTitle>{t('aiTransactionProcessing')}</AppBottomSheetTitle>
        <AppBottomSheetDescription>
          {inputMode === 'voice'
            ? t('convertingVoiceToEntries')
            : t('convertingTextToEntries')}
        </AppBottomSheetDescription>
      </AppBottomSheetHeader>
      <AIProgressContent
        title={t('aiTransactionProcessing')}
        subtitle={
          inputMode === 'voice'
            ? t('convertingVoiceToEntries')
            : t('convertingTextToEntries')
        }
        steps={steps}
        currentStepIndex={currentStepIndex}
        centerIcon={CenterIcon}
      />
    </AppBottomSheet>
  );
};
