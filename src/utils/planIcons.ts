import type { IconSvgElement } from "@hugeicons/react";
import {
  Award01Icon,
  Briefcase01Icon,
  Building03Icon,
  ChartIncreaseIcon,
  CrownIcon,
  DiamondIcon,
  FlashIcon,
  GlobalIcon,
  Leaf01Icon,
  Rocket01Icon,
  StarIcon,
  Store01Icon,
} from "@hugeicons/core-free-icons";

/**
 * Plan card icons, by the key picked in the owner dashboard (mel-backend
 * `src/plan/plan-icons.ts`; mel-owner-dash and mel-dashboard keep the same
 * list).
 */
export const PLAN_ICONS: Record<string, IconSvgElement> = {
  leaf: Leaf01Icon,
  rocket: Rocket01Icon,
  store: Store01Icon,
  building: Building03Icon,
  crown: CrownIcon,
  diamond: DiamondIcon,
  star: StarIcon,
  flash: FlashIcon,
  chart: ChartIncreaseIcon,
  briefcase: Briefcase01Icon,
  award: Award01Icon,
  globe: GlobalIcon,
};

/** For a plan with no icon picked yet: by its place in the list. */
const BY_POSITION = ["leaf", "rocket", "crown", "diamond", "star"];

export function planIcon(key: unknown, index = 0): IconSvgElement {
  return (
    (typeof key === "string" && PLAN_ICONS[key]) ||
    PLAN_ICONS[BY_POSITION[Math.min(index, BY_POSITION.length - 1)]]
  );
}
