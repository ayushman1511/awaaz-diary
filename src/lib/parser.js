// Rule-based extractor: works offline and without an API key.
// Input: what the ASHA said (Hindi / Hinglish / English, Devanagari or Roman).
// Output: the same JSON shape the LLM returns.
import { tokenize, nz } from './normalize.js';
import { matchPatient, similarPlace } from './fuzzy.js';
import { applyDangerRules } from './danger.js';
import { toRoman } from './translit.js';

export const VISIT_TYPES = ['antenatal', 'postnatal', 'newborn', 'immunization', 'tb_followup', 'general'];

export const EMPTY_RECORD = {
  patient_name: null,
  village: null,
  visit_type: null,
  pregnancy_month: null,
  bp_systolic: null,
  bp_diastolic: null,
  weight_kg: null,
  temperature_f: null,
  symptoms: [],
  medicines_status: null,
  danger_signs: [],
  next_action: null,
  follow_up_date: null,
  missing_fields: [],
};

const NEG = /^(nahi|nahin|nai|na|no|not|mat|nahim)$/;
const STOPPED = /^(band|chor|chod|chhod|chodi|stop|stoped|stopped|katm|katam|khatam|finished|skip|skipped|miss|missed)$/;
const TAKING = /^(le|leti|lete|leta|li|liya|lena|ka|kati|kate|kai|kana|kha|khati|pi|piti|taking|takes|took|take|eating|regular|roj)$/;
const SEVERE = /^(tej|bahut|jyada|severe|bayankar|kapi|bahot|tij|teji)$/;

// [code, regex over normalised text]
const SYMPTOMS = [
  ['bleeding', /\bkun\b|bled|bleed|blid|rakt ?srav|rakt\b/],
  ['headache', /\bs[ia]r ?(me |mein |men )?([a-z]+ )?dard|headake|headache|hedek/],
  ['blurred_vision', /dund|blur|najar kam|ank.{0,12}(kam dik|dund)/],
  ['convulsions', /daura|daure|jatke|jatka|convuls|mirgi|\bfits?\b/],
  ['swelling', /sujan|sujn|swel|suj gay/],
  ['fever', /bukar|fever|tap\b|bukaar/],
  ['cough', /kansi|kasi|cough|kaps/],
  ['vomiting', /ulti|vomit|ulati/],
  ['diarrhea', /dast|loose motion|diar/],
  ['breathless', /sans.{0,14}(taklip|diket|dikat|paresani|pul|tej|nahi)|breath/],
  ['weakness', /kamjor|weak|kamjori/],
  ['abdominal_pain', /pet ?(me |mein |men )?dard|stomach pain|pet dard/],
];

const SYMPTOM_LABELS = {
  bleeding: { hi: 'खून आना', en: 'bleeding' },
  headache: { hi: 'सिर दर्द', en: 'headache' },
  severe_headache: { hi: 'तेज़ सिर दर्द', en: 'severe headache' },
  blurred_vision: { hi: 'धुंधला दिखना', en: 'blurred vision' },
  convulsions: { hi: 'दौरा', en: 'convulsions' },
  swelling: { hi: 'सूजन', en: 'swelling' },
  fever: { hi: 'बुखार', en: 'fever' },
  cough: { hi: 'खांसी', en: 'cough' },
  vomiting: { hi: 'उल्टी', en: 'vomiting' },
  diarrhea: { hi: 'दस्त', en: 'diarrhoea' },
  breathless: { hi: 'साँस की तकलीफ़', en: 'breathlessness' },
  weakness: { hi: 'कमज़ोरी', en: 'weakness' },
  abdominal_pain: { hi: 'पेट दर्द', en: 'abdominal pain' },
  not_feeding: { hi: 'दूध नहीं पी रहा', en: 'not feeding' },
};
export const symptomLabel = (code, lang = 'hi') => SYMPTOM_LABELS[code]?.[lang] || code;

export const KNOWN_VILLAGES = ['Rampur', 'Sitapur', 'Chandpur', 'Madhopur', 'Barauli', 'Lalganj', 'Kesarganj'];

