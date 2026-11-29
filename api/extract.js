// Visit extraction with Sarvam 105B. Body: { transcript, patients: [{name, village}] }
// Returns the raw fields; the browser re-applies the deterministic danger rules.
import { sarvam, handle, json, HttpError } from '../server/sarvam.js';

const num = { type: ['number', 'null'] };
const str = { type: ['string', 'null'] };
const SYMPTOMS = ['bleeding', 'headache', 'severe_headache', 'blurred_vision', 'convulsions', 'swelling', 'fever', 'cough', 'vomiting', 'diarrhea', 'breathless', 'weakness', 'abdominal_pain', 'not_feeding'];
const DANGER = ['high_bp', 'bleeding', 'severe_headache', 'headache_maybe', 'blurred_vision', 'convulsions', 'newborn_not_feeding', 'newborn_fever', 'newborn_fever_maybe', 'swelling_maybe', 'breathing_maybe'];

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['patient_name', 'village', 'visit_type', 'pregnancy_month', 'bp_systolic', 'bp_diastolic', 'weight_kg', 'temperature_f', 'symptoms', 'medicines_status', 'danger_signs', 'next_action', 'follow_up_days'],
  properties: {
    patient_name: str,
    village: str,
    visit_type: { type: ['string', 'null'], enum: ['antenatal', 'postnatal', 'newborn', 'immunization', 'tb_followup', 'general', null] },
    pregnancy_month: num,
    bp_systolic: num,
    bp_diastolic: num,
    weight_kg: num,
    temperature_f: num,
    symptoms: { type: 'array', items: { type: 'string', enum: SYMPTOMS } },
    medicines_status: str,
    danger_signs: { type: 'array', items: { type: 'string', enum: DANGER } },
    next_action: str,
    follow_up_days: num,
  },
};

const SYSTEM = `You turn an ASHA worker's spoken note about a household visit into a health record.
She speaks Hindi, Bhojpuri, Awadhi, Hinglish or English, in Devanagari or Roman script. Speech recognition may mishear words.
Rules:
- Numbers to digits: "ek sau pachaas" = 150, "one-fifty" = 150, "nabbe" = 90. Celsius -> Fahrenheit.
- "BP 150 by 100" = systolic 150, diastolic 100.
- Ignore negated symptoms ("khoon nahi aa raha" = no bleeding). "doodh nahi pee raha" = not_feeding.
- danger_signs: high_bp only if pregnant/postnatal and BP >= 140/90. If something MIGHT be a danger sign, use the *_maybe code. Never leave out a possible danger sign.
- medicines_status and next_action: short Hindi in Devanagari, e.g. "आयरन की गोली नहीं ले रही", "ANM को बुलाना है". null if not said.
- follow_up_days: days until the next visit if she says when ("do hafte baad" = 14), else null.
- patient_name: if it sounds like a known patient, use the known spelling. Otherwise write the name as heard.
- Never invent values; use null when not said.`;

export const POST = handle(async (request) => {
  const { transcript, patients = [] } = await request.json().catch(() => ({}));
  if (typeof transcript !== 'string' || !transcript.trim()) throw new HttpError(400, 'No transcript');
  if (transcript.length > 2000) throw new HttpError(413, 'Transcript too long');
  const known = (Array.isArray(patients) ? patients : [])
    .slice(0, 200)
    .map((p) => `${String(p.name).slice(0, 60)} (${String(p.village || '').slice(0, 40)})`)
    .join(', ');

  const res = await sarvam().chat.completions({
    model: 'sarvam-105b',
    temperature: 0,
    max_tokens: 1200,
    reasoning_effort: 'low',
    messages: [
      { role: 'system', content: `${SYSTEM}\nKnown patients: ${known || 'none'}` },
      { role: 'user', content: transcript },
    ],
    response_format: { type: 'json_schema', json_schema: { name: 'visit', strict: true, schema: SCHEMA } },
  });
  const content = res.choices?.[0]?.message?.content;
  let record;
  try {
    record = JSON.parse(content);
  } catch {
    throw new HttpError(502, 'Model did not return JSON');
  }
  return json({ record });
});
