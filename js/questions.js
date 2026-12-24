// Builds questions from cards. Pure: takes cards, returns plain objects.
import { shuffle, loose, splitList } from './text.js';

export const other = (side) => (side === 'term' ? 'def' : 'term');
export const textOf = (card, side) => (side === 'term' ? card.term : card.def) || '';
export const imageOf = (card, side) => (side === 'term' ? card.termImage : card.image) || null;
/** Does this side show anything? A diagram point counts as content for the definition side. */
export const hasSide = (card, side) => !!(textOf(card, side).trim() || imageOf(card, side) || (side === 'def' && card.point));
export const isComplete = (card) => hasSide(card, 'term') && hasSide(card, 'def');
export const typable = (card, side) => {
  const t = textOf(card, side).trim();
  return !!t && t.length <= 300;
};
/** Two sides with the same key look identical to the learner. */
export function sideKey(card, side) {
  const img = imageOf(card, side);
  const pt = side === 'def' && card.point ? `@${card.point.x.toFixed(4)},${card.point.y.toFixed(4)}` : '';
  return loose(textOf(card, side)) + (img ? `#${img.length}${img.slice(-24)}` : '') + pt;
}

const optionOf = (card, side) => ({ cardId: card.id, text: textOf(card, side), side });

/** Wrong options that are plausible (similar length) and not secretly right. */
export function distractors(card, side, pool, n, rng = Math.random) {
  const promptKey = sideKey(card, other(side));
  const seen = new Set([sideKey(card, side)]);
  const len = textOf(card, side).length;
  const wantsText = !!textOf(card, side).trim();
  const cands = [];
  for (const c of shuffle(pool, rng)) {
    if (c.id === card.id || !hasSide(c, side)) continue;
    if (side === 'def' && !textOf(c, side).trim() && !imageOf(c, side)) continue;
    const k = sideKey(c, side);
    if (seen.has(k) || (promptKey && sideKey(c, other(side)) === promptKey)) continue;
    seen.add(k);
    const t = textOf(c, side);
    const sameKind = !!t.trim() === wantsText ? 0 : 1;
    cands.push({ c, score: sameKind * 5 + Math.abs(t.length - len) / (len + 12) + rng() * 0.9 });
  }
  cands.sort((a, b) => a.score - b.score);
  return cands.slice(0, n).map((x) => x.c);
}

let qn = 0;
const base = (type, card, answerSide) => ({ id: `q${++qn}-${card.id}`, type, cardId: card.id, answerSide, promptSide: other(answerSide) });

export function makeChoice(card, answerSide, pool, rng = Math.random, n = 4) {
  // A card with only a point on a diagram as its definition is answered by tapping the diagram.
  if (answerSide === 'def' && card.point && !textOf(card, 'def').trim() && !card.image) return makeLocate(card);
  const q = base('mc', card, answerSide);
  const custom = answerSide === 'def' ? (card.choices || []).filter((t) => t.trim() && loose(t) !== loose(card.def || '')) : [];
  const wrong = custom.slice(0, n - 1).map((text) => ({ text, custom: true }));
  if (wrong.length < n - 1 && !custom.length) wrong.push(...distractors(card, answerSide, pool, n - 1, rng).map((c) => optionOf(c, answerSide)));
  if (!wrong.length) return null;
  q.options = shuffle([{ ...optionOf(card, answerSide), correct: true }, ...wrong], rng);
  return q;
}
export function makeTrueFalse(card, answerSide, pool, rng = Math.random) {
  if (!textOf(card, answerSide).trim() && !imageOf(card, answerSide)) return null;
  const q = base('tf', card, answerSide);
  const wrong = distractors(card, answerSide, pool, 3, rng);
  if (!wrong.length) return null;
  q.truth = rng() < 0.5;
  q.shown = q.truth ? card.id : wrong[Math.floor(rng() * wrong.length)].id;
  return q;
}
export function makeWritten(card, answerSide) {
  return typable(card, answerSide) ? base('written', card, answerSide) : null;
}
export function makeSpell(card, side = 'term') {
  return typable(card, side) && textOf(card, side).length <= 80 ? { ...base('spell', card, side) } : null;
}
export const makeFlash = (card, answerSide) => base('flash', card, answerSide);
export function makeLocate(card) {
  return card.point ? { ...base('locate', card, 'def') } : null;
}
/** "Select all that apply", for cards whose definition is a list. */
export function makeSelect(card, pool, rng = Math.random) {
  const items = splitList(card.def);
  if (items.length < 2 || items.length > 6 || items.some((i) => i.length > 70)) return null;
  const mine = new Set(items.map(loose));
  const extra = [];
  for (const c of shuffle(pool, rng)) {
    if (c.id === card.id) continue;
    for (const i of splitList(c.def)) {
      const k = loose(i);
      if (i.length <= 70 && !mine.has(k) && !extra.some((e) => loose(e) === k)) extra.push(i);
    }
  }
  if (extra.length < 2) return null;
  const wrong = shuffle(extra, rng).slice(0, Math.max(2, Math.min(4, 7 - items.length)));
  const q = base('select', card, 'def');
  q.options = shuffle([...items.map((text) => ({ text, correct: true })), ...wrong.map((text) => ({ text }))], rng);
  return q;
}
export function makeMatching(cards, answerSide, rng = Math.random) {
  const q = { id: `q${++qn}-match`, type: 'matching', answerSide, promptSide: other(answerSide), cardIds: cards.map((c) => c.id) };
  q.bank = shuffle(q.cardIds, rng);
  return q;
}

