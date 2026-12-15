/**
 * Optional questionnaire per ZED parameter. Every answer is a real fact about the MSME that the
 * documents and portal text use instead of assumptions. Nothing here is compulsory.
 */
export type QType = "text" | "long" | "number" | "yesno" | "date";
export interface Question { id: string; q: string; type: QType; hint?: string }

const t = (id: string, q: string, hint?: string): Question => ({ id, q, type: "text", hint });
const l = (id: string, q: string, hint?: string): Question => ({ id, q, type: "long", hint });
const n = (id: string, q: string, hint?: string): Question => ({ id, q, type: "number", hint });
const y = (id: string, q: string, hint?: string): Question => ({ id, q, type: "yesno", hint });
const d = (id: string, q: string, hint?: string): Question => ({ id, q, type: "date", hint });

export const QUESTIONS: Record<number, Question[]> = {
  1: [
    t("vision", "Vision or mission of the company, if any", "Even one line the owner says"),
    t("zedCoordinator", "Who is the ZED coordinator / management representative?", "Name and designation"),
    t("reviewFreq", "How often does the owner review the business with the team?", "e.g. monthly meeting on first Monday"),
    y("auditPlan", "Is there an internal audit plan today?"),
    l("goals", "Top business goals for this year", "e.g. turnover ₹5 cr, zero customer complaints, new CNC"),
  ],
  2: [
    y("fiveS", "Is 5S or Swachhata practised today?"),
    t("cleaningFreq", "Cleaning frequency of shop floor and toilets", "e.g. shop floor daily, toilets twice a day"),
    n("toilets", "Number of toilets (gents / ladies)"),
    t("drinkingWater", "Drinking water arrangement", "e.g. RO cooler near store"),
    t("cleaningStaff", "Who does housekeeping?", "Name or contractor"),
    l("problemAreas", "Areas that are untidy today", "e.g. scrap corner, paint shop"),
  ],
  3: [
    n("accidents", "Accidents in the last 12 months"),
    n("nearMiss", "Near misses recorded in the last 12 months"),
    t("ppe", "PPE given to workers", "e.g. safety shoes, gloves, goggles, ear plugs"),
    n("extinguishers", "Number of fire extinguishers and their types", "e.g. 6 (4 ABC, 2 CO2)"),
    d("lastMockDrill", "Date of the last fire mock drill"),
    t("firstAid", "First aid box and trained first-aider", "Name of first-aider"),
    t("safetyOfficer", "Who looks after safety?"),
    l("hazards", "Main hazards at this unit", "e.g. grinding sparks, EOT crane, welding fumes"),
  ],
  4: [
    n("ordersPerMonth", "Customer orders / dispatches per month"),
    n("otifPercent", "On-time in-full delivery % (if known)"),
    t("trackingMethod", "How are delivery dates tracked today?", "e.g. register, Excel, Tally, ERP"),
    l("delayReasons", "Common reasons for late delivery"),
  ],
  5: [
    t("qualityCerts", "Certifications held", "e.g. ISO 9001:2015, BIS, CE"),
    t("inspectionStages", "Inspection stages", "e.g. incoming, in-process, final"),
    t("instruments", "Main measuring instruments", "e.g. vernier, micrometer, height gauge"),
    n("complaints", "Customer complaints in the last 12 months"),
    n("rejectionPercent", "Rejection % (in-house)"),
    t("qualityIncharge", "Who is in charge of quality?"),
  ],
  6: [
    n("employees", "Total employees (permanent + contract)"),
    t("shifts", "Shifts and timings", "e.g. 2 shifts, 8 am–4 pm and 4 pm–12 am"),
    y("appointmentLetters", "Are appointment letters given?"),
    t("trainingDone", "Trainings given in the last year"),
    t("welfare", "Welfare given", "e.g. PF, ESIC, canteen, uniform, bonus"),
    t("hrIncharge", "Who handles HR?"),
  ],
  7: [
    t("dailyMeeting", "Is there a daily production meeting? When?"),
    t("productionRecord", "How is daily production recorded?"),
    t("targets", "Daily targets given to operators?", "e.g. pieces per shift per machine"),
    l("bottlenecks", "Bottleneck machines or processes"),
  ],
  8: [
    n("machines", "Number of production machines"),
    t("pmToday", "How is maintenance done today?", "e.g. only breakdown, weekly oiling"),
    t("calibration", "Calibration of instruments: agency and last date"),
    n("breakdownHours", "Breakdown hours per month (approx.)"),
    t("maintenanceIncharge", "Who does maintenance?"),
  ],
  9: [
    l("processFlow", "Process flow in short", "e.g. raw material → cutting → CNC turning → deburring → inspection → packing"),
    l("criticalProcesses", "Critical processes and their key settings", "e.g. heat treatment 860 °C, 2 hours"),
    y("workInstructions", "Are work instructions displayed at machines?"),
  ],
  10: [
    l("productSpecs", "Main products and their key specifications"),
    t("testing", "Product tests done (in-house / outside lab)"),
    t("packing", "Packing and labelling method"),
    y("traceability", "Can a product be traced to its batch / raw material?"),
  ],
  11: [
    l("rawMaterials", "Main raw materials and suppliers"),
    t("storage", "How is the store organised?", "e.g. racks with tags, FIFO"),
    t("inventoryMethod", "Stock recording method", "e.g. bin cards, Tally, Excel"),
    n("inventoryDays", "Raw material stock usually held (days)"),
    l("materialIssues", "Problems with material", "e.g. shortages, rust, mix-ups"),
  ],
  12: [
    n("monthlyUnits", "Electricity units per month (kWh)"),
    n("monthlyBill", "Electricity bill per month (₹)"),
    n("sanctionedLoad", "Sanctioned load (kW / kVA)"),
    t("otherFuels", "Other energy used", "e.g. diesel DG, LPG, solar kW"),
    t("energySaving", "Energy saving done already", "e.g. LED lights, VFD on compressor"),
  ],
  13: [
    t("consents", "Pollution board consent (CTE/CTO) status and validity"),
    l("wastes", "Wastes generated and how they are disposed", "e.g. MS scrap sold, used oil to authorised recycler"),
    t("emissions", "Air emissions or noise sources", "e.g. DG set, paint booth, compressor"),
    t("waterUse", "Water use per day and source", "e.g. 2 KL/day, borewell"),
  ],
  14: [
    t("dataKept", "Which data is recorded today?", "e.g. production, rejection, attendance"),
    t("analysisTools", "Tools used to analyse data", "e.g. Excel charts, Pareto"),
    t("reviewMeeting", "Who reviews the numbers and how often?"),
  ],
  15: [
    n("suppliers", "Number of regular suppliers"),
    t("supplierSelection", "How are suppliers selected and rated?"),
    t("outsourcing", "Processes given outside (job work)"),
  ],
  16: [
    l("risks", "Main business risks", "e.g. one customer gives 70% of orders, power cuts"),
    t("insurance", "Insurance taken", "e.g. fire, machinery, employees"),
    t("backups", "Backup arrangements", "e.g. DG set, second supplier"),
  ],
  17: [
    l("wasteTypes", "Visible wastes today", "e.g. waiting, rework, extra movement, overproduction"),
    y("kaizen", "Are improvement ideas (kaizen) collected?"),
    n("kaizens", "Improvements done in the last 12 months"),
  ],
  18: [
    l("technologyNow", "Key technology / software in use", "e.g. CNC, CAD, Tally, ERP"),
    l("upgradePlan", "Planned technology upgrades"),
  ],
  19: [
    t("rainwater", "Rainwater harvesting?"),
    t("recycling", "Water or material recycling done"),
    n("trees", "Trees planted on premises"),
  ],
  20: [
    l("csrActivities", "Social activities done", "e.g. blood donation camp, school support"),
    t("csrBudget", "Budget or time spent on CSR"),
  ],
};

export const questionsFor = (parameterNo: number) => QUESTIONS[parameterNo] ?? [];

/** Compact text for the AI: only answered questions. */
export function answersText(parameterNo: number, answers: Record<string, string> | null | undefined): string {
  if (!answers) return "";
  return questionsFor(parameterNo)
    .filter((q) => (answers[q.id] ?? "").toString().trim())
    .map((q) => `${q.q}: ${String(answers[q.id]).trim()}`)
    .join("\n");
}

export const answeredCount = (parameterNo: number, answers: Record<string, string> | null | undefined) =>
  questionsFor(parameterNo).filter((q) => (answers?.[q.id] ?? "").toString().trim()).length;
