/**
 * The free trial a new store gets (management, 2026-12-13; 14 days since 2026-12-16): days, not a month,
 * on every plan. The plans API sends the length as
 * `pricing.monthly.intro.trialDays` (from the MEL Partners policy, editable in
 * admin); this default covers a payload that does not carry it yet.
 */
export const DEFAULT_TRIAL_DAYS = 14;

/** Trial days from a plan row's intro block; 0 when the plan has no trial. */
export function trialDaysOf(intro: unknown): number {
  const i = (intro ?? {}) as { enabled?: boolean; freeMonths?: unknown; trialDays?: unknown };
  if (i.enabled === false || !(Number(i.freeMonths) > 0)) return 0;
  const days = Number(i.trialDays);
  return Number.isFinite(days) && days > 0 ? Math.round(days) : DEFAULT_TRIAL_DAYS;
}

/** «14 يوم مجاناً» */
export function trialLabel(days: number = DEFAULT_TRIAL_DAYS): string {
  return `${days} يوم مجاناً`;
}
