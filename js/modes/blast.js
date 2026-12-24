// Blast: read the prompt, hit the asteroid with the right answer before time runs out.
import { html, useState, useEffect, useRef } from '../../vendor/preact.js';
import { session, editSession, addScore, logStudy, setOfCard } from '../store.js';
import { Icon, Btn, LinkBtn, Modal, Side, Toggle, Select, openModal, dialogOpen, useKeys } from '../ui.js';
import { isComplete, distractors, sideFor, textOf, other } from '../questions.js';
import { shuffle, plural, fmtTime } from '../text.js';
import { blip } from '../speech.js';
import { confetti, isPhone } from '../dom.js';
import { Study, TooFew, starredOf, pickCards, ScoreList } from './shell.js';
import { distinct, tileSize } from './match.js';
import { recentPicker } from './picker.js';

const CFG = { star: false, speed: 'normal', choices: 4, secs: 90, answerWith: 'term' };
const SPEED = { slow: 26, normal: 46, fast: 78 };
const read = (deck) => ({ ...CFG, ...(session(deck.key).blast || {}) });

export function Blast({ deck }) {
  const cfg = read(deck);
  const pool = pickCards(deck, cfg, isComplete);
  const [phase, setPhase] = useState('ready');
  const [end, setEnd] = useState(null);
  const [hud, setHud] = useState({ score: 0, left: cfg.secs, combo: 0 });
  const options = () => openModal((done) => html`<${Options} deck=${deck} onClose=${() => (done(), setPhase('ready'))} />`);
  const over = (r) => {
    const s = addScore(deck.key, `blast-${cfg.secs}`, r.score);
    setEnd({ ...r, ...s });
    setPhase('over');
    if (s.isBest && r.score) confetti();
    blip('win');
  };
  let body;
  if (distinct(pool, 4).length < 4) body = html`<${TooFew} deck=${deck} need="4" />`;
  else if (phase === 'ready') {
    const best = session(deck.key).best?.[`blast-${cfg.secs}`]?.[0];
    body = html`<div class="over"><${Icon} n="rocket" size="46" /><h1>Blast the right asteroid</h1><p>Read the question at the bottom, then ${isPhone() ? 'tap' : 'click'} the asteroid with the matching answer. Quick streaks score more. You have ${fmtTime(cfg.secs)}.</p>${best && html`<p><b>Best score: ${best.v.toLocaleString()}</b></p>`}<${Btn} kind="primary big" onClick=${() => (setHud({ score: 0, left: cfg.secs, combo: 0 }), setPhase('play'))}>Start game<//></div>`;
  } else if (phase === 'over')
    body = html`<div class="over"><h1>${end.isBest && !end.first && end.score ? 'New high score!' : 'Time’s up!'}</h1><div class="score">${end.score.toLocaleString()}</div><p>${plural(end.hits, 'hit')}, ${plural(end.misses, 'miss', 'misses')}. Longest streak: ${end.top}.</p>
      <div class="row" style="justify-content:center"><${Btn} kind="primary big" onClick=${() => (setHud({ score: 0, left: cfg.secs, combo: 0 }), setPhase('play'))}>Play again<//><${LinkBtn} kind="big" href=${`${deck.path}/learn`}>Go to Learn<//></div>
      <${ScoreList} list=${end.list} meAt=${end.list.find((x) => x.v === end.score)?.at} fmt=${(v) => v.toLocaleString()} /></div>`;
  else body = html`<div class="hud"><span>${hud.score.toLocaleString()} points</span><span>${hud.combo >= 3 ? html`<span class="streak-pop"><${Icon} n="flame" size="18" />x${hud.combo}</span>` : ''}</span><span role="timer">${fmtTime(hud.left)}</span></div><${Sky} deck=${deck} pool=${pool} cfg=${cfg} setHud=${setHud} onOver=${over} />`;
  return html`<${Study} deck=${deck} mode="blast" onOptions=${options}>${body}<//>`;
}

