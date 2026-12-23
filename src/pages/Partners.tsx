import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  FileText,
  LayoutDashboard,
  LinkIcon,
  Loader2,
  Search,
  ShieldCheck,
  Store,
  UserGroup,
  Wallet,
  Whatsapp,
} from "@/components/icons";
import { Glass } from "@/components/partners/PartnerUi";
import AuthShell from "@/components/auth/AuthShell";
import OtpInputs from "@/components/auth/OtpInputs";
import { IQ_LOCAL_PHONE_LENGTH, iqPhoneError, toIqE164, toLocalDigits } from "@/utils/phone";
import { Link } from "react-router-dom";
import {
  JOIN_TYPES,
  PARTNER_CODE_LENGTH,
  PARTNER_PATHS,
  PARTNER_TOKEN_KEY,
  Unauthorized,
  money,
  partnerCall,
  type PartnerRates,
} from "@/components/partners/partnerApi";

/**
 * MEL Partners dashboard (mel.iq/partners): a rep signs in with a WhatsApp
 * code to the phone Mel saved for them, then sees their link, this month's
 * merchants, their money by status and their monthly statements. Merchants'
 * orders, customers and sales are never shown.
 */

const TOKEN_KEY = PARTNER_TOKEN_KEY;
const CODE_LENGTH = PARTNER_CODE_LENGTH;
const call = partnerCall;

// ── Types ────────────────────────────────────────────────────────────────

interface Me {
  publicId: string | null;
  name: string;
  status: string;
  code: string;
  link: string;
  identityVerified: boolean;
  monthlySalary: number;
  payoutMethod: string | null;
  payoutAccount: string | null;
  type: string;
  homeGovernorate: string | null;
  workArea: string | null;
  rates: PartnerRates;
}

interface Home {
  month: string;
  linkOpens: number;
  merchants: { registered: number; activated: number; paid: number };
  money: { pending: number; underReview: number; approved: number; inPayout: number; paid: number };
  payoutMinimum: number;
  nextPayoutDay: string;
}

interface Merchant {
  id: string;
  name: string | null;
  phone: string | null;
  store: string | null;
  plan: string | null;
  registeredAt: string;
  eligibilityEndsAt: string;
  trialEndsAt: string | null;
  state: "REGISTERED" | "SETTING_UP" | "ACTIVE" | "PAID" | "REJECTED";
  commission: number;
}

interface Statement {
  id: string;
  month: string;
  carriedIn: number;
  salary: number;
  signup: number;
  subscription: number;
  adjustmentsUp: number;
  adjustmentsDown: number;
  refunds: number;
  bonuses: number;
  adminAdjustments: number;
  total: number;
  carriedOut: number;
  status: "DRAFT" | "APPROVED" | "PROCESSING" | "PAID" | "FAILED" | "CARRIED_OVER";
  reference: string | null;
  paidAt: string | null;
  invoiceKey: string | null;
}

interface Entry {
  id: string;
  kind: string;
  amount: number;
  status: string;
  effectiveAt: string;
  note: string | null;
}

// ── Formatting ───────────────────────────────────────────────────────────

const MONTHS = ["كانون الثاني", "شباط", "آذار", "نيسان", "أيار", "حزيران", "تموز", "آب", "أيلول", "تشرين الأول", "تشرين الثاني", "كانون الأول"];
const monthLabel = (m: string) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
const day = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() + 3 * 3600_000).toISOString().slice(0, 10) : "—");

const STATE: Record<Merchant["state"], { label: string; cls: string }> = {
  REGISTERED: { label: "سجّل فقط", cls: "bg-glass-strong text-muted" },
  SETTING_UP: { label: "يجهّز متجره", cls: "bg-amber/15 text-amber" },
  ACTIVE: { label: "متجر فعّال", cls: "bg-brand-indigo/10 text-brand-indigo dark:bg-brand-primary/15 dark:text-brand-primary" },
  PAID: { label: "دفع", cls: "bg-mint/15 text-mint" },
  REJECTED: { label: "مرفوض", cls: "bg-[#ff5252]/15 text-[#ff5252]" },
};

