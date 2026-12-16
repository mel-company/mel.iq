import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useFetchStores } from "@/api/wrappers/store.wrappers";
import { subscriptionAPI } from "@/api/endpoints/subscription.endpoint";
import { subscriptionKeys } from "@/api/wrappers/subscription.wrapper";
import { useOpenStoreDashboard } from "@/hooks/useOpenStoreDashboard";

type StoreRow = { id?: string; domain?: string | null; is_deleted?: boolean };

const list = (data: any): any[] => {
  const rows = data?.data || data?.stores || data?.subscriptions || data;
  return Array.isArray(rows) ? rows : [];
};

/** What a pricing button says for a merchant, whether it is their plan, and what it opens. */
export type PlanCta = {
  label: string;
  current: boolean;
  /** A cheaper plan than theirs: a quieter, grey button. */
  downgrade?: boolean;
  open: () => void;
};

/**
 * The signed-in merchant's store and plan, for the pricing cards.
 *
 * A visitor gets «ابدأ الآن» into the signup wizard. A merchant who already
 * has a store would land on /checkout and be bounced away, so their buttons
 * say where they stand instead: «باقتك الحالية» on the plan they pay for,
 * «الترقية إلى …» on a dearer one, «الانتقال إلى …» on a cheaper one. Each
 * signs them into their store dashboard on the store settings page, where
 * the plan's checkout opens with the period they had picked here.
 */
export function useMerchantPlan() {
  const { user } = useAuth();
  const { openDashboard, isPending } = useOpenStoreDashboard();
  const { data: storesData } = useFetchStores(undefined, Boolean(user));
  const store = useMemo(
    () =>
      list(storesData).find(
        (row: StoreRow) => row?.id && !row.is_deleted,
      ) as StoreRow | undefined,
    [storesData],
  );
  const storeId = store?.id;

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
  const ctaFor = (row: any, rows: any[] = [], period = "MONTHLY"): PlanCta | null => {
    if (!user || !storeId || !row?.id) return null;
    const go = (next: string) => () => {
      if (!isPending) openDashboard(store?.domain, next);
    };
    if (currentPlanId && row.id === currentPlanId) {
      return {
        label: active ? "باقتك الحالية" : "جدّد اشتراكك",
        current: true,
        open: go("/settings/store"),
      };
    }
    const name = String(row.name || "").trim();
    const price = Number(row.monthly_price ?? 0);
    const onPrice =
      currentPrice ||
      Number(rows.find((r) => r?.id === currentPlanId)?.monthly_price ?? 0);
    const cheaper = Boolean(currentPlanId) && onPrice > 0 && price < onPrice;
    return {
      label: cheaper ? `الانتقال إلى ${name}` : `الترقية إلى ${name}`,
      current: false,
      downgrade: cheaper,
      open: go(
        `/settings/store?plan=${encodeURIComponent(String(row.id))}&period=${period}`,
      ),
    };
  };

  return { storeId, currentPlanId, ctaFor };
}
