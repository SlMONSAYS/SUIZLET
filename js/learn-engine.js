// Decides what Learn asks next. A card moves 0 (new or missed) -> 1 (familiar) -> 2 (mastered).
import { shuffle } from './text.js';
import { makeChoice, makeTrueFalse, makeWritten, makeSpell, makeFlash, makeSelect, sideFor, other, typable, isComplete } from './questions.js';

export const GOALS = {
  quick: { label: 'Quickly study', note: 'One correct answer per term, mostly multiple choice' },
  memorize: { label: 'Memorize it all', note: 'Recognize each term first, then recall it from memory' },
};

/** Next stage for a card after an answer. */
export function advance(stage, correct, goal) {
  if (!correct) return 0;
  return goal === 'quick' ? 2 : Math.min(2, stage + 1);
}

/** Pick the question for one card, easier types first. */
export function questionFor(card, stage, cfg, pool, rng = Math.random) {
  const t = cfg.types;
  let side = sideFor(cfg.answerWith, rng);
  const easy = () => {
    if (t.select && t.mc) {
      const q = makeSelect(card, pool, rng);
      if (q) return q;
    }
    const order = shuffle([t.mc && 'mc', t.mc && 'mc', t.tf && 'tf', t.flash && 'flash'].filter(Boolean), rng);
    for (const k of order) {
      const q = k === 'mc' ? makeChoice(card, side, pool, rng) : k === 'tf' ? makeTrueFalse(card, side, pool, rng) : makeFlash(card, side);
      if (q) return q;
    }
    return null;
  };
  const hard = () => {
    const order = shuffle([t.written && 'written', t.spell && 'spell'].filter(Boolean), rng);
    for (const k of order) {
      const s = typable(card, side) ? side : other(side);
      const q = k === 'written' ? makeWritten(card, s) : makeSpell(card, 'term');
      if (q) return q;
    }
    return null;
  };
  const q = stage >= 1 ? hard() || easy() : easy() || hard();
  if (q) return q;
  // Nothing enabled fits this card (for example an image-only answer with only Written on).
  return makeChoice(card, side, pool, rng) || makeChoice(card, other(side), pool, rng) || makeFlash(card, side);
}

/**
 * Build the next round. stageOf(card) gives 0-2; missed(card) is true when the last answer was wrong.
 * Missed cards come first, then familiar ones, then new ones.
 */
export function buildRound(cards, stageOf, missed, cfg, rng = Math.random) {
  const pool = cards.filter(isComplete);
  const left = pool.filter((c) => stageOf(c) < 2);
  const mix = (l) => (cfg.shuffle ? shuffle(l, rng) : l);
  const again = mix(left.filter((c) => stageOf(c) === 0 && missed(c)));
  const familiar = mix(left.filter((c) => stageOf(c) === 1));
  const fresh = mix(left.filter((c) => stageOf(c) === 0 && !missed(c)));
  const chosen = [...again, ...familiar, ...fresh].slice(0, cfg.roundSize);
  const ordered = cfg.shuffle ? shuffle(chosen, rng) : chosen;
  return ordered.map((c) => questionFor(c, stageOf(c), cfg, pool, rng));
}
