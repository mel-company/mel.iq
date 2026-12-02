import { useTheme } from "@/contexts/ThemeContext";
import { Blocks, Globe02, Percent, Sparkles } from "../icons";
import SectionEyebrow from "./SectionEyebrow";

const FEATURES = [
  {
    icon: Blocks,
    title: "أقسام جاهزة تسحبها وترتّبها",
    body: "بانر، تصنيفات، منتجات، عروض… أضِف القسم واسحبه لمكانه.",
  },
  {
    icon: Sparkles,
    title: "هويتك بألوانك وخطوطك",
    body: "لوحات ألوان جاهزة أو لوحة يولّدها لك المساعد، مع فحص تباين تلقائي.",
  },
  {
    icon: Globe02,
    title: "معاينة فورية ونشر بضغطة",
    body: "جوال، لوحي، سطح مكتب، وضع فاتح وداكن، ثم انشر على نطاقك.",
  },
];

/** Spots in the editor screenshot that carry the store's brand colour, in
 *  the mockup's 744-wide units. */
const BRAND_SPOTS = [
  { left: 47, top: 186, width: 461, height: 124, radius: 10 }, // hero banner
  { left: 46, top: 152, width: 50, height: 19, radius: 5 }, // cart button
  { left: 491, top: 152, width: 18, height: 18, radius: 4 }, // store logo
  { left: 705, top: 159, width: 17, height: 16, radius: 3 }, // primary colour
  { left: 47, top: 404, width: 461, height: 54, radius: 10 }, // added offers strip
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
  const { isDark } = useTheme();

  return (
    <div className="[container-type:inline-size]">
      <div
        aria-hidden
        className="relative aspect-[744/616] w-full"
        style={{ fontSize: "calc(100cqw / 744)" }}
      >
        {/* One theme only — `dark:hidden` still downloads both assets. */}
        {isDark ? (
          <img
            src="/images/landing/web-builder-window.webp"
            srcSet="/images/landing/web-builder-window-744.webp 744w, /images/landing/web-builder-window.webp 1488w"
            sizes="(min-width: 1024px) 744px, 100vw"
            alt=""
            width={1488}
            height={1072}
            loading="lazy"
            decoding="async"
            className="absolute inset-x-0 top-[6.49%] h-auto w-full rounded-[20em] shadow-[0_30em_60em_rgba(5,5,26,0.6)]"
          />
        ) : (
          <img
            src="/images/landing/web-builder-window-light.webp"
            srcSet="/images/landing/web-builder-window-light-744.webp 744w, /images/landing/web-builder-window-light.webp 1488w"
            sizes="(min-width: 1024px) 744px, 100vw"
            alt=""
            width={1488}
            height={1072}
            loading="lazy"
            decoding="async"
            className="absolute inset-x-0 top-[6.49%] h-auto w-full rounded-[20em] shadow-[0_30em_60em_rgba(10,10,60,0.35)]"
          />
        )}

        {/* 2. The hero title, retyped. Painted in the banner's own red so it
            covers the old title, and placed before the colour spots so it
            is re-tinted with the banner. */}
        <div
          className="builder-title pointer-events-none absolute flex items-center justify-start overflow-hidden rounded-[4em] bg-[linear-gradient(90deg,#ec4c45,#e52c46)] ps-[8em] [mask-image:linear-gradient(90deg,transparent,#000_22%)]"
          style={{
            left: "352em",
            top: "211em",
            width: "146em",
            height: "32em",
          }}
        >
          <span
            className="builder-title-type font-bold whitespace-nowrap text-white"
            style={{ fontSize: "19em", lineHeight: 1.6 }}
          >
            عروض الأسبوع
          </span>
        </div>

        {/* 1. The section the drag adds: an offers strip where the brands
            row was. */}
        <div
          className="builder-section pointer-events-none absolute flex origin-top items-center justify-between rounded-[10em] bg-[linear-gradient(90deg,#ff7a3d,#e8304a)] px-[16em]"
          style={{ left: "47em", top: "404em", width: "461em", height: "54em" }}
        >
          <span className="rounded-[7em] bg-white px-[12em] py-[5em] font-bold text-[#e8304a]">
            <span style={{ fontSize: "11em" }}>تسوّق العروض</span>
          </span>
          <span className="flex flex-col items-end text-white">
            <span
              className="font-bold"
              style={{ fontSize: "15em", lineHeight: 1.3 }}
            >
              عروض الأسبوع
            </span>
            <span style={{ fontSize: "10em", lineHeight: 1.3 }}>
              خصم 20٪ على الفواكه والخضار
            </span>
          </span>
        </div>

        {/* 3. The store's brand colour, re-tinted as the cursor taps each
            palette (see `.builder-hue`). */}
        {BRAND_SPOTS.map(({ left, top, width, height, radius }) => (
          <div
            key={`${left}-${top}`}
            className="builder-hue pointer-events-none absolute"
            style={{
              left: `${left}em`,
              top: `${top}em`,
              width: `${width}em`,
              height: `${height}em`,
              borderRadius: `${radius}em`,
            }}
          />
        ))}
        {/* The "selected" ring on the ready palettes. */}
        <div
          className="builder-ring pointer-events-none absolute rounded-[6em] border-[1.6em] border-[#33c5ff]"
          style={{
            left: "578em",
            top: "260.5em",
            width: "25em",
            height: "21em",
          }}
        />

        {/* Where the dragged section will land. */}
        <div
          className="builder-slot pointer-events-none absolute rounded-[10em] border-[1.4em] border-dashed border-[#00a6e8] bg-[#33c5ff]/12"
          style={{ left: "47em", top: "404em", width: "461em", height: "54em" }}
        />

        {/* The text being edited: a selection frame and a small toolbar. */}
        <div className="builder-edit pointer-events-none absolute inset-0">
          <div
            className="absolute rounded-[5em] border-[1.4em] border-dashed border-[#33c5ff]"
            style={{
              left: "349em",
              top: "208em",
              width: "152em",
              height: "38em",
            }}
          />
          <div
            className="absolute flex items-center gap-[10em] rounded-[8em] bg-[#0a0e27] px-[10em] py-[5em] text-white shadow-[0_8em_18em_rgba(3,3,20,0.35)]"
            style={{ left: "405em", top: "180em" }}
            dir="ltr"
          >
            <span className="font-black" style={{ fontSize: "11em" }}>
              B
            </span>
            <span className="italic" style={{ fontSize: "11em" }}>
              I
            </span>
            <span className="h-[12em] w-[1em] bg-white/25" />
            <span style={{ fontSize: "10em" }}>24</span>
            <span className="size-[10em] rounded-full bg-white ring-[1.5em] ring-[#33c5ff]" />
          </div>
        </div>

        {/* The «العروض» section the cursor picks up and drags. */}
        <div
          className="builder-chip absolute flex -rotate-3 items-center gap-[10em] rounded-[12em] border-[1em] border-dashed border-[#00a6e8] bg-white px-[14em] py-[10em] font-medium whitespace-nowrap text-[#101530] shadow-[0_16em_28em_rgba(40,50,110,0.18)] dark:border-[#33c5ff]/90 dark:bg-[#12183b]/98 dark:text-white dark:shadow-[0_20em_22em_rgba(3,3,20,0.6)]"
          style={{ left: "302em", top: "335em" }}
        >
          <Percent size="18em" className="text-[#00a6e8] dark:text-[#33c5ff]" />
          <span style={{ fontSize: "14em" }}>قسم «العروض»</span>
        </div>

        {/* The visitor's cursor. */}
        <div
          className="builder-cursor absolute"
          style={{ left: "320em", top: "372em" }}
          dir="ltr"
        >
          <div className="builder-cursor-press flex origin-top-left items-start">
            <svg
              viewBox="0 0 14 20"
              width="13.6em"
              height="20em"
              className="shrink-0"
            >
              <path
                d="M1 1v16.5l4.6-4.4 3.1 6.4 2.6-1.3-3-6.3H14L1 1Z"
                fill="#33c5ff"
                stroke="#0a0e27"
                strokeWidth="1"
                strokeLinejoin="round"
              />
            </svg>
            <span className="rounded-full bg-[#33c5ff] px-[10em] py-[4em] font-bold leading-normal text-[#0a0e27]">
              <span style={{ fontSize: "12em" }}>أنت</span>
            </span>
          </div>
        </div>

        {/* «متجرك منشور الآن»: the store going live, off the window's corner. */}
        <div
          className="builder-float absolute flex rotate-5 items-center gap-[12em] rounded-[20em] bg-white py-[14em] ps-[14em] pe-[18em] shadow-[0_16em_32em_rgba(40,50,110,0.18)] dark:border-[1em] dark:border-[#00dfa8]/50 dark:bg-[#1a1f45]/96 dark:shadow-[0_20em_22em_rgba(3,3,20,0.6)]"
          style={{ left: "14em", top: "496em" }}
        >
          <span className="flex size-[44em] shrink-0 items-center justify-center rounded-[14em] bg-[#00b88a]/12 text-[#00a07a] dark:bg-[#00dfa8]/15 dark:text-[#00dfa8]">
            <Globe02 size="22em" />
          </span>
          <span className="flex flex-col items-end gap-[2em] whitespace-nowrap text-right">
            <span
              className="font-bold text-[#101530] dark:text-white"
              style={{ fontSize: "15em" }}
            >
              متجرك منشور الآن
            </span>
            <span
              className="text-[#00a07a] dark:text-[#00dfa8]"
              style={{ fontSize: "13em" }}
              dir="ltr"
            >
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
      className="brand-band on-brand relative overflow-hidden px-4 py-24 sm:px-6 lg:py-32"
    >
      {/* Dark only: a deep violet bloom behind the window, as a radial
          gradient (never a large CSS blur). */}
      <div
        aria-hidden
        className="pointer-events-none absolute end-0 top-1/2 hidden size-[620px] -translate-y-1/2 glow [--glow:#3b2a8f30] [--glow-spread:260px] dark:block"
      />

      <div className="relative mx-auto flex max-w-[1296px] flex-col items-center gap-14 lg:flex-row lg:gap-24">
        {/* RTL: the copy comes first and so sits on the right. */}
        <div className="flex w-full max-w-[560px] flex-col gap-7 lg:w-[480px] lg:shrink-0">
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
            className="text-right text-base leading-7 text-frost/78 lg:text-lg lg:leading-8 dark:text-prose"
            style={{ "--reveal-delay": "120ms" } as React.CSSProperties}
          >
            محرّر بصري تشوف فيه متجرك وأنت تعدّله: رتّب الأقسام، غيّر الألوان
            والخطوط، وشاهد النتيجة على الجوال والحاسوب قبل النشر.
          </p>

          <ul className="flex flex-col gap-3">
            {FEATURES.map(({ icon: Icon, title, body }, i) => (
              <li
                key={title}
                data-reveal
                className="flex items-start gap-4 py-1.5"
                style={
                  {
                    "--reveal-delay": `${180 + i * 60}ms`,
                  } as React.CSSProperties
                }
              >
                {/* Light: a soft white fill on the wash, no outline. Dark: a
                    violet-edged tile as the dark frame draws it. */}
                <span
                  aria-hidden
                  className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-white/14 text-white dark:border dark:border-[#7d6bf0]/45 dark:bg-[#17133d] dark:text-[#b9b3ff]"
                >
                  <Icon size={22} />
                </span>
                <span className="flex flex-col gap-1 text-right">
                  <span className="text-lg font-bold text-frost">{title}</span>
                  <span className="text-[15px] leading-6 text-frost/85 dark:text-prose">
                    {body}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div
          data-reveal="zoom"
          className="w-full max-w-[744px] lg:min-w-0 lg:flex-1"
          style={{ "--reveal-delay": "120ms" } as React.CSSProperties}
        >
          <EditorMockup />
        </div>
      </div>
    </section>
  );
}

export default WebBuilderSection;
