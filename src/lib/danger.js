// Deterministic safety rules. These run on EVERY record, including ones the LLM
// produced, so a danger sign can never be silently dropped.

export const DANGER_LABELS = {
  high_bp: { hi: 'BP ज़्यादा है (140/90 या ऊपर)', en: 'High BP in pregnancy (≥140/90)' },
  bleeding: { hi: 'खून आ रहा है', en: 'Bleeding' },
  severe_headache: { hi: 'तेज़ सिर दर्द', en: 'Severe headache' },
  headache_maybe: { hi: 'सिर दर्द (शायद गंभीर)', en: 'Headache (possibly severe)' },
  blurred_vision: { hi: 'धुंधला दिखना', en: 'Blurred vision' },
  convulsions: { hi: 'दौरा / झटके', en: 'Convulsions' },
  newborn_not_feeding: { hi: 'बच्चा दूध नहीं पी रहा', en: 'Newborn not feeding' },
  newborn_fever: { hi: 'नवजात को बुखार (100.4°F या ऊपर)', en: 'Newborn temperature ≥100.4°F' },
  newborn_fever_maybe: { hi: 'नवजात को शायद बुखार', en: 'Newborn may have fever' },
  swelling_maybe: { hi: 'सूजन (शायद खतरा)', en: 'Swelling (possible pre-eclampsia)' },
  breathing_maybe: { hi: 'साँस में तकलीफ़', en: 'Difficulty breathing' },
};

export function applyDangerRules(rec) {
  const signs = [];
  const add = (code, uncertain = false) => {
    if (!signs.some((s) => s.code === code)) signs.push({ code, uncertain, ...DANGER_LABELS[code] });
  };
  const sym = new Set(rec.symptoms || []);
  const maternal = rec.visit_type === 'antenatal' || rec.visit_type === 'postnatal' || rec.pregnancy_month;
  const newborn = rec.visit_type === 'newborn';

  if (maternal && ((rec.bp_systolic ?? 0) >= 140 || (rec.bp_diastolic ?? 0) >= 90)) add('high_bp');
  if (sym.has('bleeding')) add('bleeding');
  if (sym.has('severe_headache')) add('severe_headache');
  else if (sym.has('headache') && maternal) add('headache_maybe', true);
  if (sym.has('blurred_vision')) add('blurred_vision');
  if (sym.has('convulsions')) add('convulsions');
  if (sym.has('not_feeding') && (newborn || !maternal)) add('newborn_not_feeding');
  if (newborn && (rec.temperature_f ?? 0) >= 100.4) add('newborn_fever');
  else if (newborn && sym.has('fever') && !rec.temperature_f) add('newborn_fever_maybe', true);
  if (sym.has('swelling') && maternal) add('swelling_maybe', true);
  if (sym.has('breathless')) add('breathing_maybe', true);

  // Signs read off a number follow the number: once BP is corrected from
  // 1500/100 to 120/80, the old "high BP" must go. A flag from the model is kept
  // only if no number was said and it fits the visit (the model has been seen to
  // put "high BP in pregnancy" on a newborn with no BP).
  const fromVitals = {
    high_bp: rec.bp_systolic != null || rec.bp_diastolic != null || !maternal,
    newborn_fever: rec.temperature_f != null || !newborn,
  };

  // Keep anything else the LLM flagged - never drop a sign.
  for (const s of rec.danger_signs || []) {
    const code = typeof s === 'string' ? s : s.code;
    if (fromVitals[code]) continue;
    if (code && !signs.some((x) => x.code === code)) {
      signs.push(
        DANGER_LABELS[code]
          ? { code, uncertain: !!s.uncertain, ...DANGER_LABELS[code] }
          : { code, uncertain: s.uncertain ?? true, hi: s.hi || s.label || code, en: s.en || s.label || code },
      );
    }
  }
  return { ...rec, danger_signs: signs };
}

/** Values that are almost certainly mishearings. Returns [{field, value}] */
export function implausible(rec) {
  const out = [];
  if (rec.bp_systolic != null && (rec.bp_systolic < 70 || rec.bp_systolic > 220)) out.push({ field: 'bp_systolic', value: rec.bp_systolic });
  if (rec.bp_diastolic != null && (rec.bp_diastolic < 40 || rec.bp_diastolic > 140)) out.push({ field: 'bp_diastolic', value: rec.bp_diastolic });
  if (rec.pregnancy_month != null && (rec.pregnancy_month < 1 || rec.pregnancy_month > 10)) out.push({ field: 'pregnancy_month', value: rec.pregnancy_month });
  if (rec.temperature_f != null && (rec.temperature_f < 93 || rec.temperature_f > 108)) out.push({ field: 'temperature_f', value: rec.temperature_f });
  if (rec.weight_kg != null && (rec.weight_kg < 0.5 || rec.weight_kg > 150)) out.push({ field: 'weight_kg', value: rec.weight_kg });
  return out;
}
