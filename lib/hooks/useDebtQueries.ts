import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import { debtApi } from "@/lib/api";
import type { CreateDebtInput, Debt } from "@/lib/debt/client-types";
import { toast } from "sonner";

export const debtKeys = {
  all: ["debts"] as const,
  lists: () => [...debtKeys.all, "list"] as const,
};

function invalidateDebtRelated(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: debtKeys.all });
  queryClient.invalidateQueries({ queryKey: ["categories"] });
  queryClient.invalidateQueries({ queryKey: ["budgets"] });
  queryClient.invalidateQueries({ queryKey: ["expenses"] });
}

export function useDebts(enabled = true): UseQueryResult<Debt[]> {
  return useQuery({
    queryKey: debtKeys.lists(),
    queryFn: (): Promise<Debt[]> => debtApi.list(),
    enabled,
  });
}

export function useCreateDebt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateDebtInput) => debtApi.create(input),
    onSuccess: () => {
      invalidateDebtRelated(queryClient);
      toast.success("Debt created");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Failed to create debt");
    },
  });
}

export function useUpdateDebt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      updates,
    }: {
      id: string;
      updates: Partial<CreateDebtInput>;
    }) => debtApi.update(id, updates),
    onSuccess: () => {
      invalidateDebtRelated(queryClient);
      toast.success("Debt updated");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Failed to update debt");
    },
  });
}

export function useDeleteDebt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => debtApi.remove(id),
    onSuccess: () => {
      invalidateDebtRelated(queryClient);
      toast.success("Debt deleted");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Failed to delete debt");
    },
  });
}

export function useAdjustDebt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, delta }: { id: string; delta: number }) =>
      debtApi.adjust(id, { delta }),
    onSuccess: () => {
      invalidateDebtRelated(queryClient);
      toast.success("Debt updated");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Failed to adjust debt");
    },
  });
}

export function useInviteDebtCollaborator() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, email }: { id: string; email: string }) =>
      debtApi.invite(id, { email }),
    onSuccess: () => {
      invalidateDebtRelated(queryClient);
      toast.success("Invitation sent");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Failed to invite collaborator"
      );
    },
  });
}

export function useRespondDebtInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) =>
      debtApi.respond(id, accept),
    onSuccess: (_data, variables) => {
      invalidateDebtRelated(queryClient);
      toast.success(variables.accept ? "Invitation accepted" : "Invitation declined");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Failed to respond to invitation"
      );
    },
  });
}

export function useRemoveDebtCollaborator() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => debtApi.removeCollaborator(id),
    onSuccess: () => {
      invalidateDebtRelated(queryClient);
      toast.success("Collaborator removed");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "Failed to remove collaborator"
      );
    },
  });
}
