/**
 * Sales team invite links: `mel.iq/?ref=<code>`.
 *
 * The code is kept in this browser when the link is opened, survives the
 * whole sign-up wizard and the AI-generation path (pages change, the tab may
 * reload after payment), and goes with `/auth/register` and `/auth/verify`,
 * where the server credits the new account to that sales member. The server
 * decides who gets credit (first link wins, existing merchants are skipped),
 * so this file only remembers the latest code.
 */
import { isBot, isLiveHost, visitorId } from "./journey";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "https://api.mel.iq/api/v1";

const REF_KEY = "mel_sales_ref";
const SENT_KEY = "mel_sales_ref_sent";
/** A link opened more than this long ago no longer credits a sign-up. */
const MAX_AGE_MS = 60 * 24 * 60 * 60 * 1000;
const CODE_RE = /^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/;

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function clean(raw: string | null | undefined): string | null {
  const code = (raw || "").trim().toLowerCase();
  return CODE_RE.test(code) ? code : null;
}

/** The Baghdad calendar day, as the server counts days. */
function today(): string {
  return new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * Read `?ref=` from the current address, remember it, and count the link
 * open (once a day per browser and code). Safe to call on every route change.
 */
export function captureSalesRef(search: string = window.location.search): void {
  const code = clean(new URLSearchParams(search).get("ref"));
  if (!code) return;
  const store = storage();
  if (!store) return;
  store.setItem(REF_KEY, JSON.stringify({ code, at: Date.now() }));

  if (!isLiveHost(window.location.hostname) || isBot()) return;
  const sentKey = `${code}:${today()}`;
  if (store.getItem(SENT_KEY) === sentKey) return;
  store.setItem(SENT_KEY, sentKey);
  fetch(`${API_BASE}/sales/visit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
    body: JSON.stringify({ code, visitorId: visitorId(store) }),
  }).catch(() => {
    // Counting a link open must never get in the visitor's way.
  });
}

/** The invite code to send with sign-up / sign-in, if a link was opened recently. */
export function getSalesRef(): string | undefined {
  const store = storage();
  if (!store) return undefined;
  try {
    const saved = JSON.parse(store.getItem(REF_KEY) || "null") as {
      code?: string;
      at?: number;
    } | null;
    const code = clean(saved?.code);
    if (!code || !saved?.at || Date.now() - saved.at > MAX_AGE_MS) {
      store.removeItem(REF_KEY);
      return undefined;
    }
    return code;
  } catch {
    store.removeItem(REF_KEY);
    return undefined;
  }
}

/** A partner code typed by hand: lowercased, or undefined when it is not a valid code. */
export function cleanRefCode(raw: unknown): string | undefined {
  return typeof raw === "string" ? (clean(raw) ?? undefined) : undefined;
}
