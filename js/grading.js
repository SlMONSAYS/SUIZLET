// Checks typed answers. Three levels:
//  strict   - spelling and accents must match (case and end punctuation never matter)
//  moderate - forgives small typos, accents, articles and words in brackets
//  smart    - also accepts a differently worded answer that has the key words
import { norm, loose, stripAccents, editDistance, splitList } from './text.js';

const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
const digits = (s) => (s.match(/\d+(?:\.\d+)?/g) || []).join(' ');

// Words that look like typos of each other but mean something else.
const PREFIX_PAIRS = [['hyper', 'hypo'], ['inter', 'intra'], ['ab', 'ad'], ['macro', 'micro'], ['pre', 'pro'], ['pre', 'post'], ['endo', 'exo'], ['endo', 'ecto'], ['ecto', 'exo'], ['intra', 'extra'], ['in', 'ex'], ['im', 'ex'], ['im', 'em'], ['iso', 'aniso'], ['homo', 'hetero'], ['sub', 'super'], ['over', 'under'], ['uni', 'bi'], ['bi', 'di'], ['di', 'tri'], ['ana', 'cata'], ['syn', 'dys']];
const SUFFIX_GROUPS = [['ate', 'ite', 'ide'], ['ic', 'ous'], ['ase', 'ose'], ['ane', 'ene', 'yne'], ['ol', 'al'], ['or', 'ee'], ['er', 'ee']];
export function confusable(a, b) {
  if (a === b) return false;
  for (const [x, y] of PREFIX_PAIRS) {
    if (a.startsWith(x) && b === y + a.slice(x.length)) return true;
    if (a.startsWith(y) && b === x + a.slice(y.length)) return true;
  }
  for (const g of SUFFIX_GROUPS)
    for (const x of g)
      if (a.endsWith(x) && a.length > x.length + 1)
        for (const y of g) if (x !== y && b === a.slice(0, -x.length) + y) return true;
  return false;
}

const tolerance = (n) => (n <= 3 ? 0 : n <= 7 ? 1 : n <= 13 ? 2 : 3);
/** Same word apart from a small slip? First letters must agree, which rules out effect/affect and typical/atypical. */
export function nearWord(a, b) {
  if (a === b) return true;
  if (!a || !b || CJK.test(a + b) || digits(a) !== digits(b)) return false;
  if (a[0] !== b[0] && !(a[0] === b[1] && a[1] === b[0])) return false;
  if (confusable(a, b)) return false;
  const t = tolerance(Math.min(a.length, b.length));
  return t > 0 && editDistance(a, b, t) <= t;
}
function nearText(a, b) {
  if (a === b) return true;
  if (digits(a) !== digits(b)) return false;
  const x = a.split(' ');
  const y = b.split(' ');
  if (x.length === y.length) return x.every((w, i) => nearWord(w, y[i]));
  // Only a misplaced space may change the word count; a missing word such as "not" never passes.
  const jx = x.join('');
  const jy = y.join('');
  return Math.abs(x.length - y.length) === 1 && (jx === jy || (nearWord(jx, jy) && editDistance(jx, jy, 1) <= 1));
}

const LEADING = /^(?:a|an|the|to)\s+/;
const core = (s) => loose(s).replace(LEADING, '');
const noParens = (s) => String(s).replace(/\s*[([][^)\]]*[)\]]\s*/g, ' ').trim();

/** Every form of the expected answer that should count as fully right. */
export function acceptedForms(expected, { one = false, level = 'smart' } = {}) {
  const out = new Set([expected]);
  if (level === 'strict' && !one) return [...out];
  if (level !== 'strict') {
    const np = noParens(expected);
    if (loose(np)) out.add(np);
    out.add(expected.replace(/[()[\]]/g, ' '));
  }
  for (const f of [...out]) {
    const words = f.split(/\s*\/\s*/);
    if (words.length > 1 && words.every((w) => /^\P{N}+$/u.test(w) && (w.match(/\p{L}/gu) || []).length >= 3)) words.forEach((w) => out.add(w));
    if (one) f.split(/\s*(?:[;,/\n]|\bor\b)\s*/i).forEach((w) => loose(w) && out.add(w.replace(/^\s*[-•*]\s*/, '')));
  }
  return [...out].filter((x) => norm(x));
}

