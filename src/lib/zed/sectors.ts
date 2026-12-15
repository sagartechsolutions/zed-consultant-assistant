/**
 * Sector guidance by NIC 2008 division, condensed from the official ZED
 * "Guidance Document" for each division (zed.msme.gov.in/guidance-document,
 * files ZED_Guidance_Document_NIC_Division_10 … 33, studied Dec 2026).
 *
 * Only items the guidance names for a sector are listed, keyed by parameter
 * number. They steer the AI towards what an assessor in that sector will look
 * for; they are not a checklist and never replace the company's own facts.
 */

type ByParam = Partial<Record<number, string[]>>;

export interface Sector {
  division: number;
  name: string;
  items: ByParam;
  note?: string;
}

/** Items the guidance repeats for most manufacturing divisions. */
const UTILITIES: ByParam = {
  12: ["Energy sources: grid electricity, diesel, coal, solar", "Boilers, chillers, thermic fluid (TF) heaters where present", "BEE star-rated equipment, VFDs, LED lighting, 3-phase motors", "Glass wool / ceramic wool insulation of hot lines"],
  13: ["NABL-accredited environmental testing", "ETP / STP / filters / scrubbers / cyclones as applicable", "Separate drains for domestic and process/wash water", "Hazardous waste and e-waste through authorised agencies", "Paint and thinner disposal"],
  19: ["Water, biomass and fossil-fuel consumption", "Zero liquid discharge (ZLD) approach and water recycling"],
};
const PRESSURE: string[] = ["Periodic hydraulic testing of boilers, vessels, jackets, coils and piping", "Warning signage on glass/ceramic wool insulated surfaces"];
const CHEMICAL_SAFETY: string[] = ["MSDS-based hazard classes (toxic, mutagenic, flammable, corrosive)", "IS 2379 colour coding of piping", "Acid/alkali spill protocol", "In-plant shower and eye wash", "Off-gas and indoor air-quality monitoring", "Mock evacuation drills for blast and fire", ...PRESSURE];
const CHEMICAL_PROCESS: string[] = ["Product-wise process flow diagram with equipment and piping tagged", "Critical parameters: temperature, pressure, pH, colour, filtrate clarity, particle size, moisture"];
const CHEMICAL_PRODUCT: string[] = ["BIS standard and REACH certification", "Acceptance sampling", "In-house laboratory", "Out-of-specification (OOS) handling"];
const FLAMMABLE_STORE: string[] = ["MSDS displayed at storage", "Flammable/explosive material behind a fire wall, in open space outside the warehouse", "Separate storage for rejected, expired and scrap material", "Shelf-life / expiry tracking"];
const FOOD: ByParam = {
  2: ["FSSAI hygiene requirements", "Pest control", "CIP/COP cleaning with cleaning validation", "Personal hygiene rules"],
  6: ["FSSAI food safety training"],
  9: ["Product-wise process flow diagram", "HACCP; temperature control as a critical process", "Traceability and mock recall", "IoT/sensor monitoring"],
  10: ["FSSAI raw material and finished goods testing (twice a year)", "Potable water testing to IS 10500:2012 (twice a year)", "FSSAI / USFDA / BIS / ISO 22000 as applicable", "Laboratory facility"],
  11: ["Shelf-life list", "Separate storage for raw material, finished goods, rejected and expired stock"],
  15: ["FSSAI licence or registration of vendors"],
};
const TEXTILE: ByParam = {
  3: ["Department-wise PPE (spinning, weaving prep, loom shed, grey checking, mending, packing)", "Needle guards, steel wire mesh cutting gloves", "MSDS-based material risk classification", ...PRESSURE],
  9: ["Product-wise process flow diagram", "Critical processes: layering, cutting, sewing, finishing"],
  10: ["BIS standard and SEDEX certification", "Azo-free dyes, formaldehyde-free chemicals", "Kids' wear safety standards", "Raw material testing with traceable reports"],
  11: ["Fire safety in fibre godowns and fabric stores", "Temperature/humidity control in spinning and fabric stores", "Monthly yarn yield report per lot/count", "Exhaust system in wet processing"],
  13: ["Mercerising and dyeing aspects"],
};
const ENGINEERING_FAB: ByParam = {
  3: [...PRESSURE, "Mock drills for blast and fire"],
  9: ["Critical processes: welding, threading, fabrication", "Process flow diagram with equipment tagging"],
  10: ["Shock and vibration tests", "BIS standard / CE marking", "Checks on weight, dimensions, material, colour, marking and labelling", "Laboratory facility"],
  11: ["MSDS classification of stored materials", "Flammable/explosive material behind a fire wall outside the warehouse"],
};
const METAL: ByParam = {
  2: ["Process cleaning; labelling of units and yards"],
  3: ["Acid/alkali spill protocol", "Off-gas ventilation", "Machine guarding during maintenance", "Blast and fire evacuation drills", ...PRESSURE],
  9: ["Critical processes: forging, welding, machining, punching", "Product-wise process flow diagram"],
  10: ["Mill test, tensile, mechanical property, salt spray and radiographic tests", "BIS / ASTM certification", "Item weight, dimensions, marking and labelling"],
  11: ["Separate storage for raw material, finished goods, rejects and expired stock", "Scrap segregation", "Flammables behind a fire wall outside the warehouse"],
  13: ["Dust, SOx, NOx, fumes and wash residues"],
  17: ["Muda, Mura, Muri in material flow and machining"],
};
const ELECTRICAL: ByParam = {
  2: ["Dust control near electrical equipment and switchboards", "Layout that isolates processes"],
  3: ["ESD protection", "Earthing of electrical machinery", "Rubber mats near electrical installations", "Ventilation / off-gas management", "Fire and blast evacuation drills"],
  9: ["Critical processes: soldering and brazing", "Product-wise process flow diagram"],
  10: ["BIS standard / CE marking", "Checks on dimensions, material, colour, marking and labelling", "Traceable test logs; laboratory facility"],
  11: ["Shelf-life / expiry tracking", "Slow-moving, non-moving and obsolete inventory classification", "Separate storage for rejects and expired stock"],
  13: ["Soldering and welding fumes", "E-waste", "Spill management"],
};
const WOOD_FURNITURE: ByParam = {
  2: ["Wood dust control"],
  3: ["Monthly fire-load assessment and fire-fighting equipment check", "Control of flammable finishing and foaming chemicals", "Fire-safe storage of plywood, fabric, foam, EPS", "Saw blade guarding; air filter on each woodworking machine", "Gloves for MS sheet handling"],
  9: ["Critical processes: powder coating, spot welding"],
  10: ["Baking oven calibration", "Impact, bend, cross-hatch adhesion, salt spray, nugget and carbon tests", "BIS standards"],
  11: ["FIFO for shelf-life items: powder coating powder, glues, post-forming laminates, batteries, proprietary chemicals"],
  13: ["Saw dust", "Polyol and isocyanate foaming chemicals", "Thinners, release agents, solvent-based glues", "Particle board and MDF off-cuts"],
  19: ["Biomass"],
};
const CHEMICAL: ByParam = {
  3: CHEMICAL_SAFETY,
  9: CHEMICAL_PROCESS,
  10: CHEMICAL_PRODUCT,
  11: FLAMMABLE_STORE,
  13: ["Chemical fumes and wash residues"],
};

