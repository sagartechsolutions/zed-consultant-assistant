import type { Level, Milestone } from "./types";

/**
 * ZED parameters, their numbered requirements, and the documents the app can
 * generate for each.
 *
 * Requirement wording follows the QCI "QMP Training – Gold – MSME" material
 * (paraphrased where long). The evidence lists are what that material names
 * as "evidence to fulfil the requirement". Document numbering follows the
 * convention consultants use in practice: <requirement>.<serial>, so the
 * cleaning SOP for requirement 2.1 is 2.1.1.
 */

export interface Requirement {
  no: string;
  text: string;
  evidence: string[];
}

export interface Parameter {
  id: string;
  no: number;
  name: string;
  levels: Level[];
  requirements: Requirement[];
}

const r = (no: string, text: string, ...evidence: string[]): Requirement => ({ no, text, evidence });
const CAPA_EV = "RCA and CAPA report (problem, containment, 5-Why, root cause, corrective and preventive actions with target date and responsibility)";
const REVIEW_EV = "Senior Management Review Calendar and review minutes";

export const PARAMETERS: Parameter[] = [
  {
    id: "leadership", no: 1, name: "Leadership", levels: ["bronze", "silver", "gold"],
    requirements: [
      r("1.1", "Roles and responsibilities at all levels are clearly defined and documented", "Roles and responsibilities (R&R) matrix"),
      r("1.2", "An organogram is established", "Organisation chart"),
      r("1.3", "Organisational performance, including regulatory compliance, quality, product and occupational safety and environment, is reviewed by top management", "ZED scorecard reviewed monthly", "Legal and regulatory compliance register", REVIEW_EV),
    ],
  },
  {
    id: "swachh", no: 2, name: "Swachh Workplace", levels: ["bronze", "silver", "gold"],
    requirements: [
      r("2.1", "SOPs for cleaning and hygiene address the nature of products, processes, customer and regulatory needs", "Cleaning and hygiene SOP", "Cleanliness checklists (general housekeeping, restrooms)"),
      r("2.2", "All equipment, tools, workspaces and areas are clean, uncluttered and organised as per the SOP", "Photos of clean, organised areas", "Housekeeping records"),
      r("2.3", "Cleanliness and hygiene are propagated across the supply chain", "Cleanliness posters", "Emails to suppliers on cleanliness"),
      r("2.4", "Periodic audit of cleaning, hygiene and cleaning validation (where applicable) is in place", "Swachh audit plan", "Swachh workplace scorecard / audit checksheet"),
      r("2.5", "Audit results are reviewed periodically", REVIEW_EV),
    ],
  },
  {
    id: "safety", no: 3, name: "Occupational (Workplace) Safety", levels: ["bronze", "silver", "gold"],
    requirements: [
      r("3.1", "A formal safety policy is in place", "Occupational health and safety policy"),
      r("3.2", "Systems identify all safety aspects and communicate them to employees and contract workers, give regular safety training, and ensure relevant PPE is used", "Hazard identification (HIRA)", "Safety training record", "PPE matrix", "Photos of employees using PPE"),
      r("3.3", "Safety is part of employees' KPIs", "Employee safety KPI sheet"),
      r("3.4", "Relevant safety systems are implemented, with investigation of accidents, incidents and near-misses (RCA and CAPA) and periodic mock drills with employees and contract workers", "Photos of safety systems", "Near-miss / incident log", CAPA_EV, "Mock drill report (at least yearly)", "Internal safety audit"),
      r("3.5", "Senior management periodically reviews safety systems and performance", REVIEW_EV),
    ],
  },
  {
    id: "delivery", no: 4, name: "Measurement of Timely Delivery", levels: ["bronze", "silver", "gold"],
    requirements: [
      r("4.1", "Adherence to delivery contracts is measured and monitored", "Delivery contract monitoring sheet (OTIF)"),
      r("4.2", "Senior management periodically reviews delivery performance", REVIEW_EV),
    ],
  },
  {
    id: "quality", no: 5, name: "Quality Management", levels: ["bronze", "silver", "gold"],
    requirements: [
      r("5.1", "A quality policy is in place", "Quality policy"),
      r("5.2", "Quality requirements for products and processes are established and monitored", "Product quality and safety requirement register", "Quality monitoring sheet"),
      r("5.3", "Training is given to all relevant people", "Training agenda and record with effectiveness"),
      r("5.4", "Periodic quality audits are in place", "Quality audit plan", "Quality management audit checklist"),
      r("5.5", "RCA and CAPA processes are in place", CAPA_EV),
      r("5.6", "Senior management reviews the quality management system", REVIEW_EV),
    ],
  },
  {
    id: "hr", no: 6, name: "Human Resource Management", levels: ["silver", "gold"],
    requirements: [
      r("6.1", "HR processes are defined", "HR SOP"),
      r("6.2", "People development plans, including induction, ongoing coaching and feedback, are in place for all", "People development plan", "Induction and training records"),
      r("6.3", "Technical skill mapping extends to soft, environmental, safety and energy skills, with training as required", "Skill mapping", "Training records for gaps found"),
      r("6.4", "People development plans are reviewed", "Training feedback and effectiveness", REVIEW_EV),
    ],
  },
  {
    id: "dwm", no: 7, name: "Daily Works Management", levels: ["silver", "gold"],
    requirements: [
      r("7.1", "Targets for quality, cost and delivery (QCD) are set and reviewed, linked with long-term goals", "SOP to set and review QCD targets", "ZED scorecard"),
      r("7.2", "Daily QCD targets are displayed and all relevant employees are aware", "QCD scorecard displayed on the shop floor"),
      r("7.3", "QCD status and trends are displayed and shared electronically", "QCD status and trend charts"),
      r("7.4", "RCA and CAPA processes are in place", CAPA_EV),
      r("7.5", "The effectiveness of daily works management is reviewed", REVIEW_EV),
    ],
  },
  {
    id: "maintenance", no: 8, name: "Planned Maintenance & Calibration", levels: ["silver", "gold"],
    requirements: [
      r("8.1", "Preventive maintenance and calibration plans are in place for all applicable equipment and instruments", "Preventive maintenance plan", "Calibration plan"),
      r("8.2", "Maintenance and calibration are carried out as planned", "Preventive maintenance reports", "Calibration reports"),
      r("8.3", "RCA and CAPA processes are in place", CAPA_EV),
      r("8.4", "Trends of MTTR and MTBF are reviewed", "MTTR sheet", "MTBF sheet"),
    ],
  },
  {
    id: "process", no: 9, name: "Process Control", levels: ["silver", "gold"],
    requirements: [
      r("9.1", "All processes are planned considering process control needs from product, customer, organisational and legal requirements", "Process flow chart", "Critical process identification"),
      r("9.2", "SOPs for control of all critical and non-critical processes are established", "SOP for control of critical and non-critical processes"),
      r("9.3", "All critical processes are monitored", "Critical process monitoring log"),
      r("9.4", "RCA and CAPA processes are in place", CAPA_EV),
    ],
  },
  {
    id: "product", no: 10, name: "Product Quality & Safety", levels: ["silver", "gold"],
    requirements: [
      r("10.1", "All relevant product quality and safety requirements are identified", "Product quality and safety requirement register"),
      r("10.2", "These requirements are met through testing and/or certification", "Product testing reports", "Product certification reports", "Pre-dispatch inspection report"),
      r("10.3", "RCA and CAPA processes are in place", CAPA_EV),
      r("10.4", "Senior management reviews product quality and safety", REVIEW_EV),
    ],
  },
  {
    id: "material", no: 11, name: "Material Management", levels: ["silver", "gold"],
    requirements: [
      r("11.1", "Material planning is based on production needs, nature of materials and storage", "Material management plan"),
      r("11.2", "Optimal inventory is maintained", "Stock register with min/max levels"),
      r("11.3", "An inventory control mechanism is in place", "Stock register"),
      r("11.4", "SOPs ensure timely availability and suitable handling of materials to reduce contamination, damage, loss and hazards", "SOP for timely availability", "SOP for handling and storage contamination"),
      r("11.5", "RCA and CAPA processes are in place", CAPA_EV),
      r("11.6", "The effectiveness of material management is reviewed periodically", REVIEW_EV),
    ],
  },
  {
    id: "energy", no: 12, name: "Energy Management", levels: ["silver", "gold"],
    requirements: [
      r("12.1", "All energy sources are identified and targets are set for efficiency and conservation", "Energy scorecard"),
      r("12.2", "Energy consumption is measured and recorded, with timely action on deviations", "Energy scorecard (monthly actuals)"),
      r("12.3", "Employees are trained in energy management", "Energy training agenda and record"),
      r("12.4", "Periodic energy audits are in place", "Energy audit plan", "Energy management audit checklist"),
      r("12.5", "RCA and CAPA processes are in place", CAPA_EV),
    ],
  },
  {
    id: "environment", no: 13, name: "Environment Management", levels: ["silver", "gold"],
    requirements: [
      r("13.1", "Systems identify and manage emission, effluent and waste norms, the plant needed to meet them, and monitoring of compliance", "CTE/CTO as applicable", "Pollution control systems (ETP, STP, oil and grease trap, acoustic enclosures, colour-coded hazardous waste bins)", "Monitoring records / test reports", "Environmental policy", "Aspect and impact register"),
      r("13.2", "Periodic environmental audits are conducted", "Environment audit plan", "Environment audit checklist"),
      r("13.3", "RCA and CAPA processes are in place", CAPA_EV),
      r("13.4", "People are trained on environment management", "Environment training agenda and record"),
      r("13.5", "Senior management periodically reviews environment management", REVIEW_EV),
    ],
  },
  {
    id: "measurement", no: 14, name: "Measurement & Analysis", levels: ["silver", "gold"],
    requirements: [
      r("14.1", "Targets for defects, rework, rejections, cost of poor quality and customer satisfaction are set, measured and reviewed by senior management", "SOP for defects, rework, rejection, COPQ and customer satisfaction", "KPI sheet", REVIEW_EV),
      r("14.2", "RCA and CAPA processes are in place", CAPA_EV),
    ],
  },
  {
    id: "supply", no: 15, name: "Supply Chain Management", levels: ["gold"],
    requirements: [
      r("15.1", "Formal processes exist for selection, evaluation and development of vendors/suppliers", "Vendor selection, evaluation and development SOP", "Approved vendor list"),
      r("15.2", "Energy, environment and natural resource management is promoted across the supply chain", "Posters at relevant locations", "Emails to suppliers"),
      r("15.3", "Supply chain performance is monitored and reviewed", "Supplier rating"),
    ],
  },
  {
    id: "risk", no: 16, name: "Risk Management", levels: ["gold"],
    requirements: [
      r("16.1", "A risk management plan identifies all types of risk", "Risk identification and mitigation register"),
      r("16.2", "Assessment and mitigation are in place for all identified risks", "Risk identification and mitigation register"),
      r("16.3", "Senior management reviews the risk plan periodically", "Reviewed risk register", REVIEW_EV),
    ],
  },
  {
    id: "waste", no: 17, name: "Waste Management (Muda, Mura, Muri)", levels: ["gold"],
    requirements: [
      r("17.1", "A waste reduction plan addresses Muda (7 wastes), Mura and Muri", "Waste identification and reduction plan"),
      r("17.2", "Reduction targets are set for identified wastes", "Waste reduction plan with targets"),
      r("17.3", "Employees are trained on Muda, Mura and Muri", "Training record"),
      r("17.4", "Trends are monitored and reviewed", "Plan vs actual review of the waste reduction plan"),
    ],
  },
  {
    id: "technology", no: 18, name: "Technology Selection & Upgradation", levels: ["gold"],
    requirements: [
      r("18.1", "Technology selection and upgradation is planned and reviewed for product, customer, market and environmental needs", "Technology upgradation criteria and plan"),
      r("18.2", "Advances like digitalisation, sensors, IoT and smart machines are considered", "Technology upgradation plan"),
    ],
  },
  {
    id: "resources", no: 19, name: "Natural Resource Conservation", levels: ["gold"],
    requirements: [
      r("19.1", "Natural resources, raw materials and processes are reviewed to cut non-renewable and raise renewable use", "Natural resource conservation scorecard"),
      r("19.2", "Conservation targets are set", "Natural resource conservation scorecard"),
      r("19.3", "Employees are trained on conservation", "Training record"),
      r("19.4", "Conservation targets are reviewed periodically", REVIEW_EV),
    ],
  },
  {
    id: "csr", no: 20, name: "Corporate Social Responsibility", levels: ["gold"],
    requirements: [
      r("20.1", "A CSR policy is in place", "CSR policy"),
      r("20.2", "CSR practices cover governance, labour, environment, fair operating practices and community", "CSR plan and review"),
      r("20.3", "Senior management reviews CSR practices", REVIEW_EV),
    ],
  },
];

