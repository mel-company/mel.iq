import { ChangeEvent, FormEvent, useCallback, useEffect, useState, type ReactNode } from "react";
import { AlertCircle, Check, Copy, Loader2, Share2, Store, FileText, LayoutDashboard } from "@/components/icons";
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
  REGISTERED: { label: "سجّل فقط", cls: "bg-white/5 text-muted" },
  SETTING_UP: { label: "يجهّز متجره", cls: "bg-amber/15 text-amber" },
  ACTIVE: { label: "متجر فعّال", cls: "bg-brand-primary/15 text-brand-primary" },
  PAID: { label: "دفع", cls: "bg-mint/15 text-mint" },
  REJECTED: { label: "مرفوض", cls: "bg-[#ff5252]/15 text-[#ff5252]" },
};

const STATEMENT: Record<Statement["status"], { label: string; cls: string }> = {
  DRAFT: { label: "قيد الاعتماد", cls: "bg-amber/15 text-amber" },
  APPROVED: { label: "معتمد للدفع", cls: "bg-brand-primary/15 text-brand-primary" },
  PROCESSING: { label: "قيد الدفع", cls: "bg-brand-primary/15 text-brand-primary" },
  PAID: { label: "مدفوع", cls: "bg-mint/15 text-mint" },
  FAILED: { label: "يُعاد التحويل", cls: "bg-[#ff5252]/15 text-[#ff5252]" },
  CARRIED_OVER: { label: "مرحّل", cls: "bg-white/5 text-muted" },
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
  <section className={`rounded-[24px] border border-field-line bg-ink-raised/90 p-5 backdrop-blur ${className}`}>{children}</section>
);

