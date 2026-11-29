// Browser client for the Sarvam server functions in /api.
// Everything here is optional: if the network or Sarvam is unavailable,
// callers fall back to the on-device path (Web Speech + rule parser).

let available = null; // null = not checked yet
let online = typeof navigator === 'undefined' ? true : navigator.onLine;
const listeners = new Set();

export function setOnline(v) {
  online = v;
  listeners.forEach((f) => f(cloudReady()));
}
export const onCloudChange = (f) => (listeners.add(f), () => listeners.delete(f));
export const cloudReady = () => online && available === true;

export async function checkCloud() {
  try {
    const r = await fetch('/api/health', { cache: 'no-store' });
    available = r.ok && (await r.json()).sarvam === true;
  } catch {
    available = false;
  }
  listeners.forEach((f) => f(cloudReady()));
  return available;
}

async function call(path, init, timeoutMs) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const r = await fetch(path, { ...init, signal: ac.signal });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.error || `HTTP ${r.status}`);
    return body;
  } finally {
    clearTimeout(timer);
  }
}

/** Saaras v4. Returns { transcript, language } */
export function transcribe(blob, lang) {
  return call(`/api/stt?lang=${lang}`, { method: 'POST', headers: { 'content-type': blob.type || 'audio/webm' }, body: blob }, 15000);
}

const ttsCache = new Map();
/** Bulbul v4. Returns an object URL for an mp3, cached per text. */
export async function synthesize(text, lang) {
  const key = `${lang}|${text}`;
  if (ttsCache.has(key)) return ttsCache.get(key);
  const p = call('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, lang }) }, 12000).then(
    ({ audio }) => {
      if (!audio) throw new Error('no audio');
      const bytes = Uint8Array.from(atob(audio), (c) => c.charCodeAt(0));
      return URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }));
    },
  );
  ttsCache.set(key, p);
  p.catch(() => ttsCache.delete(key));
  return p;
}

/** Sarvam 105B structured extraction. Returns the raw record fields. */
export async function extractVisit(transcript, patients) {
  const { record } = await call(
    '/api/extract',
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ transcript, patients: patients.map((p) => ({ name: p.name, village: p.village })) }) },
    20000,
  );
  return record;
}