export type DocKind = "text" | "visual" | "register";
export type Orientation = "portrait" | "landscape";

export interface DocType {
  id: string;
  /** Document reference, e.g. "2.1.1"; M1 documents use "M1.1". */
  ref: string;
  /** Short code used in the document number, e.g. SOP, HIRA. */
  code: string;
  title: string;
  milestones: Milestone[];
  /** null = milestone-level document (not tied to one parameter) */
  parameter: string | null;
  /** Requirement number this document is evidence for, e.g. "2.1". */
  requirement: string | null;
  kind: DocKind;
  orientation: Orientation;
  /** What the document must contain to satisfy the assessor. Sent to the AI. */
  mustInclude: string[];
  /** Made once per machine, process or area; the consultant lists the items. */
  perItem?: PerItem;
  /** Filled or read by operators on the shop floor; may carry a second language (Marathi/Hindi). */
  shopFloor?: boolean;
}

export interface PerItem { kind: "machine" | "process" | "area"; profileKey?: "machines" | "processes" }

const PARAM_BY_NO = new Map(PARAMETERS.map((x) => [x.no, x.id]));

interface Opts { milestones?: Milestone[]; landscape?: boolean; perItem?: PerItem }

/** Parameter document. ref "2.1.1" gives parameter 2, requirement 2.1. */
function d(ref: string, code: string, id: string, title: string, kind: DocKind, mustInclude: string[], opts: Opts = {}): DocType {
  const [p, q] = ref.split(".");
  return {
    id, ref, code, title, kind, mustInclude,
    parameter: PARAM_BY_NO.get(Number(p)) ?? null,
    requirement: `${p}.${q}`,
    milestones: opts.milestones ?? ["M2"],
    orientation: opts.landscape ? "landscape" : "portrait",
    ...(opts.perItem ? { perItem: opts.perItem } : {}),
  };
}

