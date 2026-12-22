import { SEO_TOPICS } from "./topics";

/**
 * One list of every public marketing page and its head tags.
 *
 * The React pages read their `<SeoHead>` props from here, and the Vite build
 * (`vite.config.js`, `seoPagesPlugin`) reads the same list to write a static
 * HTML file per page plus `sitemap.xml`. Link previews (WhatsApp, Facebook,
 * X, Telegram) and crawlers that do not run JavaScript only see that static
 * HTML, so a page that is missing here shares the homepage title and image.
 */
export type SeoPage = {
  path: string;
  title: string;
  description: string;
  ogTitle?: string;
  /** Sitemap priority, 0..1. */
  priority: number;
};

export const SITE = "https://www.mel.iq";

export const HOME_PAGE: SeoPage = {
  path: "/",
  title: "ميل IQ | منصة إنشاء المتاجر الإلكترونية في العراق",
  description:
    "ميل IQ منصة عراقية متكاملة لإنشاء المتاجر الإلكترونية بسهولة. أنشئ متجرك، أدر الطلبات، واستقبل المدفوعات خلال دقائق. ابدأ الآن مجاناً.",
  ogTitle: "ميل IQ | أنشئ متجرك الإلكتروني في العراق",
  priority: 1,
};

export const PRICING_PAGE: SeoPage = {
  path: "/pricing",
  title: "الباقات والأسعار | ميل IQ",
  description:
    "قارن باقات ميل لإنشاء متجرك الإلكتروني في العراق: الأسعار بالدينار، حدود كل باقة، ومزايا الذكاء الاصطناعي والشحن والدفع.",
  priority: 0.9,
};

export const CONTACT_PAGE: SeoPage = {
  path: "/contact",
  title: "تواصل معنا | دعم ميل IQ",
  description:
    "تواصل مع فريق ميل في العراق للمساعدة في إطلاق متجرك الإلكتروني أو أسئلة الباقات والدعم.",
  priority: 0.7,
};

export const GUIDES_PAGE: SeoPage = {
  path: "/guides",
  title: "أدلة التجارة الإلكترونية في العراق | ميل IQ",
  description:
    "أدلة ميل لإنشاء متجر إلكتروني، نقاط البيع، المخزون، زين كاش، والدفع الإلكتروني في العراق.",
  priority: 0.85,
};

export const PRIVACY_PAGE: SeoPage = {
  path: "/privacy-policy",
  title: "سياسة الخصوصية | ميل IQ",
  description:
    "كيف يجمع ميل بيانات الحساب والمتاجر والطلبات ويستخدمها ويحميها، وحقوقك في حذف حسابك وبياناتك.",
  priority: 0.3,
};

export const TERMS_PAGE: SeoPage = {
  path: "/terms-of-use",
  title: "شروط الاستخدام | ميل IQ",
  description:
    "شروط استخدام منصة ميل لإنشاء المتاجر الإلكترونية في العراق: الحسابات، الباقات والمدفوعات، والمحتوى المسموح.",
  priority: 0.3,
};

/** Public MEL Partners join page (the partner dashboard itself is noindex). */
export const PARTNERS_JOIN_PAGE: SeoPage = {
  path: "/partners/join",
  title: "انضم إلى شركاء ميل | ميل IQ",
  description:
    "اربح عمولة عن كل متجر يفتح على ميل من رابطك. قدّم طلب انضمام كمندوب ميداني أو مسوّق بالعمولة أو صانع محتوى.",
  ogTitle: "انضم إلى شركاء ميل",
  priority: 0.6,
};

export const TOPIC_PAGES: SeoPage[] = SEO_TOPICS.map((topic) => ({
  path: `/${topic.slug}`,
  title: topic.documentTitle,
  description: topic.description,
  priority: topic.priority ?? 0.8,
}));

/** Every page that should be indexed, in sitemap order. */
export const SEO_PAGES: SeoPage[] = [
  HOME_PAGE,
  PRICING_PAGE,
  GUIDES_PAGE,
  ...TOPIC_PAGES,
  CONTACT_PAGE,
  PARTNERS_JOIN_PAGE,
  PRIVACY_PAGE,
  TERMS_PAGE,
];
