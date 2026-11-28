// Thin wrappers over the Web Speech API.
const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const canListen = !!SR;
export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

let voices = [];
if (canSpeak) {
  const load = () => (voices = window.speechSynthesis.getVoices());
  load();
  window.speechSynthesis.onvoiceschanged = load;
}

function pickVoice(lang) {
  const base = lang.split('-')[0];
  return (
    voices.find((v) => v.lang === lang && /google/i.test(v.name)) ||
    voices.find((v) => v.lang === lang) ||
    voices.find((v) => v.lang?.startsWith(base)) ||
    null
  );
}

let muted = false;
export const setMuted = (m) => {
  muted = m;
  if (m && canSpeak) window.speechSynthesis.cancel();
};

/** Speak and resolve when finished (or after a safety timeout). */
export function speak(text, lang = 'hi-IN') {
  return new Promise((resolve) => {
    if (!canSpeak || muted || !text) return resolve();
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    const v = pickVoice(lang);
    if (v) u.voice = v;
    u.rate = 0.95;
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        resolve();
      }
    };
    u.onend = finish;
    u.onerror = finish;
    setTimeout(finish, 1500 + text.length * 110); // Chrome sometimes never fires onend
    window.speechSynthesis.speak(u);
  });
}

export const stopSpeaking = () => canSpeak && window.speechSynthesis.cancel();

/**
 * Listen once. Calls onInterim(text) as words arrive. Stops after `silenceMs`
 * of silence (or when stop() is called). Resolves {transcript, confidence, error}.
 */
export function listen({ lang = 'hi-IN', silenceMs = 3000, startTimeoutMs = 7000, onInterim } = {}) {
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
      resolve({ transcript, confidence, error });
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