const STOP = new Set('a an the of to in on at by for from with and or is are was were be been being it its that this these those as which who whom whose what when where into than then so such also can may will would should could do does did has have had their there they them he she his her you your we our i if but not no very more most some any each other one used use called known refers means'.split(' '));
const NEG = /\b(?:not|no|never|without|cannot|cant|dont|doesnt|isnt|arent|wasnt|wont|none|neither|nor|lack|lacks|lacking)\b/;
const OPP = [['increase', 'decrease'], ['increases', 'decreases'], ['increasing', 'decreasing'], ['left', 'right'], ['up', 'down'], ['upper', 'lower'], ['high', 'low'], ['higher', 'lower'], ['more', 'less'], ['more', 'fewer'], ['before', 'after'], ['positive', 'negative'], ['north', 'south'], ['east', 'west'], ['inside', 'outside'], ['internal', 'external'], ['first', 'last'], ['large', 'small'], ['larger', 'smaller'], ['big', 'small'], ['hot', 'cold'], ['gain', 'lose'], ['gains', 'loses'], ['gain', 'loss'], ['absorb', 'release'], ['absorbs', 'releases'], ['toward', 'away'], ['towards', 'away'], ['acid', 'base'], ['male', 'female'], ['supply', 'demand'], ['fast', 'slow'], ['faster', 'slower'], ['maximum', 'minimum'], ['true', 'false'], ['anterior', 'posterior'], ['dorsal', 'ventral'], ['proximal', 'distal'], ['medial', 'lateral'], ['superior', 'inferior'], ['artery', 'vein'], ['arteries', 'veins'], ['push', 'pull'], ['buy', 'sell'], ['open', 'close'], ['opens', 'closes'], ['rise', 'fall'], ['rises', 'falls'], ['above', 'below'], ['anode', 'cathode'], ['oxidation', 'reduction'], ['proton', 'electron'], ['protons', 'electrons'], ['numerator', 'denominator'], ['asexual', 'sexual'], ['mother', 'father'], ['with', 'without']];
const stem = (w) => {
  if (w.length <= 4) return w.replace(/s$/, '');
  return w.replace(/(?:ies)$/, 'y').replace(/(?:sses)$/, 'ss').replace(/(?<=\p{L}{3})(?:ing|ed|es|s|ly)$/u, '');
};
function sameIdea(a, b) {
  if (a === b) return true;
  if (/\d/.test(a + b) || confusable(a, b)) return false;
  if (nearWord(a, b)) return true;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i >= 5 && i / Math.max(a.length, b.length) >= 0.6;
}
/** Key-word comparison used by smart grading. */
export function sameMeaning(input, expected) {
  const a = stripAccents(loose(input));
  const b = stripAccents(loose(expected));
  if (CJK.test(a + b) || digits(a) !== digits(b)) return false;
  if (NEG.test(a) !== NEG.test(b)) return false;
  const wa = a.split(' ');
  const wb = b.split(' ');
  for (const [x, y] of OPP) {
    if (wa.includes(x) && !wb.includes(x) && wb.includes(y) && !wa.includes(y)) return false;
    if (wa.includes(y) && !wb.includes(y) && wb.includes(x) && !wa.includes(x)) return false;
  }
  const uniq = (ws) => [...new Set(ws.filter((w) => !STOP.has(w)).map(stem))];
  const ka = uniq(wa);
  const kb = uniq(wb);
  if (kb.length < 3 || ka.length < 2) return false;
  if (ka.some((w) => kb.some((e) => confusable(w, e)))) return false;
  const hit = kb.filter((e) => ka.some((w) => sameIdea(w, e))).length;
  const used = ka.filter((w) => kb.some((e) => sameIdea(w, e))).length;
  const need = kb.length >= 10 ? 0.45 : kb.length >= 6 ? 0.5 : 0.6;
  return hit >= 2 && hit / kb.length >= need && used / ka.length >= 0.5;
}

function listMatch(input, expected, near) {
  const want = splitList(expected).map(core);
  if (want.length < 2) return false;
  let got = splitList(input).map(core);
  if (got.length < 2) got = String(input).split(/\s*(?:[,;/\n]|\band\b|&)\s*/i).map(core).filter(Boolean);
  if (got.length !== want.length) return false;
  const left = want.slice();
  return got.every((g) => {
    const i = left.findIndex((w) => (near ? nearText(g, w) : g === w));
    if (i < 0) return false;
    left.splice(i, 1);
    return true;
  });
}

/**
 * Grade a typed answer.
 * others: the answers of the other cards, so that a real answer to a different card is never excused as a typo.
 * Returns { ok, kind: 'exact' | 'accent' | 'typo' | 'meaning' | null }.
 */
export function grade(input, expected, { level = 'smart', one = false, others = [] } = {}) {
  const no = { ok: false, kind: null };
  const yes = (kind) => ({ ok: true, kind });
  const typed = loose(input);
  if (!norm(input)) return no;
  const forms = acceptedForms(expected, { one, level });
  if (forms.some((f) => norm(f) === norm(input) || loose(f) === typed)) return yes('exact');
  if (listMatch(input, expected, false)) return yes('exact');
  if (one) {
    const items = String(input).split(/\s*(?:[;,/\n]|\bor\b)\s*/i).map(core).filter(Boolean);
    const all = new Set(forms.map(core));
    if (items.length > 1 && items.every((i) => all.has(i))) return yes('exact');
  }
  if (level === 'strict') return no;
  const c = core(input);
  if (!c) return no;
  if (forms.some((f) => core(f) === c)) return yes('exact');
  const plain = stripAccents(c);
  if (others.some((o) => core(o) === c)) return no;
  if (forms.some((f) => stripAccents(core(f)) === plain)) return yes('accent');
  if (others.some((o) => stripAccents(core(o)) === plain)) return no;
  if (forms.some((f) => nearText(plain, stripAccents(core(f))))) return yes('typo');
  if (listMatch(input, expected, true)) return yes('typo');
  // A list of short items has to be complete, so key words are not enough there.
  const list = splitList(expected);
  const shortList = list.length > 1 && list.every((i) => i.split(/\s+/).length <= 4);
  if (level === 'smart' && !shortList && sameMeaning(input, expected)) return yes('meaning');
  return no;
}
