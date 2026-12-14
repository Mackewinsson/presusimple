import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { savingsCategoryApi } from "@/lib/api";
import { toast } from "sonner";

export const savingsCategorySettingKeys = {
  all: ["savingsCategoryEnabled"] as const,
};

export function useSavingsCategorySetting() {
  return useQuery({
    queryKey: savingsCategorySettingKeys.all,
    queryFn: savingsCategoryApi.get,
  });
}

export function useSetSavingsCategorySetting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: savingsCategoryApi.update,
    onSuccess: (data) => {
      queryClient.setQueryData(
        savingsCategorySettingKeys.all,
        data.savingsCategoryEnabled
      );
      toast.success(
        data.savingsCategoryEnabled
          ? "Savings category feature enabled"
          : "Savings category feature disabled"
      );
    },
    onError: (error) => {
      console.error("Failed to update savings category setting:", error);
      toast.error("Failed to update savings category setting");
    },
  });
}

/** Defaults to enabled when unset/loading so existing budgets keep prioritizing savings. */
export function useSavingsCategoryFeatureEnabled(): boolean {
  const { data } = useSavingsCategorySetting();
  return data !== false;
}
