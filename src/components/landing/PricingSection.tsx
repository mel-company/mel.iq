import { ArrowUpLeft } from "../icons";
import { useState } from "react";
import { Link } from "react-router-dom";
import SectionEyebrow from "./SectionEyebrow";
import InstitutionRequestModal from "./InstitutionRequestModal";
import { DEFAULT_TRIAL_DAYS, trialDaysOf, trialLabel } from "../../utils/freeTrial";
import { useFetchAllPlans } from "@/api/wrappers/plan.wrappers";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { PLAN_ICONS, planIcon } from "@/utils/planIcons";
import { useMerchantPlan } from "@/hooks/useMerchantPlan";

type PlanCardModel = {
  id: string;
  /** The glyph beside the name (picked per plan in the owner dashboard). */
  icon?: IconSvgElement;
  name: string;
  blurb: string;
  features: string[];
  /** `null` when the tier is contact-sales or free with no listed price. */
  price: string | null;
  priceLabel: string;
  featured?: boolean;
  /** «الأكثر شيوعاً», from the row's `most_popular`. */
  popular?: boolean;
  /** A plain grey chip beside the name, e.g. «الدفع سنوي». */
  badge?: string;
  contactOnly?: boolean;
  /** Announced, not on sale: no price and no way to buy it yet. */
  comingSoon?: boolean;
  /** Where the button goes, when it is not the default for the card. */
  href?: string;
  /** The undiscounted price, struck through beside `price`. */
  listPrice?: string;
  /** One line stating the intro offer, under the price. */
  offer?: string;
  ctaLabel?: string;
  /** The plan the signed-in merchant is on: the button reads as a state. */
  current?: boolean;
  /** A plan cheaper than the merchant's: grey button, dark text. */
  downgrade?: boolean;
  /** For a signed-in merchant: opens their dashboard instead of a link. */
  onSelect?: () => void;
};

/** The intro offer as the plans API reports it under `pricing.monthly.intro`. */
type IntroOffer = {
  enabled: boolean;
  freeMonths: number;
  discountMonths: number;
  discountPercent: number;
  /** Days of free trial (0 = none). */
  trialDays?: number;
};

type Period = "MONTHLY" | "QUARTERLY" | "YEARLY";

const PERIODS: {
  value: Period;
  label: string;
  months: number;
}[] = [
  { value: "MONTHLY", label: "شهري", months: 1 },
  { value: "QUARTERLY", label: "3 أشهر", months: 3 },
  { value: "YEARLY", label: "سنوي", months: 12 },
];

/**
 * Each plan as it is sold, for a database that does not carry the row yet
 * (the Basic row arrives with the Basic/Grow migration) or a field the row
 * leaves out. A row from `GET /plan` overrides every number here, so a price
 * or cap edited in the owner dashboard reaches the card.
 */
export const CATALOGUE = {
  BASIC: {
    monthly: 19_000,
    quarterlyPercent: 10,
    yearlyPercent: 25,
    intro: { enabled: true, freeMonths: 1, discountMonths: 0, discountPercent: 0 },
  },
  PLUS: {
    monthly: 39_000,
    quarterlyPercent: 10,
    yearlyPercent: 25,
    intro: { enabled: true, freeMonths: 1, discountMonths: 0, discountPercent: 0 },
  },
} as const;

type CatalogueEntry = {
  monthly: number;
  quarterlyPercent: number;
  yearlyPercent: number;
  intro: IntroOffer;
};

/**
 * The fallback numbers for a row: the catalogue for Basic and Grow, and the
 * row itself for a plan made in the owner dashboard (such as the plan above
 * Grow, which has no code).
 */
export function catalogueFor(row: any): CatalogueEntry {
  const code = String(row?.code || "").toUpperCase();
  if (code === "BASIC" || code === "PLUS") return CATALOGUE[code];
  return {
    monthly: Number(row?.monthly_price) || 0,
    quarterlyPercent: Number(row?.quarterly_discount_percent) || 0,
    yearlyPercent: Number(row?.yearly_discount_percent) || 0,
    intro: { enabled: false, freeMonths: 0, discountMonths: 0, discountPercent: 0 },
  };
}

export const formatIqd = (amount: number) => amount.toLocaleString("en-IQ");

