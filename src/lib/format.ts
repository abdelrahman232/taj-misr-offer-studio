/** Parses numbers from spreadsheet cells, including formatted EGP values. */
export function parseNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const cleaned = String(value ?? "")
    .trim()
    .replace(/[٬,]/g, "")
    .replace(/[٫]/g, ".")
    .replace(/[^0-9.+-]/g, "");
  if (!cleaned || cleaned === "." || cleaned === "+" || cleaned === "-") return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}
