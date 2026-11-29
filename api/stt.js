// Speech to text with Saaras v4. Body: raw audio (webm/ogg/mp4/wav), ?lang=hi|en
import { sarvam, handle, json, HttpError, LANG } from '../server/sarvam.js';

const MAX_BYTES = 3 * 1024 * 1024; // ~30 s of compressed speech is far smaller

// Words the ASHA says often; helps Saaras spell them consistently.
const KEYTERMS = ['ASHA', 'ANM', 'BP', 'TB', 'PHC', 'IFA', 'आयरन', 'गर्भवती', 'नवजात', 'टीका', 'Rampur', 'Sitapur', 'Chandpur', 'Madhopur'];

export const POST = handle(async (request) => {
  const type = (request.headers.get('content-type') || 'audio/webm').split(';')[0];
  if (!type.startsWith('audio/') && !type.startsWith('video/')) throw new HttpError(415, 'Send audio');
  const buf = await request.arrayBuffer();
  if (!buf.byteLength) throw new HttpError(400, 'Empty audio');
  if (buf.byteLength > MAX_BYTES) throw new HttpError(413, 'Audio too long');
  const lang = new URL(request.url).searchParams.get('lang');
  const ext = type.includes('mp4') ? 'mp4' : type.includes('ogg') ? 'ogg' : type.includes('wav') ? 'wav' : 'webm';

  const res = await sarvam().speechToText.transcribe({
    file: new File([buf], `visit.${ext}`, { type }),
    model: 'saaras:v4',
    mode: 'transcribe',
    language_code: LANG[lang] || 'unknown',
    keyterms: KEYTERMS,
  });
  return json({ transcript: res.transcript || '', language: res.language_code || null, confidence: res.language_probability ?? null });
});
