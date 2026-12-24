// Shared interface pieces.
import { html, render, useState, useEffect, useRef, useLayoutEffect } from '../vendor/preact.js';
import { ICONS } from './icons.js';
import { prog, toggleStar, setOfCard } from './store.js';
import { speakCard, stopSpeaking } from './speech.js';

export const Icon = ({ n, size = 20, fill, cls = '' }) => html`<svg class=${`icon ${cls}`} width=${size} height=${size} viewBox="0 0 24 24" fill=${fill ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: ICONS[n] || '' }} />`;

export const IconBtn = ({ n, label, onClick, active, cls = '', size, fill, disabled, ...rest }) =>
  html`<button type="button" class=${`iconbtn ${active ? 'on' : ''} ${cls}`} aria-label=${label} title=${label} aria-pressed=${active === undefined ? undefined : !!active} onClick=${onClick} disabled=${disabled} ...${rest}><${Icon} n=${n} size=${size} fill=${fill} /></button>`;

export const Btn = ({ kind = '', icon, children, cls = '', ...p }) => html`<button type="button" class=${`btn ${kind} ${cls}`} ...${p}>${icon && html`<${Icon} n=${icon} size="18" />`}${children}</button>`;
export const LinkBtn = ({ kind = '', icon, children, cls = '', ...p }) => html`<a class=${`btn ${kind} ${cls}`} ...${p}>${icon && html`<${Icon} n=${icon} size="18" />`}${children}</a>`;

// ---------- Dialogs ----------
const FOCUS = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[contenteditable="true"],[tabindex="0"]';
let openDialogs = 0;
export const dialogOpen = () => openDialogs > 0;
export function Modal({ title, onClose, children, wide, foot, cls = '' }) {
  const ref = useRef();
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement;
    openDialogs++;
    document.documentElement.classList.add('noscroll');
    const box = ref.current;
    (box.querySelector('[autofocus]') || box).focus({ preventScroll: true });
    const key = (e) => {
      // Only the top dialog reacts.
      const all = document.querySelectorAll('.modal');
      if (all[all.length - 1] !== box) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close.current?.();
      } else if (e.key === 'Tab') {
        const f = [...box.querySelectorAll(FOCUS)].filter((x) => x.offsetParent !== null);
        if (!f.length) return;
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) {
          e.preventDefault();
          f[f.length - 1].focus();
        } else if (!e.shiftKey && i === f.length - 1) {
          e.preventDefault();
          f[0].focus();
        }
      }
    };
    addEventListener('keydown', key, true);
    return () => {
      removeEventListener('keydown', key, true);
      if (--openDialogs === 0) document.documentElement.classList.remove('noscroll');
      before?.focus?.({ preventScroll: true });
    };
  }, []);
  return html`<div class="scrim" onMouseDown=${(e) => e.target === e.currentTarget && onClose?.()}>
    <div class=${`modal ${wide ? 'wide' : ''} ${cls}`} role="dialog" aria-modal="true" aria-label=${title} tabindex="-1" ref=${ref}>
      <header class="modal-head"><h2>${title}</h2>${onClose && html`<${IconBtn} n="x" label="Close" onClick=${onClose} />`}</header>
      <div class="modal-body">${children}</div>
      ${foot && html`<footer class="modal-foot">${foot}</footer>`}
    </div>
  </div>`;
}
/** Show a dialog from plain code. `view(done)` returns the content; resolves with whatever is passed to done(). */
export function openModal(view) {
  return new Promise((res) => {
    const host = document.createElement('div');
    document.body.append(host);
    // Going back or following a link closes the dialog too.
    const away = () => done();
    addEventListener('hashchange', away, { once: true });
    const done = (v) => {
      removeEventListener('hashchange', away);
      render(null, host);
      host.remove();
      res(v);
    };
    render(view(done), host);
  });
}
export const confirmBox = ({ title, body, ok = 'OK', cancel = 'Cancel', danger }) =>
  openModal((done) => html`<${Modal} title=${title} onClose=${() => done(false)} foot=${html`<${Btn} onClick=${() => done(false)}>${cancel}<//><${Btn} kind=${danger ? 'danger' : 'primary'} autofocus onClick=${() => done(true)}>${ok}<//>`}><p>${body}</p><//>`);
export function promptBox({ title, label, value = '', ok = 'Save', placeholder, type = 'text' }) {
  let v = value;
  return openModal(
    (done) => html`<${Modal} title=${title} onClose=${() => done(null)} foot=${html`<${Btn} onClick=${() => done(null)}>Cancel<//><${Btn} kind="primary" onClick=${() => done(v)}>${ok}<//>`}>
      <form onSubmit=${(e) => (e.preventDefault(), done(v))}><label class="field"><span>${label}</span><input class="input" autofocus type=${type} value=${value} placeholder=${placeholder} onInput=${(e) => (v = e.target.value)} /></label></form>
    <//>`
  );
}

// ---------- Messages ----------
let toastHost;
export function toast(msg, { action, onAction, ms = 3500 } = {}) {
  toastHost ||= document.body.appendChild(Object.assign(document.createElement('div'), { className: 'toasts' }));
  toastHost.setAttribute('role', 'status');
  const el = document.createElement('div');
  toastHost.append(el);
  while (toastHost.children.length > 3) toastHost.firstChild.remove();
  const close = () => {
    clearTimeout(t);
    render(null, el);
    el.remove();
  };
  const t = setTimeout(close, action ? 8000 : ms);
  render(html`<div class="toast"><span onClick=${close}>${msg}</span>${action && html`<button type="button" onClick=${() => (close(), onAction())}>${action}</button>`}</div>`, el);
}

// ---------- Menu ----------
export function Menu({ icon = 'ellipsis', label = 'More', items, button, cls = '', align = 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef();
  useEffect(() => {
    if (!open) return;
    const out = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const key = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        ref.current?.querySelector('button')?.focus();
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        const all = [...ref.current.querySelectorAll('.menu-list button, .menu-list a')];
        const i = all.indexOf(document.activeElement);
        all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus();
      }
    };
    document.addEventListener('pointerdown', out, true);
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('pointerdown', out, true);
      document.removeEventListener('keydown', key, true);
    };
  }, [open]);
  useLayoutEffect(() => {
    // Keep the list on screen.
    const l = open && ref.current?.querySelector('.menu-list');
    if (!l) return;
    l.style.transform = '';
    const r = l.getBoundingClientRect();
    const dx = r.left < 8 ? 8 - r.left : r.right > innerWidth - 8 ? innerWidth - 8 - r.right : 0;
    if (dx) l.style.transform = `translateX(${dx}px)`;
    if (r.bottom > innerHeight - 8 && r.top > r.height + 60) l.classList.add('up');
  }, [open]);
  const toggle = () => setOpen(!open);
  return html`<div class=${`menu ${cls}`} ref=${ref}>
    ${button ? html`<button type="button" class="menu-btn" aria-haspopup="menu" aria-expanded=${open} aria-label=${label} onClick=${toggle}>${button}</button>` : html`<${IconBtn} n=${icon} label=${label} onClick=${toggle} aria-haspopup="menu" aria-expanded=${open} />`}
    ${open &&
    html`<div class=${`menu-list ${align}`} role="menu">
      ${items.filter(Boolean).map((i) =>
        i === '-'
          ? html`<hr />`
          : i.href
            ? html`<a role="menuitem" href=${i.href} class=${i.on ? 'on' : ''} onClick=${() => setOpen(false)}>${i.icon && html`<${Icon} n=${i.icon} size="18" />`}<span>${i.label}</span></a>`
            : html`<button type="button" role="menuitem" class=${`${i.danger ? 'danger' : ''} ${i.on ? 'on' : ''}`} onClick=${() => (setOpen(false), i.run())}>${i.icon && html`<${Icon} n=${i.icon} size="18" />`}<span>${i.label}</span></button>`
      )}
    </div>`}
  </div>`;
}

