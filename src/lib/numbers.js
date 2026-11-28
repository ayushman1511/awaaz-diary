// Spoken Hindi / English / Devanagari number words -> digits.
// "ek sau pachaas" -> "150", "one fifty" -> "150", "saade saat" -> "7.5", "१५०" -> "150"

const ROMAN_1_99 = [
  null, 'ek', 'do', 'teen', 'char', 'paanch', 'chhe', 'saat', 'aath', 'nau', 'das',
  'gyarah', 'barah', 'terah', 'chaudah', 'pandrah', 'solah', 'satrah', 'atharah', 'unnis', 'bees',
  'ikkis', 'baais', 'teis', 'chaubis', 'pachis', 'chhabbis', 'sattais', 'atthais', 'untis', 'tees',
  'ikattis', 'battis', 'taintis', 'chautis', 'paintis', 'chhattis', 'saintis', 'adtis', 'untalis', 'chalis',
  'iktalis', 'bayalis', 'taintalis', 'chavalis', 'paintalis', 'chhiyalis', 'saintalis', 'adtalis', 'unchas', 'pachas',
  'ikyavan', 'bavan', 'tirpan', 'chauvan', 'pachpan', 'chhappan', 'sattavan', 'atthavan', 'unsath', 'saath',
  'iksath', 'basath', 'tirsath', 'chausath', 'painsath', 'chhiyasath', 'sadsath', 'adsath', 'unhattar', 'sattar',
  'ikhattar', 'bahattar', 'tihattar', 'chauhattar', 'pachhattar', 'chhihattar', 'sathattar', 'athhattar', 'unasi', 'assi',
  'ikyasi', 'bayasi', 'tirasi', 'chaurasi', 'pachasi', 'chhiyasi', 'sattasi', 'atthasi', 'navasi', 'nabbe',
  'ikyanve', 'banve', 'tiranve', 'chauranve', 'pachanve', 'chhiyanve', 'sattanve', 'atthanve', 'ninyanve',
];

const DEVANAGARI_1_99 = [
  null, 'एक', 'दो', 'तीन', 'चार', 'पांच', 'छह', 'सात', 'आठ', 'नौ', 'दस',
  'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस', 'बीस',
  'इक्कीस', 'बाईस', 'तेईस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस', 'उनतीस', 'तीस',
  'इकतीस', 'बत्तीस', 'तैंतीस', 'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस', 'चालीस',
  'इकतालीस', 'बयालीस', 'तैंतालीस', 'चवालीस', 'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास', 'पचास',
  'इक्यावन', 'बावन', 'तिरपन', 'चौवन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन', 'उनसठ', 'साठ',
  'इकसठ', 'बासठ', 'तिरसठ', 'चौंसठ', 'पैंसठ', 'छियासठ', 'सड़सठ', 'अड़सठ', 'उनहत्तर', 'सत्तर',
  'इकहत्तर', 'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छिहत्तर', 'सतहत्तर', 'अठहत्तर', 'उन्यासी', 'अस्सी',
  'इक्यासी', 'बयासी', 'तिरासी', 'चौरासी', 'पचासी', 'छियासी', 'सत्तासी', 'अट्ठासी', 'नवासी', 'नब्बे',
  'इक्यानवे', 'बानवे', 'तिरानवे', 'चौरानवे', 'पचानवे', 'छियानवे', 'सत्तानवे', 'अट्ठानवे', 'निन्यानवे',
];

const ENGLISH = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90,
};

// Common alternate romanisations people (and speech engines) produce.
const ROMAN_ALIASES = {
  chaar: 4, panch: 5, paanch: 5, chhah: 6, chah: 6, che: 6, chhe: 6, sat: 7, aat: 8, aath: 8,
  gyaarah: 11, gyara: 11, baarah: 12, bara: 12, pandra: 15, pandrah: 15, satra: 17, athara: 18, unnees: 19,
  bis: 20, ikkees: 21, bais: 22, chaubees: 24, pachchis: 25, pachees: 25, pachchees: 25, chhabbees: 26,
  tis: 30, untees: 29, chaalis: 40, chalees: 40, chaalees: 40, pachaas: 50, pachaas_: 50, pachchas: 50,
  sath: 60, saath: 60, sattar: 70, satar: 70, assee: 80, asi: 80, nabbe: 90, nabe: 90, navve: 90, nabbey: 90,
  pachanave: 95, pachaanve: 95, sau: 100,
};

const DEVANAGARI_ALIASES = { 'पाँच': 5, 'छः': 6, 'छे': 6, 'नब्बे': 90, 'पचपन': 55 };

