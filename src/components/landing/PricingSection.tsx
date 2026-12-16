import { ArrowUpLeft } from "../icons";
import { useState } from "react";
import { Link } from "react-router-dom";
import SectionEyebrow from "./SectionEyebrow";
import InstitutionRequestModal from "./InstitutionRequestModal";
import { DEFAULT_TRIAL_DAYS, trialDaysOf, trialLabel } from "../../utils/freeTrial";
import { useFetchAllPlans } from "@/api/wrappers/plan.wrappers";

type PlanCardModel = {
  id: string;
  name: string;
  blurb: string;
  features: string[];
  /** `null` when the tier is contact-sales or free with no listed price. */
  price: string | null;
  priceLabel: string;
  featured?: boolean;
  /** «الأكثر شيوعاً», from the row's `most_popular`. */
  popular?: boolean;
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
  name: "مؤسسي",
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
  contactOnly: true,
  ctaLabel: "اطلب عرضاً",
});

/** How many feature lines a card shows on phones before «عرض كل المزايا». */
const PHONE_FEATURES = 5;

/** The bullet marker: a dark plate with a small brand dot centred on it. */
function FeatureMarker() {
  return (
    <span
      aria-hidden
      className="flex size-[29px] shrink-0 items-center justify-center rounded-[10px] bg-slate"
    >
      <span className="size-[7px] rounded-full bg-brand-primary" />
    </span>
  );
}

