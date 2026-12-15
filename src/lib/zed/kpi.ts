/**
 * Numbers the ZED portal asks under "Basic Information" at every milestone.
 * Kept per milestone so M2/M3 can be compared with the M1 baseline.
 */
export interface KpiField { key: string; label: string; unit?: string; computed?: (v: Record<string, number>) => number | null }
export interface KpiGroup { title: string; fields: KpiField[] }

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 10000) / 100 : null);

export const KPI_GROUPS: KpiGroup[] = [
  {
    title: "Safety",
    fields: [
      { key: "accidents", label: "Number of accidents", unit: "per month" },
      { key: "nearMisses", label: "Number of near misses", unit: "per month" },
      { key: "manHoursLost", label: "Man-hours lost due to accidents", unit: "hours" },
      { key: "manHoursWorked", label: "Total man-hours worked", unit: "hours / month" },
      {
        key: "ltifr", label: "LTIFR (lost time injury frequency rate)", unit: "per million man-hours",
        computed: (v) => (v.manHoursWorked ? Math.round(((v.accidents || 0) * 1_000_000 / v.manHoursWorked) * 100) / 100 : null),
      },
    ],
  },
  {
    title: "Delivery",
    fields: [
      { key: "ordersTotal", label: "Total orders / deliveries", unit: "per month" },
      { key: "ordersOtif", label: "Deliveries on time in full", unit: "per month" },
      { key: "otifPct", label: "OTIF", unit: "%", computed: (v) => pct(v.ordersOtif || 0, v.ordersTotal || 0) },
    ],
  },
  {
    title: "Maintenance",
    fields: [
      { key: "mttr", label: "MTTR (mean time to repair)", unit: "hours" },
      { key: "mtbf", label: "MTBF (mean time between failures)", unit: "hours" },
      { key: "breakdowns", label: "Number of breakdowns", unit: "per month" },
    ],
  },
  {
    title: "Energy",
    fields: [
      { key: "energyGrid", label: "Grid electricity", unit: "kWh / month" },
      { key: "energySolar", label: "Solar / renewable", unit: "kWh / month" },
      { key: "energyDg", label: "DG set", unit: "kWh / month" },
      { key: "energyFuel", label: "Other fuel (LPG, diesel, coal…)", unit: "kWh equiv. / month" },
      {
        key: "renewablePct", label: "Renewable share", unit: "%",
        computed: (v) => pct(v.energySolar || 0, (v.energyGrid || 0) + (v.energySolar || 0) + (v.energyDg || 0) + (v.energyFuel || 0)),
      },
    ],
  },
  {
    title: "Environment",
    fields: [
      { key: "cox", label: "COx", unit: "mg/Nm³" },
      { key: "nox", label: "NOx", unit: "mg/Nm³" },
      { key: "sox", label: "SOx", unit: "mg/Nm³" },
      { key: "spm", label: "SPM", unit: "mg/Nm³" },
      { key: "tss", label: "TSS", unit: "mg/L" },
      { key: "bod", label: "BOD", unit: "mg/L" },
      { key: "wasteKg", label: "Waste generated", unit: "kg / month" },
      { key: "noiseDb", label: "Noise level", unit: "dB" },
    ],
  },
  {
    title: "Human resources",
    fields: [
      { key: "employees", label: "Total employees", unit: "people" },
      { key: "engagedPct", label: "Employees engaged in improvement activities", unit: "%" },
      { key: "suggestions", label: "Suggestions received", unit: "per month" },
      { key: "suggestionsDone", label: "Suggestions implemented", unit: "per month" },
      { key: "trainingHours", label: "Training hours", unit: "hours / month" },
    ],
  },
  {
    title: "Quality (measurement and analysis)",
    fields: [
      { key: "defectsPct", label: "Defects", unit: "%" },
      { key: "reworkPct", label: "Rework", unit: "%" },
      { key: "rejectionPct", label: "Rejections", unit: "%" },
      { key: "complaints", label: "Customer complaints", unit: "per month" },
      { key: "satisfactionPct", label: "Customer satisfaction", unit: "%" },
      { key: "copq", label: "Cost of poor quality (COPQ)", unit: "₹ / month" },
    ],
  },
  {
    title: "Natural resources",
    fields: [
      { key: "water", label: "Water consumption", unit: "kL / month" },
      { key: "coal", label: "Coal", unit: "kg / month" },
      { key: "wood", label: "Wood", unit: "kg / month" },
      { key: "recycledPct", label: "Material recycled / reused", unit: "%" },
      { key: "rainWater", label: "Rain water harvested", unit: "kL / year" },
      { key: "trees", label: "Trees planted", unit: "number" },
    ],
  },
  {
    title: "Financials",
    fields: [
      { key: "turnover", label: "Annual turnover", unit: "₹ lakh" },
      { key: "grossProfit", label: "Gross profit", unit: "₹ lakh" },
    ],
  },
];

export const KPI_FIELDS = KPI_GROUPS.flatMap((g) => g.fields);

export function kpiValues(raw: Record<string, string | number> | undefined): Record<string, number> {
  const v: Record<string, number> = {};
  for (const f of KPI_FIELDS) {
    const n = Number(raw?.[f.key]);
    if (raw?.[f.key] !== undefined && raw?.[f.key] !== "" && !Number.isNaN(n)) v[f.key] = n;
  }
  for (const f of KPI_FIELDS) if (f.computed) { const c = f.computed(v); if (c !== null) v[f.key] = c; }
  return v;
}
