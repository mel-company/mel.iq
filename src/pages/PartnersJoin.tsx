import { FormEvent, useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Check,
  Clock,
  Instagram,
  LinkIcon,
  Loader2,
  Megaphone,
  Minus,
  Plus,
  Rocket,
  ShieldCheck,
  StoreLocation,
  Wallet,
  type IconProps,
} from "@/components/icons";
import OtpInputs from "@/components/auth/OtpInputs";
import { Field, PhoneInput, SelectInput, TextInput } from "@/components/checkout/fields";
import { MarketingShell } from "@/components/LandingNavbar";
import { usePlanRows } from "@/components/landing/PricingSection";
import {
  JOIN_TYPES,
  PARTNER_CODE_LENGTH,
  PARTNER_PATHS,
  PARTNER_TOKEN_KEY,
  money,
  partnerCall,
  type JoinType,
  type PartnerRates,
} from "@/components/partners/partnerApi";
import { Eyebrow, Glass } from "@/components/partners/PartnerUi";
import { GOVERNORATES } from "@/utils/businessProfile";
import { IQ_LOCAL_PHONE_LENGTH, iqPhoneError, toIqE164, toLocalDigits } from "@/utils/phone";

/**
 * Public MEL Partners join page (mel.iq/partners/join): what partners earn,
 * an earnings estimate on the real plan prices, how it works, and the
 * request form. The applicant proves the phone with a WhatsApp code and is
 * saved as a pending partner; Mel approves in admin «شركاء ميل» and the link
 * arrives on WhatsApp.
 *
 * Every rate and price comes from the API (standard policy, `GET /plan`).
 */

const TYPE_ICON: Record<JoinType, ComponentType<IconProps>> = {
  FIELD_REP: StoreLocation,
  AFFILIATE: Megaphone,
  INFLUENCER: Instagram,
};

const scrollToForm = () => document.getElementById("join-form")?.scrollIntoView({ behavior: "smooth", block: "start" });

// ── Hero illustration (drawn in code) ─────────────────────────────────────

/** Bars for the phone's little month chart: a picture, not anyone's data. */
const PHONE_BARS = [38, 52, 44, 66, 58, 80, 72];

/**
 * A phone showing the partner dashboard, with two notifications floating
 * beside it. Drawn in code so it follows the theme; it holds no amounts.
 */
