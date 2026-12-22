import { useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";

/**
 * Shared surfaces for the partner pages (join page and dashboard): a glass
 * panel on the theme's raised ground, and a small dot-led label.
 */
export const Glass = ({ children, className = "", ...rest }: HTMLAttributes<HTMLDivElement> & { "data-reveal"?: string }) => (
  <div {...rest} className={`rounded-[28px] border border-field-line bg-ink-raised/80 backdrop-blur-xl dark:bg-ink-raised/60 ${className}`}>
    {children}
  </div>
);

/** Props that make an element rise in when scrolled to, `i` steps after its siblings. */
export const reveal = (i = 0) => ({ "data-reveal": "", style: { ["--reveal-delay" as string]: `${i * 90}ms` } });

export const Eyebrow = ({ children }: { children: ReactNode }) => (
  <span className="inline-flex items-center gap-2 rounded-full border border-field-line bg-glass px-3 py-1 text-xs font-semibold text-muted">
    <span aria-hidden className="pn-ping size-1.5 rounded-full bg-brand-primary" />
    {children}
  </span>
);

/**
 * A slider drawn by hand so it looks the same in every browser: a thick
 * track with a gradient fill, a large thumb with the value above it, and
 * labelled stops underneath. Follows the page direction (in RTL the minimum
 * sits on the right), and works with pointer, touch and keyboard.
 */
export function RangeSlider({
  value,
  min,
  max,
  step = 1,
  marks = [],
  label,
  format = String,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  marks?: number[];
  label: string;
  format?: (v: number) => string;
  onChange: (v: number) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const pct = ((value - min) / (max - min)) * 100;
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));

  const fromPointer = (clientX: number) => {
    const el = track.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const rtl = getComputedStyle(el).direction === "rtl";
    const ratio = rtl ? (r.right - clientX) / r.width : (clientX - r.left) / r.width;
    onChange(clamp(min + Math.min(1, Math.max(0, ratio)) * (max - min)));
  };

  const onKey = (e: KeyboardEvent) => {
    const big = Math.max(step, Math.round((max - min) / 10));
    const map: Record<string, number> = {
      ArrowUp: value + step,
      ArrowDown: value - step,
      PageUp: value + big,
      PageDown: value - big,
      Home: min,
      End: max,
    };
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    map.ArrowRight = rtl ? value - step : value + step;
    map.ArrowLeft = rtl ? value + step : value - step;
    if (e.key in map) {
      e.preventDefault();
      onChange(clamp(map[e.key]));
    }
  };

  return (
    <div className="select-none pt-9">
      <div
        ref={track}
        className="relative h-3 cursor-pointer touch-none rounded-full bg-glass-strong"
        onPointerDown={(e) => {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          setDragging(true);
          fromPointer(e.clientX);
        }}
        onPointerMove={(e) => dragging && fromPointer(e.clientX)}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
      >
        <div className="absolute inset-y-0 start-0 rounded-full bg-gradient-to-l from-brand-indigo to-brand-primary rtl:bg-gradient-to-r" style={{ width: `${pct}%` }} />
        {marks.map((m) => (
          <span
            key={m}
            aria-hidden
            className={`absolute top-1/2 size-1.5 -translate-y-1/2 rounded-full ${m <= value ? "bg-white/70" : "bg-dim/40"} ${m === min || m === max ? "hidden" : ""}`}
            style={{ insetInlineStart: `calc(${((m - min) / (max - min)) * 100}% - 3px)` }}
          />
        ))}
        <div className="absolute top-1/2" style={{ insetInlineStart: `${pct}%` }}>
          <span
            className={`pointer-events-none absolute bottom-[22px] start-0 -translate-x-1/2 whitespace-nowrap rounded-lg bg-frost px-2 py-1 text-xs font-semibold tabular-nums text-ink transition-transform rtl:translate-x-1/2 ${dragging ? "scale-110" : ""}`}
          >
            {format(value)}
          </span>
          <span
            role="slider"
            tabIndex={0}
            aria-label={label}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={value}
            aria-valuetext={format(value)}
            onKeyDown={onKey}
            className={`absolute start-0 top-0 block size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-[5px] border-brand-indigo bg-white shadow-[0_6px_18px_-4px_rgba(79,96,249,0.6)] outline-none transition-transform focus-visible:ring-4 focus-visible:ring-brand-indigo/30 rtl:translate-x-1/2 dark:border-brand-primary ${dragging ? "scale-110" : "hover:scale-105"}`}
          />
        </div>
      </div>
      {marks.length > 0 && (
        <div className="relative mt-3 h-4">
          {marks.map((m) => (
            <button
              key={m}
              type="button"
              tabIndex={-1}
              onClick={() => onChange(m)}
              className={`absolute top-0 -translate-x-1/2 text-[11px] tabular-nums transition-colors rtl:translate-x-1/2 ${m === value ? "font-semibold text-frost" : "text-dim hover:text-muted"}`}
              style={{ insetInlineStart: `${((m - min) / (max - min)) * 100}%` }}
            >
              {m}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
