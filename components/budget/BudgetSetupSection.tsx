"use client";

import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, Sparkles, Zap } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { parseDecimalInput } from "@/lib/utils/formatMoney";
import { useFormatMoney } from "@/lib/hooks/useFormatMoney";
import { toast } from "sonner";
import { currencies, type Currency, useCurrentCurrency, useCurrentDecimalSeparator } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { useSession } from "next-auth/react";
import { useTranslation } from "@/lib/i18n";
import {
  useUserId,
  useCreateBudget,
  useCreateCategory,
  useUpdateCategory,
  useReorderCategories,
  useDeleteCategory,
  useUpdateBudget,
  useDeleteBudget,
  useSavingsCategoryFeatureEnabled,
} from "@/lib/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { useAIBudgetCreation } from "@/lib/hooks/useAIBudgetCreation";
import { LoadingButton } from "@/components/ui/loading-skeleton";
import { useExpenses } from "@/lib/hooks/useExpenseQueries";
import type { Budget } from "@/lib/api";
import { budgetApi } from "@/lib/api";
import { budgetKeys } from "@/lib/hooks/useBudgetQueries";
import { categoryKeys } from "@/lib/hooks/useCategoryQueries";
import BudgetCategoryItem from "./BudgetCategoryItem";
import { MonthlyBudgetSliderCard } from "./MonthlyBudgetSliderCard";
import NewCategoryForm from "./NewCategoryForm";
import { SavingsCategoryPrompt } from "./SavingsCategoryPrompt";
import { StarterBudgetTemplates } from "@/components/onboarding/StarterBudgetTemplates";
import { hasDuplicateName } from "@/lib/utils/normalizeName";
import { AILoading } from "@/components/ui/ai-loading";
import { useFeatureFlags as usePlanFeatureFlags } from "@/lib/hooks/useFeatureFlags";
import { useFeatureFlags as useRemoteFeatureFlags } from "@/hooks/useFeatureFlags";
import { useIsMobileChrome } from "@/hooks/useMediaQuery";
import {
  AppBottomSheet,
  AppBottomSheetDescription,
  AppBottomSheetHeader,
  AppBottomSheetTitle,
} from "@/components/ui/app-bottom-sheet";
import { UpgradeToProCTA } from "@/components/UpgradeToProCTA";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { DragDropContext, Droppable, Draggable, DropResult } from "@hello-pangea/dnd";
import type { CategoryType } from "@/lib/api";
import { AI_ADVISOR_REMOTE_FLAG_KEY } from "@/lib/constants/ai-advisor";
import {
  CATEGORY_TYPE_SAVINGS,
  isLinkedMoneyCategory,
  isSavingsCategory,
  reorderCategories,
  sortCategoriesWithSavingsFirst,
} from "@/lib/constants/category-types";
import { useDebts } from "@/lib/hooks/useDebtQueries";
import { useDebtFeatureEnabled } from "@/lib/hooks/useDebtFeatureEnabled";

interface Category {
  _id?: string;
  id?: string;
  name: string;
  budgeted: number;
  spent: number;
  budgetId: string;
  type?: CategoryType;
  order?: number;
  debtId?: string | null;
}



interface BudgetSetupSectionProps {
  budget: Budget | null;
  categories: Category[];
}

