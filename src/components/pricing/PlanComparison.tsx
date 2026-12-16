import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useMerchantPlan } from "@/hooks/useMerchantPlan";
import SectionEyebrow from "../landing/SectionEyebrow";
import InstitutionRequestModal from "../landing/InstitutionRequestModal";
import { trialLabel } from "../../utils/freeTrial";
import {
  CATALOGUE,
  catalogueFor,
  featuredPlan,
  formatIqd,
  readIntro,
  usePlanRows,
} from "../landing/PricingSection";

/** A cell: included, not included, or a short value such as «حتى 50 منتج». */
type Cell = boolean | string;

/** One value per column: each plan on sale by its id, and `enterprise`. */
type Row = { label: string; cells: Record<string, Cell> };

type Group = { title: string; rows: Row[] };

/** A cap from the plan row: a number, `null` for unlimited, or the fallback. */
function cap(
  limit: unknown,
  fallback: number | null,
  capped: (n: number) => string,
): Cell {
  const value =
    limit === undefined ? fallback : typeof limit === "number" ? limit : null;
  return value === null ? "بلا حدود" : capped(value);
}

/** A switch from the plan row; columns the row leaves out use the fallback. */
const on = (value: unknown, fallback: boolean): boolean =>
  typeof value === "boolean" ? value : fallback;

/** A plan column's key: the row's id, or its code before the rows load. */
const planKey = (row: any): string => String(row?.id || row?.code || "");

/**
 * The comparison, built only from the plan rows (limits and the switches the
 * backend enforces), with the same fallbacks as the pricing cards'
 * `planFeatures`, so the table cannot promise what a store is not given.
 * Enterprise is a custom build, so its column repeats the Enterprise card.
 */
function buildGroups(plans: any[]): Group[] {
  /** A row's value for each plan; `basic` picks Basic's fallbacks. */
  const both = (make: (row: any, basic: boolean) => Cell) =>
    Object.fromEntries(
      plans.map((row) => [
        planKey(row),
        make(row, String(row?.code || "").toUpperCase() === "BASIC"),
      ]),
    );
  /** The same value for every plan on sale. */
  const every = (value: Cell) => Object.fromEntries(plans.map((row) => [planKey(row), value]));

  const aiStores = (row: any, basic: boolean): Cell => {
    const credits = Number(row?.ai_store_credits ?? (basic ? 0 : 3));
    return credits > 0 ? `${credits} شهرياً` : "تجربة مجانية";
  };
  const aiEditor = (row: any, basic: boolean): Cell =>
    on(row?.has_ai_editor, !basic)
      ? `${row?.ai_editor_credits ?? 20} رصيد شهرياً`
      : `تجربة (${row?.ai_editor_trial ?? 5} رسائل)`;

  return [
    {
      title: "المتجر والتصميم",
      rows: [
        {
          label: "المنتجات",
          cells: { ...both((row, basic) =>
            cap(row?.max_products, basic ? 50 : null, (n) => `حتى ${n}`),
          ), enterprise: "بلا حدود" },
        },
        {
          label: "الأقسام",
          cells: { ...both((row, basic) =>
            cap(row?.max_categories, basic ? 10 : null, (n) => `حتى ${n}`),
          ), enterprise: "بلا حدود" },
        },
        {
          label: "محرر المتجر",
          cells: { ...every(true), enterprise: true },
        },
        {
          label: "نطاقك الخاص (yourstore.com)",
          cells: { ...both((row, basic) => on(row?.has_custom_domain, !basic)), enterprise: true },
        },
        {
          label: "تصميم واجهة وهوية خاصة بكم",
          cells: { ...every(false), enterprise: true },
        },
      ],
    },
    {
      title: "مساعد ميل الذكي",
      rows: [
        {
          label: "إنشاء متجر بالذكاء الاصطناعي",
          cells: { ...both(aiStores), enterprise: "بلا حدود" },
        },
        {
          label: "مساعد المحرر الذكي",
          cells: { ...both(aiEditor), enterprise: "بلا حدود" },
        },
      ],
    },
    {
      title: "البيع والإدارة",
      rows: [
        {
          label: "الطلبات الشهرية",
          cells: { ...both((row, basic) =>
            cap(row?.max_monthly_orders, basic ? 50 : null, (n) => `${n} طلب`),
          ), enterprise: "بلا حدود" },
        },
        {
          label: "الدفع عند الاستلام",
          cells: { ...every(true), enterprise: true },
        },
        {
          label: "الدفع الإلكتروني: زين كاش وكي كارد",
          cells: { ...both((row) => on(row?.has_online_payment, true)), enterprise: true },
        },
        {
          label: "ربط شركات الشحن",
          cells: { ...both((row) => on(row?.has_courier_integrations, true)), enterprise: true },
        },
        {
          label: "نقطة البيع POS",
          cells: { ...both((row, basic) => on(row?.has_pos, !basic)), enterprise: true },
        },
        {
          label: "تطبيق التاجر على الهاتف",
          cells: { ...both((row) => on(row?.has_mobile_app, true)), enterprise: true },
        },
        {
          label: "إدارة فروع ومخازن متعددة",
          cells: { ...every(false), enterprise: true },
        },
      ],
    },
    {
      title: "التسويق والتحليلات",
      rows: [
        {
          label: "كوبونات الخصم",
          cells: { ...both((row, basic) =>
            cap(row?.max_coupons, basic ? 5 : null, (n) => `${n} كوبونات`),
          ), enterprise: "بلا حدود" },
        },
        {
          label: "إحصائيات وتقارير متقدمة",
          cells: { ...both((row) => on(row?.has_advanced_stats, true)), enterprise: true },
        },
        {
          label: "بكسلات الإعلانات: ميتا، تيك توك، سناب",
          cells: { ...both((row, basic) => on(row?.has_social_pixels, !basic)), enterprise: true },
        },
        {
          label: "واجهات API وتكاملات مخصصة",
          cells: { ...every(false), enterprise: true },
        },
      ],
    },
    {
      title: "الفريق والدعم",
      rows: [
        {
          label: "صلاحيات وأدوار لفرق العمل الكبيرة",
          cells: { ...every(false), enterprise: true },
        },
        {
          label: "مدير حساب خاص وتدريب الفريق",
          cells: { ...every(false), enterprise: true },
        },
      ],
    },
  ];
}

