export const periods = {
  daily: { unit: "day", count: 14 },
  weekly: { unit: "week", count: 8 },
  monthly: { unit: "month", count: 6 },
} as const;
export type Period = keyof typeof periods;

export function buildBuckets(period: Period, now = new Date()) {
  const { unit, count } = periods[period];
  const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (unit === "week") first.setUTCDate(first.getUTCDate() - ((first.getUTCDay() + 6) % 7));
  if (unit === "month") first.setUTCDate(1);
  const starts: Date[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const date = new Date(first);
    if (unit === "day") date.setUTCDate(date.getUTCDate() - i);
    if (unit === "week") date.setUTCDate(date.getUTCDate() - 7 * i);
    if (unit === "month") date.setUTCMonth(date.getUTCMonth() - i);
    starts.push(date);
  }
  return starts;
}

export const labelOf = (date: Date, period: Period) =>
  period === "monthly" ? date.toISOString().slice(0, 7) : date.toISOString().slice(5, 10);