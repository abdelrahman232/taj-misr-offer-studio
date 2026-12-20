// Payment schedule calculator. All amounts are whole Egyptian pounds; any rounding
// difference is absorbed by the last scheduled payment so the schedule always totals
// exactly the net price.

export type Frequency = "monthly" | "quarterly";

export interface CustomRow {
  label: string;
  pct: number;
  month: number;
}

export interface PlanInput {
  name: string;
  kind: "standard" | "custom";
  discountPct: number;
  downPct: number;
  secondPct: number;
  secondMonths: number;
  years: number;
  frequency: Frequency;
  /** Months from the contract date to the first installment. Null = one period. */
  firstInstallmentMonths: number | null;
  customRows: CustomRow[];
}

export interface ScheduleRow {
  n: number;
  kind: "down" | "second" | "installment" | "custom";
  label: string;
  dueMonth: number;
  dueDate: string;
  amount: number;
  pct: number;
}

export interface ScheduleResult {
  basePrice: number;
  discountAmount: number;
  netPrice: number;
  downAmount: number;
  secondAmount: number;
  installmentCount: number;
  installmentAmount: number;
  lastInstallmentAmount: number;
  roundingAdjustment: number;
  totalScheduled: number;
  rows: ScheduleRow[];
  errors: string[];
  warnings: string[];
}

export const emptyPlan = (overrides: Partial<PlanInput> = {}): PlanInput => ({
  name: "",
  kind: "standard",
  discountPct: 0,
  downPct: 10,
  secondPct: 0,
  secondMonths: 3,
  years: 10,
  frequency: "quarterly",
  firstInstallmentMonths: null,
  customRows: [],
  ...overrides,
});