// ---------- Form bits ----------
export const Toggle = ({ label, note, on, onChange, disabled }) => html`<label class=${`toggle ${disabled ? 'off' : ''}`}>
  <span class="toggle-text"><b>${label}</b>${note && html`<small>${note}</small>`}</span>
  <input type="checkbox" role="switch" checked=${!!on} disabled=${disabled} onChange=${(e) => onChange(e.target.checked)} /><i aria-hidden="true"></i>
</label>`;
export const Select = ({ label, value, options, onChange, inline, id }) => html`<label class=${inline ? 'field inline' : 'field'}>
  ${label && html`<span>${label}</span>`}
  <span class="select"><select id=${id} value=${value} aria-label=${label} onChange=${(e) => onChange(e.target.value)}>${options.map(([v, l]) => html`<option value=${v} selected=${String(v) === String(value)}>${l}</option>`)}</select><${Icon} n="chevron-down" size="16" /></span>
</label>`;
export const Seg = ({ value, options, onChange, label }) => html`<div class="seg" role="radiogroup" aria-label=${label}>${options.map(([v, l]) => html`<button type="button" role="radio" aria-checked=${v === value} class=${v === value ? 'on' : ''} onClick=${() => onChange(v)}>${l}</button>`)}</div>`;
export const Tabs = ({ value, options, label }) => html`<nav class="tabs" aria-label=${label}>${options.map(([v, l, href]) => html`<a href=${href} class=${v === value ? 'on' : ''} aria-current=${v === value ? 'page' : undefined}>${l}</a>`)}</nav>`;

