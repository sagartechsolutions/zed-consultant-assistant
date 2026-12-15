import type { Level, Milestone } from "./types";

/**
 * ZED parameters and the documents the app can generate.
 *
 * Source: MSME Sustainable (ZED) Assessment Frameworks (Bronze, Silver, Gold)
 * and the Handholding user manual on zed.msme.gov.in. Requirement wording is
 * paraphrased. This is a first draft, to be checked against a completed
 * consultancy and reference company files before the templates are frozen.
 */

export interface Parameter {
  id: string;
  no: number;
  name: string;
  levels: Level[];
  /** What the assessor checks (Silver/Gold). Used to steer document content. */
  requirements: string[];
}

export const PARAMETERS: Parameter[] = [
  {
    id: "leadership", no: 1, name: "Leadership", levels: ["bronze", "silver", "gold"],
    requirements: [
      "Roles and responsibilities at all levels are defined and documented, with an organogram",
      "Regulatory compliances are identified and reviewed periodically",
      "Organisational performance (compliance, quality, product, safety, environment) is reviewed against objectives by top management",
    ],
  },
  {
    id: "swachh", no: 2, name: "Swachh Workplace", levels: ["bronze", "silver", "gold"],
    requirements: [
      "Cleaning and hygiene processes suit the product, process, customer and regulatory needs",
      "Equipment, tools, work spaces and areas are clean, uncluttered and organised",
      "Cleanliness is emphasised across the organisation",
      "Periodic cleanliness audits are done, with cleaning validation where applicable",
    ],
  },
  {
    id: "safety", no: 3, name: "Occupational (Workplace) Safety", levels: ["bronze", "silver", "gold"],
    requirements: [
      "A safety policy exists and is communicated",
      "Safety hazards and risks are identified and controls are in place",
      "Relevant PPE is provided and used; safety training and mock drills are conducted",
      "Incidents are recorded and investigated with root cause analysis and CAPA",
      "Periodic safety audits and management review of safety performance",
    ],
  },
  {
    id: "delivery", no: 4, name: "Measurement of Timely Delivery", levels: ["bronze", "silver", "gold"],
    requirements: [
      "A mechanism records all deliveries",
      "Adherence to delivery commitments is measured and reviewed by senior management",
    ],
  },
  {
    id: "quality", no: 5, name: "Quality Management", levels: ["bronze", "silver", "gold"],
    requirements: [
      "A quality policy exists",
      "Quality requirements for products and processes are set and monitored",
      "Relevant people are trained",
      "Periodic quality audits are conducted",
      "Root cause analysis and CAPA processes exist",
      "Senior management reviews the quality system",
    ],
  },
  {
    id: "hr", no: 6, name: "Human Resource Management", levels: ["silver", "gold"],
    requirements: [
      "HR processes (recruitment, induction, appraisal, welfare) are defined",
      "People development plans including induction and engagement exist",
      "Technical, soft, safety, environment and energy skills are mapped and training is given",
      "Development plans are reviewed for effectiveness",
    ],
  },
  {
    id: "dwm", no: 7, name: "Daily Works Management", levels: ["silver", "gold"],
    requirements: [
      "Quality, cost and delivery (QCD) targets are set and reviewed",
      "Daily targets are displayed and understood by the people concerned",
      "QCD status and trends are shared",
      "Abnormalities are analysed with RCA/CAPA",
      "Effectiveness of daily management is reviewed",
    ],
  },
  {
    id: "maintenance", no: 8, name: "Planned Maintenance & Calibration", levels: ["silver", "gold"],
    requirements: [
      "Preventive maintenance and calibration plans cover critical equipment and instruments",
      "Maintenance and calibration are done as planned and recorded",
      "Breakdowns are analysed with RCA/CAPA",
      "MTTR and MTBF trends are reviewed",
    ],
  },
  {
    id: "process", no: 9, name: "Process Control", levels: ["silver", "gold"],
    requirements: [
      "Critical processes are identified and planned against product, customer, organisational and legal needs",
      "SOPs/work instructions exist for critical processes",
      "Process parameters are monitored",
      "Deviations are handled with RCA/CAPA",
    ],
  },
  {
    id: "product", no: 10, name: "Product Quality & Safety", levels: ["silver", "gold"],
    requirements: [
      "Product quality and safety requirements are identified",
      "Requirements are met through testing and/or certification",
      "Failures are handled with RCA/CAPA",
      "Senior management reviews product quality and safety",
    ],
  },
  {
    id: "material", no: 11, name: "Material Management", levels: ["silver", "gold"],
    requirements: [
      "Inventory is planned for optimum levels",
      "Inventory is controlled (stock records, FIFO, identification)",
      "SOPs ensure timely availability and safe handling of materials",
      "Material issues are handled with RCA/CAPA",
    ],
  },
  {
    id: "energy", no: 12, name: "Energy Management", levels: ["silver", "gold"],
    requirements: [
      "Energy sources and major energy users are identified",
      "Energy saving targets are set and monitored",
      "Employees are trained on energy conservation",
      "Periodic energy audits are done, with RCA/CAPA",
    ],
  },
  {
    id: "environment", no: 13, name: "Environment Management", levels: ["silver", "gold"],
    requirements: [
      "Emissions, effluents and waste are managed to meet regulations",
      "Required pollution control systems are in place",
      "Employees are trained on environmental aspects",
      "Periodic environmental audits are done, with RCA/CAPA",
    ],
  },
  {
    id: "measurement", no: 14, name: "Measurement & Analysis", levels: ["silver", "gold"],
    requirements: [
      "Targets for defects, rework, rejection and customer satisfaction are set and measured",
      "Senior management reviews them periodically, with RCA/CAPA",
    ],
  },
  { id: "supply", no: 15, name: "Supply Chain Management", levels: ["gold"], requirements: ["Vendor selection, evaluation and development", "Energy, environment and resource practices across the supply chain", "Periodic review of supplier performance"] },
  { id: "risk", no: 16, name: "Risk Management", levels: ["gold"], requirements: ["Risk management plan covering all risk types", "Assessment and mitigation of each identified risk", "Periodic senior management review"] },
  { id: "waste", no: 17, name: "Waste Management (Muda, Mura, Muri)", levels: ["gold"], requirements: ["Waste reduction plan", "Reduction targets", "Employee training", "Monitoring and trend review"] },
  { id: "technology", no: 18, name: "Technology Selection & Upgradation", levels: ["gold"], requirements: ["Planned technology selection and upgrades", "Digitalisation, sensors, IoT and smart machines considered"] },
  { id: "resources", no: 19, name: "Natural Resource Conservation", levels: ["gold"], requirements: ["Review to reduce non-renewable and increase renewable use", "Conservation targets", "Training", "Periodic progress review"] },
  { id: "csr", no: 20, name: "Corporate Social Responsibility", levels: ["gold"], requirements: ["CSR policy", "Action plans for governance, labour, environment, fair practices and community", "Senior management review"] },
];