function monthsLabel(n: number) {
  if (n === 1) return "شهر";
  if (n === 2) return "شهرين";
  if (n <= 10) return `${n} أشهر`;
  return `${n} شهراً`;
}

export function readIntro(row: any, fallback: IntroOffer): IntroOffer {
  const intro = row?.pricing?.monthly?.intro;
  if (!intro || typeof intro !== "object") return fallback;
  return {
    enabled: intro.enabled !== false,
    freeMonths: Number(intro.freeMonths) || 0,
    trialDays: trialDaysOf(intro),
    // No half-price intro months — only a free month (Basic) is on offer.
    discountMonths: 0,
    discountPercent: 0,
  };
}

export const capLine = (
  limit: unknown,
  fallback: number | null,
  capped: (n: number) => string,
  unlimited: string,
) => {
  const value =
    limit === undefined ? fallback : typeof limit === "number" ? limit : null;
  return value === null ? unlimited : capped(value);
};

/**
 * What a plan includes, built only from its row's limits and the switches the
 * backend enforces, so the card cannot promise what a store is not given. The
 * owner dashboard (`automaticFeatureLines`) and the merchant dashboard's plans
 * page keep copies of this builder; keep the three in sync.
 */
function planFeatures(row: any): string[] {
  // The server builds the lines (wording, visibility and order set in admin,
  // numbers from the plan); this builder is only the fallback without a row
  // or with a server older than `card_lines`.
  if (Array.isArray(row?.card_lines)) return row.card_lines;
  const basic = String(row?.code || "BASIC").toUpperCase() === "BASIC";
  const lines = [
    capLine(row?.max_products, basic ? 50 : null, (n) => `حتى ${n} منتج`, "منتجات بلا حدود"),
    capLine(
      row?.max_categories,
      basic ? 10 : null,
      (n) =>
        `حتى ${n} أقسام و${row?.max_category_groups ?? 5} مجموعات أقسام`,
      "أقسام ومجموعات أقسام بلا حدود",
    ),
    capLine(row?.max_monthly_orders, basic ? 50 : null, (n) => `${n} طلب شهرياً`, "طلبات بلا حدود"),
    capLine(row?.max_coupons, basic ? 5 : null, (n) => `${n} كوبونات خصم`, "كوبونات بلا حدود"),
  ];
  const storeCredits = Number(row?.ai_store_credits ?? (basic ? 0 : 3));
  lines.push(
    storeCredits > 0
      ? `${storeCredits} متاجر بالذكاء الاصطناعي شهرياً`
      : "تجربة مجانية لإنشاء متجر بالذكاء الاصطناعي",
  );
  const hasAgent = row?.has_ai_editor ?? !basic;
  lines.push(
    hasAgent
      ? `${row?.ai_editor_credits ?? 20} رصيد شهرياً لمساعد المحرر الذكي`
      : `تجربة مساعد المحرر الذكي (${row?.ai_editor_trial ?? 5} رسائل)`,
  );
  // On unless the row says otherwise: the columns default to on.
  if (row?.has_online_payment !== false) lines.push("الدفع الإلكتروني: زين كاش وكي كارد");
  if (row?.has_courier_integrations !== false) lines.push("ربط شركات الشحن وإرسال الطلبات تلقائياً");
  if (row?.has_advanced_stats !== false) lines.push("إحصائيات وتقارير متقدمة");
  if (row?.has_social_pixels ?? !basic) lines.push("بكسلات الإعلانات: ميتا، تيك توك، سناب");
  if (row?.has_custom_domain ?? !basic) lines.push("ربط نطاقك الخاص (yourstore.com)");
  if (row?.has_mobile_app ?? true) lines.push("تطبيق التاجر على الهاتف");
  if (row?.has_pos ?? !basic) lines.push("نقطة البيع POS");
  lines.push("محرر المتجر والدفع عند الاستلام");
  return lines;
}

/**
 * A plan's card for the chosen billing period.
 *
 * Monthly shows Basic's free-month intro when the row has one. Three months
 * and a year show their own discount on the period's total. The two never
 * stack: checkout charges whichever is cheaper, which for a new customer can
 * be the intro.
 */
