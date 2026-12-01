import { VELOCITY_SKIP_THRESHOLDS } from "./constants";
import type { ScrollEventDetail } from "@/utils/events";

export const getSkipCount = (event: Event): number => {
  const velocity =
    event instanceof CustomEvent
      ? ((event as CustomEvent<ScrollEventDetail>).detail?.velocity ?? 0)
      : 0;

  let skip = 1;
  for (const tier of VELOCITY_SKIP_THRESHOLDS) {
    if (velocity >= tier.minVelocity) {
      skip = tier.skip;
    }
  }
  return skip;
};
