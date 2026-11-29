import { Blocks, Globe02, Percent, Sparkles } from "../icons";
import SectionEyebrow from "./SectionEyebrow";

const FEATURES = [
  {
    icon: Blocks,
    tint: "bg-[#00b7ff]/10 text-[#0091cc]",
    title: "أقسام جاهزة تسحبها وترتّبها",
    body: "بانر، تصنيفات، منتجات، عروض… أضِف القسم واسحبه لمكانه.",
  },
  {
    icon: Sparkles,
    tint: "bg-[#7d26f7]/10 text-[#7d26f7]",
    title: "هويتك بألوانك وخطوطك",
    body: "لوحات ألوان جاهزة أو لوحة يولّدها لك المساعد، مع فحص تباين تلقائي.",
  },
  {
    icon: Globe02,
    tint: "bg-[#00b7ff]/10 text-[#0091cc]",
    title: "معاينة فورية ونشر بضغطة",
    body: "جوال، لوحي، سطح مكتب، وضع فاتح وداكن، ثم انشر على نطاقك.",
  },
];

/**
 * The Figma "Builder demo" (744×616): the editor window, exported from the
 * frame's own layers, with the floating «published» card, the dragged
 * «العروض» section and the cursor drawn over it in HTML so they keep their
 * shadows over the section's ground. Everything is sized in `em` against a
 * font size of 1/744 of the box's width, so the overlay scales with the
 * window from a phone to the desktop column.
 */
