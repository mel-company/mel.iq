import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpLeft, ExternalLink, LayoutDashboard, Sparkle } from "./icons";
import { useAuth } from "../contexts/AuthContext";
import { useStorefrontUrl } from "../hooks/useStorefrontUrl";
import { useHasStore } from "../hooks/useHasStore";
import { FOCUS_PROMPT_STATE } from "../utils/promptHandoff";
import { useScrollReveal } from "../hooks/useScrollReveal";
import FloatingThemeToggle from "./FloatingThemeToggle";
import SiteFooter from "./landing/SiteFooter";

/**
 * The redesigned marketing chrome.
 *
 * The landing page is one long page (about / features / …). Pricing and
 * contact are their own routes (`/pricing`, `/contact`).
 */
const NAV_ITEMS = [
  { label: "من نحن", hash: "#about" },
  { label: "الميزات", hash: "#features" },
  { label: "التطبيق", hash: "#download" },
  { label: "الباقات", to: "/pricing" },
  { label: "تواصل معنا", to: "/contact" },
] as const;

type NavItem = (typeof NAV_ITEMS)[number];

/**
 * The landing section each item lights up for while it is on screen. Route
 * items (/pricing, /contact) still link to their own pages, but the landing
 * page has a section of the same name, so they highlight over it too.
 */
const SECTION_FOR_INDEX = NAV_ITEMS.map((item) =>
  "hash" in item ? item.hash.replace("#", "") : item.to.replace("/", ""),
);

/**
 * The active nav item, per the Figma navbar: bold, a 1px underline, and a
 * soft fade up to it. Purple on the white bar, white over the hero's brand
 * wash, lilac in dark.
 */
const ACTIVE_ON_WHITE =
  "border-[#7d26f7] text-[#7d26f7] bg-[linear-gradient(180deg,rgba(178,130,255,0)_0%,rgba(178,130,255,0.15)_100%)]";
const ACTIVE_OVER_WASH =
  "border-white text-white bg-[linear-gradient(180deg,rgba(255,255,255,0)_0%,rgba(255,255,255,0.22)_100%)]";
const ACTIVE_DARK =
  "dark:border-[#b282ff] dark:text-white dark:bg-[linear-gradient(180deg,rgba(178,130,255,0)_0%,rgba(178,130,255,0.15)_100%)]";

/**
 * The «M» mark. Light mode on the white bar uses the Figma light logo (ink
 * with the cyan accents); over the hero's wash and in dark the same artwork
 * in white. Both are cropped to the glyph: 40px on desktop (Figma has 52, which Ali found too big).
 */
// Both marks stay mounted and cross-fade, so switching between the white and
// the coloured mark (menu closing, page scrolling off the hero) never flashes.
function BrandMark({ overHero, className }: { overHero: boolean; className: string }) {
  return (
    <span className="relative inline-grid">
      <img
        src="/images/landing/mel-mark-light.svg"
        alt=""
        aria-hidden
        className={`${className} col-start-1 row-start-1 object-contain transition-opacity duration-300 dark:opacity-0 ${overHero ? "opacity-0" : "opacity-100"}`}
      />
      <img
        src="/images/landing/mel-mark-white.svg"
        alt=""
        aria-hidden
        className={`${className} col-start-1 row-start-1 object-contain transition-opacity duration-300 dark:opacity-100 ${overHero ? "opacity-100" : "opacity-0"}`}
      />
    </span>
  );
}

function navItemHref(item: NavItem): string {
  if ("to" in item) return item.to;
  return `/${item.hash}`;
}