const WORD = new Map();
ROMAN_1_99.forEach((w, i) => w && WORD.set(w, i));
DEVANAGARI_1_99.forEach((w, i) => w && WORD.set(w, i));
Object.entries(ENGLISH).forEach(([w, n]) => WORD.set(w, n));
Object.entries(ROMAN_ALIASES).forEach(([w, n]) => n < 100 && WORD.set(w, n));
Object.entries(DEVANAGARI_ALIASES).forEach(([w, n]) => WORD.set(w, n));

const HUNDRED = new Set(['sau', 'so', 'hundred', 'सौ', 'सो']);
const THOUSAND = new Set(['hazaar', 'hazar', 'thousand', 'हज़ार', 'हजार']);
const HALF_PLUS = new Set(['saade', 'sade', 'saadhe', 'साढ़े', 'साढे']);
const FRACTIONS = { dedh: 1.5, 'डेढ़': 1.5, 'डेढ': 1.5, dhai: 2.5, dhaai: 2.5, 'ढाई': 2.5 };

const DEV_DIGITS = '०१२३४५६७८९';

export function devanagariDigitsToAscii(s) {
  return s.replace(/[०-९]/g, (d) => String(DEV_DIGITS.indexOf(d)));
}

function fmt(n) {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10);
}

/** Replace spoken number phrases with digits. Non-number words are kept as-is. */
export function wordsToDigits(input) {
  const text = devanagariDigitsToAscii(input);
  // Keep separators like "/" and "," as their own tokens.
  const tokens = text.split(/(\s+|[,/?!।]+)/).filter((t) => t !== '');
  const out = [];
  let acc = null; // running number
  let unitRun = null; // last small number (for "one fifty" style)
  let half = false;
  let pendingWs = '';

  const flush = () => {
    if (acc !== null) {
      out.push(fmt(acc + (half ? 0.5 : 0)));
      acc = null;
      unitRun = null;
      half = false;
    } else if (half) {
      out.push('saade');
      half = false;
    }
  };

  for (const raw of tokens) {
    if (/^\s+$/.test(raw)) {
      pendingWs = raw;
      continue;
    }
    const tok = raw.toLowerCase().replace(/-/g, ' ').trim();
    const parts = tok.split(' ');
    // Hyphenated English like "one-fifty" -> treat each part
    if (parts.length > 1 && parts.every((p) => WORD.has(p) || HUNDRED.has(p))) {
      for (const p of parts) step(p);
      continue;
    }
    step(tok, raw);
  }
  flush();
  return out.join(' ').replace(/\s+([,/?!।])/g, '$1').replace(/([/])\s+/g, '$1').replace(/\s+/g, ' ').trim();

  function step(tok, raw = tok) {
    if (HALF_PLUS.has(tok)) {
      flush();
      half = true;
      return;
    }
    if (FRACTIONS[tok] !== undefined) {
      flush();
      acc = FRACTIONS[tok];
      return;
    }
    if (/^\d+(\.\d+)?$/.test(tok)) {
      const n = parseFloat(tok);
      if (acc !== null && acc >= 100 && acc % 100 === 0 && n < 100) {
        acc += n; // "1 sau 50" / "100 50"
      } else if (acc !== null && unitRun !== null && acc < 10 && n >= 10 && n < 100) {
        acc = acc * 100 + n; // "1 50" -> 150
      } else {
        flush();
        acc = n;
        unitRun = n < 10 ? n : null;
      }
      return;
    }
    if (HUNDRED.has(tok) && (acc !== null || tok !== 'so')) {
      acc = (acc ?? 1) * 100;
      unitRun = null;
      return;
    }
    if (THOUSAND.has(tok)) {
      acc = (acc ?? 1) * 1000;
      unitRun = null;
      return;
    }
    if (WORD.has(tok)) {
      const n = WORD.get(tok);
      if (acc === null) {
        acc = n;
        unitRun = n < 10 ? n : null;
      } else if (acc >= 100 && acc % 100 === 0) {
        acc += n;
        unitRun = null;
      } else if (unitRun !== null && n >= 10) {
        acc = acc * 100 + n; // "one fifty" -> 150, "ek pachaas" -> 150
        unitRun = null;
      } else if (acc >= 20 && acc % 10 === 0 && n < 10 && ENGLISH[tok] !== undefined) {
        acc += n; // "forty five"
      } else {
        flush();
        acc = n;
        unitRun = n < 10 ? n : null;
      }
      return;
    }
    flush();
    out.push(raw);
  }
}