function Sky({ pool, cfg, setHud, onOver }) {
  const sky = useRef();
  const ship = useRef();
  const g = useRef(null);
  const [wave, setWave] = useState(null);
  const [marks, setMarks] = useState({});
  const [shots, setShots] = useState([]);

  const next = () => {
    const s = g.current;
    let card;
    let side;
    let wrong = [];
    for (let i = 0; i < 6 && !wrong.length; i++) {
      card = s.picker.pick();
      side = sideFor(cfg.answerWith);
      if (side === 'def' && !textOf(card, 'def').trim() && !card.image) side = 'term';
      wrong = distractors(card, side, pool, cfg.choices - 1);
    }
    const { width: W, height: H } = sky.current.getBoundingClientRect();
    const top = 6;
    const floor = H - 150;
    const cards = shuffle([card, ...wrong]);
    // One lane each, so rocks start apart and stay readable.
    const cols = W < 560 ? 2 : Math.min(cards.length, 4);
    const rows = Math.ceil(cards.length / cols);
    const cw = W / cols;
    const rh = (floor - top) / rows;
    s.rocks = cards.map((c, i) => {
      const len = textOf(c, side).length;
      const size = Math.min(cw - 10, rh - 8, Math.max(96, 86 + Math.min(len, 90) * 1.1));
      const x = (i % cols) * cw + (cw - size) * (0.2 + Math.random() * 0.6);
      const y = top + Math.floor(i / cols) * rh + (rh - size) * (0.2 + Math.random() * 0.6);
      const a = Math.random() * Math.PI * 2;
      return { id: c.id, card: c, size, x, y, vx: Math.cos(a), vy: Math.sin(a) * 0.6, el: null };
    });
    s.t = performance.now();
    s.lock = false;
    s.missed = false;
    setMarks({});
    setWave({ n: (s.n = (s.n || 0) + 1), card, side, rocks: s.rocks });
  };

  useEffect(() => {
    const s = (g.current = { picker: recentPicker(pool), left: cfg.secs, score: 0, combo: 0, top: 0, hits: 0, misses: 0, rocks: [] });
    next();
    let last = performance.now();
    let raf = 0;
    let shown = cfg.secs;
    const speed = SPEED[cfg.speed];
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      raf = requestAnimationFrame(tick);
      if (dialogOpen() || !sky.current) return;
      s.left -= dt;
      const { width: W, height: H } = sky.current.getBoundingClientRect();
      const floor = H - 140;
      for (const r of s.rocks) {
        r.x += r.vx * speed * dt;
        r.y += r.vy * speed * dt;
        if (r.x < 2) (r.x = 2), (r.vx = Math.abs(r.vx));
        if (r.x > W - r.size - 2) (r.x = W - r.size - 2), (r.vx = -Math.abs(r.vx));
        if (r.y < 2) (r.y = 2), (r.vy = Math.abs(r.vy));
        if (r.y > floor - r.size) (r.y = Math.max(2, floor - r.size)), (r.vy = -Math.abs(r.vy));
      }
      // Rocks push each other away instead of overlapping.
      for (let i = 0; i < s.rocks.length; i++)
        for (let j = i + 1; j < s.rocks.length; j++) {
          const [a, b] = [s.rocks[i], s.rocks[j]];
          const dx = b.x + b.size / 2 - a.x - a.size / 2;
          const dy = b.y + b.size / 2 - a.y - a.size / 2;
          const d = Math.hypot(dx, dy) || 1;
          const min = (a.size + b.size) / 2;
          if (d < min) {
            const [nx, ny, push] = [dx / d, dy / d, (min - d) / 2];
            a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
            const va = a.vx * nx + a.vy * ny;
            const vb = b.vx * nx + b.vy * ny;
            if (va - vb > 0) { a.vx += (vb - va) * nx; a.vy += (vb - va) * ny; b.vx += (va - vb) * nx; b.vy += (va - vb) * ny; }
          }
        }
      for (const r of s.rocks) if (r.el) r.el.style.transform = `translate(${r.x}px,${r.y}px)`;
      const left = Math.max(0, Math.ceil(s.left));
      if (left !== shown) {
        shown = left;
        setHud({ score: s.score, left, combo: s.combo });
      }
      if (s.left <= 0) {
        cancelAnimationFrame(raf);
        onOver({ score: s.score, hits: s.hits, misses: s.misses, top: s.top });
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const shoot = (id) => {
    const s = g.current;
    if (s.lock || marks[id]) return;
    const r = s.rocks.find((x) => x.id === id);
    const { width: W, height: H } = sky.current.getBoundingClientRect();
    const [x0, y0, x1, y1] = [W / 2, H - 106, r.x + r.size / 2, r.y + r.size / 2];
    const ang = Math.atan2(y1 - y0, x1 - x0);
    if (ship.current) ship.current.style.transform = `rotate(${ang + Math.PI / 4}rad)`;
    const key = `${performance.now()}`;
    setShots((l) => [...l.slice(-3), { key, x: x0, y: y0, w: Math.hypot(x1 - x0, y1 - y0), a: ang }]);
    const ok = id === wave.card.id;
    logStudy(setOfCard(wave.card.id)?.id);
    if (ok) {
      s.lock = true;
      s.combo++;
      s.hits++;
      s.top = Math.max(s.top, s.combo);
      const quick = Math.max(0, 1 - (performance.now() - s.t) / 7000);
      s.score += Math.round((100 + 50 * quick) * Math.min(3, 1 + (s.combo - 1) * 0.1) * (s.missed ? 0.5 : 1));
      s.picker.report(id, !s.missed);
      setMarks({ ...marks, [id]: 'hit' });
      blip('pop');
      setTimeout(() => g.current && s.left > 0 && sky.current && next(), 380);
    } else {
      s.combo = 0;
      s.misses++;
      s.missed = true;
      s.score = Math.max(0, s.score - 25);
      setMarks({ ...marks, [id]: 'miss' });
      blip('bad');
    }
    setHud({ score: s.score, left: Math.max(0, Math.ceil(s.left)), combo: s.combo });
  };
  const key = (n) => () => (wave?.rocks[n] ? shoot(wave.rocks[n].id) : false);
  useKeys({ 1: key(0), 2: key(1), 3: key(2), 4: key(3), 5: key(4), 6: key(5) });
  return html`<div class="sky" ref=${sky}>
    ${shots.map((l) => html`<span class="laser" key=${l.key} style=${`left:${l.x}px;top:${l.y}px;width:${l.w}px;transform:rotate(${l.a}rad)`}></span>`)}
    ${wave?.rocks.map((r) => html`<button type="button" key=${`${wave.n}-${r.id}`} ref=${(el) => (r.el = el)} class=${`rock ${tileSize(textOf(r.card, wave.side))} ${marks[r.id] || ''}`} style=${`width:${r.size}px;height:${r.size}px;transform:translate(${r.x}px,${r.y}px)`} onPointerDown=${(e) => (e.preventDefault(), shoot(r.id))} onClick=${(e) => e.detail === 0 && shoot(r.id)}><${Side} card=${r.card} side=${wave.side} noPoint /></button>`)}
    <span class="ship" ref=${ship}><${Icon} n="rocket" size="38" /></span>
    ${wave && html`<div class="blast-q" aria-live="polite"><${Side} card=${wave.card} side=${other(wave.side)} /></div>`}
  </div>`;
}
function Options({ deck, onClose }) {
  const [c, setC] = useState(read(deck));
  const stars = starredOf(deck.cards.filter(isComplete)).length;
  const set = (p) => {
    const n = { ...c, ...p };
    editSession(deck.key, { blast: n });
    setC(n);
  };
  return html`<${Modal} title="Options" onClose=${onClose} foot=${html`<${Btn} kind="primary" onClick=${onClose}>Done<//>`}>
    <${Select} inline label="Asteroids show" value=${c.answerWith} options=${[['term', 'Terms'], ['def', 'Definitions'], ['both', 'Both']]} onChange=${(v) => set({ answerWith: v })} />
    <${Select} inline label="Speed" value=${c.speed} options=${[['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']]} onChange=${(v) => set({ speed: v })} />
    <${Select} inline label="Answer choices" value=${c.choices} options=${[2, 3, 4, 5, 6].map((x) => [x, x])} onChange=${(v) => set({ choices: Number(v) })} />
    <${Select} inline label="Game length" value=${c.secs} options=${[[60, '1 minute'], [90, '1½ minutes'], [120, '2 minutes'], [180, '3 minutes'], [300, '5 minutes']]} onChange=${(v) => set({ secs: Number(v) })} />
    <${Toggle} label="Study starred terms only" note=${stars >= 4 ? plural(stars, 'starred term') : 'Star at least four terms first'} on=${c.star && stars >= 4} disabled=${stars < 4} onChange=${(v) => set({ star: v })} /><//>`;
}
