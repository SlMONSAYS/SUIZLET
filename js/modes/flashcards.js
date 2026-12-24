import { html, useState, useEffect, useRef, useMemo } from '../../vendor/preact.js';
import { session, editSession, settings, setSetting, logStudy, setOfCard, toggleStar, useStore } from '../store.js';
import { Icon, IconBtn, Btn, LinkBtn, Modal, Side, SpeakBtn, StarBtn, Toggle, Select, Donut, Empty, openModal, useKeys, dialogOpen } from '../ui.js';
import { shuffle, seeded, plural } from '../text.js';
import { textOf, other } from '../questions.js';
import { speakCard, stopSpeaking, blip } from '../speech.js';
import { confetti, isPhone } from '../dom.js';
import { Study, pickCards, anySide, starredOf } from './shell.js';
import { QuickEdit } from '../pages/editor.js';

const FC = { front: 'term', sort: false, star: false, seed: 0, tts: false, i: 0, round: null, res: {} };
const SPEED = { slow: 5200, normal: 3400, fast: 2000 };
export const sizeOf = (t) => (t.length > 230 ? 'long' : t.length > 90 ? 'mid' : '');

/** First letters only, the way a study partner would give a nudge. */
export function hintFor(text) {
  const w = text.trim().split(/\s+/);
  const show = Math.max(1, Math.floor(w.length / 3));
  if (w.length > 3) return `${w.slice(0, show).join(' ')} …`;
  return w.map((x) => [...x][0] + '_'.repeat(Math.max(0, [...x].length - 1))).join('  ');
}

export function Face({ card, side, back, hidden, children, tools }) {
  return html`<div class=${`face ${back ? 'back' : ''}`} inert=${hidden}><div class="face-top"><span>${children}</span><span class="row" style="gap:0;flex-wrap:nowrap" onClick=${(e) => e.stopPropagation()}>${tools}<${SpeakBtn} card=${card} side=${side} /><${StarBtn} id=${card.id} /></span></div>
    <div class=${`face-main ${sizeOf(textOf(card, side))}`}><${Side} card=${card} side=${side} /></div></div>`;
}

/** The card itself: tap to flip, drag to move on. onSwipe(1 | -1). */
export function FlipCard({ card, front, flipped, onFlip, onSwipe, dir, sort, hint, onEdit, stageRef }) {
  const move = useRef();
  const drag = useRef(null);
  const dragged = useRef(false);
  const paint = (dx) => {
    const el = move.current;
    if (!el) return;
    el.style.transform = dx ? `translateX(${dx}px) rotate(${dx / 40}deg)` : '';
    el.style.transition = dx ? 'none' : 'transform .2s';
    if (sort) {
      const o = Math.min(1, Math.abs(dx) / 90);
      el.querySelector('.fc-tag.know').style.opacity = dx > 12 ? o * 0.92 : 0;
      el.querySelector('.fc-tag.still').style.opacity = dx < -12 ? o * 0.92 : 0;
    }
  };
  const down = (e) => {
    if ((e.pointerType === 'mouse' && e.button) || e.target.closest('.iconbtn, .hint')) return;
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false };
    dragged.current = false;
  };
  const moved = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (!d.on) {
      if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(e.clientY - d.y)) return;
      d.on = true;
      dragged.current = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    paint(dx);
  };
  const up = (e) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.on) return;
    const dx = e.clientX - d.x;
    paint(0);
    if (e.type === 'pointerup' && Math.abs(dx) > 70) onSwipe(sort ? Math.sign(dx) : -Math.sign(dx));
  };
  const back = other(front);
  const flip = () => !dragged.current && onFlip();
  const edit = onEdit && html`<${IconBtn} n="pencil" size="18" label="Edit this term" onClick=${() => onEdit(card)} />`;
  return html`<div class="fc-stage" ref=${stageRef} onPointerDown=${down} onPointerMove=${moved} onPointerUp=${up} onPointerCancel=${up}>
    <div class=${`fc-move ${dir > 0 ? 'next' : dir < 0 ? 'prev' : ''}`} key=${card.id} ref=${move}>
      ${sort && html`<span class="fc-tag know" aria-hidden="true">Know</span><span class="fc-tag still" aria-hidden="true">Still learning</span>`}
      <div class=${`fc-card ${flipped ? 'flip' : ''}`} role="button" tabindex="0" data-keys aria-label=${`Flashcard, ${flipped ? 'back' : 'front'}. ${textOf(card, flipped ? back : front)}. Press Space to flip.`} onClick=${flip}>
        <${Face} card=${card} side=${front} hidden=${flipped} tools=${edit}>${hint}<//>
        <${Face} card=${card} side=${back} back hidden=${!flipped} tools=${edit}>${back === 'term' ? 'Term' : 'Definition'}<//>
      </div>
    </div>
  </div>`;
}

