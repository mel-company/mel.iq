import { useEffect, useState, type ComponentType } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeftIcon,
  Instagram,
  LinkIcon,
  Megaphone,
  StoreLocation,
  Wallet,
  type IconProps,
} from "@/components/icons";
import { PARTNER_PATHS, partnerCall, type JoinType, type PartnerRates } from "@/components/partners/partnerApi";
import SectionEyebrow from "./SectionEyebrow";

/**
 * «شركاء ميل» on the landing page: what partners earn (live rates from the
 * standard policy, `GET /partner/join/terms`), who the program is for, three
 * steps, and the links to the join page and the partner sign-in.
 *
 * Every rate comes from the API. If it can't be read the numbers are left
 * out and the section still works as a plain invitation.
 */

const AUDIENCE: { type: JoinType; icon: ComponentType<IconProps>; title: string; text: string }[] = [
  { type: "FIELD_REP", icon: StoreLocation, title: "مندوب ميداني", text: "تزور المحلات وتساعد أصحابها يفتحون متجرهم" },
  { type: "AFFILIATE", icon: Megaphone, title: "مسوّق بالعمولة", text: "تنشر رابطك في المجموعات والصفحات" },
  { type: "INFLUENCER", icon: Instagram, title: "صانع محتوى", text: "تعرّف جمهورك على ميل بحملة أو عمولة" },
];

const STEPS = [
  { title: "قدّم طلبك", text: "سجّل برقم واتساب، ونراجع طلبك خلال أيام العمل." },
  { title: "شارك رابطك", text: "يصلك رابط خاص ورمز يكتبه التاجر عند التسجيل." },
  { title: "استلم أرباحك", text: "تتابع تجارك من لوحتك، ودفعتك تصلك كل شهر." },
];

const delay = (ms: number) => ({ "--reveal-delay": `${ms}ms` }) as React.CSSProperties;

function Facts({ rates }: { rates: PartnerRates | null | undefined }) {
  // undefined = still loading, null = unavailable (hide the numbers).
  if (rates === null || rates?.legacy) return null;
  const facts = rates
    ? [
        { value: <bdi dir="ltr">{rates.signupPercent}%</bdi>, label: "عند تفعيل كل متجر" },
        {
          value: (
            <>
              حتى <bdi dir="ltr">{Math.max(rates.monthlyPercent ?? 0, rates.quarterlyPercent ?? 0, rates.yearlyPercent ?? 0)}%</bdi>
            </>
          ),
          label: "من أول اشتراك يدفعه التاجر",
        },
        { value: "كل شهر", label: "كشف ودفعة لأرباحك" },
      ]
    : null;

  return (
    <div data-reveal style={delay(160)} className="grid grid-cols-3 gap-2 sm:gap-3">
      {facts
        ? facts.map((f) => (
            <div key={f.label} className="rounded-[18px] border border-hairline bg-glass px-3 py-3.5 text-right sm:px-4">
              <p className="text-lg font-semibold tabular-nums text-frost sm:text-xl">{f.value}</p>
              <p className="mt-1 text-[11px] leading-4 text-muted sm:text-xs">{f.label}</p>
            </div>
          ))
        : [0, 1, 2].map((i) => <div key={i} className="h-[76px] animate-pulse rounded-[18px] bg-glass" />)}
    </div>
  );
}

