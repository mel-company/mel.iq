import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, Loader2 } from "@/components/icons";
import AuthShell from "@/components/auth/AuthShell";
import OtpInputs from "@/components/auth/OtpInputs";
import { Field, PhoneInput, SelectInput, TextInput } from "@/components/checkout/fields";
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
import { GOVERNORATES } from "@/utils/businessProfile";
import { IQ_LOCAL_PHONE_LENGTH, iqPhoneError, toIqE164, toLocalDigits } from "@/utils/phone";

/**
 * Public MEL Partners join page (mel.iq/partners/join). Someone fills in who
 * they are, proves the phone with a WhatsApp code, and is saved as a pending
 * partner. Mel reviews the request in admin «شركاء ميل»; on approval they get
 * their link on WhatsApp. Meanwhile the dashboard shows "under review".
 *
 * The rates shown are the live standard policy (GET /partner/join/terms),
 * never numbers written here.
 */

function Terms({ rates, type }: { rates: PartnerRates | null; type: JoinType }) {
  if (type === "INFLUENCER") {
    return (
      <p className="text-sm leading-6 text-muted">
        نتفق مع صنّاع المحتوى على العمولة أو الحملة حسب الجمهور، بعد مراجعة طلبك.
      </p>
    );
  }
  if (!rates) return <div className="h-24 animate-pulse rounded-[14px] bg-field" />;
  if (rates.legacy) {
    return (
      <p className="text-sm leading-6 text-muted">
        {rates.signupPercent}% من سعر الباقة عند إنشاء المتجر، و{rates.subscriptionPercent}% عند أول اشتراك مدفوع.
      </p>
    );
  }
  return (
    <ul className="flex flex-col divide-y divide-field-line text-sm">
      <li className="flex items-start justify-between gap-4 py-2.5">
        <span className="text-muted">عند تفعيل متجر من رابطك</span>
        <span className="shrink-0 font-bold text-frost">{rates.signupPercent}% من سعر الشهر</span>
      </li>
      {(
        [
          ["أول اشتراك شهري", rates.monthlyPercent],
          ["أول اشتراك 3 أشهر", rates.quarterlyPercent],
          ["أول اشتراك سنوي", rates.yearlyPercent],
        ] as [string, number | undefined][]
      ).map(([label, pct]) => (
        <li key={label} className="flex items-start justify-between gap-4 py-2.5">
          <span className="text-muted">{label}</span>
          <span className="shrink-0 font-bold text-frost">{pct}% مما دفعه</span>
        </li>
      ))}
      <li className="flex items-start justify-between gap-4 py-2.5">
        <span className="text-muted">الدفعة الشهرية</span>
        <span className="shrink-0 font-bold text-frost">من {money(rates.payoutMinimum ?? 0)}</span>
      </li>
      <li className="pt-2.5 text-xs leading-5 text-dim">
        عمولة الاشتراك عن أول اشتراك يدفعه التاجر خلال {rates.eligibilityDays} يوم من تسجيله. التاجر يبدأ بتجربة مجانية {rates.trialDays} يوم، والتجديدات لا عمولة عليها.
      </li>
    </ul>
  );
}

const STEPS = ["قدّم طلبك", "نراجع الطلب", "يصلك رابطك على واتساب"];