function merge(...parts: ByParam[]): ByParam {
  const out: ByParam = {};
  for (const part of parts) {
    for (const [k, v] of Object.entries(part)) {
      const key = Number(k);
      out[key] = [...(out[key] ?? []), ...(v ?? [])];
    }
  }
  return out;
}

export const SECTORS: Sector[] = [
  { division: 10, name: "Food products", items: merge(FOOD, UTILITIES, { 13: ["Wash residues and chemical fumes", "E-waste"] }) },
  { division: 11, name: "Beverages", items: merge(FOOD, UTILITIES, { 14: ["Cost of poor quality"] }) },
  { division: 12, name: "Tobacco products", items: merge(FOOD, UTILITIES, { 2: ["Layout that isolates processes"], 3: ["Mock drills for blast and fire"] }) },
  { division: 13, name: "Textiles", items: merge(TEXTILE, UTILITIES) },
  { division: 14, name: "Wearing apparel", items: merge(TEXTILE, UTILITIES, { 3: ["Ear plugs, masks, aprons, eye glasses"] }) },
  { division: 15, name: "Leather and related products", items: merge(UTILITIES, { 3: ["Hydrogen sulphide gas monitoring (tanneries)", "Acid/alkali spill protocol", "MSDS", ...PRESSURE], 9: ["pH and colour as reaction criteria; filtrate clarity"], 10: ["BIS standard, REACH, CPSIA certification"], 11: ["MSDS; fire-walled separate storage for flammables"], 13: ["Hydrogen sulphide fumes", "Lime and chrome residues"] }) },
  { division: 16, name: "Wood and wood products (except furniture)", items: merge(WOOD_FURNITURE, UTILITIES, { 2: ["Dust-free area provisions"] }) },
  { division: 17, name: "Paper and paper products", items: merge(CHEMICAL, UTILITIES, { 9: ["Wash component concentration"] }) },
  { division: 18, name: "Printing and reproduction of recorded media", items: merge(CHEMICAL, UTILITIES, { 8: ["MTTR and MTBF"], 14: ["Defects, rework, rejection, COPQ"], 18: ["IoT, sensors, cloud, AI"] }) },
  { division: 19, name: "Coke and refined petroleum products", items: merge(CHEMICAL, UTILITIES, { 9: ["IoT/sensor monitoring"] }) },
  { division: 20, name: "Chemicals and chemical products", items: merge(CHEMICAL, UTILITIES) },
  {
    division: 21, name: "Pharmaceuticals, medicinal chemical and botanical products", items: merge(CHEMICAL, UTILITIES, { 14: ["COPQ: appraisal, prevention, internal and external failure costs"] }),
    note: "The published guidance for this division repeats the textile text, so chemical-industry items are used here. Check GMP / Schedule M and drug licence needs with the unit.",
  },
  { division: 22, name: "Rubber and plastics products", items: merge(CHEMICAL, UTILITIES, { 10: ["Item weight, dimensions, colour, marking"] }) },
  { division: 23, name: "Other non-metallic mineral products", items: merge(CHEMICAL, UTILITIES, { 10: ["Item weight, dimensions, colour, marking"] }) },
  { division: 24, name: "Basic metals", items: merge(METAL, UTILITIES) },
  { division: 25, name: "Fabricated metal products (except machinery)", items: merge(METAL, UTILITIES, { 2: ["5S; layout that isolates processes"], 19: ["Natural light and natural air-draft design"] }) },
  { division: 26, name: "Computer, electronic and optical products", items: merge(ELECTRICAL, UTILITIES, { 12: ["Plant load factor"] }) },
  { division: 27, name: "Electrical equipment", items: merge(ELECTRICAL, UTILITIES) },
  { division: 28, name: "Machinery and equipment n.e.c.", items: merge(ENGINEERING_FAB, UTILITIES) },
  { division: 29, name: "Motor vehicles, trailers and semi-trailers", items: merge(ENGINEERING_FAB, UTILITIES) },
  { division: 30, name: "Other transport equipment", items: merge(ENGINEERING_FAB, UTILITIES, { 3: ["In-plant shower and eye wash", "Off-gas and indoor air-quality monitoring"], 19: ["Natural light and natural air draft"] }) },
  { division: 31, name: "Furniture", items: merge(WOOD_FURNITURE, UTILITIES, { 3: ["In-plant shower and eye wash"] }) },
  { division: 32, name: "Other manufacturing", items: merge(ENGINEERING_FAB, UTILITIES, { 2: ["5S"], 3: ["In-plant shower and eye wash", "Off-gas and indoor air-quality monitoring"] }) },
  { division: 33, name: "Repair and installation of machinery and equipment", items: merge(ENGINEERING_FAB, UTILITIES, { 3: ["Machine guarding removed only under maintenance control"], 8: ["MTTR and MTBF"] }) },
];

export const sectorByDivision = (division: number | null | undefined) =>
  division == null ? undefined : SECTORS.find((s) => s.division === division);

/** Compact sector note for the AI prompt: only the parameters the document touches. */
export function sectorNotes(division: number | null | undefined, parameterNos: number[]): string {
  const sector = sectorByDivision(division);
  if (!sector) return "";
  const lines = parameterNos
    .filter((n) => sector.items[n]?.length)
    .map((n) => `P${n}: ${[...new Set(sector.items[n])].join("; ")}`);
  const head = `Sector: NIC ${sector.division} ${sector.name}.`;
  return [head, sector.note ?? "", ...lines].filter(Boolean).join("\n");
}
