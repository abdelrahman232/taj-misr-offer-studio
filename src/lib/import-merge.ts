// Pure import logic: column mapping, row normalisation, duplicate detection and the
// conflict policy that protects local edits. No database access here so it can be tested.
import { parseNumber } from "./format";

export const UNIT_FIELDS = [
  { key: "project", label: "Project name", kind: "text" },
  { key: "building", label: "Building", kind: "text" },
  { key: "floor", label: "Floor", kind: "text" },
  { key: "unit_code", label: "Unit number / code", kind: "text" },
  { key: "unit_type", label: "Unit type", kind: "text" },
  { key: "view", label: "View", kind: "text" },
  { key: "bedrooms", label: "Bedrooms", kind: "text" },
  { key: "finishing", label: "Finishing", kind: "text" },
  { key: "area", label: "Area (m²)", kind: "number" },
  { key: "garden_area", label: "Garden / roof area (m²)", kind: "number" },
  { key: "price", label: "Price", kind: "number" },
  { key: "price_per_sqm", label: "Price per m²", kind: "number" },
  { key: "status", label: "Status", kind: "text" },
  { key: "delivery", label: "Delivery", kind: "text" },
  { key: "notes", label: "Notes", kind: "text" },
] as const;

export type UnitFieldKey = (typeof UNIT_FIELDS)[number]["key"];
export type DataFieldKey = Exclude<UnitFieldKey, "project">;
export type ColumnMapping = Partial<Record<UnitFieldKey, number>>;

const SYNONYMS: Record<UnitFieldKey, string[]> = {
  project: ["project", "project name", "compound", "المشروع"],
  building: ["building", "bldg", "building no", "building number", "block no", "tower", "العمارة", "المبنى"],
  floor: ["floor", "level", "floor no", "الدور", "الطابق"],
  unit_code: ["unit", "unit no", "unit number", "unit code", "unit id", "code", "apartment", "رقم الوحدة", "الوحدة"],
  unit_type: ["type", "unit type", "model", "النوع", "نوع الوحدة"],
  view: ["view", "الفيو", "الاطلالة", "الإطلالة"],
  bedrooms: ["bedrooms", "beds", "rooms", "br", "غرف", "عدد الغرف"],
  finishing: ["finishing", "finish", "التشطيب"],
  area: ["area", "bua", "built up area", "unit area", "gross area", "sqm", "المساحة"],
  garden_area: ["garden", "garden area", "roof", "roof area", "terrace", "الحديقة"],
  price: ["price", "total price", "unit price", "total", "cash price", "السعر", "الاجمالي", "الإجمالي"],
  price_per_sqm: ["price per sqm", "price/sqm", "sqm price", "price per meter", "meter price", "سعر المتر"],
  status: ["status", "availability", "state", "الحالة"],
  delivery: ["delivery", "delivery date", "handover", "الاستلام", "التسليم"],
  notes: ["notes", "remarks", "comment", "comments", "ملاحظات"],
};

