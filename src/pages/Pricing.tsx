import PricingSection from "../components/landing/PricingSection";
import PlanComparison from "../components/pricing/PlanComparison";
import PricingClosingCta from "../components/pricing/PricingClosingCta";

/**
 * The standalone pricing page (Figma "Website Light" 1173:11024, dark
 * 908:28375): the plan cards the landing page also shows, the full feature
 * comparison, and a closing prompt box. Every price and line comes from
 * `GET /plan`, so an edit in the owner dashboard reaches all three.
 */
function Pricing() {
  return (
    <div className="overflow-x-clip pt-16 lg:pt-24">
      <h1 className="sr-only">باقات ميل وأسعارها</h1>
      <PricingSection />
      <PlanComparison />
      <PricingClosingCta />
    </div>
  );
}

export default Pricing;