function Yes({ onBrand }: { onBrand?: boolean }) {
  return (
    <svg
      viewBox="0 0 26 26"
      width={26}
      height={26}
      role="img"
      aria-label="متوفر"
      className="shrink-0"
    >
      <rect
        width="26"
        height="26"
        rx="13"
        className={onBrand ? "fill-white/16" : "fill-[#00b88a]/16"}
      />
      <path
        d="M8 13L11.5 16.5L18 9.5"
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={onBrand ? "stroke-white" : "stroke-[#00b88a]"}
      />
    </svg>
  );
}

function No({ onBrand }: { onBrand?: boolean }) {
  return (
    <span
      role="img"
      aria-label="غير متوفر"
      className={`block h-0.5 w-3.5 rounded-sm ${
        onBrand ? "bg-white/60" : "bg-[#3b4656]/60 dark:bg-[#94969d]/60"
      }`}
    />
  );
}

function CellValue({ value, onBrand }: { value: Cell; onBrand?: boolean }) {
  if (value === true) return <Yes onBrand={onBrand} />;
  if (value === false) return <No onBrand={onBrand} />;
  return (
    <span
      className={`text-center text-sm font-medium leading-tight ${
        onBrand ? "text-white" : "text-frost"
      }`}
    >
      {value}
    </span>
  );
}

/**
 * A plan column. Phones show one plan at a time, picked with the tabs above
 * the table, at 42% of the width; from `sm` all of them sit side by side, at
 * 200px, and at `xl` they share what the feature names leave of 1241px
 * (`--xl-col`, set on the table's wrapper from the number of plans).
 */
const planCol = (shown: boolean) =>
  `${shown ? "table-cell" : "hidden"} w-[42%] sm:table-cell sm:w-[200px] xl:w-[var(--xl-col)]`;
