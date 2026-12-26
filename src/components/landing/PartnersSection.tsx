import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeftIcon } from "@/components/icons";
import { PARTNER_PATHS, partnerCall, type PartnerRates } from "@/components/partners/partnerApi";
import SectionEyebrow from "./SectionEyebrow";

/**
 * «شركاء ميل» on the landing page: one short panel with a line about the
 * program, its live rates (standard policy, `GET /partner/join/terms`) and
 * the join link. Everything else lives on the join page.
 *
 * If the rates can't be read they are left out; nothing is invented.
 */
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

  const facts = rates
    ? [
        { value: <bdi dir="ltr">{rates.signupPercent}%</bdi>, label: "عند تفعيل كل متجر" },
        {
          value: <bdi dir="ltr">{rates.monthlyPercent ?? 0}%</bdi>,
          label: "من أول اشتراك شهري",
        },
      ]
    : null;

  return (
    <section id="partners" className="relative scroll-mt-24 px-4 py-16 sm:px-6 lg:py-20">
      <div
        data-reveal
        className="mel-panel relative mx-auto flex max-w-[1100px] flex-col gap-8 rounded-[32px] border border-hairline p-6 sm:p-10 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="flex flex-col items-start gap-4 text-right">
          <SectionEyebrow align="start" as="p">شركاء ميل</SectionEyebrow>
          <h2 className="text-2xl font-bold leading-[1.4] text-frost sm:text-[32px]">اربح من كل متجر يبدأ من رابطك</h2>
          <p className="max-w-[460px] text-[15px] leading-7 text-muted sm:text-base">
            شارك رابطك مع التجار، وتستلم أرباحك كل شهر.
          </p>
          <Link
            to={PARTNER_PATHS.join}
            className="mt-2 inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-[14px] bg-gradient-to-l from-[#00b7ff] to-[#7d26f7] px-6 text-[15px] font-bold text-white transition-opacity hover:opacity-90 dark:from-brand-violet dark:to-brand-indigo max-sm:w-full"
          >
            انضم لبرنامج الشركاء
            <ArrowLeftIcon size={18} />
          </Link>
        </div>

        {rates !== null && (
          <div className="grid grid-cols-2 gap-3 lg:w-[380px] lg:shrink-0">
            {facts
              ? facts.map((f) => (
                  <div key={f.label} className="rounded-[20px] border border-hairline bg-glass px-5 py-5 text-right">
                    <p className="text-3xl font-bold tabular-nums text-frost sm:text-4xl">{f.value}</p>
                    <p className="mt-2 text-sm text-muted">{f.label}</p>
                  </div>
                ))
              : [0, 1].map((i) => <div key={i} className="h-[112px] animate-pulse rounded-[20px] bg-glass" />)}
          </div>
        )}
      </div>
    </section>
  );
}

export default PartnersSection;
