import { useEffect, useRef, useState } from "react";
import LightDashboard from "./LightDashboard";

const ASSETS = "/images/landing/platform";

/** One tilted float card: the dark frame's navy glass, a soft white card in
 *  light. `bloom` is the tinted circle that sits behind the icon side. */
function FloatCard({
  style,
  rotate,
  bloom,
  delay = 0,
  className = "",
  children,
}: {
  style: React.CSSProperties;
  rotate: number;
  bloom: string;
  /** Phase of the float, so the three cards never bob in step. */
  delay?: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="pv-float absolute flex items-center justify-center"
      style={{ ...style, animationDelay: `${delay}s` }}
    >
      <div
        className={`relative overflow-hidden rounded-[25.5em] bg-white shadow-[0_18em_36em_rgba(30,30,90,0.22)] dark:bg-[#1a1f45]/96 dark:shadow-[0_18em_36em_rgba(3,3,20,0.6)] ${className}`}
        style={{ rotate: `${rotate}deg` }}
      >
        <div
          aria-hidden
          className="absolute top-1/2 -right-[55em] size-[182em] -translate-y-1/2 rounded-full opacity-25 dark:opacity-15"
          style={{
            background: `radial-gradient(closest-side, ${bloom}, transparent)`,
          }}
        />
        {children}
      </div>
    </div>
  );
}

function IconPlate({
  src,
  tint,
  size,
}: {
  src: string;
  tint: string;
  size: number;
}) {
  return (
    <span
      className="relative flex size-[51em] shrink-0 items-center justify-center rounded-full"
      style={{ background: tint }}
    >
      <img
        src={src}
        alt=""
        style={{ width: `${size}em`, height: `${size}em` }}
      />
    </span>
  );
}

/** «12.6% ↗» next to a big count. */
function Trend({ value }: { value: number }) {
  return (
    <span className="flex items-end gap-[7.3em]" dir="ltr">
      <span className="flex items-center gap-[2em] text-[#00a07a] dark:text-[#00b88a]">
        <span
          className="font-medium"
          style={{ fontSize: "12.8em", lineHeight: 1 }}
        >
          12.6%
        </span>
        <img
          src={`${ASSETS}/arrow.svg`}
          alt=""
          className="rotate-180"
          style={{ width: "6.8em", height: "6.8em" }}
        />
      </span>
      <span
        className="font-black tabular-nums text-[#101530] dark:text-white"
        style={{ fontSize: "21.9em", lineHeight: 0.85 }}
      >
        {value}
      </span>
    </span>
  );
}

/**
 * True while the visual is on screen and the visitor allows motion. Nothing
 * animates (or ticks) otherwise, and the static frame is the Figma one.
 */