/**
 * From `sm` the table keeps its full width and scrolls sideways under feature
 * names pinned at the start edge, until `xl` where it fits.
 */
const FEATURE_COL =
  "w-[58%] ps-3 sm:sticky sm:start-0 sm:z-[1] sm:w-[190px] sm:bg-white sm:ps-4 sm:dark:bg-ink xl:static xl:w-[var(--xl-feat)] xl:bg-transparent! xl:ps-7 xl:dark:bg-transparent!";

/** True from Tailwind's `sm` breakpoint up. */
function useWide() {
  const query = "(min-width: 640px)";
  const [wide, setWide] = useState(
    () => typeof window !== "undefined" && window.matchMedia(query).matches,
  );
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setWide(media.matches);
    onChange();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);
  return wide;
}

function GhostButton({
  children,
  to,
  onClick,
}: {
  children: ReactNode;
  to?: string;
  onClick?: () => void;
}) {
  const className =
    "inline-flex h-10 items-center whitespace-nowrap rounded-full border border-[#0a0f29]/22 px-4 text-sm font-semibold text-frost transition-colors hover:bg-[#04111c]/5 sm:h-11 sm:px-5.5 dark:border-white/20 dark:hover:bg-white/6";
  return to ? (
    <Link to={to} className={className}>
      {children}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={className}>
      {children}
    </button>
  );
}

const WASH_BUTTON =
  "inline-flex h-10 items-center whitespace-nowrap rounded-full bg-white px-4 text-sm font-semibold text-[#4a12b8] shadow-[0_8px_20px_rgba(4,17,28,0.2)] transition-opacity hover:opacity-90 sm:h-11 sm:px-5.5 dark:bg-gradient-to-l dark:from-[#4f60f9] dark:to-[#7569ff] dark:text-white dark:shadow-[0_0_16px_rgba(52,92,232,0.6)]";

/**
 * «قارن بين الباقات»: every line the plan cards list, side by side, with the
 * featured plan's column drawn on the brand wash (Figma 1173:11082 light,
 * 912:2878 dark). On phones the plans are tabs: one plan's column at a time,
 * on the wash, beside the feature names.
 */
