/**
 * Company details: the real lists of one MSME (scope, organisation chart, machines, instruments, products,
 * process flow and more). The consultant enters them once on the Company tab; every document, the
 * M1 portal text and the per-machine / per-process / per-area documents are then written from them.
 *
 * Shared by the browser (forms) and the server (AI context), so no server-only imports here.
 */

export type DetailIcon =
  | "target" | "sitemap" | "users" | "cog" | "gauge" | "box" | "flow" | "map"
  | "truck" | "building" | "zap" | "leaf" | "flame" | "award";

export interface DetailColumn {
  key: string;
  label: string;
  hint?: string;
  /** Wider box on computers, a text area on phones */
  wide?: boolean;
  /** Suggested values (shown as a drop-down list, typing anything else is still allowed) */
  options?: string[];
}

export interface DetailSection {
  key: string;
  title: string;
  /** Tile label */
  short: string;
  /** One line: what it is and which documents use it */
  why: string;
  icon: DetailIcon;
  kind: "fields" | "list" | "employees";
  columns: DetailColumn[];
  /** Rows have a meaningful order (process flow) */
  ordered?: boolean;
  /** Word for one row, e.g. "machine" */
  noun: string;
  /** One of the seven details Sagar listed; the rest are extra and optional */
  core?: boolean;
}

const YN = ["Yes", "No"];

