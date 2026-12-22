/**
 * MEL Partners on mel.iq: the API helper and paths shared by the partner
 * dashboard (/partners) and the public join page (/partners/join).
 *
 * Everything partner-only lives under `pages/Partners*.tsx` and this folder,
 * so it can move to its own subdomain (partners.mel.iq) by changing
 * `PARTNER_PATHS` and the routes in App.tsx.
 */

export const PARTNER_PATHS = {
  dashboard: "/partners",
  join: "/partners/join",
} as const;

const API = import.meta.env.VITE_API_BASE_URL || "https://api.mel.iq/api/v1";
export const PARTNER_TOKEN_KEY = "mel_partner_token";
export const PARTNER_CODE_LENGTH = 4;

export class Unauthorized extends Error {}

export async function partnerCall<T>(path: string, init: { body?: unknown; token?: string | null } = {}): Promise<T> {
  const response = await fetch(`${API}/partner${path}`, {
    method: init.body === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) throw new Unauthorized();
  if (!response.ok) {
    const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
    const readable = typeof message === "string" && /[؀-ۿ]/.test(message) ? message : null;
    throw new Error(readable ?? (response.status === 429 ? "محاولات كثيرة، حاول بعد قليل" : "حدث خطأ، حاول مرة أخرى"));
  }
  return data as T;
}

/** Commission rates as the API gives them (standard policy, or the partner's own). */
export interface PartnerRates {
  legacy: boolean;
  signupPercent: number;
  monthlyPercent?: number;
  quarterlyPercent?: number;
  yearlyPercent?: number;
  subscriptionPercent?: number;
  unpaidSignupAmount?: number;
  eligibilityDays?: number;
  trialDays?: number;
  minProducts?: number;
  payoutMinimum?: number;
}

export const money = (n: number) => `${Math.round(n).toLocaleString("en-US")} د.ع`;

/** Partner types someone can choose on the join page. */
export const JOIN_TYPES = [
  { value: "FIELD_REP", label: "مندوب ميداني", hint: "تزور المحلات وتساعدهم يفتحون متجرهم", area: "المنطقة التي ستعمل فيها", areaPlaceholder: "مثال: الكرادة والجادرية" },
  { value: "AFFILIATE", label: "مسوّق بالعمولة", hint: "تنشر رابطك أونلاين وتربح من كل متجر", area: "أين ستنشر رابطك", areaPlaceholder: "مثال: مجموعات تجار على فيسبوك" },
  { value: "INFLUENCER", label: "صانع محتوى", hint: "لديك جمهور على السوشيال ميديا", area: "رابط صفحتك أو قناتك", areaPlaceholder: "instagram.com/…" },
] as const;

export type JoinType = (typeof JOIN_TYPES)[number]["value"];