function PlanComparison() {
  const { ctaFor } = useMerchantPlan();
  const { rows, basicRow } = usePlanRows();
  const [institutionOpen, setInstitutionOpen] = useState(false);
  const [pickedKey, setPicked] = useState<string | null>(null);
  const wide = useWide();

  // Before the rows load: Basic and Grow from the catalogue.
  const sold: any[] =
    rows.length > 0
      ? rows
      : [
          { code: "BASIC", name: "أساسي" },
          { code: "PLUS", name: "نمو", most_popular: true },
        ];
  const featuredKey = planKey(featuredPlan(sold) ?? sold[sold.length - 1]);

  const monthly = (row: any) =>
    Number(row?.monthly_price) > 0
      ? Number(row.monthly_price)
      : catalogueFor(row).monthly;
  const merchantCta = (row: any) => ctaFor(row, sold);
  const checkoutHref = (row: any) =>
    row?.id
      ? `/checkout?planId=${encodeURIComponent(String(row.id))}&period=MONTHLY`
      : "/checkout?period=MONTHLY";

  const basicIntro = readIntro(basicRow, CATALOGUE.BASIC.intro);
  const trialDays = basicIntro.enabled ? basicIntro.trialDays || 0 : 0;
  const note = trialDays > 0 ? `${trialLabel(trialDays)} على كل الباقات` : "";

  type Column = {
    key: string;
    name: string;
    price: string;
    popular: boolean;
    cta: ReactNode;
    ctaOnWash: ReactNode;
  };
  const enterprise: Column = {
    key: "enterprise",
    name: "مؤسسات",
    price: "حسب الطلب",
    popular: false,
    cta: (
      <GhostButton onClick={() => setInstitutionOpen(true)}>اطلب عرضاً</GhostButton>
    ),
    ctaOnWash: (
      <button type="button" onClick={() => setInstitutionOpen(true)} className={WASH_BUTTON}>
        اطلب عرضاً
      </button>
    ),
  };
  const planColumns: Column[] = sold.map((row) => ({
    key: planKey(row),
    name: row.name || "",
    price: `${formatIqd(monthly(row))} د.ع / شهرياً`,
    popular: Boolean(row.most_popular),
    cta: merchantCta(row) ? (
      <GhostButton onClick={merchantCta(row)!.open}>{merchantCta(row)!.label}</GhostButton>
    ) : (
      <GhostButton to={checkoutHref(row)}>ابدأ الآن</GhostButton>
    ),
    ctaOnWash: merchantCta(row) ? (
      <button type="button" onClick={merchantCta(row)!.open} className={WASH_BUTTON}>
        {merchantCta(row)!.label}
      </button>
    ) : (
      <Link to={checkoutHref(row)} className={WASH_BUTTON}>
        ابدأ الآن
      </Link>
    ),
  }));

  /** From the start edge, as the Figma table has it: Enterprise, then the
   *  plans from the dearest down. */
  const columns: Column[] = [enterprise, ...[...planColumns].reverse()];
  /** The phone tabs read cheapest first, Enterprise last. */
  const tabs: Column[] = [...planColumns, enterprise];

  const picked = columns.some((c) => c.key === pickedKey) ? pickedKey! : featuredKey;

  /** Which column sits on the wash: the featured plan on wide screens, the tab on phones. */
  const onWash = (key: string) => (wide ? key === featuredKey : key === picked);
  const shown = (key: string) => key === picked;
  const washIndex = Math.max(
    0,
    columns.findIndex((c) => c.key === (wide ? featuredKey : picked)),
  );

  // At `xl` the table is 1241px: with four or more columns the feature names
  // give up some width so the plans keep room for their values.
  const xlFeat = columns.length >= 4 ? 321 : 380;
  const xlCol = Math.floor((1241 - xlFeat) / columns.length);
  const tableVars = {
    "--cols": columns.length,
    "--wash": washIndex,
    "--xl-feat": `${xlFeat}px`,
    "--xl-col": `${xlCol}px`,
  } as CSSProperties;

  const groups = buildGroups(sold);
  const names = planColumns.map((c) => c.name).join(" و");

  return (
    <section
      id="compare"
      className="relative px-4 py-16 sm:px-6 lg:py-20"
      aria-labelledby="compare-title"
    >
      <div className="mx-auto flex max-w-[1340px] flex-col items-center gap-10 sm:gap-12">
        <div className="flex flex-col items-center gap-3.5 text-center">
          <div data-reveal>
            <SectionEyebrow as="p">قارن بين الباقات</SectionEyebrow>
          </div>
          <h2
            id="compare-title"
            data-reveal
            className="text-[28px] font-bold text-frost sm:text-3xl lg:text-[40px]"
          >
            كل ميزة… في أي باقة تجدها
          </h2>
          <p
            data-reveal
            className="max-w-[720px] text-base text-frost/75 lg:text-lg"
          >
            أساسيات البيع موجودة في كل الباقات. الفرق في الحدود والأدوات التي
            تحتاجها كلما كبر متجرك.
          </p>
        </div>

        <div data-reveal className="flex w-full flex-col gap-6">
          {/* Phones: pick the plan to compare. */}
          <div
            role="tablist"
            aria-label="الباقة"
            className="mx-auto flex w-full max-w-[360px] rounded-full bg-slate p-1 sm:hidden dark:bg-[#131331]"
          >
            {tabs.map(({ key, name }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={picked === key}
                onClick={() => setPicked(key)}
                className={`flex-1 rounded-full py-2 text-sm transition-colors ${
                  picked === key
                    ? "bg-gradient-to-l from-[#4f60f9] to-[#7569ff] font-bold text-white"
                    : "text-eyebrow"
                }`}
              >
                {name}
              </button>
            ))}
          </div>

          <div className="w-full overflow-x-auto [scrollbar-width:thin]">
            <div
              style={tableVars}
              className="relative mx-auto w-full sm:w-[calc(190px_+_200px*var(--cols))] xl:w-[1241px]"
            >
              {/* The wash, one piece behind the table so the gradient runs
                  unbroken from the header to the buttons. Wide: Grow's
                  column, third from the start edge after the feature names
                  and Enterprise. Phones: the one plan column shown. */}
              <div
                aria-hidden
                className="comparison-featured absolute inset-y-0 start-[58%] w-[42%] rounded-2xl sm:start-[calc(190px_+_200px*var(--wash))] sm:w-[200px] sm:rounded-3xl xl:start-[calc(var(--xl-feat)_+_var(--xl-col)*var(--wash))] xl:w-[var(--xl-col)]"
              />
              <table className="relative w-full table-fixed border-collapse text-right">
                <caption className="sr-only">
                  مقارنة مزايا باقات {names} ومؤسسي
                </caption>
                <thead>
                  <tr className="border-b border-[#0a0f29]/10 dark:border-white/8">
                    <th scope="col" className={`${FEATURE_COL} h-24 align-middle sm:h-26`}>
                      <span className="block text-base font-bold text-frost sm:text-lg">
                        المزايا
                      </span>
                      <span className="block text-xs font-normal text-prose sm:text-sm">
                        مقارنة تفصيلية
                      </span>
                    </th>
                    {columns.map(({ key, name, price, popular }) => {
                      const wash = onWash(key);
                      return (
                        <th
                          key={key}
                          scope="col"
                          className={`${planCol(shown(key))} text-center`}
                        >
                          <span className="flex flex-col items-center gap-1 px-1">
                            {popular && (
                              <span className="rounded-full bg-gradient-to-l from-[#00b7ff] to-[#7d26f7] px-2.5 py-0.5 text-[11px] font-bold text-white sm:text-xs dark:from-[#4f60f9] dark:to-[#7569ff]">
                                الأكثر شيوعاً
                              </span>
                            )}
                            <span
                              className={`block text-xl font-bold sm:text-[22px] ${
                                wash ? "text-white" : "text-frost"
                              }`}
                            >
                              {name}
                            </span>
                            <span
                              className={`block text-xs font-normal sm:text-sm ${
                                wash ? "text-[#d5e6ff]" : "text-prose"
                              }`}
                            >
                              {price}
                            </span>
                          </span>
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                {groups.map((group) => (
                  <tbody key={group.title}>
                    <tr className="bg-[#04111c]/5 dark:bg-white/4">
                      <th
                        scope="colgroup"
                        className={`${FEATURE_COL} h-11 text-sm font-bold text-prose sm:h-12.5 sm:bg-[#f2f3f4]! sm:text-[15px] dark:text-ash sm:dark:bg-[#0d0b19]!`}
                      >
                        {group.title}
                      </th>
                      {columns.map(({ key }) => (
                        <td key={key} className={planCol(shown(key))} />
                      ))}
                    </tr>
                    {group.rows.map((row) => (
                      <tr
                        key={row.label}
                        className="border-b border-[#0a0f29]/6 dark:border-white/6"
                      >
                        <th
                          scope="row"
                          className={`${FEATURE_COL} h-12.5 py-2.5 text-sm font-normal leading-snug text-frost sm:text-[15px]`}
                        >
                          {row.label}
                        </th>
                        {columns.map(({ key }) => (
                          <td
                            key={key}
                            className={`${planCol(shown(key))} px-2 text-center sm:px-4`}
                          >
                            <span className="flex justify-center">
                              <CellValue value={row.cells[key] ?? false} onBrand={onWash(key)} />
                            </span>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                ))}

                <tfoot>
                  <tr>
                    <td className={`${FEATURE_COL} h-22 text-xs text-prose sm:text-sm`}>
                      {note}
                    </td>
                    {columns.map(({ key, cta, ctaOnWash }) => (
                      <td key={key} className={`${planCol(shown(key))} text-center`}>
                        {onWash(key) ? ctaOnWash : cta}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      </div>

      <InstitutionRequestModal
        open={institutionOpen}
        onClose={() => setInstitutionOpen(false)}
      />
    </section>
  );
}

export default PlanComparison;
