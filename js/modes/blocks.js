import { html, useState, useRef, useMemo } from '../../vendor/preact.js';
import { session, editSession, addScore } from '../store.js';
import { Icon, Btn, LinkBtn, Modal, Toggle, Select, openModal } from '../ui.js';
import { isComplete } from '../questions.js';
import { plural } from '../text.js';
import { blip } from '../speech.js';
import { confetti } from '../dom.js';
import { Study, TooFew, starredOf, pickCards, ScoreList } from './shell.js';
import { questionSource, GameQuestion } from './quiz.js';
import { SIZE, emptyBoard, deal, fits, anyFit, place, lineScore } from './grid-games.js';

const CFG = { star: false, answerWith: 'term', written: false };
const read = (deck) => ({ ...CFG, ...(session(deck.key).blocks || {}) });

const Shape = ({ p, s }) => html`<span class="shape" style=${`grid-template-columns:repeat(${p.m[0].length},auto);--c:${p.color}${s ? `;--s:${s}px` : ''}`}>${p.m.flat().map((v) => html`<i class=${v ? 'x' : ''}></i>`)}</span>`;

export function Blocks({ deck }) {
  const cfg = read(deck);
  const pool = pickCards(deck, cfg, isComplete);
  const [g, setG] = useState(null); // { board, tray, score, combo, asked, right, phase, clear }
  const [sel, setSel] = useState(null);
  const [ghost, setGhost] = useState(null); // { r, c, p, ok }
  const [drag, setDrag] = useState(null); // { p, x, y, s }
  const boardRef = useRef();
  const live = useRef();
  live.current = g;
  const source = useMemo(() => questionSource(pool, cfg), [JSON.stringify(cfg), deck.cards.length]);

  const start = () => {
    setSel(null);
    setGhost(null);
    setG({ board: emptyBoard(), tray: [], score: 0, combo: 0, asked: 0, right: 0, phase: 'ask', clear: null });
  };
  const finish = (x) => {
    const result = addScore(deck.key, 'blocks', x.score);
    if (result.isBest && x.score) confetti();
    blip('win');
    return { ...x, phase: 'over', result };
  };
  const answered = (ok) => {
    const x = { ...live.current, asked: live.current.asked + 1, right: live.current.right + (ok ? 1 : 0) };
    if (!ok) return setG({ ...x, phase: 'ask', round: x.asked });
    setG({ ...x, tray: deal(x.board), phase: 'play' });
  };
  const drop = (p, r, c) => {
    const x = live.current;
    if (x.phase !== 'play' || !fits(x.board, p.m, r, c)) return false;
    const res = place(x.board, p, r, c);
    const combo = res.lines ? x.combo + 1 : 0;
    const tray = x.tray.map((t) => (t?.id === p.id ? null : t));
    const score = x.score + res.cells * 5 + lineScore(res.lines, combo);
    const settle = (b) => {
      const y = { ...x, board: b, tray, score, combo, clear: null, phase: 'play' };
      if (tray.every((t) => !t)) return { ...y, phase: 'ask', round: y.asked };
      if (!tray.some((t) => t && anyFit(b, t.m))) return finish(y);
      return y;
    };
    setSel(null);
    setGhost(null);
    if (res.lines) {
      blip('line');
      setG({ ...x, board: res.full, tray, score, combo, clear: new Set(res.cleared.map(([a, b]) => a * SIZE + b)), phase: 'clear' });
      setTimeout(() => live.current && setG(settle(res.board)), 300);
    } else {
      blip('pop');
      setG(settle(res.board));
    }
    return true;
  };
  /** The cell a dragged piece is over, from the piece's own top left corner. */
  const cellAt = (p, x, y) => {
    const box = boardRef.current.getBoundingClientRect();
    const s = (box.width - 14 + 3) / SIZE;
    const w = p.m[0].length * s;
    const h = p.m.length * s;
    const c = Math.round((x - w / 2 - box.left - 7) / s);
    const r = Math.round((y - h / 2 - box.top - 7) / s);
    const near = r > -2 && c > -2 && r + p.m.length < SIZE + 2 && c + p.m[0].length < SIZE + 2;
    return near ? { r: Math.max(0, Math.min(SIZE - p.m.length, r)), c: Math.max(0, Math.min(SIZE - p.m[0].length, c)) } : null;
  };
  const grab = (p) => (e) => {
    if (g.phase !== 'play' || (e.pointerType === 'mouse' && e.button)) return;
    e.preventDefault();
    const x0 = e.clientX;
    const y0 = e.clientY;
    // Lift the piece above a finger so it stays visible.
    const lift = e.pointerType === 'mouse' ? 0 : 70;
    const s = (boardRef.current.getBoundingClientRect().width - 14 + 3) / SIZE - 3;
    let on = false;
    let spot = null;
    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      if (!on && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
      on = true;
      const at = cellAt(p, ev.clientX, ev.clientY - lift);
      spot = at && { ...at, ok: fits(live.current.board, p.m, at.r, at.c) };
      setDrag({ p, x: ev.clientX, y: ev.clientY - lift, s });
      setGhost(spot && { ...spot, p });
    };
    const up = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      setDrag(null);
      setGhost(null);
      if (!on) return ev.type === 'pointerup' && setSel((v) => (v === p.id ? null : p.id));
      if (ev.type === 'pointerup' && spot?.ok) drop(p, spot.r, spot.c);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  };
  // Tapped pieces go in with their middle on the chosen square, nudged to fit the board.
  const chosen = g?.tray.find((p) => p?.id === sel);
  const spotFor = (p, r, c) => ({ r: Math.max(0, Math.min(SIZE - p.m.length, r - ((p.m.length - 1) >> 1))), c: Math.max(0, Math.min(SIZE - p.m[0].length, c - ((p.m[0].length - 1) >> 1))) });
  const tapCell = (r, c) => {
    if (!chosen) return;
    const s = spotFor(chosen, r, c);
    if (!drop(chosen, s.r, s.c)) {
      setGhost({ ...s, p: chosen, ok: false });
      setTimeout(() => setGhost(null), 350);
    }
  };
  const hover = (r, c) => {
    if (!chosen || drag) return;
    const s = spotFor(chosen, r, c);
    setGhost({ ...s, p: chosen, ok: fits(g.board, chosen.m, s.r, s.c) });
  };
  const options = () => openModal((done) => html`<${Options} deck=${deck} onClose=${() => (done(), setG(null))} />`);

  let body;
  if (source.pool.length < 4) body = html`<${TooFew} deck=${deck} need="4" />`;
  else if (!g) {
    const best = session(deck.key).best?.blocks?.[0];
    body = html`<div class="over"><${Icon} n="blocks" size="46" /><h1>Answer, then stack</h1><p>Each right answer gives you three pieces. Drag them onto the board and fill whole rows or columns to clear them. The game ends when nothing fits.</p>${best && html`<p><b>Best score: ${best.v.toLocaleString()}</b></p>`}<${Btn} kind="primary big" onClick=${start}>Start game<//></div>`;
  } else if (g.phase === 'over')
    body = html`<div class="over"><h1>${g.result.isBest && !g.result.first && g.score ? 'New high score!' : 'No more room!'}</h1><div class="score">${g.score.toLocaleString()}</div><p>You got ${g.right} of ${plural(g.asked, 'question')} right.</p><div class="row" style="justify-content:center"><${Btn} kind="primary big" onClick=${start}>Play again<//><${LinkBtn} kind="big" href=${`${deck.path}/learn`}>Go to Learn<//></div><${ScoreList} list=${g.result.list} meAt=${g.result.list.find((x) => x.v === g.score)?.at} fmt=${(v) => v.toLocaleString()} /></div>`;
  else {
    const over = new Map();
    if (ghost) ghost.p.m.forEach((row, i) => row.forEach((v, j) => v && over.set((ghost.r + i) * SIZE + ghost.c + j, ghost.ok)));
    body = html`<div class="blocks-wrap">
      <div class="hud" style="width:min(100%,440px)"><span>${g.score.toLocaleString()} points</span><span>${g.combo >= 2 ? html`<span class="streak-pop">Combo x${Math.min(4, g.combo)}</span>` : ''}</span></div>
      <div class="board" ref=${boardRef} role="group" aria-label="Board" onPointerLeave=${() => !drag && setGhost(null)}>${g.board.flatMap((row, r) => row.map((v, c) => {
        const k = r * SIZE + c;
        const o = over.get(k);
        return html`<button type="button" key=${k} tabindex=${chosen ? 0 : -1} aria-label=${`Row ${r + 1}, column ${c + 1}, ${v ? 'filled' : 'empty'}`} class=${`cell ${v ? 'full' : ''} ${o === undefined ? '' : o ? 'ghost' : 'nope'} ${g.clear?.has(k) ? 'clear' : ''}`} style=${v || o ? `--c:${v || ghost.p.color}` : ''} onClick=${() => tapCell(r, c)} onPointerEnter=${(e) => e.pointerType === 'mouse' && hover(r, c)}></button>`;
      }))}</div>
      <div class="tray">${[0, 1, 2].map((i) => {
        const p = g.tray[i];
        if (!p) return html`<div class="piece used" key=${`e${i}`}></div>`;
        const big = Math.max(p.m.length, p.m[0].length);
        return html`<button type="button" key=${p.id} aria-label=${`Piece ${i + 1}`} aria-pressed=${sel === p.id} class=${`piece ${sel === p.id ? 'sel' : ''} ${anyFit(g.board, p.m) ? '' : 'stuck'}`} style=${drag?.p.id === p.id ? 'opacity:.25' : ''} onPointerDown=${grab(p)} onClick=${(e) => e.detail === 0 && setSel(sel === p.id ? null : p.id)}><${Shape} p=${p} s=${big > 4 ? 16 : big > 3 ? 19 : 22} /></button>`;
      })}</div>
      <p class="muted small">Drag a piece, or tap a piece and then a square.</p>
      ${drag && html`<div class="drag" style=${`transform:translate(${drag.x}px,${drag.y}px) translate(-50%,-50%)`}><${Shape} p=${drag.p} s=${drag.s} /></div>`}
      ${g.phase === 'ask' && html`<${GameQuestion} key=${`q${g.asked}`} source=${source} reward="Answer to get 3 pieces" onDone=${answered} />`}
    </div>`;
  }
  return html`<${Study} deck=${deck} mode="blocks" onOptions=${options}>${body}<//>`;
}
export function GameOptions({ deck, name, defaults, onClose, need = 4 }) {
  const [c, setC] = useState({ ...defaults, ...(session(deck.key)[name] || {}) });
  const stars = starredOf(deck.cards.filter(isComplete)).length;
  const set = (p) => {
    const n = { ...c, ...p };
    editSession(deck.key, { [name]: n });
    setC(n);
  };
  return html`<${Modal} title="Options" onClose=${onClose} foot=${html`<${Btn} kind="primary" onClick=${onClose}>Done<//>`}>
    <p class="muted">Changing options starts a new game.</p>
    <${Select} inline label="Answer with" value=${c.answerWith} options=${[['term', 'Term'], ['def', 'Definition'], ['both', 'Both']]} onChange=${(v) => set({ answerWith: v })} />
    <${Toggle} label="Type the answers" note="Harder than multiple choice" on=${c.written} onChange=${(v) => set({ written: v })} />
    <${Toggle} label="Study starred terms only" note=${stars >= need ? plural(stars, 'starred term') : 'Star at least four terms first'} on=${c.star && stars >= need} disabled=${stars < need} onChange=${(v) => set({ star: v })} /><//>`;
}
const Options = (p) => html`<${GameOptions} ...${p} name="blocks" defaults=${CFG} />`;