export const DETAIL_SECTIONS: DetailSection[] = [
  {
    key: "scope", short: "Scope", title: "Organisation scope", noun: "scope", icon: "target", kind: "fields", core: true,
    why: "Opens the quality, safety and environment policies, the manual-style documents and the M1 text.",
    columns: [
      { key: "statement", label: "Scope of the organisation", wide: true, hint: "e.g. Manufacture and supply of machined components and fabricated assemblies for sugar and automotive industries" },
      { key: "sites", label: "Location(s) covered", hint: "e.g. Plot B-12, MIDC Shiroli, Kolhapur" },
      { key: "outsourced", label: "Outsourced processes", hint: "e.g. Heat treatment, zinc plating" },
      { key: "hours", label: "Working days, shifts and timings", hint: "e.g. 6 days, 2 shifts (8 am–4 pm, 4 pm–12 am), Sunday off" },
      { key: "area", label: "Plant area", hint: "e.g. 12,000 sq ft shed on 1 acre plot" },
      { key: "established", label: "Year established", hint: "e.g. 2009" },
    ],
  },
  {
    key: "org", short: "Org chart", title: "Organisation chart", noun: "position", icon: "sitemap", kind: "list", core: true,
    why: "Draws the organisation chart and fills roles, responsibilities and sign-offs.",
    columns: [
      { key: "position", label: "Position", hint: "e.g. Production Manager" },
      { key: "name", label: "Name", hint: "e.g. Suresh Patil" },
      { key: "reportsTo", label: "Reports to (position)", hint: "e.g. Managing Director" },
      { key: "department", label: "Department", hint: "e.g. Production" },
    ],
  },
  {
    key: "employees", short: "Employees", title: "Employees", noun: "person", icon: "users", kind: "employees", core: true,
    why: "Real names in the ZED team, training records, skill matrix and responsibilities.",
    columns: [],
  },
  {
    key: "machines", short: "Machines", title: "Machine list", noun: "machine", icon: "cog", kind: "list", core: true,
    why: "Machine list, preventive maintenance plan, one checksheet and history card per machine.",
    columns: [
      { key: "name", label: "Machine", hint: "e.g. CNC lathe" },
      { key: "code", label: "ID / code", hint: "e.g. M-01" },
      { key: "make", label: "Make & model", hint: "e.g. Ace LT-20" },
      { key: "capacity", label: "Capacity / size", hint: "e.g. 250 mm swing" },
      { key: "location", label: "Location / area", hint: "e.g. Machine shop" },
      { key: "year", label: "Year installed", hint: "e.g. 2018" },
      { key: "critical", label: "Critical?", options: YN },
    ],
  },
  {
    key: "instruments", short: "Instruments", title: "Measuring instruments", noun: "instrument", icon: "gauge", kind: "list", core: true,
    why: "Instrument list and calibration plan, inspection records and the quality documents.",
    columns: [
      { key: "name", label: "Instrument", hint: "e.g. Vernier caliper" },
      { key: "code", label: "ID no.", hint: "e.g. VC-01" },
      { key: "range", label: "Range", hint: "e.g. 0–150 mm" },
      { key: "lc", label: "Least count", hint: "e.g. 0.02 mm" },
      { key: "freq", label: "Calibration frequency", options: ["Yearly", "Half-yearly", "Quarterly", "Monthly"] },
      { key: "last", label: "Last calibrated", hint: "e.g. 10/04/2026" },
      { key: "due", label: "Next due", hint: "e.g. 09/04/2027" },
      { key: "agency", label: "Calibrated by", hint: "e.g. NABL lab name" },
    ],
  },
  {
    key: "products", short: "Products", title: "Products", noun: "product", icon: "box", kind: "list", core: true,
    why: "Product specifications, test requirements, control plan, inspection and dispatch records.",
    columns: [
      { key: "name", label: "Product", hint: "e.g. Pinion shaft" },
      { key: "code", label: "Code / drawing no.", hint: "e.g. PS-104" },
      { key: "material", label: "Material / grade", hint: "e.g. EN8" },
      { key: "specs", label: "Key quality characteristics", wide: true, hint: "e.g. OD 45 ±0.02, hardness 45–50 HRC" },
      { key: "customers", label: "Main customers", hint: "e.g. ABC Sugars" },
      { key: "volume", label: "Monthly quantity", hint: "e.g. 2,000 nos" },
    ],
  },
  {
    key: "process", short: "Process flow", title: "Process flow", noun: "step", icon: "flow", kind: "list", core: true, ordered: true,
    why: "Draws the process flow chart and writes one SOP per process, the control plan and critical-process logs.",
    columns: [
      { key: "step", label: "Process step", hint: "e.g. CNC turning" },
      { key: "detail", label: "What is done", wide: true, hint: "e.g. Rough and finish turning as per drawing" },
      { key: "machine", label: "Machine / equipment", hint: "e.g. CNC lathe M-01" },
      { key: "check", label: "Quality check", hint: "e.g. First piece, OD every 10 pcs" },
      { key: "record", label: "Record kept", hint: "e.g. In-process inspection report" },
    ],
  },
  {
    key: "areas", short: "Plant areas", title: "Plant areas and zones", noun: "area", icon: "map", kind: "list",
    why: "One cleaning and 5S checksheet per zone, housekeeping, safety and audit plans.",
    columns: [
      { key: "name", label: "Area / zone", hint: "e.g. Machine shop" },
      { key: "activities", label: "Activities", hint: "e.g. Turning, milling" },
      { key: "machines", label: "Machines in it", hint: "e.g. M-01 to M-06" },
      { key: "incharge", label: "In-charge", hint: "e.g. Shop supervisor" },
    ],
  },
  {
    key: "materials", short: "Materials", title: "Raw materials and suppliers", noun: "material", icon: "truck", kind: "list",
    why: "Approved vendor list, supplier rating, incoming inspection and stock levels.",
    columns: [
      { key: "name", label: "Material / bought-out item", hint: "e.g. EN8 round bar" },
      { key: "spec", label: "Grade / specification", hint: "e.g. IS 1570, Ø50" },
      { key: "suppliers", label: "Supplier(s)", hint: "e.g. XYZ Steels, Pune" },
      { key: "critical", label: "Critical?", options: YN },
    ],
  },
  {
    key: "customers", short: "Customers", title: "Customers", noun: "customer", icon: "building", kind: "list",
    why: "Delivery (OTIF), complaints, customer satisfaction and product requirements.",
    columns: [
      { key: "name", label: "Customer", hint: "e.g. ABC Sugars Ltd" },
      { key: "location", label: "Location", hint: "e.g. Sangli" },
      { key: "products", label: "Products supplied", hint: "e.g. Pinion shafts" },
      { key: "requirements", label: "Special requirements", wide: true, hint: "e.g. Test certificate with every lot" },
    ],
  },
  {
    key: "utilities", short: "Energy", title: "Energy and utilities", noun: "source", icon: "zap", kind: "list",
    why: "Energy scorecard, energy targets and energy-saving actions.",
    columns: [
      { key: "name", label: "Source", hint: "e.g. MSEDCL electricity, DG set, Solar PV, LPG" },
      { key: "capacity", label: "Load / capacity", hint: "e.g. 75 HP connected load" },
      { key: "use", label: "Monthly use", hint: "e.g. 9,500 kWh" },
      { key: "meter", label: "Meter / record", hint: "e.g. Monthly electricity bill" },
    ],
  },
  {
    key: "waste", short: "Waste", title: "Waste and emissions", noun: "item", icon: "leaf", kind: "list",
    why: "Environment aspect register, waste and emission records and the environment plan.",
    columns: [
      { key: "name", label: "Waste / emission", hint: "e.g. Used coolant, MS scrap, welding fumes" },
      { key: "source", label: "Source", hint: "e.g. CNC machines" },
      { key: "qty", label: "Quantity per month", hint: "e.g. 40 litres" },
      { key: "disposal", label: "Disposal / control", hint: "e.g. Authorised recycler" },
    ],
  },
  {
    key: "safety", short: "Safety items", title: "Safety equipment", noun: "item", icon: "flame", kind: "list",
    why: "Fire extinguisher and first-aid checklists, PPE matrix, mock drills and safety audits.",
    columns: [
      { key: "name", label: "Item", hint: "e.g. Fire extinguisher, First-aid box" },
      { key: "type", label: "Type / size", hint: "e.g. ABC 6 kg" },
      { key: "location", label: "Location", hint: "e.g. Near main panel" },
      { key: "code", label: "ID no.", hint: "e.g. FE-03" },
      { key: "due", label: "Refill / expiry due", hint: "e.g. 03/2027" },
    ],
  },
  {
    key: "licences", short: "Licences", title: "Licences and certificates", noun: "licence", icon: "award", kind: "list",
    why: "Legal compliance register, renewals and the certifications held.",
    columns: [
      { key: "name", label: "Licence / certificate", hint: "e.g. Factory licence, Udyam, ISO 9001, MPCB consent" },
      { key: "number", label: "Number", hint: "e.g. UDYAM-MH-…" },
      { key: "issuedBy", label: "Issued by", hint: "e.g. DISH Maharashtra" },
      { key: "validUntil", label: "Valid until", hint: "e.g. 31/12/2027" },
    ],
  },
];

