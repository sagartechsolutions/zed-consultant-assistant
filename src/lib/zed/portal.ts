import { PARAMETERS, type Parameter } from "./catalogue";
import type { Milestone } from "./types";

/**
 * What the ZED consultancy portal asks the consultant to type, per milestone.
 * Field names and requirement wording follow the portal (studied Dec 2026).
 */

export interface PortalRequirement { no: string; text: string }

/**
 * Silver assessment items as numbered on the portal (54 items, parameters 1–14).
 * Silver numbering differs from the Gold training material for parameters 2, 3, 11, 12 and 13.
 */
const SILVER: Record<number, string[]> = {
  1: [
    "Roles & Responsibilities at all levels are clearly defined & documented",
    "Organogram is established",
    "Organisational performance including regulatory compliances, quality, product & occupational safety and environmental performance is reviewed regularly for compliance and meeting the set objectives",
  ],
  2: [
    "SOPs for cleaning & hygiene are in place addressing the nature of products, processes, customer & regulatory requirements",
    "All equipment, tools, work spaces & areas are maintained clean, uncluttered & organized as per the SOPs & requirements",
    "Cleanliness & hygiene is propagated & emphasized across the organisation",
    "Mechanism for periodic audit for cleaning, hygiene & cleaning validation (wherever applicable) is in place",
  ],
  3: [
    "Formal safety policy is in place",
    "Systems are in place to identify all safety aspects and communicate regularly to all employees and contract workers, impart regular safety trainings, ensure that relevant PPEs are used, and conduct mock drills involving employees and contract workers",
    "The organisation has implemented all relevant safety systems, a mechanism for investigation of accidents/incidents/near-misses with RCA and CAPA, periodic mock drills and periodic safety audits",
    "Periodic review of safety systems & performance is conducted by the Senior Management",
  ],
  4: [
    "Adherence to process delivery contracts is measured and monitored",
    "Mechanism to periodically review the delivery performance by the Senior management is in place",
  ],
  5: [
    "Quality Policy is in place",
    "Quality requirements for products and processes are established and monitored",
    "Training is imparted to all relevant people",
    "Periodic quality audits are in place",
    "Root Cause Analysis (RCA), Corrective and Preventive Action (CAPA) processes are in place",
    "Mechanism of Review of Quality Management System by Senior management is in place",
  ],
  6: [
    "HR Processes are defined",
    "People development plans including induction training and employee engagement is in place for all employees",
    "Detailed technical skill mapping in place extending to soft skills, environmental, safety and energy conservation areas backed with training for deploying people for different activities",
    "Review mechanism of people development and engagement plans/initiatives",
  ],
  7: [
    "Process to set & review targets for Quality, Cost & Delivery (QCD) is in place",
    "Daily targets on QCD are suitably displayed and all relevant employees are aware",
    "Status & trends on QCD are displayed and shared",
    "Root Cause Analysis (RCA), Corrective and Preventive Action (CAPA) processes are in place",
    "Mechanism to review the effectiveness of Daily Works Management is in place",
  ],
  8: [
    "Preventive Maintenance and calibration plan, as applicable, is in place for all critical machines/equipment/devices",
    "Maintenance and calibration, as applicable, are carried out periodically, as per the plan",
    "Root Cause Analysis (RCA), Corrective and Preventive Action (CAPA) processes are in place",
    "Trends of Mean Time To Repair (MTTR) & Mean Time Between Failure (MTBF) are reviewed",
  ],
  9: [
    "Critical processes are proactively planned and established considering the process control requirements based on product, process, customer, organizational & legal requirements",
    "SOPs for control of all critical processes are established",
    "Monitoring of the critical processes is in place",
    "Root Cause Analysis (RCA), Corrective and Preventive Action (CAPA) processes are in place",
  ],
  10: [
    "All relevant product quality and safety requirements are identified",
    "The relevant product quality and safety requirements are fulfilled through requisite testing/certification, as applicable",
    "Root Cause Analysis (RCA), Corrective and Preventive Action (CAPA) processes are in place",
    "Mechanism of review of product quality & safety by Senior management is in place",
  ],
  11: [
    "Material management planning is done for maintaining optimal inventory",
    "Inventory control mechanism is in place",
    "SOPs/processes are established for ensuring timely availability of materials and suitable handling & management of the materials to reduce contamination, damages, losses, unintended hazards etc.",
    "Root Cause Analysis (RCA), Corrective and Preventive Action (CAPA) processes are in place",
  ],
  12: [
    "All energy sources are identified & targets are set for energy saving",
    "Employees are trained in energy management",
    "Periodic energy audits are in place",
    "Root Cause Analysis (RCA) and Corrective and Preventive Action (CAPA) processes are in place",
  ],
  13: [
    "Systems are in place to identify and manage the emissions, effluent discharge and waste management to conform to regulations/norms, the plant, equipment and systems required, and monitoring of applicable parameters",
    "Root Cause Analysis (RCA), Corrective and Preventive Actions (CAPA) processes are in place",
    "Employees are trained on Environment Management Systems",
    "Periodic Environmental audits are conducted",
  ],
  14: [
    "Processes to establish targets, measure & periodically review Defects, Rework, Rejection and Customer Satisfaction, by the Senior management, are in place",
    "Root Cause Analysis (RCA), Corrective Action and Preventive Action (CAPA) processes are in place",
  ],
};

