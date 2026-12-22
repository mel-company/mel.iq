import { lazy, Suspense, useLayoutEffect, type ReactNode } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import WebMcpTools from "./components/WebMcpTools";
import ScrollToTop from "./components/ScrollToTop";
import JourneyTracker from "./components/JourneyTracker";
import MetaPixelTracker from "./components/MetaPixelTracker";
import { MarketingShell } from "./components/LandingNavbar";
import { useAuth } from "./contexts/AuthContext";
import { Toaster } from "./components/ui/sonner";
import { SEO_TOPIC_SLUGS } from "./seo/topics";
import SeoHead from "./seo/SeoHead";
import {
  CONTACT_PAGE,
  PRICING_PAGE,
  PRIVACY_PAGE,
  TERMS_PAGE,
  PARTNERS_JOIN_PAGE,
} from "./seo/pages";
import RouteErrorBoundary from "./components/RouteErrorBoundary";

// Homepage is lazy so the HTML LCP shell can paint before this chunk.
// Inner Suspense uses null fallback so we do not flash the route spinner
// over that shell. Other heavy routes stay code-split the same way.
const Landing = lazy(() => import("./pages/Landing"));
const DevProgressPreview = lazy(() => import("./pages/__DevProgressPreview"));
const DevManagePreview = lazy(() => import("./pages/__DevManagePreview"));
const Contact = lazy(() => import("./pages/Contact"));
const Pricing = lazy(() => import("./pages/Pricing"));
const Checkout = lazy(() => import("./pages/Checkout"));
const CheckoutPaymentReturn = lazy(() => import("./pages/CheckoutPaymentReturn"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const TermsOfUse = lazy(() => import("./pages/TermsOfUse"));
const DeleteAccount = lazy(() => import("./pages/DeleteAccount"));
const Templates = lazy(() => import("./pages/Templates"));
const Login = lazy(() => import("./pages/Login"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const StoreManagement = lazy(() => import("./pages/StoreManagement"));
const DomainConnectDone = lazy(() => import("./pages/DomainConnectDone"));
const OTPVerification = lazy(() => import("./pages/Otp"));
const ShopperSignIn = lazy(() => import("./pages/ShopperSignIn"));
const Partners = lazy(() => import("./pages/Partners"));
const PartnersJoin = lazy(() => import("./pages/PartnersJoin"));
const NotFound = lazy(() => import("./pages/NotFound"));
const AuthRedirectError = lazy(() => import("./pages/AuthRedirectError"));
const PublicTicketChat = lazy(() => import("./pages/PublicTicketChat"));
const SeoTopicPage = lazy(() => import("./pages/seo/SeoTopicPage"));
const SeoGuidesIndex = lazy(() =>
  import("./pages/seo/SeoTopicPage").then((m) => ({ default: m.SeoGuidesIndex })),
);

type ProtectedRouteProps = {
  children: ReactNode;
};

function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black dark:border-white"></div>
      </div>
    );
  }

  return user ? children : <Navigate to="/login" replace />;
}

function RouteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-ink">
      <div className="size-10 animate-spin rounded-full border-2 border-white/20 border-t-white" />
    </div>
  );
}

function DismissBootScreen() {
  useLayoutEffect(() => {
    document.getElementById("boot-screen")?.remove();
  }, []);
  return null;
}

