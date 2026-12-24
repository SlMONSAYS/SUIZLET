import { html, useState, useEffect, useRef } from '../../vendor/preact.js';
import { session, editSession, addScore, logStudy, setOfCard } from '../store.js';
import { Btn, LinkBtn, Modal, Side, Toggle, Select, openModal } from '../ui.js';
import { isComplete, sideKey, textOf } from '../questions.js';
import { shuffle, plural } from '../text.js';
import { blip } from '../speech.js';
import { confetti } from '../dom.js';
import { Study, TooFew, starredOf, pickCards, ScoreList } from './shell.js';

const secs = (ms) => `${(ms / 1000).toFixed(1)}s`;
const longWord = (t) => Math.max(0, ...t.split(/[\s-]+/).map((w) => w.length));
export const tileSize = (t) => (t.length > 75 || longWord(t) > 13 ? 'l' : t.length > 34 || longWord(t) > 11 ? 'm' : '');

/** Cards whose sides all look different, so every pair has one answer. */
export function distinct(cards, n) {
  const a = new Set();
  const b = new Set();
  const out = [];
  for (const c of shuffle(cards)) {
    const [x, y] = [sideKey(c, 'term'), sideKey(c, 'def')];
    // The same text may not appear twice anywhere on the board.
    if (a.has(x) || b.has(y) || a.has(y) || b.has(x) || x === y || (c.point && !textOf(c, 'def').trim() && !c.image)) continue;
    a.add(x);
    b.add(y);
    out.push(c);
    if (out.length === n) break;
  }
  return out;
}

export function Match({ deck }) {
  const cfg = { star: false, pairs: 6, ...(session(deck.key).match || {}) };
  const pool = pickCards(deck, cfg, isComplete);
  const [game, setGame] = useState(null); // { tiles, t0, penalty, end, result }
  const [sel, setSel] = useState(null);
  const [bad, setBad] = useState([]);
  const [gone, setGone] = useState([]);
  const [now, setNow] = useState(0);
  const lock = useRef(false);

  const start = () => {
    const c = { star: false, pairs: 6, ...(session(deck.key).match || {}) };
    const cards = distinct(pickCards(deck, c, isComplete), c.pairs);
    const tiles = shuffle(cards.flatMap((x) => [{ k: `${x.id}t`, card: x, side: 'term' }, { k: `${x.id}d`, card: x, side: 'def' }]));
    setSel(null);
    setGone([]);
    setBad([]);
    lock.current = false;
    setNow(0);
    setGame({ tiles, t0: performance.now(), penalty: 0, end: 0 });
  };
  useEffect(() => {
    if (!game || game.end) return;
    const t = setInterval(() => setNow(performance.now() - game.t0 + game.penalty), 100);
    return () => clearInterval(t);
  }, [game]);

  const tap = (t) => {
    if (lock.current || gone.includes(t.k) || game.end) return;
    if (!sel) return setSel(t);
    if (sel.k === t.k) return setSel(null);
    if (sel.card.id === t.card.id) {
      const g = [...gone, sel.k, t.k];
      setGone(g);
      setSel(null);
      blip('good');
      if (g.length === game.tiles.length) {
        const ms = Math.round(performance.now() - game.t0 + game.penalty);
        setNow(ms);
        const result = addScore(deck.key, `match${game.tiles.length / 2}`, ms, true);
        logStudy(setOfCard(t.card.id)?.id, game.tiles.length / 2);
        setTimeout(() => setGame((x) => ({ ...x, end: ms, result })), 420);
        if (result.isBest) confetti();
        blip('win');
      }
    } else {
      lock.current = true;
      setBad([sel.k, t.k]);
      blip('bad');
      setGame({ ...game, penalty: game.penalty + 1000 });
      setTimeout(() => {
        setBad([]);
        setSel(null);
        lock.current = false;
      }, 380);
    }
  };
  const options = () => openModal((done) => html`<${Options} deck=${deck} onClose=${() => (done(), setGame(null))} />`);

  let body;
  if (distinct(pool, 2).length < 2) body = html`<${TooFew} deck=${deck} need="2" />`;
  else if (!game) {
    const best = session(deck.key).best?.[`match${Math.min(cfg.pairs, pool.length)}`]?.[0];
    body = html`<div class="over"><h1>Ready to play?</h1><p>Match every term with its definition as fast as you can. A wrong pair adds one second.</p>${best && html`<p><b>Best time: ${secs(best.v)}</b></p>`}<${Btn} kind="primary big" autofocus onClick=${start}>Start game<//></div>`;
  } else if (game.end) {
    const { list, isBest, first } = game.result;
    const at = list.find((x) => x.v === game.end)?.at;
    body = html`<div class="over"><h1>${isBest && !first ? 'New personal best!' : isBest ? 'Nice first time!' : 'Nice matching!'}</h1><div class="score">${secs(game.end)}</div>
      ${!isBest && html`<p>Your best is ${secs(list[0].v)}. Can you beat it?</p>`}
      <div class="row" style="justify-content:center"><${Btn} kind="primary big" onClick=${start}>Play again<//><${LinkBtn} kind="big" href=${`${deck.path}/learn`}>Go to Learn<//></div><${ScoreList} list=${list} meAt=${at} fmt=${secs} /></div>`;
  } else
    body = html`<div class="game"><div class="match-grid" style=${game.tiles.length > 12 ? 'grid-template-columns:repeat(auto-fit,minmax(104px,1fr))' : ''}>${game.tiles.map((t) => html`<button type="button" key=${t.k} class=${`tile ${tileSize(textOf(t.card, t.side))} ${sel?.k === t.k ? 'sel' : ''} ${bad.includes(t.k) ? 'bad' : ''} ${gone.includes(t.k) ? 'good' : ''}`} disabled=${gone.includes(t.k)} aria-pressed=${sel?.k === t.k} onClick=${() => tap(t)}><${Side} card=${t.card} side=${t.side} noPoint /></button>`)}</div></div>`;
  return html`<${Study} deck=${deck} mode="match" wide sub=${game ? secs(game.end || now) : ''} onOptions=${options}>${body}<//>`;
}
function Options({ deck, onClose }) {
  const [c, setC] = useState({ star: false, pairs: 6, ...(session(deck.key).match || {}) });
  const stars = starredOf(deck.cards.filter(isComplete)).length;
  const set = (p) => {
    const n = { ...c, ...p };
    editSession(deck.key, { match: n });
    setC(n);
  };
  return html`<${Modal} title="Options" onClose=${onClose} foot=${html`<${Btn} kind="primary" onClick=${onClose}>Done<//>`}>
    <${Toggle} label="Study starred terms only" note=${stars >= 2 ? plural(stars, 'starred term') : 'Star at least two terms first'} on=${c.star && stars >= 2} disabled=${stars < 2} onChange=${(v) => set({ star: v })} />
    <${Select} inline label="Pairs on the board" value=${c.pairs} options=${[[4, '4'], [6, '6'], [8, '8'], [10, '10']]} onChange=${(v) => set({ pairs: Number(v) })} /><//>`;
}