function AuthActions({ onNavigate, inMenu = false }: { onNavigate?: () => void; inMenu?: boolean }) {
  // On the phone menu's brand panel the hairline outline disappears, so the
  // outlined buttons get a white edge and a soft white fill there.
  const outline = inMenu
    ? "border-white/30 bg-white/10 text-white hover:bg-white/15"
    : "border-hairline text-frost hover:bg-glass";
  const { user, loading } = useAuth();
  const storefrontUrl = useStorefrontUrl();
  const { hasStore, loading: storesLoading } = useHasStore();

  if (loading || storesLoading) {
    return <div className="h-15 w-[187px] animate-pulse rounded-[18px] bg-glass" />;
  }

  if (user) {
    return (
      <>
        {storefrontUrl && (
          <a
            href={storefrontUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onNavigate}
            className={`flex h-15 w-full items-center justify-center gap-2 rounded-[18px] border ${outline} px-4 text-base transition-colors sm:w-[187px]`}
          >
            <ExternalLink size={16} />
            زيارة متجري
          </a>
        )}
        {/* No store yet means an empty dashboard, so the slot points at the
            prompt that creates one instead. */}
        {hasStore ? (
          <Link
            to="/dashboard"
            onClick={onNavigate}
            className="flex h-15 w-full items-center justify-center gap-2 rounded-[18px] border border-white/15 bg-origin-border bg-[linear-gradient(90deg,#7d26f7_0%,#00b7ff_100%)] dark:bg-[linear-gradient(90deg,#4f60f9_0%,#7569ff_100%)] px-4 text-base font-bold text-white transition-opacity hover:opacity-90 sm:w-[187px]"
          >
            <LayoutDashboard size={16} />
            لوحة التحكم
          </Link>
        ) : (
          <Link
            to="/"
            state={FOCUS_PROMPT_STATE}
            onClick={onNavigate}
            className="flex h-15 w-full items-center justify-center gap-2 rounded-[18px] border border-white/15 bg-origin-border bg-[linear-gradient(90deg,#7d26f7_0%,#00b7ff_100%)] dark:bg-[linear-gradient(90deg,#4f60f9_0%,#7569ff_100%)] px-4 text-base font-bold text-white transition-opacity hover:opacity-90 sm:w-[187px]"
          >
            <Sparkle size={16} />
            أنشئ متجرك
          </Link>
        )}
      </>
    );
  }

  // Sign-up starts checkout (plan + account). Sign-in is phone + OTP only.
  return (
    <>
      <Link
        to="/checkout"
        onClick={onNavigate}
        className="flex h-15 w-full items-center justify-center rounded-[18px] border border-white/15 bg-origin-border bg-[linear-gradient(90deg,#7d26f7_0%,#00b7ff_100%)] dark:bg-[linear-gradient(90deg,#4f60f9_0%,#7569ff_100%)] px-4 text-base font-bold text-white transition-opacity hover:opacity-90 sm:w-[187px]"
      >
        أنشئ حساب الآن
      </Link>
      <Link
        to="/login"
        onClick={onNavigate}
        className={`flex h-15 w-full items-center justify-center rounded-[18px] border ${outline} px-4 text-base transition-colors sm:w-[187px]`}
      >
        تسجيل الدخول
      </Link>
    </>
  );
}

