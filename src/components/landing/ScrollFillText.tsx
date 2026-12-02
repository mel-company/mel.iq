import { useEffect, useRef } from "react";

export type FillSegment = { text: string; className?: string };

/**
 * Text that starts faint and fills in, word by word in reading order, as the
 * block scrolls through the viewport. Scroll position is written once per
 * frame to `--fill` (0…1) on the wrapper; each word's opacity is derived from
 * it in CSS, so React never re-renders while scrolling.
 *
 * The fill starts when the block's top reaches 90% of the viewport and is
 * complete when its bottom reaches 40%, easing between scroll steps. Reduced motion shows it fully filled.
 */
function ScrollFillText({
  paragraphs,
  className = "",
}: {
  /** Each paragraph is a list of segments, so a bold lead can share a line. */
  paragraphs: { segments: FillSegment[]; className?: string }[];
  className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.setProperty("--fill", "1");
      return;
    }
    // `target` follows the scroll; `shown` eases toward it every frame, so a
    // wheel step that jumps 100px still fills in as a smooth sweep.
    let frame = 0;
    let target = 0;
    let shown = 0;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const start = vh * 0.9;
      const end = vh * 0.4;
      // Progress runs from top-at-start to bottom-at-end.
      const p = (start - r.top) / (start - end + r.height);
      target = Math.min(Math.max(p, 0), 1);
    };
    const tick = () => {
      shown += (target - shown) * 0.08;
      if (Math.abs(target - shown) < 0.0005) shown = target;
      el.style.setProperty("--fill", shown.toFixed(4));
      frame = shown === target ? 0 : requestAnimationFrame(tick);
    };
    const onScroll = () => {
      measure();
      if (!frame) frame = requestAnimationFrame(tick);
    };
    measure();
    shown = target;
    el.style.setProperty("--fill", shown.toFixed(4));
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const total = paragraphs.reduce(
    (n, p) => n + p.segments.reduce((m, s) => m + s.text.trim().split(/\s+/).length, 0),
    0,
  );
  let index = 0;

  return (
    <div ref={root} className={className} style={{ "--fill": 0, "--words": total } as React.CSSProperties}>
      {paragraphs.map((p, pi) => (
        <p key={pi} className={p.className}>
          {p.segments.map((s, si) => (
            <span key={si} className={s.className}>
              {s.text
                .trim()
                .split(/\s+/)
                .map((word, wi) => {
                  const i = index++;
                  return (
                    <span key={wi}>
                      <span className="scroll-fill-word" style={{ "--i": i } as React.CSSProperties}>
                        {word}
                      </span>{" "}
                    </span>
                  );
                })}
            </span>
          ))}
        </p>
      ))}
    </div>
  );
}

export default ScrollFillText;
