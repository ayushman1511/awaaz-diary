// Text to speech with Bulbul v4. Body: { text, lang: 'hi' | 'en' }
import { sarvam, handle, json, HttpError, LANG } from '../server/sarvam.js';

const SPEAKER = { hi: 'ritu_hi_customer_warm', en: 'ishita_enhi_customer' };

export const POST = handle(async (request) => {
  const { text, lang = 'hi' } = await request.json().catch(() => ({}));
  if (typeof text !== 'string' || !text.trim()) throw new HttpError(400, 'No text');
  if (text.length > 800) throw new HttpError(413, 'Text too long');

  const res = await sarvam().textToSpeech.convert({
    text,
    language_code: LANG[lang] || 'hi-IN',
    model: 'bulbul:v4-flash',
    speaker: SPEAKER[lang] || SPEAKER.hi,
    speech_sample_rate: 24000,
    output_audio_codec: 'mp3',
  });
  return json({ audio: res.audios?.[0] || null, format: 'mp3' });
});
