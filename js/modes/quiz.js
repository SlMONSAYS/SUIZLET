// The question pop-up used by Blocks and Charms.
import { html, useState, useEffect, useRef } from '../../vendor/preact.js';
import { Icon, Btn, Side } from '../ui.js';
import { makeChoice, makeWritten, sideFor, isComplete } from '../questions.js';
import { recentPicker } from './picker.js';
import { logStudy, setOfCard } from '../store.js';
import { blip } from '../speech.js';
import { markAnswer, Answer, askText, letterKeys, Letters } from './question.js';
import { useKeys } from '../ui.js';
import { isPhone } from '../dom.js';

/** Hands out questions without repeating a card too soon, and brings missed cards back early. */
export function questionSource(cards, { answerWith = 'term', written = false }) {
  const pool = cards.filter(isComplete);
  const next = recentPicker(pool);
  return {
    pool,
    next(swapFrom) {
      const card = next.pick(swapFrom);
      const side = sideFor(answerWith);
      const other = side === 'term' ? 'def' : 'term';
      return (written && makeWritten(card, side)) || makeChoice(card, side, pool) || makeChoice(card, other, pool) || makeWritten(card, side) || makeWritten(card, other);
    },
    report: next.report,
  };
}

export function GameQuestion({ source, reward, onDone, canSwap = true }) {
  const [q, setQ] = useState(() => source.next());
  const [given, setGiven] = useState();
  const [mark, setMark] = useState(null);
  const [text, setText] = useState('');
  const [swapped, setSwapped] = useState(!canSwap);
  const input = useRef();
  const get = (id) => source.pool.find((c) => c.id === id);
  const card = get(q.cardId);
  const over = useRef(false);
  const done = (ok) => {
    if (over.current) return;
    over.current = true;
    onDone(ok);
  };
  const settle = (v, m) => {
    if (mark) return;
    setGiven(v);
    setMark(m);
    source.report(q.cardId, m.ok);
    logStudy(setOfCard(q.cardId)?.id);
    blip(m.ok ? 'good' : 'bad');
    if (m.ok) setTimeout(() => done(true), 750);
  };
  useEffect(() => {
    if (q.type === 'written') input.current?.focus({ preventScroll: true });
  }, [q]);
  const pick = (n) => () => (!mark && q.options?.[n] ? settle(n, markAnswer(q, n, get)) : mark && !mark.ok ? done(false) : false);
  useKeys({ 1: pick(0), 2: pick(1), 3: pick(2), 4: pick(3), Enter: () => (mark && !mark.ok ? done(false) : false), ' ': () => (mark && !mark.ok ? done(false) : false) });
  return html`<div class="scrim" style="z-index:90"><div class="modal game-q" role="dialog" aria-modal="true" aria-label="Question">
    <div class="modal-body" style="padding-top:18px">
      <div class="row spread"><b>${reward}</b>${!swapped && !mark && html`<button type="button" class="linkish" onClick=${() => (setSwapped(true), setText(''), setQ(source.next(q.cardId)))}>Swap question</button>`}</div>
      <div class="q-prompt" style="min-height:0"><${Side} card=${card} side=${q.promptSide} /></div>
      <p class=${`q-ask ${mark ? (mark.ok ? 'good' : 'bad') : ''}`} role="status">${mark ? (mark.ok ? 'Correct!' : 'Not quite. Here’s the right answer.') : askText(q)}</p>
      ${q.type === 'written'
        ? mark
          ? html`<div class="stack" style="gap:8px">${!mark.ok && text.trim() && html`<div class="reveal bad"><${Icon} n="x" /><span class="rich">${text}</span></div>`}<div class="reveal good"><${Icon} n="check" /><${Side} card=${card} side=${q.answerSide} noPoint /></div></div>`
          : html`<form class="stack" style="gap:10px" onSubmit=${(e) => (e.preventDefault(), text.trim() && settle(text, markAnswer(q, text, get, { pool: source.pool })))}><div class="answer-row"><input class="input" ref=${input} value=${text} onInput=${(e) => setText(e.target.value)} aria-label="Your answer" placeholder="Type the answer" autocomplete="off" autocapitalize="off" autocorrect=${false} spellcheck=${false} /><${Btn} kind="primary" type="submit" disabled=${!text.trim()}>Answer<//></div><${Letters} list=${letterKeys(source.pool, q.answerSide)} target=${input} /></form>`
        : html`<${Answer} q=${q} get=${get} given=${given} mark=${mark} onAnswer=${(v) => settle(v, markAnswer(q, v, get))} numbers=${!isPhone()} />`}
      ${mark && !mark.ok ? html`<${Btn} kind="primary big" autofocus onClick=${() => done(false)}>Continue<//>` : !mark && html`<div style="text-align:center"><button type="button" class="linkish" onClick=${() => settle(undefined, { ok: false, kind: null })}>Don’t know?</button></div>`}
    </div></div></div>`;
}
