// Server-only Sarvam helpers. The API key never reaches the browser.
import { SarvamAIClient } from 'sarvamai';

let client;
export function sarvam() {
  if (!process.env.SARVAM_API_KEY) throw new HttpError(503, 'Sarvam is not configured');
  client ??= new SarvamAIClient({ apiSubscriptionKey: process.env.SARVAM_API_KEY });
  return client;
}

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

/** Wrap a handler so errors become JSON without leaking details or secrets. */
export const handle = (fn) => async (request) => {
  try {
    return await fn(request);
  } catch (e) {
    const status = e instanceof HttpError ? e.status : e?.statusCode || 502;
    console.error('[sarvam]', status, e?.message);
    return json({ error: e instanceof HttpError ? e.message : 'Sarvam request failed' }, status >= 400 && status < 600 ? status : 502);
  }
};

export const LANG = { hi: 'hi-IN', en: 'en-IN' };
