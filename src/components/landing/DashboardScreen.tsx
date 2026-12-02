import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  ComputerIcon,
  CreditCardIcon,
  DeliveryBox01Icon,
  Money03Icon,
  CustomerSupportIcon,
  DashboardSpeed02Icon,
  DashboardSquare02Icon,
  DiscountTag02Icon,
  Logout03Icon,
  Notification03Icon,
  PackageIcon,
  Settings02Icon,
  ShoppingBag02Icon,
  UserGroupIcon,
  UserIdVerificationIcon,
} from "@hugeicons/core-free-icons";

/**
 * The merchant dashboard the platform section shows, drawn in code for both
 * themes (light by default, `dark:` colours from the original dark
 * screenshot) so its charts can animate. Laid out in the screenshot's own pixels: the box is
 * 2592×1590 `em`, with 1em = 1/2592 of its width. Font sizes sit on leaf
 * spans only (`T`), so they never compound.
 */

const IMG = "/images/landing/platform";
const INK = "text-[#141b34] dark:text-white";
const MUTED = "text-[#8a93b5] dark:text-[#7880a8]";
const UP = "text-[#00a07a]";
const DOWN = "text-[#f0445b]";

function T({
  s,
  className = "",
  children,
  dir,
}: {
  s: number;
  className?: string;
  children: React.ReactNode;
  dir?: "ltr" | "rtl";
}) {
  return (
    <span className={`leading-[1.25] ${className}`} style={{ fontSize: `${s}em` }} dir={dir}>
      {children}
    </span>
  );
}

function Card({
  box,
  className = "",
  children,
}: {
  box: [number, number, number, number];
  className?: string;
  children?: React.ReactNode;
}) {
  const [x0, y0, x1, y1] = box;
  return (
    <div
      className={`absolute overflow-hidden rounded-[34em] bg-white shadow-[0_2em_10em_rgba(20,27,52,0.05)] ring-[2em] ring-[#e9ecf5] dark:bg-[#0a0d27] dark:shadow-none dark:ring-[#171d45] ${className}`}
      style={{ left: `${x0}em`, top: `${y0}em`, width: `${x1 - x0}em`, height: `${y1 - y0}em` }}
    >
      {children}
    </div>
  );
}