const STATEMENT: Record<Statement["status"], { label: string; cls: string }> = {
  DRAFT: { label: "قيد الاعتماد", cls: "bg-amber/15 text-amber" },
  APPROVED: { label: "معتمد للدفع", cls: "bg-brand-indigo/10 text-brand-indigo dark:bg-brand-primary/15 dark:text-brand-primary" },
  PROCESSING: { label: "قيد الدفع", cls: "bg-brand-indigo/10 text-brand-indigo dark:bg-brand-primary/15 dark:text-brand-primary" },
  PAID: { label: "مدفوع", cls: "bg-mint/15 text-mint" },
  FAILED: { label: "يُعاد التحويل", cls: "bg-[#ff5252]/15 text-[#ff5252]" },
  CARRIED_OVER: { label: "مرحّل", cls: "bg-glass-strong text-muted" },
};

const KIND: Record<string, string> = {
  SIGNUP: "تسجيل متجر",
  SUBSCRIPTION: "أول اشتراك",
  ADJUSTMENT_UP: "تسوية +",
  ADJUSTMENT_DOWN: "تسوية −",
  REFUND_REVERSAL: "استرداد",
  BONUS: "مكافأة",
  SALARY: "راتب",
  ADMIN_ADJUSTMENT: "تعديل",
};

const ENTRY_STATUS: Record<string, string> = {
  PENDING: "معلّقة",
  UNDER_REVIEW: "قيد المراجعة",
  APPROVED: "معتمدة",
  AVAILABLE: "في كشف",
  PROCESSING: "قيد الدفع",
  PAID: "مدفوعة",
  REJECTED: "مرفوضة",
  REVERSED: "معكوسة",
};

const Panel = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <Glass className={`rounded-[24px] p-5 ${className}`}>{children}</Glass>
);

const Chip = ({ cls, children }: { cls: string; children: ReactNode }) => (
  <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>
    <span aria-hidden className="size-1.5 rounded-full bg-current" />
    {children}
  </span>
);

// ── Sign-in ──────────────────────────────────────────────────────────────

function SignIn({ onToken }: { onToken: (token: string) => void }) {
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (problem) {
      setError(problem instanceof TypeError || !(problem instanceof Error) ? "تعذر الاتصال، حاول مرة أخرى" : problem.message);
    } finally {
      setBusy(false);
    }
  };

  const sendCode = () =>
    run(async () => {
      const e164 = toIqE164(phone);
      if (!e164) throw new Error(iqPhoneError(phone));
      await call("/auth/code", { body: { phone: e164 } });
      setCode("");
      setStep("code");
    });

  const verify = (value = code) =>
    run(async () => {
      if (value.length !== CODE_LENGTH) throw new Error("أدخل الرمز كاملاً");
      const out = await call<{ token: string }>("/auth/verify", { body: { phone: toIqE164(phone), code: Number(value) } });
      onToken(out.token);
    });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!busy) void (step === "phone" ? sendCode() : verify());
  };

  const field =
    "flex h-[52px] w-full items-center gap-2.5 rounded-[14px] border-[1.5px] bg-field px-4 transition-colors " +
    (error ? "border-[#ff5252]" : "border-field-line focus-within:border-brand-primary");

  return (
    <AuthShell>
      <div className="w-full max-w-[460px] rounded-[32px] bg-ink-raised p-6 text-right sm:p-9">
        <form onSubmit={submit} noValidate className="flex flex-col gap-[22px]">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-2xl font-semibold leading-9 text-frost">شركاء ميل</h1>
            <p className="text-sm leading-[21px] text-muted">
              {step === "phone" ? "أدخل رقمك المسجّل لدى ميل وسنرسل لك رمزاً على واتساب." : `أرسلنا رمزاً على واتساب إلى 0${phone}`}
            </p>
          </div>
          {step === "phone" ? (
            <div className={field}>
              <input
                type="tel"
                dir="ltr"
                inputMode="numeric"
                autoFocus
                aria-label="رقم الهاتف"
                value={phone}
                maxLength={IQ_LOCAL_PHONE_LENGTH + 1}
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  setPhone(toLocalDigits(e.target.value).slice(0, IQ_LOCAL_PHONE_LENGTH + 1));
                  setError("");
                }}
                placeholder="7XX XXX XXXX"
                className="min-w-0 flex-1 bg-transparent text-left text-sm text-frost placeholder:text-dim focus:outline-none"
              />
              <span dir="ltr" className="text-sm font-semibold text-frost">+964</span>
            </div>
          ) : (
            <OtpInputs
              value={code}
              onChange={(v) => {
                setCode(v);
                setError("");
              }}
              onComplete={(v) => void verify(v)}
              length={CODE_LENGTH}
              status={error ? "error" : "default"}
              disabled={busy}
              autoFocus
            />
          )}
          {error && (
            <p role="alert" className="flex items-center gap-1.5 text-xs text-[#ff5252]">
              <AlertCircle size={13} className="shrink-0" />
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="flex h-[52px] w-full items-center justify-center rounded-[14px] bg-gradient-to-l from-brand-violet to-brand-indigo text-[15px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {busy ? <Loader2 size={18} className="animate-spin" /> : step === "phone" ? "إرسال الرمز" : "دخول"}
          </button>
          {step === "code" ? (
            <button type="button" className="text-[13px] text-muted hover:text-frost" onClick={() => setStep("phone")}>
              تغيير الرقم
            </button>
          ) : (
            <p className="text-center text-[13px] text-muted">
              لست شريكاً بعد؟{" "}
              <Link to={PARTNER_PATHS.join} className="font-semibold text-frost underline-offset-4 hover:underline">
                قدّم طلب انضمام
              </Link>
            </p>
          )}
        </form>
      </div>
    </AuthShell>
  );
}