export type DetailRow = Record<string, string> & { id: string };
export type DetailFields = Record<string, string>;
/** What is stored: section key -> rows (lists) or fields (scope) */
export type CompanyDetails = Record<string, DetailRow[] | DetailFields>;

export const sectionByKey = (key: string) => DETAIL_SECTIONS.find((s) => s.key === key);

export function rowsOf(details: CompanyDetails | undefined, key: string): DetailRow[] {
  const v = details?.[key];
  return Array.isArray(v) ? v.filter((r) => r && typeof r === "object") : [];
}
export function fieldsOf(details: CompanyDetails | undefined, key: string): DetailFields {
  const v = details?.[key];
  return v && !Array.isArray(v) && typeof v === "object" ? v : {};
}
const firstKey = (s: DetailSection) => s.columns[0]?.key ?? "name";

/** Rows that have their main value filled in */
export function filledRows(details: CompanyDetails | undefined, key: string): DetailRow[] {
  const s = sectionByKey(key);
  if (!s) return [];
  return rowsOf(details, key).filter((r) => String(r[firstKey(s)] ?? "").trim());
}

/** How many entries a section has (fields count as one when any is filled) */
export function sectionCount(details: CompanyDetails | undefined, s: DetailSection): number {
  if (s.kind === "fields") return Object.values(fieldsOf(details, s.key)).some((v) => String(v ?? "").trim()) ? 1 : 0;
  return filledRows(details, s.key).length;
}

/**
 * Names used for the per-item documents (one checksheet per machine, one SOP per process, one
 * cleaning sheet per area). The ID is added so two "CNC lathe" rows become two documents.
 */
export function subjectsFor(details: CompanyDetails | undefined, kind: "machine" | "process" | "area"): string[] {
  const key = kind === "machine" ? "machines" : kind === "process" ? "process" : "areas";
  const rows = filledRows(details, key);
  const names = rows.map((r) => {
    const main = String(kind === "process" ? r.step : r.name).trim();
    const code = kind === "machine" ? String(r.code ?? "").trim() : "";
    return code ? `${main} (${code})` : main;
  });
  return [...new Set(names.filter(Boolean))];
}

const cell = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").replace(/\|/g, "/").trim().slice(0, 200);

/**
 * Compact text for the AI: every filled section, rows as pipe-separated lines.
 * Placed in the cached company block, so it costs little after the first document.
 */
