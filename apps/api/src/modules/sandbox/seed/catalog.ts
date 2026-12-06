// Global material catalog (SDD §23, P48). Every botanical name was verified on 6 Dec 2026:
// POWO (Kew) refuses automated requests (HTTP 403), so each name was checked against Kew's IPNI
// (name record) and the GBIF backbone (accepted status; built on Kew's World Checklist). All 11 are
// ACCEPTED, exact matches. POWO taxon pages use the IPNI id, so the POWO URL below is that record.
// Families follow current classification (APG IV / GBIF). Guduchi is an alias of Giloy.
import type { Db } from '../../../core/command/types.js';
import type { Tx } from '../../../db/tx.js';

const powo = (ipni: string) => `https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:${ipni}`;

export const MATERIALS = [
  // Withania somnifera (L.) Dunal · Solanaceae · IPNI 821709-1 · GBIF 2928840
  {
    key: 'ashwagandha',
    botanicalName: 'Withania somnifera',
    plantPart: 'ROOT',
    commonNames: ['Ashwagandha'],
    hi: ['अश्वगंधा'],
    mr: ['अश्वगंधा'],
    source: powo('821709-1'),
  },
  // Asparagus racemosus Willd. · Asparagaceae · IPNI 531271-1 · GBIF 2768632
  {
    key: 'shatavari',
    botanicalName: 'Asparagus racemosus',
    plantPart: 'ROOT',
    commonNames: ['Shatavari'],
    hi: ['शतावरी'],
    mr: ['शतावरी'],
    source: powo('531271-1'),
  },
  // Tinospora cordifolia (Willd.) Miers ex Hook.f. & Thomson · Menispermaceae · IPNI 907828-1 · GBIF 7520328
  {
    key: 'giloy',
    botanicalName: 'Tinospora cordifolia',
    plantPart: 'STEM',
    commonNames: ['Giloy', 'Guduchi'],
    hi: ['गिलोय', 'गुडूची'],
    mr: ['गुळवेल'],
    source: powo('907828-1'),
  },
  // Ocimum tenuiflorum L. · Lamiaceae · IPNI 453130-1 · GBIF 2927100
  {
    key: 'tulsi',
    botanicalName: 'Ocimum tenuiflorum',
    plantPart: 'LEAF',
    commonNames: ['Tulsi', 'Holy basil'],
    hi: ['तुलसी'],
    mr: ['तुळस'],
    source: powo('453130-1'),
  },
  // Bacopa monnieri (L.) Wettst. · Plantaginaceae · IPNI 1072674-2 · GBIF 3171169
  {
    key: 'brahmi',
    botanicalName: 'Bacopa monnieri',
    plantPart: 'WHOLE_PLANT',
    commonNames: ['Brahmi'],
    hi: ['ब्राह्मी'],
    mr: ['ब्राह्मी'],
    source: powo('1072674-2'),
  },
  // Phyllanthus emblica L. · Phyllanthaceae · IPNI 353838-1 · GBIF 5381660
  {
    key: 'amla',
    botanicalName: 'Phyllanthus emblica',
    plantPart: 'FRUIT',
    commonNames: ['Amla', 'Indian gooseberry'],
    hi: ['आंवला'],
    mr: ['आवळा'],
    source: powo('353838-1'),
  },
  // Terminalia chebula Retz. · Combretaceae · IPNI 171037-1 · GBIF 3189388
  {
    key: 'haritaki',
    botanicalName: 'Terminalia chebula',
    plantPart: 'FRUIT',
    commonNames: ['Haritaki'],
    hi: ['हरड़'],
    mr: ['हिरडा'],
    source: powo('171037-1'),
  },
  // Azadirachta indica A.Juss. · Meliaceae · IPNI 1213180-2 · GBIF 3190474
  {
    key: 'neem',
    botanicalName: 'Azadirachta indica',
    plantPart: 'LEAF',
    commonNames: ['Neem'],
    hi: ['नीम'],
    mr: ['कडुनिंब'],
    source: powo('1213180-2'),
  },
  // Curcuma longa L. · Zingiberaceae · IPNI 796451-1 · GBIF 2757624
  {
    key: 'turmeric',
    botanicalName: 'Curcuma longa',
    plantPart: 'RHIZOME',
    commonNames: ['Turmeric', 'Haldi'],
    hi: ['हल्दी'],
    mr: ['हळद'],
    source: powo('796451-1'),
  },
  // Terminalia arjuna (Roxb. ex DC.) Wight & Arn. · Combretaceae · IPNI 170962-1 · GBIF 3699548
  {
    key: 'arjuna',
    botanicalName: 'Terminalia arjuna',
    plantPart: 'BARK',
    commonNames: ['Arjuna'],
    hi: ['अर्जुन'],
    mr: ['अर्जुन'],
    source: powo('170962-1'),
  },
  // Chlorophytum borivilianum Santapau & R.R.Fern. · Asparagaceae · IPNI 532771-1 · GBIF 2774899
  {
    key: 'safed_musli',
    botanicalName: 'Chlorophytum borivilianum',
    plantPart: 'ROOT',
    commonNames: ['Safed musli'],
    hi: ['सफ़ेद मूसली'],
    mr: ['सफेद मुसळी'],
    source: powo('532771-1'),
  },
] as const;
export type MaterialKey = (typeof MATERIALS)[number]['key'];

/** Upsert the catalog (idempotent); returns material ids by key. Reference data, not story. */
export async function seedCatalog(db: Db | Tx): Promise<Record<MaterialKey, string>> {
  const ids = {} as Record<MaterialKey, string>;
  for (const m of MATERIALS) {
    const data = {
      commonNames: [...m.commonNames],
      regionalNames: { hi: [...m.hi], mr: [...m.mr] },
    };
    const row = await db.material.upsert({
      where: {
        botanicalName_plantPart: { botanicalName: m.botanicalName, plantPart: m.plantPart },
      },
      update: data,
      create: {
        id: crypto.randomUUID(),
        botanicalName: m.botanicalName,
        plantPart: m.plantPart,
        ...data,
      },
      select: { id: true },
    });
    ids[m.key] = row.id;
  }
  return ids;
}