function EditorMockup() {
  return (
    <div className="[container-type:inline-size]">
      <div
        aria-hidden
        className="relative aspect-[744/616] w-full"
        style={{ fontSize: "calc(100cqw / 744)" }}
      >
        {/* Light: the same window with its chrome recoloured light (the
            store canvas inside it is untouched). Dark: the Figma export. */}
        <img
          src="/images/landing/web-builder-window-light.webp"
          srcSet="/images/landing/web-builder-window-light-744.webp 744w, /images/landing/web-builder-window-light.webp 1488w"
          sizes="(min-width: 1024px) 744px, 100vw"
          alt=""
          width={1488}
          height={1072}
          loading="lazy"
          decoding="async"
          className="absolute inset-x-0 top-[6.49%] h-auto w-full rounded-[20em] shadow-[0_24em_60em_rgba(40,50,110,0.16)] dark:hidden"
        />
        <img
          src="/images/landing/web-builder-window.webp"
          srcSet="/images/landing/web-builder-window-744.webp 744w, /images/landing/web-builder-window.webp 1488w"
          sizes="(min-width: 1024px) 744px, 100vw"
          alt=""
          width={1488}
          height={1072}
          loading="lazy"
          decoding="async"
          className="absolute inset-x-0 top-[6.49%] hidden h-auto w-full rounded-[20em] shadow-[0_30em_60em_rgba(5,5,26,0.6)] dark:block"
        />

        {/* The section being dragged, with the visitor's cursor under it. */}
        <div
          className="absolute flex -rotate-3 items-center gap-[10em] rounded-[12em] border-[1em] border-dashed border-[#00a6e8] bg-white px-[14em] py-[10em] font-medium whitespace-nowrap text-[#101530] shadow-[0_16em_28em_rgba(40,50,110,0.18)] dark:border-[#33c5ff]/90 dark:bg-[#12183b]/98 dark:text-white dark:shadow-[0_20em_22em_rgba(3,3,20,0.6)]"
          style={{ left: "302em", top: "335em" }}
        >
          <Percent size="18em" className="text-[#00a6e8] dark:text-[#33c5ff]" />
          <span style={{ fontSize: "14em" }}>قسم «العروض»</span>
        </div>
        <div
          className="absolute flex items-start"
          style={{ left: "320em", top: "372em" }}
          dir="ltr"
        >
          <svg viewBox="0 0 14 20" width="13.6em" height="20em" className="shrink-0">
            <path
              d="M1 1v16.5l4.6-4.4 3.1 6.4 2.6-1.3-3-6.3H14L1 1Z"
              fill="#33c5ff"
              stroke="#0a0e27"
              strokeWidth="1"
              strokeLinejoin="round"
            />
          </svg>
          <span
            className="rounded-full bg-[#33c5ff] px-[10em] py-[4em] font-bold leading-normal text-[#0a0e27]"
          >
            <span style={{ fontSize: "12em" }}>أنت</span>
          </span>
        </div>

        {/* «متجرك منشور الآن»: the store going live, off the window's corner. */}
        <div
          className="absolute flex rotate-5 items-center gap-[12em] rounded-[20em] bg-white py-[14em] ps-[14em] pe-[18em] shadow-[0_16em_32em_rgba(40,50,110,0.18)] dark:border-[1em] dark:border-[#00dfa8]/50 dark:bg-[#1a1f45]/96 dark:shadow-[0_20em_22em_rgba(3,3,20,0.6)]"
          style={{ left: "-30em", top: "496em" }}
        >
          <span className="flex size-[44em] shrink-0 items-center justify-center rounded-[14em] bg-[#00b88a]/12 text-[#00a07a] dark:bg-[#00dfa8]/15 dark:text-[#00dfa8]">
            <Globe02 size="22em" />
          </span>
          <span className="flex flex-col items-end gap-[2em] whitespace-nowrap text-right">
            <span className="font-bold text-[#101530] dark:text-white" style={{ fontSize: "15em" }}>
              متجرك منشور الآن
            </span>
            <span className="text-[#00a07a] dark:text-[#00dfa8]" style={{ fontSize: "13em" }} dir="ltr">
              albaraka.mel.iq
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * «صمّم متجرك بيدك… بدون سطر برمجة»: the store editor (Figma "04 Web Builder",
 * 1173:7382 light, 908:12384 dark). The copy and three feature rows on the
 * right, and on the left the editor window as the Figma draws it. Every feature named
 * here is in mel-editor today: section drag, ready palettes plus the AI
 * palette and contrast badges, device and light/dark preview.
 */
function WebBuilderSection() {
  return (
    <section
      id="editor"
      className="relative overflow-hidden px-4 py-12 sm:px-6 lg:py-20 dark:py-20"
    >
      {/* Dark only: a deep violet bloom behind the window, as a radial
          gradient (never a large CSS blur). */}
      <div
        aria-hidden
        className="pointer-events-none absolute end-0 top-1/2 hidden size-[620px] -translate-y-1/2 glow [--glow:#3b2a8f30] [--glow-spread:260px] dark:block"
      />

      {/* Light: a soft grey panel with a cyan and a violet bloom, set off from
          the bands around it. Dark: the open section as the dark frame draws it. */}
      <div className="relative mx-auto flex max-w-[1400px] flex-col items-center gap-12 overflow-hidden rounded-[28px] bg-[#f5f6fa] px-4 py-12 sm:px-8 lg:flex-row lg:gap-16 lg:rounded-[40px] lg:px-14 lg:py-16 dark:overflow-visible dark:rounded-none dark:bg-transparent dark:p-0">
        <div
          aria-hidden
          className="pointer-events-none absolute -end-30 -top-40 h-90 w-115 glow [--glow:#00b7ff1f] [--glow-spread:150px] dark:hidden"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -start-40 -bottom-40 h-90 w-115 glow [--glow:#7d26f71a] [--glow-spread:150px] dark:hidden"
        />

        {/* RTL: the copy comes first and so sits on the right. */}
        <div className="relative flex w-full max-w-[560px] flex-col gap-7 lg:w-[480px] lg:shrink-0">
          <div data-reveal>
            <SectionEyebrow align="start" as="p">
              متحتاج مصمم بعد
            </SectionEyebrow>
          </div>
          <h2
            data-reveal
            className="text-right text-[32px] font-bold leading-[1.4] text-frost sm:text-[40px] lg:text-[44px] lg:leading-[62px]"
            style={{ "--reveal-delay": "60ms" } as React.CSSProperties}
          >
            صمّم متجرك بيدك…
            <br />
            بدون سطر برمجة
          </h2>
          <p
            data-reveal
            className="text-right text-base leading-7 text-prose lg:text-lg lg:leading-8 dark:text-prose"
            style={{ "--reveal-delay": "120ms" } as React.CSSProperties}
          >
            محرّر بصري تشوف فيه متجرك وأنت تعدّله: رتّب الأقسام، غيّر الألوان
            والخطوط، وشاهد النتيجة على الجوال والحاسوب قبل النشر.
          </p>

          <ul className="flex flex-col gap-3">
            {FEATURES.map(({ icon: Icon, tint, title, body }, i) => (
              <li
                key={title}
                data-reveal
                className="flex items-start gap-4 py-1.5"
                style={{ "--reveal-delay": `${180 + i * 60}ms` } as React.CSSProperties}
              >
                {/* Light: a soft cyan or violet plate, no outline. Dark: a
                    violet-edged tile as the dark frame draws it. */}
                <span
                  aria-hidden
                  className={`flex size-12 shrink-0 items-center justify-center rounded-[14px] ${tint} dark:border dark:border-[#7d6bf0]/45 dark:bg-[#17133d] dark:text-[#b9b3ff]`}
                >
                  <Icon size={22} />
                </span>
                <span className="flex flex-col gap-1 text-right">
                  <span className="text-lg font-bold text-frost">{title}</span>
                  <span className="text-[15px] leading-6 text-prose">
                    {body}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div
          data-reveal="zoom"
          className="relative w-full max-w-[744px] lg:min-w-0 lg:flex-1"
          style={{ "--reveal-delay": "120ms" } as React.CSSProperties}
        >
          <EditorMockup />
        </div>
      </div>
    </section>
  );
}

export default WebBuilderSection;
