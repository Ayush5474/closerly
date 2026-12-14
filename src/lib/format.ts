/** Money in the organization's currency, e.g. ₹5,00,000 for INR. */
export function formatMoney(value: number | string | null | undefined, currency = "INR"): string {
  const n = Number(value ?? 0);
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(n);
  } catch {
    return `${currency} ${n.toLocaleString()}`;
  }
}

/** Date shown in the organization's timezone, e.g. "24 Dec 2026". */
export function formatDate(value: string | Date, timeZone = "Asia/Kolkata"): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  }).format(new Date(value));
}
