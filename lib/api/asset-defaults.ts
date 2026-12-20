export const ASSET_DEFAULTS = {
  fallbackPmMonths: 6,
  warrantyMonths: 12,
  lifecycleStatus: "received" as const,
  operationalStatus: "available" as const,
};

export function addCalendarMonths(date: Date, months: number) {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next.toISOString().slice(0, 10);
}
