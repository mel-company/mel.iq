import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeftIcon, CreditCard, LinkIcon, Rocket, Wallet, type IconProps } from "@/components/icons";
import type { ComponentType } from "react";
import { PARTNER_PATHS, partnerCall, type PartnerRates } from "@/components/partners/partnerApi";
import SectionEyebrow from "./SectionEyebrow";

/**
 * «شركاء ميل» on the landing page: one short panel with a line about the
 * program, its live rates (standard policy, `GET /partner/join/terms`) and
 * the join link. Everything else lives on the join page.
 *
 * If the rates can't be read they are left out; nothing is invented.
 */
const curve = ([x1, y1]: number[], [x2, y2]: number[]) => `M${x1} ${y1} C${x1} ${(y1 + y2) / 2}, ${x2} ${(y1 + y2) / 2}, ${x2} ${y2}`;

/** Lines in the 420×304 drawing: link card → the two earnings → payout. */
const LINES = [
  curve([210, 78], [325, 130]),
  curve([210, 78], [95, 130]),
  curve([325, 194], [210, 238]),
  curve([95, 194], [210, 238]),
];

function Chip({ icon: Icon, tone, label, value, x }: { icon: ComponentType<IconProps>; tone: string; label: string; value: React.ReactNode; x: number }) {
  return (
    <div className="absolute top-[130px] w-[190px]" style={{ left: x }}>
      <div dir="rtl" className="flex items-center gap-3 rounded-[18px] border border-hairline bg-ink-raised/90 p-3 shadow-[0_20px_50px_-30px_rgba(30,40,120,0.55)] backdrop-blur-xl">
        <span className="relative flex size-9 shrink-0 items-center justify-center rounded-xl border border-hairline bg-glass text-frost">
          <Icon size={17} />
          <span className={`absolute -end-0.5 -top-0.5 size-2.5 rounded-full ring-2 ring-ink-raised ${tone}`} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[12px] text-muted">{label}</span>
          <span className="block text-[17px] font-bold tabular-nums text-frost">{value}</span>
        </span>
      </div>
    </div>
  );
}

/**
 * The partner's link flowing into the two earnings and on into the monthly
 * payout. Drawn in code so it follows the theme; the amounts are the live
 * rates, and are left out when they can't be read.
 */
function PartnersArt({ rates }: { rates: PartnerRates | null | undefined }) {
  const pct = (n?: number) => (rates ? <bdi dir="ltr">+{n ?? 0}%</bdi> : <span className="text-muted">•••</span>);
  return (
    <div aria-hidden className="relative mx-auto h-[240px] w-full max-w-[420px] sm:h-[304px]">
      <div className="glow absolute inset-x-6 top-10 bottom-6 [--glow:#3b82f61a] [--glow-spread:120px] dark:[--glow:#4f60f94d]" />
      <div dir="ltr" className="absolute left-1/2 top-0 h-[304px] w-[420px] -translate-x-1/2 origin-top max-sm:scale-[0.78]">
        <svg className="absolute inset-0 overflow-visible" width={420} height={304} viewBox="0 0 420 304" fill="none">
          <defs>
            <linearGradient id="lp-line" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#94a3b8" stopOpacity="0.3" />
              <stop offset="1" stopColor="#4f60f9" stopOpacity="0.7" />
            </linearGradient>
          </defs>
          {LINES.map((d, i) => (
            <g key={i}>
              <path d={d} stroke="url(#lp-line)" strokeWidth={1.5} />
              <path d={d} className="pn-flow" stroke="#33c5ff" strokeWidth={2} strokeLinecap="round" strokeDasharray="6 120" style={{ ["--pn-delay" as string]: `${i * 0.6}s` }} />
            </g>
          ))}
        </svg>

        {/* Link card */}
        <div className="absolute left-[70px] top-0 w-[280px]">
          <div dir="rtl" className="flex items-center gap-3 rounded-[20px] border border-hairline bg-ink-raised/90 p-3.5 shadow-[0_24px_60px_-30px_rgba(79,96,249,0.6)] backdrop-blur-xl">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#00b7ff] to-[#7d26f7] text-white dark:from-brand-violet dark:to-brand-indigo">
              <LinkIcon size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12px] text-muted">رابطك الخاص</span>
              <span dir="ltr" className="block text-right text-[15px] font-semibold text-frost">mel.iq/?ref=••••</span>
            </span>
            <span className="pn-ping size-2 shrink-0 rounded-full bg-[#33c5ff]" />
          </div>
        </div>

        <Chip x={230} icon={Rocket} tone="bg-amber" label="لما يفعّل متجره" value={pct(rates?.signupPercent)} />
        <Chip x={0} icon={CreditCard} tone="bg-mint" label="لما يدفع أول اشتراك" value={pct(rates?.monthlyPercent)} />

        {/* Payout card */}
        <div className="absolute left-[40px] top-[238px] w-[340px]">
          <div dir="rtl" className="flex items-center gap-3.5 rounded-[20px] border border-hairline bg-ink-raised/90 p-3.5 shadow-[0_24px_60px_-30px_rgba(0,140,110,0.5)] backdrop-blur-xl">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-mint/15 text-mint">
              <Wallet size={19} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-frost">أرباحك</span>
                <span className="text-[11px] text-muted">توصلك أول كل شهر</span>
              </span>
              <span className="mt-2 block h-2 overflow-hidden rounded-full bg-glass-strong">
                <span className="block h-full w-[72%] rounded-full bg-gradient-to-l from-mint to-brand-primary" />
              </span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function PartnersSection() {
  // undefined = loading, null = unavailable.
  const [rates, setRates] = useState<PartnerRates | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    partnerCall<PartnerRates>("/join/terms")
      .then((r) => alive && setRates(r.legacy ? null : r))
      .catch(() => alive && setRates(null));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section id="partners" className="relative scroll-mt-24 px-4 py-16 sm:px-6 lg:py-20">
      <div
        data-reveal
        className="mel-panel relative mx-auto flex max-w-[1100px] flex-col gap-8 rounded-[32px] border border-hairline p-6 sm:p-10 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="flex flex-col items-start gap-4 text-right">
          <SectionEyebrow align="start" as="p">شركاء ميل</SectionEyebrow>
          <h2 className="text-2xl font-bold leading-[1.4] text-frost sm:text-[32px]">تعرف أحد عنده محل؟</h2>
          <p className="max-w-[460px] text-[15px] leading-7 text-muted sm:text-base">
            ساعده يفتح متجره على ميل، وإنت تاخذ نصيبك. كل تاجر يسجّل من رابطك تربح منه، وأرباحك توصلك أول كل شهر.
          </p>
          <Link
            to={PARTNER_PATHS.join}
            className="mt-2 inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-[14px] bg-gradient-to-l from-[#00b7ff] to-[#7d26f7] px-6 text-[15px] font-bold text-white transition-opacity hover:opacity-90 dark:from-brand-violet dark:to-brand-indigo max-sm:w-full"
          >
            صير شريك ويانا
            <ArrowLeftIcon size={18} />
          </Link>
        </div>

        <div className="lg:w-[440px] lg:shrink-0">
          <PartnersArt rates={rates} />
        </div>
      </div>
    </section>
  );
}

export default PartnersSection;
