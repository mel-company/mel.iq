import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTheme } from "@/contexts/ThemeContext";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { LEGAL, SOCIALS } from "@/components/landing/SiteFooter";
import { PARTNER_PATHS } from "./partnerApi";

/**
 * The partner program's own frame: its own top bar (not mel.iq's), the page,
 * then the site footer. Kept apart from MarketingShell so the join page can
 * move to partners.mel.iq as it is.
 */

const SECTIONS = [
  { id: "audience", label: "لمن البرنامج" },
  { id: "how", label: "كيف يعمل" },
  { id: "estimate", label: "احسب أرباحك" },
  { id: "join-form", label: "التقديم" },
];

const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

function ThemeButton() {
  const { isDark, canToggleTheme, toggleTheme } = useTheme();
  if (!canToggleTheme) return null;
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "التبديل للوضع الفاتح" : "التبديل للوضع الداكن"}
      className="flex size-10 items-center justify-center rounded-full text-muted transition-colors hover:bg-glass hover:text-frost"
    >
      <svg className="size-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        {isDark ? (
          <path d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
        ) : (
          <path d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
        )}
      </svg>
    </button>
  );
}

function PartnersNav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color] duration-300 ${
        scrolled ? "border-field-line bg-ink/75 backdrop-blur-xl" : "border-transparent bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between gap-4 px-4 sm:h-[72px] sm:px-6">
        <div className="flex items-center gap-8">
          <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="flex items-center gap-2.5" aria-label="شركاء ميل">
            <img src="/images/landing/mel-mark-light.svg" alt="" aria-hidden className="h-8 w-auto dark:hidden" />
            <img src="/images/landing/mel-mark-white.svg" alt="" aria-hidden className="hidden h-8 w-auto dark:block" />
            <span className="h-5 w-px bg-field-line" />
            <span className="text-[15px] font-semibold text-frost">شركاء ميل</span>
          </button>
          <nav className="hidden items-center gap-1 lg:flex">
            {SECTIONS.map((s) => (
              <button key={s.id} type="button" onClick={() => go(s.id)} className="rounded-full px-3.5 py-2 text-sm text-muted transition-colors hover:bg-glass hover:text-frost">
                {s.label}
              </button>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <ThemeButton />
          <Link to={PARTNER_PATHS.dashboard} className="hidden h-10 items-center rounded-full px-4 text-sm font-semibold text-frost transition-colors hover:bg-glass sm:flex">
            دخول الشركاء
          </Link>
          <button
            type="button"
            onClick={() => go("join-form")}
            className="flex h-10 items-center rounded-full bg-gradient-to-l from-brand-violet to-brand-indigo px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 sm:px-5"
          >
            قدّم طلبك
          </button>
        </div>
      </div>
    </header>
  );
}

/** A short footer for the partner pages: mark, a few links, socials. */
function PartnersFooter() {
  const links = [{ label: "ميل", to: "/" }, { label: "تواصل معنا", to: "/contact" }, ...LEGAL.slice(0, 2)];
  return (
    <footer className="relative border-t border-field-line px-4 py-6 sm:px-6">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link to="/" className="flex items-center gap-2" aria-label="ميل — الصفحة الرئيسية">
            <img src="/images/landing/mel-mark-light.svg" alt="" aria-hidden className="h-6 w-auto dark:hidden" />
            <img src="/images/landing/mel-mark-white.svg" alt="" aria-hidden className="hidden h-6 w-auto dark:block" />
            <span className="text-sm font-semibold text-frost">شركاء ميل</span>
          </Link>
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            {links.map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="transition-colors hover:text-frost">{l.label}</Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex items-center justify-between gap-4 sm:justify-end">
          <ul className="flex items-center gap-1">
            {SOCIALS.map(({ label, Icon, href }) => (
              <li key={label}>
                <a href={href} target="_blank" rel="noreferrer noopener" aria-label={label} className="flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-glass hover:text-frost">
                  <Icon size={15} />
                </a>
              </li>
            ))}
          </ul>
          <p dir="ltr" className="text-xs text-dim">© 2026 mel.iq</p>
        </div>
      </div>
    </footer>
  );
}

export function PartnersShell({ children }: { children: ReactNode }) {
  useScrollReveal();
  return (
    <div className="min-h-screen bg-ink font-setar font-light text-frost">
      {/* The grid runs behind the whole page, fading towards the edges. */}
      <div aria-hidden className="partners-grid pointer-events-none fixed inset-0 [mask-image:radial-gradient(140%_110%_at_50%_45%,black_60%,transparent)]" />
      <PartnersNav />
      <main className="relative">{children}</main>
      <PartnersFooter />
    </div>
  );
}
