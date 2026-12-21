// Export all React Query hooks
export { useUserId, useUserSubscription } from "./useUserId";
export { useUserData } from "./useUserData";
export {
  useBudget,
  useCreateBudget,
  useUpdateBudget,
  useDeleteBudget,
  useResetBudget,
} from "./useBudgetQueries";
// export {
//   useBudgetTemplates,
//   useCreateBudgetTemplate,
//   useDeleteBudgetTemplate,
// } from "./useBudgetTemplateQueries";
export {
  useCategories,
  useCategoriesByBudget,
  useCreateCategory,
  useUpdateCategory,
  useReorderCategories,
  useDeleteCategory,
} from "./useCategoryQueries";
export {
  useExpenses,
  useCreateExpense,
  useUpdateExpense,
  useDeleteExpense,
} from "./useExpenseQueries";
export {
  useMonthlyBudgets,
  useMonthlyBudget,
  useSaveMonthlyBudget,
  useDeleteMonthlyBudget,
} from "./useMonthlyBudgetQueries";
// export {
//   useSavingsGoals,
//   useCreateSavingsGoal,
//   useUpdateSavingsGoalProgress,
//   useDeleteSavingsGoal,
// } from "./useSavingsGoalQueries";
export {
  useSelectedCurrency,
  useSetCurrency,
  useCurrentCurrency,
  currencies,
  type Currency,
} from "./useCurrencyQueries";
export {
  useDecimalSeparator,
  useSetDecimalSeparator,
  useCurrentDecimalSeparator,
} from "./useDecimalSeparatorQueries";
export {
  useSavingsCategorySetting,
  useSetSavingsCategorySetting,
  useSavingsCategoryFeatureEnabled,
  savingsCategorySettingKeys,
} from "./useSavingsCategorySetting";
export { useAccessControl } from "./useAccessControl";
export { useStreak } from "./useStreak";
export { useBudgetPageData } from "./useBudgetPageData";
export { useFormatMoney } from "./useFormatMoney";
export { useIsAdmin } from "./useIsAdmin";
export {
  useAIAdvisor,
  useAIAdvisorHistory,
  useAIAdvisorDetail,
  useGenerateAIAdvice,
  useApplyAIAdvice,
  advisorKeys,
} from "./useAIAdvisorQueries";
export {
  useDebts,
  useCreateDebt,
  useUpdateDebt,
  useDeleteDebt,
  useAdjustDebt,
  useInviteDebtCollaborator,
  useRespondDebtInvite,
  useRemoveDebtCollaborator,
  debtKeys,
} from "./useDebtQueries";
