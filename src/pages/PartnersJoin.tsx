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

/** A partner's link card and the journey a merchant takes from it. No figures: it is a picture, not data. */
function HeroArt() {
  const steps = [
    { label: "فتح رابطك", bar: "w-full bg-gradient-to-l from-brand-violet to-brand-indigo opacity-60" },
    { label: "أنشأ متجره", bar: "w-[72%] bg-gradient-to-l from-brand-violet to-brand-indigo" },
    { label: "اشترك", bar: "w-[44%] bg-gradient-to-l from-mint to-brand-primary" },
  ];
  return (
    <div className="relative mx-auto w-full max-w-[440px]" aria-hidden>
      <div className="glow absolute inset-10 [--glow:#5b5cf633] [--glow-spread:120px] dark:[--glow:#5b5cf655]" />
      <div className="glow absolute -bottom-6 start-0 size-40 [--glow:#33c5ff26] [--glow-spread:80px]" />
      <Glass className="relative p-5 shadow-[0_30px_80px_-40px_rgba(79,96,249,0.45)]">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-violet to-brand-indigo text-white">
            <LinkIcon size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted">رابطك الخاص</p>
            <p dir="ltr" className="truncate text-right text-sm font-semibold text-frost">mel.iq/?ref=•••••</p>
          </div>
          <span className="rounded-full bg-mint/15 px-2.5 py-1 text-[11px] font-semibold text-mint">نشط</span>
        </div>
        <div className="mt-5 flex flex-col gap-3">
          {steps.map((s) => (
            <div key={s.label} className="flex items-center gap-3">
              <span className="w-20 shrink-0 text-xs text-muted">{s.label}</span>
              <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-glass-strong">
                <span className={`block h-full rounded-full ${s.bar}`} />
              </span>
            </div>
          ))}
        </div>
      </Glass>
      <Glass className="relative -mt-4 me-8 ms-auto w-[78%] p-4 shadow-[0_20px_60px_-36px_rgba(0,223,168,0.5)] sm:me-[-8px]">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-xl bg-mint/15 text-mint">
            <Wallet size={18} />
          </span>
          <div className="flex-1">
            <p className="text-xs text-muted">الدفعة الشهرية</p>
            <span className="mt-1.5 block h-2 w-24 rounded-full bg-glass-strong" />
          </div>
          <Check size={18} className="text-mint" />
        </div>
      </Glass>
    </div>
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

function JoinForm() {
  const navigate = useNavigate();
  const [step, setStep] = useState<"form" | "code">("form");
  const [form, setForm] = useState({ name: "", phone: "", type: "FIELD_REP" as JoinType, governorate: "", area: "", note: "" });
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
      <section className="relative overflow-hidden px-4 pb-10 pt-28 sm:px-6 lg:pb-16 lg:pt-36">
        <div aria-hidden className="glow pointer-events-none absolute -top-40 end-[-10%] size-[620px] [--glow:#33c5ff14] [--glow-spread:260px] dark:[--glow:#1b5c8f38]" />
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

      <HowItWorks />
      <Estimate rates={rates} />

      {/* Form + questions */}
      <section id="join-form" className="scroll-mt-24 px-4 pb-24 pt-8 sm:px-6">
        <div className="mx-auto grid max-w-[1120px] items-start gap-8 lg:grid-cols-[1.35fr_1fr]">
          <JoinForm />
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
