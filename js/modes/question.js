// Question pieces shared by Learn, Test and practice tests.
import { html, useState } from '../../vendor/preact.js';
import { Icon, Side, Diagram } from '../ui.js';
import { setOfCard } from '../store.js';
import { textOf, other, sideKey } from '../questions.js';
import { grade } from '../grading.js';
import { levelFor, sideName } from './shell.js';

const KIND_NOTE = { typo: 'Close enough. Check the spelling.', accent: 'Right, but watch the accents.', meaning: 'Same idea, in your own words.' };
export const kindNote = (k) => KIND_NOTE[k];

/** Mark one answer. `get(id)` returns a card. Returns { ok, points, total, kind }. */
export function markAnswer(q, given, get, { one = false, pool = [] } = {}) {
  const res = (ok, kind = null) => ({ ok, kind, points: ok ? 1 : 0, total: 1 });
  if (q.type === 'matching') {
    const g = given || {};
    const points = q.cardIds.filter((id) => pairRight(q, id, g[id], get)).length;
    return { ok: points === q.cardIds.length, points, total: q.cardIds.length, kind: null };
  }
  if (given === undefined || given === null || given === '') return res(false);
  if (q.type === 'mc') return res(!!q.options[given]?.correct);
  if (q.type === 'tf') return res(given === q.truth);
  if (q.type === 'locate') return res(given === q.cardId);
  if (q.type === 'select') return res(q.options.every((o, i) => !!o.correct === given.includes(i)));
  const card = get(q.cardId);
  const right = textOf(card, q.answerSide);
  // Another card with the same prompt is also a right answer.
  const twins = pool.filter((c) => c.id !== card.id && sideKey(c, q.promptSide) === sideKey(card, q.promptSide));
  if (q.type === 'spell') return res(grade(given, right, { level: 'strict' }).ok);
  const others = pool.filter((c) => c.id !== card.id && !twins.includes(c)).map((c) => textOf(c, q.answerSide));
  const opts = { level: levelFor(card.id), one, others };
  const g = grade(given, right, opts);
  if (g.ok) return res(true, g.kind);
  return res(twins.some((c) => grade(given, textOf(c, q.answerSide), opts).ok));
}
export const pairRight = (q, id, chosen, get) => !!chosen && (chosen === id || sideKey(get(chosen), q.answerSide) === sideKey(get(id), q.answerSide));

/** Plain-text versions, for saved test results. */
export function answerText(q, get) {
  if (q.type === 'tf') return q.truth ? 'True' : `False. It is “${textOf(get(q.cardId), q.answerSide) || '(image)'}”`;
  if (q.type === 'select') return q.options.filter((o) => o.correct).map((o) => o.text).join(', ');
  return textOf(get(q.cardId), q.answerSide) || (q.type === 'locate' ? 'The marked point' : '(image)');
}
export function givenText(q, given, get) {
  if (given === undefined || given === null || given === '') return '';
  if (q.type === 'tf') return given ? 'True' : 'False';
  if (q.type === 'mc') return q.options[given].text || '(image)';
  if (q.type === 'select') return given.map((i) => q.options[i].text).join(', ');
  if (q.type === 'locate') return 'A point on the diagram';
  return String(given);
}

const OptionBody = ({ o, side, get }) => {
  if (o.custom || !o.cardId) return html`<span class="side"><span class="rich" dir="auto">${o.text}</span></span>`;
  const c = get(o.cardId);
  return html`<${Side} card=${c} side=${side} noPoint />`;
};

/** Answer controls. `mark` is null while open, or the result of markAnswer once answered. */
export function Answer({ q, get, given, mark, onAnswer, numbers }) {
  const done = !!mark;
  if (q.type === 'mc')
    return html`<div class="opts" role="group" aria-label="Choices">${q.options.map((o, i) => {
      const cls = done ? (o.correct ? 'good' : given === i ? 'bad' : 'dim') : given === i ? 'sel' : '';
      return html`<button type="button" class=${`opt ${cls}`} key=${i} disabled=${done} aria-pressed=${given === i} onClick=${() => onAnswer(i)}>
        <i>${done && o.correct ? html`<${Icon} n="check" size="15" />` : done && given === i ? html`<${Icon} n="x" size="15" />` : numbers ? i + 1 : 'ABCD'[i]}</i><${OptionBody} o=${o} side=${q.answerSide} get=${get} /></button>`;
    })}</div>`;
  if (q.type === 'tf')
    return html`<div class="opts" role="group" aria-label="True or false">${[true, false].map((v, i) => {
      const cls = done ? (v === q.truth ? 'good' : given === v ? 'bad' : 'dim') : given === v ? 'sel' : '';
      return html`<button type="button" class=${`opt ${cls}`} disabled=${done} aria-pressed=${given === v} onClick=${() => onAnswer(v)}><i>${numbers ? i + 1 : v ? 'T' : 'F'}</i><span>${v ? 'True' : 'False'}</span></button>`;
    })}</div>`;
  if (q.type === 'select') {
    const g = given || [];
    return html`<div class="opts" role="group" aria-label="Select all that apply">${q.options.map((o, i) => {
      const on = g.includes(i);
      const cls = done ? (o.correct ? 'good' : on ? 'bad' : 'dim') : on ? 'sel' : '';
      return html`<button type="button" class=${`opt ${cls}`} disabled=${done} role="checkbox" aria-checked=${on} onClick=${() => onAnswer(on ? g.filter((x) => x !== i) : [...g, i])}>
        <i style="border-radius:6px">${on || (done && o.correct) ? html`<${Icon} n="check" size="15" />` : ''}</i><span class="rich">${o.text}</span></button>`;
    })}</div>`;
  }
  if (q.type === 'locate') {
    const set = setOfCard(q.cardId);
    if (!set?.diagram) return html`<p class="muted">The diagram for this question is missing.</p>`;
    const marks = done ? { [q.cardId]: 'good', ...(given && given !== q.cardId ? { [given]: 'bad' } : {}) } : {};
    return html`<div style="text-align:center"><${Diagram} set=${set} active=${done ? null : given} hideNumbers marks=${marks} onPick=${(id) => !done && onAnswer(id)} /></div>`;
  }
  return null;
}