function Shortcuts({ sort, onClose }) {
  const rows = [['Space', 'Flip the card'], ['←', sort ? 'Still learning' : 'Previous card'], ['→', sort ? 'Know' : 'Next card'], ['S', 'Star'], ['L', 'Listen'], ['P', 'Play or pause'], ...(sort ? [['Z', 'Undo']] : [])];
  return html`<${Modal} title="Keyboard shortcuts" onClose=${onClose}><div class="keys">${rows.map(([k, v]) => html`<span class="kbd">${k}</span><span>${v}</span>`)}</div><//>`;
}

export function FlashDeck({ deck, onEdit, full }) {
  const [, redraw] = useState(0);
  const st = { ...FC, ...(session(deck.key).fc || {}) };
  const save = (patch) => {
    editSession(deck.key, { fc: { ...FC, ...(session(deck.key).fc || {}), ...patch } });
    redraw((n) => n + 1);
  };
  const [flipped, setFlipped] = useState(false);
  const [dir, setDir] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [hint, setHint] = useState(false);
  const stage = useRef();
  const pool = pickCards(deck, st, anySide);
  const base = useMemo(() => (st.seed ? shuffle(pool, seeded(st.seed)) : pool), [deck.cards.length, st.seed, st.star, st.star && pool.length, deck.set?.updatedAt]);
  const byId = new Map(pool.map((c) => [c.id, c]));
  const cards = (st.sort && st.round ? st.round.map((id) => byId.get(id)) : base).filter((c) => c && byId.has(c.id));
  const i = Math.min(Math.max(0, st.i), cards.length);
  const card = cards[i];
  const known = cards.filter((c) => st.res[c.id] === 1).length;
  const still = cards.filter((c) => st.res[c.id] === 0).length;

  const show = (n, d) => {
    stopSpeaking();
    setFlipped(false);
    setHint(false);
    setDir(d);
    if (n >= cards.length) setPlaying(false);
  };
  const seen = useRef(new Set());
  const note = () => {
    if (card && !seen.current.has(card.id)) {
      seen.current.add(card.id);
      logStudy(setOfCard(card.id)?.id);
    }
  };
  const step = (d) => {
    const n = i + d;
    if (n < 0 || n > cards.length) return;
    if (d > 0) note();
    show(n, d);
    save({ i: n });
  };
  const sortCard = (know) => {
    if (!card) return;
    note();
    const last = i + 1 >= cards.length;
    show(i + 1, know ? -1 : 1);
    save({ i: i + 1, res: { ...st.res, [card.id]: know ? 1 : 0 } });
    if (last && know && !still) {
      confetti();
      blip('win');
    }
  };
  const undo = () => {
    if (!i) return;
    const res = { ...st.res };
    delete res[cards[i - 1].id];
    show(i - 1, -1);
    save({ i: i - 1, res });
  };
  const flip = () => {
    if (!card) return;
    note();
    setFlipped(!flipped);
    if (st.tts) speakCard(card, flipped ? st.front : other(st.front), setOfCard(card.id));
  };
  const restart = (patch = {}) => {
    show(0, 0);
    save({ i: 0, res: {}, round: null, ...patch });
  };
  const again = () => {
    const ids = cards.filter((c) => st.res[c.id] === 0).map((c) => c.id);
    show(0, 0);
    save({ i: 0, res: {}, round: ids });
  };

  // Read the front aloud when a new card appears.
  const id = card?.id;
  useEffect(() => {
    if (st.tts && card && !playing && seen.current.size) speakCard(card, st.front, setOfCard(card.id));
  }, [id]);
  // Autoplay: front, back, next.
  useEffect(() => {
    if (!playing || !card) return;
    let live = true;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const pause = SPEED[settings().autoSpeed] || SPEED.normal;
    const side = flipped ? other(st.front) : st.front;
    (async () => {
      const t = wait(pause);
      if (st.tts) await speakCard(card, side, setOfCard(card.id));
      await t;
      while (live && dialogOpen()) await wait(300);
      if (!live) return;
      note();
      if (!flipped) setFlipped(true);
      else if (st.sort) {
        show(i + 1, 1);
        save({ i: i + 1 });
      } else step(1);
    })();
    return () => (live = false);
  }, [playing, id, flipped]);

  const visible = () => {
    const r = stage.current?.getBoundingClientRect();
    return full || (r && r.bottom > 160 && r.top < innerHeight - 160);
  };
  const guard = (f) => () => (visible() ? f() : false);
  useKeys({
    ' ': guard(flip), ArrowUp: guard(flip), ArrowDown: full ? flip : () => false,
    ArrowLeft: guard(() => (st.sort ? sortCard(false) : step(-1))), ArrowRight: guard(() => (st.sort ? sortCard(true) : step(1))),
    s: guard(() => card && toggleStar(card.id)), l: guard(() => card && speakCard(card, flipped ? other(st.front) : st.front, setOfCard(card.id))),
    p: guard(() => card && setPlaying(!playing)), z: guard(() => (st.sort ? undo() : false)),
  });

  const options = () => openModal((done) => html`<${Options} deck=${deck} onClose=${() => done()} read=${() => ({ ...FC, ...(session(deck.key).fc || {}) })} save=${(p) => { save(p); }} restart=${restart} />`);
  if (!pool.length) return html`<${Empty} icon="layers" title="No cards to show" />`;

  const share = cards.length ? known / cards.length : 0;
  return html`<section class="fc" aria-label="Flashcards" style=${full ? 'flex:1;grid-template-rows:auto 1fr auto auto' : ''}>
    ${st.sort ? html`<div class="fc-count"><span class="still"><i>${still}</i> Still learning</span><span class="know">Know <i>${known}</i></span></div>` : full ? html`<span></span>` : ''}
    ${card
      ? html`<${FlipCard} card=${card} front=${st.front} flipped=${flipped} dir=${dir} sort=${st.sort} onFlip=${flip} onEdit=${onEdit} stageRef=${stage} onSwipe=${(d) => (st.sort ? sortCard(d > 0) : step(d))}
          hint=${textOf(card, other(st.front)).trim() ? html`<button type="button" class="hint" onClick=${(e) => (e.stopPropagation(), setHint(!hint))}><${Icon} n="lightbulb" size="17" />${hint ? hintFor(textOf(card, other(st.front))) : 'Get a hint'}</button>` : st.front === 'term' ? 'Term' : 'Definition'} />`
      : html`<div class="fc-stage" style="height:auto;display:grid" ref=${stage}><div class="card over" style="padding:28px 18px">
          <h2>${st.sort ? (still ? 'Nice work. Keep focusing on the tough ones.' : 'You know every card!') : 'That’s every card!'}</h2>
          ${st.sort && html`<div class="row" style="gap:24px;justify-content:center"><${Donut} value=${share} label=${`${known} of ${cards.length} known`} /><div class="tally"><div class="good"><span>Know</span><span>${known}</span></div><div class="bad"><span>Still learning</span><span>${still}</span></div></div></div>`}
          <div class="row" style="justify-content:center">
            ${st.sort && still > 0 && html`<${Btn} kind="primary" onClick=${again}>Review the ${still} still learning<//>`}
            <${LinkBtn} kind=${st.sort && still ? '' : 'primary'} href=${`${deck.path}/learn`}>Practice with questions<//>
            <${Btn} icon="rotate-ccw" onClick=${() => restart()}>Restart<//>
          </div>
          <button type="button" class="linkish" onClick=${st.sort ? undo : () => step(-1)}>Back to the last card</button></div></div>`}
    <div class="fc-bar">
      <label class="sort-switch"><${Toggle} label="Track progress" on=${st.sort} onChange=${(v) => restart({ sort: v })} /></label>
      <div class="fc-nav">
        ${st.sort
          ? html`<button type="button" class="round no" aria-label="Still learning" title="Still learning" disabled=${!card} onClick=${() => sortCard(false)}><${Icon} n="x" size="24" /></button><span>${Math.min(i + 1, cards.length)} / ${cards.length}</span><button type="button" class="round yes" aria-label="Know" title="Know" disabled=${!card} onClick=${() => sortCard(true)}><${Icon} n="check" size="24" /></button>`
          : html`<button type="button" class="round" aria-label="Previous card" title="Previous card" disabled=${!i} onClick=${() => step(-1)}><${Icon} n="arrow-left" size="22" /></button><span>${Math.min(i + 1, cards.length)} / ${cards.length}</span><button type="button" class="round" aria-label="Next card" title="Next card" disabled=${!card} onClick=${() => step(1)}><${Icon} n="arrow-right" size="22" /></button>`}
      </div>
      <div>
        ${st.sort && html`<${IconBtn} n="undo-2" label="Undo" disabled=${!i} onClick=${undo} />`}
        <${IconBtn} n=${playing ? 'pause' : 'play'} label=${playing ? 'Pause' : 'Play cards by themselves'} active=${playing} disabled=${!card} onClick=${() => setPlaying(!playing)} />
        <${IconBtn} n="shuffle" label=${st.seed ? 'Shuffle is on' : 'Shuffle'} active=${!!st.seed} onClick=${() => restart({ seed: st.seed ? 0 : 1 + Math.floor(Math.random() * 1e9) })} />
        <${IconBtn} n="settings" label="Flashcard options" onClick=${options} />
        ${full ? !isPhone() && document.fullscreenEnabled && html`<${IconBtn} n="maximize" label="Full screen" onClick=${() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())} />` : html`<a class="iconbtn" href=${`${deck.path}/flashcards`} aria-label="Bigger view" title="Bigger view"><${Icon} n="maximize" /></a>`}
      </div>
    </div>
  </section>`;
}

