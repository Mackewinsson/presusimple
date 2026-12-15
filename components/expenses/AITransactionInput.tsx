"use client";

import React, { useState, useCallback, useEffect, useMemo } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { useUserId, useCategoriesByBudget, useBudget } from "@/lib/hooks";
import { useTranslation } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  AppBottomSheet,
  AppBottomSheetDescription,
  AppBottomSheetFooter,
  AppBottomSheetHeader,
  AppBottomSheetTitle,
} from "@/components/ui/app-bottom-sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Sparkles, Zap, XCircle, CheckCircle, AlertCircle, Plus, Minus, AlertTriangle, X, Camera, ImageIcon, Mic, Square, Volume2, Crown } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { parseDecimalInput } from "@/lib/utils/formatMoney";
import { useFormatMoney } from "@/lib/hooks/useFormatMoney";
import { useFeatureFlags } from "@/lib/hooks/useFeatureFlags";
import { AITransactionLoading } from "@/components/ui/ai-transaction-loading";
import { KeyboardAwareSticky } from "@/components/ui/keyboard-aware";
import { UpgradeToProCTA } from "@/components/UpgradeToProCTA";
import { cn } from "@/lib/utils";
import { triggerHaptic } from "@/lib/haptics";
import { QuickPresetChips } from "./QuickPresetChips";
import {
  useVoiceRecorder,
  formatRecordingDuration,
  MAX_VOICE_RECORDING_SECONDS,
  VoiceRecorderErrorCode,
} from "@/hooks/useVoiceRecorder";

interface ParsedTransaction {
  description: string;
  amount: number;
  type: "expense" | "income";
  category: string;
  suggestedCategories?: string[]; // New: AI suggestions for better categorization
}

interface AiInputError {
  title: string;
  description: string;
}

class AiParseRequestError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "AiParseRequestError";
    this.status = status;
  }
}

interface MissingCategory {
  name: string;
  transactions: ParsedTransaction[];
  totalAmount: number;
  suggestedCategories?: string[]; // New: AI suggestions for this category
}

interface CategoryBudget {
  name: string;
  budgeted: number;
}

function buildMissingCategories(
  txs: ParsedTransaction[],
  availableCategories: { name: string }[],
  categoryChanges: Record<number, string> = {}
): MissingCategory[] {
  const missingCategoriesMap = new Map<string, ParsedTransaction[]>();

  txs.forEach((transaction, index) => {
    const effectiveCategory = categoryChanges[index] || transaction.category;
    const matchingCategory = availableCategories.find(
      (cat) => cat.name.toLowerCase() === effectiveCategory.toLowerCase()
    );

    if (!matchingCategory) {
      if (!missingCategoriesMap.has(effectiveCategory)) {
        missingCategoriesMap.set(effectiveCategory, []);
      }
      missingCategoriesMap.get(effectiveCategory)!.push(transaction);
    }
  });

  return Array.from(missingCategoriesMap.entries()).map(([name, categoryTransactions]) => ({
    name,
    transactions: categoryTransactions,
    totalAmount: categoryTransactions.reduce((sum, t) => sum + t.amount, 0),
  }));
}

interface TransactionPreviewProps {
  transactions: ParsedTransaction[];
  transcript?: string | null;
  availableBudget: number;
  availableCategories: any[];
  onConfirm: (transactions: ParsedTransaction[], newCategoriesToCreate: CategoryBudget[]) => void;
  onCancel: () => void;
  isSaving: boolean;
}