function App() {
  const { pathname } = useLocation();

  // Non-home routes never mount Landing, so clear the logo boot screen here.
  useLayoutEffect(() => {
    if (pathname === "/") return;
    document.getElementById("boot-screen")?.remove();
  }, [pathname]);

  return (
    <div className="min-h-screen bg-white dark:bg-black transition-colors duration-200">
      <ScrollToTop />
      <JourneyTracker />
      <MetaPixelTracker />
      <WebMcpTools />
      <Toaster />
      <RouteErrorBoundary resetKey={pathname}>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* No navbar on the auth screens: the frames are standalone, and a
              half-finished sign-in is not somewhere to offer more navigation. */}
          <Route path="/login" element={<Login />} />
          <Route path="/account/signin" element={<ShopperSignIn />} />
          {/* MEL Partners: the reps' own dashboard, with its own sign-in. */}
          <Route
            path="/partners"
            element={
              <>
                <SeoHead title="شركاء ميل" description="لوحة شركاء ميل." path="/partners" noindex />
                <Partners />
              </>
            }
          />
          <Route
            path="/partners/join"
            element={
              <>
                <SeoHead {...PARTNERS_JOIN_PAGE} />
                <PartnersJoin />
              </>
            }
          />
          <Route
            path="/otp"
            element={
              <>
                <OTPVerification />
              </>
            }
          />
          <Route
            path="/auth/redirect-error"
            element={
              <>
                <Navbar />
                <AuthRedirectError />
              </>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/store/:storeId/manage"
            element={
              <ProtectedRoute>
                <StoreManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/domain-connect/done"
            element={
              <ProtectedRoute>
                <DomainConnectDone />
              </ProtectedRoute>
            }
          />
          {/* Catch-all route for invalid store paths */}
          <Route
            path="/store/*"
            element={
              <ProtectedRoute>
                <Navigate to="/dashboard" replace />
              </ProtectedRoute>
            }
          />
          <Route path="/__dev/progress" element={<DevProgressPreview />} />
          <Route
            path="/__dev/store/:storeId/manage"
            element={<DevManagePreview />}
          />

          {/* Marketing: `/`, `/pricing` and `/contact`. Old /about redirects
              into its landing section so bookmarks still work. */}
          <Route
            path="/"
            element={
              <Suspense fallback={null}>
                <DismissBootScreen />
                <Landing />
              </Suspense>
            }
          />
          <Route path="/about" element={<Navigate to="/#about" replace />} />
          <Route
            path="/pricing"
            element={
              <MarketingShell>
                <SeoHead {...PRICING_PAGE} />
                <Pricing />
              </MarketingShell>
            }
          />
          <Route
            path="/contact"
            element={
              <MarketingShell>
                <SeoHead {...CONTACT_PAGE} />
                <Contact />
              </MarketingShell>
            }
          />

          <Route path="/guides" element={<SeoGuidesIndex />} />
          {SEO_TOPIC_SLUGS.map((slug) => (
            <Route
              key={slug}
              path={`/${slug}`}
              element={<SeoTopicPage slug={slug} />}
            />
          ))}
          <Route
            path="/privacy-policy"
            element={
              <MarketingShell>
                <SeoHead {...PRIVACY_PAGE} />
                <PrivacyPolicy />
              </MarketingShell>
            }
          />
          <Route
            path="/terms-of-use"
            element={
              <MarketingShell>
                <SeoHead {...TERMS_PAGE} />
                <TermsOfUse />
              </MarketingShell>
            }
          />
          <Route
            path="/delete-account"
            element={
              <MarketingShell>
                <DeleteAccount />
              </MarketingShell>
            }
          />
          {/* Standalone, like the other auth screens. */}
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/ticket/:token" element={<PublicTicketChat />} />
          <Route
            path="/checkout/payment-return"
            element={
              <ProtectedRoute>
                <Navbar />
                <CheckoutPaymentReturn />
              </ProtectedRoute>
            }
          />
          <Route
            path="/templates"
            element={
              <>
                {/* Old demo page with made-up prices: kept reachable but out
                    of search results. */}
                <SeoHead
                  title="القوالب | ميل IQ"
                  description="قوالب ميل للمتاجر."
                  path="/templates"
                  noindex
                />
                <Navbar />
                <Templates />
              </>
            }
          />
          <Route
            path="*"
            element={
              <>
                <SeoHead
                  title="الصفحة غير موجودة | ميل IQ"
                  description="الصفحة التي تبحث عنها غير موجودة."
                  path={pathname}
                  noindex
                />
                <Navbar />
                <NotFound />
              </>
            }
          />
        </Routes>
      </Suspense>
      </RouteErrorBoundary>
    </div>
  );
}

export default App;