/** Milestone-level document. */
function m(ref: string, code: string, id: string, title: string, kind: DocKind, mustInclude: string[], milestones: Milestone[], landscape = false): DocType {
  return { id, ref, code, title, kind, mustInclude, parameter: null, requirement: null, milestones, orientation: landscape ? "landscape" : "portrait" };
}

const CAPA_INCLUDE = [
  "Use the CAPA format: problem identification, correction/containment action, why-why analysis (Why 1 to Why 5 with answers), root cause, corrective actions and preventive actions, each with target date and responsibility, and verification of effectiveness",
  "Base the problem on a realistic issue for this parameter in this company; if the consultant has not given one, leave facts such as dates and quantities as blanks",
];
const capa = (ref: string, area: string) =>
  d(ref, "CAPA", `capa-${ref.split(".")[0]}`, `Root Cause Analysis and CAPA Report (${area})`, "register", CAPA_INCLUDE, { milestones: ["M2", "M3"] });

const trainingInclude = (topic: string) => [
  `Training objective for ${topic}`,
  "Agenda as numbered sessions with duration and key points, written for this company's people, machines and processes",
  "Attendance record format: sr no, name, designation, signature",
  "Effectiveness evaluation method and record",
];

export const DOC_TYPES: DocType[] = [
  // ---------- M1: Baseline diagnostic study and handholding action plan ----------
  m("M1.1", "PRO", "company-profile", "Company Profile and Process Overview", "text",
    ["About the company, location, constitution and year of start", "Products and main customers", "Manufacturing process overview", "Major machines and utilities", "Team size and departments", "Existing certifications and good practices"], ["M1"]),
  m("M1.2", "BDS", "baseline-study", "Baseline Diagnostic Study Report", "text",
    ["Purpose and scope of the study, dates and team", "Method (site visit, interviews, records reviewed)", "Current status for each parameter of the target level, with a maturity rating", "Key strengths", "Key gaps", "Summary scorecard table", "Conclusion and next steps"], ["M1"]),
  m("M1.3", "GAP", "gap-analysis", "Gap Analysis Sheet", "register",
    ["Table: requirement no, requirement, current status, gap, evidence needed, priority", "One row per requirement of the target level"], ["M1"], true),
  m("M1.4", "HAP", "action-plan", "Handholding Action Plan", "register",
    ["Table: sr no, requirement no, gap, action, responsibility, target date, milestone (M2/M3), evidence", "Actions sequenced across the 4-month handholding period"], ["M1"], true),
  m("M1.5", "MOM", "kickoff-mom", "Kick-off Meeting Minutes", "text",
    ["Date, venue, attendees", "ZED scheme and handholding overview shared", "Roles agreed (ZED coordinator, parameter owners)", "Decisions and action points with owners and dates"], ["M1"]),
  m("M1.6", "TEAM", "zed-team", "ZED Implementation Team and Responsibilities", "register",
    ["Table: name, designation, ZED role, parameters owned", "Meeting frequency of the ZED team"], ["M1"]),
  m("M1.7", "TECH", "tech-upgrade", "Technology Upgradation Recommendation", "text",
    ["Present technology and its limitations", "Recommended upgrade (zero effect / cleaner technology / pollution control)", "Expected benefits with estimated savings", "Indicative cost and payback", "Implementation plan"], ["M1"]),

  // ---------- 1 Leadership ----------
  d("1.1.1", "RR", "roles-responsibilities", "Roles and Responsibilities Matrix", "register",
    ["Table grouped by department/area: responsibility, then one column per role (Owner, Supervisor, Operator, Helper or the company's actual roles) marked ✓ where the role is responsible", "Cover management, incoming material, stores, production planning, production, quality, non-conforming product, maintenance, safety, housekeeping, dispatch and ZED implementation as they exist in this company"]),
  d("1.2.1", "ORG", "organogram", "Organisation Chart", "visual",
    ["Reporting structure from top management to shop floor", "Names and designations where known", "Prepared by / approved by sign-off"]),
  d("1.3.1", "ZSC", "zed-scorecard", "ZED Scorecard", "register",
    ["Table: area (regulatory compliance, quality, product safety, occupational safety, delivery, environment, energy), KPI, formula/unit, target, frequency, responsibility, and monthly actual columns left blank", "Review frequency: monthly by top management"], { landscape: true }),
  d("1.3.2", "LEG", "legal-register", "Legal and Regulatory Compliance Register", "register",
    ["Table: applicable law/licence, authority, requirement, status, validity/renewal date, responsibility", "Review frequency"], { landscape: true }),
  d("1.3.3", "SMR", "review-calendar", "Senior Management Review Calendar", "register",
    ["Table: review item per ZED parameter in scope (safety, delivery, quality, swachh audit results, HR, DWM, product safety, material, energy, environment, measurement and the Gold parameters if applicable), reviewed by, frequency, and Jan–Dec plan/actual columns", "Note that minutes of each review are kept"], { landscape: true }),
  d("1.3.6", "AUD", "audit-plan", "Annual Audit and Management Review Plan", "register",
    ["Table: sr no, audit/review activity (5S/housekeeping audit, safety audit, mock drill, internal quality audit, energy audit, environment audit, management review meeting), frequency, and one column per month of the year marked P (plan) for the months it falls in", "Note that actual dates are recorded as A when done"], { landscape: true }),
  d("1.3.7", "ZDS", "deliverables-scorecard", "ZED Deliverables Scorecard", "register",
    ["Table: parameter, requirement no, deliverable (document/record/display), responsibility, target date, status (Done/In progress/Pending), remarks", "One row per deliverable of the target level"], { landscape: true }),
  d("1.3.4", "SOP", "mrm-sop", "SOP for Management Review Meeting", "text",
    ["Purpose, scope, responsibility", "Frequency, chair and members", "Inputs (ZED scorecard, audits, customer feedback, CAPA status, resources) and outputs (decisions, actions)", "Minutes and follow-up"]),
  d("1.3.5", "MOM", "mrm", "Management Review Meeting Minutes", "text",
    ["Date, attendees", "Agenda covering objectives, quality, delivery, safety, environment, energy, customer feedback", "Discussion and decisions", "Action items with owner and date"], { milestones: ["M2", "M3"] }),

  // ---------- 2 Swachh workplace ----------
  d("2.1.1", "SOP", "cleaning-sop", "SOP for Cleaning and Hygiene", "text",
    ["Objective, scope (with the company's process flow), responsibility by role", "Area-wise cleaning procedure following the process flow, with method, materials and frequency", "Personal hygiene rules", "Records"]),
  d("2.1.2", "SOP", "housekeeping-sop", "SOP for Housekeeping (5S)", "text",
    ["Objective, scope, responsibility", "5S steps (Sort, Set in order, Shine, Standardise, Sustain) applied to this plant's areas", "Red-tag and identification practice", "Records"]),
  d("2.2.1", "CHK", "restroom-checksheet", "Toilet and Restroom Cleaning Checksheet", "register",
    ["Monthly grid: date rows, checkpoints (floor, WC/urinal, wash basin, water, soap, dustbin, odour), cleaned by, checked by"], { landscape: true }),
  d("2.2.2", "REC", "housekeeping-record", "Housekeeping Record", "register",
    ["Monthly grid for this zone: checkpoints (floor, machines, tools in place, gangways clear, scrap bins, lighting) as rows, days 1–31 as columns, cleaned by and checked by rows", "Zone name and the machines/areas it contains"], { landscape: true, perItem: { kind: "area" } }),
  d("2.3.2", "TRG", "swachh-training", "5S, Cleanliness and Hygiene Training Agenda and Record", "register", trainingInclude("5S, cleanliness and hygiene")),
  d("2.3.1", "COM", "swachh-communication", "Cleanliness Posters and Supplier Communication", "text",
    ["Text for 3–4 short cleanliness and hygiene posters with where each is displayed", "Email to suppliers asking them to keep cleanliness and hygiene in their premises and in material supplied"]),
  d("2.4.1", "SOP", "swachh-audit-sop", "SOP for Internal Cleanliness Audit", "text",
    ["Purpose, scope, responsibility", "Audit plan and frequency", "Scoring method", "Reporting, CAPA and review"]),
  d("2.4.2", "CHK", "swachh-audit-checksheet", "Cleaning Audit Checksheet and Swachh Workplace Scorecard", "register",
    ["Table: area, checkpoint, score (0–5), remarks", "Total score and percentage", "Auditor, date, next audit date"], { milestones: ["M2", "M3"] }),

  // ---------- 3 Safety ----------
  d("3.1.1", "POL", "safety-policy", "Occupational Health and Safety Policy", "text",
    ["Scope line naming the company's activity", "Commitments: hazard control, legal compliance, PPE, training, worker consultation, incident reporting, continual improvement", "Signed for the company by the owner/director"]),
  d("3.2.1", "HIRA", "hira", "Hazard Identification and Risk Assessment (HIRA)", "register",
    ["Table: activity/area, hazard, risk, severity (S, 1–5), likelihood (L, 1–5), risk rating (S×L) with category High/Medium/Low, existing controls, additional controls, responsibility", "Rows specific to this company's machines and processes", "Risk rating legend"], { landscape: true }),
  d("3.2.2", "CHK", "safety-aspect-checksheet", "Safety Aspect Checksheet", "register",
    ["Table: area/machine, safety aspect, checkpoint, status (Yes/No), remarks", "Covers guarding, electrical, fire, PPE, signage, first aid, emergency exits"]),
  d("3.2.3", "PPE", "ppe-matrix", "PPE Matrix and Issue Register", "register",
    ["Matrix: job/area vs PPE type with ✓", "Issue register: date, name, PPE, quantity, signature"], { landscape: true }),
  d("3.2.4", "TRG", "safety-training", "Safety Training Agenda and Record", "register", trainingInclude("occupational safety")),
  d("3.3.1", "KPI", "safety-kpi", "Employee Safety KPI Sheet", "register",
    ["Table: employee/role, safety KPI (PPE compliance, near-miss reporting, training attendance, housekeeping, accidents), target, monthly status", "How KPIs feed appraisal"], { landscape: true }),
  d("3.4.1", "LOG", "near-miss-log", "Near-Miss and Incident Logsheet", "register",
    ["Table: date, time, location, description, type (near-miss/first aid/lost time), people involved, immediate action, root cause, CAPA ref, status"], { landscape: true }),
  d("3.4.5", "MDP", "mock-drill-procedure", "Mock Drill Procedure and Periodic Schedule", "text",
    ["Purpose, scope (employees and contract workers)", "Emergencies covered for this plant (fire, electrical, injury, others that apply)", "Conducting, timing, evacuation and assembly point, observation and corrective action", "Yearly schedule table: drill type, month, participants, responsibility"]),
  d("3.4.2", "RPT", "mock-drill", "Mock Drill Report", "text",
    ["Type of drill, date, scenario, participants including contract workers", "Sequence of events and response time", "Observations, gaps and corrective actions"], { milestones: ["M2", "M3"] }),
  capa("3.4.3", "Safety"),
  d("3.4.4", "CHK", "safety-audit", "Internal Safety Audit Checksheet", "register",
    ["Table: audit area, checkpoint, Yes/No/Partially, remarks/NC", "Auditor, date, next audit date"], { milestones: ["M2", "M3"] }),

  // ---------- 4 Delivery ----------
  d("4.1.1", "OTIF", "delivery-register", "Timely Delivery Sheet (OTIF)", "register",
    ["Table: PO/order no, customer, product, ordered qty, committed date, dispatched qty, actual date, on time (Y/N), in full (Y/N), reason for delay", "Monthly OTIF % formula and target"], { landscape: true }),

  d("4.1.2", "SOP", "delivery-sop", "SOP for Measuring and Monitoring Adherence to Delivery Contracts", "text",
    ["Purpose, scope, responsibility by role", "Order review and delivery commitment", "Planning and follow-up of production and outsourced work", "Recording dispatch, OTIF calculation, reasons for delay and corrective action", "Monthly review"]),

  // ---------- 5 Quality ----------
  d("5.1.1", "POL", "quality-policy", "Quality Policy", "text",
    ["Scope line", "Commitments: customer and statutory requirements, quality objectives, supplier relations, on-time delivery, competence and safe workplace, continual improvement", "Signed for the company"]),
  d("5.2.1", "SPEC", "product-spec", "Product Specification and Testing Requirements", "register",
    ["Table per product: characteristic, specification/tolerance, test/inspection method, instrument, frequency, stage, record"], { landscape: true }),
  d("5.2.2", "QMS", "quality-monitoring", "Quality Monitoring Sheet", "register",
    ["Table: date, product, batch/lot, quantity produced, inspected, accepted, rejected, rework, defect type, remarks", "Monthly rejection % summary"], { landscape: true }),
  d("5.2.3", "SOP", "product-quality-sop", "SOP for Product Quality", "text",
    ["Purpose, scope (products), responsibility", "Incoming, in-process and final inspection stages with methods and records", "Non-conforming product: identification, segregation, disposal"]),
  d("5.2.4", "SOP", "process-quality-sop", "SOP for Process Quality", "text",
    ["Purpose, scope (processes), responsibility", "First-piece approval, in-process checks, set-up and tool change checks", "Reaction to out-of-control results"]),
  d("5.2.5", "PCP", "control-plan", "Process Control Plan", "register",
    ["Table: sr no, process/operation (from order review to dispatch), key control parameter, control/acceptance criteria, method/equipment, frequency, responsibility, record"], { landscape: true }),
  d("5.3.1", "TRG", "quality-training", "Training Agenda and Effectiveness Record (Quality)", "register", trainingInclude("quality management")),
  d("5.4.1", "SOP", "quality-audit-sop", "SOP for Internal Audit (Quality Management)", "text",
    ["Purpose, scope (all processes), responsibility", "Audit frequency and annual plan", "Preparation, conducting, recording, NC grading, CAPA and closure"]),
  d("5.4.2", "CHK", "quality-audit-checksheet", "Quality Internal Audit Plan and Checksheet", "register",
    ["Audit plan table: area, month", "Checklist: audit area, audit point, Yes/No, remarks"], { milestones: ["M2", "M3"] }),
  d("5.5.1", "SOP", "capa-procedure", "SOP for Root Cause Analysis and CAPA", "text",
    ["When a CAPA is raised", "Containment, 5-Why and fishbone method", "CAPA format, target dates, verification and closure"]),
  capa("5.5.2", "Quality"),

  // ---------- 6 HR ----------
  d("6.1.1", "SOP", "hr-policy", "HR Process", "text",
    ["Manpower planning, recruitment and selection", "Joining and induction", "Training and development", "Performance appraisal", "Welfare, grievance handling and exit"]),
  d("6.2.1", "PDP", "people-development", "People Development Plan", "register",
    ["Table: employee/role, development need, method (training, coaching, job rotation), month, responsibility, status"], { landscape: true }),
  d("6.2.2", "REC", "induction-record", "Induction Training Record", "register",
    ["Induction topics (company, rules, safety, quality, 5S, job training) with trainer and sign-off", "Employee details and signatures"]),
  d("6.2.3", "TRG", "training-calendar", "Annual Training Calendar", "register",
    ["Table: topic, target group, trainer, Jan–Dec plan/actual"], { landscape: true }),
  d("6.2.4", "FRM", "training-feedback", "Training Feedback Record Form", "register",
    ["Training details, rating questions on a 1–5 scale, comments, effectiveness by supervisor"]),
  d("6.3.1", "SKM", "skill-matrix", "Skill Matrix", "register",
    ["Employees vs skills grid with levels 0–4 and legend", "Technical, soft, safety, environment and energy skills", "Training need column for gaps"], { landscape: true }),

  // ---------- 7 Daily works management ----------
  d("7.1.1", "SOP", "qcd-sop", "SOP to Set and Review Targets for QCD", "text",
    ["Purpose, scope, responsibility", "How QCD targets are derived from long-term goals", "Daily display, review meetings and escalation", "Monthly review"]),
  d("7.2.1", "QCD", "qcd-targets", "Daily Targets on QCD", "register",
    ["Table: date, quality target/actual, cost target/actual, delivery target/actual, remarks", "Display location and update responsibility"], { landscape: true }),
  d("7.2.2", "MOM", "daily-meeting", "Daily Review Meeting Format and Minutes", "text",
    ["Agenda (yesterday's performance, abnormalities, today's plan)", "Minutes format with actions"], { milestones: ["M2", "M3"] }),
  d("7.3.1", "QCD", "qcd-trends", "QCD Status and Trends", "register",
    ["Monthly table of QCD measures with target and actual", "Trend comment for each measure", "How it is shared electronically"], { landscape: true }),
  capa("7.4.1", "Daily Works Management"),

  // ---------- 8 Maintenance ----------
  d("8.1.1", "PM", "pm-schedule", "Preventive Maintenance Plan", "register",
    ["Annual PM plan: machine, id, checkpoints, frequency, Jan–Dec plan/actual", "Machine-specific checklist points"], { landscape: true }),
  d("8.1.2", "CAL", "calibration-plan", "Instrument List and Calibration Plan", "register",
    ["Table: instrument, id, range, least count, calibration frequency, last date, due date, agency"], { landscape: true }),
  d("8.1.3", "LST", "machine-list", "Machine and Equipment List", "register",
    ["Table: machine id, name, make, capacity, location, criticality"]),
  d("8.1.4", "SOP", "maintenance-sop", "SOP for Maintenance", "text",
    ["Purpose, scope (machines and utilities), responsibility", "Daily checks by operators, preventive maintenance as per plan, breakdown handling", "Spares, records, MTTR/MTBF calculation and review"]),
  d("8.2.1", "CHK", "pm-report", "Maintenance Checksheet", "register",
    ["Monthly checksheet for this machine: 6–10 machine-specific checkpoints as rows, days 1–31 as columns, operator signature row", "Machine name, id and month in the header lines"], { landscape: true, perItem: { kind: "machine", profileKey: "machines" } }),
  d("8.2.2", "HC", "history-card", "Machine Maintenance History Card", "register",
    ["Machine details table: name, id, make, model, capacity, location, installation date, critical (Y/N), application; unknown values as blanks to verify", "History table: sr, date, type (preventive/breakdown), problem/observation, action taken, spare replaced, technician, status"], { perItem: { kind: "machine", profileKey: "machines" } }),
  capa("8.3.1", "Maintenance"),
  d("8.4.1", "BD", "breakdown-register", "Breakdown Register with MTTR and MTBF", "register",
    ["Table: date, machine, problem, start, end, downtime, root cause, action", "MTTR and MTBF formulas and monthly trend table"], { landscape: true }),

  // ---------- 9 Process control ----------
  d("9.1.1", "PFC", "process-flow", "Process Flow Chart", "visual",
    ["Every process step from raw material receipt to dispatch", "Inspection points and outsourced steps marked"]),
  d("9.1.2", "CPL", "critical-processes", "Critical Process List and Control Plan", "register",
    ["Table: process, critical (Y/N), parameter, specification, monitoring method, frequency, reaction plan"], { landscape: true }),
  d("9.2.1", "SOP", "process-sop", "SOP for Control of Critical and Non-critical Processes", "text",
    ["Purpose, scope, responsibility", "Step-by-step control for each process in the flow", "Safety and quality points", "Records"]),
  d("9.2.2", "SOP", "process-sop-item", "Standard Operating Procedure", "text",
    ["SOP for this one process: purpose, responsibility, numbered procedure from job/drawing check through machine set-up, operation, first-piece and in-process checks, to unloading and cleaning", "Safety precautions and PPE for this process", "Quality checks and records"], { perItem: { kind: "process", profileKey: "processes" } }),
  d("9.3.1", "LOG", "critical-process-log", "Critical Process Monitoring Log", "register",
    ["Table: date, shift, process, parameter, standard, observed, OK/NOT OK, action, sign"], { landscape: true }),
  capa("9.4.1", "Process Control"),

  // ---------- 10 Product quality and safety ----------
  d("10.1.1", "SOP", "product-test-sop", "SOP for Product Quality and Safety Testing", "text",
    ["Purpose, scope (products and stages), responsibility", "Sampling and inspection", "Testing, certification and records", "Non-conforming product control"]),
  d("10.2.1", "REQ", "product-test-requirements", "Product Quality and Safety Test Requirements", "register",
    ["Table: test/parameter, description/method, standard/acceptance criteria, frequency, equipment"], { landscape: true }),
  d("10.2.2", "PDIR", "pdir", "Pre-Dispatch Inspection Report (PDIR)", "register",
    ["Header: date, product, quantity, inspected, accepted", "Table: inspection parameter, specification, observed result, status", "Inspected by / approved by"]),
  capa("10.3.1", "Product Quality and Safety"),

  // ---------- 11 Material management ----------
  d("11.1.1", "SOP", "material-sop", "SOP for Material Management", "text",
    ["Purpose, scope (raw material, consumables, spares, packing), responsibility", "Planning, procurement, receipt, inspection, storage, issue and traceability", "Records"]),
  d("11.2.1", "STK", "stock-levels", "Stock Register with Min-Max Levels", "register",
    ["Table: material, unit, monthly consumption, lead time, min, max, reorder level, opening, receipt, issue, closing"], { landscape: true }),
  d("11.3.1", "SOP", "inventory-control", "Inventory Control Procedure (FIFO and Stock Verification)", "text",
    ["Identification, FIFO/FEFO, stock verification frequency, slow/non-moving review"]),
  d("11.4.1", "SOP", "timely-availability-sop", "SOP for Timely Availability of Materials", "text",
    ["Purpose, scope, responsibility", "Requirement planning, supplier follow-up, critical items, shortage escalation"]),
  d("11.4.2", "SOP", "storage-contamination-sop", "SOP for Handling of Material to Reduce Storage Contamination", "text",
    ["Purpose, scope, responsibility", "Storage, preservation, segregation of rejected/hold/scrap, handling equipment, inspection"]),
  capa("11.5.1", "Material Management"),

  // ---------- 12 Energy ----------
  d("12.1.1", "POL", "energy-policy", "Energy Policy", "text",
    ["Commitment to efficient energy use, targets, monitoring, awareness and renewable energy", "Signed for the company"]),
  d("12.1.2", "ESC", "energy-scorecard", "Energy Scorecard", "register",
    ["Table: energy source, unit, baseline, target, monthly consumption and specific consumption per unit of production, remarks", "Major energy users list"], { landscape: true }),
  d("12.1.3", "SOP", "energy-sop", "SOP for Energy Management", "text",
    ["Purpose, scope (energy sources and major users), responsibility", "Monthly reading and recording, baseline and targets, deviation analysis and action", "Energy saving practices for this plant"]),
  d("12.3.1", "TRG", "energy-training", "Energy Management Training Agenda and Record", "register", trainingInclude("energy management")),
  d("12.4.1", "SOP", "energy-audit-sop", "SOP for Internal Audit (Energy Management)", "text",
    ["Purpose, scope (energy users), responsibility", "Audit planning at least every six months", "Conducting, recording, grading findings, CAPA"]),
  d("12.4.2", "CHK", "energy-audit-checksheet", "Internal Energy Audit Checksheet", "register",
    ["Table: audit area, audit point, Yes/No/Partially, remarks/NC", "Auditor, date, next audit date"], { milestones: ["M2", "M3"] }),
  capa("12.5.1", "Energy"),

  // ---------- 13 Environment ----------
  d("13.1.1", "POL", "environment-policy", "Environmental Policy", "text",
    ["Scope line", "Commitments: pollution prevention, waste management, resource conservation, energy efficiency, legal compliance, awareness, continual improvement", "Signed for the company"]),
  d("13.1.2", "REG", "aspect-register", "Environment Aspect and Impact Register", "register",
    ["Table: sr no, activity/process, aspect (cause), impact (effect), impact type, severity, control measures", "Rows for this company's processes"], { landscape: true }),
  d("13.1.3", "REG", "waste-register", "Waste, Effluent and Emission Compliance Register", "register",
    ["Table: waste/emission, source, quantity/month, storage, disposal or control, authorised agency, CTE/CTO condition, monitoring frequency"], { landscape: true }),
  d("13.2.1", "SOP", "environment-audit-sop", "SOP for Internal Audit (Environment Management)", "text",
    ["Purpose, scope, responsibility", "Audit frequency at least every six months", "Planning, conducting, recording, CAPA and review"]),
  d("13.2.2", "CHK", "environment-audit-checksheet", "Internal Audit Checksheet (Environment Management)", "register",
    ["Table: audit area, audit point, Yes/No/Partially, remarks", "Auditor, date, next audit date"], { milestones: ["M2", "M3"] }),
  capa("13.3.1", "Environment"),
  d("13.4.1", "TRG", "environment-training", "Environment Management Training Agenda and Record", "register", trainingInclude("environment management")),

  // ---------- 14 Measurement and analysis ----------
  d("14.1.1", "SOP", "copq-sop", "SOP for Defects, Rework, Rejection, COPQ and Customer Satisfaction", "text",
    ["Purpose, scope, responsibility", "Definitions and formulas (defect %, rework %, rejection %, COPQ)", "Data collection, monthly analysis and senior management review", "Customer satisfaction measurement"]),
  d("14.1.2", "KPI", "kpi-dashboard", "KPI Sheet (Defects, Rework, Rejection, COPQ)", "register",
    ["Monthly table with target and actual for each KPI", "Trend and actions"], { landscape: true }),
  d("14.1.3", "CSS", "customer-satisfaction", "Customer Satisfaction Survey and Analysis", "text",
    ["Survey format with rating scale", "Analysis method and action on low scores"]),
  d("14.1.4", "REG", "complaint-register", "Customer Complaint Register", "register",
    ["Table: date, customer, complaint, root cause, action, closure date, customer feedback"], { landscape: true }),
  capa("14.2.1", "Measurement and Analysis"),

  // ---------- 15 Supply chain ----------
  d("15.1.1", "SOP", "vendor-sop", "SOP for Vendor Selection, Evaluation and Development", "text",
    ["Purpose, scope, responsibility", "Selection criteria", "Evaluation (quality, capacity, cost, delivery)", "Development plan", "Approved vendor list"]),
  d("15.1.2", "AVL", "approved-vendors", "Approved Vendor List", "register",
    ["Table: vendor, material/service, location, approval date, basis, status"]),
  d("15.2.1", "COM", "supply-chain-communication", "Energy, Environment and Resource Posters and Supplier Communication", "text",
    ["Poster texts for shop floor, maintenance and stores", "Email to suppliers on energy, environment and natural resource practices"]),
  d("15.3.1", "RAT", "supplier-rating", "Supplier Rating", "register",
    ["Table: supplier, quality score, delivery score, price score, response score, total, grade, action"], { landscape: true }),

  // ---------- 16 Risk ----------
  d("16.1.1", "RSK", "risk-register", "Risk Identification and Mitigation Register", "register",
    ["Table: risk category (strategic, operational, financial, compliance, safety, environment, supply, IT), risk, likelihood, impact, rating, mitigation, owner, review date"], { landscape: true }),

  // ---------- 17 Waste ----------
  d("17.1.1", "WST", "waste-reduction-plan", "Waste Identification and Reduction Plan (Muda, Mura, Muri)", "register",
    ["Table: waste type (7 Muda, Mura, Muri), where seen, measure, baseline, target, action, responsibility, plan vs actual"], { landscape: true }),
  d("17.3.1", "TRG", "waste-training", "Training Agenda and Record (Muda, Mura, Muri)", "register", trainingInclude("Muda, Mura and Muri")),

  // ---------- 18 Technology ----------
  d("18.1.1", "TEC", "technology-plan", "Technology Selection and Upgradation Plan", "register",
    ["Criteria table: criterion (product, customer, market, regulatory, environment), present status, need", "Upgrade plan: technology (digitalisation, sensors, IoT, smart machines), benefit, cost, timeline, review"], { landscape: true }),

  // ---------- 19 Natural resources ----------
  d("19.1.1", "NRC", "resource-scorecard", "Natural Resource Conservation Scorecard", "register",
    ["Table: resource (water, raw material, fuel, renewable share), unit, baseline, target, monthly actual, action"], { landscape: true }),
  d("19.3.1", "TRG", "resource-training", "Natural Resource Conservation Training Agenda and Record", "register", trainingInclude("natural resource conservation")),

  // ---------- 20 CSR ----------
  d("20.1.1", "POL", "csr-policy", "Corporate Social Responsibility Policy", "text",
    ["Commitments on governance, labour practices, environment, fair operating practices and community", "Signed for the company"]),
  d("20.2.1", "CSR", "csr-review", "CSR Plan and Review", "register",
    ["Table: area, activity, beneficiaries, budget, timeline, status, review remarks"], { landscape: true }),

  // ---------- Progress reviews ----------
  m("M2.1", "PRR", "progress-review", "Progress Review Report", "text",
    ["Period covered and visits", "Status of each action in the action plan", "Evidence put in place per parameter", "Pending actions with new dates", "Readiness assessment"], ["M2", "M3"]),
  m("M3.1", "RDY", "readiness-checklist", "Certification Readiness Checklist", "register",
    ["Table: requirement no, requirement, evidence available (Y/N), document reference, remarks"], ["M3"], true),
];