function Options({ deck, onClose, read, save, restart }) {
  useStore();
  const [, bump] = useState(0);
  const st = read();
  const set = (p, f = save) => (f(p), bump((n) => n + 1));
  const stars = starredOf(deck.cards).length;
  return html`<${Modal} title="Options" onClose=${onClose} foot=${html`<${Btn} kind="primary" onClick=${onClose}>Done<//>`}>
    <${Toggle} label="Track progress" note="Sort cards into Know and Still learning, then go over the ones you missed" on=${st.sort} onChange=${(v) => set({ sort: v }, restart)} />
    <${Toggle} label="Starred terms only" note=${stars ? plural(stars, 'starred term') : 'Star some terms first'} on=${st.star && stars > 0} disabled=${!stars} onChange=${(v) => set({ star: v }, restart)} />
    <${Select} inline label="Front of card" value=${st.front} options=${[['term', 'Term'], ['def', 'Definition']]} onChange=${(v) => set({ front: v })} />
    <${Toggle} label="Shuffle" on=${!!st.seed} onChange=${(v) => set({ seed: v ? 1 + Math.floor(Math.random() * 1e9) : 0 }, restart)} />
    <${Toggle} label="Read cards aloud" on=${st.tts} onChange=${(v) => set({ tts: v })} />
    <${Select} inline label="Play speed" value=${settings().autoSpeed} options=${[['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']]} onChange=${(v) => (setSetting({ autoSpeed: v }), bump((n) => n + 1))} />
    <div class="row"><${Btn} icon="rotate-ccw" onClick=${() => (restart(), onClose())}>Restart flashcards<//>${!isPhone() && html`<${Btn} icon="keyboard" onClick=${() => openModal((done) => html`<${Shortcuts} sort=${st.sort} onClose=${() => done()} />`)}>Keyboard shortcuts<//>`}</div>
  <//>`;
}

export function Flashcards({ deck }) {
  const edit = (card) => openModal((done) => html`<${QuickEdit} set=${setOfCard(card.id)} card=${card} onClose=${() => done()} />`);
  return html`<${Study} deck=${deck} mode="flashcards"><${FlashDeck} deck=${deck} full onEdit=${edit} /><//>`;
}
