// Listening and speaking.
// Online with Sarvam: record audio -> Saaras v4 (speech to text), Bulbul v4 (voice).
// Otherwise: the browser's Web Speech API, so the app still works offline.
import { cloudReady, transcribe, synthesize } from './cloud.js';

const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
const canRecord = typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof window.MediaRecorder !== 'undefined';
const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

/** Can the app hear her right now? (Saaras on any browser that records, or Chrome's recognizer.) */
export const canListen = () => (cloudReady() && canRecord) || !!SR;
export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
const short = (lang) => (lang || 'hi-IN').slice(0, 2);

// ---------------------------------------------------------------- speaking
let voices = [];
if (canSpeak) {
  const load = () => (voices = window.speechSynthesis.getVoices());
  load();
  window.speechSynthesis.onvoiceschanged = load;
}
function pickVoice(lang) {
  const base = lang.split('-')[0];
  return voices.find((v) => v.lang === lang && /google/i.test(v.name)) || voices.find((v) => v.lang === lang) || voices.find((v) => v.lang?.startsWith(base)) || null;
}

const player = typeof Audio !== 'undefined' ? new Audio() : null;
// 0.1 s of silence, used to unlock audio playback on the first tap.
const SILENT_WAV = (() => {
  const n = 800, b = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o, str) => [...str].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true);
  b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 16000, true); b.setUint16(32, 2, true);
  b.setUint16(34, 16, true); w(36, 'data'); b.setUint32(40, n * 2, true);
  let bin = '';
  new Uint8Array(b.buffer).forEach((x) => (bin += String.fromCharCode(x)));
  return 'data:audio/wav;base64,' + btoa(bin);
})();
let speakToken = 0;
let muted = false;
export const setMuted = (m) => {
  muted = m;
  if (m) stopSpeaking();
};

/** Call from a tap so mobile browsers allow the app to play audio later. */
export function unlockAudio() {
  if (!player) return;
  player.src = SILENT_WAV;
  player.play().catch(() => {});
}

function speakBrowser(text, lang) {
  return new Promise((resolve) => {
    if (!canSpeak) return resolve();
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    const v = pickVoice(lang);
    if (v) u.voice = v;
    u.rate = 0.95;
    let done = false;
    const finish = () => !done && ((done = true), resolve());
    u.onend = finish;
    u.onerror = finish;
    setTimeout(finish, 1500 + text.length * 110); // Chrome sometimes never fires onend
    window.speechSynthesis.speak(u);
  });
}

function playUrl(url, token) {
  return new Promise((resolve, reject) => {
    if (token !== speakToken) return resolve();
    player.onended = () => resolve();
    player.onerror = () => reject(new Error('playback failed'));
    player.src = url;
    player.play().catch(reject);
  });
}

/** Speak (Bulbul when online, browser voice otherwise). Resolves when finished. */
export async function speak(text, lang = 'hi-IN') {
  if (muted || !text) return;
  const token = ++speakToken;
  if (cloudReady() && player) {
    try {
      const url = await synthesize(text, short(lang));
      if (token !== speakToken) return;
      return await playUrl(url, token);
    } catch (e) {
      if (token !== speakToken) return;
      console.warn('Bulbul unavailable, using browser voice', e?.message);
    }
  }
  return speakBrowser(text, lang);
}

/** Start fetching speech for text we know we'll say soon. */
export const prefetchSpeech = (text, lang = 'hi-IN') => cloudReady() && !muted && synthesize(text, short(lang)).catch(() => {});

export function stopSpeaking() {
  speakToken++;
  if (player) {
    player.onended = null;
    player.pause();
  }
  if (canSpeak) window.speechSynthesis.cancel();
}

// ---------------------------------------------------------------- listening
/**
 * Listen once. Stops after `silenceMs` of silence, `startTimeoutMs` with no
 * speech, or stop(). Resolves { transcript, confidence, error, engine }.
 * onInterim(text) gets live words (Chrome), onLevel(0..1) the mic level,
 * onState('recording' | 'transcribing').
 */
export function listen(opts = {}) {
  if (cloudReady() && canRecord) return listenSarvam(opts);
  return listenBrowser(opts);
}

