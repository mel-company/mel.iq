import type { ReactNode } from "react";

/**
 * Shared surfaces for the partner pages (join page and dashboard): a glass
 * panel on the theme's raised ground, and a small dot-led label.
 */
export const Glass = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <div className={`rounded-[28px] border border-field-line bg-ink-raised/80 backdrop-blur-xl dark:bg-ink-raised/60 ${className}`}>{children}</div>
);

export const Eyebrow = ({ children }: { children: ReactNode }) => (
  <span className="inline-flex items-center gap-2 rounded-full border border-field-line bg-glass px-3 py-1 text-xs font-semibold text-muted">
    <span aria-hidden className="size-1.5 rounded-full bg-brand-primary" />
    {children}
  </span>
);
