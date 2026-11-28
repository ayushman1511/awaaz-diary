import { toRoman } from './translit.js';
import { wordsToDigits } from './numbers.js';

/** Normalise one token to a loose roman form so one keyword list covers
 *  Hindi (Devanagari), Hinglish and English spellings. */
export function nz(tok) {
  return toRoman(tok)
    .toLowerCase()
    .replace(/[^a-z0-9./]/g, '')
    .replace(/ee|ii/g, 'i')
    .replace(/oo|uu/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/([bcdgjkpt])h/g, '$1')
    .replace(/sh/g, 's')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/ph|f/g, 'p')
    .replace(/([a-z])\1+/g, '$1');
}

/** Returns { tokens: [{raw, n}], text } where text is the normalised sentence. */
export function tokenize(input) {
  const withDigits = wordsToDigits(input.replace(/[,।!?;:]+/g, ' , '));
  const raws = withDigits
    .replace(/(\d)\s*\/\s*(\d)/g, '$1 / $2')
    .replace(/\s*([,।!?;:])\s*/g, ' , ')
    .replace(/\.(\s|$)/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const tokens = raws.map((raw) => ({ raw, n: raw === ',' ? ',' : nz(raw) })).filter((t) => t.n !== '');
  return { tokens, text: tokens.map((t) => t.n).join(' ') };
}
