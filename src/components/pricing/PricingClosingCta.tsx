import { lazy, Suspense } from "react";
import {
  CATALOGUE,
  readIntro,
  usePlanRows,
} from "../landing/PricingSection";

const PromptComposer = lazy(() => import("../ai/PromptComposer"));

/**
 * The /pricing page's closing panel (Figma 1173:11049 light, 908:31687 dark):
 * the same prompt box as the hero, so a visitor who has compared the plans can
 * start a store without scrolling back up. The reassurance line only states
 * what is true today (see `LANDING_FAQS`); the free month comes from the
 * Basic row's intro offer.
 */
function PricingClosingCta() {
  const { basicRow } = usePlanRows();
  const intro = readIntro(basicRow, CATALOGUE.BASIC.intro);
  const freeMonths = intro.enabled ? intro.freeMonths : 0;

  const reassurance = [
    freeMonths === 1
      ? "الشهر الأول مجاناً"
      : freeMonths > 1
        ? `أول ${freeMonths} أشهر مجاناً`
        : null,
    "بدون بطاقة دفع",
    "إلغاء في أي وقت",
  ].filter(Boolean) as string[];

  return (
    <section className="px-4 pb-16 pt-4 sm:px-6 sm:pt-8 lg:pb-28">
      <div
        data-reveal
        className="relative mx-auto flex max-w-[1280px] flex-col items-center gap-5 overflow-hidden rounded-[28px] border-[1.5px] border-[#00b7ff]/70 bg-white px-3 py-10 sm:gap-7 text-center sm:px-10 lg:rounded-[36px] lg:px-20 lg:py-18 dark:border-[#4f60fa]/45 dark:bg-[#05011a]"
      >
        {/* Two soft blooms, cyan off the top corner and violet off the
            opposite foot, as radial gradients (never a large CSS blur). */}
        <div
          aria-hidden
          className="pointer-events-none absolute -start-30 -top-40 h-90 w-115 glow [--glow:#00b7ff24] [--glow-spread:150px] dark:[--glow:#1b85ff1f]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -end-40 top-40 h-90 w-115 glow [--glow:#7d26f724] [--glow-spread:150px] dark:[--glow:#7d26f72e]"
        />

        <p className="relative bg-gradient-to-l from-[#00b7ff] to-[#7d26f7] bg-clip-text text-xl font-bold text-transparent lg:text-2xl">
          بأقل من خمس دقائق
        </p>
        <h2 className="relative text-[28px] leading-tight font-bold sm:text-3xl text-frost lg:text-5xl">
          متجرك على بُعد جملة واحدة
        </h2>
        <p className="relative max-w-[640px] px-2 text-base leading-7 sm:leading-[30px] text-frost/80 lg:text-lg">
          صِفه الآن، وشاهد ميل يبنيه. عدّله بنفسك، وابدأ البيع اليوم.
        </p>

        <div className="relative w-full max-w-[720px] text-right">
          <Suspense
            fallback={
              <div className="min-h-[200px] w-full animate-pulse rounded-[28px] bg-glass" />
            }
          >
            <PromptComposer />
          </Suspense>
        </div>

        <ul className="relative flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          {reassurance.map((item) => (
            <li key={item} className="flex items-center gap-1.5 text-sm text-prose">
              <span aria-hidden className="size-2 rounded-full bg-[#00b88a]" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default PricingClosingCta;