function PlanCard({
  plan,
  delay = 0,
  className = "",
  onContactRequest,
}: {
  plan: PlanCardModel;
  delay?: number;
  className?: string;
  /** Opens the institutions sales form instead of navigating to /contact. */
  onContactRequest?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const href = plan.href ?? (plan.contactOnly ? "/contact" : "/checkout");
  const ctaLabel =
    plan.ctaLabel ?? (plan.contactOnly ? "اطلب عرضاً" : "ابدأ الآن");
  const ctaClass = plan.featured
    ? "relative inline-flex items-center rounded-full bg-white/35 p-px shadow-[0_8px_20px_rgba(4,17,28,0.2)] transition-shadow dark:bg-transparent dark:bg-gradient-to-b dark:from-[#343754]/60 dark:via-[#aab1ec]/60 dark:to-[#343754]/60 dark:shadow-[0_0_16px_rgba(52,92,232,0.6)] dark:hover:shadow-[0_0_24px_rgba(52,92,232,0.85)]"
    : "relative inline-flex items-center rounded-full bg-gradient-to-b from-[#4d4d4d] via-white to-transparent p-px shadow-[0_0_16px_rgba(57,115,233,0.25)] transition-opacity hover:opacity-90";
  const ctaInner = (
    <span
      className={`flex items-center gap-[13px] rounded-full px-7 py-2.5 text-base leading-6 text-frost ${
        plan.featured
          ? "bg-white text-[#4a12b8]! dark:bg-transparent dark:bg-gradient-to-l dark:from-[#4f60f9] dark:to-[#7569ff] dark:text-frost!"
          : "bg-ink-panel dark:bg-[#00031c]"
      }`}
    >
      {ctaLabel}
      <ArrowUpLeft size={13} />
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
        className={`flex min-h-0 flex-1 flex-col gap-8 rounded-[20px] px-6 pt-7 lg:gap-12 lg:px-8 lg:pt-8 dark:bg-[#06051e] ${
          plan.featured ? "brand-band on-brand pb-8 lg:pb-10" : "bg-ink-panel pb-7 lg:pb-8"
        }`}
      >
        <div className="flex flex-col gap-6 text-right">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-4xl font-bold text-frost lg:text-5xl">
              {plan.name}
            </h3>
            {plan.popular ? (
              <span className="rounded-full bg-gradient-to-l from-[#4f60f9] to-[#7569ff] px-3 py-1 text-xs font-bold text-white shadow-[0_0_16px_rgba(52,92,232,0.6)]">
                الأكثر شيوعاً
              </span>
            ) : null}
          </div>
          {plan.blurb ? (
            <p className="text-sm leading-7 text-prose">{plan.blurb}</p>
          ) : null}
          <div
            className={`h-px w-full bg-gradient-to-l from-transparent to-transparent ${
              plan.featured
                ? "via-white/50 dark:via-[#3f48d9]"
                : "via-[#82529d] dark:via-[#9262ad]"
            }`}
          />
        </div>

        {plan.features.length > 0 && (
          <div className="flex flex-col gap-4">
            <ul className="flex flex-col gap-4 lg:gap-5">
              {plan.features.map((feature, i) => (
                <li
                  key={feature}
                  className={`items-center gap-4 ${
                    expanded || i < PHONE_FEATURES ? "flex" : "hidden lg:flex"
                  }`}
                >
                  <span className="flex-1 text-right text-[15px] leading-[1.43] text-frost">
                    {feature}
                  </span>
                  <FeatureMarker />
                </li>
              ))}
            </ul>
            {/* Phones stack the three cards, so each one lists its first
                lines and folds the rest behind this toggle. */}
            {plan.features.length > PHONE_FEATURES && (
              <button
                type="button"
                onClick={() => setExpanded((open) => !open)}
                aria-expanded={expanded}
                className="self-start text-sm font-medium text-frost underline decoration-current/30 underline-offset-4 lg:hidden"
              >
                {expanded
                  ? "إخفاء التفاصيل"
                  : `عرض كل المزايا (${plan.features.length})`}
              </button>
            )}
          </div>
        )}

        {/* Pushed to the card's foot so the prices line up even though the
            blurbs and lists above them run to different heights. */}
        <div className="mt-auto flex flex-col items-end gap-8 lg:gap-12">
          <div className="flex flex-col items-end gap-3">
            {plan.listPrice && (
              <span className="text-lg leading-6 text-ash line-through decoration-ash/70">
                {plan.listPrice} د.ع
              </span>
            )}
            <p className="flex items-end gap-1 whitespace-nowrap">
              <span className="text-4xl font-medium tracking-[-0.03em] text-frost lg:text-5xl lg:leading-[56px]">
                {plan.price ? `${plan.price} د.ع` : plan.priceLabel}
              </span>
              {plan.price && (
                <span className="text-base leading-6 text-ash">
                  {plan.priceLabel}
                </span>
              )}
            </p>
            {plan.offer && (
              <p className="text-right text-sm leading-6 text-eyebrow">
                {plan.offer}
              </p>
            )}
          </div>

          {plan.comingSoon ? (
            // Nothing to buy yet. The spacer keeps its price level with the
            // cards beside it, whose buttons sit where this one would.
            <span aria-hidden className="hidden h-[44px] lg:block" />
          ) : plan.contactOnly && onContactRequest ? (
            <button type="button" onClick={onContactRequest} className={ctaClass}>
              {ctaInner}
            </button>
          ) : (
            <Link to={href} className={ctaClass}>
              {ctaInner}
            </Link>
          )}
        </div>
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

/** Enterprise, below the plans: a wide card rather than a fourth column. */
function EnterpriseStrip({
  plan,
  onContactRequest,
}: {
  plan: PlanCardModel;
  onContactRequest: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div
      data-reveal
      className="card-hover w-full max-w-[1240px] rounded-3xl bg-gradient-to-r from-[#f5f6fa] via-[#7d26f7] to-[#f5f6fa] p-px dark:from-[#1b1841] dark:via-[#a68cf0] dark:to-[#1b1841]"
    >
      <div className="flex flex-col gap-7 rounded-[20px] bg-ink-panel px-6 py-7 lg:flex-row lg:items-center lg:gap-12 lg:px-8 lg:py-8 dark:bg-[#06051e]">
        <div className="flex flex-col gap-3 text-right lg:w-[34%] lg:shrink-0">
          <h3 className="text-3xl font-bold text-frost lg:text-4xl">{plan.name}</h3>
          <p className="text-sm leading-7 text-prose">{plan.blurb}</p>
          <p className="text-lg font-medium text-frost">{plan.priceLabel}</p>
        </div>
        <div className="flex flex-1 flex-col gap-4">
          <ul className="grid gap-x-8 gap-y-3.5 sm:grid-cols-2">
            {plan.features.map((feature, i) => (
              <li
                key={feature}
                className={`items-center gap-3 ${
                  expanded || i < 4 ? "flex" : "hidden sm:flex"
                }`}
              >
                <span className="flex-1 text-right text-[14px] leading-[1.43] text-frost">
                  {feature}
                </span>
                <FeatureMarker />
              </li>
            ))}
          </ul>
          {plan.features.length > 4 && (
            <button
              type="button"
              onClick={() => setExpanded((open) => !open)}
              aria-expanded={expanded}
              className="self-start text-sm font-medium text-frost underline decoration-current/30 underline-offset-4 sm:hidden"
            >
              {expanded ? "إخفاء التفاصيل" : `عرض كل المزايا (${plan.features.length})`}
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onContactRequest}
          className="relative inline-flex items-center self-end rounded-full bg-gradient-to-b from-[#4d4d4d] via-white to-transparent p-px shadow-[0_0_16px_rgba(57,115,233,0.25)] transition-opacity hover:opacity-90 lg:self-center"
        >
          <span className="flex items-center gap-[13px] rounded-full bg-ink-panel px-7 py-2.5 text-base leading-6 text-frost dark:bg-[#00031c]">
            {plan.ctaLabel}
            <ArrowUpLeft size={13} />
          </span>
        </button>
      </div>
    </div>
  );
}

/**
 * Landing pricing: every plan on sale, side by side in the owner dashboard's
 * order, with a monthly / 3 months / yearly switch, and Enterprise. With two
 * plans on sale Enterprise takes the third column; with three it sits under
 * them as a wide card. `GET /plan` supplies each plan's id (so checkout opens
 * with it preselected), price, offer and lines; the catalogue stands in for
 * Basic and Grow while it loads.
 */
function PricingSection() {
  const { rows } = usePlanRows();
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
    return priceCard(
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
      },
      catalogueFor(row),
      row.id ? row : undefined,
      period,
    );
  });
  const topName = cards[cards.length - 1]?.name || GROW_PLAN.name;
  const enterprise = enterprisePlan(topName);
  const enterpriseInGrid = cards.length < 3;

  // Phones stack the cards with the featured plan first; desktop keeps the
  // dashboard's order, cheapest at the start (right, in RTL).
  const gridCards = enterpriseInGrid ? [...cards, enterprise] : cards;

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

        <div className="grid w-full max-w-[1240px] gap-6 lg:grid-cols-3 lg:items-stretch lg:gap-3">
          {gridCards.map((plan, i) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              delay={i * 120}
              className={`h-full ${plan.featured ? "order-first lg:order-none" : ""}`}
              onContactRequest={
                plan.contactOnly ? () => setInstitutionOpen(true) : undefined
              }
            />
          ))}
        </div>

        {!enterpriseInGrid && (
          <EnterpriseStrip
            plan={enterprise}
            onContactRequest={() => setInstitutionOpen(true)}
          />
        )}
      </div>

      <InstitutionRequestModal
        open={institutionOpen}
        onClose={() => setInstitutionOpen(false)}
      />
    </section>
  );
}

export default PricingSection;