function listenSarvam({ lang = 'hi-IN', silenceMs = 3000, startTimeoutMs = 7000, onInterim, onLevel, onState } = {}) {
  let finish = () => {};
  let aborted = false;
  const promise = new Promise(async (resolve) => {
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) {
      const denied = e?.name === 'NotAllowedError' || e?.name === 'SecurityError';
      // No mic access for recording: try the browser recognizer before giving up.
      if (!denied && SR) return resolve(await listenBrowser({ lang, silenceMs, startTimeoutMs, onInterim }).promise);
      return resolve({ transcript: '', confidence: 0, error: denied ? 'not-allowed' : 'audio-capture' });
    }
    if (aborted) {
      stream.getTracks().forEach((t) => t.stop());
      return resolve({ transcript: '', confidence: 0, error: 'aborted' });
    }

    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) => MediaRecorder.isTypeSupported?.(t));
    const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks = [];
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.start(250);
    onState?.('recording');

    const started = performance.now();
    let lastVoice = started;
    let heard = false;
    // Live words from Chrome's recognizer on desktop (phones only allow one mic user).
    let live = '';
    let srHandle = null;
    if (SR && !isMobile) {
      srHandle = listenBrowser({
        lang,
        silenceMs: 60000,
        startTimeoutMs: 60000,
        onInterim: (t) => {
          live = t;
          lastVoice = performance.now();
          heard = true;
          onInterim?.(t);
        },
      });
    }

    // Voice activity detection on the mic level.
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    let floor = 0.01;
    const tick = setInterval(() => {
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) sum += v * v;
      const rms = Math.sqrt(sum / buf.length);
      const now = performance.now();
      if (now - started < 400) floor = Math.max(floor, rms); // ambient noise
      const speaking = rms > Math.max(0.02, floor * 2.2);
      if (speaking) {
        heard = true;
        lastVoice = now;
      }
      onLevel?.(Math.min(1, rms * 8));
      if ((heard && now - lastVoice > silenceMs) || (!heard && now - started > startTimeoutMs) || now - started > 28000) finish();
    }, 100);

    let done = false;
    finish = () => {
      if (done) return;
      done = true;
      clearInterval(tick);
      srHandle?.abort();
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        ctx.close().catch(() => {});
        onLevel?.(0);
        if (aborted) return resolve({ transcript: '', confidence: 0, error: 'aborted' });
        if (!heard) return resolve({ transcript: '', confidence: 0, error: 'no-speech' });
        const blob = new Blob(chunks, { type: recorder.mimeType || mime || 'audio/webm' });
        onState?.('transcribing');
        try {
          const { transcript } = await transcribe(blob, short(lang));
          resolve({ transcript: transcript.trim(), confidence: transcript.trim() ? 0.9 : 0, error: null, engine: 'sarvam' });
        } catch (e) {
          console.warn('Saaras failed, using browser transcript', e?.message);
          resolve({ transcript: live.trim(), confidence: live.trim() ? 0.6 : 0, error: live ? null : 'network', engine: 'browser' });
        }
      };
      if (recorder.state !== 'inactive') recorder.stop();
      else recorder.onstop();
    };
  });
  return {
    promise,
    stop: () => finish(),
    abort: () => {
      aborted = true;
      finish();
    },
  };
}

function listenBrowser({ lang = 'hi-IN', silenceMs = 3000, startTimeoutMs = 7000, onInterim } = {}) {
  let rec;
  let stopFn = () => {};
  const promise = new Promise((resolve) => {
    if (!SR) return resolve({ transcript: '', confidence: 0, error: 'unsupported' });
    rec = new SR();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 1;
    let finalText = '';
    let interimText = '';
    const confs = [];
    let error = null;
    let timer = setTimeout(() => rec.stop(), startTimeoutMs);
    const bump = () => {
      clearTimeout(timer);
      timer = setTimeout(() => rec.stop(), silenceMs);
    };
    rec.onresult = (e) => {
      interimText = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) {
          finalText += (finalText ? ' ' : '') + r[0].transcript.trim();
          // Chrome reports 0 confidence on some devices; treat that as "unknown" not "bad".
          confs.push(r[0].confidence || 0.75);
        } else interimText += r[0].transcript;
      }
      onInterim?.((finalText + ' ' + interimText).trim());
      bump();
    };
    rec.onerror = (e) => {
      error = e.error; // 'not-allowed', 'no-speech', 'network', 'aborted'...
    };
    rec.onend = () => {
      clearTimeout(timer);
      const transcript = (finalText || interimText).trim();
      const confidence = confs.length ? confs.reduce((a, b) => a + b, 0) / confs.length : transcript ? 0.6 : 0;
      resolve({ transcript, confidence, error, engine: 'browser' });
    };
    stopFn = () => rec.stop();
    try {
      rec.start();
    } catch {
      resolve({ transcript: '', confidence: 0, error: 'start-failed' });
    }
  });
  return { promise, stop: () => stopFn(), abort: () => rec?.abort() };
}
