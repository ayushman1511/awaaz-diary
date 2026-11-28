import { toRoman, phonetic, hasDevanagari } from './translit.js';

export function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

export function ratio(a, b) {
  if (!a || !b) return 0;
  return 1 - levenshtein(a, b) / Math.max(a.length, b.length);
}

const plain = (s) => toRoman(s).toLowerCase().replace(/[^a-z\s]/g, '').replace(/\s+/g, ' ').trim();
const TITLES = /\b(devi|kumari|ji|bai|ben)\b/g;

/**
 * Score how likely a spoken name refers to a known patient.
 * 1.0 = same spelling, ~0.8 = same sound but different spelling (ask to confirm),
 * < 0.6 = probably a different person.
 */
export function nameScore(spoken, patientName) {
  const s = plain(spoken), p = plain(patientName);
  if (!s || !p) return 0;
  if (s === p) return 1;
  const sCore = s.replace(TITLES, '').trim() || s;
  const pCore = p.replace(TITLES, '').trim() || p;
  const sFirst = sCore.split(' ')[0];
  const pFirst = pCore.split(' ')[0];
  if (sCore === pCore) return 0.95;
  if (sFirst === pFirst) return sCore.split(' ').length > 1 && sCore !== pCore ? 0.7 : 0.9;
  // Same sound written in another script is not a mishearing: "सुनीता देवी" == "Sunita Devi".
  if (hasDevanagari(spoken)) {
    if (phonetic(sCore) === phonetic(pCore)) return 0.95;
    if (phonetic(sFirst) === phonetic(pFirst)) return 0.9;
  }
  const phon = phonetic(sFirst) === phonetic(pFirst) ? 0.8 : 0;
  const raw = Math.max(ratio(sCore, pCore), ratio(sFirst, pFirst), ratio(phonetic(sFirst), phonetic(pFirst))) * 0.8;
  return Math.max(phon, raw);
}

export function matchPatient(spoken, village, patients) {
  let best = null;
  for (const p of patients) {
    let score = nameScore(spoken, p.name);
    if (village && p.village && plain(village) === plain(p.village)) score = Math.min(1, score + 0.03);
    if (!best || score > best.score) best = { patient: p, score };
  }
  return best;
}

/** Loose equality for places / keywords across scripts and spellings. */
export function similarPlace(a, b) {
  const x = phonetic(a).replace(/a/g, ''), y = phonetic(b).replace(/a/g, '');
  return ratio(x, y) >= 0.8;
}