/** «12.8 ↗» in green, or «12.8 ↘» in red. */
function Delta({ up = true, s = 22, value = "12.8" }: { up?: boolean; s?: number; value?: string }) {
  return (
    <span className={`flex items-center gap-[4em] font-semibold ${up ? UP : DOWN}`} dir="ltr">
      <T s={s}>{value}</T>
      <svg viewBox="0 0 10 10" style={{ width: `${s * 0.7}em`, height: `${s * 0.7}em` }}>
        <path
          d={up ? "M2 8 8 2M3.5 2H8v4.5" : "M2 2l6 6M3.5 8H8V3.5"}
          stroke="currentColor"
          strokeWidth="1.4"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/** Smooth path through points (Catmull-Rom to cubic Bézier). */
function smooth(pts: [number, number][]) {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return d;
}

const VIOLET = [62, 58, 66, 52, 60, 70, 44, 66, 62, 60, 66, 64, 70, 58, 62, 64, 72, 60, 70, 74, 66, 64, 20, 50, 62, 60, 58, 62, 72, 52, 58, 64, 70, 54, 60, 56, 64, 58]
  .map((y, i, a) => [(i / (a.length - 1)) * 1000, y * 2.2] as [number, number]);
const CYAN = [82, 86, 84, 96, 80, 70, 74, 62, 72, 84, 88, 80, 76, 82, 74, 78, 70, 84, 80, 76, 72, 74, 78, 84, 60, 74, 82, 70, 48, 40, 78, 84, 80, 72, 96, 66, 74, 60]
  .map((y, i, a) => [(i / (a.length - 1)) * 1000, y * 2.2] as [number, number]);

function RevenueCard() {
  const violet = smooth(VIOLET);
  const cyan = smooth(CYAN);
  return (
    <Card box={[50, 160, 1245, 645]}>
      <div className="absolute flex flex-col items-end gap-[8em]" style={{ right: "36em", top: "34em" }}>
        <span className="flex items-center gap-[10em]">
          <T s={26} className={`font-medium ${INK}`}>أجمالي مبالغ الطلبات</T>
          <Delta />
        </span>
        <T s={50} className={`font-bold ${INK}`}>120,123,151,000 د.ع</T>
      </div>
      <div className="absolute flex gap-[14em]" style={{ left: "32em", top: "40em" }} dir="ltr">
        {["مبالغ الطلبات المعلقة", "مبالغ الطلبات المسلمة"].map((l) => (
          <span key={l} className="flex flex-col items-end gap-[6em] rounded-[18em] bg-[#f3f5fb] px-[24em] dark:bg-[#141a3c] py-[16em]">
            <T s={18} className={MUTED}>{l}</T>
            <T s={22} className={`font-semibold ${INK}`}>120,123,151,000 د.ع</T>
          </span>
        ))}
      </div>
      <div className="absolute flex flex-col justify-between" style={{ left: "30em", top: "200em", height: "236em" }}>
        {["10 مليون", "5 مليون", "2 مليون", "1 مليون", "500 الف", "250 الف", "100 الف", "0"].map((l) => (
          <T key={l} s={16} className={MUTED}>{l}</T>
        ))}
      </div>
      <svg
        viewBox="0 0 1000 240"
        preserveAspectRatio="none"
        className="absolute"
        style={{ left: "110em", top: "190em", width: "1060em", height: "250em" }}
      >
        <defs>
          <linearGradient id="ld-v" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#8b6cf6" stopOpacity="0.35" />
            <stop offset="1" stopColor="#8b6cf6" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="ld-c" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#1ba9f5" stopOpacity="0.3" />
            <stop offset="1" stopColor="#1ba9f5" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <line key={i} x1="0" x2="1000" y1={i * 34} y2={i * 34} stroke="#eef0f6" strokeWidth="1" className="dark:stroke-[#171d45]" />
        ))}
        <path className="ld-area" d={`${violet} L1000,240 L0,240Z`} fill="url(#ld-v)" />
        <path className="ld-area" d={`${cyan} L1000,240 L0,240Z`} fill="url(#ld-c)" />
        <path className="ld-line" pathLength={1} d={violet} fill="none" stroke="#8b6cf6" strokeWidth="2.4" />
        <path className="ld-line" pathLength={1} style={{ animationDelay: "0.15s" }} d={cyan} fill="none" stroke="#1ba9f5" strokeWidth="2.4" />
        <line className="ld-late dark:stroke-white/80" x1="560" x2="560" y1="98" y2="240" stroke="#141b34" strokeWidth="1.4" strokeDasharray="5 5" />
      </svg>
      {/* Tooltip on the July point. */}
      <div
        className="ld-late absolute flex flex-col gap-[6em] rounded-[12em] bg-[#141b34] px-[14em] py-[10em] text-white dark:bg-white dark:text-[#141b34]"
        style={{ left: "636em", top: "200em" }}
        dir="ltr"
      >
        <span className="flex items-center gap-[8em]"><span className="size-[12em] rounded-full bg-[#1ba9f5]" /><T s={15}>$800</T></span>
        <span className="flex items-center gap-[8em]"><span className="size-[12em] rounded-full bg-[#8b6cf6]" /><T s={15}>$1,526</T></span>
      </div>
      <div className="absolute flex justify-between" style={{ left: "130em", top: "450em", width: "1030em" }} dir="ltr">
        {["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map((m) => (
          <T key={m} s={16} className={MUTED}>{m}</T>
        ))}
      </div>
    </Card>
  );
}

function BestDayCard() {
  const bars = [30, 80, 63, 52, 105, 57, 84];
  return (
    <Card box={[1257, 160, 1678, 328]}>
      <div className="absolute flex flex-col items-end gap-[6em]" style={{ right: "26em", top: "52em" }}>
        <T s={20} className={MUTED}>افضل ايام الوصول</T>
        <T s={28} className={`font-bold ${INK}`}>الجمعة</T>
      </div>
      <div className="absolute flex items-end gap-[12em]" style={{ left: "30em", bottom: "22em" }} dir="ltr">
        {bars.map((h, i) => (
          <span key={i} className="flex flex-col items-center gap-[8em]">
            <span
              className={`ld-bar w-[18em] rounded-[3em] ${i === 4 ? "bg-[#a587ff] dark:bg-[#b082ff]" : "bg-[#e6e2f8] dark:bg-[#1d1b47]"}`}
              style={{ height: `${h}em`, animationDelay: `${0.3 + i * 0.08}s` }}
            />
            <T s={15} className={i === 4 ? "font-bold text-[#8b6cf6]" : MUTED}>{"MTWTFSS"[i]}</T>
          </span>
        ))}
      </div>
    </Card>
  );
}

