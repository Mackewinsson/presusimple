import { isAdminEmail } from "@/lib/auth/admin-config";

function parseEmailList(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

/** Test accounts that can use debt before the remote flag is rolled out. */
export function getDebtFeatureTestEmails(): string[] {
  return parseEmailList(process.env.DEBT_FEATURE_TEST_EMAILS);
}

export function isDebtFeatureTestAccount(
  email: string | null | undefined
): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (getDebtFeatureTestEmails().includes(normalized)) return true;
  return isAdminEmail(normalized);
}
