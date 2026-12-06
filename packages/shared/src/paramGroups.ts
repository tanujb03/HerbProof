// Parameter groups for the public passport (SDD §12.7, P47): tests are summarised per group, never
// as raw values. Codes are spec parameter codes (upper case, e.g. PB, TOTAL_ASH).
export const PARAM_GROUPS = ['HEAVY_METALS', 'PHYSICAL', 'MICROBIAL', 'MARKERS', 'OTHER'] as const;
export type ParamGroup = (typeof PARAM_GROUPS)[number];

const BY_CODE: Record<string, ParamGroup> = {
  // Heavy metals (Pb, Cd, As, Hg)
  PB: 'HEAVY_METALS',
  LEAD: 'HEAVY_METALS',
  CD: 'HEAVY_METALS',
  CADMIUM: 'HEAVY_METALS',
  AS: 'HEAVY_METALS',
  ARSENIC: 'HEAVY_METALS',
  HG: 'HEAVY_METALS',
  MERCURY: 'HEAVY_METALS',
  // Physical (ash, foreign matter, loss on drying, extractives)
  LOD: 'PHYSICAL',
  MOISTURE: 'PHYSICAL',
  TOTAL_ASH: 'PHYSICAL',
  ACID_INSOLUBLE_ASH: 'PHYSICAL',
  FOREIGN_MATTER: 'PHYSICAL',
  WATER_SOLUBLE_EXTRACTIVE: 'PHYSICAL',
  ALCOHOL_SOLUBLE_EXTRACTIVE: 'PHYSICAL',
  PARTICLE_SIZE: 'PHYSICAL',
  // Microbial (counts, pathogens and fungal toxins)
  TAMC: 'MICROBIAL',
  TYMC: 'MICROBIAL',
  E_COLI: 'MICROBIAL',
  SALMONELLA: 'MICROBIAL',
  S_AUREUS: 'MICROBIAL',
  P_AERUGINOSA: 'MICROBIAL',
  AFLATOXINS: 'MICROBIAL',
  AFLATOXIN_B1: 'MICROBIAL',
  // Markers (identity / content of characteristic constituents)
  WITHANOLIDES: 'MARKERS',
  WITHAFERIN_A: 'MARKERS',
  BACOSIDES: 'MARKERS',
  CURCUMINOIDS: 'MARKERS',
  ANDROGRAPHOLIDE: 'MARKERS',
  PIPERINE: 'MARKERS',
  GLYCYRRHIZIN: 'MARKERS',
  TLC_IDENTITY: 'MARKERS',
  HPTLC_IDENTITY: 'MARKERS',
};

export function paramGroup(code: string): ParamGroup {
  return BY_CODE[code.toUpperCase()] ?? 'OTHER';
}