function HeroArt() {
  return (
    <div className="relative mx-auto h-[520px] w-full max-w-[460px] sm:h-[560px]" aria-hidden>
      <div className="glow absolute inset-x-6 top-16 bottom-10 [--glow:#5b5cf62e] [--glow-spread:140px] dark:[--glow:#5b5cf666]" />
      <div className="glow absolute bottom-4 start-4 size-44 [--glow:#00dfa826] [--glow-spread:90px] dark:[--glow:#00dfa833]" />

      {/* Phone */}
      <div className="absolute start-1/2 top-2 w-[264px] -translate-x-1/2 rotate-[-4deg] rounded-[44px] border border-field-line bg-[#0b0f2a] p-2.5 shadow-[0_50px_90px_-40px_rgba(30,40,120,0.55)] rtl:translate-x-1/2 sm:w-[284px]">
        <div className="relative overflow-hidden rounded-[36px] bg-gradient-to-b from-[#0d1236] to-[#070a22] px-4 pb-6 pt-9 text-white">
          <span className="absolute start-1/2 top-2.5 h-5 w-24 -translate-x-1/2 rounded-full bg-black rtl:translate-x-1/2" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-white/80">شركاء ميل</span>
            <span className="size-6 rounded-full bg-gradient-to-br from-brand-violet to-brand-indigo" />
          </div>
          <div className="mt-4 rounded-[20px] bg-gradient-to-br from-brand-violet via-brand-indigo to-[#2f49d8] p-3.5">
            <p className="text-[9px] text-white/70">رابطك الخاص</p>
            <p dir="ltr" className="mt-1 text-right text-[13px] font-semibold">mel.iq/?ref=•••••</p>
            <div className="mt-3 flex gap-1.5">
              <span className="h-6 flex-1 rounded-lg bg-white" />
              <span className="h-6 flex-1 rounded-lg bg-white/20" />
              <span className="h-6 flex-1 rounded-lg bg-white/20" />
            </div>
          </div>
          <div className="mt-3 rounded-[18px] border border-white/10 bg-white/[0.04] p-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-white/70">هذا الشهر</span>
              <span className="h-1.5 w-10 rounded-full bg-white/15" />
            </div>
            <div className="mt-3 flex h-16 items-end gap-1.5">
              {PHONE_BARS.map((h, i) => (
                <span
                  key={i}
                  className={`flex-1 rounded-t-md ${i === PHONE_BARS.length - 2 ? "bg-gradient-to-t from-brand-indigo to-brand-primary" : "bg-white/15"}`}
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </div>
          <div className="mt-3 flex flex-col gap-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-2.5 rounded-[14px] bg-white/[0.04] p-2.5">
                <span className="flex size-7 items-center justify-center rounded-full bg-white/10 text-white/70">
                  <StoreLocation size={13} />
                </span>
                <span className="flex-1">
                  <span className="block h-1.5 w-20 rounded-full bg-white/30" />
                  <span className="mt-1.5 block h-1.5 w-12 rounded-full bg-white/12" />
                </span>
                <span className={`h-4 w-10 rounded-full ${i === 0 ? "bg-mint/30" : i === 1 ? "bg-brand-primary/25" : "bg-amber/25"}`} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Floating notes */}
      <div className="absolute end-0 top-24 flex items-center gap-3 rounded-[18px] border border-field-line bg-ink-raised/90 px-3.5 py-3 shadow-[0_24px_60px_-30px_rgba(30,40,120,0.5)] backdrop-blur-xl sm:end-[-24px]">
        <span className="flex size-9 items-center justify-center rounded-xl bg-brand-indigo/10 text-brand-indigo dark:bg-brand-primary/15 dark:text-brand-primary">
          <StoreLocation size={18} />
        </span>
        <span>
          <span className="block text-[13px] font-semibold text-frost">تاجر جديد من رابطك</span>
          <span className="block text-[11px] text-muted">أنشأ متجره الآن</span>
        </span>
      </div>
      <div className="absolute bottom-16 start-0 flex items-center gap-3 rounded-[18px] border border-field-line bg-ink-raised/90 px-3.5 py-3 shadow-[0_24px_60px_-30px_rgba(0,140,110,0.5)] backdrop-blur-xl sm:start-[-28px]">
        <span className="flex size-9 items-center justify-center rounded-xl bg-mint/15 text-mint">
          <Wallet size={18} />
        </span>
        <span>
          <span className="block text-[13px] font-semibold text-frost">عمولة معتمدة</span>
          <span className="block text-[11px] text-muted">تُضاف لدفعتك القادمة</span>
        </span>
        <Check size={16} className="ms-1 text-mint" />
      </div>
    </div>
  );
}

// ── Who it's for ──────────────────────────────────────────────────────────

const AUDIENCE: { type: JoinType; title: string; text: string; art: ReactNode }[] = [
  {
    type: "FIELD_REP",
    title: "مندوب ميداني",
    text: "تزور المحلات في منطقتك وتساعد أصحابها يفتحون متجرهم الإلكتروني خلال دقائق.",
    art: (
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={`flex h-10 items-center justify-center rounded-xl border ${i === 4 ? "border-transparent bg-gradient-to-br from-brand-violet to-brand-indigo text-white" : "border-field-line bg-glass text-dim"}`}>
            <StoreLocation size={16} />
          </span>
        ))}
      </div>
    ),
  },
  {
    type: "AFFILIATE",
    title: "مسوّق بالعمولة",
    text: "تنشر رابطك في المجموعات والصفحات، وكل متجر يفتح منه يُحسب لك تلقائياً.",
    art: (
      <div className="flex flex-col gap-2">
        <span className="flex h-10 items-center gap-2 rounded-xl border border-field-line bg-glass px-3">
          <LinkIcon size={15} className="text-muted" />
          <span dir="ltr" className="text-xs font-semibold text-frost">mel.iq/?ref=•••</span>
        </span>
        <div className="flex gap-2">
          {[Megaphone, Rocket, Wallet].map((I, i) => (
            <span key={i} className={`flex h-10 flex-1 items-center justify-center rounded-xl ${i === 0 ? "bg-gradient-to-br from-brand-violet to-brand-indigo text-white" : "border border-field-line bg-glass text-dim"}`}>
              <I size={16} />
            </span>
          ))}
        </div>
      </div>
    ),
  },
  {
    type: "INFLUENCER",
    title: "صانع محتوى",
    text: "تعرّف جمهورك على ميل بمحتوى صادق، ونتفق معك على حملة أو عمولة تناسبك.",
    art: (
      <div className="flex items-center gap-3 rounded-xl border border-field-line bg-glass p-2.5">
        <span className="flex size-[68px] shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand-violet via-brand-indigo to-brand-primary text-white">
          <Instagram size={22} />
        </span>
        <span className="flex-1">
          <span className="block h-2 w-24 rounded-full bg-glass-strong" />
          <span className="mt-2 block h-2 w-16 rounded-full bg-glass-strong" />
          <span className="mt-3 flex gap-1.5">
            <span className="h-5 w-10 rounded-full bg-brand-indigo/15 dark:bg-brand-primary/20" />
            <span className="h-5 w-8 rounded-full bg-glass-strong" />
          </span>
        </span>
      </div>
    ),
  },
];