function useLive(ref: React.RefObject<HTMLElement | null>) {
  const [live, setLive] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(
      ([entry]) => setLive(entry.isIntersecting),
      {
        threshold: 0.25,
      },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return live;
}

/** Counts up to `target` the first time `live` turns on. */
function useCountUp(target: number, live: boolean, ms = 1100) {
  const [value, setValue] = useState(target);
  const done = useRef(false);
  useEffect(() => {
    if (!live || done.current) return;
    done.current = true;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live, target, ms]);
  return value;
}

const STEPS = [
  "الهوية والألوان",
  "الصفحة الرئيسية",
  "التصنيفات",
  "المنتجات الأكثر مبيعاً",
  "الدفع والتوصيل",
];

/** The Figma frame: three steps done, the fourth running. */
const STATIC_STEP = 3;
const STEP_MS = 1300;

/**
 * The Figma "Hero visual (live build demo)" (1173:6969, 662×637) for the
 * platform section: the merchant dashboard in a browser window, the AI
 * build-steps card, and three tilted stat cards. Drawn in HTML over the
 * dashboard screenshot, sized in `em` against 1/662 of the box's width so it
 * scales from a phone to the desktop column. Light mode draws the
 * dashboard in code as a light screen (`LightDashboard`), with white cards.
 */
function PlatformVisual() {
  const root = useRef<HTMLDivElement>(null);
  const live = useLive(root);

  // The AI card builds the store step by step, holds on "all done" for two
  // beats, then starts over.
  const [step, setStep] = useState(STATIC_STEP);
  useEffect(() => {
    if (!live) return;
    const id = window.setInterval(
      () => setStep((s) => (s >= STEPS.length + 1 ? 0 : s + 1)),
      STEP_MS,
    );
    return () => window.clearInterval(id);
  }, [live]);
  const shown = Math.min(step, STEPS.length);

  const fulfilled = useCountUp(12, live);
  const todayBase = useCountUp(128, live);
  // Today's orders keep trickling in while the visual is on screen.
  const [extra, setExtra] = useState(0);
  useEffect(() => {
    if (!live) return;
    const id = window.setInterval(
      () => setExtra((n) => (n >= 9 ? 0 : n + 1)),
      2600,
    );
    return () => window.clearInterval(id);
  }, [live]);

  return (
    <div ref={root} data-live={live || undefined} className="[container-type:inline-size]">
      <div
        aria-hidden
        className="relative aspect-[662/637] w-full"
        style={{ fontSize: "calc(100cqw / 662)" }}
      >
        <div
          className="pointer-events-none absolute glow [--glow:#6a5cf54d] [--glow-spread:120px]"
          style={{
            left: "128em",
            top: "142em",
            width: "474em",
            height: "383em",
          }}
        />

        {/* Browser window with the dashboard. */}
        <div
          className="absolute flex flex-col overflow-hidden rounded-[18.2em] border-[1.4em] border-white bg-[#eef1f8] shadow-[0_27em_55em_rgba(20,20,80,0.3)] dark:border-[#33c5ff]/70 dark:bg-[#12183b] dark:shadow-[0_27em_55em_rgba(5,5,26,0.6)]"
          style={{ left: "9em", top: "108em", width: "653em", height: "438em" }}
        >
          <div
            className="flex h-[36.5em] shrink-0 items-center gap-[11em] bg-white px-[12.8em] dark:bg-[#0a0e27]"
            dir="ltr"
          >
            <span className="flex w-[38.3em] gap-[5.5em]">
              <span className="size-[9.1em] rounded-full bg-[#ff5252]" />
              <span className="size-[9.1em] rounded-full bg-[#ff9b3d]" />
              <span className="size-[9.1em] rounded-full bg-[#00dfa8]" />
            </span>
            <span className="flex h-[23.7em] flex-1 items-center justify-center rounded-[7.3em] bg-[#eef0f7] text-[#5b6694] dark:bg-white/6 dark:text-[#a4b1fa]">
              <span style={{ fontSize: "10.9em" }}>mel.iq/dashboard</span>
            </span>
            <span className="w-[38.3em]" />
          </div>
          <div className="relative flex-1 overflow-hidden bg-[#eef1f8] dark:bg-[#0a0e27]">
            {/* Light: the dashboard redrawn in code as a light screen. */}
            <div
              className="absolute dark:hidden"
              style={{ left: "-0.5em", top: "3.2em", width: "646.7em" }}
            >
              <LightDashboard />
            </div>
            <img
              src={`${ASSETS}/dashboard-1300.webp`}
              srcSet={`${ASSETS}/dashboard-650.webp 650w, ${ASSETS}/dashboard-1300.webp 1300w`}
              sizes="(min-width: 1024px) 650px, 100vw"
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute hidden max-w-none object-cover dark:block"
              style={{
                left: "-0.5em",
                top: "3.2em",
                width: "646.7em",
                height: "398.6em",
              }}
            />
          </div>
        </div>

        {/* «مساعد ميل يبني متجرك»: the AI build steps. */}
        <div
          className="absolute flex flex-col items-end gap-[12.8em] rounded-[18.2em] border-[0.9em] border-[#33c5ff]/60 bg-white/95 px-[16.4em] pt-[14.6em] pb-[16.4em] shadow-[0_16em_36em_rgba(30,30,90,0.22)] backdrop-blur-[14px] dark:border-[#33c5ff] dark:bg-[#12183b]/86 dark:shadow-[0_16em_36em_rgba(3,3,20,0.55)]"
          style={{ left: "411em", top: "0.4em", width: "244.5em" }}
          dir="ltr"
        >
          <div className="flex w-full items-center justify-between">
            <span
              className="font-medium text-[#5b6694] dark:text-[#a4b1fa]"
              style={{ fontSize: "10.9em" }}
            >
              {Math.min(shown + 1, STEPS.length)} / {STEPS.length}
            </span>
            <span className="flex items-center gap-[7.3em]">
              <span
                className="font-bold text-[#101530] dark:text-white"
                style={{ fontSize: "12.8em" }}
              >
                مساعد ميل يبني متجرك
              </span>
              <svg
                viewBox="0 0 12.77 12.77"
                style={{ width: "12.8em", height: "12.8em" }}
              >
                <defs>
                  <linearGradient id="pv-star" x1="0" x2="1">
                    <stop stopColor="#33C5FF" />
                    <stop offset="1" stopColor="#B282FF" />
                  </linearGradient>
                </defs>
                <path
                  d="M6.385 0 7.965 4.805 12.77 6.385 7.965 7.965 6.385 12.77 4.805 7.965 0 6.385 4.805 4.805Z"
                  fill="url(#pv-star)"
                />
              </svg>
            </span>
          </div>
          {STEPS.map((label, i) => {
            const state = i < shown ? "done" : i === shown ? "run" : "todo";
            return (
              <div
                key={label}
                className={`flex items-center justify-end gap-[9.1em] rounded-[9.1em] px-[9.1em] py-[7.3em] transition-colors duration-300 ${
                  state === "run"
                    ? "bg-[#33c5ff]/12 dark:bg-[#33c5ff]/10"
                    : "bg-transparent"
                }`}
                // Every row carries the "running" row's padding, cancelled by
                // negative margins, so the highlight can move without the
                // card's layout jumping.
                style={{
                  margin: "-7.3em -9.1em",
                  width: "calc(100% + 18.2em)",
                }}
              >
                <span
                  className={`transition-colors duration-300 ${
                    state === "todo"
                      ? "text-[#5b6694]/70 dark:text-[#a4b1fa]/70"
                      : `${state === "run" ? "font-medium" : ""} text-[#101530] dark:text-white`
                  }`}
                  style={{ fontSize: "11.9em" }}
                >
                  {label}
                </span>
                {state === "done" && (
                  <span className="pv-pop relative flex size-[14.6em] shrink-0 items-center justify-center rounded-full bg-[#00c896] dark:bg-[#00dfa8]">
                    <svg
                      viewBox="0 0 12 12"
                      style={{ width: "8.4em", height: "8.4em" }}
                    >
                      <path
                        d="M2.5 6.2 5 8.6 9.5 3.6"
                        fill="none"
                        stroke="white"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                )}
                {state === "run" && (
                  <span className="size-[14.6em] shrink-0 animate-spin rounded-full border-[2em] border-[#33c5ff]/25 border-t-[#33c5ff] [animation-duration:1.4s]" />
                )}
                {state === "todo" && (
                  <span className="size-[14.6em] shrink-0 rounded-full border-[1.4em] border-[#5b6694]/40 dark:border-[#a4b1fa]/50" />
                )}
              </div>
            );
          })}
          <div className="relative h-[5.5em] w-full overflow-hidden rounded-[5.5em] bg-[#101530]/8 dark:bg-white/8">
            {/* Fills from the right (RTL) as the steps complete. */}
            <div
              className="absolute top-0 right-0 h-full rounded-[5.5em] bg-gradient-to-r from-[#b282ff] to-[#33c5ff] transition-[width] duration-700 ease-out"
              style={{ width: `${(shown / STEPS.length) * 100}%` }}
            />
          </div>
        </div>

        {/* «آراء العملاء». */}
        <FloatCard
          style={{
            left: "0em",
            top: "13.2em",
            width: "192.3em",
            height: "174.8em",
          }}
          rotate={10.75}
          bloom="#fd9d0c"
          delay={0}
          className="px-[21.9em] py-[16.4em]"
        >
          <div className="relative flex flex-col items-center gap-[10.9em]">
            <IconPlate
              src={`${ASSETS}/ai-user.svg`}
              tint="rgba(253,157,12,0.1)"
              size={26.1}
            />
            <span className="flex flex-col items-center gap-[9.1em]">
              <span
                className="font-bold text-[#101530] dark:text-white"
                style={{ fontSize: "14.6em", lineHeight: 1.25 }}
              >
                آراء العملاء
              </span>
              <span className="flex items-center gap-[3.6em]" dir="ltr">
                {[
                  "star-full",
                  "star-full",
                  "star-full",
                  "star-half",
                  "star-empty",
                ].map((s, i) => (
                  <img
                    key={i}
                    src={`${ASSETS}/${s}.svg`}
                    alt=""
                    className={
                      s === "star-empty" ? "opacity-60 dark:opacity-100" : ""
                    }
                    style={{
                      width: "19.6em",
                      height: "19.6em",
                      margin: "1.1em",
                    }}
                  />
                ))}
              </span>
            </span>
          </div>
        </FloatCard>

        {/* «الطلبات المحققة». */}
        <FloatCard
          style={{
            left: "9.2em",
            top: "464.7em",
            width: "169em",
            height: "166.8em",
          }}
          rotate={-10.76}
          bloom="#00b88a"
          delay={-1.6}
          className="px-[21.9em] py-[16.4em]"
        >
          <div className="relative flex flex-col items-center gap-[10.9em]">
            <IconPlate
              src={`${ASSETS}/package.svg`}
              tint="rgba(0,184,138,0.1)"
              size={26.1}
            />
            <span className="flex flex-col items-center gap-[9.1em]">
              <span
                className="font-bold whitespace-nowrap text-[#101530] dark:text-white"
                style={{ fontSize: "14.6em", lineHeight: 1.25 }}
              >
                الطلبات المحققة
              </span>
              <Trend value={fulfilled} />
            </span>
          </div>
        </FloatCard>

        {/* «طلبات اليوم». */}
        <FloatCard
          style={{
            left: "408.4em",
            top: "515.8em",
            width: "226.1em",
            height: "117.2em",
          }}
          rotate={-10.23}
          bloom="#3ac6f9"
          delay={-3.1}
          className="flex h-[80.3em] w-[215.3em] items-center justify-start ps-[14.6em] pe-[43.8em]"
        >
          <div className="relative flex items-center gap-[10.9em]">
            <IconPlate
              src={`${ASSETS}/blockchain.svg`}
              tint="rgba(58,198,249,0.1)"
              size={30}
            />
            <span className="flex flex-col items-end gap-[9.1em]">
              <span
                className="font-bold whitespace-nowrap text-[#101530] dark:text-white"
                style={{ fontSize: "14.6em", lineHeight: 1.25 }}
              >
                طلبات اليوم
              </span>
              <Trend value={todayBase + extra} />
            </span>
          </div>
        </FloatCard>
      </div>
    </div>
  );
}

export default PlatformVisual;