export interface PortalParameter { parameter: Parameter; requirements: PortalRequirement[] }

/** Requirements in portal order for the target level. Gold uses the Gold training material numbering. */
export function portalRequirements(level: "silver" | "gold"): PortalParameter[] {
  if (level === "gold") {
    return PARAMETERS.map((p) => ({ parameter: p, requirements: p.requirements.map(({ no, text }) => ({ no, text })) }));
  }
  return PARAMETERS.filter((p) => SILVER[p.no]).map((p) => ({
    parameter: p,
    requirements: SILVER[p.no].map((text, i) => ({ no: `${p.no}.${i + 1}`, text })),
  }));
}

// ---------------------------------------------------------------------------
// Fields the portal shows, in its own order and wording
// ---------------------------------------------------------------------------

export interface PortalField { key: string; label: string; section: string; kind: "text" | "choice" | "number"; options?: string[] }

export const M1_FIELDS: PortalField[] = [
  { key: "conformance", label: "Conformance", section: "Basic Diagnostic Study", kind: "choice", options: ["Yes", "No", "Partial"] },
  { key: "gaps", label: "Gaps identified", section: "Basic Diagnostic Study", kind: "text" },
  { key: "studyRemarks", label: "Remarks, if any", section: "Basic Diagnostic Study", kind: "text" },
  { key: "plannedActivities", label: "Planned activities", section: "Handholding Action Plan", kind: "text" },
  { key: "estimatedDays", label: "Estimated time (in days)", section: "Handholding Action Plan", kind: "number" },
  { key: "planRemarks", label: "Remarks, if any", section: "Handholding Action Plan", kind: "text" },
  { key: "technology", label: "Suggested technology intervention", section: "Technology Intervention", kind: "text" },
  { key: "technologyRationale", label: "Rationale for technology intervention", section: "Technology Intervention", kind: "text" },
  { key: "technologyRemarks", label: "Remarks, if any", section: "Technology Intervention", kind: "text" },
];

export const PROGRESS_FIELDS: PortalField[] = [
  { key: "completed", label: "Is proposed activity completed", section: "Progress Review", kind: "choice", options: ["Yes", "Partial", "No"] },
  { key: "remarks", label: "Remarks, if any", section: "Progress Review", kind: "text" },
];

export const MEETING_FIELDS: Record<Milestone, PortalField[]> = {
  M1: [
    { key: "openingRemark", label: "Opening meeting: consultant remark", section: "Opening Meeting", kind: "text" },
    { key: "zedTrainingRemark", label: "Training on ZED (awareness): consultant remark", section: "Trainings", kind: "text" },
    { key: "hapTrainingRemark", label: "Training on handholding implementation plan: consultant remark", section: "Trainings", kind: "text" },
    { key: "closingRemark", label: "Closing meeting: consultant remark", section: "Closing Meeting", kind: "text" },
    { key: "finalComments", label: "Consultant final comments", section: "Closing Meeting", kind: "text" },
  ],
  M2: [
    { key: "openingRemark", label: "Opening meeting: consultant remark", section: "Opening Meeting", kind: "text" },
    { key: "hapTrainingRemark", label: "Training on handholding implementation plan: consultant remark", section: "Trainings", kind: "text" },
    { key: "closingRemark", label: "Closing meeting: consultant remark", section: "Closing Meeting", kind: "text" },
    { key: "finalComments", label: "Consultant final comments", section: "Closing Meeting", kind: "text" },
  ],
  M3: [
    { key: "openingRemark", label: "Opening meeting: consultant remark", section: "Opening Meeting", kind: "text" },
    { key: "closingRemark", label: "Closing meeting: consultant remark", section: "Closing Meeting", kind: "text" },
    { key: "finalComments", label: "Consultant final comments", section: "Closing Meeting", kind: "text" },
  ],
};

export const fieldsFor = (milestone: Milestone) => (milestone === "M1" ? M1_FIELDS : PROGRESS_FIELDS);