function LandingNavbar() {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [scrolled, setScrolled] = useState(false);

  // On the landing page the bar floats over the hero's brand wash until the
  // page scrolls, then takes the white ground (light mode only).
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  // True while the menu is open and through its 0.46s close, so the panel
  // stays drawn while it shrinks away and the bar's ground does not pop in
  // over it.
  const [menuShown, setMenuShown] = useState(false);
  useEffect(() => {
    if (mobileOpen) {
      setMenuShown(true);
      return;
    }
    const t = window.setTimeout(() => setMenuShown(false), 460);
    return () => window.clearTimeout(t);
  }, [mobileOpen]);
  const overHero = location.pathname === "/" && !scrolled && !menuShown;

  // The phone menu covers the page: lock its scroll and close on Escape.
  useEffect(() => {
    if (!mobileOpen) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      root.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  // Which section is in view on `/`.
  useEffect(() => {
    // On a route of its own (/pricing, /contact), highlight its item.
    const routeIndex = NAV_ITEMS.findIndex(
      (item) => "to" in item && item.to === location.pathname,
    );
    if (routeIndex >= 0) {
      setActiveIndex(routeIndex);
      return;
    }

    if (location.pathname !== "/") {
      setActiveIndex(0);
      return;
    }

    // The sections below the hero are lazy-loaded, so they are not in the
    // page yet when this runs; look them up on every scroll instead of
    // observing them once. The active item is the last section whose top has
    // passed 40% of the screen.
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.4;
      let active = 0;
      SECTION_FOR_INDEX.forEach((id, index) => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) active = index;
      });
      setActiveIndex(active);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [location.pathname]);

  const handleNavigate = (index: number, item: NavItem) => (
    e: React.MouseEvent,
  ) => {
    setMobileOpen(false);
    setActiveIndex(index);

    if ("to" in item) return; // plain route — let the Link navigate

    if (location.pathname !== "/") return; // let the router take us home first

    e.preventDefault();
    document.querySelector(item.hash)?.scrollIntoView({ behavior: "smooth" });
    window.history.replaceState(null, "", item.hash);
  };

  /** The logo is the way back to the top, which no nav item covers. */
  const handleHome = (e: React.MouseEvent) => {
    setMobileOpen(false);
    if (location.pathname !== "/") return;
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.history.replaceState(null, "", "/");
  };

  return (
    // The frame draws the bar itself as transparent, but the page scrolls a
    // phone mockup and two card grids straight under it, which left the nav
    // labels unreadable. The bar therefore carries the page ground at low
    // opacity plus a blur — near-invisible over the hero, legible everywhere
    // else.
    <>
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b px-4 transition-colors duration-300 sm:px-6 lg:px-17.25 ${
        menuShown
          ? // The open phone menu covers the page; the bar sits on it.
            "on-brand border-transparent bg-transparent"
          : overHero
            ? // At the top of the landing page the bar has no ground in
              // either theme, just the links over the hero.
              "on-brand border-transparent bg-transparent"
            : "border-hairline bg-white dark:border-white/6 dark:bg-ink/70 dark:backdrop-blur-xl"
      }`}
    >
      <div className="mx-auto flex max-w-400 items-center justify-between">
        {/* Desktop. RTL flow puts the first child on the right, which is where
            the design places the nav items and the logo. */}
        <nav className="hidden items-center lg:flex">
          <Link
            to="/"
            onClick={handleHome}
            aria-label="ميل — الصفحة الرئيسية"
            className="flex size-24 shrink-0 items-center justify-center"
          >
            <BrandMark overHero={overHero} className="size-10" />
          </Link>

          {NAV_ITEMS.map((item, i) => (
            <Link
              key={item.label}
              to={navItemHref(item)}
              onClick={handleNavigate(i, item)}
              aria-current={i === activeIndex ? "true" : undefined}
              className={`text-nav flex h-14 w-28 items-center justify-center whitespace-nowrap border-b py-2.5 transition-colors ${
                i === activeIndex
                  ? `font-bold! ${overHero ? ACTIVE_OVER_WASH : ACTIVE_ON_WHITE} ${ACTIVE_DARK}`
                  : `border-transparent text-frost ${overHero ? "hover:text-white/75" : "hover:text-[#7d26f7]"} dark:hover:text-[#b282ff]`
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <AuthActions />
        </div>

        {/* Mobile bar. */}
        <div className="relative z-10 flex h-16 w-full items-center justify-between lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-label={mobileOpen ? "إغلاق القائمة" : "القائمة"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
            className={`relative flex size-11 items-center justify-center rounded-full border transition-colors duration-300 ${
              menuShown ? "border-white/30 bg-white/12 text-white" : "border-hairline text-frost"
            }`}
          >
            {/* Two bars that cross into an X; the lower one is shorter. */}
            <span
              className={`absolute h-[2px] w-5 rounded-full bg-current transition-transform duration-300 ease-out ${
                mobileOpen ? "rotate-45" : "-translate-y-[4px]"
              }`}
            />
            <span
              className={`absolute h-[2px] rounded-full bg-current transition-all duration-300 ease-out ${
                mobileOpen ? "w-5 -rotate-45" : "w-3 translate-x-[4px] translate-y-[4px]"
              }`}
            />
          </button>
          <Link
            to="/"
            onClick={handleHome}
            aria-label="ميل — الصفحة الرئيسية"
            className="shrink-0"
          >
            <BrandMark overHero={overHero || mobileOpen} className="h-6 w-auto" />
          </Link>
        </div>
      </div>

    </header>

      {/* Phone menu: a brand panel dropping from the top, opening as a circle
          from the burger (top right in RTL), with the links rising in one by
          one. Always mounted, so it can animate closed as well as open. It
          sits outside the header (below it, z-40): the closed bar has a
          backdrop filter in dark, which would otherwise clip this fixed panel
          to the bar while it animates shut. */}
      {/* The page behind dims; tapping it closes the menu. */}
      <div
        aria-hidden
        onClick={() => setMobileOpen(false)}
        className={`fixed inset-0 z-40 bg-[#05041a]/55 transition-opacity duration-300 lg:hidden ${
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <div
        id="mobile-menu"
        aria-hidden={!mobileOpen}
        inert={!mobileOpen}
        className={`mobile-menu brand-band fixed inset-x-0 top-0 z-40 overflow-hidden rounded-b-[32px] shadow-[0_24px_60px_rgba(5,4,26,0.45)] dark:bg-[#05041a] lg:hidden ${
          mobileOpen ? "is-open" : menuShown ? "is-closing" : ""
        }`}
      >
        <div aria-hidden className="pointer-events-none absolute -top-24 -left-24 size-[420px] glow [--glow:#00b7ff40] [--glow-spread:180px]" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -right-24 size-[460px] glow [--glow:#7d26f755] [--glow-spread:200px]" />

        {/* Fits its content, up to 85% of the screen, then scrolls. */}
        <div className="relative flex max-h-[85svh] flex-col overflow-y-auto px-6 pt-20 pb-6">
        <nav className="relative flex flex-col">
          {NAV_ITEMS.map((item, i) => (
            <Link
              key={item.label}
              to={navItemHref(item)}
              onClick={handleNavigate(i, item)}
              aria-current={i === activeIndex ? "true" : undefined}
              style={{ "--i": i } as React.CSSProperties}
              className="mobile-menu-item group flex items-center gap-4 border-b border-white/12 py-3.5"
            >
              <span dir="ltr" className="w-7 text-sm font-medium tabular-nums text-white/45">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span
                className={`flex-1 text-[26px] leading-tight transition-colors ${
                  i === activeIndex ? "font-bold text-white" : "text-white/70 group-hover:text-white"
                }`}
              >
                {item.label}
              </span>
              {i === activeIndex ? (
                <span className="size-2 rounded-full bg-[#33c5ff] shadow-[0_0_12px_#33c5ff]" />
              ) : (
                <ArrowUpLeft size={20} className="text-white/40 transition-transform group-hover:-translate-x-1 group-hover:-translate-y-1 group-hover:text-white" />
              )}
            </Link>
          ))}
        </nav>

        <div
          className="mobile-menu-item relative mt-6 flex flex-col gap-3"
          style={{ "--i": NAV_ITEMS.length } as React.CSSProperties}
        >
          <AuthActions inMenu onNavigate={() => setMobileOpen(false)} />
        </div>
        </div>
      </div>
    </>
  );
}

export default LandingNavbar;

/**
 * The page ground shared by the landing page and the standalone marketing
 * routes: the near-black wash, the faint grid, and the fixed navbar.
 */
export function MarketingShell({ children }: { children: ReactNode }) {
  useScrollReveal();

  return (
    <div className="min-h-screen bg-ink font-setar font-light text-frost">
      {/* No grid in light — especially loud on phones. Dark keeps the wash. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 hidden dark:block"
        style={{
          backgroundImage: `
            linear-gradient(rgba(149, 158, 254, 0.025) 1px, transparent 1px),
            linear-gradient(90deg, rgba(149, 158, 254, 0.025) 1px, transparent 1px)
          `,
          backgroundSize: "109px 109px",
        }}
      />
      <FloatingThemeToggle />
      <LandingNavbar />
      <main className="relative">{children}</main>
      <SiteFooter />
    </div>
  );
}