// ── Dashboard ────────────────────────────────────────────────────────────


function useCopied() {
  const [copied, setCopied] = useState(false);
  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text).catch(() => undefined);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };
  return [copied, copy] as const;
}

/** The partner's link: the one thing they come back for, so it leads the page. */
function LinkCard({ me }: { me: Me }) {
  const [copied, copy] = useCopied();
  const shown = me.link.replace(/^https?:\/\//, "");
  const cut = shown.lastIndexOf(me.code);
  const base = cut > 0 ? shown.slice(0, cut) : shown;
  const tail = cut > 0 ? shown.slice(cut) : "";
  return (
    <Panel className="relative flex h-full flex-col overflow-hidden">
      <div aria-hidden className="glow pointer-events-none absolute -top-28 start-[-40px] size-56 [--glow:rgba(51,197,255,0.14)] [--glow-spread:70px]" />
      <div className="relative flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-frost">رابطك الخاص</p>
          <p className="mt-1 text-xs text-muted">كل تاجر يسجّل من رابطك يُحسب لك.</p>
        </div>
        <span className="flex size-9 items-center justify-center rounded-xl bg-brand-primary/15 text-brand-primary">
          <LinkIcon size={18} />
        </span>
      </div>

      <div aria-hidden className="min-h-5 flex-1" />
      <div className="relative flex items-center gap-2 rounded-[16px] border border-field-line bg-glass-strong p-1.5 ps-4">
        <p dir="ltr" className="min-w-0 flex-1 truncate text-right text-[15px] font-medium tabular-nums sm:text-base">
          <span className="text-muted">{base}</span>
          <span className="text-frost">{tail}</span>
        </p>
        <button
          type="button"
          onClick={() => void copy(me.link)}
          aria-label="نسخ الرابط"
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-[12px] bg-frost px-4 text-[13px] font-semibold text-ink transition-opacity hover:opacity-90"
        >
          {copied ? <Check size={15} /> : <Copy size={15} />}
          {copied ? "تم النسخ" : "نسخ"}
        </button>
      </div>

      <div aria-hidden className="min-h-5 flex-1" />
      <div className="relative flex items-center justify-between gap-3 border-t border-field-line pt-4">
        <p className="text-xs leading-5 text-muted">أو يكتب التاجر رمزك عند التسجيل</p>
        <span dir="ltr" className="shrink-0 rounded-lg border border-field-line bg-glass px-2.5 py-1 text-[13px] font-semibold tracking-wide text-frost">{me.code}</span>
      </div>
    </Panel>
  );
}

/** Money on its way: what the next payout will hold, against the minimum. */
function BalanceCard({ me, home }: { me: Me; home: Home }) {
  const next = home.money.approved + home.money.inPayout;
  const pct = home.payoutMinimum > 0 ? Math.min(100, Math.round((next / home.payoutMinimum) * 100)) : 100;
  return (
    <Panel className="flex flex-col">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-frost">الدفعة القادمة</p>
        <span className="flex size-9 items-center justify-center rounded-xl bg-mint/15 text-mint">
          <Wallet size={18} />
        </span>
      </div>
      <p className="mt-3 text-[28px] font-semibold tabular-nums leading-none text-frost">{money(next)}</p>
      <p className="mt-2 text-xs text-muted">يوم {home.nextPayoutDay}</p>
      <div className="mt-auto pt-5">
        <div className="h-2 overflow-hidden rounded-full bg-glass-strong">
          <span className="block h-full rounded-full bg-gradient-to-l from-mint to-brand-primary" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-xs leading-5 text-muted">
          {next >= home.payoutMinimum ? "وصلت للحد الأدنى للدفع." : `الحد الأدنى ${money(home.payoutMinimum)}، والأقل يُرحّل للشهر التالي.`}
        </p>
        {!me.identityVerified && (
          <p className="mt-3 flex items-start gap-2 rounded-[14px] bg-amber/10 p-3 text-xs leading-5 text-amber">
            <ShieldCheck size={15} className="mt-0.5 shrink-0" />
            لن نحوّل لك قبل التحقق من هويتك وحساب التحويل. تواصل مع فريق ميل.
          </p>
        )}
      </div>
    </Panel>
  );
}

/** This month from link opens to paying merchants, each bar against the first. */
function MonthFunnel({ home }: { home: Home }) {
  const rows = [
    { label: "فتحوا الرابط", value: home.linkOpens, bar: "from-brand-violet/50 to-brand-indigo/50" },
    { label: "سجّلوا", value: home.merchants.registered, bar: "from-brand-violet to-brand-indigo" },
    { label: "متجر فعّال", value: home.merchants.activated, bar: "from-brand-indigo to-brand-primary" },
    { label: "دفعوا", value: home.merchants.paid, bar: "from-brand-primary to-mint" },
  ];
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <Panel>
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-frost">{monthLabel(home.month)}</p>
        <span className="text-xs text-muted">من الرابط إلى الدفع</span>
      </div>
      <ul className="mt-4 flex flex-col gap-3.5">
        {rows.map((r) => (
          <li key={r.label} className="grid grid-cols-[88px_1fr_44px] items-center gap-3">
            <span className="text-xs text-muted">{r.label}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-glass-strong">
              <span className={`block h-full rounded-full bg-gradient-to-l ${r.bar}`} style={{ width: r.value ? `${Math.max(4, (r.value / max) * 100)}%` : 0 }} />
            </span>
            <span className="text-end text-sm font-semibold tabular-nums text-frost">{r.value}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function MoneyCard({ home }: { home: Home }) {
  const rows: [string, number, string][] = [
    ["معتمدة للدفعة القادمة", home.money.approved, "bg-brand-indigo"],
    ["في كشف الشهر", home.money.inPayout, "bg-brand-primary"],
    ["معلّقة حتى التفعيل أو انتهاء التجربة", home.money.pending, "bg-muted"],
    ["قيد المراجعة", home.money.underReview, "bg-amber"],
    ["دُفعت لك", home.money.paid, "bg-mint"],
  ];
  return (
    <Panel>
      <p className="text-sm font-semibold text-frost">أموالك</p>
      <ul className="mt-2 divide-y divide-field-line text-sm">
        {rows.map(([label, value, dot]) => (
          <li key={label} className="flex items-center justify-between gap-3 py-2.5">
            <span className="flex items-center gap-2 text-muted">
              <span aria-hidden className={`size-2 shrink-0 rounded-full ${dot}`} />
              {label}
            </span>
            <span className="font-semibold tabular-nums text-frost">{money(value)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function RatesCard({ me }: { me: Me }) {
  const r = me.rates;
  const items = r.legacy
    ? [
        [`${r.signupPercent}%`, "من سعر الباقة عند إنشاء المتجر"],
        [`${r.subscriptionPercent}%`, "عند أول اشتراك مدفوع"],
      ]
    : [
        [`${r.signupPercent}%`, `من سعر الشهر عند تفعيل المتجر (${r.minProducts} منتجات، اسم وتوصيل، ومنشور)`],
        [`${r.monthlyPercent}% · ${r.quarterlyPercent}% · ${r.yearlyPercent}%`, `من أول اشتراك خلال ${r.eligibilityDays} يوماً: شهري، 3 أشهر، سنوي`],
        [money(r.unpaidSignupAmount ?? 0), `إذا انتهت التجربة (${r.trialDays} يوماً) بلا دفع`],
      ];
  return (
    <Panel>
      <p className="text-sm font-semibold text-frost">كيف تُحسب عمولتك</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {items.map(([value, label]) => (
          <div key={label} className="rounded-[16px] bg-glass p-3.5">
            <p className="text-base font-semibold tabular-nums text-frost">{value}</p>
            <p className="mt-1 text-xs leading-5 text-muted">{label}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-dim">التجديدات لا عمولة عليها، والاسترداد يخصم نفس النسبة.</p>
    </Panel>
  );
}

/** Ready messages a partner can paste into WhatsApp or a post, each with their link. */
function ShareKit({ me }: { me: Me }) {
  const [copiedAt, setCopiedAt] = useState<number | null>(null);
  const messages = [
    { title: "لصاحب محل", text: `السلام عليكم، تكدر تفتح متجر إلكتروني لمحلك على ميل خلال دقائق: رابط خاص بمتجرك، طلبات واتساب وتوصيل لكل العراق، وتبدي بتجربة مجانية.\nسجّل من هنا: ${me.link}` },
    { title: "لمنشور أو مجموعة", text: `تريد تبيع أونلاين؟ ميل يسويلك متجر إلكتروني جاهز بالذكاء الاصطناعي، مع دفع إلكتروني وتوصيل. جرّبه مجاناً: ${me.link}` },
  ];
  return (
    <Panel>
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-frost">رسائل جاهزة للمشاركة</p>
        <span className="text-xs text-muted">فيها رابطك</span>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {messages.map((m, i) => (
          <div key={m.title} className="flex flex-col rounded-[18px] border border-field-line bg-glass p-4">
            <p className="text-xs font-semibold text-muted">{m.title}</p>
            <p className="mt-2 flex-1 whitespace-pre-line text-sm leading-6 text-frost">{m.text}</p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(m.text).catch(() => undefined);
                  setCopiedAt(i);
                  window.setTimeout(() => setCopiedAt(null), 1500);
                }}
                className="flex h-9 items-center gap-1.5 rounded-[12px] border border-field-line px-3 text-xs font-semibold text-frost hover:bg-glass-strong"
              >
                {copiedAt === i ? <Check size={14} /> : <Copy size={14} />}
                {copiedAt === i ? "تم النسخ" : "نسخ"}
              </button>
              <a href={`https://wa.me/?text=${encodeURIComponent(m.text)}`} target="_blank" rel="noreferrer" className="flex h-9 items-center gap-1.5 rounded-[12px] bg-[#25d366]/15 px-3 text-xs font-semibold text-[#128c4a] dark:text-[#4ade80]">
                <Whatsapp size={14} />
                إرسال
              </a>
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function HomeTab({ me, home }: { me: Me; home: Home }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <LinkCard me={me} />
      </div>
      <BalanceCard me={me} home={home} />
      <div className="lg:col-span-2">
        <MonthFunnel home={home} />
      </div>
      <MoneyCard home={home} />
      <div className="lg:col-span-3">
        <ShareKit me={me} />
      </div>
      <div className="lg:col-span-3">
        <RatesCard me={me} />
      </div>
    </div>
  );
}

function Empty({ icon, title, hint }: { icon: ReactNode; title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <span className="flex size-14 items-center justify-center rounded-[18px] border border-field-line bg-glass text-muted">{icon}</span>
      <p className="text-sm font-semibold text-frost">{title}</p>
      {hint && <p className="max-w-[320px] text-xs leading-5 text-muted">{hint}</p>}
    </div>
  );
}

function MerchantsTab({ merchants }: { merchants: Merchant[] }) {
  const [query, setQuery] = useState("");
  const [state, setState] = useState<Merchant["state"] | "ALL">("ALL");
  const counts = useMemo(() => {
    const c: Partial<Record<Merchant["state"], number>> = {};
    for (const m of merchants) c[m.state] = (c[m.state] ?? 0) + 1;
    return c;
  }, [merchants]);
  const q = query.trim().toLowerCase();
  const shown = merchants.filter(
    (m) => (state === "ALL" || m.state === state) && (!q || [m.store, m.name, m.phone].some((v) => v?.toLowerCase().includes(q))),
  );

  if (!merchants.length)
    return (
      <Panel className="p-0">
        <Empty icon={<Store size={24} />} title="لم يسجّل أحد من رابطك بعد" hint="شارك رابطك مع أصحاب المحلات والتجار، وكل من يسجّل منه يظهر هنا." />
      </Panel>
    );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          {(["ALL", "REGISTERED", "SETTING_UP", "ACTIVE", "PAID", "REJECTED"] as const)
            .filter((k) => k === "ALL" || counts[k])
            .map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setState(k)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${state === k ? "border-transparent bg-frost text-ink" : "border-field-line text-muted hover:text-frost"}`}
              >
                {k === "ALL" ? "الكل" : STATE[k].label}
                <span className="ms-1.5 tabular-nums opacity-70">{k === "ALL" ? merchants.length : counts[k]}</span>
              </button>
            ))}
        </div>
        <label className="flex h-10 items-center gap-2 rounded-[12px] border border-field-line bg-field px-3 sm:w-64">
          <Search size={16} className="shrink-0 text-muted" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث باسم المتجر" aria-label="بحث" className="min-w-0 flex-1 bg-transparent text-sm text-frost placeholder:text-dim focus:outline-none" />
        </label>
      </div>
      <Panel className="p-0">
        {shown.length === 0 ? (
          <Empty icon={<Search size={24} />} title="لا نتائج" hint="جرّب اسماً آخر أو حالة أخرى." />
        ) : (
          <ul className="divide-y divide-field-line">
            {shown.map((m) => (
              <li key={m.id} className="grid grid-cols-[40px_1fr_auto] items-center gap-3 px-4 py-3.5 sm:grid-cols-[40px_1fr_160px_120px_110px] sm:px-5">
                <span className="flex size-10 items-center justify-center rounded-full bg-glass-strong text-muted">
                  <Store size={18} />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-frost">{m.store || m.name || m.phone}</p>
                  <p className="truncate text-xs text-muted">
                    {m.plan ?? "بلا باقة"} · سجّل {day(m.registeredAt)}
                  </p>
                </div>
                <p className="hidden text-xs text-muted sm:block">
                  المهلة حتى <span className="tabular-nums text-frost">{day(m.eligibilityEndsAt)}</span>
                </p>
                <div className="flex justify-end sm:justify-start">
                  <Chip cls={STATE[m.state].cls}>{STATE[m.state].label}</Chip>
                </div>
                <p className={`col-start-3 text-end text-sm font-semibold tabular-nums sm:col-start-auto ${m.commission ? "text-frost" : "text-dim"}`}>{money(m.commission)}</p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function StatementsTab({ statements, entries }: { statements: Statement[]; entries: Entry[] }) {
  const [open, setOpen] = useState<string | null>(statements[0]?.id ?? null);
  const paid = statements.filter((s) => s.status === "PAID").reduce((n, s) => n + s.total, 0);
  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
      <div className="flex flex-col gap-3">
        {statements.length > 0 && (
          <Panel className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted">مجموع ما حُوّل لك</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-frost">{money(paid)}</p>
            </div>
            <span className="flex size-11 items-center justify-center rounded-2xl bg-mint/15 text-mint">
              <Wallet size={20} />
            </span>
          </Panel>
        )}
        {statements.length === 0 && (
          <Panel className="p-0">
            <Empty icon={<FileText size={24} />} title="لا توجد كشوف بعد" hint="يُغلق كشف كل شهر في اليوم الأول من الشهر التالي." />
          </Panel>
        )}
        {statements.map((s) => (
          <Panel key={s.id} className="p-0">
            <button type="button" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)} className="flex w-full items-center justify-between gap-3 p-5 text-right">
              <span>
                <span className="block text-xs text-muted">{monthLabel(s.month)}</span>
                <span className="mt-0.5 block text-lg font-semibold tabular-nums text-frost">{money(s.total)}</span>
              </span>
              <Chip cls={STATEMENT[s.status].cls}>{STATEMENT[s.status].label}</Chip>
            </button>
            {open === s.id && (
              <ul className="mx-5 mb-4 divide-y divide-field-line border-t border-field-line text-sm">
                {(
                  [
                    ["مرحّل من قبل", s.carriedIn],
                    ["الراتب", s.salary],
                    ["عمولات التسجيل", s.signup],
                    ["عمولات أول اشتراك", s.subscription],
                    ["تسويات", s.adjustmentsUp + s.adjustmentsDown],
                    ["استردادات", s.refunds],
                    ["مكافآت وتعديلات", s.bonuses + s.adminAdjustments],
                  ] as [string, number][]
                )
                  .filter(([, v]) => v !== 0)
                  .map(([label, v]) => (
                    <li key={label} className="flex justify-between py-2">
                      <span className="text-muted">{label}</span>
                      <span className={`font-semibold tabular-nums ${v < 0 ? "text-[#ff5252]" : "text-frost"}`}>{money(v)}</span>
                    </li>
                  ))}
                {s.status === "PAID" && s.reference && (
                  <li className="flex justify-between py-2">
                    <span className="text-muted">رقم الحوالة</span>
                    <span dir="ltr" className="font-semibold text-frost">{s.reference}</span>
                  </li>
                )}
              </ul>
            )}
          </Panel>
        ))}
      </div>
      <Panel className="self-start p-0">
        <p className="px-5 pt-5 text-sm font-semibold text-frost">آخر الحركات</p>
        {entries.length === 0 ? (
          <Empty icon={<Clock size={24} />} title="لا حركات بعد" hint="تظهر هنا كل عمولة أو تعديل على رصيدك." />
        ) : (
          <ul className="mt-2 divide-y divide-field-line">
            {entries.slice(0, 30).map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <span>
                  <span className="block text-frost">{KIND[e.kind] ?? e.kind}</span>
                  <span className="block text-xs text-muted">
                    {day(e.effectiveAt)} · {ENTRY_STATUS[e.status] ?? e.status}
                  </span>
                </span>
                <span className={`font-semibold tabular-nums ${e.amount < 0 ? "text-[#ff5252]" : "text-frost"}`}>{money(e.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

/** A join request Mel has not approved yet: no link to share, nothing earned. */
function PendingView({ me }: { me: Me }) {
  const type = JOIN_TYPES.find((t) => t.value === me.type);
  const steps = [
    { label: "أرسلت طلبك", state: "done" },
    { label: "فريق ميل يراجع الطلب", state: "now" },
    { label: "يصلك رابطك على واتساب", state: "next" },
  ] as const;
  return (
    <div className="mx-auto grid max-w-[880px] gap-4 lg:grid-cols-[1.2fr_1fr]">
      <Panel className="relative overflow-hidden">
        <Chip cls="bg-amber/15 text-amber">قيد المراجعة</Chip>
        <p className="mt-4 text-lg font-semibold text-frost">وصلنا طلبك، شكراً لك</p>
        <p className="mt-1 text-sm leading-6 text-muted">عند القبول يصلك رابطك على واتساب ويظهر هنا لتبدأ المشاركة وتتابع تجارك وأرباحك.</p>
        <ol className="mt-6 flex flex-col gap-0">
          {steps.map((s, i) => (
            <li key={s.label} className="relative flex items-center gap-3 pb-5 last:pb-0">
              {i < steps.length - 1 && <span aria-hidden className="absolute start-[13px] top-7 h-[calc(100%-20px)] w-px bg-field-line" />}
              <span
                className={`relative flex size-7 shrink-0 items-center justify-center rounded-full border ${
                  s.state === "done" ? "border-transparent bg-mint text-white" : s.state === "now" ? "border-amber bg-amber/15 text-amber" : "border-field-line text-dim"
                }`}
              >
                {s.state === "done" ? <Check size={14} /> : <span className={`size-2 rounded-full ${s.state === "now" ? "bg-amber" : "bg-field-line"}`} />}
              </span>
              <span className={`text-sm ${s.state === "next" ? "text-muted" : "font-semibold text-frost"}`}>{s.label}</span>
            </li>
          ))}
        </ol>
      </Panel>
      <Panel>
        <p className="text-sm font-semibold text-frost">بيانات الطلب</p>
        <ul className="mt-2 divide-y divide-field-line text-sm">
          {(
            [
              ["الاسم", me.name],
              ["النوع", type?.label ?? me.type],
              ["المحافظة", me.homeGovernorate],
              [type?.area ?? "المنطقة", me.workArea],
            ] as [string, string | null][]
          )
            .filter(([, v]) => v)
            .map(([label, v]) => (
              <li key={label} className="flex justify-between gap-4 py-2.5">
                <span className="shrink-0 text-muted">{label}</span>
                <span className="truncate font-semibold text-frost">{v}</span>
              </li>
            ))}
        </ul>
      </Panel>
    </div>
  );
}

type Tab = "home" | "merchants" | "statements";
const TABS: { key: Tab; label: string; icon: ReactNode }[] = [
  { key: "home", label: "الرئيسية", icon: <LayoutDashboard size={18} /> },
  { key: "merchants", label: "تجاري", icon: <Store size={18} /> },
  { key: "statements", label: "كشوفي", icon: <FileText size={18} /> },
];

function Skeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="h-[200px] animate-pulse rounded-[24px] bg-glass lg:col-span-2" />
      <div className="h-[200px] animate-pulse rounded-[24px] bg-glass" />
      <div className="h-[220px] animate-pulse rounded-[24px] bg-glass lg:col-span-2" />
      <div className="h-[220px] animate-pulse rounded-[24px] bg-glass" />
    </div>
  );
}

export default function Partners() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [tab, setTab] = useState<Tab>("home");
  const [data, setData] = useState<{ me: Me; home: Home; merchants: Merchant[]; statements: Statement[]; entries: Entry[] } | null>(null);
  const [error, setError] = useState("");

  const signOut = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setData(null);
  }, []);

  useEffect(() => {
    if (!token) return;
    let live = true;
    Promise.all([
      call<Me>("/me", { token }),
      call<Home>("/home", { token }),
      call<Merchant[]>("/merchants", { token }),
      call<Statement[]>("/statements", { token }),
      call<Entry[]>("/entries", { token }),
    ])
      .then(([me, home, merchants, statements, entries]) => live && setData({ me, home, merchants, statements, entries }))
      .catch((err) => {
        if (!live) return;
        if (err instanceof Unauthorized) signOut();
        else setError(err instanceof Error ? err.message : "حدث خطأ");
      });
    return () => {
      live = false;
    };
  }, [token, signOut]);

  if (!token)
    return (
      <SignIn
        onToken={(t) => {
          localStorage.setItem(TOKEN_KEY, t);
          setToken(t);
        }}
      />
    );

  const pending = data?.me.status === "PENDING";

  return (
    <div dir="rtl" className="relative min-h-screen overflow-x-clip bg-ink pb-28 font-setar text-right text-frost lg:pb-16">
      <div aria-hidden className="glow pointer-events-none absolute -top-48 end-[-10%] size-[560px] [--glow:#4f60f91a] [--glow-spread:220px] dark:[--glow:#4f60f940]" />
      <header className="sticky top-0 z-30 border-b border-field-line/70 bg-ink/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <img src="/images/landing/mel-mark-light.svg" alt="" aria-hidden className="h-8 w-auto dark:hidden" />
          <img src="/images/landing/mel-mark-white.svg" alt="" aria-hidden className="hidden h-8 w-auto dark:block" />
          <span className="h-6 w-px bg-field-line" aria-hidden />
          <span className="text-sm font-semibold text-frost">شركاء ميل</span>
        </div>
        <div className="flex items-center gap-2">
          {data && (
            <div className="hidden items-center gap-2.5 rounded-full border border-field-line bg-glass py-1 pe-3 ps-1 sm:flex">
              <span className="flex size-8 items-center justify-center rounded-full bg-gradient-to-br from-brand-violet to-brand-indigo text-white">
                <UserGroup size={16} />
              </span>
              <span className="leading-tight">
                <span className="block text-[13px] font-semibold text-frost">{data.me.name}</span>
                {data.me.publicId && <span dir="ltr" className="block text-end text-[11px] text-muted">{data.me.publicId}</span>}
              </span>
            </div>
          )}
          <button type="button" onClick={signOut} className="rounded-full border border-field-line px-3.5 py-2 text-xs font-semibold text-muted transition-colors hover:text-frost">
            خروج
          </button>
        </div>
        </div>
      </header>

      <main className="relative mx-auto mt-6 max-w-[1120px] px-4 sm:px-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-frost sm:text-2xl">{data ? `أهلاً ${data.me.name.split(" ")[0]}` : "…"}</h1>
            {data?.me.publicId && <p dir="ltr" className="text-end text-xs text-muted sm:hidden">{data.me.publicId}</p>}
          </div>
          {data && !pending && (
            <nav className="hidden rounded-full border border-field-line bg-glass p-1 lg:flex">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  aria-current={tab === t.key ? "page" : undefined}
                  className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${tab === t.key ? "bg-frost text-ink" : "text-muted hover:text-frost"}`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </nav>
          )}
        </div>
        {error && (
          <p role="alert" className="mb-4 flex items-center gap-1.5 text-sm text-[#ff5252]">
            <AlertCircle size={14} /> {error}
          </p>
        )}
        {!data ? (
          error ? null : <Skeleton />
        ) : pending ? (
          <PendingView me={data.me} />
        ) : tab === "home" ? (
          <HomeTab me={data.me} home={data.home} />
        ) : tab === "merchants" ? (
          <MerchantsTab merchants={data.merchants} />
        ) : (
          <StatementsTab statements={data.statements} entries={data.entries} />
        )}
      </main>

      {data && !pending && (
        <nav className="fixed inset-x-3 bottom-3 z-20 rounded-[22px] border border-field-line bg-ink-raised/90 shadow-[0_20px_50px_-20px_rgba(4,17,28,0.35)] backdrop-blur-xl lg:hidden">
          <div className="flex p-1.5">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                aria-current={tab === t.key ? "page" : undefined}
                className={`flex flex-1 flex-col items-center gap-1 rounded-[16px] py-2 text-[11px] font-semibold transition-colors ${tab === t.key ? "bg-glass-strong text-frost" : "text-muted"}`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}