// ---------- Card content ----------
export function Rich({ card, side, cls = '' }) {
  const rich = side === 'term' ? card.termRich : card.defRich;
  const text = side === 'term' ? card.term : card.def;
  if (rich) return html`<span class=${`rich ${cls}`} dir="auto" dangerouslySetInnerHTML=${{ __html: rich }} />`;
  return html`<span class=${`rich ${cls}`} dir="auto">${text}</span>`;
}
/** Text plus image plus, for diagram cards, the diagram with this card's point lit up. */
export function Side({ card, side, cls = '', noPoint }) {
  const img = side === 'term' ? card.termImage : card.image;
  const text = side === 'term' ? card.term : card.def;
  const set = side === 'def' && card.point && !noPoint ? setOfCard(card.id) : null;
  return html`<span class=${`side ${cls}`}>
    ${set?.diagram && html`<${Diagram} set=${set} active=${card.id} only />`}
    ${text && html`<${Rich} card=${card} side=${side} />`}
    ${img && html`<img class="side-img" src=${img} alt="" draggable="false" />`}
  </span>`;
}
export function SpeakBtn({ card, side, size = 20 }) {
  const [on, setOn] = useState(false);
  const text = side === 'term' ? card.term : card.def;
  const own = side === 'term' ? card.termAudio : card.defAudio;
  if (!text?.trim() && !own) return null;
  return html`<${IconBtn}
    n="volume-2" size=${size} active=${on} label=${`Listen to the ${side === 'term' ? 'term' : 'definition'}`} cls="speak"
    onClick=${async (e) => {
      e.stopPropagation();
      if (on) return stopSpeaking(), setOn(false);
      setOn(true);
      await speakCard(card, side, setOfCard(card.id));
      setOn(false);
    }}
  />`;
}
export const StarBtn = ({ id, size = 20 }) => {
  const on = prog(id).star;
  return html`<${IconBtn} n="star" size=${size} fill=${on} active=${on} cls="star" label=${on ? 'Remove star' : 'Star this term'} onClick=${(e) => (e.stopPropagation(), toggleStar(id))} />`;
};

/** An image with numbered points. onPick(cardId) makes points tappable; onAdd(x, y) places new ones. */
export function Diagram({ set, active, only, onPick, onAdd, marks = {}, hideNumbers }) {
  const pts = set.cards.map((c, i) => ({ c, i })).filter(({ c }) => c.point);
  return html`<span class=${`diagram ${onAdd ? 'adding' : ''}`}
    onClick=${onAdd && ((e) => {
      const r = e.currentTarget.getBoundingClientRect();
      onAdd((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    })}>
    <img src=${set.diagram.image} alt="Diagram" draggable="false" width=${set.diagram.w || undefined} height=${set.diagram.h || undefined} />
    ${pts.map(({ c, i }) => {
      if (only && !onPick && c.id !== active) return null;
      const cls = `pt ${c.id === active ? 'active' : ''} ${marks[c.id] || ''}`;
      const style = `left:${c.point.x * 100}%;top:${c.point.y * 100}%`;
      return onPick
        ? html`<button type="button" class=${cls} style=${style} aria-label=${`Point ${i + 1}`} onClick=${(e) => (e.stopPropagation(), onPick(c.id))}>${hideNumbers ? '' : i + 1}</button>`
        : html`<span class=${cls} style=${style}>${only || hideNumbers ? '' : i + 1}</span>`;
    })}
  </span>`;
}

// ---------- Progress ----------
export function Donut({ value, size = 120, label, sub }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value || 0));
  return html`<div class="donut" style=${`width:${size}px;height:${size}px`} role="img" aria-label=${label}>
    <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r=${r} class="track" /><circle cx="50" cy="50" r=${r} class="fill" stroke-dasharray=${`${v * c} ${c}`} transform="rotate(-90 50 50)" stroke-linecap=${v > 0 && v < 1 ? 'round' : 'butt'} style=${v ? '' : 'opacity:0'} /></svg>
    <strong>${sub ?? `${Math.round(v * 100)}%`}</strong>
  </div>`;
}
export const Bar = ({ value, label }) => html`<div class="bar" role="progressbar" aria-label=${label} aria-valuenow=${Math.round(value * 100)} aria-valuemin="0" aria-valuemax="100"><i style=${`width:${value * 100}%`}></i></div>`;
export const Empty = ({ icon, title, children }) => html`<div class="empty"><span class="empty-icon"><${Icon} n=${icon} size="30" /></span><h2>${title}</h2>${children}</div>`;

/** Keyboard shortcuts that stay quiet while typing or while a dialog is open. */
export function useKeys(map, deps) {
  const ref = useRef(map);
  ref.current = map;
  useEffect(() => {
    const f = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || dialogOpen()) return;
      const t = e.target;
      const typing = t.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/.test(t.nodeName);
      if (typing && !(e.key === 'Enter' && ref.current.EnterInInput)) return;
      const k = typing ? 'EnterInInput' : e.key.length === 1 ? e.key.toLowerCase() : e.key;
      // Let a focused button handle its own Enter and Space.
      if ((k === ' ' || k === 'Enter') && t.closest?.('button,a,summary,[role=button]') && !t.closest('[data-keys]')) return;
      const fn = ref.current[k] || ref.current.any;
      if (fn && fn(e) !== false) e.preventDefault();
    };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  }, deps || []);
}