/** The statement half of a true/false question. */
export const Statement = ({ q, get }) => html`<div class="q-prompt" style="min-height:0"><${Side} card=${get(q.shown)} side=${q.answerSide} noPoint /></div>`;

const ASK = { mc: 'Choose the', tf: 'Is this the right', written: 'Type the', spell: 'Type what you hear', select: 'Select all that apply', locate: 'Tap the right point on the diagram', flash: 'Do you know the' };
export const askText = (q) => (['spell', 'select', 'locate'].includes(q.type) ? ASK[q.type] : `${ASK[q.type]} ${sideName(q.answerSide)}${['tf', 'flash'].includes(q.type) ? '?' : ''}`);

/** Extra letters a phone or laptop keyboard hides, taken from the answers in this deck. */
export function letterKeys(pool, side) {
  const seen = new Map();
  for (const c of pool.slice(0, 400)) for (const ch of textOf(c, side).toLowerCase().match(/[à-öø-ÿāăąćčđēęěğīıłńňōőœřśşšţťūůűźżžßñ¿¡]/g) || []) seen.set(ch, (seen.get(ch) || 0) + 1);
  return [...seen.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map((x) => x[0]).sort((a, b) => a.localeCompare(b));
}
export function insertAt(el, ch) {
  const a = el.selectionStart ?? el.value.length;
  const b = el.selectionEnd ?? a;
  el.value = el.value.slice(0, a) + ch + el.value.slice(b);
  el.setSelectionRange(a + ch.length, a + ch.length);
  el.focus();
  el.dispatchEvent(new Event('input', { bubbles: true }));
}
export const Letters = ({ list, target }) => list.length > 0 && html`<div class="row" style="gap:6px" aria-label="Special letters">${list.map((ch) => html`<button type="button" class="chip" style="min-height:38px;padding:4px 12px" onPointerDown=${(e) => e.preventDefault()} onClick=${() => target.current && insertAt(target.current, ch)}>${ch}</button>`)}</div>`;

/** Matching: pick an answer from the bank, then the place it belongs (or the other way round). */
export function Matching({ q, get, given = {}, mark, onAnswer }) {
  const [aim, setAim] = useState(null);
  const [held, setHeld] = useState(null);
  const done = !!mark;
  const used = new Set(Object.values(given));
  const place = (slot, bank) => {
    const g = Object.fromEntries(Object.entries(given).filter(([k, v]) => v !== bank && k !== slot));
    g[slot] = bank;
    onAnswer(g);
    setHeld(null);
    // When filling places in order, move on to the next empty one.
    setAim(held ? null : q.cardIds.find((id) => !g[id]) || null);
  };
  const tapSlot = (id) => {
    if (done) return;
    if (held) return place(id, held);
    if (given[id]) {
      const { [id]: gone, ...rest } = given;
      onAnswer(rest);
      setAim(id);
    } else setAim(aim === id ? null : id);
  };
  const tapBank = (id) => {
    if (used.has(id)) return;
    if (aim) return place(aim, id);
    setHeld(held === id ? null : id);
  };
  return html`<div class="matching">
    ${!done && html`<div class="bank" role="group" aria-label="Answers">${q.bank.map((id) => html`<button type="button" key=${id} class=${`chip ${held === id ? 'sel' : ''} ${used.has(id) ? 'used' : ''}`} disabled=${used.has(id)} aria-pressed=${held === id} onClick=${() => tapBank(id)}><${Side} card=${get(id)} side=${q.answerSide} noPoint /></button>`)}</div>`}
    ${q.cardIds.map((id) => {
      const g = given[id];
      const right = done && pairRight(q, id, g, get);
      return html`<div class="pair" key=${id}>
        <button type="button" class=${`slot ${g ? 'full' : ''} ${aim === id ? 'aim' : ''} ${done ? (right ? 'good' : 'bad') : ''}`} disabled=${done} onClick=${() => tapSlot(id)}>${g ? html`<${Side} card=${get(g)} side=${q.answerSide} noPoint />` : html`<span>${done ? 'Skipped' : `Choose the ${sideName(q.answerSide)}`}</span>`}${done ? html`<${Icon} n=${right ? 'check' : 'x'} size="18" />` : g ? html`<${Icon} n="x" size="16" />` : ''}</button>
        <${Side} card=${get(id)} side=${q.promptSide} />
        ${done && !right && html`<div class="reveal good" style="grid-column:1/-1"><${Icon} n="check" /><${Side} card=${get(id)} side=${q.answerSide} noPoint /></div>`}
      </div>`;
    })}</div>`;
}
