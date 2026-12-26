import { FormEvent, useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Check,
  Clock,
  CreditCard,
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
import { Eyebrow, Glass, RangeSlider, reveal } from "@/components/partners/PartnerUi";
import { PartnersShell } from "@/components/partners/PartnersShell";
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

/** Where the three store chips sit, and where their lines meet the link card (460×520 box). */
const NODES = [
  { x: 0, y: 6, w: 176, icon: StoreLocation, label: "متجر جديد", sub: "سجّل من رابطك", tone: "bg-brand-primary", from: [88, 64], to: [196, 262] },
  { x: 284, y: 58, w: 176, icon: Rocket, label: "تفعيل المتجر", sub: "عمولة التفعيل", tone: "bg-amber", from: [372, 116], to: [276, 262] },
  { x: 36, y: 160, w: 176, icon: CreditCard, label: "أول اشتراك", sub: "عمولة الاشتراك", tone: "bg-mint", from: [124, 218], to: [232, 262] },
];

const curve = ([x1, y1]: number[], [x2, y2]: number[]) => `M${x1} ${y1} C${x1} ${(y1 + y2) / 2}, ${x2} ${(y1 + y2) / 2}, ${x2} ${y2}`;

/**
 * Stores reached through the partner's link, flowing into the link card and
 * on into the monthly payout. Drawn in code so it follows the theme; it
 * holds no amounts.
 */
function HeroArt() {
  return (
    <div className="relative mx-auto h-[420px] w-full max-w-[460px] sm:h-[540px]" aria-hidden>
      <div className="glow absolute inset-x-10 top-40 bottom-16 [--glow:#3b82f61f] [--glow-spread:140px] dark:[--glow:#4f60f955]" />
      <div className="glow absolute bottom-0 start-1/3 size-40 [--glow:#00dfa818] [--glow-spread:90px] dark:[--glow:#00dfa82e]" />

      <div dir="ltr" className="absolute left-1/2 top-0 h-[520px] w-[460px] -translate-x-1/2 origin-top max-sm:scale-[0.78]">
        {/* Lines */}
        <svg className="absolute inset-0 overflow-visible" width={460} height={520} viewBox="0 0 460 520" fill="none">
          <defs>
            <linearGradient id="pn-line" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#94a3b8" stopOpacity="0.25" />
              <stop offset="1" stopColor="#4f60f9" stopOpacity="0.7" />
            </linearGradient>
          </defs>
          {[...NODES.map((n) => curve(n.from, n.to)), "M230 382 L230 420"].map((d, i) => (
            <g key={i}>
              <path d={d} stroke="url(#pn-line)" strokeWidth={1.5} />
              <path d={d} className="pn-flow" stroke="#33c5ff" strokeWidth={2} strokeLinecap="round" strokeDasharray="6 120" style={{ ["--pn-delay" as string]: `${i * 0.5}s` }} />
            </g>
          ))}
        </svg>

        {/* Store chips */}
        {NODES.map((n, i) => (
          <div key={n.label} className="pn-pop absolute" style={{ left: n.x, top: n.y, width: n.w, ["--pn-delay" as string]: `${250 + i * 180}ms` }}>
            <div dir="rtl" className="pn-bob flex items-center gap-3 rounded-[18px] border border-field-line bg-ink-raised/90 p-3 shadow-[0_20px_50px_-30px_rgba(30,40,120,0.55)] backdrop-blur-xl" style={{ ["--pn-bob-delay" as string]: `${-i * 1.7}s` }}>
              <span className="relative flex size-9 shrink-0 items-center justify-center rounded-xl border border-field-line bg-glass text-frost">
                <n.icon size={17} />
                <span className={`absolute -end-0.5 -top-0.5 size-2.5 rounded-full ring-2 ring-ink-raised ${n.tone}`} />
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold text-frost">{n.label}</span>
                <span className="block text-[11px] text-muted">{n.sub}</span>
              </span>
            </div>
          </div>
        ))}

        {/* Link card */}
        <div className="pn-pop absolute left-[85px] top-[262px] w-[290px] [--pn-delay:100ms]">
          <span className="pn-halo absolute -inset-2 rounded-[30px] border border-brand-indigo/30" />
          <div dir="rtl" className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-brand-violet via-brand-indigo to-[#2f49d8] p-4 text-white shadow-[0_30px_70px_-30px_rgba(79,96,249,0.8)]">
            <span className="pointer-events-none absolute -end-10 -top-12 size-36 rounded-full border border-white/15" />
            <span className="pointer-events-none absolute -end-4 -top-6 size-20 rounded-full border border-white/15" />
            <div className="flex items-center gap-2 text-[11px] text-white/75">
              <LinkIcon size={14} />
              رابطك الخاص
            </div>
            <p dir="ltr" className="mt-2 text-right text-lg font-semibold">mel.iq/?ref=•••••</p>
            <div className="mt-3 flex gap-1.5">
              <span className="h-7 flex-1 rounded-lg bg-white/95" />
              <span className="h-7 flex-1 rounded-lg bg-white/20" />
              <span className="h-7 flex-1 rounded-lg bg-white/20" />
            </div>
          </div>
        </div>

        {/* Payout card */}
        <div className="pn-pop absolute left-[60px] top-[420px] w-[340px] [--pn-delay:900ms]">
          <div dir="rtl" className="flex items-center gap-3.5 rounded-[22px] border border-field-line bg-ink-raised/90 p-4 shadow-[0_24px_60px_-30px_rgba(0,140,110,0.5)] backdrop-blur-xl">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-mint/15 text-mint">
              <Wallet size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-frost">دفعتك الشهرية</span>
                <span className="text-[11px] text-muted">أول كل شهر</span>
              </span>
              <span className="mt-2.5 block h-2 overflow-hidden rounded-full bg-glass-strong">
                <span className="pn-fill block h-full w-[72%] rounded-full bg-gradient-to-l from-mint to-brand-primary [--pn-delay:1300ms]" />
              </span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Who it's for ──────────────────────────────────────────────────────────

const AUDIENCE: { type: JoinType; icon: ComponentType<{ size?: number; className?: string }>; title: string; text: string; points: string[] }[] = [
  {
    type: "FIELD_REP",
    icon: StoreLocation,
    title: "مندوب ميداني",
    text: "تزور المحلات في منطقتك وتساعد أصحابها يفتحون متجرهم الإلكتروني خلال دقائق.",
    points: ["تعمل في منطقتك وبوقتك", "تفتح المتجر مع التاجر من موبايله", "راتب ممكن حسب الاتفاق"],
  },
  {
    type: "AFFILIATE",
    icon: Megaphone,
    title: "مسوّق بالعمولة",
    text: "تنشر رابطك في المجموعات والصفحات، وكل متجر يفتح منه يُحسب لك تلقائياً.",
    points: ["رابط خاص ورمز تكتبه للتاجر", "تتابع كل تاجر من لوحتك", "عمولة على التفعيل وأول اشتراك"],
  },
  {
    type: "INFLUENCER",
    icon: Instagram,
    title: "صانع محتوى",
    text: "تعرّف جمهورك على ميل بمحتوى صادق، ونتفق معك على حملة أو عمولة تناسبك.",
    points: ["حملة أو عمولة أو الاثنين", "مواد جاهزة عن ميل", "رابط خاص لكل حملة"],
  },
];

function Audience({ onPick }: { onPick: (t: JoinType) => void }) {
  return (
    <section id="audience" className="scroll-mt-20 px-4 py-10 sm:px-6 lg:py-12">
      <div className="mx-auto max-w-[1120px]">
        <div {...reveal()} className="flex flex-col items-start gap-3 text-right">
          <Eyebrow>لمن البرنامج</Eyebrow>
          <h2 className="text-2xl font-semibold text-frost sm:text-[28px]">اختر الطريقة التي تناسبك</h2>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {AUDIENCE.map((a, i) => (
            <Glass key={a.type} {...reveal(i + 1)} className="group flex flex-col hover:shadow-[0_18px_50px_-28px_rgba(79,96,249,0.55)] p-5 text-right transition-colors hover:border-brand-indigo/40 sm:p-6">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-violet to-brand-indigo text-white shadow-[0_12px_30px_-12px_rgba(79,96,249,0.7)]">
                <a.icon size={22} />
              </span>
              <p className="mt-5 text-lg font-semibold text-frost">{a.title}</p>
              <p className="mt-1.5 text-sm leading-6 text-muted">{a.text}</p>
              <ul className="mt-4 flex flex-1 flex-col gap-2.5 border-t border-field-line pt-4">
                {a.points.map((pt) => (
                  <li key={pt} className="flex items-center gap-2.5 text-sm text-frost">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-mint/15 text-mint">
                      <Check size={12} />
                    </span>
                    {pt}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => onPick(a.type)}
                className="mt-6 flex h-11 items-center justify-center rounded-[14px] border border-field-line text-sm font-semibold text-frost transition-colors group-hover:border-transparent group-hover:bg-gradient-to-l group-hover:from-brand-violet group-hover:to-brand-indigo group-hover:text-white"
              >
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
    <section id="estimate" className="relative scroll-mt-20 px-4 py-10 sm:px-6 lg:py-12">
      <div className="mx-auto grid max-w-[1120px] items-center gap-8 lg:grid-cols-[1fr_1.1fr]">
        <div {...reveal()} className="flex flex-col items-start gap-4 text-right">
          <Eyebrow>احسب أرباحك</Eyebrow>
          <h2 className="text-2xl font-semibold leading-10 text-frost sm:text-[28px]">كم تربح من كل تاجر</h2>
          <p className="max-w-[460px] text-[15px] leading-7 text-muted">
            مثال على أسعار الباقات الحالية: تاجر يفعّل متجره من رابطك ثم يدفع أول اشتراك شهري. الاشتراكات الأطول تعطيك عمولة على المبلغ الأكبر الذي دفعه.
          </p>
        </div>
        <Glass {...reveal(1)} className="p-5 sm:p-7">
          {!ready ? (
            <div className="h-[260px] animate-pulse rounded-[20px] bg-glass" />
          ) : (
            <div className="flex flex-col gap-6">
              {rows.length > 1 && (
                <div>
                  <p className="mb-2 text-xs font-semibold text-muted">باقة التاجر</p>
                  <div role="radiogroup" aria-label="باقة التاجر" className="grid gap-1 rounded-[18px] bg-glass p-1" style={{ gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))` }}>
                    {rows.map((r) => {
                      const on = (plan?.id ?? "") === r.id;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => setPlanId(r.id)}
                          className={`rounded-[14px] px-2 py-2.5 text-center transition-colors ${on ? "bg-ink-raised shadow-[0_6px_20px_-10px_rgba(30,40,120,0.45)] ring-1 ring-field-line" : "hover:bg-glass"}`}
                        >
                          <span className={`block text-[13px] font-semibold ${on ? "text-frost" : "text-muted"}`}>{r.name}</span>
                          <span className="mt-0.5 block text-[11px] tabular-nums text-dim">{money(Number(r.monthly_price))}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-muted">كم تاجر تجلب في الشهر؟</p>
                  <span className="flex items-center gap-1.5">
                    <button type="button" aria-label="أقل" onClick={() => setCount((c) => Math.max(1, c - 1))} className="flex size-7 items-center justify-center rounded-full border border-field-line text-frost transition-colors hover:bg-glass">
                      <Minus size={13} />
                    </button>
                    <button type="button" aria-label="أكثر" onClick={() => setCount((c) => Math.min(50, c + 1))} className="flex size-7 items-center justify-center rounded-full border border-field-line text-frost transition-colors hover:bg-glass">
                      <Plus size={13} />
                    </button>
                  </span>
                </div>
                <RangeSlider value={count} min={1} max={50} marks={[1, 10, 20, 30, 40, 50]} label="عدد التجار في الشهر" format={(v) => `${v} تاجر`} onChange={setCount} />
              </div>
              <div className="overflow-hidden rounded-[22px] bg-gradient-to-l from-brand-violet to-brand-indigo text-white">
                <div className="p-5">
                  <p className="text-xs text-white/75">أرباحك المتوقعة هذا الشهر</p>
                  <p className="mt-1 text-[32px] font-semibold leading-tight tabular-nums">{money(per * count)}</p>
                </div>
                <div className="grid grid-cols-2 border-t border-white/15 text-xs">
                  <div className="p-4">
                    <p className="text-white/70">تفعيل المتجر · {rates.signupPercent}%</p>
                    <p className="mt-1 text-sm font-semibold tabular-nums">{money(signup)} × {count}</p>
                  </div>
                  <div className="border-s border-white/15 p-4">
                    <p className="text-white/70">أول اشتراك شهري · {rates.monthlyPercent}%</p>
                    <p className="mt-1 text-sm font-semibold tabular-nums">{money(first)} × {count}</p>
                  </div>
                </div>
              </div>
              <p className="text-xs leading-5 text-dim">
                تقدير فقط، ولا يشمل أي راتب متفق عليه. يُحسب الاشتراك إذا دُفع خلال {rates.eligibilityDays} يوماً من التسجيل. التاجر الذي تنتهي تجربته ({rates.trialDays} يوماً) بلا دفع تكون عمولته {money(rates.unpaidSignupAmount ?? 0)}.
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
    <section id="how" className="scroll-mt-20 px-4 py-10 sm:px-6 lg:py-12">
      <div className="mx-auto max-w-[1120px]">
        <div {...reveal()} className="flex flex-col items-start gap-3 text-right">
          <Eyebrow>كيف يعمل</Eyebrow>
          <h2 className="text-2xl font-semibold text-frost sm:text-[28px]">من الطلب إلى أول دفعة</h2>
        </div>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <Glass key={s.title} {...reveal(i + 1)} className="relative flex items-start gap-4 p-4 text-right sm:block sm:p-5">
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
    <Glass {...reveal()} className="p-5 sm:p-8">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5 text-right">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-semibold text-frost">{step === "form" ? "طلب الانضمام" : "تأكيد رقم واتساب"}</h2>
            <p className="text-sm leading-6 text-muted">
              {step === "form" ? "سنرسل رمزاً على واتساب لتأكيد رقمك." : `أدخل الرمز الذي أرسلناه إلى 0${toLocalDigits(form.phone).replace(/^0/, "")}`}
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-field-line px-2.5 py-1 text-xs font-semibold tabular-nums text-muted">{step === "form" ? "الخطوة 1 من 2" : "الخطوة 2 من 2"}</span>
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

  // `?type=FIELD_REP` (from the landing page's partners section) opens the
  // form with that type picked.
  useEffect(() => {
    const type = new URLSearchParams(window.location.search).get("type");
    if (!JOIN_TYPES.some((t) => t.value === type)) return;
    setPicked({ type: type as JoinType, at: Date.now() });
    const id = window.setTimeout(scrollToForm, 300);
    return () => window.clearTimeout(id);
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
    <PartnersShell>
      {/* Hero */}
      <section className="relative flex min-h-svh items-center overflow-hidden px-4 pb-10 pt-24 sm:px-6 lg:pt-24">
        <div aria-hidden className="glow pointer-events-none absolute -top-40 end-[-10%] size-[620px] [--glow:#33c5ff14] [--glow-spread:260px] dark:[--glow:#1b5c8f38]" />
        <div className="relative mx-auto grid w-full max-w-[1120px] items-center gap-12 lg:grid-cols-[1.05fr_1fr]">
          <div className="pn-pop flex flex-col items-start gap-5 text-right">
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
      <section id="join-form" className="scroll-mt-24 px-4 pb-12 pt-10 sm:px-6 lg:pb-14 lg:pt-12">
        <div className="mx-auto grid max-w-[1120px] items-start gap-8 lg:grid-cols-[1.35fr_1fr]">
          <JoinForm picked={picked} />
          <div {...reveal(1)} className="flex flex-col items-start gap-4 text-right lg:pt-4">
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
    </PartnersShell>
  );
}