function PartnersSection() {
  const [rates, setRates] = useState<PartnerRates | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    partnerCall<PartnerRates>("/join/terms")
      .then((r) => alive && setRates(r))
      .catch(() => alive && setRates(null));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section id="partners" className="relative scroll-mt-24 px-4 py-20 sm:px-6 lg:py-24">
      <div aria-hidden className="pointer-events-none absolute inset-0 hidden dark:block">
        <div className="absolute start-1/2 top-24 h-[420px] w-[60%] -translate-x-1/2 glow [--glow:#1d105240] [--glow-spread:280px]" />
      </div>

      <div className="relative mx-auto max-w-[1200px]">
        <div className="flex flex-col items-center gap-5 text-center">
          <div data-reveal>
            <SectionEyebrow as="p">برنامج شركاء ميل</SectionEyebrow>
          </div>
          <h2 data-reveal style={delay(80)} className="text-section-title max-w-[28ch] text-balance">
            عرّف التجار على ميل واربح من كل متجر
          </h2>
          <p data-reveal style={delay(140)} className="text-lede max-w-[620px]">
            للمندوبين والمسوّقين وصنّاع المحتوى في العراق: رابط خاص بك، لوحة تتابع فيها تجارك، ودفعة شهرية لأرباحك.
          </p>
        </div>

        <div
          data-reveal
          style={delay(200)}
          className="mel-panel mt-12 grid gap-8 rounded-[32px] border border-hairline p-5 sm:p-8 lg:grid-cols-[1.1fr_1fr] lg:gap-10 lg:p-10"
        >
          {/* Earnings, steps and the two links. */}
          <div className="flex flex-col gap-7 text-right">
            <Facts rates={rates} />

            <ol className="flex flex-col gap-4">
              {STEPS.map((s, i) => (
                <li key={s.title} className="flex items-start gap-3.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-glass text-sm font-semibold tabular-nums text-frost">
                    {i + 1}
                  </span>
                  <span className="min-w-0 pt-0.5">
                    <span className="block text-[15px] font-semibold text-frost">{s.title}</span>
                    <span className="mt-0.5 block text-sm leading-6 text-muted">{s.text}</span>
                  </span>
                </li>
              ))}
            </ol>

            <div className="mt-auto flex flex-wrap gap-3">
              <Link
                to={PARTNER_PATHS.join}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-[14px] bg-gradient-to-l from-[#00b7ff] to-[#7d26f7] px-6 text-[15px] font-bold text-white transition-opacity hover:opacity-90 dark:from-brand-violet dark:to-brand-indigo whitespace-nowrap max-sm:w-full"
              >
                انضم لبرنامج الشركاء
                <ArrowLeftIcon size={18} />
              </Link>
              <Link
                to={PARTNER_PATHS.dashboard}
                className="inline-flex h-12 items-center justify-center rounded-[14px] border border-hairline px-5 text-[15px] font-semibold text-frost transition-colors hover:bg-glass whitespace-nowrap max-sm:w-full"
              >
                دخول الشركاء
              </Link>
            </div>
          </div>

          {/* Who it's for: each row opens the join form with that type picked. */}
          <div className="flex flex-col gap-3 text-right">
            <div className="flex items-center gap-3 rounded-[18px] border border-hairline bg-glass px-4 py-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-primary/10 text-brand-primary dark:bg-white/10 dark:text-frost">
                <LinkIcon size={17} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] text-muted">رابطك الخاص</span>
                <span dir="ltr" className="block text-right text-[15px] font-semibold text-frost">
                  mel.iq/?ref=••••
                </span>
              </span>
              <span className="flex items-center gap-1.5 rounded-full bg-mint/15 px-2.5 py-1 text-[11px] font-semibold text-mint">
                <Wallet size={13} />
                دفعة شهرية
              </span>
            </div>

            <p className="mt-2 text-xs font-semibold text-muted">لمن البرنامج</p>
            {AUDIENCE.map((a) => (
              <Link
                key={a.type}
                to={`${PARTNER_PATHS.join}?type=${a.type}`}
                className="group flex items-center gap-3.5 rounded-[18px] border border-hairline p-4 transition-colors hover:border-brand-primary/40 hover:bg-glass"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-hairline bg-glass text-frost">
                  <a.icon size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-frost">{a.title}</span>
                  <span className="mt-0.5 block text-sm leading-6 text-muted">{a.text}</span>
                </span>
                <ArrowLeftIcon size={18} className="shrink-0 text-muted transition-transform group-hover:-translate-x-1 group-hover:text-frost" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default PartnersSection;