function Audience({ onPick }: { onPick: (t: JoinType) => void }) {
  return (
    <section className="px-4 py-14 sm:px-6">
      <div className="mx-auto max-w-[1120px]">
        <div className="flex flex-col items-start gap-3 text-right">
          <Eyebrow>لمن البرنامج</Eyebrow>
          <h2 className="text-2xl font-semibold text-frost sm:text-[28px]">اختر الطريقة التي تناسبك</h2>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {AUDIENCE.map((a) => (
            <Glass key={a.type} className="group flex flex-col p-5 text-right transition-colors hover:border-brand-indigo/40 sm:p-6">
              <div className="rounded-[20px] bg-glass p-4">{a.art}</div>
              <p className="mt-5 text-base font-semibold text-frost">{a.title}</p>
              <p className="mt-1.5 flex-1 text-sm leading-6 text-muted">{a.text}</p>
              <button type="button" onClick={() => onPick(a.type)} className="mt-5 self-start rounded-full border border-field-line px-4 py-2 text-[13px] font-semibold text-frost transition-colors group-hover:bg-glass-strong">
                قدّم كـ{a.title}
              </button>
            </Glass>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Earnings estimate ─────────────────────────────────────────────────────

function Estimate({ rates }: { rates: PartnerRates | null }) {
  const { rows } = usePlanRows();
  const [planId, setPlanId] = useState<string>("");
  const [count, setCount] = useState(10);
  const plan = rows.find((r) => r.id === planId) ?? rows[0];
  const price = Number(plan?.monthly_price ?? 0);
  const ready = rates && !rates.legacy && price > 0;
  const signup = ready ? Math.round((price * rates.signupPercent) / 100) : 0;
  const first = ready ? Math.round((price * (rates.monthlyPercent ?? 0)) / 100) : 0;
  const per = signup + first;

  return (
    <section className="relative px-4 py-16 sm:px-6 lg:py-20">
      <div className="mx-auto grid max-w-[1120px] items-center gap-8 lg:grid-cols-[1fr_1.1fr]">
        <div className="flex flex-col items-start gap-4 text-right">
          <Eyebrow>احسب أرباحك</Eyebrow>
          <h2 className="text-2xl font-semibold leading-10 text-frost sm:text-[28px]">كم تربح من كل تاجر</h2>
          <p className="max-w-[460px] text-[15px] leading-7 text-muted">
            مثال على أسعار الباقات الحالية: تاجر يفعّل متجره من رابطك ثم يدفع أول اشتراك شهري. الاشتراكات الأطول تعطيك عمولة على المبلغ الأكبر الذي دفعه.
          </p>
        </div>
        <Glass className="p-5 sm:p-7">
          {!ready ? (
            <div className="h-[260px] animate-pulse rounded-[20px] bg-glass" />
          ) : (
            <div className="flex flex-col gap-6">
              {rows.length > 1 && (
                <div role="radiogroup" aria-label="الباقة" className="flex flex-wrap gap-2">
                  {rows.map((r) => {
                    const on = (plan?.id ?? "") === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setPlanId(r.id)}
                        className={`rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${on ? "border-transparent bg-frost text-ink" : "border-field-line text-muted hover:text-frost"}`}
                      >
                        {r.name}
                        <span className={`ms-1.5 font-normal ${on ? "opacity-70" : ""}`}>{money(Number(r.monthly_price))}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[18px] bg-glass p-4">
                  <p className="text-xs text-muted">عند تفعيل المتجر · {rates.signupPercent}%</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-frost">{money(signup)}</p>
                </div>
                <div className="rounded-[18px] bg-glass p-4">
                  <p className="text-xs text-muted">أول اشتراك شهري · {rates.monthlyPercent}%</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-frost">{money(first)}</p>
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted">تجار في الشهر</span>
                  <span className="flex items-center gap-2">
                    <button type="button" aria-label="أقل" onClick={() => setCount((c) => Math.max(1, c - 1))} className="flex size-8 items-center justify-center rounded-full border border-field-line text-frost">
                      <Minus size={14} />
                    </button>
                    <span className="w-8 text-center text-base font-semibold tabular-nums text-frost">{count}</span>
                    <button type="button" aria-label="أكثر" onClick={() => setCount((c) => Math.min(100, c + 1))} className="flex size-8 items-center justify-center rounded-full border border-field-line text-frost">
                      <Plus size={14} />
                    </button>
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={100}
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  aria-label="عدد التجار في الشهر"
                  className="mt-3 w-full accent-[#4f60f9]"
                />
              </div>
              <div className="flex items-end justify-between gap-4 rounded-[20px] bg-gradient-to-l from-brand-violet to-brand-indigo p-5 text-white">
                <div>
                  <p className="text-xs text-white/75">تقدير الشهر</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums">{money(per * count)}</p>
                </div>
                <p className="text-end text-xs leading-5 text-white/75">
                  {money(per)} عن كل تاجر
                  <br />
                  بالإضافة لأي راتب متفق عليه
                </p>
              </div>
              <p className="text-xs leading-5 text-dim">
                تقدير فقط: يُحسب الاشتراك إذا دُفع خلال {rates.eligibilityDays} يوماً من التسجيل. التاجر الذي تنتهي تجربته ({rates.trialDays} يوماً) بلا دفع تكون عمولته {money(rates.unpaidSignupAmount ?? 0)}.
              </p>
            </div>
          )}
        </Glass>
      </div>
    </section>
  );
}

// ── How it works + questions ──────────────────────────────────────────────

const STEPS = [
  { icon: Rocket, title: "قدّم طلبك", text: "دقيقتان: بياناتك ورقم واتساب يتأكد برمز." },
  { icon: ShieldCheck, title: "نراجع الطلب", text: "يتواصل معك فريق ميل ويفعّل حسابك." },
  { icon: LinkIcon, title: "شارك رابطك", text: "يصلك رابطك على واتساب، وكل متجر يفتح منه يُحسب لك." },
  { icon: Wallet, title: "استلم أرباحك", text: "كشف كل شهر، والدفعة على زين كاش أو كي كارد أو حسابك." },
];

function HowItWorks() {
  return (
    <section className="px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-[1120px]">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <Glass key={s.title} className="relative flex items-start gap-4 p-4 text-right sm:block sm:p-5">
              <div className="flex shrink-0 items-center justify-between">
                <span className="flex size-10 items-center justify-center rounded-2xl border border-field-line bg-glass text-frost">
                  <s.icon size={20} />
                </span>
                <span className="hidden text-xs font-semibold tabular-nums text-dim sm:inline">0{i + 1}</span>
              </div>
              <div>
                <p className="text-[15px] font-semibold text-frost sm:mt-4">{s.title}</p>
                <p className="mt-1 text-sm leading-6 text-muted">{s.text}</p>
              </div>
            </Glass>
          ))}
        </div>
      </div>
    </section>
  );
}

function Questions({ rates }: { rates: PartnerRates | null }) {
  const [open, setOpen] = useState<number | null>(0);
  const items = [
    { q: "متى أستلم أرباحي؟", a: `يُغلق كشف كل شهر في اليوم الأول من الشهر التالي ويُحوّل لك. إذا كان رصيدك أقل من ${money(rates?.payoutMinimum ?? 0)} يُرحّل للشهر التالي.` },
    { q: "متى يُحسب التاجر لي؟", a: `عندما يسجّل من رابطك أو يكتب رمزك، ثم يفعّل متجره (${rates?.minProducts ?? 3} منتجات حقيقية واسم وتوصيل ونشر المتجر).` },
    { q: "هل أحتاج خبرة أو محل؟", a: "لا. يكفي أن تعرف تجاراً أو أصحاب محلات أو لديك جمهور يهتم بالبيع أونلاين." },
    { q: "ماذا أحتاج قبل أول دفعة؟", a: "نتحقق من هويتك ومن أن حساب التحويل باسمك، مرة واحدة فقط." },
  ];
  return (
    <div className="flex flex-col gap-2">
      {items.map((item, i) => {
        const on = open === i;
        return (
          <div key={item.q} className={`rounded-[18px] border transition-colors ${on ? "border-field-line bg-glass" : "border-transparent"}`}>
            <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : i)} className="flex w-full items-center gap-3 px-4 py-3.5 text-right">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-field-line text-muted">{on ? <Minus size={14} /> : <Plus size={14} />}</span>
              <span className="text-sm font-semibold text-frost">{item.q}</span>
            </button>
            {on && <p className="px-4 pb-4 ps-14 text-sm leading-6 text-muted">{item.a}</p>}
          </div>
        );
      })}
    </div>
  );
}

// ── The form ──────────────────────────────────────────────────────────────

function JoinForm({ picked }: { picked: { type: JoinType; at: number } | null }) {
  const navigate = useNavigate();
  const [step, setStep] = useState<"form" | "code">("form");
  const [form, setForm] = useState({ name: "", phone: "", type: "FIELD_REP" as JoinType, governorate: "", area: "", note: "" });
  useEffect(() => {
    if (picked) setForm((f) => ({ ...f, type: picked.type }));
  }, [picked]);
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form, string>>>({});
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const type = JOIN_TYPES.find((t) => t.value === form.type) ?? JOIN_TYPES[0];
  const set = (key: keyof typeof form) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    setError("");
  };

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

  const sendCode = () => {
    const next: typeof errors = {};
    if (!form.name.trim()) next.name = "اكتب اسمك";
    if (!toIqE164(form.phone)) next.phone = iqPhoneError(form.phone);
    if (!form.governorate) next.governorate = "اختر المحافظة";
    if (form.type === "INFLUENCER" && !form.area.trim()) next.area = "أضف رابط صفحتك";
    setErrors(next);
    if (Object.keys(next).length) return;
    void run(async () => {
      await partnerCall("/join/code", { body: { phone: toIqE164(form.phone) } });
      setCode("");
      setStep("code");
    });
  };

  const submit = (value = code) =>
    run(async () => {
      if (value.length !== PARTNER_CODE_LENGTH) throw new Error("أدخل الرمز كاملاً");
      const out = await partnerCall<{ token: string }>("/join", {
        body: {
          phone: toIqE164(form.phone),
          code: Number(value),
          name: form.name.trim(),
          type: form.type,
          homeGovernorate: form.governorate,
          workArea: form.area.trim() || undefined,
          note: form.note.trim() || undefined,
        },
      });
      localStorage.setItem(PARTNER_TOKEN_KEY, out.token);
      navigate(PARTNER_PATHS.dashboard, { replace: true });
    });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (step === "form") sendCode();
    else void submit();
  };

  return (
    <Glass className="p-5 sm:p-8">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5 text-right">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-semibold text-frost">{step === "form" ? "طلب الانضمام" : "تأكيد رقم واتساب"}</h2>
            <p className="text-sm leading-6 text-muted">
              {step === "form" ? "سنرسل رمزاً على واتساب لتأكيد رقمك." : `أدخل الرمز الذي أرسلناه إلى 0${toLocalDigits(form.phone).replace(/^0/, "")}`}
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-field-line px-2.5 py-1 text-xs font-semibold tabular-nums text-muted">{step === "form" ? "1 / 2" : "2 / 2"}</span>
        </div>

        {step === "form" ? (
          <>
            <div role="radiogroup" aria-label="كيف ستعمل معنا" className="grid gap-2 sm:grid-cols-3">
              {JOIN_TYPES.map((t) => {
                const on = form.type === t.value;
                const Icon = TYPE_ICON[t.value];
                return (
                  <button
                    key={t.value}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => set("type")(t.value)}
                    className={`relative flex items-center gap-3 rounded-[18px] border p-3.5 text-right transition-colors sm:flex-col sm:items-start sm:gap-2 ${on ? "border-brand-indigo bg-brand-indigo/[0.07] dark:border-brand-violet dark:bg-brand-violet/10" : "border-field-line hover:border-muted/50"}`}
                  >
                    <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${on ? "bg-gradient-to-br from-brand-violet to-brand-indigo text-white" : "bg-glass-strong text-frost"}`}>
                      <Icon size={18} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-frost">{t.label}</span>
                      <span className="block text-xs leading-5 text-muted">{t.hint}</span>
                    </span>
                    {on && (
                      <span className="absolute end-3 top-3 flex size-5 items-center justify-center rounded-full bg-brand-indigo text-white dark:bg-brand-violet">
                        <Check size={12} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="الاسم الكامل" htmlFor="join-name" error={errors.name}>
                <TextInput id="join-name" autoComplete="name" value={form.name} maxLength={80} onChange={(e) => set("name")(e.target.value)} state={errors.name ? "error" : "default"} placeholder="الاسم كما في الهوية" />
              </Field>
              <Field label="رقم واتساب" htmlFor="join-phone" error={errors.phone}>
                <PhoneInput
                  id="join-phone"
                  value={form.phone}
                  onChange={(e) => set("phone")(toLocalDigits(e.target.value).slice(0, IQ_LOCAL_PHONE_LENGTH + 1))}
                  state={errors.phone ? "error" : "default"}
                  placeholder="7XX XXX XXXX"
                />
              </Field>
              <Field label="المحافظة" htmlFor="join-gov" error={errors.governorate}>
                <SelectInput id="join-gov" value={form.governorate} onChange={(e) => set("governorate")(e.target.value)} state={errors.governorate ? "error" : "default"} placeholder="اختر المحافظة">
                  {GOVERNORATES.map((name) => (
                    <option key={name} value={name} className="bg-ink-raised text-frost">
                      {name}
                    </option>
                  ))}
                </SelectInput>
              </Field>
              <Field label={type.area} htmlFor="join-area" error={errors.area} hint={form.type === "INFLUENCER" ? undefined : "اختياري"}>
                <TextInput
                  id="join-area"
                  value={form.area}
                  maxLength={200}
                  dir={form.type === "INFLUENCER" ? "ltr" : undefined}
                  onChange={(e) => set("area")(e.target.value)}
                  state={errors.area ? "error" : "default"}
                  placeholder={type.areaPlaceholder}
                />
              </Field>
            </div>
            <Field label="عن خبرتك" htmlFor="join-note" hint="اختياري: عملك الحالي، كم تاجراً تعرف، أو حجم جمهورك">
              <TextInput id="join-note" value={form.note} maxLength={300} onChange={(e) => set("note")(e.target.value)} />
            </Field>
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 py-4">
            <OtpInputs
              value={code}
              onChange={(v) => {
                setCode(v);
                setError("");
              }}
              onComplete={(v) => void submit(v)}
              length={PARTNER_CODE_LENGTH}
              status={error ? "error" : "default"}
              disabled={busy}
              autoFocus
            />
          </div>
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
          {busy ? <Loader2 size={18} className="animate-spin" /> : step === "form" ? "إرسال رمز التأكيد" : "إرسال الطلب"}
        </button>
        {step === "code" ? (
          <button type="button" className="text-[13px] text-muted hover:text-frost" onClick={() => setStep("form")}>
            تعديل البيانات
          </button>
        ) : (
          <p className="text-center text-[13px] text-muted">
            شريك بالفعل؟{" "}
            <Link to={PARTNER_PATHS.dashboard} className="font-semibold text-frost underline-offset-4 hover:underline">
              ادخل لوحتك
            </Link>
          </p>
        )}
      </form>
    </Glass>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────

export default function PartnersJoin() {
  const [rates, setRates] = useState<PartnerRates | null>(null);
  const [picked, setPicked] = useState<{ type: JoinType; at: number } | null>(null);
  useEffect(() => {
    partnerCall<PartnerRates>("/join/terms").then(setRates).catch(() => undefined);
  }, []);

  const facts = useMemo(
    () =>
      rates && !rates.legacy
        ? [
            { value: `${rates.signupPercent}%`, label: "عند تفعيل كل متجر" },
            { value: `حتى ${Math.max(rates.monthlyPercent ?? 0, rates.quarterlyPercent ?? 0, rates.yearlyPercent ?? 0)}%`, label: "من أول اشتراك يدفعه" },
            { value: "كل شهر", label: "كشف ودفعة لأرباحك" },
          ]
        : null,
    [rates],
  );

  return (
    <MarketingShell>
      {/* Hero */}
      <section className="relative overflow-hidden px-4 pb-6 pt-28 sm:px-6 lg:pb-10 lg:pt-32">
        <div aria-hidden className="glow pointer-events-none absolute -top-40 end-[-10%] size-[620px] [--glow:#33c5ff14] [--glow-spread:260px] dark:[--glow:#1b5c8f38]" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 [mask-image:radial-gradient(70%_60%_at_50%_30%,black,transparent)]"
          style={{
            backgroundImage: "linear-gradient(rgba(91,92,246,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(91,92,246,0.06) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
          }}
        />
        <div className="relative mx-auto grid max-w-[1120px] items-center gap-12 lg:grid-cols-[1.05fr_1fr]">
          <div className="flex flex-col items-start gap-5 text-right">
            <Eyebrow>شركاء ميل</Eyebrow>
            <h1 className="text-[28px] font-semibold leading-[1.4] text-frost sm:text-4xl sm:leading-[1.35]">
              ساعد التجار يفتحون متاجرهم،
              <br className="hidden sm:block" /> واربح من كل متجر يبدأ من رابطك
            </h1>
            <p className="max-w-[520px] text-[15px] leading-7 text-muted sm:text-base">
              برنامج لمندوبي المبيعات والمسوّقين وصنّاع المحتوى في العراق. تحصل على رابط خاص، وتتابع تجارك وأرباحك من لوحتك، وتستلم دفعتك كل شهر.
            </p>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={scrollToForm} className="flex h-12 items-center rounded-[14px] bg-gradient-to-l from-brand-violet to-brand-indigo px-6 text-[15px] font-semibold text-white transition-opacity hover:opacity-90">
                قدّم طلبك الآن
              </button>
              <Link to={PARTNER_PATHS.dashboard} className="flex h-12 items-center rounded-[14px] border border-field-line px-5 text-[15px] font-semibold text-frost transition-colors hover:bg-glass">
                دخول الشركاء
              </Link>
            </div>
            <div className="mt-2 grid w-full max-w-[560px] grid-cols-3 gap-2">
              {facts
                ? facts.map((f) => (
                    <div key={f.label} className="rounded-[18px] border border-field-line bg-glass px-3 py-3">
                      <p className="text-lg font-semibold tabular-nums text-frost">{f.value}</p>
                      <p className="mt-0.5 text-[11px] leading-4 text-muted sm:text-xs">{f.label}</p>
                    </div>
                  ))
                : [0, 1, 2].map((i) => <div key={i} className="h-[68px] animate-pulse rounded-[18px] bg-glass" />)}
            </div>
          </div>
          <HeroArt />
        </div>
      </section>

      <Audience
        onPick={(type) => {
          setPicked({ type, at: Date.now() });
          scrollToForm();
        }}
      />
      <HowItWorks />
      <Estimate rates={rates} />

      {/* Form + questions */}
      <section id="join-form" className="scroll-mt-24 px-4 pb-24 pt-8 sm:px-6">
        <div className="mx-auto grid max-w-[1120px] items-start gap-8 lg:grid-cols-[1.35fr_1fr]">
          <JoinForm picked={picked} />
          <div className="flex flex-col items-start gap-4 text-right lg:pt-4">
            <Eyebrow>أسئلة سريعة</Eyebrow>
            <div className="w-full">
              <Questions rates={rates} />
            </div>
            <div className="mt-2 flex w-full items-center gap-3 rounded-[18px] border border-field-line p-4">
              <Clock size={20} className="shrink-0 text-muted" />
              <p className="text-sm leading-6 text-muted">نراجع الطلبات خلال أيام العمل، ويصلك الرد على واتساب.</p>
            </div>
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
