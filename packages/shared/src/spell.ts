// Spell a quantity out in words for the submit read-back (screen 08, P61): integer grams in, words out
// (en / hi / mr), up to 999,999.999 kg. English uses international grouping (thousand); Hindi and
// Marathi use the Indian system (हज़ार / लाख). Never floats: the grams are split with bigint maths.

export type SpellLocale = 'en' | 'hi' | 'mr';

export const SPELL_MAX_GRAMS = 999_999_999n;

const EN_ONES = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];
const EN_TENS = [
  '',
  '',
  'twenty',
  'thirty',
  'forty',
  'fifty',
  'sixty',
  'seventy',
  'eighty',
  'ninety',
];

/** Hindi 0–99 (each number has its own word). */
export const HI_0_99 = [
  'शून्य',
  'एक',
  'दो',
  'तीन',
  'चार',
  'पाँच',
  'छह',
  'सात',
  'आठ',
  'नौ',
  'दस',
  'ग्यारह',
  'बारह',
  'तेरह',
  'चौदह',
  'पंद्रह',
  'सोलह',
  'सत्रह',
  'अठारह',
  'उन्नीस',
  'बीस',
  'इक्कीस',
  'बाईस',
  'तेईस',
  'चौबीस',
  'पच्चीस',
  'छब्बीस',
  'सत्ताईस',
  'अट्ठाईस',
  'उनतीस',
  'तीस',
  'इकतीस',
  'बत्तीस',
  'तैंतीस',
  'चौंतीस',
  'पैंतीस',
  'छत्तीस',
  'सैंतीस',
  'अड़तीस',
  'उनतालीस',
  'चालीस',
  'इकतालीस',
  'बयालीस',
  'तैंतालीस',
  'चवालीस',
  'पैंतालीस',
  'छियालीस',
  'सैंतालीस',
  'अड़तालीस',
  'उनचास',
  'पचास',
  'इक्यावन',
  'बावन',
  'तिरपन',
  'चौवन',
  'पचपन',
  'छप्पन',
  'सत्तावन',
  'अट्ठावन',
  'उनसठ',
  'साठ',
  'इकसठ',
  'बासठ',
  'तिरसठ',
  'चौंसठ',
  'पैंसठ',
  'छियासठ',
  'सड़सठ',
  'अड़सठ',
  'उनहत्तर',
  'सत्तर',
  'इकहत्तर',
  'बहत्तर',
  'तिहत्तर',
  'चौहत्तर',
  'पचहत्तर',
  'छिहत्तर',
  'सतहत्तर',
  'अठहत्तर',
  'उन्यासी',
  'अस्सी',
  'इक्यासी',
  'बयासी',
  'तिरासी',
  'चौरासी',
  'पचासी',
  'छियासी',
  'सत्तासी',
  'अट्ठासी',
  'नवासी',
  'नब्बे',
  'इक्यानवे',
  'बानवे',
  'तिरानवे',
  'चौरानवे',
  'पंचानवे',
  'छियानवे',
  'सत्तानवे',
  'अट्ठानवे',
  'निन्यानवे',
];

/** Marathi 0–99. */
export const MR_0_99 = [
  'शून्य',
  'एक',
  'दोन',
  'तीन',
  'चार',
  'पाच',
  'सहा',
  'सात',
  'आठ',
  'नऊ',
  'दहा',
  'अकरा',
  'बारा',
  'तेरा',
  'चौदा',
  'पंधरा',
  'सोळा',
  'सतरा',
  'अठरा',
  'एकोणीस',
  'वीस',
  'एकवीस',
  'बावीस',
  'तेवीस',
  'चोवीस',
  'पंचवीस',
  'सव्वीस',
  'सत्तावीस',
  'अठ्ठावीस',
  'एकोणतीस',
  'तीस',
  'एकतीस',
  'बत्तीस',
  'तेहतीस',
  'चौतीस',
  'पस्तीस',
  'छत्तीस',
  'सदतीस',
  'अडतीस',
  'एकोणचाळीस',
  'चाळीस',
  'एक्केचाळीस',
  'बेचाळीस',
  'त्रेचाळीस',
  'चव्वेचाळीस',
  'पंचेचाळीस',
  'सेहेचाळीस',
  'सत्तेचाळीस',
  'अठ्ठेचाळीस',
  'एकोणपन्नास',
  'पन्नास',
  'एक्कावन्न',
  'बावन्न',
  'त्रेपन्न',
  'चोपन्न',
  'पंचावन्न',
  'छप्पन्न',
  'सत्तावन्न',
  'अठ्ठावन्न',
  'एकोणसाठ',
  'साठ',
  'एकसष्ट',
  'बासष्ट',
  'त्रेसष्ट',
  'चौसष्ट',
  'पासष्ट',
  'सहासष्ट',
  'सदुसष्ट',
  'अडुसष्ट',
  'एकोणसत्तर',
  'सत्तर',
  'एकाहत्तर',
  'बाहत्तर',
  'त्र्याहत्तर',
  'चौऱ्याहत्तर',
  'पंच्याहत्तर',
  'शहात्तर',
  'सत्याहत्तर',
  'अठ्ठ्याहत्तर',
  'एकोणऐंशी',
  'ऐंशी',
  'एक्याऐंशी',
  'ब्याऐंशी',
  'त्र्याऐंशी',
  'चौऱ्याऐंशी',
  'पंच्याऐंशी',
  'शहाऐंशी',
  'सत्त्याऐंशी',
  'अठ्ठ्याऐंशी',
  'एकोणनव्वद',
  'नव्वद',
  'एक्याण्णव',
  'ब्याण्णव',
  'त्र्याण्णव',
  'चौऱ्याण्णव',
  'पंच्याण्णव',
  'शहाण्णव',
  'सत्त्याण्णव',
  'अठ्ठ्याण्णव',
  'नव्व्याण्णव',
];

