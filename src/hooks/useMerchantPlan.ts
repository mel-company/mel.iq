import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useFetchStores } from "@/api/wrappers/store.wrappers";
import { subscriptionAPI } from "@/api/endpoints/subscription.endpoint";
import { subscriptionKeys } from "@/api/wrappers/subscription.wrapper";

type StoreRow = { id?: string; is_deleted?: boolean };

const list = (data: any): any[] => {
  const rows = data?.data || data?.stores || data?.subscriptions || data;
  return Array.isArray(rows) ? rows : [];
};

/** What a pricing button does: its words, where it goes, and whether it is the plan they are on. */
export type PlanCta = { label: string; href: string; current: boolean };

/**
 * The signed-in merchant's store and plan, for the pricing cards.
 *
 * A visitor gets «ابدأ الآن» into the signup wizard. A merchant who already
 * has a store would land on /checkout and be bounced to their dashboard, so
 * their buttons say where they stand instead: «باقتك الحالية» on the plan they
 * pay for, «ترقية» on a dearer one, «التحويل» on a cheaper one, and each goes
 * to the store's subscription tab with that plan picked.
 */
export function useMerchantPlan() {
  const { user } = useAuth();
  const { data: storesData } = useFetchStores(undefined, Boolean(user));
  const storeId = useMemo(
    () =>
      list(storesData).find((store: StoreRow) => store?.id && !store.is_deleted)
        ?.id as string | undefined,
    [storesData],
  );

  const params = { storeId };
  const { data: subscriptionsData } = useQuery<any>({
    queryKey: subscriptionKeys.list(params),
    queryFn: () => subscriptionAPI.fetchAll(params),
    enabled: Boolean(user && storeId),
  });
  const subscription = list(subscriptionsData)[0] ?? null;
  const currentPlanId: string | null =
    subscription?.plan?.id || subscription?.planId || null;
  const currentPrice = Number(subscription?.plan?.monthly_price ?? 0);
  const active = subscription?.status === "ACTIVE";

  /** `null` for a visitor (or a store-less account): keep the signup button. */
  const ctaFor = (row: any, rows: any[] = []): PlanCta | null => {
    if (!user || !storeId || !row?.id) return null;
    const manage = `/store/${encodeURIComponent(storeId)}/manage?tab=subscription`;
    if (currentPlanId && row.id === currentPlanId) {
      return active
        ? { label: "باقتك الحالية", href: manage, current: true }
        : { label: "جدّد اشتراكك", href: manage, current: true };
    }
    const href = `${manage}&plan=${encodeURIComponent(String(row.id))}`;
    const price = Number(row.monthly_price ?? 0);
    const onPrice =
      currentPrice ||
      Number(rows.find((r) => r?.id === currentPlanId)?.monthly_price ?? 0);
    const label =
      currentPlanId && onPrice > 0 && price < onPrice
        ? "التحويل لهذه الباقة"
        : "ترقية لهذه الباقة";
    return { label, href, current: false };
  };

  return { storeId, currentPlanId, ctaFor };
}