const FILLER = new Set(
  'aaj aj maine mene main mai mein me abhi haan han ha to toh visited visit gayi gai gaye gya gaya thi tha the hum ham okay ok so ji ab phir pir aur or'
    .split(' ')
    .map(nz),
);
const STOP = new Set(
  ('ki ka ke ko se me mein ne hai he thi tha hain gaon gav ganv village ghar house pregnant pregnent garbavati garbvati bp bipi mahine mahina month months ' +
    'her his she he got the a an saal varas year din baby bachi bacha beta beti navajat newborn tika tike vaccine tb tibi bukar fever kansi ulti iron ayaran goli dava davai anm ' +
    'blad presar sugar vajan vajn weight kilo kg delivery dilivari , / by bay bata over age umar')
    .split(' ')
    .map(nz),
);

function titleCase(s) {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

function isNegatedAt(tokens, idx, span = 4) {
  for (let i = idx; i < Math.min(tokens.length, idx + span); i++) if (NEG.test(tokens[i].n)) return true;
  return false;
}

/** index of the token where a regex over the joined normalised text matched */
function idxAt(lens, charIndex) {
  let pos = 0;
  for (let i = 0; i < lens.length; i++) {
    const end = pos + lens[i];
    if (charIndex <= end) return i;
    pos = end + 1;
  }
  return lens.length - 1;
}

const num = (s) => (s == null ? null : parseFloat(s));

export function parseVisit(transcript, { patients = [], today = new Date(), partial = false } = {}) {
  const { tokens, text } = tokenize(transcript || '');
  const rec = { ...EMPTY_RECORD, symptoms: [], danger_signs: [] };
  const t = ` ${text} `;
  // Match keywords against the loose form AND plain lower-case roman, so English
  // words survive ("fever" would otherwise normalise to "pever").
  const plainToks = tokens.map((x) => (x.n === ',' ? ',' : toRoman(x.raw).toLowerCase().replace(/[^a-z0-9./]/g, '') || x.n));
  const t2 = ` ${plainToks.join(' ')} `;
  const VARIANTS = [
    { text: t, lens: tokens.map((x) => x.n.length) },
    { text: t2, lens: plainToks.map((x) => x.length) },
  ];
  const find = (re) => {
    for (const v of VARIANTS) {
      const m = re.exec(v.text);
      if (m) return { m, idx: idxAt(v.lens, Math.max(0, m.index - 1)) };
    }
    return null;
  };
  const has = (re) => !!find(re);
  const mt = (re) => t.match(re) || t2.match(re);

  // ---------- Visit type ----------
  const pregnant = has(/pregn|prign|garbav|garbv|pet se|antenatal|anc\b/);
  const postnatal = has(/d[ei]liv[ae]?r|prasav|jacha|postnatal|pnc\b|janm diya/);
  const newborn = has(/nava?jat|new ?born|\bsisu|\bbaby|bachh?a\b|bachi\b|nav ?jat|din ka bacha|din ki bachi/);
  const immun = has(/\btik[ae]\b|tikakaran|vaccin|vaksin|immuni|bcg|polio|pentav|measles|kasra|\bmr\b/);
  const tb = has(/\btb\b|\btibi\b|tuberk|tuberc|\bdots\b|kay rog|ksay|ksai/);

  if (tb) rec.visit_type = 'tb_followup';
  else if (postnatal && !newborn) rec.visit_type = 'postnatal';
  else if (pregnant) rec.visit_type = 'antenatal';
  else if (immun) rec.visit_type = 'immunization';
  else if (newborn) rec.visit_type = 'newborn';
  else if (postnatal) rec.visit_type = 'postnatal';

  // ---------- Pregnancy month ----------
  const m = mt(/(\d{1,3}(?:\.\d)?) ?(?:va |van |ve )?(?:mahin|mahine|mahina|month|mas\b|mah\b)/);
  if (m && (pregnant || rec.visit_type === 'antenatal' || has(/pregn|garb/) || !rec.visit_type)) {
    rec.pregnancy_month = num(m[1]);
    if (!rec.visit_type && pregnant) rec.visit_type = 'antenatal';
  }

  // ---------- Blood pressure ----------
  const bpKwRe = (/\bbp\b|\bbipi\b|\bbi pi\b|blad ?presar|blood ?pressure|\bpresar\b|\brakt ?cap/);
  let bpKw = t.search(bpKwRe);
  let bpText = t;
  if (bpKw < 0) { bpKw = t2.search(bpKwRe); bpText = t2; }
  const bpRe = /(\d{2,4}) ?(?:\/|by|bay|bai|bata|batta|over|upar|par|aur|and)? ?(\d{2,3})\b/;
  let bp = null;
  if (bpKw >= 0) bp = bpText.slice(bpKw).match(bpRe);
  if (!bp) bp = mt(/(\d{2,4}) ?(?:\/|by|bay|bata|batta|over) ?(\d{2,3})\b/);
  if (bp) {
    rec.bp_systolic = num(bp[1]);
    rec.bp_diastolic = num(bp[2]);
  } else if (bpKw >= 0) {
    const single = bpText.slice(bpKw).match(/(\d{2,4})/);
    if (single) rec.bp_systolic = num(single[1]);
  }

  // ---------- Weight ----------
  const w = mt(/(\d{1,3}(?:\.\d)?) ?(?:kg|kilo|kilogram|kilo gram|kgs)\b/) || mt(/(?:vajan|vajn|weight|vjan)\D{0,6}(\d{1,3}(?:\.\d)?)/);
  if (w) rec.weight_kg = num(w[1]);

  // ---------- Temperature ----------
  const tm =
    mt(/(\d{2,3}(?:\.\d)?) ?(?:digri|degree|degri|dgri|\bf\b|farenhait|fahrenheit)/) ||
    mt(/(?:bukar|fever|tapman|temp\w*|tap)\D{0,8}(\d{2,3}(?:\.\d)?)/);
  if (tm) {
    let v = num(tm[1]);
    if (v >= 34 && v <= 43) v = Math.round((v * 9) / 5 + 32);
    if (v > 1000 && v < 1100) v = v / 10; // "1004" -> 100.4
    rec.temperature_f = v;
  }

  // ---------- Symptoms ----------
  for (const [code, re] of SYMPTOMS) {
    const hit = find(re);
    if (!hit) continue;
    const idx = hit.idx;
    // "khoon nahi aa raha" -> negated, "sir dard nahi hai" -> negated
    if (isNegatedAt(tokens, idx + 1, 4) && code !== 'breathless') continue;
    if (code === 'headache') {
      const around = tokens.slice(Math.max(0, idx - 3), idx + 5).map((x) => x.n);
      rec.symptoms.push(around.some((n) => SEVERE.test(n)) ? 'severe_headache' : 'headache');
      continue;
    }
    rec.symptoms.push(code);
  }
  if (has(/(\bdud\b|stanpan|feed|pi nahi|pita nahi).{0,22}(nahi|nahin|\bna\b|kam|not|band)|not feeding|nahi pi raha|nahi pi rahi|nahi pita|dud nahi/)) {
    rec.symptoms.push('not_feeding');
  }
  if (rec.temperature_f >= 99.5 && !rec.symptoms.includes('fever')) rec.symptoms.push('fever');

  // ---------- Medicines ----------
  const iron = find(/ayar?an|\biron\b|\bifa\b|lohe|laoh/);
  const calc = find(/kalsiyam|calcium|kailsiyam/);
  const tbMed = tb && find(/dava|davai|medicine|goli|tablet/);
  const meds = [];
  // Taking / not taking / unknown. A bare name ("आयरन") says nothing about
  // whether she takes it, so it records nothing: a stray word heard by the mic
  // must not flip "नहीं ले रही" to "ले रही है". "बंद कर दी" / "छोड़ दी" = stopped.
  const takeState = (idx, span) => {
    const win = tokens.slice(idx, Math.min(tokens.length, idx + span)).map((x) => x.n);
    if (win.some((n) => NEG.test(n) || STOPPED.test(n))) return 'no';
    if (win.some((n) => TAKING.test(n))) return 'yes';
    return null;
  };
  const medStatus = (match, nameHi) => {
    const s = takeState(match.idx, 7);
    return s === 'no' ? `${nameHi} नहीं ले रही` : s === 'yes' ? `${nameHi} ले रही है` : null;
  };
  if (iron) meds.push(medStatus(iron, 'आयरन की गोली'));
  if (calc) meds.push(medStatus(calc, 'कैल्शियम की गोली'));
  if (tbMed) {
    const s = takeState(tbMed.idx, 6);
    meds.push(s === 'no' ? 'TB की दवाई छूट रही है' : s === 'yes' ? 'TB की दवाई ले रहे हैं' : null);
  }
  const said = meds.filter(Boolean);
  if (said.length) rec.medicines_status = said.join(', ');

  // ---------- Next action ----------
  const actions = [];
  if (has(/\banm\b|\beenm\b|\be en em\b|anam\b|\benem\b/) || /एएनएम|ए एन एम/.test(transcript))
    actions.push(has(/bata|inform|kabar/) ? 'ANM को बताना है' : 'ANM को बुलाना है');
  if (has(/aspatal|asptal|hospital|\bphc\b|\bchc\b|pi ec si|refer|rēpar|repar/)) actions.push('अस्पताल / PHC रेफ़र करना है');
  if (has(/dobara|pir se|phir se|again|wapas|vapas/) && has(/ana|aungi|visit|dekna|jana/)) actions.push('दोबारा विज़िट');
  if (has(/\btika\b|vaccin/) && has(/lagvana|lagana|baki|due|pending|lagna/)) actions.push('टीका लगवाना है');
  if (actions.length) rec.next_action = [...new Set(actions)].join(', ');

  // ---------- Follow-up date ----------
  let days = null;
  const dd = mt(/(\d{1,2}) ?din (?:bad|ke bad|baad|me|mein|after)|ap?ter (\d{1,2}) days|in (\d{1,2}) days/);
  const ww = mt(/(\d) ?(?:hapte|hapta|saptah|veek|week)/);
  if (dd) days = num(dd[1] || dd[2] || dd[3]);
  else if (ww) days = 7 * num(ww[1]);
  else if (has(/agl[ae] ?(hapte|saptah)|next veek|next week/)) days = 7;
  else if (has(/\bparso\b|\bparson\b/)) days = 2;
  else if (has(/\bkal\b|tomorrow/) && rec.next_action) days = 1;
  if (days != null) {
    const d = new Date(today);
    d.setDate(d.getDate() + days);
    rec.follow_up_date = d.toISOString().slice(0, 10);
  }

  // ---------- Village ----------
  let villageIdx = -1;
  for (let i = 0; i < tokens.length && !rec.village; i++) {
    const hit = KNOWN_VILLAGES.find((v) => tokens[i].n.length > 3 && similarPlace(tokens[i].raw, v));
    if (hit) {
      rec.village = hit;
      villageIdx = i;
    }
  }
  if (!rec.village) {
    const gi = tokens.findIndex((x) => /^(gaon|gav|ganv|gaav|village)$/.test(x.n));
    if (gi > 0 && !STOP.has(tokens[gi - 1].n)) {
      rec.village = titleCase(toRoman(tokens[gi - 1].raw));
      villageIdx = gi - 1;
    }
  }

  // ---------- Patient name ----------
  rec._match = null;
  // 1. a known patient mentioned anywhere (windows of 1-3 words)
  if (patients.length) {
    let best = null;
    for (let i = 0; i < tokens.length; i++) {
      if (FILLER.has(tokens[i].n) || STOP.has(tokens[i].n) || /^\d/.test(tokens[i].n) || i === villageIdx) continue;
      for (let len = 1; len <= 3 && i + len <= tokens.length; len++) {
        const span = tokens.slice(i, i + len);
        if (span.some((x) => x.n === ',' || /^\d/.test(x.n))) break;
        const words = span.map((x) => x.raw).join(' ');
        const r = matchPatient(words, rec.village, patients);
        if (r && (!best || r.score > best.score)) best = { ...r, spoken: words, start: i, len };
      }
    }
    if (best && best.score >= 0.6) rec._match = best;
  }
  // 2. otherwise, the leading words before the first keyword
  let spokenName = rec._match?.spoken || null;
  if (!spokenName) {
    const kgi = tokens.findIndex((x, i) => x.n === 'ke' && tokens[i + 1] && /^(gar|ghar)$/.test(tokens[i + 1].n));
    let start = 0;
    let end = tokens.length;
    if (kgi > 0) end = kgi;
    const vi = tokens.findIndex((x) => /^(visited|mili|mila|dekha)$/.test(x.n));
    if (vi >= 0 && vi < tokens.length - 1 && kgi < 0) start = vi + 1;
    while (start < end && FILLER.has(tokens[start].n)) start++;
    const words = [];
    for (let i = start; i < end && words.length < 3; i++) {
      const x = tokens[i];
      if (x.n === ',' || STOP.has(x.n) || /^\d/.test(x.n) || FILLER.has(x.n) || i === villageIdx) break;
      words.push(x.raw);
    }
    if (words.length) spokenName = words.join(' ');
  }
  if (spokenName) rec.patient_name = /[a-z]/i.test(spokenName) ? titleCase(spokenName.toLowerCase()) : spokenName;

  // ---------- Fallback visit type ----------
  if (!rec.visit_type && rec._match?.patient?.category && !partial) {
    const cat = rec._match.patient.category;
    rec.visit_type = { pregnant: 'antenatal', newborn: 'newborn', tb: 'tb_followup' }[cat] || null;
  }
  if (!rec.visit_type && (rec.symptoms.length || rec.bp_systolic || rec.temperature_f) && !partial) rec.visit_type = 'general';

  rec.missing_fields = [];
  if (!rec.patient_name) rec.missing_fields.push('patient_name');
  if (!rec.visit_type) rec.missing_fields.push('visit_type');

  return applyDangerRules(rec);
}

/** A reply to a yes/no question. */
export function yesNo(text) {
  const t = ` ${tokenize(text || '').text} `;
  if (/\b(nahi|nahin|nai|no|galat|badlo|badal|mat|nope|wrong|change)\b/.test(t)) return 'no';
  if (/\b(han|ha|haan|hanji|haji|yes|sahi|thik|tik|ok|okay|save|bilkul|jarur|correct|right|hmm|ji)\b/.test(t)) return 'yes';
  return null;
}

/** Only the fields present in a spoken correction ("BP ek sau chaalis by nabbe"). */
export function parseCorrection(text, current, opts) {
  const p = parseVisit(text, { ...opts, partial: true });
  const changed = {};
  const fields = ['bp_systolic', 'bp_diastolic', 'pregnancy_month', 'weight_kg', 'temperature_f', 'village', 'next_action', 'medicines_status', 'follow_up_date'];
  for (const f of fields) if (p[f] != null && p[f] !== current[f]) changed[f] = p[f];
  // name only if it looks like a name correction ("naam Sunita hai") or a known patient
  if (p._match && p._match.score >= 0.85 && p._match.patient.name !== current.patient_name) changed.patient_name = p._match.patient.name;
  else if (/\b(nam|name)\b/.test(tokenize(text).text) && p.patient_name) changed.patient_name = p.patient_name.replace(/^(Nam|Name|Naam)\s+/i, '');
  const vt = parseVisit(text, { partial: true }).visit_type;
  if (vt && vt !== current.visit_type && vt !== 'general') changed.visit_type = vt;
  const newSym = p.symptoms.filter((s) => !current.symptoms.includes(s));
  if (newSym.length) changed.symptoms = [...current.symptoms, ...newSym];
  return changed;
}