const normHeader = (s: unknown) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/[._\-/#:()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Suggests which sheet column feeds each field. The user always reviews the result. */
export function guessMapping(headers: unknown[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  const used = new Set<number>();
  const normalised = headers.map(normHeader);
  const tryMatch = (exact: boolean) => {
    for (const field of UNIT_FIELDS) {
      if (mapping[field.key] !== undefined) continue;
      const names = SYNONYMS[field.key];
      const idx = normalised.findIndex(
        (h, i) =>
          !used.has(i) &&
          h !== "" &&
          names.some((n) => (exact ? h === n : h.startsWith(`${n} `) || h.endsWith(` ${n}`))),
      );
      if (idx >= 0) {
        mapping[field.key] = idx;
        used.add(idx);
      }
    }
  };
  tryMatch(true);
  tryMatch(false);
  return mapping;
}

export interface IncomingUnit {
  rowNumber: number;
  project: string;
  values: Partial<Record<DataFieldKey, string | number>>;
  sourceRow: Record<string, string>;
}

export interface NormalisedRows {
  units: IncomingUnit[];
  skipped: { rowNumber: number; reason: string }[];
  duplicates: { rowNumber: number; key: string }[];
}

export const unitKey = (building: unknown, unitCode: unknown) =>
  `${String(building ?? "").trim().toLowerCase()}|${String(unitCode ?? "").trim().toLowerCase()}`;

/**
 * Turns raw sheet rows into unit records. Status and other text values are kept exactly as
 * written (only surrounding whitespace is trimmed). Blank cells are left out so they never
 * erase an existing value.
 */
export function normaliseRows(
  headers: unknown[],
  rows: unknown[][],
  mapping: ColumnMapping,
  firstRowNumber: number,
): NormalisedRows {
  const out: NormalisedRows = { units: [], skipped: [], duplicates: [] };
  const seen = new Set<string>();
  rows.forEach((row, i) => {
    const rowNumber = firstRowNumber + i;
    if (!row || row.every((c) => String(c ?? "").trim() === "")) return;
    const cell = (key: UnitFieldKey) => {
      const idx = mapping[key];
      return idx === undefined ? "" : String(row[idx] ?? "").trim();
    };
    const sourceRow: Record<string, string> = {};
    headers.forEach((h, idx) => {
      const name = String(h ?? "").trim() || `Column ${idx + 1}`;
      const v = String(row[idx] ?? "").trim();
      if (v !== "") sourceRow[name] = v;
    });
    const unitCode = cell("unit_code");
    if (unitCode === "") {
      out.skipped.push({ rowNumber, reason: "No unit number in this row" });
      return;
    }
    const values: IncomingUnit["values"] = {};
    for (const field of UNIT_FIELDS) {
      if (field.key === "project" || mapping[field.key] === undefined) continue;
      const raw = cell(field.key);
      if (raw === "") continue;
      if (field.kind === "number") {
        const n = parseNumber(raw);
        if (n === null || n < 0) {
          out.skipped.push({ rowNumber, reason: `"${raw}" is not a valid ${field.label.toLowerCase()}` });
          return;
        }
        values[field.key] = n;
      } else {
        values[field.key] = raw;
      }
    }
    const project = cell("project");
    const key = `${project.toLowerCase()}|${unitKey(values.building, unitCode)}`;
    if (seen.has(key)) {
      out.duplicates.push({ rowNumber, key: `${values.building ?? ""} ${unitCode}`.trim() });
      return;
    }
    seen.add(key);
    out.units.push({ rowNumber, project, values, sourceRow });
  });
  return out;
}

export type ConflictPolicy = "keep_local" | "source_wins";

export interface ExistingUnit {
  id: string;
  building: string;
  unit_code: string;
  locally_edited_fields: string[];
  [field: string]: unknown;
}

export interface MergePlan {
  inserts: IncomingUnit[];
  updates: {
    id: string;
    patch: Partial<Record<DataFieldKey, string | number>>;
    sourceRow: Record<string, string>;
    locallyEditedFields: string[];
  }[];
  /** Existing units whose data matches; only their source record and sync time are refreshed. */
  unchanged: { id: string; sourceRow: Record<string, string> }[];
  conflicts: { id: string; unit: string; fields: string[] }[];
}

const sameValue = (a: unknown, b: unknown) => {
  if (typeof b === "number") return Number(a) === b;
  return String(a ?? "") === String(b ?? "");
};

/**
 * Decides what an import does to units already in the app.
 * keep_local: a field the owner edited by hand is never overwritten; the difference is reported.
 * source_wins: the source value replaces the local edit and the field is no longer marked edited.
 * Units missing from the source are never deleted or changed.
 */
export function planMerge(
  existing: ExistingUnit[],
  incoming: IncomingUnit[],
  policy: ConflictPolicy,
): MergePlan {
  const plan: MergePlan = { inserts: [], updates: [], unchanged: [], conflicts: [] };
  const byKey = new Map(existing.map((u) => [unitKey(u.building, u.unit_code), u]));
  for (const inc of incoming) {
    const current = byKey.get(unitKey(inc.values.building, inc.values.unit_code));
    if (!current) {
      plan.inserts.push(inc);
      continue;
    }
    const patch: Partial<Record<DataFieldKey, string | number>> = {};
    const conflictFields: string[] = [];
    let edited = [...current.locally_edited_fields];
    for (const [field, value] of Object.entries(inc.values) as [DataFieldKey, string | number][]) {
      if (sameValue(current[field], value)) continue;
      if (edited.includes(field)) {
        if (policy === "keep_local") {
          conflictFields.push(field);
          continue;
        }
        edited = edited.filter((f) => f !== field);
      }
      patch[field] = value;
    }
    if (conflictFields.length > 0)
      plan.conflicts.push({
        id: current.id,
        unit: `${current.building} ${current.unit_code}`.trim(),
        fields: conflictFields,
      });
    if (Object.keys(patch).length > 0)
      plan.updates.push({ id: current.id, patch, sourceRow: inc.sourceRow, locallyEditedFields: edited });
    else plan.unchanged.push({ id: current.id, sourceRow: inc.sourceRow });
  }
  return plan;
}

/** Finds the first row that looks like a header row (at least two non-empty text cells). */
export function guessHeaderRow(rows: unknown[][]): number {
  const idx = rows.findIndex(
    (r) => r.filter((c) => typeof c === "string" && c.trim() !== "" && parseNumber(c) === null).length >= 2,
  );
  return idx < 0 ? 0 : idx;
}

export function parseSheetUrl(url: string): { spreadsheetId: string; gid: string | null } | null {
  const m = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/);
  if (!m || !m[1]) return null;
  const g = url.match(/[#?&]gid=(\d+)/);
  return { spreadsheetId: m[1], gid: g?.[1] ?? null };
}