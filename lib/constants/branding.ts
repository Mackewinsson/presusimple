/** Canonical public URLs for Presusimple (not legacy simple-budget branding). */
export const PRODUCTION_APP_URL =
  process.env.NEXT_PUBLIC_APP_URL || "https://www.presusimple.online";

export const PRODUCTION_WEBHOOK_URL = `${PRODUCTION_APP_URL}/api/lemonsqueezy/webhook`;

export const PRIVACY_POLICY_URL = `${PRODUCTION_APP_URL}/privacy`;
export const TERMS_OF_SERVICE_URL = `${PRODUCTION_APP_URL}/terms`;
export const SUPPORT_EMAIL = "mackewinsson@gmail.com";