function OrdersCard() {
  return (
    <Card box={[1257, 348, 1678, 645]}>
      <div className="absolute flex flex-col items-end gap-[6em]" style={{ right: "26em", top: "30em" }}>
        <span className="flex items-center gap-[10em]">
          <T s={22} className={`font-medium ${INK}`}>أجمالي طلبات</T>
          <Delta s={18} />
        </span>
        <T s={40} className={`font-bold ${INK}`}>12,512 طلب</T>
      </div>
      <svg viewBox="0 0 420 160" className="absolute bottom-0 left-0" style={{ width: "421em", height: "160em" }}>
        <defs>
          <linearGradient id="ld-g" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#00c896" stopOpacity="0.28" />
            <stop offset="1" stopColor="#00c896" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path className="ld-area" d="M0,105 L30,103 L95,40 L160,128 L230,95 L300,99 L372,14 L372,160 L0,160Z" fill="url(#ld-g)" />
        <path className="ld-line" pathLength={1} style={{ animationDelay: "0.4s" }} d="M0,105 L30,103 L95,40 L160,128 L230,95 L300,99 L372,14" fill="none" stroke="#00c896" strokeWidth="3" strokeLinejoin="round" />
        <circle className="ld-dot" cx="372" cy="14" r="7" fill="#fff" stroke="#00c896" strokeWidth="4" />
      </svg>
    </Card>
  );
}

const PRODUCTS = [
  { name: "سماعات سوني WH-1000XM5 لاسلكية", up: true },
  { name: "سماعات أبل AirPods Pro 2", up: false },
  { name: "سماعات جي بي ال JBL Tune 125TWS", up: true },
  { name: "سماعات بانج أند أولفسن Beoplay H9", up: true },
  { name: "سماعات سامسونج Galaxy Buds Pro", up: false },
];

function ProductRow({ i, name, up, small = false }: { i: number; name: string; up: boolean; small?: boolean }) {
  return (
    <div className="flex items-center gap-[14em]">
      <T s={22} className="font-bold text-[#8b6cf6]">{i + 1}</T>
      <img src={`${IMG}/p${i + 1}.webp`} alt="" className="size-[52em] rounded-[12em] ring-[2em] ring-[#eef0f6] dark:ring-[#171d45]" />
      <span className="flex flex-col items-start gap-[4em]">
        <T s={small ? 19 : 20} className={`whitespace-nowrap ${INK}`}>{name}</T>
        <span className="flex items-center gap-[10em]">
          <T s={18} className={MUTED}>أجمالي الطلبات</T>
          <Delta up={up} s={18} value="45" />
        </span>
      </span>
    </div>
  );
}

function TopProductsCard() {
  return (
    <Card box={[1697, 165, 2129, 645]}>
      <div className="absolute flex flex-col items-start gap-[25em]" style={{ right: "26em", top: "26em", left: "26em" }}>
        <T s={28} className={`font-bold ${INK}`}>المنتجات الاكثر طلب</T>
        {PRODUCTS.map((p, i) => (
          <ProductRow key={p.name} i={i} {...p} />
        ))}
      </div>
    </Card>
  );
}

const CUSTOMERS = [
  ["مريم حسن علي", "+964 770 123 4567", "+61"],
  ["أحمد فاضل محمود", "+964 771 234 5678", "+49"],
  ["زينب عبد الكريم", "+964 772 345 6789", "+48"],
  ["الحسن علي زين العابدين", "+964 773 456 7890", "+32"],
  ["سارة احمد خالد", "+964 774 567 8901", "+24"],
];

