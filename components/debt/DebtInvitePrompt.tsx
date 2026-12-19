"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useTranslation } from "@/lib/i18n";
import { useDebts, useRespondDebtInvite } from "@/lib/hooks/useDebtQueries";
import { useDebtFeatureEnabled } from "@/lib/hooks/useDebtFeatureEnabled";
import { DEBT_COLLAB_PENDING } from "@/lib/constants/debt";

export function DebtInvitePrompt() {
  const { t } = useTranslation();
  const debtEnabled = useDebtFeatureEnabled();
  const { data: debts = [] } = useDebts(debtEnabled);
  const respond = useRespondDebtInvite();

  const pending = debts.find(
    (debt) =>
      debt.viewerRole === "invitee" &&
      debt.collaborator?.status === DEBT_COLLAB_PENDING
  );

  if (!debtEnabled || !pending) return null;

  return (
    <AlertDialog open>
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-center">
            {t("debtInviteTitle")}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-center">
            {t("debtInviteBody")} {pending.name}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel
            onClick={() => respond.mutate({ id: pending._id, accept: false })}
          >
            {t("debtInviteDecline")}
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={() => respond.mutate({ id: pending._id, accept: true })}
          >
            {t("debtInviteAccept")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