const Chip = ({ cls, children }: { cls: string; children: ReactNode }) => (
  <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-bold ${cls}`}>{children}</span>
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
            <h1 className="text-2xl font-extrabold leading-9 text-frost">شركاء ميل</h1>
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
            className="flex h-[52px] w-full items-center justify-center rounded-[14px] bg-gradient-to-l from-brand-violet to-brand-indigo text-[15px] font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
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
              <Link to={PARTNER_PATHS.join} className="font-bold text-frost underline-offset-4 hover:underline">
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

function LinkCard({ me }: { me: Me }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    if (navigator.share) {
      await navigator.share({ title: "ميل", text: "افتح متجرك على ميل", url: me.link }).catch(() => undefined);
    } else {
      await navigator.clipboard.writeText(me.link).catch(() => undefined);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };
  return (
    <Panel className="bg-[linear-gradient(135deg,rgba(117,105,255,0.18),rgba(51,197,255,0.08))]">
      <p className="text-xs font-semibold text-muted">رابطك ورمزك</p>
      <p dir="ltr" className="mt-2 truncate text-left text-lg font-extrabold text-frost">{me.link.replace("https://", "")}</p>
      <p className="mt-1 text-xs text-muted">
        أو يكتب التاجر رمزك عند التسجيل: <span dir="ltr" className="font-bold text-frost">{me.code}</span>
      </p>
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(me.link).catch(() => undefined);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
          }}
          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-[14px] border border-field-line bg-field text-sm font-bold text-frost"
        >
          {copied ? <Check size={16} /> : <Copy size={16} />}
          {copied ? "تم النسخ" : "نسخ الرابط"}
        </button>
        <button type="button" onClick={() => void share()} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-[14px] bg-gradient-to-l from-brand-violet to-brand-indigo text-sm font-bold text-white">
          <Share2 size={16} />
          مشاركة
        </button>
      </div>
    </Panel>
  );
}

function HomeTab({ me, home }: { me: Me; home: Home }) {
  const r = me.rates;
  return (
    <div className="flex flex-col gap-4">
      <LinkCard me={me} />
      <Panel>
        <p className="text-sm font-bold text-frost">{monthLabel(home.month)}</p>
        <div className="mt-4 grid grid-cols-4 gap-2 text-center">
          {[
            ["فتحوا الرابط", home.linkOpens],
            ["سجّلوا", home.merchants.registered],
            ["متجر فعّال", home.merchants.activated],
            ["دفعوا", home.merchants.paid],
          ].map(([label, value]) => (
            <div key={label as string} className="rounded-[14px] bg-field px-1 py-3">
              <p className="text-xl font-extrabold tabular-nums text-frost">{value}</p>
              <p className="mt-0.5 text-[11px] text-muted">{label}</p>
            </div>
          ))}
        </div>
      </Panel>
      <Panel>
        <p className="text-sm font-bold text-frost">أموالك</p>
        <ul className="mt-3 divide-y divide-field-line text-sm">
          {[
            ["معتمدة للدفعة القادمة", home.money.approved, "text-frost"],
            ["في كشف الشهر", home.money.inPayout, "text-brand-primary"],
            ["معلّقة (تنتظر التفعيل أو انتهاء التجربة)", home.money.pending, "text-muted"],
            ["قيد المراجعة", home.money.underReview, "text-amber"],
            ["دُفعت لك", home.money.paid, "text-mint"],
          ].map(([label, value, cls]) => (
            <li key={label as string} className="flex items-center justify-between py-2.5">
              <span className="text-muted">{label}</span>
              <span className={`font-extrabold tabular-nums ${cls}`}>{money(value as number)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs leading-5 text-muted">
          الدفعة القادمة يوم {home.nextPayoutDay}. أقل من {money(home.payoutMinimum)} يُرحّل للشهر التالي.
          {!me.identityVerified && " لن نحوّل لك قبل التحقق من هويتك وحساب التحويل، تواصل مع فريق ميل."}
        </p>
      </Panel>
      <Panel>
        <p className="text-sm font-bold text-frost">كيف تحسب عمولتك</p>
        {r.legacy ? (
          <p className="mt-2 text-sm leading-6 text-muted">
            {r.signupPercent}% من سعر الباقة عند إنشاء المتجر، و{r.subscriptionPercent}% عند أول اشتراك مدفوع.
          </p>
        ) : (
          <ul className="mt-2 list-disc space-y-1 pe-1 ps-5 text-sm leading-6 text-muted">
            <li>{r.signupPercent}% من سعر الشهر للباقة عند تفعيل المتجر ({r.minProducts} منتجات حقيقية، اسم وشعار وتوصيل، ومنشور).</li>
            <li>أول اشتراك مدفوع خلال {r.eligibilityDays} يوم: {r.monthlyPercent}% شهري، {r.quarterlyPercent}% لـ 3 أشهر، {r.yearlyPercent}% سنوي، مما دفعه التاجر فعلاً.</li>
            <li>إذا انتهت التجربة ({r.trialDays} يوم) بلا دفع تصبح عمولة التسجيل {money(r.unpaidSignupAmount ?? 0)}.</li>
            <li>التجديدات لا عمولة عليها، والاسترداد يخصم نفس النسبة.</li>
          </ul>
        )}
      </Panel>
    </div>
  );
}

function MerchantsTab({ merchants }: { merchants: Merchant[] }) {
  if (!merchants.length) return <Panel><p className="py-6 text-center text-sm text-muted">لم يسجّل أحد من رابطك بعد</p></Panel>;
  return (
    <Panel className="p-0">
      <ul className="divide-y divide-field-line">
        {merchants.map((m) => (
          <li key={m.id} className="flex items-center gap-3 px-5 py-3.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-field text-muted">
              <Store size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-frost">{m.store || m.name || m.phone}</p>
              <p className="truncate text-xs text-muted">
                {m.plan ?? "بلا باقة"} · سجّل {day(m.registeredAt)} · المهلة حتى {day(m.eligibilityEndsAt)}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <Chip cls={STATE[m.state].cls}>{STATE[m.state].label}</Chip>
              {m.commission !== 0 && <span className="text-xs font-bold tabular-nums text-frost">{money(m.commission)}</span>}
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function StatementsTab({ statements, entries }: { statements: Statement[]; entries: Entry[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-4">
      {statements.length === 0 && <Panel><p className="py-6 text-center text-sm text-muted">لا توجد كشوف بعد. يُغلق كل شهر يوم 1 من الشهر التالي.</p></Panel>}
      {statements.map((s) => (
        <Panel key={s.id}>
          <button type="button" onClick={() => setOpen(open === s.id ? null : s.id)} className="flex w-full items-center justify-between gap-3 text-right">
            <span>
              <span className="block text-sm font-bold text-frost">{monthLabel(s.month)}</span>
              <span className="mt-0.5 block text-lg font-extrabold tabular-nums text-frost">{money(s.total)}</span>
            </span>
            <Chip cls={STATEMENT[s.status].cls}>{STATEMENT[s.status].label}</Chip>
          </button>
          {open === s.id && (
            <ul className="mt-3 divide-y divide-field-line border-t border-field-line text-sm">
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
                    <span className={`font-bold tabular-nums ${v < 0 ? "text-[#ff5252]" : "text-frost"}`}>{money(v)}</span>
                  </li>
                ))}
              {s.status === "PAID" && (
                <li className="flex justify-between py-2">
                  <span className="text-muted">رقم الحوالة</span>
                  <span dir="ltr" className="font-bold text-frost">{s.reference}</span>
                </li>
              )}
            </ul>
          )}
        </Panel>
      ))}
      {entries.length > 0 && (
        <Panel className="p-0">
          <p className="px-5 pt-4 text-sm font-bold text-frost">آخر الحركات</p>
          <ul className="mt-2 divide-y divide-field-line">
            {entries.slice(0, 30).map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                <span>
                  <span className="block text-frost">{KIND[e.kind] ?? e.kind}</span>
                  <span className="block text-xs text-muted">{day(e.effectiveAt)} · {ENTRY_STATUS[e.status] ?? e.status}</span>
                </span>
                <span className={`font-bold tabular-nums ${e.amount < 0 ? "text-[#ff5252]" : "text-frost"}`}>{money(e.amount)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

/** A join request Mel has not approved yet: no link to share, nothing earned. */
function PendingView({ me }: { me: Me }) {
  const type = JOIN_TYPES.find((t) => t.value === me.type);
  return (
    <div className="flex flex-col gap-4">
      <Panel>
        <span className="inline-flex items-center gap-2 rounded-full bg-amber/15 px-2.5 py-1 text-xs font-bold text-amber">
          <span aria-hidden className="size-1.5 rounded-full bg-amber" />
          قيد المراجعة
        </span>
        <p className="mt-3 text-base font-bold text-frost">وصلنا طلبك</p>
        <p className="mt-1 text-sm leading-6 text-muted">
          يراجع فريق ميل الطلب ويتواصل معك. عند القبول يصلك رابطك على واتساب ويظهر هنا لتبدأ المشاركة.
        </p>
      </Panel>
      <Panel>
        <p className="text-sm font-bold text-frost">بيانات الطلب</p>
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
                <span className="truncate font-bold text-frost">{v}</span>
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

  return (
    <div dir="rtl" className="min-h-screen bg-ink pb-24 font-setar text-right text-frost">
      <header className="mx-auto flex max-w-[560px] items-center justify-between px-5 pt-6">
        <div>
          <p className="text-xs text-muted">شركاء ميل</p>
          <h1 className="text-xl font-extrabold">{data ? `أهلاً ${data.me.name}` : "…"}</h1>
          {data?.me.publicId && <p dir="ltr" className="text-right text-xs text-muted">{data.me.publicId}</p>}
        </div>
        <button type="button" onClick={signOut} className="rounded-full border border-field-line px-3 py-1.5 text-xs text-muted hover:text-frost">
          خروج
        </button>
      </header>
      <main className="mx-auto mt-5 max-w-[560px] px-4">
        {error && (
          <p role="alert" className="mb-4 flex items-center gap-1.5 text-sm text-[#ff5252]">
            <AlertCircle size={14} /> {error}
          </p>
        )}
        {!data ? (
          <div className="flex justify-center py-20 text-muted">
            <Loader2 size={24} className="animate-spin" />
          </div>
        ) : data.me.status === "PENDING" ? (
          <PendingView me={data.me} />
        ) : tab === "home" ? (
          <HomeTab me={data.me} home={data.home} />
        ) : tab === "merchants" ? (
          <MerchantsTab merchants={data.merchants} />
        ) : (
          <StatementsTab statements={data.statements} entries={data.entries} />
        )}
      </main>
      {data?.me.status !== "PENDING" && (
      <nav className="fixed inset-x-0 bottom-0 border-t border-field-line bg-ink-raised/95 backdrop-blur">
        <div className="mx-auto flex max-w-[560px]">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              aria-current={tab === t.key ? "page" : undefined}
              className={`flex flex-1 flex-col items-center gap-1 py-3 text-xs font-bold ${tab === t.key ? "text-brand-primary" : "text-muted"}`}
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