function en99(n: number): string {
  if (n < 20) return EN_ONES[n] ?? '';
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o ? `${EN_TENS[t] ?? ''}-${EN_ONES[o] ?? ''}` : (EN_TENS[t] ?? '');
}
function en999(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? `${EN_ONES[h] ?? ''} hundred` : '', r ? en99(r) : ''].filter(Boolean).join(' ');
}
function enWords(n: number): string {
  if (n === 0) return EN_ONES[0] ?? 'zero';
  const th = Math.floor(n / 1000);
  const r = n % 1000;
  return [th ? `${en999(th)} thousand` : '', r ? en999(r) : ''].filter(Boolean).join(' ');
}

function hundredsIn(h: number, rest: number, locale: 'hi' | 'mr'): string {
  if (!h) return '';
  if (locale === 'hi') return `${HI_0_99[h] ?? ''} सौ`;
  // Marathi: शंभर (100 exactly), एकशे (1xx), दोनशे … नऊशे.
  if (h === 1) return rest ? 'एकशे' : 'शंभर';
  return `${MR_0_99[h] ?? ''}शे`;
}

/** Indian grouping: lakh (1,00,000) · thousand · hundred · 0–99. n < 10,00,000. */
function indicWords(n: number, locale: 'hi' | 'mr'): string {
  const table = locale === 'hi' ? HI_0_99 : MR_0_99;
  if (n === 0) return table[0] ?? '';
  const lakh = Math.floor(n / 100_000);
  const thousand = Math.floor((n % 100_000) / 1000);
  const hundred = Math.floor((n % 1000) / 100);
  const rest = n % 100;
  const parts = [
    lakh ? `${table[lakh] ?? ''} लाख` : '',
    thousand ? `${table[thousand] ?? ''} ${locale === 'hi' ? 'हज़ार' : 'हजार'}` : '',
    hundredsIn(hundred, rest, locale),
    rest ? (table[rest] ?? '') : '',
  ];
  return parts.filter(Boolean).join(' ');
}

/** Whole number 0–999,999 in words. */
export function spellNumber(n: number, locale: SpellLocale): string {
  if (!Number.isInteger(n) || n < 0 || n > 999_999) throw new RangeError('spellNumber: 0–999,999');
  return locale === 'en' ? enWords(n) : indicWords(n, locale);
}

const UNITS: Record<SpellLocale, { kg: [string, string]; g: [string, string]; and: string }> = {
  en: { kg: ['kilogram', 'kilograms'], g: ['gram', 'grams'], and: 'and' },
  hi: { kg: ['किलोग्राम', 'किलोग्राम'], g: ['ग्राम', 'ग्राम'], and: 'और' },
  mr: { kg: ['किलोग्रॅम', 'किलोग्रॅम'], g: ['ग्रॅम', 'ग्रॅम'], and: 'आणि' },
};

/** `120500n` g → "one hundred twenty kilograms and five hundred grams". */
export function spellKg(grams: bigint, locale: SpellLocale): string {
  if (grams < 0n || grams > SPELL_MAX_GRAMS) throw new RangeError('spellKg: 0–999,999.999 kg');
  const kg = Number(grams / 1000n);
  const g = Number(grams % 1000n);
  const u = UNITS[locale];
  const kgPart = `${spellNumber(kg, locale)} ${u.kg[kg === 1 ? 0 : 1]}`;
  if (g === 0) return kgPart;
  const gPart = `${spellNumber(g, locale)} ${u.g[g === 1 ? 0 : 1]}`;
  return kg === 0 ? gPart : `${kgPart} ${u.and} ${gPart}`;
}
