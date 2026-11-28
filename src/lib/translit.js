// Minimal Devanagari -> Roman transliteration, enough to compare names and
// keywords across scripts ("सुनीता" ~ "Sunita").
const V = { 'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o' };
const M = { 'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e' };
const C = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh',
  'ष': 'sh', 'स': 's', 'ह': 'h', 'ड़': 'r', 'ढ़': 'rh', 'क़': 'q', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'फ़': 'f', 'य़': 'y',
};
const HALANT = '्';
const NUKTA = '़';

export function hasDevanagari(s) {
  return /[ऀ-ॿ]/.test(s);
}

export function toRoman(input) {
  if (!hasDevanagari(input)) return input;
  const chars = [...input.normalize('NFC')];
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    let ch = chars[i];
    if (chars[i + 1] === NUKTA) {
      ch += NUKTA;
      i++;
    }
    if (C[ch]) {
      out += C[ch];
      const next = chars[i + 1];
      if (next === HALANT) {
        i++;
      } else if (M[next]) {
        out += M[next];
        i++;
      } else {
        // inherent 'a' - drop it at word end (schwa deletion)
        const atEnd = !next || /[\s,.!?।]/.test(next);
        if (!atEnd) out += 'a';
      }
    } else if (V[ch]) out += V[ch];
    else if (ch === 'ं' || ch === 'ँ') out += 'n';
    else if (ch === 'ः') out += 'h';
    else if (M[ch]) out += M[ch];
    else if (ch === HALANT) continue;
    else out += ch;
  }
  return out;
}

/** Collapse spelling variants: "Suneeta", "Sunitha", "सुनीता" -> "sunita" */
export function phonetic(s) {
  return toRoman(s)
    .toLowerCase()
    .replace(/[^a-z\s]/g, '')
    .replace(/ee|ii/g, 'i')
    .replace(/oo|uu/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/([bcdgjkpt])h/g, '$1')
    .replace(/sh/g, 's')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/ph|f/g, 'p')
    .replace(/q/g, 'k')
    .replace(/y$/gm, 'i')
    .replace(/(.)\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}