function priceCard(
  base: PlanCardModel,
  fallback: CatalogueEntry,
  row: any,
  period: Period,
): PlanCardModel {
  const monthly =
    Number(row?.monthly_price) > 0 ? Number(row.monthly_price) : fallback.monthly;

  if (period !== "MONTHLY") {
    const months = period === "YEARLY" ? 12 : 3;
    const percent = Number(
      period === "YEARLY"
        ? row?.pricing?.yearly?.discountPercent ?? fallback.yearlyPercent
        : row?.pricing?.quarterly?.discountPercent ?? fallback.quarterlyPercent,
    );
    const list = monthly * months;
    const price =
      period === "YEARLY" && Number(row?.pricing?.yearly?.price) > 0
        ? Number(row.pricing.yearly.price)
        : period === "QUARTERLY" && Number(row?.pricing?.quarterly?.price) > 0
          ? Number(row.pricing.quarterly.price)
          : Math.round((list * (100 - percent)) / 100);
    return {
      ...base,
      price: formatIqd(price),
      priceLabel: period === "YEARLY" ? "/سنوياً" : "/3 أشهر",
      listPrice: percent > 0 ? formatIqd(list) : undefined,
      offer:
        percent > 0
          ? `وفّر ${percent}%: ${formatIqd(Math.round(price / months))} د.ع للشهر.`
          : undefined,
    };
  }

  const intro = readIntro(row, fallback.intro);
  const card = { ...base, price: formatIqd(monthly), priceLabel: "/شهرياً" };
  if (!intro.enabled) return card;
  const hasFree = intro.freeMonths > 0;
  const hasDiscount = intro.discountMonths > 0 && intro.discountPercent > 0;
  const discounted = Math.round((monthly * (100 - intro.discountPercent)) / 100);

  const parts: string[] = [];
  if (hasFree) {
    parts.push(trialLabel(intro.trialDays || DEFAULT_TRIAL_DAYS));
  }
  if (hasDiscount) {
    parts.push(
      `خصم ${intro.discountPercent}% لأول ${monthsLabel(intro.discountMonths)}`,
    );
  }

  return {
    ...card,
    ...(hasDiscount && !hasFree
      ? { price: formatIqd(discounted), listPrice: formatIqd(monthly) }
      : {}),
    offer: parts.length ? `${parts.join("، ثم ")}.` : undefined,
    ctaLabel: hasFree ? "ابدأ مجاناً" : undefined,
  };
}

const BASIC_PLAN: PlanCardModel = {
  id: "basic",
  name: "أساسي",
  blurb: "لتبدأ البيع: متجرك ومحرره وربط الشحن، مع تجربة مجانية للذكاء الاصطناعي.",
  features: [],
  price: null,
  priceLabel: "/شهرياً",
};

const GROW_PLAN: PlanCardModel = {
  id: "grow",
  name: "نمو",
  blurb: "للمتجر الذي يكبر: بلا حدود، مع الذكاء الاصطناعي والإعلانات ونطاقك الخاص.",
  features: [],
  price: null,
  priceLabel: "/شهرياً",
  featured: true,
};

/** Not on sale: described here; CTA opens the institutions sales form. */
const enterprisePlan = (growName: string): PlanCardModel => ({
  id: "enterprise",
  icon: PLAN_ICONS.building,
  name: "مؤسسات",
  blurb:
    "نصمّم ونبرمج منصتكم كاملة حسب احتياجكم — من الهوية والواجهة حتى التشغيل متعدد الفروع.",
  features: [
    `كل مميزات باقة ${growName} بلا حدود`,
    "تصميم واجهة وهوية بصرية خاصة بمؤسستكم",
    "تطوير برمجي مخصص بالكامل لمتطلباتكم",
    "بناء منصة/موقع متكامل بإشراف فريق MEL",
    "إدارة متعددة الفروع والمخازن من لوحة واحدة",
    "ربط أنظمة ERP والمحاسبة والمستودعات",
    "واجهات API وتكاملات مخصصة حسب الطلب",
    "صلاحيات وأدوار متقدمة لفرق العمل الكبيرة",
    "دعم فني مخصص ومدير حساب خاص بكم",
    "تدريب الفريق وإطلاق المشروع معكم خطوة بخطوة",
  ],
  price: null,
  priceLabel: "حسب الطلب",
  badge: "الدفع سنوي",
  contactOnly: true,
  ctaLabel: "اطلب عرضاً",
});

/** How many feature lines a card shows on phones before «عرض كل المزايا». */
const PHONE_FEATURES = 5;

/** The line marker: a thin outlined check, grey on the plain cards and
 *  soft white on the featured wash. */
