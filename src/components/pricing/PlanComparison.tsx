import { Fragment, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import SectionEyebrow from "../landing/SectionEyebrow";
import InstitutionRequestModal from "../landing/InstitutionRequestModal";
import {
  CATALOGUE,
  formatIqd,
  readIntro,
  usePlanRows,
} from "../landing/PricingSection";

/** A cell: included, not included, or a short value such as «حتى 50 منتج». */
type Cell = boolean | string;

type Row = { label: string; basic: Cell; grow: Cell; enterprise: Cell };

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

/**
 * The comparison, built only from the plan rows (limits and the switches the
 * backend enforces), with the same fallbacks as the pricing cards'
 * `planFeatures`, so the table cannot promise what a store is not given.
 * Enterprise is a custom build, so its column repeats the Enterprise card.
 */
function buildGroups(basicRow: any, growRow: any): Group[] {
  const both = (
    make: (row: any, basic: boolean) => Cell,
  ): Pick<Row, "basic" | "grow"> => ({
    basic: make(basicRow, true),
    grow: make(growRow, false),
  });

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
          ...both((row, basic) =>
            cap(row?.max_products, basic ? 50 : null, (n) => `حتى ${n}`),
          ),
          enterprise: "بلا حدود",
        },
        {
          label: "الأقسام",
          ...both((row, basic) =>
            cap(row?.max_categories, basic ? 10 : null, (n) => `حتى ${n}`),
          ),
          enterprise: "بلا حدود",
        },
        {
          label: "محرر المتجر",
          basic: true,
          grow: true,
          enterprise: true,
        },
        {
          label: "نطاقك الخاص (yourstore.com)",
          ...both((row, basic) => on(row?.has_custom_domain, !basic)),
          enterprise: true,
        },
        {
          label: "تصميم واجهة وهوية خاصة بكم",
          basic: false,
          grow: false,
          enterprise: true,
        },
      ],
    },
    {
      title: "مساعد ميل الذكي",
      rows: [
        {
          label: "إنشاء متجر بالذكاء الاصطناعي",
          ...both(aiStores),
          enterprise: "بلا حدود",
        },
        {
          label: "مساعد المحرر الذكي",
          ...both(aiEditor),
          enterprise: "بلا حدود",
        },
      ],
    },
    {
      title: "البيع والإدارة",
      rows: [
        {
          label: "الطلبات الشهرية",
          ...both((row, basic) =>
            cap(row?.max_monthly_orders, basic ? 50 : null, (n) => `${n} طلب`),
          ),
          enterprise: "بلا حدود",
        },
        {
          label: "الدفع عند الاستلام",
          basic: true,
          grow: true,
          enterprise: true,
        },
        {
          label: "الدفع الإلكتروني: زين كاش وكي كارد",
          ...both((row) => on(row?.has_online_payment, true)),
          enterprise: true,
        },
        {
          label: "ربط شركات الشحن",
          ...both((row) => on(row?.has_courier_integrations, true)),
          enterprise: true,
        },
        {
          label: "نقطة البيع POS",
          ...both((row, basic) => on(row?.has_pos, !basic)),
          enterprise: true,
        },
        {
          label: "تطبيق التاجر على الهاتف",
          ...both((row) => on(row?.has_mobile_app, true)),
          enterprise: true,
        },
        {
          label: "إدارة فروع ومخازن متعددة",
          basic: false,
          grow: false,
          enterprise: true,
        },
      ],
    },
    {
      title: "التسويق والتحليلات",
      rows: [
        {
          label: "كوبونات الخصم",
          ...both((row, basic) =>
            cap(row?.max_coupons, basic ? 5 : null, (n) => `${n} كوبونات`),
          ),
          enterprise: "بلا حدود",
        },
        {
          label: "إحصائيات وتقارير متقدمة",
          ...both((row) => on(row?.has_advanced_stats, true)),
          enterprise: true,
        },
        {
          label: "بكسلات الإعلانات: ميتا، تيك توك، سناب",
          ...both((row, basic) => on(row?.has_social_pixels, !basic)),
          enterprise: true,
        },
        {
          label: "واجهات API وتكاملات مخصصة",
          basic: false,
          grow: false,
          enterprise: true,
        },
      ],
    },
    {
      title: "الفريق والدعم",
      rows: [
        {
          label: "صلاحيات وأدوار لفرق العمل الكبيرة",
          basic: false,
          grow: false,
          enterprise: true,
        },
        {
          label: "مدير حساب خاص وتدريب الفريق",
          basic: false,
          grow: false,
          enterprise: true,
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
      className={`text-center text-[11px] font-medium leading-tight sm:text-sm ${
        onBrand ? "text-white" : "text-frost"
      }`}
    >
      {value}
    </span>
  );
}

/** The three plan columns share one width so the highlight lines up. */
const PLAN_COL = "w-[21.33%] sm:w-[200px] xl:w-[287px]";
/**
 * Phones get all four columns at once, narrow. From `sm` the table keeps its
 * full width and scrolls sideways under feature names pinned at the start
 * edge, until `xl` where it fits.
 */
const FEATURE_COL =
  "w-[36%] ps-2 sm:sticky sm:start-0 sm:z-[1] sm:w-[190px] sm:bg-white sm:ps-4 sm:dark:bg-ink xl:static xl:w-[380px] xl:bg-transparent! xl:ps-7 xl:dark:bg-transparent!";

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
    "inline-flex h-9 items-center whitespace-nowrap rounded-full border border-[#0a0f29]/22 px-2.5 text-xs sm:h-11 sm:px-5.5 sm:text-sm font-medium text-frost transition-colors hover:bg-[#04111c]/5 dark:border-white/20 dark:hover:bg-white/6";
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

/**
 * «قارن بين الباقات»: every line the plan cards list, side by side, with the
 * featured plan's column drawn on the brand wash (Figma 1173:11082 light,
 * 912:2878 dark).
 */
function PlanComparison() {
  const { basicRow, growRow } = usePlanRows();
  const [institutionOpen, setInstitutionOpen] = useState(false);

  const monthly = (row: any, code: "BASIC" | "PLUS") =>
    Number(row?.monthly_price) > 0
      ? Number(row.monthly_price)
      : CATALOGUE[code].monthly;
  const checkoutHref = (row: any) =>
    row
      ? `/checkout?planId=${encodeURIComponent(String(row.id))}&period=MONTHLY`
      : "/checkout?period=MONTHLY";

  const basicName = basicRow?.name || "أساسي";
  const growName = growRow?.name || "نمو";
  const growPopular = growRow ? Boolean(growRow.most_popular) : true;
  const basicIntro = readIntro(basicRow, CATALOGUE.BASIC.intro);
  const freeMonths = basicIntro.enabled ? basicIntro.freeMonths : 0;
  const note =
    freeMonths === 1
      ? `الشهر الأول مجاناً في باقة ${basicName}`
      : freeMonths > 1
        ? `أول ${freeMonths} أشهر مجاناً في باقة ${basicName}`
        : "";

  const groups = buildGroups(basicRow, growRow);

  return (
    <section
      id="compare"
      className="relative px-4 py-16 sm:px-6 lg:py-20"
      aria-labelledby="compare-title"
    >
      <div className="mx-auto flex max-w-[1340px] flex-col items-center gap-12">
        <div className="flex flex-col items-center gap-3.5 text-center">
          <div data-reveal>
            <SectionEyebrow as="p">قارن بين الباقات</SectionEyebrow>
          </div>
          <h2
            id="compare-title"
            data-reveal
            className="text-2xl font-bold text-frost sm:text-3xl lg:text-[40px]"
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

        <div data-reveal className="w-full overflow-x-auto [scrollbar-width:thin]">
          <div className="relative mx-auto w-full sm:w-[790px] xl:w-[1241px]">
            {/* The featured column's wash, one piece behind the table so the
                gradient runs unbroken from the header to the buttons. It sits
                third from the start edge: after the feature names and
                Enterprise. */}
            <div
              aria-hidden
              className="comparison-featured absolute inset-y-0 start-[57.33%] w-[21.33%] rounded-2xl sm:start-[390px] sm:w-[200px] sm:rounded-3xl xl:start-[667px] xl:w-[287px]"
            />
          <table className="relative w-full table-fixed border-collapse text-right">
            <caption className="sr-only">
              مقارنة مزايا باقات {basicName} و{growName} ومؤسسي
            </caption>
            <thead>
              <tr className="border-b border-[#0a0f29]/10 dark:border-white/8">
                <th scope="col" className={`${FEATURE_COL} h-26 align-middle`}>
                  <span className="block text-lg font-bold text-frost">
                    المزايا
                  </span>
                  <span className="block text-[11px] font-normal sm:text-sm text-prose">
                    مقارنة تفصيلية
                  </span>
                </th>
                <th scope="col" className={`${PLAN_COL} text-center`}>
                  <span className="block text-base font-bold sm:text-[22px] text-frost">
                    مؤسسي
                  </span>
                  <span className="block text-[11px] font-normal sm:text-sm text-prose">
                    حسب الطلب
                  </span>
                </th>
                <th
                  scope="col"
                  className={`${PLAN_COL} text-center`}
                >
                  <span className="flex flex-col items-center gap-1">
                    {growPopular && (
                      <span className="rounded-full bg-gradient-to-l from-[#00b7ff] to-[#7d26f7] px-2 py-0.5 text-[10px] sm:px-2.5 sm:text-xs font-bold text-white dark:from-[#4f60f9] dark:to-[#7569ff]">
                        الأكثر شيوعاً
                      </span>
                    )}
                    <span className="block text-base font-bold sm:text-[22px] text-white">
                      {growName}
                    </span>
                    <span className="block text-[11px] font-normal sm:text-sm text-[#d5e6ff]">
                      {formatIqd(monthly(growRow, "PLUS"))} د.ع / شهرياً
                    </span>
                  </span>
                </th>
                <th scope="col" className={`${PLAN_COL} text-center`}>
                  <span className="block text-base font-bold sm:text-[22px] text-frost">
                    {basicName}
                  </span>
                  <span className="block text-[11px] font-normal sm:text-sm text-prose">
                    {formatIqd(monthly(basicRow, "BASIC"))} د.ع / شهرياً
                  </span>
                </th>
              </tr>
            </thead>

            {groups.map((group) => (
              <tbody key={group.title}>
                <tr className="bg-[#04111c]/5 dark:bg-white/4">
                  <th
                    scope="colgroup"
                    className={`${FEATURE_COL} h-12.5 text-sm font-bold text-prose sm:bg-[#f2f3f4]! sm:text-[15px] dark:text-ash sm:dark:bg-[#0d0b19]!`}
                  >
                    {group.title}
                  </th>
                  <td />
                  <td />
                  <td />
                </tr>
                {group.rows.map((row) => (
                  <Fragment key={row.label}>
                    <tr className="border-b border-[#0a0f29]/6 dark:border-white/6">
                      <th
                        scope="row"
                        className={`${FEATURE_COL} h-12.5 py-2 text-[13px] font-normal leading-snug text-frost sm:text-[15px]`}
                      >
                        {row.label}
                      </th>
                      <td className="px-1 text-center sm:px-4">
                        <span className="flex justify-center">
                          <CellValue value={row.enterprise} />
                        </span>
                      </td>
                      <td className="px-1 text-center sm:px-4">
                        <span className="flex justify-center">
                          <CellValue value={row.grow} onBrand />
                        </span>
                      </td>
                      <td className="px-1 text-center sm:px-4">
                        <span className="flex justify-center">
                          <CellValue value={row.basic} />
                        </span>
                      </td>
                    </tr>
                  </Fragment>
                ))}
              </tbody>
            ))}

            <tfoot>
              <tr>
                <td className={`${FEATURE_COL} h-22 text-xs text-prose sm:text-sm`}>
                  {note}
                </td>
                <td className="text-center">
                  <GhostButton onClick={() => setInstitutionOpen(true)}>
                    اطلب عرضاً
                  </GhostButton>
                </td>
                <td className="rounded-b-3xl text-center">
                  <Link
                    to={checkoutHref(growRow)}
                    className="inline-flex h-9 items-center whitespace-nowrap rounded-full bg-white px-2.5 text-xs font-medium sm:h-11 sm:px-5.5 sm:text-sm text-[#4a12b8] shadow-[0_8px_20px_rgba(4,17,28,0.2)] transition-opacity hover:opacity-90 dark:bg-gradient-to-l dark:from-[#4f60f9] dark:to-[#7569ff] dark:text-white dark:shadow-[0_0_16px_rgba(52,92,232,0.6)]"
                  >
                    ابدأ الآن
                  </Link>
                </td>
                <td className="text-center">
                  <GhostButton to={checkoutHref(basicRow)}>ابدأ الآن</GhostButton>
                </td>
              </tr>
            </tfoot>
          </table>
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
