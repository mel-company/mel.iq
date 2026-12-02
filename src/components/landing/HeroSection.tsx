import { lazy, Suspense } from "react";
import { useTheme } from "@/contexts/ThemeContext";

const PromptComposer = lazy(() => import("../ai/PromptComposer"));

/** Same outer chrome as the real composer so lazy-load does not shift layout. */
function ComposerFallback() {
  return (
    <div className="w-full" aria-hidden>
      <div className="mx-auto w-full max-w-[791px] rounded-[32px] border border-hairline p-3 backdrop-blur-[50px]">
        <div className="flex flex-col gap-3 rounded-3xl p-3">
          <div className="min-h-[117px] w-full animate-pulse rounded-[18px] bg-glass" />
          <div className="flex items-center justify-between gap-3">
            <div className="flex gap-2">
              <div className="size-11 animate-pulse rounded-xl bg-glass" />
              <div className="size-11 animate-pulse rounded-xl bg-glass" />
            </div>
            <div className="h-11 w-28 animate-pulse rounded-xl bg-glass" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * The hero: the phone mockup on the left, the pitch and the composer on the
 * right, with the whole block collapsing to a single column on narrow
 * viewports (where the mockup moves below the composer rather than being
 * dropped — it is the only picture of the product above the fold).
 */
function HeroSection() {
  const { isDark } = useTheme();

  return (
    <section className="brand-band on-brand relative px-4 pb-16 pt-36 lg:pb-20 lg:pt-48">
      {/* The grounds the Figma frame paints behind the hero: a deep indigo
          wash off the left shoulder and a violet bloom behind the composer. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 hidden overflow-hidden dark:block"
      >
        {/* Dark only: light mode paints the brand wash on the section. */}
        <div className="animate-bloom absolute -start-1/4 top-0 size-[780px] glow [--glow:#4f60f914] [--glow-spread:280px] dark:[--glow:#1b114791] dark:[--glow-spread:320px]" />
        <div
          className="animate-bloom absolute start-1/2 top-1/3 size-[620px] -translate-x-1/2 glow [--glow:#b282ff10] [--glow-spread:260px] dark:[--glow:#3b2a8f38] dark:[--glow-spread:300px]"
          style={{ animationDelay: "-9s" }}
        />
      </div>

      {/* RTL flow: the copy column comes first and so lands on the right,
          leaving the mockup on the left as the frame has it. */}
      <div className="relative mx-auto flex max-w-[1600px] flex-col items-center gap-10 lg:flex-row lg:items-center lg:gap-6">
        <div className="flex w-full flex-col items-center gap-10 lg:flex-1 lg:gap-12">
          {/* Above-fold copy paints immediately — no data-reveal. Opacity-0
              reveals delay LCP until the fade finishes (~0.7s after mount). */}
          <div className="flex w-full max-w-[791px] flex-col items-center gap-6">
            <h1 className="text-display text-center">
              أطلـق مـتجرك الالــكتروني
            </h1>
            <p className="text-lede max-w-[720px] text-center">
              بأقل من خمس دقائق, كل ما تحتاجه للبيع عبر الإنترنت بنظام ذكي
              وتصميم عصري، بدون أي تعقيدات برمجية وبأقل وقت أعدادات
            </p>
          </div>

          <div
            data-reveal
            className="w-full"
            style={{ "--reveal-delay": "80ms" } as React.CSSProperties}
          >
            {/* PromptComposer pulls GenerationProgress, and the AI
                API client — keep it off the critical path so TBT stays low. */}
            <Suspense fallback={<ComposerFallback />}>
              <PromptComposer />
            </Suspense>
          </div>
        </div>

        {/* No data-reveal on the mockup: opacity-0 until reveal-in delays LCP
            when this image is the largest paint. Theme toggle mounts only the
            active asset so mobile does not download both light and dark. */}
        <div className="w-full max-w-[420px] shrink-0 lg:w-[34%] lg:max-w-[560px]">
          {/* WebP + srcset keep the LCP candidate under ~25KB on mobile.
              decoding=sync so the browser prioritizes painting this over
              async decode of below-fold work. */}
          {isDark ? (
            <picture>
              {/* media beats DPR srcset: PSI mobile paints ~380px and was
                  pulling the 840w file for a 2x screen. Lock mobile to 420. */}
              <source
                media="(max-width: 1023px)"
                type="image/webp"
                srcSet="/images/landing/hero-phone-420.webp"
              />
              <source
                media="(min-width: 1024px)"
                type="image/webp"
                srcSet="/images/landing/hero-phone.webp"
              />
              <img
                src="/images/landing/hero-phone-420.webp"
                alt=""
                aria-hidden
                width={658}
                height={781}
                fetchPriority="high"
                decoding="sync"
                draggable={false}
                className="animate-drift pointer-events-none block h-auto w-full select-none"
              />
            </picture>
          ) : (
            <picture>
              <source
                media="(max-width: 1023px)"
                type="image/webp"
                srcSet="/images/landing/hero-phone-light-420.webp"
              />
              <source
                media="(min-width: 1024px)"
                type="image/webp"
                srcSet="/images/landing/hero-phone-light-840.webp"
              />
              <img
                src="/images/landing/hero-phone-light-420.webp"
                alt=""
                aria-hidden
                width={658}
                height={781}
                fetchPriority="high"
                decoding="sync"
                draggable={false}
                className="animate-drift pointer-events-none block h-auto w-full select-none"
              />
            </picture>
          )}
        </div>
      </div>
    </section>
  );
}

export default HeroSection;