function addMonthsIso(startIso: string, months: number): string {
  const start = new Date(`${startIso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(start.getTime())) return "";
  const day = start.getUTCDate();
  const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d.toISOString().slice(0, 10);
}

const isPct = (n: number) => Number.isFinite(n) && n >= 0 && n <= 100;

export function validatePlan(plan: PlanInput): string[] {
  const errors: string[] = [];
  if (!isPct(plan.discountPct) || plan.discountPct >= 100)
    errors.push("Discount must be between 0% and less than 100%.");
  if (plan.kind === "custom") {
    if (plan.customRows.length === 0) errors.push("Add at least one payment to the custom plan.");
    const total = plan.customRows.reduce((s, r) => s + (Number.isFinite(r.pct) ? r.pct : 0), 0);
    if (plan.customRows.some((r) => !Number.isFinite(r.pct) || r.pct <= 0 || r.pct > 100))
      errors.push("Each custom payment needs a percentage above 0% and up to 100%.");
    if (plan.customRows.some((r) => !Number.isInteger(r.month) || r.month < 0))
      errors.push("Each custom payment needs a due month of 0 or more (whole months).");
    if (plan.customRows.length > 0 && Math.abs(total - 100) > 0.001)
      errors.push(`Custom payments must total 100% — they currently total ${Number(total.toFixed(3))}%.`);
    return errors;
  }
  if (!isPct(plan.downPct)) errors.push("Down payment must be between 0% and 100%.");
  if (!isPct(plan.secondPct)) errors.push("Second payment must be between 0% and 100%.");
  if (isPct(plan.downPct) && isPct(plan.secondPct) && plan.downPct + plan.secondPct > 100)
    errors.push("Down payment and second payment together cannot exceed 100%.");
  if (plan.secondPct > 0 && (!Number.isInteger(plan.secondMonths) || plan.secondMonths < 0))
    errors.push("Second payment due date must be a whole number of months (0 or more).");
  const remainingPct = 100 - plan.downPct - plan.secondPct;
  if (remainingPct > 0 && (!Number.isInteger(plan.years) || plan.years <= 0 || plan.years > 30))
    errors.push("Installment term must be a whole number of years between 1 and 30.");
  if (plan.frequency !== "monthly" && plan.frequency !== "quarterly")
    errors.push("Installments must be monthly or quarterly.");
  if (
    plan.firstInstallmentMonths !== null &&
    (!Number.isInteger(plan.firstInstallmentMonths) || plan.firstInstallmentMonths < 0)
  )
    errors.push("First installment must start a whole number of months (0 or more) after the contract.");
  return errors;
}

export function computeSchedule(
  basePriceRaw: number,
  plan: PlanInput,
  startDate: string,
): ScheduleResult {
  const errors = validatePlan(plan);
  const warnings: string[] = [];
  const basePrice = Math.round(basePriceRaw);
  const result: ScheduleResult = {
    basePrice: Number.isFinite(basePrice) ? basePrice : 0,
    discountAmount: 0,
    netPrice: 0,
    downAmount: 0,
    secondAmount: 0,
    installmentCount: 0,
    installmentAmount: 0,
    lastInstallmentAmount: 0,
    roundingAdjustment: 0,
    totalScheduled: 0,
    rows: [],
    errors,
    warnings,
  };
  if (!Number.isFinite(basePriceRaw) || basePriceRaw <= 0) {
    errors.push("Unit price must be greater than zero.");
    return result;
  }
  if (errors.length > 0) return result;
  if (basePrice !== basePriceRaw)
    warnings.push("Unit price was rounded to the nearest whole pound.");

  const discountAmount = Math.round((basePrice * plan.discountPct) / 100);
  const netPrice = basePrice - discountAmount;
  result.discountAmount = discountAmount;
  result.netPrice = netPrice;
  const rows: ScheduleRow[] = [];
  const push = (r: Omit<ScheduleRow, "n" | "dueDate" | "pct">) =>
    rows.push({
      ...r,
      n: rows.length + 1,
      dueDate: addMonthsIso(startDate, r.dueMonth),
      pct: netPrice > 0 ? (r.amount / netPrice) * 100 : 0,
    });

  if (plan.kind === "custom") {
    const sorted = [...plan.customRows].sort((a, b) => a.month - b.month);
    let allocated = 0;
    sorted.forEach((row, i) => {
      const isLast = i === sorted.length - 1;
      const ideal = Math.round((netPrice * row.pct) / 100);
      const amount = isLast ? netPrice - allocated : ideal;
      if (isLast) result.roundingAdjustment = amount - ideal;
      allocated += amount;
      push({ kind: "custom", label: row.label.trim() || `Payment ${i + 1}`, dueMonth: row.month, amount });
    });
  } else {
    const downAmount = Math.round((netPrice * plan.downPct) / 100);
    const secondAmount = Math.round((netPrice * plan.secondPct) / 100);
    const remaining = netPrice - downAmount - secondAmount;
    result.downAmount = downAmount;
    result.secondAmount = secondAmount;
    if (downAmount > 0) push({ kind: "down", label: "Down payment", dueMonth: 0, amount: downAmount });
    if (secondAmount > 0)
      push({ kind: "second", label: "Second payment", dueMonth: plan.secondMonths, amount: secondAmount });
    if (remaining > 0) {
      const step = plan.frequency === "monthly" ? 1 : 3;
      const count = plan.years * (12 / step);
      const first = plan.firstInstallmentMonths ?? step;
      const each = Math.floor(remaining / count);
      const last = remaining - each * (count - 1);
      result.installmentCount = count;
      result.installmentAmount = each;
      result.lastInstallmentAmount = last;
      result.roundingAdjustment = last - each;
      for (let i = 0; i < count; i++) {
        push({
          kind: "installment",
          label: `Installment ${i + 1}`,
          dueMonth: first + i * step,
          amount: i === count - 1 ? last : each,
        });
      }
      if (last !== each)
        warnings.push(
          `Installments are rounded down to whole pounds; the final installment is ${last - each} higher so the plan totals the net price exactly.`,
        );
    }
    rows.sort((a, b) => a.dueMonth - b.dueMonth || a.n - b.n);
    rows.forEach((r, i) => (r.n = i + 1));
  }

  result.rows = rows;
  result.totalScheduled = rows.reduce((s, r) => s + r.amount, 0);
  if (result.totalScheduled !== netPrice)
    errors.push("Schedule total does not match the net price. Please review the plan.");
  return result;
}