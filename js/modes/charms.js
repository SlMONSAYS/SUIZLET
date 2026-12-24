import { html, useState, useEffect, useRef, useMemo } from '../../vendor/preact.js';
import { session, addScore } from '../store.js';
import { Icon, Btn, LinkBtn, openModal } from '../ui.js';
import { isComplete } from '../questions.js';
import { plural } from '../text.js';
import { blip } from '../speech.js';
import { confetti } from '../dom.js';
import { Study, TooFew, pickCards, ScoreList } from './shell.js';
import { questionSource, GameQuestion } from './quiz.js';
import { GameOptions } from './blocks.js';
import { N, newCharms, runs, swapped, collapse, findMove, reshuffle, at } from './grid-games.js';

const CFG = { star: false, answerWith: 'term', written: false };
const read = (deck) => ({ ...CFG, ...(session(deck.key).charms || {}) });
const LOOK = [['heart', '#e0466b'], ['star', '#d99400'], ['moon', '#5b62e8'], ['leaf', '#1f9d63'], ['drop', '#1593c8'], ['bolt', '#9a50d6']];
const PATHS = {
  heart: 'M12 21s-7.5-4.6-9.6-9.3C.9 8 3 4.5 6.6 4.500c2.200 0 4 1.200 5.400 3.200 1.400-2 3.200-3.200 5.400-3.200 3.600 0 5.700 3.500 4.200 7.200C19.500 16.400 12 21 12 21z',
  star: 'M12 2.500l2.900 6.200 6.700.8-5 4.600 1.400 6.700L12 17.400l-6 3.400 1.400-6.700-5-4.600 6.700-.8z',
  moon: 'M20.500 14.500A9 9 0 0 1 9.500 3.500a9 9 0 1 0 11 11z',
  leaf: 'M20.500 3.500C10 3.500 4 8.500 4 15c0 1.500.3 2.800.8 4l-1.500 1.500 1.200 1.200L6 20.200c1.200.5 2.500.8 4 .8 6.500 0 10.500-7 10.500-17.500z',
  drop: 'M12 2.500s7 7.300 7 12a7 7 0 0 1-14 0c0-4.700 7-12 7-12z',
  bolt: 'M13.500 2L4.500 13.500h6L9 22l10-12.500h-6.500z',
};
const START_MOVES = 12;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function Charms({ deck }) {
  const cfg = read(deck);
  const pool = pickCards(deck, cfg, isComplete);
  const source = useMemo(() => questionSource(pool, cfg), [JSON.stringify(cfg), deck.cards.length]);
  const [g, setG] = useState(null); // { cells, moves, score, zap:Set, ask, asked, right, phase }
  const [sel, setSel] = useState(null);
  const [tip, setTip] = useState([]);
  const [still, setStill] = useState(false); // true while new charms wait above the board
  const box = useRef();
  const alive = useRef(true);
  const cur = useRef(null);
  const busy = useRef(false);
  const put = (p) => {
    cur.current = { ...cur.current, ...p };
    if (alive.current) setG(cur.current);
  };
  useEffect(() => {
    alive.current = true;
    return () => (alive.current = false);
  }, []);
  const start = () => {
    busy.current = false;
    cur.current = null;
    setSel(null);
    put({ cells: newCharms(), moves: START_MOVES, score: 0, zap: new Set(), queue: 0, asked: 0, right: 0, phase: 'play' });
  };
  // Point out a move after a quiet spell.
  useEffect(() => {
    setTip([]);
    if (g?.phase !== 'play') return;
    const t = setTimeout(() => !busy.current && setTip(findMove(cur.current.cells) || []), 9000);
    return () => clearTimeout(t);
  }, [g?.cells, g?.phase, sel]);

  const finish = () => {
    const result = addScore(deck.key, 'charms', cur.current.score);
    if (result.isBest && cur.current.score) confetti();
    blip('win');
    put({ phase: 'over', result });
  };
  const rest = () => {
    if (!alive.current) return;
    if (cur.current.queue > 0) return put({ phase: 'ask' });
    if (cur.current.moves <= 0) return finish();
    if (!findMove(cur.current.cells)) put({ cells: reshuffle(cur.current.cells) });
    put({ phase: 'play' });
  };
  const cascade = async () => {
    let chain = 0;
    for (;;) {
      const found = runs(cur.current.cells);
      if (!found.length) break;
      chain++;
      const gone = new Set(found.flat());
      const asks = cur.current.cells.filter((x) => gone.has(x.id) && x.q).length;
      const gain = found.reduce((n, r) => n + r.length * 10 + (r.length - 3) * 30, 0) * chain;
      blip(chain > 1 ? 'line' : 'pop');
      put({ zap: gone, score: cur.current.score + gain, queue: cur.current.queue + asks });
      await wait(230);
      if (!alive.current) return;
      const { start: a, end: b } = collapse(cur.current.cells, gone);
      setStill(true);
      put({ cells: a, zap: new Set() });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      if (!alive.current) return;
      setStill(false);
      put({ cells: b });
      await wait(230);
      if (!alive.current) return;
    }
  };
  const trySwap = async (a, b) => {
    if (busy.current || cur.current.phase !== 'play') return;
    busy.current = true;
    setSel(null);
    const old = cur.current.cells;
    const next = swapped(old, a, b);
    put({ cells: next });
    await wait(210);
    if (!alive.current) return;
    if (!runs(next).length) {
      blip('bad');
      put({ cells: old });
      await wait(200);
      busy.current = false;
      return;
    }
    put({ moves: cur.current.moves - 1, phase: 'move' });
    await cascade();
    busy.current = false;
    rest();
  };
  const answered = (ok) => {
    const x = cur.current;
    put({ queue: x.queue - 1, asked: x.asked + 1, right: x.right + (ok ? 1 : 0), moves: x.moves + (ok ? 3 : 0), score: x.score + (ok ? 100 : 0), phase: 'move' });
    setTimeout(rest, 60);
  };
  // Tap two neighbors, or swipe one towards another.
  const down = (x) => (e) => {
    if (busy.current || g.phase !== 'play') return;
    e.preventDefault();
    const from = cur.current.cells.find((y) => y.id === x.id);
    const [x0, y0] = [e.clientX, e.clientY];
    const size = box.current.getBoundingClientRect().width / N;
    let swiped = false;
    const move = (ev) => {
      const dx = ev.clientX - x0;
      const dy = ev.clientY - y0;
      if (swiped || Math.max(Math.abs(dx), Math.abs(dy)) < size * 0.4) return;
      swiped = true;
      const to = Math.abs(dx) > Math.abs(dy) ? at(cur.current.cells, from.r, from.c + Math.sign(dx)) : at(cur.current.cells, from.r + Math.sign(dy), from.c);
      if (to) trySwap(from, to);
    };
    const up = (ev) => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      if (!swiped && ev.type === 'pointerup') tap(from);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  };
  const tap = (x) => {
    const s = cur.current.cells.find((y) => y.id === sel);
    if (!s) return setSel(x.id);
    if (s.id === x.id) return setSel(null);
    if (Math.abs(s.r - x.r) + Math.abs(s.c - x.c) === 1) return trySwap(s, x);
    setSel(x.id);
  };
  const options = () => openModal((done) => html`<${GameOptions} deck=${deck} name="charms" defaults=${CFG} onClose=${() => (done(), setG(null), (cur.current = null))} />`);

  let body;
  if (source.pool.length < 4) body = html`<${TooFew} deck=${deck} need="4" />`;
  else if (!g) {
    const best = session(deck.key).best?.charms?.[0];
    body = html`<div class="over"><${Icon} n="gem" size="46" /><h1>Match three charms</h1><p>Swap two neighbors to line up three or more. Clear a charm marked <b>?</b> to get a question. A right answer is worth three extra moves.</p>${best && html`<p><b>Best score: ${best.v.toLocaleString()}</b></p>`}<${Btn} kind="primary big" onClick=${start}>Start game<//></div>`;
  } else if (g.phase === 'over')
    body = html`<div class="over"><h1>${g.result.isBest && !g.result.first && g.score ? 'New high score!' : 'Out of moves!'}</h1><div class="score">${g.score.toLocaleString()}</div>${g.asked > 0 && html`<p>You got ${g.right} of ${plural(g.asked, 'question')} right.</p>`}<div class="row" style="justify-content:center"><${Btn} kind="primary big" onClick=${start}>Play again<//><${LinkBtn} kind="big" href=${`${deck.path}/learn`}>Go to Learn<//></div><${ScoreList} list=${g.result.list} meAt=${g.result.list.find((x) => x.v === g.score)?.at} fmt=${(v) => v.toLocaleString()} /></div>`;
  else
    body = html`<div class="blocks-wrap"><div class="hud" style="width:min(100%,460px)"><span>${g.score.toLocaleString()} points</span><span>${plural(Math.max(0, g.moves), 'move')} left</span></div>
      <div class="charms" role="group" aria-label="Charms"><div ref=${box} style="overflow:hidden">${g.cells.map((x) => {
        const [name, color] = LOOK[x.k];
        return html`<button type="button" key=${x.id} aria-label=${`${name}${x.q ? ', question' : ''}, row ${x.r + 1}, column ${x.c + 1}`} class=${`charm ${sel === x.id || tip.includes(x.id) ? 'sel' : ''} ${g.zap.has(x.id) ? 'zap' : ''}`} style=${`--c:${color};transform:translate(${x.c * 100}%,${x.r * 100}%);${still ? 'transition:none' : ''}`} onPointerDown=${down(x)} onClick=${(e) => e.detail === 0 && !busy.current && tap(x)}><span><svg viewBox="0 0 24 24" width="56%" height="56%" fill="currentColor" aria-hidden="true"><path d=${PATHS[name]} /></svg>${x.q && html`<em>?</em>`}</span></button>`;
      })}</div></div>
      <p class="muted small">Swipe a charm, or tap two neighbors.</p>
      ${g.phase === 'ask' && html`<${GameQuestion} key=${`q${g.asked}`} source=${source} reward="Right answer: 3 more moves" onDone=${answered} />`}
    </div>`;
  return html`<${Study} deck=${deck} mode="charms" onOptions=${options}>${body}<//>`;
}
