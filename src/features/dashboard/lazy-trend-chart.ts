import { lazy } from "react";

const load = () => import("./trend-chart");
/** The chart library is large, so it's a file of its own. */
export const TrendChart = lazy(load);
/** Gets it ready early. If that fails, the chart tries again itself. */
export const loadTrendChart = () => {
  load().catch(() => {});
};
