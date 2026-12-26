import { Link } from "react-router-dom";
import { ArrowLeftIcon, LinkIcon, Rocket, StoreLocation, Wallet, type IconProps } from "@/components/icons";
import type { ComponentType } from "react";
import { PARTNER_PATHS } from "@/components/partners/partnerApi";
import SectionEyebrow from "./SectionEyebrow";

/**
 * «شركاء ميل» on the landing page: a quiet panel with one line about the
 * program and a link to the join page. Merchants read this page too, so it
 * shows no commission rates or money amounts; those live on the join page.
 */
const curve = ([x1, y1]: number[], [x2, y2]: number[]) => `M${x1} ${y1} C${x1} ${(y1 + y2) / 2}, ${x2} ${(y1 + y2) / 2}, ${x2} ${y2}`;

/** Lines in the 420×304 drawing: link card → two new stores → payout. */
const LINES = [
  curve([210, 78], [325, 130]),
  curve([210, 78], [95, 130]),
  curve([325, 194], [210, 238]),
  curve([95, 194], [210, 238]),
];

function Chip({ icon: Icon, tone, label, sub, x }: { icon: ComponentType<IconProps>; tone: string; label: string; sub: string; x: number }) {
  return (
    <div className="absolute top-[130px] w-[190px]" style={{ left: x }}>
      <div dir="rtl" className="flex items-center gap-3 rounded-[18px] border border-hairline bg-ink-raised/90 p-3 shadow-[0_20px_50px_-30px_rgba(30,40,120,0.55)] backdrop-blur-xl">
        <span className="relative flex size-9 shrink-0 items-center justify-center rounded-xl border border-hairline bg-glass text-frost">
          <Icon size={17} />
          <span className={`absolute -end-0.5 -top-0.5 size-2.5 rounded-full ring-2 ring-ink-raised ${tone}`} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold text-frost">{label}</span>
          <span className="block text-[12px] text-muted">{sub}</span>
        </span>
      </div>
    </div>
  );
}

/**
 * The partner's link flowing into two new stores and on into the monthly
 * payout. Drawn in code so it follows the theme; it holds no amounts.
 */
function PartnersArt() {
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

        <Chip x={230} icon={StoreLocation} tone="bg-amber" label="متجر جديد" sub="سجّل من رابطك" />
        <Chip x={0} icon={Rocket} tone="bg-mint" label="متجر جديد" sub="بدأ يبيع" />

        {/* Payout card */}
        <div className="absolute left-[40px] top-[238px] w-[340px]">
          <div dir="rtl" className="flex items-center gap-3.5 rounded-[20px] border border-hairline bg-ink-raised/90 p-3.5 shadow-[0_24px_60px_-30px_rgba(0,140,110,0.5)] backdrop-blur-xl">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-mint/15 text-mint">
              <Wallet size={19} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-frost">أرباحك الشهرية</span>
                <span className="text-[11px] text-muted">أول كل شهر</span>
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
  return (
    <section id="partners" className="relative scroll-mt-24 px-4 py-16 sm:px-6 lg:py-20">
      <div
        data-reveal
        className="mel-panel relative mx-auto flex max-w-[1100px] flex-col gap-8 rounded-[32px] border border-hairline p-6 sm:p-10 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="flex flex-col items-start gap-4 text-right">
          <SectionEyebrow align="start" as="p">شركاء ميل</SectionEyebrow>
          <h2 className="text-section-title" style={{ fontSize: "clamp(1.75rem, 2.4vw, 2.125rem)" }}>تحب تعرّف الناس على ميل؟</h2>
          <p className="max-w-[460px] text-[15px] leading-7 text-muted sm:text-base">
            انضم لبرنامج شركاء ميل، وشارك رابطك مع أصحاب المحلات.
          </p>
          <Link
            to={PARTNER_PATHS.join}
            className="mt-1 inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-[14px] border border-hairline px-5 text-[15px] font-semibold text-frost transition-colors hover:bg-glass max-sm:w-full"
          >
            اعرف أكثر
            <ArrowLeftIcon size={18} />
          </Link>
        </div>

        <div className="lg:w-[440px] lg:shrink-0">
          <PartnersArt />
        </div>
      </div>
    </section>
  );
}

export default PartnersSection;
