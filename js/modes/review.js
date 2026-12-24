// Spaced repetition: rate how well you knew each card and it comes back at the right time.
import { html, useState, useEffect, useMemo } from '../../vendor/preact.js';
import { session, editSession, settings, setSetting, prog, editProg, recordAnswer, setOfCard, toggleStar } from '../store.js';
import { Icon, IconBtn, Btn, LinkBtn, Modal, Toggle, Select, openModal, useKeys } from '../ui.js';
import { buildQueue, schedule, intervalLabel, isNew, RATINGS } from '../srs.js';
import { dayKey, plural } from '../text.js';
import { textOf, other, isComplete } from '../questions.js';
import { speakCard, stopSpeaking } from '../speech.js';
import { confetti } from '../dom.js';
import { Study, TooFew, starredOf } from './shell.js';
import { FlipCard } from './flashcards.js';
import { QuickEdit } from '../pages/editor.js';

const NAMES = { repeat: 'Repeat', hard: 'Hard', okay: 'Okay', easy: 'Easy' };
const RV = { front: 'term', star: false, tts: false, day: '', n: 0, extra: 0 };
const srsOf = (c) => prog(c.id).srs;

export function Review({ deck }) {
  const read = () => {
    const r = { ...RV, ...(session(deck.key).rv || {}) };
    return r.day === dayKey() ? r : { ...r, day: dayKey(), n: 0, extra: 0 };
  };
  const [cfg, setCfg] = useState(read);
  const save = (p) => {
    const next = { ...read(), ...p };
    editSession(deck.key, { rv: next });
    setCfg(next);
  };
  const cards = deck.cards.filter(isComplete);
  const stars = starredOf(cards);
  const pool = cfg.star && stars.length ? stars : cards;
  const byId = new Map(deck.cards.map((c) => [c.id, c]));
  const plan = () => {
    const q = buildQueue(pool, srsOf, { newPerDay: Number(settings().newPerDay) + cfg.extra, introducedToday: cfg.n });
    // Mix new cards in between the due ones.
    const main = [];
    const gap = q.fresh.length ? Math.max(1, Math.round(q.due.length / q.fresh.length)) : 0;
    const f = q.fresh.slice();
    q.due.forEach((c, i) => {
      main.push(c.id);
      if (gap && (i + 1) % gap === 0 && f.length) main.push(f.shift().id);
    });
    return { main: [...main, ...f.map((c) => c.id)], later: [], done: 0, back: null };
  };
  const [q, setQ] = useState(plan);
  const [flipped, setFlipped] = useState(false);
  const limit = Number(settings().newPerDay);
  useEffect(() => setQ(plan()), [cfg.star, cfg.extra, limit]);

  const pickNext = (s) => {
    const now = Date.now();
    const ready = s.later.filter((x) => x.due <= now).sort((a, b) => a.due - b.due)[0];
    if (ready) return ready.id;
    if (s.main.length) return s.main[0];
    return s.later.slice().sort((a, b) => a.due - b.due)[0]?.id || null;
  };
  const id = useMemo(() => pickNext(q), [q]);
  const card = byId.get(id);
  const left = q.main.length + q.later.length;

  useEffect(() => {
    if (card && cfg.tts) speakCard(card, cfg.front, setOfCard(card.id));
  }, [q, cfg.tts]);

  const flip = () => {
    if (!card) return;
    setFlipped(!flipped);
    if (cfg.tts) speakCard(card, flipped ? cfg.front : other(cfg.front), setOfCard(card.id));
  };
  const rate = (r) => {
    if (!card || !flipped) return false;
    stopSpeaking();
    const before = prog(card.id);
    const srs = schedule(before.srs, r);
    const fresh = isNew(before.srs);
    recordAnswer(card.id, r !== 'repeat', { srs });
    if (fresh) save({ n: read().n + 1 });
    const main = q.main.filter((x) => x !== card.id);
    const later = q.later.filter((x) => x.id !== card.id);
    if (srs.ivl < 1) later.push({ id: card.id, due: srs.due });
    setFlipped(false);
    const next = { main, later, done: q.done + (srs.ivl < 1 ? 0 : 1), back: { q, id: card.id, before, fresh } };
    setQ(next);
    if (!main.length && !later.length) confetti();
  };
  const undo = () => {
    const b = q.back;
    if (!b) return;
    editProg(b.id, b.before, true);
    if (b.fresh) save({ n: Math.max(0, read().n - 1) });
    setFlipped(false);
    setQ({ ...b.q, back: null });
  };
  useKeys({ ' ': flip, Enter: flip, 1: () => rate('repeat'), 2: () => rate('hard'), 3: () => rate('okay'), 4: () => rate('easy'), z: undo, s: () => card && toggleStar(card.id), l: () => card && speakCard(card, flipped ? other(cfg.front) : cfg.front, setOfCard(card.id)) });

  const options = () => openModal((done) => html`<${Options} cfg=${read()} save=${save} stars=${stars.length} onClose=${() => done()} />`);
  const edit = (c) => openModal((done) => html`<${QuickEdit} set=${setOfCard(c.id)} card=${c} onClose=${() => done()} />`);

  let body;
  if (!cards.length) body = html`<${TooFew} deck=${deck} need="1" what="complete term" />`;
  else if (!card) {
    const now = Date.now();
    const upcoming = pool.map(srsOf).filter((s) => !isNew(s) && s.due > now);
    const day = 86400000;
    const tomorrow = upcoming.filter((s) => s.due - now <= day).length;
    const week = upcoming.filter((s) => s.due - now <= 7 * day).length;
    const unseen = pool.filter((c) => isNew(srsOf(c))).length;
    body = html`<div class="card over" style="padding:32px 20px">
      <h1>${q.done ? 'You’re done for today!' : 'Nothing is due right now'}</h1>
      ${q.done > 0 && html`<p>You reviewed ${plural(q.done, 'card')}.</p>`}
      <div class="tally" style="width:min(300px,100%)"><div><span>Due by tomorrow</span><span>${tomorrow}</span></div><div><span>Due this week</span><span>${week}</span></div><div><span>Not started yet</span><span>${unseen}</span></div></div>
      <p class="muted">Come back when cards are due. Spreading reviews over days is what makes them stick.</p>
      <div class="row" style="justify-content:center">${unseen > 0 && html`<${Btn} kind="primary" onClick=${() => save({ extra: read().extra + 10 })}>Learn ${Math.min(10, unseen)} more new cards<//>`}<${LinkBtn} href=${deck.path}>Back to ${deck.kind === 'set' ? 'the set' : 'the folder'}<//></div>
    </div>`;
  } else {
    const s = srsOf(card);
    const tag = isNew(s) ? html`<span class="pill">New</span>` : s.ivl < 1 ? html`<span class="pill bad">Again</span>` : html`<span class="pill gold">Review</span>`;
    body = html`<div class="fc" style="flex:1;grid-template-rows:1fr auto">
      <${FlipCard} card=${card} front=${cfg.front} flipped=${flipped} dir=${1} onFlip=${flip} onSwipe=${() => {}} hint=${tag} onEdit=${edit} />
      ${flipped
        ? html`<div class="rates" role="group" aria-label="How well did you know it?">${RATINGS.map((r) => html`<button type="button" class=${r} onClick=${() => rate(r)}>${NAMES[r]}<small>${intervalLabel(s, r)}</small></button>`)}</div>`
        : html`<${Btn} kind="primary big" cls="block" onClick=${flip}>Show the ${other(cfg.front) === 'def' ? 'definition' : 'term'}<//>`}
    </div>`;
  }
  return html`<${Study} deck=${deck} mode="review" sub=${card ? `${plural(left, 'card')} left today` : ''} onOptions=${options} extra=${q.back && html`<${IconBtn} n="undo-2" label="Undo" onClick=${undo} />`}>${body}<//>`;
}

function Options({ cfg, save, stars, onClose }) {
  const [c, setC] = useState(cfg);
  const [n, setN] = useState(settings().newPerDay);
  const set = (p) => (save(p), setC({ ...c, ...p }));
  return html`<${Modal} title="Options" onClose=${onClose} foot=${html`<${Btn} kind="primary" onClick=${onClose}>Done<//>`}>
    <${Select} inline label="New cards per day, for each set" value=${n} options=${[5, 10, 15, 20, 30, 50, 100, 9999].map((x) => [x, x === 9999 ? 'No limit' : x])} onChange=${(v) => (setSetting({ newPerDay: Number(v) }), setN(Number(v)))} />
    <${Select} inline label="Front of card" value=${c.front} options=${[['term', 'Term'], ['def', 'Definition']]} onChange=${(v) => set({ front: v })} />
    <${Toggle} label="Starred terms only" note=${stars ? '' : 'Star some terms first'} on=${c.star && stars > 0} disabled=${!stars} onChange=${(v) => set({ star: v })} />
    <${Toggle} label="Read cards aloud" on=${c.tts} onChange=${(v) => set({ tts: v })} />
    <div class="note stack" style="gap:6px"><b>How it works</b><span><b>Repeat</b> brings the card back in about a minute, <b>Hard</b> in about ten. <b>Okay</b> waits a day and <b>Easy</b> waits four. Each time you remember a card, the wait gets longer.</span></div><//>`;
}