/**
 * Silver is numbered differently from Gold on the portal for parameters 3, 11, 12 and 13,
 * so documents for a Silver unit carry the Silver requirement number.
 */
const SILVER_REF: Record<string, string> = {
  "mock-drill-procedure": "3.2.5", "safety-kpi": "3.3.1", "near-miss-log": "3.3.2", "mock-drill": "3.3.3",
  "capa-3": "3.3.4", "safety-audit": "3.3.5",
  "stock-levels": "11.1.2", "inventory-control": "11.2.1", "timely-availability-sop": "11.3.1",
  "storage-contamination-sop": "11.3.2", "capa-11": "11.4.1",
  "energy-training": "12.2.1", "energy-audit-sop": "12.3.1", "energy-audit-checksheet": "12.3.2", "capa-12": "12.4.1",
  "capa-13": "13.2.1", "environment-training": "13.3.1", "environment-audit-sop": "13.4.1", "environment-audit-checksheet": "13.4.2",
};

export function refFor(dt: DocType, level: Level): string {
  return level === "silver" ? SILVER_REF[dt.id] ?? dt.ref : dt.ref;
}

/** Checksheets, records, logs and displays that operators use; these may be bilingual. */
const SHOP_FLOOR = new Set([
  "restroom-checksheet", "housekeeping-record", "swachh-communication", "swachh-audit-checksheet",
  "safety-aspect-checksheet", "ppe-matrix", "near-miss-log", "safety-training", "qcd-targets", "pm-report",
  "process-sop-item", "critical-process-log", "induction-record", "training-feedback", "supply-chain-communication",
]);
for (const dt of DOC_TYPES) if (SHOP_FLOOR.has(dt.id)) dt.shopFloor = true;

export const docTypeById = (id: string) => DOC_TYPES.find((x) => x.id === id);
export const parameterById = (id: string) => PARAMETERS.find((x) => x.id === id);
export const requirementByNo = (no: string) => {
  const p = PARAMETERS.find((x) => x.no === Number(no.split(".")[0]));
  return p?.requirements.find((q) => q.no === no);
};

export function parametersFor(level: Level): Parameter[] {
  return PARAMETERS.filter((x) => x.levels.includes(level));
}

export function docTypesFor(level: Level, milestone: Milestone): DocType[] {
  const params = new Set(parametersFor(level).map((x) => x.id));
  return DOC_TYPES.filter(
    (x) => x.milestones.includes(milestone) && (x.parameter === null || params.has(x.parameter)),
  );
}