export default function PartnersJoin() {
  const navigate = useNavigate();
  const [rates, setRates] = useState<PartnerRates | null>(null);
  const [step, setStep] = useState<"form" | "code">("form");
  const [form, setForm] = useState({ name: "", phone: "", type: "FIELD_REP" as JoinType, governorate: "", area: "", note: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form, string>>>({});
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    partnerCall<PartnerRates>("/join/terms").then(setRates).catch(() => undefined);
  }, []);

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
    <AuthShell>
      <div className="mt-10 grid w-full max-w-[980px] items-start gap-5 sm:mt-0 lg:grid-cols-[1fr_460px]">
        {/* What partners get. Comes first on a phone, sits beside the form on a wide screen. */}
        <section className="order-1 flex flex-col gap-5 rounded-[32px] border border-field-line bg-ink-raised/70 p-6 text-right backdrop-blur sm:p-8 lg:order-2 lg:mt-6">
          <div className="flex flex-col gap-1.5">
            <p className="text-xs font-semibold text-muted">شركاء ميل</p>
            <h1 className="text-xl font-extrabold leading-8 text-frost">اربح من كل متجر يفتح على ميل من رابطك</h1>
            <p className="text-sm leading-6 text-muted">
              ساعد التجار يفتحون متاجرهم الإلكترونية على ميل، واحصل على عمولة عن كل متجر يتفعّل وعن أول اشتراك يدفعه.
            </p>
          </div>
          <div className="rounded-[20px] bg-field/60 p-4">
            <p className="mb-1 text-sm font-bold text-frost">كم تربح</p>
            <Terms rates={rates} type={form.type} />
          </div>
          <ol className="flex flex-col gap-3">
            {STEPS.map((label, i) => (
              <li key={label} className="flex items-center gap-3 text-sm text-frost">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-field-line bg-field text-xs font-bold text-muted">
                  {i + 1}
                </span>
                {label}
              </li>
            ))}
          </ol>
        </section>

        <div className="order-2 w-full rounded-[32px] bg-ink-raised p-6 text-right sm:p-9 lg:order-1">
          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-[18px]">
            <div className="flex flex-col gap-1.5">
              <h2 className="text-2xl font-extrabold leading-9 text-frost">{step === "form" ? "طلب انضمام" : "تأكيد الرقم"}</h2>
              <p className="text-sm leading-[21px] text-muted">
                {step === "form" ? "املأ بياناتك وسنرسل لك رمزاً على واتساب لتأكيد رقمك." : `أرسلنا رمزاً على واتساب إلى 0${toLocalDigits(form.phone).replace(/^0/, "")}`}
              </p>
            </div>

            {step === "form" ? (
              <>
                <div className="flex flex-col gap-2">
                  <span className="text-[13px] font-semibold leading-5 text-muted">كيف ستعمل معنا</span>
                  <div role="radiogroup" aria-label="كيف ستعمل معنا" className="grid gap-2">
                    {JOIN_TYPES.map((t) => {
                      const on = form.type === t.value;
                      return (
                        <button
                          key={t.value}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => set("type")(t.value)}
                          className={`flex items-center gap-3 rounded-[14px] border px-4 py-3 text-right transition-colors ${on ? "border-brand-primary bg-brand-primary/10" : "border-field-line bg-field hover:border-white/20"}`}
                        >
                          <span aria-hidden className={`flex size-[18px] shrink-0 items-center justify-center rounded-full border-[1.5px] ${on ? "border-brand-primary" : "border-field-line"}`}>
                            {on && <span className="size-2 rounded-full bg-brand-primary" />}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-sm font-bold text-frost">{t.label}</span>
                            <span className="block text-xs text-muted">{t.hint}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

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
                <Field label="عن خبرتك" htmlFor="join-note" hint="اختياري: عملك الحالي، عدد التجار الذين تعرفهم، أو حجم جمهورك">
                  <TextInput id="join-note" value={form.note} maxLength={300} onChange={(e) => set("note")(e.target.value)} />
                </Field>
              </>
            ) : (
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
              {busy ? <Loader2 size={18} className="animate-spin" /> : step === "form" ? "إرسال الرمز" : "إرسال الطلب"}
            </button>
            {step === "code" ? (
              <button type="button" className="text-[13px] text-muted hover:text-frost" onClick={() => setStep("form")}>
                تعديل البيانات
              </button>
            ) : (
              <p className="text-center text-[13px] text-muted">
                شريك بالفعل؟{" "}
                <Link to={PARTNER_PATHS.dashboard} className="font-bold text-frost underline-offset-4 hover:underline">
                  ادخل لوحتك
                </Link>
              </p>
            )}
          </form>
        </div>
      </div>
    </AuthShell>
  );
}