export const sideFor = (answerWith, rng = Math.random) => (answerWith === 'both' ? (rng() < 0.5 ? 'term' : 'def') : answerWith);

/** Assemble a test. Returns sections in reading order: true/false, choice, matching, written. */
export function buildTest(allCards, { count, answerWith = 'def', types, rng = Math.random }) {
  const cards = allCards.filter(isComplete);
  const on = ['tf', 'mc', 'matching', 'written'].filter((t) => types[t]);
  if (!cards.length || !on.length) return [];
  let deck = shuffle(cards, rng).slice(0, Math.min(count, cards.length));
  const quota = {};
  on.forEach((t, i) => (quota[t] = Math.floor(deck.length / on.length) + (i < deck.length % on.length ? 1 : 0)));
  // Matching needs at least two pairs; hand a lone slot to another type when there is one.
  if (quota.matching === 1 && on.length > 1) {
    quota.matching = 0;
    quota[on.find((t) => t !== 'matching')]++;
  }
  const out = { tf: [], mc: [], matching: [], written: [] };
  const take = (n, ok) => {
    const got = [];
    deck = deck.filter((c) => (got.length < n && ok(c) ? (got.push(c), false) : true));
    return got;
  };
  const spare = [];
  if (quota.written) {
    // Cards with short answers make the fairest written questions.
    const preferred = answerWith === 'both' ? null : answerWith;
    const got = take(quota.written, (c) => (preferred ? typable(c, preferred) : typable(c, 'term') || typable(c, 'def')));
    for (const c of got) {
      let side = sideFor(answerWith, rng);
      if (!typable(c, side)) side = other(side);
      out.written.push(makeWritten(c, side));
    }
  }
  if (quota.matching) {
    const seenA = new Set();
    const seenB = new Set();
    const got = take(quota.matching, (c) => {
      const a = sideKey(c, 'term');
      const b = sideKey(c, 'def');
      if (seenA.has(a) || seenB.has(b) || (!textOf(c, 'def').trim() && !c.image)) return false;
      seenA.add(a);
      seenB.add(b);
      return true;
    });
    for (let i = 0; i < got.length; ) {
      const left = got.length - i;
      const size = left <= 10 ? left : left - 10 === 1 ? 9 : 10;
      const group = got.slice(i, i + size);
      if (group.length >= 2 || on.length === 1) out.matching.push(makeMatching(group, sideFor(answerWith, rng), rng));
      else spare.push(...group);
      i += size;
    }
  }
  deck.push(...spare);
  const choice = (c) => {
    const side = sideFor(answerWith, rng);
    return makeChoice(c, side, cards, rng) || makeChoice(c, other(side), cards, rng);
  };
  const tf = (c) => {
    const side = sideFor(answerWith, rng);
    return makeTrueFalse(c, side, cards, rng) || makeTrueFalse(c, other(side), cards, rng);
  };
  const written = (c) => {
    const side = sideFor(answerWith, rng);
    return makeWritten(c, side) || makeWritten(c, other(side));
  };
  if (quota.tf) for (const c of take(quota.tf, () => true)) out.tf.push(tf(c) || written(c));
  // Everything left over becomes multiple choice when that is on, otherwise any type that is on.
  for (const c of deck) {
    const q = (types.mc && choice(c)) || (types.tf && tf(c)) || (types.written && written(c)) || (types.matching && choice(c)) || written(c);
    if (q) out[q.type === 'locate' ? 'mc' : q.type].push(q);
  }
  return [...out.tf, ...out.mc, ...out.matching, ...out.written].filter(Boolean);
}