export function detailsText(details: CompanyDetails | undefined, employeesCount = 0): string {
  if (!details) return "";
  const parts: string[] = [];
  for (const s of DETAIL_SECTIONS) {
    if (s.kind === "employees") continue;
    if (s.kind === "fields") {
      const f = fieldsOf(details, s.key);
      const lines = s.columns.filter((c) => cell(f[c.key])).map((c) => `${c.label}: ${cell(f[c.key])}`);
      if (lines.length) parts.push(`## ${s.title}\n${lines.join("\n")}`);
      continue;
    }
    const rows = filledRows(details, s.key).slice(0, 150);
    if (!rows.length) continue;
    const cols = s.columns.filter((c) => rows.some((r) => cell(r[c.key])));
    const head = (s.ordered ? ["No."] : []).concat(cols.map((c) => c.label)).join(" | ");
    const body = rows.map((r, i) => (s.ordered ? [String(i + 1)] : []).concat(cols.map((c) => cell(r[c.key]) || "-")).join(" | "));
    parts.push(`## ${s.title} (${rows.length})\n${head}\n${body.join("\n")}`);
  }
  if (!parts.length) return "";
  return [
    "# Company details entered by the consultant (real data)",
    "Use these exactly wherever a document needs them: list every relevant row (every machine in a machine-wise plan, every instrument in the calibration plan, every step in the process flow), keep their names, ID numbers and values, and never invent other machines, instruments, products, steps or people. Leave a blank to fill by hand where a value is unknown.",
    employeesCount ? `(${employeesCount} employees are listed separately under People.)` : "",
    ...parts,
  ].filter(Boolean).join("\n");
}

/**
 * Which section a document type depends on. When it is filled, an approved blank form is not copied
 * as it is: the document is written so these real rows go into it.
 */
export const DOC_USES: Record<string, string> = {
  "organogram": "org",
  "roles-responsibilities": "org",
  "machine-list": "machines",
  "pm-schedule": "machines",
  "calibration-plan": "instruments",
  "product-spec": "products",
  "product-test-requirements": "products",
  "control-plan": "process",
  "process-flow": "process",
  "critical-processes": "process",
  "approved-vendors": "materials",
  "supplier-rating": "materials",
  "stock-levels": "materials",
  "legal-register": "licences",
  "energy-scorecard": "utilities",
  "waste-register": "waste",
  "aspect-register": "waste",
};

/** Simple CSV/TSV split: tabs (from Excel) or commas outside quotes */
export function splitPasted(text: string): string[][] {
  return text.split(/\r?\n/)
    .map((l) => (l.includes("\t") ? l.split("\t") : l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)).map((c) => c.replace(/^"|"$/g, "").trim()))
    .filter((c) => c.some(Boolean));
}

/** Turns profile strings captured by "Understand this company" into starter rows */
export function rowsFromProfile(profile: Record<string, unknown> | null | undefined, key: string): Omit<DetailRow, "id">[] {
  const p = profile ?? {};
  const list = (k: string) => (Array.isArray(p[k]) ? (p[k] as unknown[]) : []).map((x) => (typeof x === "string" ? x : "")).map((x) => x.trim()).filter(Boolean);
  switch (key) {
    case "machines": return list("machines").map((name) => ({ name }));
    case "instruments": return list("instruments").map((name) => ({ name }));
    case "products": return list("products").map((name) => ({ name }));
    case "process": return list("processes").map((step) => ({ step }));
    case "areas": return list("areas").map((name) => ({ name }));
    case "materials": return list("rawMaterials").map((name) => ({ name }));
    case "customers": return list("customers").map((name) => ({ name }));
    case "utilities": return list("energySources").map((name) => ({ name }));
    case "waste": return list("wasteStreams").map((name) => ({ name }));
    case "licences": return list("certifications").map((name) => ({ name }));
    case "org": {
      const kp = Array.isArray(p.keyPeople) ? (p.keyPeople as { name?: string; role?: string }[]) : [];
      return kp.filter((x) => x && (x.role || x.name)).map((x) => ({ position: String(x.role ?? "").trim(), name: String(x.name ?? "").trim() }));
    }
    default: return [];
  }
}

export function fieldsFromProfile(profile: Record<string, unknown> | null | undefined): DetailFields {
  const p = profile ?? {};
  const s = (k: string) => (typeof p[k] === "string" ? (p[k] as string).trim() : "");
  return Object.fromEntries(Object.entries({ statement: s("scope"), hours: s("shifts") }).filter(([, v]) => v));
}
