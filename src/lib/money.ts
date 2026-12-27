import type { Money } from "@/api/client";

const full = new Intl.NumberFormat("en-GH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const compact = new Intl.NumberFormat("en-GH", { notation: "compact", maximumFractionDigits: 1 });

/** GH₵150.00 */
export const formatMoney = ({ amount }: Money) => `GH₵${full.format(amount / 100)}`;

const whole = new Intl.NumberFormat("en-GH", { maximumFractionDigits: 0 });

/** GH₵870,421, for headline figures where pesewas are noise. */
export const formatMoneyWhole = ({ amount }: Money) => `GH₵${whole.format(amount / 100)}`;

/** GH₵46.5K, for chart axes and headline figures where the full amount is shown nearby. */
export const formatMoneyShort = ({ amount }: Money) => `GH₵${compact.format(amount / 100)}`;