function CustomersCard() {
  return (
    <Card box={[50, 669, 480, 1148]}>
      <div className="absolute flex flex-col gap-[24em]" style={{ right: "26em", left: "26em", top: "28em" }}>
        <T s={28} className={`font-bold ${INK}`}>أفضل العملاء</T>
        {CUSTOMERS.map(([n, ph, d], i) => (
          <div key={n} className="flex items-center gap-[14em]">
            <T s={22} className="font-bold text-[#8b6cf6]">{i + 1}</T>
            <img src={`${IMG}/a${i + 1}.webp`} alt="" className="size-[50em] rounded-[12em] object-cover" />
            <span className="flex flex-1 flex-col items-start gap-[2em]">
              <T s={19} className={`whitespace-nowrap ${INK}`}>{n}</T>
              <T s={16} className={MUTED} dir="ltr">{ph}</T>
            </span>
            <span className="rounded-[10em] bg-[#f1edff] px-[12em] py-[4em] text-[#8b6cf6] dark:bg-[#1c1a45] dark:text-[#a4a0d8]">
              <T s={17} dir="ltr">{d}</T>
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}

function PaymentCard() {
  return (
    <Card box={[498, 669, 848, 1148]}>
      <div className="absolute flex flex-col items-center gap-[6em]" style={{ left: 0, right: 0, top: "26em" }}>
        <T s={28} className={`font-bold ${INK}`}>نوع الدفع</T>
        <T s={18} className="text-[#8b6cf6]">احصائيات نوع عمليات الدفع</T>
      </div>
      <svg viewBox="0 0 300 160" className="absolute" style={{ left: "25em", top: "110em", width: "300em", height: "160em" }}>
        <defs>
          <linearGradient id="ld-gauge" x1="0" x2="1">
            <stop stopColor="#5b7cff" />
            <stop offset="0.7" stopColor="#8b6cf6" />
            <stop offset="0.72" stopColor="#ff6a3d" />
            <stop offset="1" stopColor="#ffa53d" />
          </linearGradient>
        </defs>
        <path className="ld-line" pathLength={1} style={{ animationDelay: "0.5s" }} d="M22,150 A128,128 0 0 1 278,150" fill="none" stroke="url(#ld-gauge)" strokeWidth="40" />
      </svg>
      <div className="absolute flex flex-col items-center" style={{ left: 0, right: 0, top: "195em" }}>
        <T s={36} className={`font-bold ${INK}`} dir="ltr">80%</T>
        <T s={18} className="text-[#8b6cf6]">دفع الكتروني</T>
      </div>
      <div className="absolute flex flex-col gap-[22em]" style={{ left: "26em", right: "26em", top: "315em" }}>
        {[
          ["دفع مباشر", "( كاش )", "1,145", "bg-[#e7f8f1] text-[#00a07a] dark:bg-[#00c896]/15 dark:text-[#2ee6b3]", Money03Icon],
          ["عند الاستلام", "( كاش )", "813", "bg-[#fff4dc] text-[#e59a00] dark:bg-[#ffb84d]/15 dark:text-[#ffc35c]", DeliveryBox01Icon],
          ["كي كارد", "( دفع الكتروني )", "813", "bg-[#fff4dc] text-[#e59a00] dark:bg-[#ffb84d]/15 dark:text-[#ffc35c]", CreditCardIcon],
        ].map(([a, b, n, c, ic]) => (
          <div key={a as string} className="flex items-center gap-[10em]">
            <span className={`flex size-[34em] items-center justify-center rounded-[10em] ${c}`}>
              <HugeiconsIcon icon={ic as typeof PackageIcon} style={{ width: "22em", height: "22em" }} />
            </span>
            <T s={18} className={`whitespace-nowrap ${INK}`}>{a as string}</T>
            <T s={15} className="whitespace-nowrap text-[#8b6cf6]">{b as string}</T>
            <span className="flex-1" />
            <T s={22} className={`font-semibold ${INK}`}>{n as string}</T>
          </div>
        ))}
      </div>
    </Card>
  );
}

function StatusCard() {
  const r = 96;
  const c = 2 * Math.PI * r;
  const seg = (from: number, len: number, color: string) => (
    <circle
      cx="130"
      cy="130"
      r={r}
      fill="none"
      stroke={color}
      strokeWidth="34"
      strokeDasharray={`${len * c} ${c}`}
      strokeDashoffset={-from * c}
      transform="rotate(-90 130 130)"
    />
  );
  return (
    <Card box={[866, 669, 1400, 988]}>
      <div className="absolute flex flex-col gap-[22em]" style={{ right: "30em", top: "30em" }}>
        {[
          ["تم التسليم", "2,156 طلب", "bg-[#00c896]", true],
          ["التوصيل والحجز", "356 طلب", "bg-[#ff9b3d]", false],
          ["تم الالغاء", "128 طلب", "bg-[#f0445b]", null],
        ].map(([l, v, dot, up]) => (
          <div key={l as string} className="flex flex-col items-start gap-[4em]">
            <span className="flex items-center gap-[8em]">
              <span className={`size-[12em] rounded-full ${dot}`} />
              <T s={17} className={MUTED}>{l}</T>
            </span>
            <span className="flex items-center gap-[12em]">
              <T s={24} className={`font-semibold ${INK}`}>{v}</T>
              {up === null ? <T s={18} className="font-semibold text-[#ff9b3d]">12.8 –</T> : <Delta up={up as boolean} s={18} />}
            </span>
          </div>
        ))}
      </div>
      <svg viewBox="0 0 260 260" className="absolute" style={{ left: "26em", top: "30em", width: "260em", height: "260em" }}>
        <defs>
          <mask id="ld-donut">
            <circle
              className="ld-line"
              pathLength={1}
              style={{ animationDelay: "0.6s" }}
              cx="130"
              cy="130"
              r={r}
              fill="none"
              stroke="#fff"
              strokeWidth="36"
              transform="rotate(-90 130 130)"
            />
          </mask>
        </defs>
        <circle cx="130" cy="130" r={r} fill="none" stroke="#f1f3f9" strokeWidth="34" className="dark:stroke-[#13193b]" />
        <g mask="url(#ld-donut)">
          {seg(0, 0.62, "#00c896")}
          {seg(0.625, 0.24, "#ff9b3d")}
          {seg(0.87, 0.125, "#f0445b")}
        </g>
      </svg>
    </Card>
  );
}

function RevenueStoreCard() {
  return (
    <Card box={[1418, 665, 1812, 912]}>
      <div className="absolute flex flex-col items-start gap-[8em]" style={{ right: "26em", left: "26em", top: "30em" }}>
        <span className="flex items-center gap-[10em]">
          <T s={22} className={`font-medium ${INK}`}>ايرادات المتجر</T>
          <Delta s={18} />
        </span>
        <T s={38} className={`font-bold ${INK}`}>120,123,151,000 د.ع</T>
        <T s={17} className={MUTED}>ايرادات الشهر الماضي</T>
        <T s={20} className="text-[#5b6694] dark:text-[#a4b1fa]">120,123,151,000 د.ع</T>
        <span className="mt-[4em] flex h-[30em] w-full items-center rounded-[10em] bg-[#f1f3f9] p-[6em] dark:bg-[#141a3c]" dir="ltr">
          <span className="ld-grow-x ms-auto h-full w-[52%] origin-right rounded-[8em] bg-[#00c896]" style={{ animationDelay: "0.7s" }} />
        </span>
      </div>
    </Card>
  );
}

function SalesReadingCard() {
  return (
    <Card box={[1830, 665, 2129, 912]}>
      <div className="absolute" style={{ right: "26em", top: "30em" }}>
        <T s={26} className={`font-bold ${INK}`}>قراءة عمليات البيع</T>
      </div>
      <svg viewBox="0 0 250 80" className="absolute" style={{ left: "24em", top: "90em", width: "250em", height: "80em" }}>
        <path className="ld-line" pathLength={1} style={{ animationDelay: "0.7s" }} d="M2,40 C30,5 50,5 70,30 S110,60 130,40 S170,10 190,25 S230,70 248,78" fill="none" stroke="#f0445b" strokeWidth="2.5" />
      </svg>
      <div className="absolute flex flex-col items-start gap-[4em]" style={{ right: "26em", top: "180em" }}>
        <T s={15} className={MUTED}>الحالة العامة</T>
        <span className="flex items-center gap-[8em]">
          <T s={20} className={`font-medium ${INK}`}>انخفاض في المبيعات</T>
          <Delta up={false} s={16} />
        </span>
      </div>
    </Card>
  );
}

function PlanCard() {
  return (
    <div
      className="absolute overflow-hidden rounded-[34em] text-white"
      style={{
        left: "1418em",
        top: "930em",
        width: "711em",
        height: "263em",
        background: "linear-gradient(200deg, #3cc7ff 0%, #6ea5ff 55%, #b48bff 100%)",
      }}
    >
      <div className="absolute flex flex-col items-start gap-[4em]" style={{ right: "40em", top: "120em" }}>
        <T s={64} className="font-bold">الاحترافي</T>
        <T s={19} className="text-white/90">للمشاريع المتنامية باحتياجات أكثر</T>
      </div>
      <span className="absolute rounded-[16em] bg-white/25 px-[26em] py-[16em]" style={{ right: "18em", top: "26em" }}>
        <T s={22} className="font-bold" dir="ltr">#15a33535</T>
      </span>
      <div className="absolute flex flex-col items-end gap-[4em]" style={{ left: "40em", top: "34em" }}>
        <T s={20} className="text-white/90">تاريخ النفاذ</T>
        <T s={20} className="font-semibold" dir="ltr">26/6/2024 - 11:10 am</T>
      </div>
      <div className="absolute flex items-baseline gap-[8em]" style={{ left: "40em", top: "135em" }} dir="ltr">
        <T s={60} className="font-medium">24</T>
        <T s={22}>يوم</T>
      </div>
      <span className="absolute h-[10em] overflow-hidden rounded-full bg-white/40" style={{ left: "40em", top: "228em", width: "200em" }}>
        <span className="ld-grow-x absolute inset-y-0 left-0 w-[80%] origin-left rounded-full bg-white/80" style={{ animationDelay: "0.8s" }} />
      </span>
    </div>
  );
}

function CategoriesCard() {
  return (
    <Card box={[866, 1008, 1400, 1550]}>
      <div className="absolute flex flex-col gap-[22em]" style={{ right: "26em", left: "26em", top: "28em" }}>
        <T s={28} className={`font-bold ${INK}`}>الأقسام الاعلئ طلبا</T>
        {PRODUCTS.map((p, i) => (
          <div key={p.name} className="flex items-center justify-between">
            <ProductRow i={i} {...p} small />
            <span className="relative flex size-[70em] items-center justify-center">
              <svg viewBox="0 0 70 70" className="absolute inset-0">
                <circle cx="35" cy="35" r="30" fill="none" stroke="#f1edff" strokeWidth="7" className="dark:stroke-[#2a2358]" />
                <circle
                  className="ld-ring"
                  pathLength={1}
                  style={{ animationDelay: `${0.8 + i * 0.1}s` }}
                  cx="35"
                  cy="35"
                  r="30"
                  fill="none"
                  stroke="#a587ff"
                  strokeWidth="7"
                  transform="rotate(-90 35 35)"
                  strokeLinecap="round"
                />
              </svg>
              <T s={17} className={INK} dir="ltr">25%</T>
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}

function SupportCard() {
  const solved = [74, 145, 81, 93, 105, 112, 74, 113, 57, 88, 47, 86];
  const asked = [121, 170, 118, 148, 173, 222, 139, 86, 183, 161, 113, 181];
  return (
    <Card box={[50, 1168, 848, 1555]}>
      <div className="absolute" style={{ right: "26em", top: "30em" }}>
        <T s={28} className={`font-bold ${INK}`}>تقارير الدعم</T>
      </div>
      <div className="absolute flex items-center gap-[18em]" style={{ left: "26em", top: "36em" }}>
        <span className="flex items-center gap-[6em]"><span className="size-[12em] rounded-full bg-[#e6e2f8] dark:bg-[#2a2358]" /><T s={16} className={MUTED}>طلب الدعم</T></span>
        <span className="flex items-center gap-[6em]"><span className="size-[12em] rounded-full bg-[#00c896]" /><T s={16} className={MUTED}>تم حل المشكلة</T></span>
      </div>
      <div className="absolute flex items-end gap-[16em]" style={{ left: "90em", bottom: "60em" }} dir="ltr">
        {solved.map((h, i) => (
          <span key={i} className="flex items-end gap-[6em]">
            <span className="ld-bar w-[16em] rounded-[4em] bg-[#00c896]" style={{ height: `${h}em`, animationDelay: `${0.5 + i * 0.07}s` }} />
            <span className="ld-bar w-[16em] rounded-[4em] bg-[#ebe8f8] dark:bg-[#1f1a49]" style={{ height: `${asked[i]}em`, animationDelay: `${0.55 + i * 0.07}s` }} />
          </span>
        ))}
      </div>
      <div className="absolute flex justify-between" style={{ left: "92em", right: "30em", bottom: "22em" }} dir="ltr">
        {solved.map((_, i) => (
          <T key={i} s={15} className={MUTED}>{`8/${i + 1}`}</T>
        ))}
      </div>
      <div className="absolute flex flex-col justify-between" style={{ left: "40em", top: "90em", height: "238em" }} dir="ltr">
        {["50", "20", "10", "5", "0"].map((l) => (
          <T key={l} s={15} className={MUTED}>{l}</T>
        ))}
      </div>
    </Card>
  );
}

function CouponsCard() {
  return (
    <Card box={[1418, 1212, 2129, 1550]}>
      <div className="absolute flex flex-col gap-[26em]" style={{ right: "26em", left: "26em", top: "30em" }}>
        <T s={26} className={`font-bold ${INK}`}>الخصومات والكوبونات في الاعلئ استخداما</T>
        {[
          ["خصم الصيف الكبير 30%", "+964 770 123 4567", "12,000 الف", "ثابت"],
          ["تخفيض نهاية الموسم", "+964 771 234 5678", "%30", "نسبة مئوية"],
          ["عرض شحن مجاني", "+964 772 345 6789", "120,000 الف", "ثابت"],
        ].map(([n, ph, v, k], i) => (
          <div key={n} className="flex items-center gap-[14em]">
            <T s={22} className="font-bold text-[#8b6cf6]">{i + 1}</T>
            <span className="flex w-[200em] flex-col items-start gap-[2em]">
              <T s={18} className={`whitespace-nowrap ${INK}`}>{n}</T>
              <T s={14} className={MUTED} dir="ltr">{ph}</T>
            </span>
            <span className="flex w-[220em] flex-col items-end gap-[6em]">
              <T s={20} className={INK}>152</T>
              <span className="flex h-[9em] w-full overflow-hidden rounded-full bg-[#f1f3f9] dark:bg-[#141a3c]" dir="ltr">
                <span className="ld-grow-x ms-auto h-full w-[48%] origin-right rounded-full bg-[#00c896]" style={{ animationDelay: `${0.9 + i * 0.1}s` }} />
              </span>
            </span>
            <span className="flex flex-1 flex-col items-end gap-[2em]">
              <T s={20} className={INK}>{v}</T>
              <T s={14} className={k === "ثابت" ? "text-[#1ba9f5]" : "text-[#8b6cf6]"}>{k}</T>
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}

const NAV: [string, { label: string; icon: typeof PackageIcon; active?: boolean }[]][] = [
  ["معلومات النظام", [
    { label: "لوحة التحكم", icon: DashboardSpeed02Icon, active: true },
    { label: "الاشعارات", icon: Notification03Icon },
  ]],
  ["أدارة المتجر", [
    { label: "المنتجات", icon: PackageIcon },
    { label: "الفئات", icon: DashboardSquare02Icon },
    { label: "الخصومات والكوبونات", icon: DiscountTag02Icon },
  ]],
  ["الحركة والمبيعات", [
    { label: "الدعم الفني", icon: CustomerSupportIcon },
    { label: "الطلبات", icon: ShoppingBag02Icon },
    { label: "نقطة البيع", icon: ComputerIcon },
    { label: "العملاء", icon: UserGroupIcon },
  ]],
  ["أدارة النظام", [
    { label: "الموظفين", icon: UserIdVerificationIcon },
    { label: "الاعدادات", icon: Settings02Icon },
  ]],
];

function Sidebar() {
  return (
    <div className="absolute flex flex-col" style={{ left: "2205em", top: "25em", width: "362em", bottom: "18em" }}>
      <div className="flex h-[85em] items-center gap-[16em] rounded-[24em] bg-white px-[22em] ring-[2em] ring-[#e9ecf5] dark:bg-[#0f1538] dark:ring-[#1a2150]">
        <img src="/images/landing/mel-mark.svg" alt="" className="size-[58em] rounded-full bg-gradient-to-br from-[#4f60fa] to-[#00b7ff] p-[12em]" />
        <span className="flex flex-1 flex-col items-start">
          <T s={22} className={`font-bold ${INK}`} dir="ltr">mel.iq</T>
          <T s={17} className={MUTED}>نظام إدارة المتاجر</T>
        </span>
        <HugeiconsIcon icon={Logout03Icon} className="text-[#8a93b5]" style={{ width: "26em", height: "26em" }} />
      </div>
      <div className="mt-[30em] flex flex-col">
        {NAV.map(([group, items]) => (
          <div key={group} className="mb-[22em] flex flex-col gap-[14em]">
            <span className="px-[8em]"><T s={20} className="text-[#7d6bf0]">{group}</T></span>
            {items.map(({ label, icon, active }) => (
              <span
                key={label}
                className={`flex h-[70em] items-center gap-[18em] rounded-[20em] px-[22em] ${
                  active ? "bg-gradient-to-l from-[#a587ff] to-[#7aa2ff] text-white" : INK
                }`}
              >
                <HugeiconsIcon icon={icon} style={{ width: "30em", height: "30em" }} className={active ? "" : "text-[#5b6694] dark:text-[#a4b1fa]"} />
                <T s={24} className="font-medium">{label}</T>
              </span>
            ))}
          </div>
        ))}
      </div>
      <div className="mt-auto flex h-[90em] items-center gap-[16em] rounded-[24em] bg-white px-[20em] ring-[2em] ring-[#e9ecf5] dark:bg-[#0f1538] dark:ring-[#1a2150]">
        <span className="flex size-[60em] items-center justify-center rounded-full bg-gradient-to-br from-[#33c5ff] to-[#b282ff] text-white">
          <T s={20} className="font-bold" dir="ltr">MA</T>
        </span>
        <span className="flex flex-1 flex-col items-start">
          <T s={20} className={`font-bold ${INK}`}>محمد علي يوسف</T>
          <T s={17} className="text-[#7d6bf0]">مدير النظام</T>
        </span>
        <span className="flex size-[48em] items-center justify-center rounded-[12em] bg-[#f1f3f9] dark:bg-[#141a3c]">
          <HugeiconsIcon icon={ArrowDown01Icon} className="text-[#5b6694] dark:text-[#a4b1fa]" style={{ width: "22em", height: "22em" }} />
        </span>
      </div>
    </div>
  );
}

function DashboardScreen() {
  return (
    <div className="[container-type:inline-size]">
      <div
        dir="rtl"
        className="relative aspect-[2592/1590] w-full overflow-hidden bg-[#eef1f8] font-[inherit] dark:bg-[#0a0d27]"
        style={{ fontSize: "calc(100cqw / 2592)" }}
      >
        <div
          className="absolute rounded-[44em] bg-[#f7f8fc] dark:bg-[#13193b]"
          style={{ left: "25em", top: "25em", width: "2127em", bottom: "18em" }}
        />
        <div className="absolute flex items-center gap-[22em]" style={{ right: "470em", top: "56em" }}>
          <span className="flex size-[56em] items-center justify-center rounded-[14em] bg-white ring-[2em] ring-[#e9ecf5] dark:bg-[#0f1538] dark:ring-[#1a2150]">
            <HugeiconsIcon icon={DashboardSpeed02Icon} className="text-[#5b6694] dark:text-[#a4b1fa]" style={{ width: "30em", height: "30em" }} />
          </span>
          <span className="flex flex-col items-start gap-[4em]">
            <T s={38} className={`font-bold ${INK}`}>لوحة التحكم</T>
            <T s={22} className="text-[#7d6bf0]">يمكنك مراقبة جميع نشاطاتك في واجهة واحدة</T>
          </span>
        </div>
        <RevenueCard />
        <BestDayCard />
        <OrdersCard />
        <TopProductsCard />
        <CustomersCard />
        <PaymentCard />
        <StatusCard />
        <RevenueStoreCard />
        <SalesReadingCard />
        <PlanCard />
        <CategoriesCard />
        <SupportCard />
        <CouponsCard />
        <Sidebar />
      </div>
    </div>
  );
}

export default DashboardScreen;