const TransactionPreview = ({ transactions, transcript, availableBudget, availableCategories, onConfirm, onCancel, isSaving }: TransactionPreviewProps) => {
  const { t } = useTranslation();
  const { formatAmount, isPrivateMode } = useFormatMoney();
  const [reviewTransactions, setReviewTransactions] = useState(transactions);
  const [newCategoriesToCreate, setNewCategoriesToCreate] = useState<CategoryBudget[]>([]);
  const [budgetInputs, setBudgetInputs] = useState<Record<string, number>>({});
  const [categoryChanges, setCategoryChanges] = useState<Record<number, string>>({});

  useEffect(() => {
    setReviewTransactions(transactions);
    setCategoryChanges({});
    setNewCategoriesToCreate([]);
    setBudgetInputs({});
  }, [transactions]);

  const reviewMissingCategories = useMemo(
    () => buildMissingCategories(reviewTransactions, availableCategories, categoryChanges),
    [reviewTransactions, availableCategories, categoryChanges]
  );

  useEffect(() => {
    const missingNames = new Set(reviewMissingCategories.map((mc) => mc.name));
    setNewCategoriesToCreate((prev) => prev.filter((cat) => missingNames.has(cat.name)));
    setBudgetInputs((prev) => {
      const next: Record<string, number> = {};
      Array.from(missingNames).forEach((name) => {
        if (name in prev) next[name] = prev[name];
      });
      return next;
    });
  }, [reviewMissingCategories]);

  const handleCategoryToggle = (categoryName: string) => {
    setNewCategoriesToCreate(prev => {
      const exists = prev.find(cat => cat.name === categoryName);
      if (exists) {
        return prev.filter(cat => cat.name !== categoryName);
      } else {
        return [...prev, { name: categoryName, budgeted: budgetInputs[categoryName] || 0 }];
      }
    });
  };

  const handleBudgetChange = (categoryName: string, amount: number) => {
    setBudgetInputs(prev => ({ ...prev, [categoryName]: amount }));
    
    // Update the category in newCategoriesToCreate if it exists
    setNewCategoriesToCreate(prev => {
      const exists = prev.find(cat => cat.name === categoryName);
      if (exists) {
        return prev.map(cat => cat.name === categoryName ? { ...cat, budgeted: amount } : cat);
      }
      return prev;
    });
  };

  const handleCategoryChange = (transactionIndex: number, newCategory: string) => {

    setCategoryChanges(prev => {
      const newChanges = { ...prev, [transactionIndex]: newCategory };
      
      return newChanges;
    });
  };

  const handleRemoveTransaction = (index: number) => {
    setReviewTransactions((prev) => prev.filter((_, i) => i !== index));
    setCategoryChanges((prev) => {
      const next: Record<number, string> = {};
      Object.entries(prev).forEach(([key, value]) => {
        const oldIdx = Number(key);
        if (oldIdx < index) next[oldIdx] = value;
        else if (oldIdx > index) next[oldIdx - 1] = value;
      });
      return next;
    });
  };

  const handleConfirm = () => {
    const updatedTransactions = reviewTransactions.map((transaction, index) => ({
      ...transaction,
      category: categoryChanges[index] || transaction.category
    }));
    onConfirm(updatedTransactions, newCategoriesToCreate);
  };

  const totalBudgetNeeded = newCategoriesToCreate.reduce((sum, cat) => sum + cat.budgeted, 0);
  const hasInsufficientBudget = totalBudgetNeeded > availableBudget;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain sm:space-y-6">
      <div className="text-sm text-muted-foreground flex items-center gap-2">
        <CheckCircle className="h-4 w-4 text-success animate-pulse" />
        <span>{t("aiFound")} {reviewTransactions.length} {t("transactionsExclamation")}</span>
      </div>

      {transcript && (
        <div className="rounded-lg border border-border/60 bg-muted/30 p-3 text-sm">
          <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Mic className="h-3.5 w-3.5" />
            <span>{t("voiceTranscriptLabel")}</span>
          </div>
          <p className="italic text-foreground">&ldquo;{transcript}&rdquo;</p>
        </div>
      )}
      
      {/* Budget Summary */}
      <div className="p-3 sm:p-4 border border-accent/30 rounded-lg bg-accent/10">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3 mb-3">
          <span className="font-medium text-foreground">{t('availableBudget')}</span>
          <span className={cn("font-mono text-foreground", isPrivateMode && "sensitive-amount")}>
            {formatAmount(availableBudget)}
          </span>
        </div>
        {newCategoriesToCreate.length > 0 && (
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between text-sm mb-2">
            <span className="text-muted-foreground">{t('budgetNeededForNewCategories')}</span>
            <span className={cn(`font-mono ${hasInsufficientBudget ? 'text-destructive' : 'text-success'}`, isPrivateMode && "sensitive-amount")}>
              {formatAmount(totalBudgetNeeded)}
            </span>
          </div>
        )}
        {hasInsufficientBudget && (
          <div className="flex items-center gap-2 mt-3 text-destructive text-sm">
            <AlertCircle className="h-4 w-4" />
            <span>{t('insufficientBudget')}</span>
          </div>
        )}
      </div>
      
      {/* Missing Categories Section */}
      {reviewMissingCategories.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-warning">
            <AlertTriangle className="h-4 w-4" />
            <span className="font-medium">{t('newCategoriesFound')}</span>
          </div>
          <div className="text-sm text-muted-foreground mb-4">
            {t("aiSuggestedCategoriesHint")}
          </div>
          {reviewMissingCategories.map((missingCategory, index) => {
            const isSelected = newCategoriesToCreate.some(cat => cat.name === missingCategory.name);
            const budgetAmount = budgetInputs[missingCategory.name] || 0;
            
            return (
              <div 
                key={index}
                className={`p-3 sm:p-4 border rounded-lg transition-all duration-200 ${
                  isSelected 
                    ? 'border-warning/50 bg-warning/10' 
                    : 'border-warning/30 bg-warning/5'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <span className="font-medium text-warning">{missingCategory.name}</span>
                    <div className="text-xs text-muted-foreground">
                      {missingCategory.transactions.length} {t("transactionsWord")} • {t("totalLabel")}:{" "}
                      <span className={cn(isPrivateMode && "sensitive-amount")}>
                        {formatAmount(missingCategory.totalAmount)}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleCategoryToggle(missingCategory.name)}
                    className={`w-full sm:w-auto shrink-0 ${
                      isSelected 
                        ? "accent-fill border-0 shadow-md" 
                        : "bg-secondary text-secondary-foreground border-0 hover:bg-secondary/80"
                    } transition-all duration-200`}
                  >
                    {isSelected ? t('willCreate') : t('addCategory')}
                  </Button>
                </div>
                
                {isSelected && (
                  <div className="space-y-2">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <Label htmlFor={`budget-${index}`} className="text-sm text-muted-foreground shrink-0">
                        {t("budgetAllocation")}
                      </Label>
                      <div className="relative w-full sm:w-auto">
                        <Icon size={16} className="absolute left-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id={`budget-${index}`}
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="0.01"
                          value={budgetAmount}
                          onChange={(e) => handleBudgetChange(missingCategory.name, parseDecimalInput(e.target.value))}
                          className="pl-8 w-full sm:w-32"
                          placeholder="0.00"
                        />
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {t("recommendedLabel")}:{" "}
                      <span className={cn(isPrivateMode && "sensitive-amount")}>
                        {formatAmount(missingCategory.totalAmount)}
                      </span>{" "}
                      {t("basedOnTransactionTotal")}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      
      {/* Transactions Section */}
      <div className="space-y-4">
        <div className="text-sm font-medium text-foreground mb-3">{t('transactionsToSave')}</div>
        {reviewTransactions.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noTransactionsToReview")}</p>
        ) : (
        reviewTransactions.map((transaction, index) => {
          const currentCategory = categoryChanges[index] || transaction.category;
          const isMissingCategory = !availableCategories.some(
            (cat) => cat.name.toLowerCase() === currentCategory.toLowerCase()
          );
          
          return (
            <div 
              key={index} 
              className={`p-3 sm:p-4 border rounded-lg transition-colors ${
                isMissingCategory ? 'border-warning/50 bg-warning/5' : ''
              }`}
            >
              <div className="flex flex-col gap-3 mb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="font-medium min-w-0 flex-1 break-words">{transaction.description}</div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Badge variant={transaction.type === "expense" ? "destructive" : "default"}>
                      {transaction.type}
                    </Badge>
                    <span className="font-mono font-medium whitespace-nowrap">
                      <span className={cn(isPrivateMode && "sensitive-amount")}>
                        {formatAmount(transaction.amount)}
                      </span>
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveTransaction(index)}
                      className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                      aria-label={t("removeTransaction")}
                      title={t("removeTransaction")}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="text-sm text-muted-foreground space-y-2">
                  <span className="block">{t('category')}:</span>
                  <Select value={currentCategory} onValueChange={(value) => handleCategoryChange(index, value)}>
                    <SelectTrigger className="w-full h-11 text-sm sm:h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {availableCategories.map((cat) => (
                        <SelectItem key={cat._id} value={cat.name}>
                          {cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {isMissingCategory && (
                    <Badge variant="outline" className="text-warning border-warning w-fit">
                      {t("newCategoryBadge")}
                    </Badge>
                  )}
                </div>
              </div>
              
              {/* Category Suggestions */}
              {transaction.suggestedCategories && transaction.suggestedCategories.length > 0 && (
                <div className="text-xs text-muted-foreground mt-2">
                  <span>{t('betterCategoryOptions')} </span>
                  {transaction.suggestedCategories
                    .filter(suggestion => availableCategories.some(cat => cat.name === suggestion))
                    .map((suggestion, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          handleCategoryChange(index, suggestion);
                        }}
                        className="font-medium text-primary underline-offset-2 hover:underline mr-2"
                      >
                        {suggestion}
                      </button>
                    ))}
                </div>
              )}
              
              {/* Fallback: Show all available categories as suggestions if no AI suggestions match */}
              {(!transaction.suggestedCategories || 
                transaction.suggestedCategories.filter(suggestion => 
                  availableCategories.some(cat => cat.name === suggestion)
                ).length === 0) && (
                <div className="text-xs text-muted-foreground mt-2">
                  <span>{t('availableCategories')} </span>
                  {availableCategories
                    .filter(cat => cat.name !== currentCategory) // Don't suggest current category
                    .map((cat, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          handleCategoryChange(index, cat.name);
                        }}
                        className="font-medium text-primary underline-offset-2 hover:underline mr-2"
                      >
                        {cat.name}
                      </button>
                    ))}
                </div>
              )}
            </div>
          );
        })
        )}
      </div>
      </div>
      
      <KeyboardAwareSticky className="flex shrink-0 flex-col gap-2 border-t border-border bg-background pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex-row sm:gap-3 sm:pb-0 sm:pt-4">
        <Button
          onClick={() => {
            triggerHaptic("medium");
            handleConfirm();
          }}
          disabled={isSaving || hasInsufficientBudget || reviewTransactions.length === 0}
          className={`min-h-[44px] w-full touch-manipulation active:scale-[0.98] sm:min-h-[40px] sm:flex-1 ${
            hasInsufficientBudget 
              ? "bg-destructive text-destructive-foreground opacity-50 cursor-not-allowed" 
              : "accent-fill hover:bg-accent/90 font-semibold shadow-lg hover:shadow-xl"
          } transition-all border-0`}
        >
          {isSaving ? t("savingEllipsis") : `${t("saveTransactionsButton")}${newCategoriesToCreate.length > 0 ? ` ${t("andCreateCategories")} (${newCategoriesToCreate.length})` : ''}`}
        </Button>
        <Button
          variant="outline"
          onClick={onCancel}
          disabled={isSaving}
          className="min-h-[44px] w-full touch-manipulation active:scale-[0.98] sm:min-h-[40px] sm:w-auto bg-secondary text-secondary-foreground border-0 hover:bg-secondary/80 transition-all"
        >
          {t('cancel')}
        </Button>
      </KeyboardAwareSticky>
    </div>
  );
};

export const AITransactionInput = ({ budgetId }: { budgetId: string }) => {
  const { t } = useTranslation();
  const { formatAmount } = useFormatMoney();
  const [isOpen, setIsOpen] = useState(false);
  const [showVoiceUpgradeDialog, setShowVoiceUpgradeDialog] = useState(false);
  const [showParseErrorSheet, setShowParseErrorSheet] = useState(false);
  const [inputError, setInputError] = useState<AiInputError | null>(null);
  const [description, setDescription] = useState("");
  const [parsedTransactions, setParsedTransactions] = useState<ParsedTransaction[]>([]);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [availableBudget, setAvailableBudget] = useState(0);
  const [isParsing, setIsParsing] = useState(false);
  const [parsingMode, setParsingMode] = useState<"text" | "image" | "voice">("text");
  const [isSaving, setIsSaving] = useState(false);
  const [currentStep, setCurrentStep] = useState<"analyzing" | "parsing" | "matching" | "complete">("analyzing");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const {
    isRecording,
    recordingDuration,
    audioBase64,
    audioUrl,
    audioDuration,
    errorCode: voiceErrorCode,
    startRecording,
    stopRecording,
    cancelRecording,
    clearAudio,
  } = useVoiceRecorder();

  const userId = useUserId();
  const queryClient = useQueryClient();
  const { hasFeatureAccess } = useFeatureFlags();
  const canUseVoiceInput = hasFeatureAccess("transactionVoiceInput");

  const clearInputError = () => {
    setInputError(null);
    setShowParseErrorSheet(false);
  };

  const reportInputError = (
    title: string,
    description: string,
    { openSheet = false }: { openSheet?: boolean } = {}
  ) => {
    const nextError = { title, description };
    setInputError(nextError);
    setShowParseErrorSheet(openSheet);
    toast.error(title, { description });
    triggerHaptic("error");
  };

  // Fetch categories for this budget
  const { data: categories, isLoading: isLoadingCategories, refetch: refetchCategories } = useCategoriesByBudget(budgetId);
  const { data: budget, isLoading: isLoadingBudget, refetch: refetchBudget } = useBudget(budgetId);



  // Force refetch categories when component mounts or budgetId changes
  React.useEffect(() => {
    if (budgetId && refetchCategories) {
      refetchCategories();
    }
  }, [budgetId, refetchCategories]);

  // Use React Query to get budget data
  const { data: budgetData } = useBudget(budgetId);
  
  React.useEffect(() => {
    if (budgetData) {
      setAvailableBudget(budgetData.totalAvailable || 0);
    }
  }, [budgetData]);

  React.useEffect(() => {
    if (!voiceErrorCode) return;

    const messageByCode: Record<VoiceRecorderErrorCode, string> = {
      unsupported: t("voiceNotSupported"),
      permission_denied: t("voicePermissionDenied"),
      not_found: t("voiceMicNotFound"),
      recording_failed: t("voiceRecordingFailed"),
    };

    reportInputError(t("error"), messageByCode[voiceErrorCode], { openSheet: true });
  }, [voiceErrorCode, t]);

  const parseTransactions = useMutation({
    mutationFn: async (payload: {
      description: string;
      imageBase64: string | null;
      audioBase64: string | null;
    }) => {
      const categoryNames = (categories || []).map((cat: any) => cat.name);
      
      const response = await fetch('/api/transactions/ai-parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: payload.description,
          imageBase64: payload.imageBase64,
          audioBase64: payload.audioBase64,
          userId: userId?.data,
          budgetId,
          categories: categoryNames // Pass available categories
        }),
      });

      if (!response.ok) {
        let message = t("failedToParseTransactions");
        try {
          const error = await response.json();
          if (typeof error?.error === "string" && error.error.trim()) {
            message = error.error;
          }
        } catch {
          // Keep the localized fallback when the body is not JSON.
        }
        throw new AiParseRequestError(message, response.status);
      }

      const result = await response.json();
      return result;
    },
  });

  const createCategory = useMutation({
    mutationFn: async (categoryData: { name: string; budgeted: number }) => {
      const response = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: categoryData.name,
          budgeted: categoryData.budgeted,
          budget: budgetId,
          sectionName: "General" // Default section
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to create category');
      }

      return response.json();
    },
  });

  const saveExpense = useMutation({
          mutationFn: async (transaction: ParsedTransaction) => {
        // Find matching category from our loaded categories
        const matchingCategory = (categories || []).find((cat: any) => 
          cat.name.toLowerCase() === transaction.category.toLowerCase()
        );
      
      if (!matchingCategory) {
        throw new Error(`Category "${transaction.category}" not found in budget`);
      }

      // Save the expense
      const response = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user: userId?.data, // Extract the actual user ID string
          budget: budgetId,
          categoryId: matchingCategory._id,
          amount: transaction.amount,
          description: transaction.description,
          type: transaction.type,
          date: new Date().toISOString()
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to save expense');
      }

      return response.json();
    },
  });

  const processImageFile = (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      reportInputError(t("error"), t("imageTooLarge"), { openSheet: true });
      return;
    }

    clearInputError();
    setImageFile(file);
    
    // Compress and convert to base64
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        
        // Max dimension
        const MAX_SIZE = 1024;
        if (width > height && width > MAX_SIZE) {
          height = Math.round((height * MAX_SIZE) / width);
          width = MAX_SIZE;
        } else if (height > MAX_SIZE) {
          width = Math.round((width * MAX_SIZE) / height);
          height = MAX_SIZE;
        }
        
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
          setImageBase64(dataUrl);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    processImageFile(file);
    
    // Clear the input so the same file can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData.items;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault(); // Prevent pasting the image name as text
          processImageFile(file);
          break; // Process only the first image
        }
      }
    }
  };

  const removeImage = () => {
    setImageFile(null);
    setImageBase64(null);
    clearInputError();
  };

  const handleParse = async () => {
    if (description.length > 500) {
      reportInputError(t("error"), t("descriptionTooLong"), { openSheet: true });
      return;
    }

    // Check if categories are loaded
    if (categories?.length === 0) {
      reportInputError(t("error"), t("noCategoriesSetup"), { openSheet: true });
      return;
    }

    if (!userId?.data) {
      reportInputError(t("error"), t("mustBeSignedIn"), { openSheet: true });
      return;
    }

    if (!budgetId) {
      reportInputError(t("error"), t("noBudgetSelected"), { openSheet: true });
      return;
    }

    let effectiveAudioBase64 = audioBase64;
    if (isRecording) {
      if (!canUseVoiceInput) {
        cancelRecording();
        setShowVoiceUpgradeDialog(true);
        return;
      }
      const recorded = await stopRecording();
      effectiveAudioBase64 = recorded?.base64 ?? null;
    }

    if (effectiveAudioBase64 && !canUseVoiceInput) {
      clearAudio();
      setShowVoiceUpgradeDialog(true);
      return;
    }

    // Input validation
    if (!description.trim() && !imageBase64 && !effectiveAudioBase64) {
      reportInputError(t("error"), t("enterDescriptionImageOrVoice"), { openSheet: true });
      return;
    }

    if (!imageBase64 && !effectiveAudioBase64 && !/\d/.test(description)) {
      reportInputError(t("missingAmount"), t("missingAmountDesc"), { openSheet: true });
      return;
    }

    clearInputError();
    setParsingMode(effectiveAudioBase64 ? "voice" : imageBase64 ? "image" : "text");
    setIsParsing(true);
    setCurrentStep("analyzing");

    const parsingTimer = setTimeout(() => setCurrentStep("parsing"), 450);
    const matchingTimer = setTimeout(() => setCurrentStep("matching"), 1100);

    try {
      const result = await parseTransactions.mutateAsync({
        description,
        imageBase64,
        audioBase64: effectiveAudioBase64,
      });

      if (!result.transactions || result.transactions.length === 0) {
        reportInputError(t("aiNoTransactionsFound"), t("tryDescribingClearly"), {
          openSheet: true,
        });
        return;
      }

      // Validate parsed transactions
      const validTransactions = result.transactions.filter((transaction: ParsedTransaction) => {
        if (!transaction.description || !transaction.amount || !transaction.type || !transaction.category) {
          return false;
        }
        if (transaction.amount <= 0) {
          return false;
        }
        if (!['expense', 'income'].includes(transaction.type)) {
          return false;
        }
        return true;
      });

      if (validTransactions.length === 0) {
        reportInputError(t("invalidTransactions"), t("couldNotParseValid"), {
          openSheet: true,
        });
        return;
      }

      setCurrentStep("complete");
      setTranscript(typeof result.transcript === "string" && result.transcript.trim() ? result.transcript.trim() : null);
      setParsedTransactions(validTransactions);
      clearInputError();
      setIsOpen(true);
      
    } catch (error) {
      console.error("Failed to parse transactions:", error);
      let errorMessage = t("failedToParseTransactions");
      const status = error instanceof AiParseRequestError ? error.status : undefined;
      const rawMessage = error instanceof Error ? error.message.toLowerCase() : "";

      if (status === 429 || rawMessage.includes("rate limit") || rawMessage.includes("too many")) {
        errorMessage = t("tooManyRequests");
      } else if (status === 401 || status === 403 || rawMessage.includes("401") || rawMessage.includes("auth")) {
        errorMessage = t("authError");
      } else if (
        (status !== undefined && status >= 500) ||
        rawMessage.includes("500") ||
        rawMessage.includes("server")
      ) {
        errorMessage = t("serverError");
      } else if (rawMessage.includes("network") || rawMessage.includes("fetch")) {
        errorMessage = t("networkError");
      } else if (error instanceof Error && error.message.trim()) {
        errorMessage = error.message;
      }

      reportInputError(t("error"), errorMessage, { openSheet: true });
    } finally {
      clearTimeout(parsingTimer);
      clearTimeout(matchingTimer);
      setIsParsing(false);
    }
  };

  const handleConfirm = async (transactions: ParsedTransaction[], newCategoriesToCreate: CategoryBudget[]) => {
    if (transactions.length === 0) {
      toast.error(t("error"), { description: t("noTransactionsToSave") });
      return;
    }

    // Check if we have sufficient budget
    const totalBudgetNeeded = newCategoriesToCreate.reduce((sum, cat) => sum + cat.budgeted, 0);
    if (totalBudgetNeeded > availableBudget) {
      toast.error(t("insufficientBudgetTitle"), {
        description: `${t("insufficientBudgetDesc")} (${formatAmount(totalBudgetNeeded)} > ${formatAmount(availableBudget)})`,
      });
      return;
    }

    setIsSaving(true);
    try {
      // Step 1: Create new categories if needed
      const createdCategories = new Map<string, any>();
      
      if (newCategoriesToCreate.length > 0) {
        toast.message(t("creatingCategories"), {
          description: t("creatingCategoriesDesc"),
        });

        for (const categoryData of newCategoriesToCreate) {
          try {
            const newCategory = await createCategory.mutateAsync(categoryData);
            createdCategories.set(categoryData.name.toLowerCase(), newCategory);
          } catch (error) {
            console.error(`Failed to create category ${categoryData.name}:`, error);
            toast.error(t("error"), {
              description: `${t("failedToCreateCategory")}: "${categoryData.name}"`,
            });
            return;
          }
        }

        // Reload categories to include the new ones
        await refetchCategories();
        // Reload budget to get updated available amount
        await refetchBudget();
      }

      // Step 2: Save all transactions
      const results = await Promise.allSettled(
        transactions.map(async (transaction) => {
                      // Find matching category (existing or newly created)
            let matchingCategory = (categories || []).find((cat: any) => 
              cat.name.toLowerCase() === transaction.category.toLowerCase()
            );
          
          // If not found in existing categories, check newly created ones
          if (!matchingCategory) {
            matchingCategory = createdCategories.get(transaction.category.toLowerCase());
          }
          
          if (!matchingCategory) {
            throw new Error(`Category "${transaction.category}" not found`);
          }

          // Save the expense
          const response = await fetch('/api/expenses', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              user: userId?.data,
              budget: budgetId,
              categoryId: matchingCategory._id,
              amount: transaction.amount,
              description: transaction.description,
              type: transaction.type,
              date: new Date().toISOString()
            }),
          });

          if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to save expense');
          }

          return response.json();
        })
      );
      
      const successful = results.filter(result => result.status === 'fulfilled').length;
      const failed = results.filter(result => result.status === 'rejected').length;
      
      if (successful > 0) {
        triggerHaptic("success");
        toast.success(t("success"), {
          description: `${successful} ${t("transactionsSaved")}${failed > 0 ? `, ${failed} ${t("transactionsFailed")}` : ''}${newCategoriesToCreate.length > 0 ? `, ${newCategoriesToCreate.length} ${t("categoriesCreated")}` : ''}`,
        });
      } else {
        triggerHaptic("error");
        toast.error(t("error"), { description: t("failedToSaveAny") });
        return;
      }
      
      // Reset form
      setDescription("");
      setImageFile(null);
      setImageBase64(null);
      clearAudio();
      setTranscript(null);
      setParsedTransactions([]);
      clearInputError();
      setIsOpen(false);
      
      // Refresh data
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      queryClient.invalidateQueries({ queryKey: ['streak'] });
      
    } catch (error) {
      console.error("Failed to save transactions:", error);
      
      let errorMessage = t("failedToSaveTransactions");
      if (error instanceof Error) {
        if (error.message.includes("network")) {
          errorMessage = t("networkError");
        } else if (error.message.includes("401")) {
          errorMessage = t("authError");
        } else if (error.message.includes("500")) {
          errorMessage = t("serverError");
        } else if (error.message.includes("category")) {
          errorMessage = t("categoryNotFoundCheck");
        } else {
          errorMessage = error.message;
        }
      }
      
      triggerHaptic("error");
      toast.error(t("error"), { description: errorMessage });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setDescription("");
    setImageFile(null);
    setImageBase64(null);
    cancelRecording();
    clearAudio();
    setTranscript(null);
    setParsedTransactions([]);
    clearInputError();
    setIsOpen(false);
  };

  const handleToggleRecording = () => {
    if (!canUseVoiceInput) {
      setShowVoiceUpgradeDialog(true);
      return;
    }

    if (isRecording) {
      void stopRecording();
    } else {
      void startRecording();
    }
  };

  const hasAnyInput = Boolean(
    description.trim() || imageBase64 || audioBase64 || isRecording
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleParse();
    }
  };

  return (
    <>
      <AITransactionLoading isProcessing={isParsing} currentStep={currentStep} inputMode={parsingMode} />
      
      {/* Command bar */}
      <div className="group relative mb-2 w-full transition-all duration-300">
        <div
          className={`absolute -inset-0.5 rounded-xl blur opacity-20 transition duration-1000 group-hover:opacity-60 group-hover:duration-200 ${
            isParsing ? "animate-pulse ai-gradient-glow-active" : "ai-gradient-glow"
          }`}
        />

        <div className="relative flex flex-col overflow-hidden rounded-xl border border-border/60 bg-card text-card-foreground shadow-lg">
          {isRecording && (
            <div className="w-full border-b border-destructive/30 bg-destructive/10 px-3 py-3 sm:px-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="relative flex h-3 w-3 shrink-0">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-destructive opacity-75" />
                    <span className="relative inline-flex h-3 w-3 rounded-full bg-destructive" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                      <span>{t("voiceListening")}</span>
                      <span className="font-mono text-xs tabular-nums text-muted-foreground">
                        {formatRecordingDuration(recordingDuration)} / {formatRecordingDuration(MAX_VOICE_RECORDING_SECONDS)}
                      </span>
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {t("voiceSpeakPrompt")}
                    </p>
                  </div>
                </div>
                <div className="flex w-full items-center gap-2 sm:w-auto sm:shrink-0">
                  <Button
                    type="button"
                    onClick={() => void handleParse()}
                    disabled={isParsing || isLoadingCategories || categories?.length === 0}
                    className="accent-fill min-h-[44px] flex-1 touch-manipulation gap-1.5 px-4 font-semibold shadow-sm sm:min-h-[36px] sm:flex-initial"
                  >
                    <Sparkles className="h-4 w-4 shrink-0" />
                    <span>{t("doneAndAnalyze")}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => void stopRecording()}
                    className="min-h-[44px] min-w-[44px] shrink-0 touch-manipulation border-destructive/40 text-destructive hover:bg-destructive/10 sm:min-h-[36px] sm:min-w-[36px]"
                    title={t("stopVoiceRecording")}
                    aria-label={t("stopVoiceRecording")}
                  >
                    <Square className="h-4 w-4 fill-current" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={cancelRecording}
                    className="min-h-[44px] min-w-[44px] shrink-0 touch-manipulation text-muted-foreground hover:text-foreground sm:min-h-[36px] sm:min-w-[36px]"
                    title={t("cancelVoiceRecording")}
                    aria-label={t("cancelVoiceRecording")}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}

          {!isRecording && audioBase64 && (
            <div className="relative w-full border-b border-border/30 bg-muted/30 p-3">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border/50 bg-accent/20 text-foreground">
                    <Volume2 className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1 text-sm text-muted-foreground">
                    <p className="truncate font-medium text-foreground">
                      {t("voiceRecordingLabel")} ({formatRecordingDuration(audioDuration)})
                    </p>
                    <p className="text-xs">{t("readyForAI")}</p>
                  </div>
                </div>
                <div className="flex w-full items-center gap-2 sm:w-auto">
                  {audioUrl && (
                    <audio
                      controls
                      src={audioUrl}
                      className="h-10 min-w-0 flex-1 sm:h-8 sm:w-[240px]"
                    />
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={clearAudio}
                    className="min-h-[44px] min-w-[44px] shrink-0 touch-manipulation rounded-full text-muted-foreground hover:text-destructive sm:min-h-[36px] sm:min-w-[36px]"
                    title={t("removeVoiceRecording")}
                    aria-label={t("removeVoiceRecording")}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}

          {imageBase64 && (
            <div className="relative w-full border-b border-border/30 bg-muted/30 p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="relative h-14 w-14 flex-shrink-0 overflow-hidden rounded-lg border border-border/50 shadow-sm sm:h-16 sm:w-16">
                    <img
                      src={imageBase64}
                      alt="Receipt preview"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 text-sm text-muted-foreground">
                    <p className="truncate font-medium text-foreground">
                      {imageFile?.name || t("pastedImage")}
                    </p>
                    <p className="text-xs">{t("readyForAI")}</p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={removeImage}
                  className="min-h-[44px] min-w-[44px] shrink-0 touch-manipulation rounded-full text-muted-foreground hover:text-destructive sm:min-h-[36px] sm:min-w-[36px]"
                  aria-label="Remove image"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          <div className="hidden sm:block px-4 pt-3 pb-1 border-b border-border/20">
            <QuickPresetChips
              categories={categories || []}
              onSelectPreset={(preset) => {
                setDescription(`${preset.description} ${preset.amount}`);
              }}
            />
          </div>

          <div className="flex items-start sm:items-center gap-2.5 px-3.5 py-3 sm:gap-3 sm:px-4 sm:py-3">
            <Sparkles
              className={`mt-2 sm:mt-0 h-5 w-5 flex-shrink-0 text-success ${
                isParsing ? "animate-spin ai-gradient-text" : ""
              }`}
            />
            <Textarea
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (inputError) clearInputError();
              }}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              disabled={
                isParsing || isLoadingCategories || categories?.length === 0
              }
              placeholder={
                imageBase64 || audioBase64 ? t("addOptionalDescription") : t("aiExample")
              }
              aria-invalid={Boolean(inputError)}
              aria-describedby={inputError ? "ai-transaction-input-error" : undefined}
              className={cn(
                "min-h-[104px] sm:min-h-[44px] max-h-[180px] w-full flex-1 resize-none border-0 bg-transparent px-0 py-1.5 text-base shadow-none placeholder:text-sm placeholder:text-muted-foreground/60 focus-visible:ring-0 focus-visible:ring-offset-0",
                inputError && "text-destructive"
              )}
              rows={3}
              style={{ fieldSizing: "content" } as React.CSSProperties}
            />
            {description && !isParsing && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => {
                  setDescription("");
                  clearInputError();
                }}
                className="btn-compact mt-1 sm:mt-0 min-h-[36px] min-w-[36px] shrink-0 touch-manipulation rounded-full text-muted-foreground hover:text-foreground sm:min-h-[34px] sm:min-w-[34px]"
                aria-label="Clear description"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>

          {inputError && (
            <div
              id="ai-transaction-input-error"
              role="alert"
              className="flex items-start gap-2 border-t border-destructive/30 bg-destructive/10 px-3.5 py-2.5 sm:px-4"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-destructive">{inputError.title}</p>
                <p className="text-xs text-destructive/90">{inputError.description}</p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={clearInputError}
                className="min-h-[32px] min-w-[32px] shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                aria-label={t("gotIt")}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          )}

          {!isRecording && (
            <KeyboardAwareSticky
              stickyOnMobile
              className="flex flex-col gap-2.5 border-t border-border/30 bg-muted/20 p-3 sm:static sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4 sm:py-2.5"
            >
              <div className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:flex-1 sm:items-center sm:gap-1.5">
                <input
                  type="file"
                  accept="image/jpeg, image/png, image/webp"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={handleImageUpload}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[52px] w-full touch-manipulation gap-2 rounded-xl border-border/70 bg-background/80 px-3 text-sm font-medium text-foreground transition-all active:scale-[0.98] hover:bg-muted sm:min-h-[36px] sm:w-auto sm:gap-1.5 sm:rounded-full sm:border-transparent sm:bg-transparent sm:px-2.5 sm:text-xs sm:text-muted-foreground sm:hover:text-foreground"
                  disabled={isParsing}
                  title={t("uploadReceiptImage")}
                  aria-label={t("uploadReceiptImage")}
                >
                  <ImageIcon className="h-5 w-5 shrink-0" />
                  <span className="sm:hidden">{t("photoShort")}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleToggleRecording}
                  className={cn(
                    "min-h-[52px] w-full touch-manipulation gap-2 rounded-xl px-3 text-sm font-medium transition-all active:scale-[0.98] sm:min-h-[36px] sm:w-auto sm:gap-1.5 sm:rounded-full sm:px-3.5 sm:text-xs",
                    canUseVoiceInput
                      ? "border-border/70 bg-background/80 text-foreground hover:bg-accent hover:text-accent-foreground sm:bg-transparent"
                      : "border-border/60 bg-background/40 text-muted-foreground hover:text-foreground sm:bg-transparent"
                  )}
                  disabled={isParsing || (canUseVoiceInput && (isLoadingCategories || categories?.length === 0))}
                  title={
                    !canUseVoiceInput
                      ? t("paidProRequiredVoice")
                      : t("recordVoiceExpense")
                  }
                  aria-label={
                    !canUseVoiceInput
                      ? t("paidProRequiredVoice")
                      : t("recordVoiceExpense")
                  }
                >
                  <Mic className="h-5 w-5 shrink-0 sm:h-4 sm:w-4" />
                  <span>{t("voiceShort")}</span>
                  {!canUseVoiceInput && (
                    <Crown className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                  )}
                </Button>
                <span className="ml-1 hidden items-center gap-1 text-xs text-muted-foreground sm:flex">
                  <Zap className="h-3 w-3" />
                  {(t as (key: string) => string)("pressEnterMagic")}
                </span>
              </div>

              <Button
                onClick={() => {
                  triggerHaptic("medium");
                  void handleParse();
                }}
                disabled={
                  !hasAnyInput ||
                  isParsing ||
                  isLoadingCategories ||
                  categories?.length === 0
                }
                className={`min-h-[48px] w-full shrink-0 touch-manipulation rounded-xl px-4 transition-all duration-200 active:scale-[0.98] sm:min-h-[36px] sm:w-auto sm:rounded-lg sm:px-5 ${
                  !hasAnyInput
                    ? "bg-secondary text-secondary-foreground"
                    : "accent-fill shadow-sm hover:bg-accent/90 hover:shadow-md"
                }`}
              >
                {isParsing ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-b-2 border-accent-foreground" />
                ) : (
                  <span className="text-sm font-semibold">
                    {t("transformWithAI")}
                  </span>
                )}
              </Button>
            </KeyboardAwareSticky>
          )}

          {categories?.length === 0 && !isLoadingCategories && (
            <div className="border-t border-border/20 px-4 py-2">
              <span className="text-xs font-medium text-destructive/80">
                {(t as (key: string) => string)("categoriesSetupRequired")}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Mobile: Quick presets below the focused hero input */}
      <div className="mt-3 sm:hidden">
        <QuickPresetChips
          categories={categories || []}
          onSelectPreset={(preset) => {
            setDescription(`${preset.description} ${preset.amount}`);
          }}
        />
      </div>

      <AppBottomSheet
        open={isOpen}
        onOpenChange={setIsOpen}
        hideHandle
        contentClassName="gap-0 overflow-hidden border-accent/20 sm:max-w-4xl sm:p-0"
      >
        <AppBottomSheetHeader className="shrink-0 space-y-1.5 border-b border-border/60 pb-3 text-left">
          <AppBottomSheetTitle className="flex items-center gap-2 text-base leading-snug sm:text-xl">
            <Sparkles className="h-5 w-5 shrink-0 text-success" /> {t("reviewTransactions")}
          </AppBottomSheetTitle>
          <AppBottomSheetDescription className="text-left text-sm">
            {t("reviewParsedTransactions")}
          </AppBottomSheetDescription>
        </AppBottomSheetHeader>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <TransactionPreview
            transactions={parsedTransactions}
            transcript={transcript}
            availableBudget={availableBudget}
            availableCategories={categories || []}
            onConfirm={handleConfirm}
            onCancel={handleCancel}
            isSaving={isSaving}
          />
        </div>
      </AppBottomSheet>

      <AppBottomSheet
        open={showVoiceUpgradeDialog}
        onOpenChange={setShowVoiceUpgradeDialog}
        contentClassName="sm:max-w-md"
      >
        <AppBottomSheetHeader className="sr-only">
          <AppBottomSheetTitle>{t("proFeature")}</AppBottomSheetTitle>
          <AppBottomSheetDescription>{t("paidProRequiredVoice")}</AppBottomSheetDescription>
        </AppBottomSheetHeader>
        <div className="pb-2 pt-1">
          <UpgradeToProCTA feature="transactionVoiceInput" className="border-0 shadow-none" />
        </div>
      </AppBottomSheet>

      <AppBottomSheet
        open={showParseErrorSheet && Boolean(inputError)}
        onOpenChange={(open) => {
          if (!open) {
            setShowParseErrorSheet(false);
          }
        }}
        contentClassName="sm:max-w-md"
      >
        <AppBottomSheetHeader className="space-y-2 text-left">
          <AppBottomSheetTitle className="flex items-center gap-2 text-base sm:text-lg">
            <AlertCircle className="h-5 w-5 shrink-0 text-destructive" />
            {inputError?.title || t("error")}
          </AppBottomSheetTitle>
          <AppBottomSheetDescription className="text-left text-sm text-muted-foreground">
            {inputError?.description}
          </AppBottomSheetDescription>
        </AppBottomSheetHeader>
        <div className="rounded-lg border border-border/60 bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground">
          {t("aiInputFormatHint")}
        </div>
        <AppBottomSheetFooter className="gap-2 sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px] w-full touch-manipulation sm:w-auto"
            onClick={() => setShowParseErrorSheet(false)}
          >
            {t("gotIt")}
          </Button>
          <Button
            type="button"
            className="accent-fill min-h-[44px] w-full touch-manipulation font-semibold sm:w-auto"
            onClick={() => setShowParseErrorSheet(false)}
          >
            {t("aiInputFixAndRetry")}
          </Button>
        </AppBottomSheetFooter>
      </AppBottomSheet>
    </>
  );
}; 