// Claude extraction. Used when an API key is set and the phone is online;
// otherwise the rule-based parser handles everything.
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { applyDangerRules } from './danger.js';
import { matchPatient } from './fuzzy.js';
import { getApiKey } from './apikey.js';

const VisitSchema = z.object({
  patient_name: z.string().nullable(),
  village: z.string().nullable(),
  visit_type: z.enum(['antenatal', 'postnatal', 'newborn', 'immunization', 'tb_followup', 'general']).nullable(),
  pregnancy_month: z.number().nullable(),
  bp_systolic: z.number().nullable(),
  bp_diastolic: z.number().nullable(),
  weight_kg: z.number().nullable(),
  temperature_f: z.number().nullable(),
  symptoms: z.array(z.string()),
  medicines_status: z.string().nullable(),
  danger_signs: z.array(z.object({ code: z.string(), hi: z.string(), en: z.string(), uncertain: z.boolean() })),
  next_action: z.string().nullable(),
  follow_up_date: z.string().nullable(),
  missing_fields: z.array(z.string()),
});

const SYSTEM = `You turn an ASHA worker's spoken visit note into a health record.
She speaks Hindi, Bhojpuri, Awadhi, Hinglish or English, in Devanagari or Roman script. Speech recognition may mishear words.

Rules:
- Convert spoken numbers to digits ("ek sau pachaas" = 150, "one-fifty" = 150, "nabbe" = 90). Temperatures in Celsius -> Fahrenheit.
- "BP 150 by 100" means systolic 150, diastolic 100.
- symptoms: use these codes only: bleeding, headache, severe_headache, blurred_vision, convulsions, swelling, fever, cough, vomiting, diarrhea, breathless, weakness, abdominal_pain, not_feeding. Ignore negated symptoms ("khoon nahi aa raha" = no bleeding).
- danger_signs codes: high_bp (pregnant/postnatal and BP >= 140/90), bleeding, severe_headache, blurred_vision, convulsions, newborn_not_feeding, newborn_fever (newborn >= 100.4F). If something MIGHT be a danger sign, include it with uncertain=true - never drop it. hi = short Hindi label in Devanagari, en = English label.
- medicines_status and next_action: short Hindi phrases in Devanagari, e.g. "आयरन की गोली नहीं ले रही", "ANM को बुलाना है".
- follow_up_date: ISO date if she says when (today is {TODAY}), else null.
- patient_name: if it sounds like a known patient, use the known spelling. Known patients: {PATIENTS}
- missing_fields: list "patient_name" and/or "visit_type" if not said.
- Do not invent values. Use null when not mentioned.`;


export async function extractWithClaude(transcript, patients, signal) {
  const client = new Anthropic({ apiKey: getApiKey(), dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 20000 });
  const system = SYSTEM.replace('{TODAY}', new Date().toISOString().slice(0, 10)).replace(
    '{PATIENTS}',
    patients.map((p) => `${p.name} (${p.village})`).join(', ') || 'none',
  );
  const res = await client.messages.parse(
    {
      model: 'claude-opus-5-5',
      max_tokens: 2000,
      output_config: { effort: 'low', format: zodOutputFormat(VisitSchema) },
      system,
      messages: [{ role: 'user', content: transcript }],
    },
    { signal },
  );
  if (res.stop_reason === 'refusal' || !res.parsed_output) throw new Error('no structured output');
  const rec = res.parsed_output;
  if (rec.patient_name) {
    const m = matchPatient(rec.patient_name, rec.village, patients);
    rec._match = m && m.score >= 0.6 ? { ...m, spoken: rec.patient_name } : null;
  }
  // Rules run on top so the model can never silently drop a danger sign.
  return applyDangerRules(rec);
}