const BudgetSetupSection: React.FC<BudgetSetupSectionProps> = ({
  budget,
  categories,
}) => {

  const { t } = useTranslation();
  const { data: session } = useSession();
  const currentCurrency = useCurrentCurrency();
  const decimalSeparator = useCurrentDecimalSeparator();
  const { formatAmount, isPrivateMode } = useFormatMoney();
  const isMobileChrome = useIsMobileChrome();
  const useNativeModifySheets = isMobileChrome === true;
  const {
    data: userId,
    isLoading: userIdLoading,
    error: userIdError,
  } = useUserId();
  const { data: expenses = [] } = useExpenses(userId || "");

  const queryClient = useQueryClient();
  const planFeatureFlags = usePlanFeatureFlags();
  const remoteFeatureFlags = useRemoteFeatureFlags();
  const isAIFeatureFlagEnabled = remoteFeatureFlags.isFeatureEnabled(AI_ADVISOR_REMOTE_FLAG_KEY);
  const canAccessAIBudgeting = planFeatureFlags.hasFeatureAccess("aiBudgeting");
  const showAIBudgetCreation = isAIFeatureFlagEnabled && canAccessAIBudgeting;
  
  // React Query mutations
  const createBudgetMutation = useCreateBudget();
  const createCategoryMutation = useCreateCategory();
  const updateCategoryMutation = useUpdateCategory();
  const reorderCategoriesMutation = useReorderCategories();
  const deleteCategoryMutation = useDeleteCategory();
  const updateBudgetMutation = useUpdateBudget();
  const deleteBudgetMutation = useDeleteBudget();


  const [isEditingTotal, setIsEditingTotal] = useState(false);
  const [totalBudget, setTotalBudget] = useState("");
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [isEditingCategories, setIsEditingCategories] = useState(false);
  const currency: Currency = currentCurrency; // Use selected currency
  const [newTotal, setNewTotal] = useState("");
  const [newMonth, setNewMonth] = useState("January");
  const [newYear, setNewYear] = useState(new Date().getFullYear());
  
  // AI Budget Creation
  const [aiDescription, setAiDescription] = useState("");
  const { createBudgetFromAI, isProcessing: isAICreating, currentStep } = useAIBudgetCreation();

  // Internal month values stay English; display labels are localized via t()
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  const monthTranslationKeys = [
    "january",
    "february",
    "march",
    "april",
    "may",
    "june",
    "july",
    "august",
    "september",
    "october",
    "november",
    "december",
  ] as const;

  const getMonthLabel = (monthName: string) => {
    const index = months.indexOf(monthName);
    return index >= 0 ? t(monthTranslationKeys[index]) : monthName;
  };

  // Convert month name to number
  const getMonthNumber = (monthName: string) => {
    return months.indexOf(monthName) + 1;
  };

  const [showSavingsPrompt, setShowSavingsPrompt] = useState(false);
  const [creatingSavings, setCreatingSavings] = useState(false);
  const savingsFeatureEnabled = useSavingsCategoryFeatureEnabled();
  const debtFeatureEnabled = useDebtFeatureEnabled();
  const { data: debts = [] } = useDebts(debtFeatureEnabled);

  // Calculate spent for each category; pin savings first when feature is on
  const categoriesWithSpentBase = categories.map((category) => {
    const spent = expenses
      .filter((exp) => exp.categoryId === (category._id || category.id))
      .reduce((sum, exp) => {
        if (exp.type === "expense") return sum + exp.amount;
        if (exp.type === "income") return sum - exp.amount;
        return sum;
      }, 0);
    if (isLinkedMoneyCategory(category.type) && category.debtId) {
      const linkedDebt = debts.find((debt) => debt._id === category.debtId);
      if (linkedDebt) {
        return {
          ...category,
          spent: linkedDebt.paidAmount,
          budgeted: linkedDebt.originalAmount,
        };
      }
    }
    return { ...category, spent };
  });
  const categoriesWithSpent = sortCategoriesWithSavingsFirst(
    categoriesWithSpentBase
  );
  const hasSavingsCategory = categoriesWithSpent.some((c) =>
    isSavingsCategory(c.type)
  );

  // Prompt whenever savings is missing (create, reset, or deleted) — single active budget.
  useEffect(() => {
    if (savingsFeatureEnabled && budget && !hasSavingsCategory) {
      setShowSavingsPrompt(true);
    }
    if (hasSavingsCategory) {
      setShowSavingsPrompt(false);
    }
  }, [savingsFeatureEnabled, budget?._id, hasSavingsCategory]);

  // Calculate total budgeted from categories (this should match database totalBudgeted)
  const calculatedTotalBudgeted = categories.reduce(
    (sum, cat) => sum + cat.budgeted,
    0
  );

  const existingCategoryNames = categories.map((category) => category.name);

  // Category CRUD handlers
  const handleAddCategory = async (
    name: string,
    budgeted: number,
    type: CategoryType = "standard",
    savingsPercent?: number | null
  ) => {
    if (!userId || !budget) return;

    if (hasDuplicateName(name, existingCategoryNames)) {
      toast.error(t("categoryNameAlreadyExists"));
      return;
    }

    try {
      await createCategoryMutation.mutateAsync({
        name,
        budgeted:
          type === CATEGORY_TYPE_SAVINGS ? Math.floor(budgeted) : budgeted,
        budgetId: budget._id,
        userId,
        type,
        savingsPercent:
          type === CATEGORY_TYPE_SAVINGS ? savingsPercent ?? null : null,
      });
      // Budget totals are automatically updated by the API
    } catch (error) {
      console.error("Error adding category:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : t("categoryNameAlreadyExists")
      );
    }
  };

  const handleCreateSavingsFromPrompt = async (payload: {
    budgeted: number;
    savingsPercent: number;
  }) => {
    if (!userId || !budget) return;
    setCreatingSavings(true);
    try {
      await createCategoryMutation.mutateAsync({
        name: t("savingsCategoryDefaultName"),
        budgeted: payload.budgeted,
        budgetId: budget._id,
        userId,
        type: CATEGORY_TYPE_SAVINGS,
        savingsPercent: payload.savingsPercent,
      });
      setShowSavingsPrompt(false);
    } catch (error) {
      console.error("Error creating savings category:", error);
      toast.error(
        error instanceof Error ? error.message : t("savingsAlreadyExists")
      );
    } finally {
      setCreatingSavings(false);
    }
  };

  const handleRemoveCategory = async (categoryId: string) => {
    try {
      const category = categories.find(
        (c) => c._id === categoryId || c.id === categoryId
      );
      if (!category) return;

      await deleteCategoryMutation.mutateAsync(categoryId);
      // Budget totals are automatically updated by the API
    } catch (error) {
      console.error("Error removing category:", error);
    }
  };

  const isCategoryPinned = (category: { type?: string }) =>
    isSavingsCategory(category.type) || isLinkedMoneyCategory(category.type);

  const firstMovableIndex = categoriesWithSpent.findIndex(
    (category) => !isCategoryPinned(category)
  );

  const applyCategoryReorder = async (
    sourceIndex: number,
    destinationIndex: number
  ) => {
    if (!budget || !userId || sourceIndex === destinationIndex) return;

    // Match server contract (`POST /api/categories/reorder` and `GET /api/categories`
    // always pin savings, then receivables, then debts ahead of standard categories).
    const reordered = reorderCategories(
      categoriesWithSpent,
      sourceIndex,
      destinationIndex,
      { pinSavingsFirst: true }
    );
    if (reordered === categoriesWithSpent) return;

    const budgetIdStr = String(budget._id);
    const categoryIds = reordered
      .map((c) => c._id || c.id)
      .filter(Boolean) as string[];
    const listQueryKey = categoryKeys.list(userId);
    const budgetQueryKey = categoryKeys.listByBudget(budgetIdStr);

    const previousCategories =
      queryClient.getQueryData<Category[]>(listQueryKey) ?? categories;
    const previousBudgetCategories =
      queryClient.getQueryData<Category[]>(budgetQueryKey);

    const orderById = new Map(categoryIds.map((id, index) => [id, index]));
    const reorderSubset = (source: Category[]) =>
      categoryIds
        .map((id, index) => {
          const match = source.find((c) => (c._id || c.id) === id);
          return match ? { ...match, order: index } : null;
        })
        .filter(Boolean) as Category[];

    // Preserve categories from other budgets in the shared user list cache.
    const otherBudgetCategories = previousCategories.filter(
      (c) => String(c.budgetId) !== budgetIdStr && !orderById.has(c._id || c.id || "")
    );
    queryClient.setQueryData(listQueryKey, [
      ...otherBudgetCategories,
      ...reorderSubset(previousCategories),
    ]);
    if (previousBudgetCategories) {
      queryClient.setQueryData(
        budgetQueryKey,
        reorderSubset(previousBudgetCategories)
      );
    }

    try {
      await reorderCategoriesMutation.mutateAsync({
        budgetId: budgetIdStr,
        categoryIds,
      });
    } catch (error) {
      console.error("Error reordering categories:", error);
      queryClient.setQueryData(listQueryKey, previousCategories);
      if (previousBudgetCategories) {
        queryClient.setQueryData(budgetQueryKey, previousBudgetCategories);
      }
    }
  };

  const handleDragEnd = async (result: DropResult) => {
    if (!result.destination) return;
    await applyCategoryReorder(result.source.index, result.destination.index);
  };

  const handleUpdateCategory = async (
    categoryId: string,
    name: string,
    budgeted: number
  ) => {
    try {
      const category = categories.find(
        (c) => c._id === categoryId || c.id === categoryId
      );
      if (!category) return;

      if (hasDuplicateName(name, existingCategoryNames, category.name)) {
        toast.error(t("categoryNameAlreadyExists"));
        return;
      }

      await updateCategoryMutation.mutateAsync({
        id: categoryId,
        updates: { name, budgeted },
      });
      // Budget totals are automatically updated by the API
    } catch (error) {
      console.error("Error updating category:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : t("categoryNameAlreadyExists")
      );
    }
  };

  const handleRaiseBudgetFix = async (
    categoryId: string,
    nextBudgeted: number,
    applyToNextBudget: boolean
  ) => {
    const category = categories.find(
      (c) => c._id === categoryId || c.id === categoryId
    );
    if (!category) {
      toast.error(t("coverOverageFailed"));
      return;
    }

    await updateCategoryMutation.mutateAsync({
      id: categoryId,
      updates: { budgeted: nextBudgeted, applyToNextBudget },
    });
  };

  const handleTransferBudget = async (
    plan: {
      sourceId: string;
      targetId: string;
      amount: number;
      sourceNextBudgeted: number;
      targetNextBudgeted: number;
    },
    applyToNextBudget: boolean
  ) => {
    const source = categories.find(
      (c) => c._id === plan.sourceId || c.id === plan.sourceId
    );
    const target = categories.find(
      (c) => c._id === plan.targetId || c.id === plan.targetId
    );
    if (!source || !target) {
      toast.error(t("coverOverageFailed"));
      return;
    }

    // Free budget on the source first, then raise the overspent target.
    await updateCategoryMutation.mutateAsync({
      id: plan.sourceId,
      updates: {
        budgeted: plan.sourceNextBudgeted,
        applyToNextBudget,
      },
    });
    await updateCategoryMutation.mutateAsync({
      id: plan.targetId,
      updates: {
        budgeted: plan.targetNextBudgeted,
        applyToNextBudget,
      },
    });
  };



  // Update total budget
  const handleSaveTotalBudgetAmount = async (amount: number) => {
    if (!budget) return;

    if (isNaN(amount) || amount < 0) {
      toast.error(t("enterValidAmount"));
      return;
    }

    const currentlyBudgeted = budget.totalBudgeted || 0;

    if (amount < currentlyBudgeted) {
      toast.error(t("newTotalCannotBeLess"));
      return;
    }

    const newTotalAvailable = amount - currentlyBudgeted;

    try {
      await updateBudgetMutation.mutateAsync({
        id: budget._id,
        updates: {
          totalBudgeted: currentlyBudgeted, // Keep currently budgeted amount
          totalAvailable: newTotalAvailable, // Adjust available amount
        },
      });

      setIsEditingTotal(false);
      setTotalBudget("");
      toast.success(t("budgetUpdatedSuccess"));
    } catch (error) {
      console.error("Failed to update budget:", error);
      toast.error(t("failedToUpdateBudget"));
    }
  };

  const handleSetTotalBudget = async () => {
    const amount = parseDecimalInput(totalBudget);
    await handleSaveTotalBudgetAmount(amount);
  };



  const handleCreateBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const total = parseDecimalInput(newTotal);
    if (isNaN(total) || total <= 0) {
      toast.error(t("enterValidTotalBudget"));
      return;
    }
    if (!userId) {
      console.error("No userId available:", {
        session,
        userId,
        userIdLoading,
        userIdError,
      });
      toast.error(t("mustBeSignedInToCreateBudget"));
      return;
    }



    // Convert month name to number (1-based)
    const monthNumber = getMonthNumber(newMonth);

    try {
      await createBudgetMutation.mutateAsync({
        month: monthNumber,
        year: newYear,
        totalBudgeted: 0, // Start with 0 budgeted to categories
        totalAvailable: total, // All amount is available to budget
        user: userId,
      });

      
      // Reset form after successful creation
      setNewTotal("");
      setNewMonth("January");
      setNewYear(new Date().getFullYear());
      
      // Force refetch budget data to show the new budget
      queryClient.invalidateQueries({ queryKey: ["budgets"] });
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      if (savingsFeatureEnabled) {
        setShowSavingsPrompt(true);
      }
    } catch (error) {
      console.error("Failed to create budget:", error);
      toast.error(t("failedToCreateBudget"));
    }
  };

  const handleCreateBudgetWithAI = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Edge case: Validate description length
    if (!aiDescription.trim()) {
      toast.error(t("enterBudgetDescription"));
      return;
    }

    if (aiDescription.trim().length < 10) {
      toast.error(t("provideDetailedDescription"));
      return;
    }

    if (!userId) {
      toast.error(t("mustBeSignedInToCreateBudget"));
      return;
    }

    // Edge case: Validate month and year
    const monthNumber = getMonthNumber(newMonth);
    if (monthNumber < 1 || monthNumber > 12) {
      toast.error(t("selectValidMonth"));
      return;
    }

    if (newYear < 2020 || newYear > 2030) {
      toast.error(t("selectValidYear"));
      return;
    }

    try {
      await createBudgetFromAI(aiDescription, monthNumber, newYear);
      
      toast.success(t("budgetCreatedWithAI"));
      setAiDescription("");
      
      // Force refetch budget data to show the new budget
      queryClient.invalidateQueries({ queryKey: ["budgets"] });
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      if (savingsFeatureEnabled) {
        setShowSavingsPrompt(true);
      }
    } catch (error) {
      console.error("Failed to create budget with AI:", error);
      
      // Edge case: Show user-friendly error messages
      if (error instanceof Error) {
        toast.error(error.message);
      } else {
        toast.error(t("failedToCreateBudgetAI"));
      }
    }
  };

  const handleDeleteBudget = async () => {
    if (!budget?._id) return;

    try {
      await deleteBudgetMutation.mutateAsync(budget._id);

    } catch (error) {
      console.error("Failed to delete budget:", error);
      toast.error(t("failedToDeleteBudget"));
    }
  };

  if (!session) return <div>{t('pleaseSignIn')}</div>;

  // Show loading state while fetching userId
  if (userIdLoading) {
    return (
      <Card className="glass-card hover-card max-w-md mx-auto mt-10">
        <CardHeader>
          <CardTitle>{t('loading')}</CardTitle>
          <CardDescription>
            {t('please')} {t('loading').toLowerCase()}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Show error state if userId fetch failed
  if (userIdError) {
    return (
      <Card className="glass-card hover-card max-w-md mx-auto mt-10">
        <CardHeader>
          <CardTitle>{t('error')}</CardTitle>
          <CardDescription>
            {t('technicalDifficulties')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4">
            <p className="text-sm text-muted-foreground">
              Error: {userIdError.message}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Debug: log budget value
  

  // Show create form if no budget
  if (!budget) {
    return (
      <>
        <AILoading isProcessing={isAICreating} currentStep={currentStep} />
        <Card className="glass-card hover-card group ai-card-bg shadow-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-3 text-xl">
            <div className="relative">
              <Sparkles className="h-6 w-6 ai-gradient-text animate-pulse" />
              <div className="absolute -top-1 -right-1 w-2 h-2 ai-gradient rounded-full animate-ping" />
            </div>
            <span className="ai-gradient-text font-bold">
              {t("createYourBudget")}
            </span>
            <Zap className="h-5 w-5 text-success animate-bounce" />
          </CardTitle>
          <CardDescription className="text-base">
            {t("chooseHowToCreate")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="manual" className="w-full">
            <TabsList className={`grid w-full ${isAIFeatureFlagEnabled ? "grid-cols-2" : "grid-cols-1"}`}>
              <TabsTrigger value="manual" className="text-sm font-medium">
                {t("manualSetup")}
              </TabsTrigger>
              {isAIFeatureFlagEnabled && (
                <TabsTrigger value="ai" className="flex items-center gap-2 text-sm font-medium ai-tab-trigger transition-all duration-200">
                  <Sparkles className="h-4 w-4 flex-shrink-0 ai-gradient-text" />
                  {t("aiAssistant")}
                </TabsTrigger>
              )}
            </TabsList>
            
            <TabsContent value="manual" className="space-y-4 mt-4">
              <StarterBudgetTemplates
                onSelectTemplate={(template) => {
                  setNewTotal("1000");
                  toast.success(`Selected ${template.title} template!`);
                }}
              />
              <form onSubmit={handleCreateBudget} className="space-y-4">
            <Input
              type="number"
              inputMode="decimal"
              placeholder={t("totalBudgetPlaceholder")}
              value={newTotal}
              onChange={(e) => setNewTotal(e.target.value)}
              min={0}
              step="0.01"
              required
            />
            <div className="flex gap-2">
              <Select value={newMonth} onValueChange={setNewMonth}>
                <SelectTrigger>
                  <SelectValue placeholder={t("selectMonthPlaceholder")} />
                </SelectTrigger>
                <SelectContent>
                  {months.map((month) => (
                    <SelectItem key={month} value={month}>
                      {getMonthLabel(month)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                type="number"
                inputMode="numeric"
                placeholder={t("yearPlaceholder")}
                value={newYear}
                onChange={(e) => setNewYear(Number(e.target.value))}
                min={2000}
                max={2100}
                required
              />
            </div>
            <Button
              type="submit"
              className="w-full font-semibold shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-[1.02]"
              disabled={createBudgetMutation.isPending}
            >
              {createBudgetMutation.isPending ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                  <span className="animate-pulse">{t('creatingBudget')}</span>
                </>
              ) : (
                t('createBudget')
              )}
            </Button>
          </form>
            </TabsContent>
            
            {isAIFeatureFlagEnabled && (
            <TabsContent value="ai" className="space-y-4 mt-4">
              {showAIBudgetCreation ? (
                <form onSubmit={handleCreateBudgetWithAI} className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="aiDescription" className="text-sm font-medium text-foreground">
                    {t("describeYourBudget")}
                  </label>
                                                     <Textarea
                                     id="aiDescription"
                                     placeholder="Example: I make 5000. Rent 2000, food 1000, the rest is savings."
                                     value={aiDescription}
                                     onChange={(e) => setAiDescription(e.target.value)}
                                     rows={4}
                                     disabled={isAICreating}
                                   />
                                   <div className="flex justify-between items-center text-xs text-muted-foreground">
                                     <span>
                                       {aiDescription.length}/1000 characters
                                     </span>
                                     <span>
                                       {aiDescription.length < 10 ? t("needMoreDetail") : t("goodDescription")}
                                     </span>
                                   </div>
                </div>
                
                <div className="text-sm text-muted-foreground">
                  <p className="font-medium mb-2 text-foreground">{t('examples')}:</p>
                  <ul className="list-disc list-inside space-y-1 mt-2 text-muted-foreground">
                    <li>"I make 5000. Rent 2000, food 1000, the rest is savings."</li>
                    <li>"My income is 3000. I spend 1200 on rent, 800 on food, 300 on transport, and save the rest."</li>
                    <li>"I earn 6000 monthly. 2500 for rent, 1000 for food, 500 for utilities, and the rest goes to savings."</li>
                  </ul>
                </div>
                
                <div className="flex gap-2">
                  <Select value={newMonth} onValueChange={setNewMonth}>
                    <SelectTrigger>
                      <SelectValue placeholder={t("selectMonthPlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      {months.map((month) => (
                        <SelectItem key={month} value={month}>
                          {getMonthLabel(month)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    type="number"
                    inputMode="numeric"
                    placeholder={t("yearPlaceholder")}
                    value={newYear}
                    onChange={(e) => setNewYear(Number(e.target.value))}
                    min={2000}
                    max={2100}
                    required
                  />
                </div>
                
                                                                 <Button
                  type="submit"
                  className="w-full ai-gradient text-white font-semibold shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-[1.02] border-0"
                  disabled={!aiDescription.trim() || isAICreating}
                >
                  {isAICreating ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                      <span className="animate-pulse">{t('creatingBudgetWithAI')}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-5 w-5 mr-2 flex-shrink-0" />
                      {t("createBudgetWithAIButton")}
                    </>
                  )}
                </Button>
              </form>
              ) : (
                <UpgradeToProCTA feature="aiBudgeting" />
              )}
            </TabsContent>
            )}
          </Tabs>
        </CardContent>
      </Card>
      </>
    );
  }

  // Only render budget UI if budget exists
  return (
    <>
      <AILoading isProcessing={isAICreating} currentStep={currentStep} />
    <Card className="glass-card hover-card">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4 sm:gap-0">
          <div className="flex items-start justify-between w-full sm:w-auto">
            <div>
              <CardTitle className="text-xl sm:text-2xl font-semibold text-foreground">
                {t('budgetSetup')}
              </CardTitle>
              <CardDescription className="text-sm sm:text-base text-slate-700 dark:text-white/70">
                {t('createBudgetSections')}
              </CardDescription>
            </div>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t('deleteBudget')}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {t('areYouSureDeleteBudget')}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={handleDeleteBudget}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    {t('deleteBudget')}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
          <div
            className={cn(
              "text-right",
              isEditingTotal && !useNativeModifySheets && "w-full sm:w-80"
            )}
          >
            {isEditingTotal && !useNativeModifySheets ? (
              <MonthlyBudgetSliderCard
                currentTotal={calculatedTotalBudgeted + (budget?.totalAvailable || 0)}
                minBudgeted={budget?.totalBudgeted || 0}
                currency={currency}
                decimalSeparator={decimalSeparator}
                isLoading={updateBudgetMutation.isPending}
                onSave={handleSaveTotalBudgetAmount}
                onCancel={() => setIsEditingTotal(false)}
              />
            ) : (
              <div
                onClick={() => {
                  setIsEditingTotal(true);
                  setTotalBudget((calculatedTotalBudgeted + (budget?.totalAvailable || 0)).toString());
                }}
                className="p-2.5 sm:p-3 rounded-xl bg-muted/40 hover:bg-muted/70 transition-all duration-200 cursor-pointer border border-border/60"
              >
                <div className={cn("text-base sm:text-lg font-semibold tabular-nums text-foreground", isPrivateMode && "sensitive-amount")}>
                  {formatAmount(
                    calculatedTotalBudgeted + (budget?.totalAvailable || 0),
                    currency,
                    decimalSeparator
                  )}
                </div>
                <div className="text-xs text-muted-foreground">
                  {t('totalBudgeted')} ({t('edit')})
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-3 sm:mt-4 grid grid-cols-2 gap-2.5 sm:gap-4">
          <div className="p-2.5 sm:p-4 rounded-xl bg-muted/30 backdrop-blur-sm border border-border/50">
            <div className="text-xs sm:text-sm text-muted-foreground">
              {t('budgeted')}
            </div>
            <div className={cn("text-sm sm:text-lg font-semibold tabular-nums mt-0.5 sm:mt-1 text-foreground", isPrivateMode && "sensitive-amount")}>
              {formatAmount(calculatedTotalBudgeted, currency, decimalSeparator)}
            </div>
          </div>
          <div className="p-2.5 sm:p-4 rounded-xl bg-muted/30 backdrop-blur-sm border border-border/50">
            <div className="text-xs sm:text-sm text-muted-foreground">
              {t('availableToBudget')}
            </div>
            <div className={cn("text-sm sm:text-lg font-semibold tabular-nums mt-0.5 sm:mt-1 text-foreground", isPrivateMode && "sensitive-amount")}>
              {formatAmount(budget?.totalAvailable || 0, currency, decimalSeparator)}
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="px-3.5 pb-4 pt-0 sm:p-6 sm:pt-0">
        <div className="space-y-3 sm:space-y-4">
          {budget && categoriesWithSpent.length > 0 ? (
            <>
              <div className="flex items-center justify-between px-1 sm:hidden">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t("categories")}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsEditingCategories((prev) => !prev)}
                  className="btn-compact h-7 px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  {isEditingCategories ? t("doneEditing") : t("editCategories")}
                </Button>
              </div>
              <DragDropContext onDragEnd={handleDragEnd}>
                <Droppable droppableId="categories">
                  {(provided) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className="rounded-2xl border border-border/60 bg-card/60 divide-y divide-border/50 overflow-hidden sm:rounded-none sm:border-0 sm:bg-transparent sm:divide-y-0 sm:space-y-4 sm:overflow-visible"
                    >
                      {categoriesWithSpent.map((category, index) => {
                        const pinned = isCategoryPinned(category);
                        const canMoveUp =
                          !pinned &&
                          firstMovableIndex !== -1 &&
                          index > firstMovableIndex;
                        const canMoveDown =
                          !pinned && index < categoriesWithSpent.length - 1;

                        return (
                          <Draggable
                            key={category._id || category.id}
                            draggableId={category._id || category.id || `cat-${index}`}
                            index={index}
                            isDragDisabled={pinned}
                          >
                            {(draggableProvided) => (
                              <BudgetCategoryItem
                                category={category}
                                onRemove={handleRemoveCategory}
                                onUpdate={handleUpdateCategory}
                                totalAvailable={budget.totalAvailable}
                                existingCategoryNames={existingCategoryNames}
                                isEditMode={isEditingCategories}
                                savingsFeatureEnabled={savingsFeatureEnabled}
                                siblingCategories={categoriesWithSpent.map(
                                  (c) => ({
                                    id: c._id || c.id || "",
                                    name: c.name,
                                    budgeted: c.budgeted,
                                    spent: c.spent,
                                    type: c.type,
                                  })
                                )}
                                categoryExpenses={expenses.map((e) => ({
                                  _id: e._id,
                                  categoryId: e.categoryId,
                                  amount: e.amount,
                                  description: e.description,
                                  date: e.date,
                                  type: e.type,
                                }))}
                                onRaiseBudgetFix={handleRaiseBudgetFix}
                                onTransferBudget={handleTransferBudget}
                                dragHandleProps={
                                  pinned
                                    ? undefined
                                    : draggableProvided.dragHandleProps
                                }
                                draggableProps={draggableProvided.draggableProps}
                                innerRef={draggableProvided.innerRef}
                                canMoveUp={canMoveUp}
                                canMoveDown={canMoveDown}
                                onMoveUp={
                                  pinned
                                    ? undefined
                                    : () => applyCategoryReorder(index, index - 1)
                                }
                                onMoveDown={
                                  pinned
                                    ? undefined
                                    : () => applyCategoryReorder(index, index + 1)
                                }
                              />
                            )}
                          </Draggable>
                        );
                      })}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </DragDropContext>
            </>
          ) : (
            <div className="text-center py-8 sm:py-12 px-4 rounded-lg bg-slate-900/5 dark:bg-white/5 backdrop-blur-sm border border-slate-900/10 dark:border-white/10">
              <div className="inline-flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-slate-900/20 dark:bg-white/20 mb-3 sm:mb-4">
                <Icon size={24} className="h-5 w-5 sm:h-6 sm:w-6 text-slate-900 dark:text-white" />
              </div>
              <p className="text-sm sm:text-base text-slate-700 dark:text-white/70">
                {t('noBudgetSections')}
              </p>
            </div>
          )}

          {showCategoryForm && !useNativeModifySheets ? (
            <NewCategoryForm
              onComplete={(name, budgeted, type, savingsPercent) => {
                handleAddCategory(name, budgeted, type, savingsPercent);
                setShowCategoryForm(false);
              }}
              onCancel={() => setShowCategoryForm(false)}
              totalAvailable={budget?.totalAvailable || 0}
              totalBudget={
                (budget?.totalBudgeted || 0) + (budget?.totalAvailable || 0)
              }
              existingCategoryNames={existingCategoryNames}
              hasSavingsCategory={hasSavingsCategory}
              savingsFeatureEnabled={savingsFeatureEnabled}
            />
          ) : (
            <Button
              onClick={() => {
                if (
                  savingsFeatureEnabled &&
                  budget &&
                  !hasSavingsCategory
                ) {
                  setShowSavingsPrompt(true);
                  return;
                }
                setShowCategoryForm(true);
              }}
              className="w-full mt-4"
              variant="outline"
            >
              <Plus className="h-4 w-4 mr-2" />
              {t('addCategory')}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>

    {useNativeModifySheets && (
      <AppBottomSheet
        open={isEditingTotal}
        onOpenChange={(open) => {
          if (!open) setIsEditingTotal(false);
          else setIsEditingTotal(true);
        }}
        contentClassName="sm:max-w-md"
      >
        <AppBottomSheetHeader className="shrink-0 space-y-1.5 border-b border-border/60 pb-3 text-left">
          <AppBottomSheetTitle>{t("editTotalBudget")}</AppBottomSheetTitle>
          <AppBottomSheetDescription className="sr-only">
            {t("editTotalBudget")}
          </AppBottomSheetDescription>
        </AppBottomSheetHeader>
        <div className="px-1 py-4">
          <MonthlyBudgetSliderCard
            currentTotal={calculatedTotalBudgeted + (budget?.totalAvailable || 0)}
            minBudgeted={budget?.totalBudgeted || 0}
            currency={currency}
            decimalSeparator={decimalSeparator}
            isLoading={updateBudgetMutation.isPending}
            onSave={handleSaveTotalBudgetAmount}
            onCancel={() => setIsEditingTotal(false)}
          />
        </div>
      </AppBottomSheet>
    )}

    {useNativeModifySheets && (
      <AppBottomSheet
        open={showCategoryForm}
        onOpenChange={setShowCategoryForm}
        contentClassName="sm:max-w-md"
      >
        <AppBottomSheetHeader className="shrink-0 space-y-1.5 border-b border-border/60 pb-3 text-left">
          <AppBottomSheetTitle>{t("addCategory")}</AppBottomSheetTitle>
          <AppBottomSheetDescription className="sr-only">
            {t("addCategory")}
          </AppBottomSheetDescription>
        </AppBottomSheetHeader>
        <div className="max-h-[70dvh] overflow-y-auto px-1 py-4">
          <NewCategoryForm
            onComplete={(name, budgeted, type, savingsPercent) => {
              handleAddCategory(name, budgeted, type, savingsPercent);
              setShowCategoryForm(false);
            }}
            onCancel={() => setShowCategoryForm(false)}
            totalAvailable={budget?.totalAvailable || 0}
            totalBudget={
              (budget?.totalBudgeted || 0) + (budget?.totalAvailable || 0)
            }
            existingCategoryNames={existingCategoryNames}
            hasSavingsCategory={hasSavingsCategory}
            savingsFeatureEnabled={savingsFeatureEnabled}
          />
        </div>
      </AppBottomSheet>
    )}

    <SavingsCategoryPrompt
      open={
        savingsFeatureEnabled &&
        showSavingsPrompt &&
        !!budget &&
        !hasSavingsCategory
      }
      totalAvailable={budget?.totalAvailable || 0}
      totalBudget={
        (budget?.totalBudgeted || 0) + (budget?.totalAvailable || 0)
      }
      isCreating={creatingSavings}
      onDismiss={() => {
        setShowSavingsPrompt(false);
        if (budget) setShowCategoryForm(true);
      }}
      onConfirmCreate={handleCreateSavingsFromPrompt}
    />
    </>
  );
};

export default BudgetSetupSection;