function FeatureMarker({ onWash = false }: { onWash?: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      width={16}
      height={16}
      fill="none"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`mt-0.5 shrink-0 ${
        onWash ? "stroke-white/80" : "stroke-[#6b7280] dark:stroke-[#a0a3b8]"
      }`}
    >
      <path d="M3.5 8.5l3 3 6-7" />
    </svg>
  );
}

/** The tick on «باقتك الحالية». */
function CheckMark() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="size-3.5" fill="none">
      <path
        d="M3.5 8.5l3 3 6-7"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PlanCard({
  plan,
  delay = 0,
  className = "",
  onContactRequest,
  wide = false,
}: {
  plan: PlanCardModel;
  delay?: number;
  className?: string;
  /**
   * Spans the whole row below the plans (tablets, before the four fit on
   * one line): the price and button sit beside the lines, not above them.
   */
  wide?: boolean;
  /** Opens the institutions sales form instead of navigating to /contact. */
  onContactRequest?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const href = plan.href ?? (plan.contactOnly ? "/contact" : "/checkout");
  const ctaLabel =
    plan.ctaLabel ?? (plan.contactOnly ? "اطلب عرضاً" : "ابدأ الآن");
  const ctaClass = plan.featured
    ? "relative inline-flex items-center rounded-full bg-white/35 p-px shadow-[0_8px_20px_rgba(4,17,28,0.2)] transition-shadow dark:bg-transparent dark:bg-gradient-to-b dark:from-[#343754]/60 dark:via-[#aab1ec]/60 dark:to-[#343754]/60 dark:shadow-[0_0_16px_rgba(52,92,232,0.6)] dark:hover:shadow-[0_0_24px_rgba(52,92,232,0.85)]"
    : "relative inline-flex items-center rounded-full transition-opacity hover:opacity-90";
  const ctaInner = (
    <span
      className={`flex w-full items-center justify-center gap-2.5 rounded-full px-5 py-2 text-sm font-semibold leading-6 text-frost ${
        plan.featured
          ? "bg-white text-[#4a12b8]! dark:bg-transparent dark:bg-gradient-to-l dark:from-[#4f60f9] dark:to-[#7569ff] dark:text-frost!"
          : plan.downgrade
            ? "bg-[#eceef3] text-[#0a0f29]! dark:bg-white/10 dark:text-frost!"
            : plan.current
            ? "border border-[#0a0f29]/20 bg-transparent text-[#0a0f29]! dark:border-white/25 dark:text-frost!"
            : "bg-[#0a0f29] text-white! dark:bg-white dark:text-[#0a0f29]!"
      }`}
    >
      {plan.current ? <CheckMark /> : null}
      {ctaLabel}
      {plan.current ? null : <ArrowUpLeft size={13} />}
    </span>
  );

  return (
    <div
      data-reveal
      style={{ "--reveal-delay": `${delay}ms` } as React.CSSProperties}
      className={`${className} ${
        plan.featured
          ? // A thick gradient frame: the wash is the element's own background
            // and the near-black ground is inset over it.
            // Light: the Figma's violet -> cyan frame under a deep drop shadow.
            "card-hover relative flex h-full flex-col rounded-3xl bg-[linear-gradient(119deg,#b282ff_14%,#33c5ff_86%)] p-1 shadow-[0_24px_30px_rgba(79,18,184,0.35)] dark:bg-transparent dark:bg-gradient-to-b dark:from-[#463bbf] dark:via-[#9c96e3] dark:to-[#463bbf] dark:shadow-none"
          : // The side cards' 1px frame runs dark at the edges and lilac at
            // the middle.
            // the middle; in light it fades from the panel to violet.
            "card-hover relative flex h-full flex-col rounded-3xl bg-gradient-to-r from-[#f5f6fa] via-[#7d26f7] to-[#f5f6fa] p-px dark:from-[#1b1841] dark:via-[#a68cf0] dark:to-[#1b1841]"
      }`}
    >
      <div
        className={`flex min-h-0 flex-1 flex-col overflow-hidden rounded-[20px] dark:bg-[#06051e] ${
          wide ? "md:max-xl:flex-row" : ""
        } ${
          plan.featured ? "brand-band on-brand" : "bg-ink-panel"
        }`}
      >
        {/* Top: name, price and button on white (the featured card keeps
            its wash); the lines sit below on the card's grey. */}
        <div
          className={`flex flex-col gap-5 px-5 pb-5 pt-6 ${
            plan.featured ? "" : "bg-white dark:bg-[#0d0c2e]"
          } ${wide ? "md:max-xl:w-[36%] md:max-xl:shrink-0 md:max-xl:justify-center md:max-xl:gap-4 md:max-xl:p-7" : ""}`}
        >
        <div className="flex flex-col gap-2 text-right">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {plan.icon ? (
                <span
                  aria-hidden
                  className={`grid size-9 shrink-0 place-items-center rounded-xl ${
                    plan.featured
                      ? "bg-white/15 text-white"
                      : "bg-[#f1f2f6] text-[#0a0f29] dark:bg-white/8 dark:text-frost"
                  }`}
                >
                  <HugeiconsIcon icon={plan.icon} size={18} strokeWidth={1.75} />
                </span>
              ) : null}
              <h3 className="text-lg font-bold text-frost">{plan.name}</h3>
            </div>
            {plan.popular ? (
              <span className="rounded-full bg-gradient-to-l from-[#4f60f9] to-[#7569ff] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-[0_0_16px_rgba(52,92,232,0.6)]">
                الأكثر شيوعاً
              </span>
            ) : plan.badge ? (
              <span className="rounded-full bg-[#f1f2f6] px-2.5 py-0.5 text-[11px] font-bold text-[#0a0f29] dark:bg-white/10 dark:text-frost">
                {plan.badge}
              </span>
            ) : null}
          </div>
          {plan.blurb ? (
            <p className={`text-[13px] leading-6 text-prose ${wide ? "md:max-xl:min-h-0" : ""} min-h-12`}>{plan.blurb}</p>
          ) : null}
        </div>

        {/* Price and button sit under the name, before the list, so every
            card reads the same way whatever its list length. */}
        <div className="flex flex-col items-start gap-1">
          <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="whitespace-nowrap text-[26px] font-medium tracking-[-0.03em] text-frost">
              {plan.price ? `${plan.price} د.ع` : plan.priceLabel}
            </span>
            {plan.price && (
              <span className="text-sm text-ash">{plan.priceLabel}</span>
            )}
            {plan.listPrice && (
              <span className="text-sm text-ash line-through decoration-ash/70">
                {plan.listPrice}
              </span>
            )}
          </p>
          <p className={`min-h-5 text-right text-[13px] leading-5 text-eyebrow ${wide && !plan.offer ? "md:max-xl:hidden" : ""}`}>
            {plan.offer ?? ""}
          </p>
        </div>

        {plan.comingSoon ? null : plan.onSelect ? (
          <button type="button" onClick={plan.onSelect} className={`${ctaClass} w-full ${wide ? "md:max-xl:w-56" : ""}`}>
            {ctaInner}
          </button>
        ) : plan.contactOnly && onContactRequest ? (
          <button type="button" onClick={onContactRequest} className={`${ctaClass} w-full ${wide ? "md:max-xl:w-56" : ""}`}>
            {ctaInner}
          </button>
        ) : (
          <Link to={href} className={`${ctaClass} w-full ${wide ? "md:max-xl:w-56" : ""}`}>
            {ctaInner}
          </Link>
        )}

        </div>

        {plan.features.length > 0 && (
          <div
            className={`flex flex-1 flex-col gap-3 px-5 pb-6 pt-5 ${
              plan.featured ? "border-t border-white/20" : ""
            } ${wide ? "md:max-xl:justify-center md:max-xl:px-8 md:max-xl:py-7" : ""}`}
          >
            <ul
              className={`flex flex-col gap-2.5 ${
                wide ? "md:max-xl:grid md:max-xl:grid-cols-2 md:max-xl:gap-x-8 md:max-xl:gap-y-3" : ""
              }`}
            >
              {plan.features.map((feature, i) => (
                <li
                  key={feature}
                  className={`items-start gap-2.5 ${
                    expanded || i < PHONE_FEATURES
                      ? "flex"
                      : wide
                        ? "hidden md:flex"
                        : "hidden lg:flex"
                  }`}
                >
                  <FeatureMarker onWash={plan.featured} />
                  <span className="flex-1 text-right text-[13px] leading-5 text-frost">
                    {feature}
                  </span>
                </li>
              ))}
            </ul>
            {/* Phones stack the cards, so each one lists its first lines
                and folds the rest behind this toggle. */}
            {plan.features.length > PHONE_FEATURES && (
              <button
                type="button"
                onClick={() => setExpanded((open) => !open)}
                aria-expanded={expanded}
                className={`self-start text-sm font-medium text-frost underline decoration-current/30 underline-offset-4 ${
                  wide ? "md:hidden" : "lg:hidden"
                }`}
              >
                {expanded
                  ? "إخفاء التفاصيل"
                  : `عرض كل المزايا (${plan.features.length})`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * The plans on sale from `GET /plan`, in the owner dashboard's order (empty
 * until they load), plus the Basic and Grow rows by code. The pricing cards
 * and the /pricing comparison table both read them, so the two never
 * disagree.
 */
export function usePlanRows(): { rows: any[]; basicRow: any; growRow: any } {
  const { data } = useFetchAllPlans();
  const raw = Array.isArray(data)
    ? data
    : (data as any)?.data || (data as any)?.plans || [];
  const rows: any[] = (Array.isArray(raw) ? raw : [])
    .filter(
      (plan: any) =>
        plan &&
        plan.enabled !== false &&
        plan.is_deleted !== true &&
        plan.is_free !== true &&
        Number(plan.monthly_price) > 0,
    )
    .sort(
      (a: any, b: any) =>
        Number(a.order_number ?? 0) - Number(b.order_number ?? 0) ||
        Number(a.monthly_price) - Number(b.monthly_price),
    );
  const rowFor = (code: string) =>
    rows.find((plan: any) => String(plan?.code || "").toUpperCase() === code);
  return { rows, basicRow: rowFor("BASIC"), growRow: rowFor("PLUS") };
}

/**
 * Stand-ins while `GET /plan` loads or when it fails: Basic and Grow from
 * the catalogue, so the section never renders empty.
 */
const FALLBACK_ROWS = [
  { id: "", code: "BASIC", name: BASIC_PLAN.name, description: BASIC_PLAN.blurb },
  {
    id: "",
    code: "PLUS",
    name: GROW_PLAN.name,
    description: GROW_PLAN.blurb,
    most_popular: true,
  },
];

/**
 * Which plan gets the raised, gradient-framed card: the one marked «الأكثر
 * شيوعاً» in the owner dashboard, else Grow.
 */
export function featuredPlan(rows: any[]): any {
  const popular = rows.find((row) => row.most_popular);
  const grow = rows.find((row) => String(row.code || "").toUpperCase() === "PLUS");
  return popular ?? grow;
}

/**
 * Landing pricing: every plan on sale, side by side in the owner dashboard's
 * order, with a monthly / 3 months / yearly switch, and Enterprise last,
 * all in one row on wide screens. `GET /plan` supplies each plan's id (so checkout opens
 * with it preselected), price, offer and lines; the catalogue stands in for
 * Basic and Grow while it loads.
 */
function PricingSection() {
  const { rows } = usePlanRows();
  const { ctaFor } = useMerchantPlan();
  const [period, setPeriod] = useState<Period>("MONTHLY");
  const [institutionOpen, setInstitutionOpen] = useState(false);

  const checkoutHref = (row: any) =>
    row?.id
      ? `/checkout?planId=${encodeURIComponent(String(row.id))}&period=${period}`
      : `/checkout?period=${period}`;

  const sold = rows.length > 0 ? rows : FALLBACK_ROWS;
  const featuredRow = featuredPlan(sold);
  const cards = sold.map((row: any, i: number) => {
    const code = String(row.code || "").toUpperCase();
    const stand = code === "BASIC" ? BASIC_PLAN : code === "PLUS" ? GROW_PLAN : null;
    const featured = row === featuredRow;
    const card = priceCard(
      {
        id: row.id || code || String(i),
        name: row.name || stand?.name || "",
        blurb: row.description?.trim() || stand?.blurb || "",
        features: row.id ? planFeatures(row) : [],
        price: null,
        priceLabel: "/شهرياً",
        featured,
        href: checkoutHref(row),
        popular: Boolean(row.most_popular),
        icon: planIcon(row.icon, i),
      },
      catalogueFor(row),
      row.id ? row : undefined,
      period,
    );
    // A merchant with a store: no signup trial, a button for their plan.
    const cta = ctaFor(row, sold, period);
    if (!cta) return card;
    return {
      ...card,
      ctaLabel: cta.label,
      current: cta.current,
      downgrade: cta.downgrade,
      onSelect: cta.open,
      offer: period === "MONTHLY" ? undefined : card.offer,
    };
  });
  const topName = cards[cards.length - 1]?.name || GROW_PLAN.name;
  const enterprise = enterprisePlan(topName);
  // Phones stack the cards with the featured plan first; wide screens keep
  // the dashboard's order, cheapest at the start (right, in RTL), and
  // Enterprise last, all in one row.
  const gridCards = [...cards, enterprise];
  // Three plans and Enterprise: 2 a row (2 x 2) on small tablets, 3 from md with
  // Enterprise as a wide card under them, all 4 in one row from xl (Ali).
  const wideEnterprise = cards.length === 3;
  const columns = wideEnterprise
    ? "sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4"
    : gridCards.length >= 4
      ? "md:grid-cols-2 xl:grid-cols-4"
      : "md:grid-cols-2 lg:grid-cols-3";

  /**
   * The switch's «خصم N%», from the plans' own discount columns. The largest
   * when they differ, and no badge when none has one.
   */
  const periodBadge = (value: Period) => {
    if (value === "MONTHLY") return undefined;
    const key = value === "YEARLY" ? "yearly" : "quarterly";
    const percents = sold.map((row: any) => {
      const fallback = catalogueFor(row);
      return (
        Number(
          row?.pricing?.[key]?.discountPercent ??
            (value === "YEARLY" ? fallback.yearlyPercent : fallback.quarterlyPercent),
        ) || 0
      );
    });
    const best = Math.max(0, ...percents);
    return best > 0 ? `خصم ${best}%` : undefined;
  };

  return (
    <section
      id="pricing"
      className="relative overflow-hidden px-4 py-20 sm:px-6 lg:py-24"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute start-1/2 top-40 h-44 w-[338px] -translate-x-1/2 glow [--glow:#5834e922] [--glow-spread:240px]"
      />

      <div className="relative mx-auto flex max-w-[1296px] flex-col items-center gap-12">
        <div className="flex flex-col items-center gap-6">
          <div data-reveal>
            <SectionEyebrow>باقات تناسب حجم متجرك</SectionEyebrow>
          </div>
          <p
            data-reveal
            className="text-prose-lg max-w-[1181px] text-center"
            style={{ "--reveal-delay": "100ms" } as React.CSSProperties}
          >
            ابدأ اليوم بدون بطاقة دفع، وغيّر باقتك أو ألغِها في أي وقت. ووفّر
            أكثر عند الاشتراك لـ 3 أشهر أو لسنة كاملة.
          </p>
          <div
            role="tablist"
            aria-label="مدة الاشتراك"
            className="flex max-w-full flex-wrap justify-center rounded-full bg-white p-1 shadow-[0_6px_24px_rgba(30,30,90,0.08)] dark:bg-[#131331] dark:shadow-none"
          >
            {PERIODS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={period === option.value}
                onClick={() => setPeriod(option.value)}
                className={`rounded-full px-4 py-2 text-sm transition-colors sm:px-5 ${
                  period === option.value
                    ? "bg-gradient-to-l from-[#4f60f9] to-[#7569ff] text-white"
                    : "text-eyebrow hover:text-frost"
                }`}
              >
                {option.label}
                {periodBadge(option.value) ? ` · ${periodBadge(option.value)}` : ""}
              </button>
            ))}
          </div>
        </div>

        <div className={`grid w-full max-w-[1240px] items-stretch gap-4 lg:gap-3 ${columns}`}>
          {gridCards.map((plan, i) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              delay={i * 120}
              className={`h-full ${plan.featured ? "order-first sm:order-none" : ""} ${
                wideEnterprise && plan.contactOnly
                  ? "md:col-span-3 xl:col-span-1"
                  : ""
              }`}
              wide={wideEnterprise && Boolean(plan.contactOnly)}
              onContactRequest={
                plan.contactOnly ? () => setInstitutionOpen(true) : undefined
              }
            />
          ))}
        </div>

      </div>

      <InstitutionRequestModal
        open={institutionOpen}
        onClose={() => setInstitutionOpen(false)}
      />
    </section>
  );
}

export default PricingSection;