export type DocKind = "text" | "visual" | "register";

export interface DocType {
  id: string;
  title: string;
  milestones: Milestone[];
  /** null = milestone-level document (not tied to one parameter) */
  parameter: string | null;
  kind: DocKind;
  /** What the document must contain to satisfy the assessor. Sent to the AI. */
  mustInclude: string[];
}

const p = (
  id: string, title: string, parameter: string | null, kind: DocKind,
  mustInclude: string[], milestones: Milestone[] = ["M2"],
): DocType => ({ id, title, parameter, kind, mustInclude, milestones });

export const DOC_TYPES: DocType[] = [
  // ---------- M1: Baseline diagnostic study and action plan ----------
  p("company-profile", "Company Profile and Process Overview", null, "text",
    ["About the company, location, constitution and year of start", "Products and main customers", "Manufacturing process overview", "Major machines and utilities", "Team size and departments", "Existing certifications and good practices"], ["M1"]),
  p("baseline-study", "Baseline Diagnostic Study Report", null, "text",
    ["Purpose and scope of the study, dates and team", "Method (site visit, interviews, records reviewed)", "Current status for each parameter of the target level, with a maturity rating", "Key strengths", "Key gaps", "Summary scorecard table", "Conclusion and next steps"], ["M1"]),
  p("gap-analysis", "Gap Analysis Sheet", null, "register",
    ["Table: parameter, requirement, current status, gap, evidence needed, priority", "One row per requirement of the target level"], ["M1"]),
  p("action-plan", "Handholding Action Plan", null, "register",
    ["Table: sr no, parameter, gap, action, responsibility, target date, milestone (M2/M3), evidence", "Actions sequenced across the 4-month handholding period"], ["M1"]),
  p("kickoff-mom", "Kick-off Meeting Minutes", null, "text",
    ["Date, venue, attendees", "ZED scheme and handholding overview shared", "Roles agreed (ZED coordinator, parameter owners)", "Decisions and action points with owners and dates"], ["M1"]),
  p("zed-team", "ZED Implementation Team and Responsibilities", null, "register",
    ["Table: name, designation, ZED role, parameters owned", "Meeting frequency of the ZED team"], ["M1"]),
  p("tech-upgrade", "Technology Upgradation Recommendation", null, "text",
    ["Present technology and its limitations", "Recommended upgrade (zero effect / cleaner technology / pollution control)", "Expected benefits with estimated savings", "Indicative cost and payback", "Implementation plan"], ["M1"]),

  // ---------- Leadership ----------
  p("organogram", "Organisation Chart (Organogram)", "leadership", "visual",
    ["Reporting structure from top management to shop floor", "Names and designations where known"], ["M2"]),
  p("roles-responsibilities", "Roles, Responsibilities and Authorities", "leadership", "text",
    ["Responsibilities and authorities for each key position", "Responsibility matrix table covering ZED parameters"]),
  p("vision-mission", "Vision, Mission and Organisational Objectives", "leadership", "text",
    ["Vision and mission statements", "Measurable objectives with targets for quality, delivery, safety, environment and energy", "Monitoring frequency and responsibility"]),
  p("legal-register", "Legal and Regulatory Compliance Register", "leadership", "register",
    ["Table: applicable law/licence, authority, requirement, status, validity/renewal date, responsibility", "Review frequency"]),
  p("mrm", "Management Review Meeting Minutes", "leadership", "text",
    ["Agenda covering objectives, quality, delivery, safety, environment, energy, customer feedback", "Discussion and decisions", "Action items with owner and date"], ["M2", "M3"]),

  // ---------- Swachh workplace ----------
  p("cleaning-sop", "5S and Cleaning & Hygiene Procedure", "swachh", "text",
    ["Purpose and scope", "5S steps adapted to this plant", "Area-wise cleaning method and frequency", "Responsibilities", "Records"]),
  p("cleaning-schedule", "Area-wise Cleaning Schedule and Responsibility Chart", "swachh", "register",
    ["Table: area, activity, frequency, responsible person, checked by"]),
  p("5s-audit", "5S Audit Checklist and Score Sheet", "swachh", "register",
    ["Checklist rows for Sort, Set in order, Shine, Standardise, Sustain", "Scoring scale and action column"], ["M2", "M3"]),

  // ---------- Safety ----------
  p("safety-policy", "Occupational Health and Safety Policy", "safety", "text",
    ["Commitment of top management", "Hazard control, legal compliance, consultation of workers, continual improvement", "Signed by the proprietor/director"]),
  p("hira", "Hazard Identification and Risk Assessment (HIRA)", "safety", "register",
    ["Table: activity/area, hazard, risk, likelihood, severity, risk rating, existing controls, additional controls, responsibility", "Rows specific to this company's machines and processes"]),
  p("ppe-matrix", "PPE Matrix and Issue Register", "safety", "register",
    ["Table: area/job, required PPE, standard, replacement frequency", "Issue register format"]),
  p("safety-training", "Safety Training Plan and Attendance Record", "safety", "register",
    ["Annual safety training calendar", "Attendance record format"]),
  p("mock-drill", "Mock Drill Report", "safety", "text",
    ["Type of drill, date, scenario", "Response time and observations", "Gaps and corrective actions"], ["M2", "M3"]),
  p("incident-register", "Incident / Near-miss Register with RCA and CAPA", "safety", "register",
    ["Table: date, location, description, injury, root cause, corrective action, preventive action, status"]),

  // ---------- Delivery ----------
  p("delivery-register", "Delivery Register and On-time Delivery Tracker", "delivery", "register",
    ["Table: order no, customer, committed date, actual date, on time (Y/N), reason for delay", "Monthly OTD % calculation and target"]),

  // ---------- Quality ----------
  p("quality-policy", "Quality Policy", "quality", "text",
    ["Commitment to customer requirements, defect reduction and continual improvement", "Signed by top management"]),
  p("quality-objectives", "Quality Objectives and Monitoring", "quality", "register",
    ["Table: objective, measure, target, frequency, responsibility, current status"]),
  p("inspection-plan", "Inspection and Test Plan", "quality", "register",
    ["Table: stage (incoming, in-process, final), characteristic, specification, method/instrument, frequency, record, responsibility"]),
  p("internal-audit", "Internal Quality Audit Plan and Report", "quality", "text",
    ["Audit schedule", "Checklist summary", "Findings and corrective actions"], ["M2", "M3"]),
  p("capa-procedure", "Root Cause Analysis and CAPA Procedure", "quality", "text",
    ["When CAPA is raised", "Root cause tools (5-Why, fishbone)", "CAPA format and closure verification"]),
  p("complaint-register", "Customer Complaint Register", "quality", "register",
    ["Table: date, customer, complaint, root cause, action, closure date, customer feedback"]),

  // ---------- HR ----------
  p("hr-policy", "HR Policy and Procedures", "hr", "text",
    ["Recruitment and selection", "Induction", "Training and development", "Performance appraisal", "Welfare and grievance handling"]),
  p("skill-matrix", "Skill Matrix", "hr", "visual",
    ["Employees vs skills grid with levels 0-4", "Technical, safety, environment, energy and soft skills"]),
  p("training-calendar", "Annual Training Calendar and Effectiveness Record", "hr", "register",
    ["Table: topic, target group, month, trainer, status, effectiveness method"]),
  p("induction-checklist", "Induction Checklist", "hr", "register",
    ["Company introduction, rules, safety, quality, job training, sign-off"]),

  // ---------- Daily works management ----------
  p("qcd-targets", "QCD Targets and Daily Review Board", "dwm", "register",
    ["Table: quality, cost, delivery measures with daily targets", "Board layout and update responsibility"]),
  p("daily-meeting", "Daily Review Meeting Format and Minutes", "dwm", "text",
    ["Agenda (yesterday's performance, abnormalities, today's plan)", "Minutes format with actions"], ["M2", "M3"]),

  // ---------- Maintenance ----------
  p("machine-list", "Machine and Equipment List", "maintenance", "register",
    ["Table: machine id, name, make, capacity, location, criticality"]),
  p("pm-schedule", "Preventive Maintenance Schedule and Checklists", "maintenance", "register",
    ["Annual PM plan per machine", "Machine-specific PM checklist points"]),
  p("breakdown-register", "Breakdown Register with MTTR and MTBF", "maintenance", "register",
    ["Table: date, machine, problem, start, end, downtime, root cause, action", "MTTR and MTBF formulas and monthly trend table"]),
  p("calibration-plan", "Instrument List and Calibration Schedule", "maintenance", "register",
    ["Table: instrument, id, range, least count, calibration frequency, last date, due date, agency"]),

  // ---------- Process control ----------
  p("process-flow", "Process Flow Chart", "process", "visual",
    ["Every process step from raw material receipt to dispatch", "Inspection points marked"]),
  p("critical-processes", "Critical Process List and Control Plan", "process", "register",
    ["Table: process, critical parameter, specification, monitoring method, frequency, reaction plan"]),
  p("process-sop", "Standard Operating Procedure for a Critical Process", "process", "text",
    ["Purpose, scope, responsibility", "Step-by-step procedure", "Safety and quality points", "Records"]),

  // ---------- Product quality and safety ----------
  p("product-spec", "Product Specifications and Testing Plan", "product", "register",
    ["Table: product, characteristic, specification/standard, test method, frequency, lab"]),

  // ---------- Material management ----------
  p("inventory-policy", "Inventory Control Procedure (Min/Max, FIFO)", "material", "text",
    ["Min/max levels approach", "Receipt, storage, identification, FIFO, issue", "Safe handling", "Stock verification"]),
  p("stock-levels", "Material Min-Max Level Sheet", "material", "register",
    ["Table: material, unit, consumption/month, lead time, min, max, reorder level"]),

  // ---------- Energy ----------
  p("energy-plan", "Energy Management Plan and Saving Targets", "energy", "text",
    ["Energy sources and major users", "Baseline consumption and specific energy consumption", "Saving targets and action list", "Monitoring and responsibility"]),
  p("energy-tracker", "Monthly Energy Consumption Tracker", "energy", "register",
    ["Table: month, units consumed, production, specific consumption, target, remarks"]),

  // ---------- Environment ----------
  p("aspect-register", "Environmental Aspect and Impact Register", "environment", "register",
    ["Table: activity, aspect, impact, legal requirement, control, significance"]),
  p("waste-register", "Waste, Effluent and Emission Management Record", "environment", "register",
    ["Table: waste type, source, quantity/month, storage, disposal method, authorised agency"]),

  // ---------- Measurement and analysis ----------
  p("kpi-dashboard", "KPI Dashboard (Defects, Rework, Rejection)", "measurement", "visual",
    ["Monthly KPIs with targets", "Trend and actions"]),
  p("customer-satisfaction", "Customer Satisfaction Survey and Analysis", "measurement", "text",
    ["Survey format with rating scale", "Analysis method and action on low scores"]),

  // ---------- Progress reviews ----------
  p("progress-review", "Progress Review Report", null, "text",
    ["Period covered and visits", "Status of each action in the action plan", "Evidence put in place per parameter", "Pending actions with new dates", "Readiness assessment"], ["M2", "M3"]),
  p("readiness-checklist", "Certification Readiness Checklist", null, "register",
    ["Table: parameter, requirement, evidence available (Y/N), document reference, remarks"], ["M3"]),
];

export const docTypeById = (id: string) => DOC_TYPES.find((d) => d.id === id);
export const parameterById = (id: string) => PARAMETERS.find((x) => x.id === id);

export function parametersFor(level: Level): Parameter[] {
  return PARAMETERS.filter((x) => x.levels.includes(level));
}

export function docTypesFor(level: Level, milestone: Milestone): DocType[] {
  const params = new Set(parametersFor(level).map((x) => x.id));
  return DOC_TYPES.filter(
    (d) => d.milestones.includes(milestone) && (d.parameter === null || params.has(d.parameter)),
  );
}
