import { json } from '../server/sarvam.js';

export function GET() {
  return json({ sarvam: Boolean(process.env.SARVAM_API_KEY) });
}
