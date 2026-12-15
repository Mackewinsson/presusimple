import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { advisorApi, AdvisorResponse } from "@/lib/api";
import { budgetKeys } from "@/lib/hooks/useBudgetQueries";
import { categoryKeys } from "@/lib/hooks/useCategoryQueries";
import { toast } from "sonner";

export const advisorKeys = {
  all: ["ai-advisor"] as const,
  current: (locale: string) => [...advisorKeys.all, "current", locale] as const,
  history: () => [...advisorKeys.all, "history"] as const,
  detail: (id: string) => [...advisorKeys.all, "detail", id] as const,
};

export function useAIAdvisor(params: {
  locale: "en" | "es";
  enabled?: boolean;
}) {
  const { locale, enabled = true } = params;

  return useQuery({
    queryKey: advisorKeys.current(locale),
    queryFn: () => advisorApi.getAdvice({ locale }),
    enabled,
    staleTime: 60_000,
    retry: false,
  });
}

export function useAIAdvisorHistory(params: { enabled?: boolean } = {}) {
  const { enabled = true } = params;

  return useQuery({
    queryKey: advisorKeys.history(),
    queryFn: () => advisorApi.listAdvice(),
    enabled,
    staleTime: 30_000,
    retry: false,
  });
}

export function useAIAdvisorDetail(params: {
  adviceId: string;
  enabled?: boolean;
}) {
  const { adviceId, enabled = true } = params;

  return useQuery({
    queryKey: advisorKeys.detail(adviceId),
    queryFn: () => advisorApi.getAdviceById(adviceId),
    enabled: enabled && !!adviceId,
    staleTime: 30_000,
    retry: false,
  });
}

export function useGenerateAIAdvice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: { locale: "en" | "es"; subject?: string }) =>
      advisorApi.generateAdvice(params),
    onSuccess: (data, variables) => {
      queryClient.setQueryData(advisorKeys.current(variables.locale), data);
      queryClient.setQueryData(advisorKeys.detail(data.advice._id), data);
      queryClient.invalidateQueries({ queryKey: advisorKeys.history() });
      toast.success("Fresh advice ready");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to generate advice");
    },
  });
}

export function useApplyAIAdvice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (adviceId: string) => advisorApi.applyAdvice(adviceId),
    onSuccess: (_data, adviceId) => {
      queryClient.invalidateQueries({ queryKey: budgetKeys.all });
      queryClient.invalidateQueries({ queryKey: categoryKeys.all });
      queryClient.invalidateQueries({ queryKey: advisorKeys.all });
      queryClient.invalidateQueries({ queryKey: advisorKeys.detail(adviceId) });
      toast.success("Budget updated from AI plan");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to apply plan");
    },
  });
}

export type { AdvisorResponse };
