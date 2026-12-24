import { html, useState, useEffect, useLayoutEffect, useRef } from '../../vendor/preact.js';
import { db, makeSet, makeCard, putSet, deleteSet, putFolder } from '../store.js';
import { Icon, IconBtn, Btn, LinkBtn, Menu, Modal, Select, Diagram, toast, confirmBox } from '../ui.js';
import { escapeHtml, plural } from '../text.js';
import { cleanNode } from '../rich.js';
import { LANGS, langName, playAudio } from '../speech.js';
import { pickFile, shrinkImage, readDataUrl } from '../dom.js';
import { go } from '../nav.js';

const empty = (c) => !c.term.trim() && !c.def.trim() && !c.image && !c.termImage && !c.termAudio && !c.defAudio && !c.point;
const RICH = { term: 'termRich', def: 'defRich' };
const FMT = [['bold', 'bold', 'Bold'], ['italic', 'italic', 'Italic'], ['underline', 'underline', 'Underline'], ['highlighter', 'mark', 'Highlight']];

function format(cmd) {
  if (cmd !== 'mark') return document.execCommand(cmd);
  document.execCommand('styleWithCSS', false, true);
  const on = /255, 229, 138|ffe58a/i.test(document.queryCommandValue('backColor') || document.queryCommandValue('hiliteColor') || '');
  if (!document.execCommand('hiliteColor', false, on ? 'transparent' : '#ffe58a')) document.execCommand('backColor', false, on ? 'transparent' : '#ffe58a');
  document.execCommand('styleWithCSS', false, false);
}

/** One formatted text box. The browser owns the text while typing; `card` is kept in step. */
function TextBox({ card, side, onChange, onTab, label, focus, stamp }) {
  const ref = useRef();
  const fill = () => (ref.current.innerHTML = card[RICH[side]] || escapeHtml(card[side]).replace(/\n/g, '<br>'));
  useLayoutEffect(() => {
    fill();
    if (focus) ref.current.focus();
  }, [stamp]);
  const read = () => {
    const el = ref.current;
    if (!el.textContent && el.innerHTML && !el.querySelector('br + br')) el.innerHTML = '';
    const { html: h, text } = cleanNode(el);
    card[side] = text;
    if (h) card[RICH[side]] = h;
    else delete card[RICH[side]];
    onChange();
  };
  // After a tap, some browsers focus the box but leave the text cursor in the previous one, and typing is lost.
  const holdCaret = () => {
    const el = ref.current;
    const sel = getSelection();
    if (!el || document.activeElement !== el || el.contains(sel.anchorNode)) return;
    sel.selectAllChildren(el);
    sel.collapseToEnd();
  };
  const paste = (e) => {
    const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
    e.preventDefault();
    holdCaret();
    if (file && !e.clipboardData.getData('text/plain')) return onChange({ file });
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n').trimEnd());
  };
  const key = (e) => {
    holdCaret();
    if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && onTab) {
      if (onTab() !== false) e.preventDefault();
    }
  };
  return html`<div class="edit" contenteditable="true" role="textbox" aria-multiline="true" aria-label=${label} data-ph=${`Enter ${side === 'term' ? 'term' : 'definition'}`} data-side=${side} dir="auto" ref=${ref} onFocus=${() => setTimeout(holdCaret)} onClick=${holdCaret} onInput=${read} onPaste=${paste} onDrop=${(e) => e.preventDefault()} onKeyDown=${key}></div>`;
}

async function addImage(card, side, onChange, file) {
  const f = file || (await pickFile('image/*'))[0];
  if (!f) return;
  try {
    card[side === 'term' ? 'termImage' : 'image'] = (await shrinkImage(f)).image;
    onChange();
  } catch (e) {
    toast(e.message);
  }
}

function Recorder({ onDone, onClose }) {
  const [state, setState] = useState('start');
  const [msg, setMsg] = useState('');
  const rec = useRef();
  const stream = useRef();
  const stopAll = () => stream.current?.getTracks().forEach((t) => t.stop());
  useEffect(() => stopAll, []);
  const start = async () => {
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported(t));
      const parts = [];
      rec.current = new MediaRecorder(stream.current, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 48000 });
      rec.current.ondataavailable = (e) => e.data.size && parts.push(e.data);
      rec.current.onstop = async () => {
        stopAll();
        if (parts.length) onDone(await readDataUrl(new Blob(parts, { type: (rec.current.mimeType || type || 'audio/webm').split(';')[0] })));
        onClose();
      };
      rec.current.start();
      setState('on');
      setTimeout(() => rec.current?.state === 'recording' && rec.current.stop(), 30000);
    } catch {
      setMsg('The microphone isn’t available. Check that this site is allowed to use it, then try again.');
    }
  };
  return html`<${Modal} title="Record audio" onClose=${() => (rec.current?.state === 'recording' && (rec.current.onstop = stopAll, rec.current.stop()), onClose())}><div class="over"><p>${state === 'on' ? 'Recording… (30 seconds at most)' : 'Record your own pronunciation. It plays in place of the computer voice.'}</p>${msg && html`<p class="note gold">${msg}</p>`}
    ${state === 'on' ? html`<${Btn} kind="danger big" icon="square" onClick=${() => rec.current.stop()}>Stop and save<//>` : html`<${Btn} kind="primary big" icon="mic" onClick=${start}>Start recording<//>`}</div><//>`;
}

function SideBox({ card, side, lang, onChange, onTab, focus, stamp, n }) {
  const [rec, setRec] = useState(false);
  const imgKey = side === 'term' ? 'termImage' : 'image';
  const audKey = side === 'term' ? 'termAudio' : 'defAudio';
  const change = (x) => (x?.file ? addImage(card, side, onChange, x.file) : onChange());
  const name = side === 'term' ? 'Term' : 'Definition';
  return html`<div class="ed-side">
    <div class="ed-row"><${TextBox} card=${card} side=${side} onChange=${change} onTab=${onTab} focus=${focus} stamp=${stamp} label=${n ? `${name} ${n}` : name} />
      ${card[imgKey] ? html`<span class="thumb"><img src=${card[imgKey]} alt="" /><${IconBtn} n="x" size="16" label="Remove image" onClick=${() => (delete card[imgKey], onChange())} /></span>` : html`<button type="button" class="addimg" aria-label=${`Add an image to the ${name.toLowerCase()}`} onClick=${() => addImage(card, side, onChange)}><${Icon} n="image" size="20" />Image</button>`}</div>
    <div class="ed-label"><span>${name}${lang ? ` · ${lang}` : ''}</span><span style="display:flex">
      <span class="fmt">${FMT.map(([icon, cmd, label]) => html`<button type="button" class="iconbtn" aria-label=${label} title=${label} onPointerDown=${(e) => e.preventDefault()} onMouseDown=${(e) => e.preventDefault()} onClick=${() => format(cmd)}><${Icon} n=${icon} size="17" /></button>`)}</span>
      ${card[audKey] ? html`<${IconBtn} n="volume-2" size="17" active label="Play your recording" onClick=${() => playAudio(card[audKey])} /><${IconBtn} n="trash-2" size="16" label="Remove your recording" onClick=${() => (delete card[audKey], onChange())} />` : typeof MediaRecorder !== 'undefined' && html`<${IconBtn} n="mic" size="17" label=${`Record audio for the ${name.toLowerCase()}`} onClick=${() => setRec(true)} />`}</span></div>
    ${rec && html`<${Recorder} onClose=${() => setRec(false)} onDone=${(a) => ((card[audKey] = a), onChange())} />`}
  </div>`;
}

function Wrongs({ card, onChange }) {
  const list = [...(card.choices || []), ''].slice(0, 7);
  const set = (i, v) => {
    const l = [...(card.choices || [])];
    l[i] = v;
    card.choices = l;
    onChange();
  };
  const tidy = () => {
    const l = (card.choices || []).filter((x) => x?.trim());
    if (l.length) card.choices = l;
    else delete card.choices;
    onChange();
  };
  return html`<div class="wrongs"><p class="ed-label" style="min-height:0"><span>Your own wrong answers for multiple choice (when the definition is the answer)</span></p>${list.map((v, i) => html`<input class="input" key=${i} value=${v} placeholder=${`Wrong answer ${i + 1}`} aria-label=${`Wrong answer ${i + 1}`} onInput=${(e) => set(i, e.target.value)} onBlur=${tidy} />`)}</div>`;
}

export function Editor({ id, folderId }) {
  const [set] = useState(() => {
    const s = id && db.sets.get(id);
    return s || makeSet({ title: '', cards: [{}, {}, {}, {}, {}] });
  });
  const [, bump] = useState(0);
  const [stamp, setStamp] = useState(0);
  const [limit, setLimit] = useState(60);
  const [focus, setFocus] = useState(null);
  const [open, setOpen] = useState(() => new Set(set.cards.filter((c) => c.choices?.length).map((c) => c.id)));
  const [dragId, setDragId] = useState(null);
  const [overId, setOverId] = useState(null);
  const isNew = useRef(!id);
  const kept = useRef(!!id);
  const box = useRef();
  const redraw = () => bump((n) => n + 1);

  const blank = () => !set.title.trim() && !set.description.trim() && !set.diagram && set.cards.every(empty);
  const changed = () => {
    if (!kept.current) {
      if (blank()) return redraw();
      kept.current = true;
      putSet(set);
      const f = folderId && db.folders.get(folderId);
      if (f) putFolder({ ...f, items: [...f.items, { id: set.id }] });
      // The address now points at this set, so a reload keeps the work.
      history.replaceState(null, '', `#/set/${set.id}/edit`);
    } else putSet(set);
    redraw();
  };
  // Leaving drops blank rows, and a set with nothing in it at all.
  useEffect(
    () => () => {
      if (!kept.current || !db.sets.has(set.id)) return;
      if (blank()) return void deleteSet(set.id);
      const full = set.cards.filter((c) => !empty(c));
      if (full.length !== set.cards.length) {
        set.cards = full;
        putSet(set, { touch: false });
      }
    },
    []
  );

  const add = (at = set.cards.length) => {
    const c = makeCard();
    set.cards.splice(at, 0, c);
    setLimit((l) => Math.max(l, at + 5));
    setFocus(c.id);
    changed();
  };
  const remove = (c) => {
    const i = set.cards.indexOf(c);
    set.cards.splice(i, 1);
    changed();
    if (!empty(c)) toast('Term deleted', { action: 'Undo', onAction: () => { set.cards.splice(Math.min(i, set.cards.length), 0, c); if (db.sets.has(set.id)) putSet(set); redraw(); } });
  };
  const move = (c, to) => {
    const i = set.cards.indexOf(c);
    if (to < 0 || to >= set.cards.length || to === i) return;
    set.cards.splice(i, 1);
    set.cards.splice(to, 0, c);
    changed();
  };
  const swapSides = () => {
    for (const c of set.cards) {
      [c.term, c.def] = [c.def, c.term];
      for (const [a, b] of [['termRich', 'defRich'], ['termImage', 'image'], ['termAudio', 'defAudio']]) {
        const [x, y] = [c[a], c[b]];
        if (y) c[a] = y; else delete c[a];
        if (x) c[b] = x; else delete c[b];
      }
    }
    [set.termLang, set.defLang] = [set.defLang, set.termLang];
    changed();
    setStamp((n) => n + 1);
    toast('Terms and definitions swapped', { action: 'Undo', onAction: swapSides });
  };
  const nextBox = (el, i, side) => () => {
    const all = [...box.current.querySelectorAll('.edit')];
    const at = i * 2 + (side === 'def' ? 1 : 0);
    if (all[at + 1]) return all[at + 1].focus();
    if (i === set.cards.length - 1) return add();
    return false;
  };
  const grab = (c) => (e) => {
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture?.(e.pointerId);
    setDragId(c.id);
    let target = null;
    let y = e.clientY;
    let raf = 0;
    const find = () => {
      const cards = [...box.current.querySelectorAll('[data-card]')];
      const hit = cards.find((x) => { const r = x.getBoundingClientRect(); return y < r.top + r.height / 2; });
      target = hit ? hit.dataset.card : 'end';
      setOverId(target);
    };
    // Scroll along when dragging near an edge.
    const tick = () => {
      const edge = y < 130 ? -12 : y > innerHeight - 110 ? 12 : 0;
      if (edge) {
        scrollBy(0, edge);
        find();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const mv = (ev) => {
      y = ev.clientY;
      find();
    };
    const up = (ev) => {
      cancelAnimationFrame(raf);
      el.removeEventListener('pointermove', mv);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      setDragId(null);
      setOverId(null);
      if (ev.type !== 'pointerup' || !target || target === c.id) return;
      const from = set.cards.indexOf(c);
      set.cards.splice(from, 1);
      const to = target === 'end' ? set.cards.length : set.cards.findIndex((x) => x.id === target);
      set.cards.splice(to, 0, c);
      changed();
    };
    el.addEventListener('pointermove', mv);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  const setDiagram = async () => {
    const [f] = await pickFile('image/*');
    if (!f) return;
    try {
      set.diagram = await shrinkImage(f, 1400);
      changed();
    } catch (e) {
      toast(e.message);
    }
  };
  const addPoint = (x, y) => {
    const c = makeCard({ point: { x, y } });
    // Points come first, in the order they were added.
    const at = set.cards.reduce((n, k, i) => (k.point ? i + 1 : n), 0);
    set.cards.splice(at, 0, c);
    setFocus(c.id);
    changed();
  };
  const dropDiagram = async () => {
    if (!(await confirmBox({ title: 'Remove the diagram?', body: 'The terms stay, without their points.', ok: 'Remove', danger: true }))) return;
    delete set.diagram;
    set.cards.forEach((c) => delete c.point);
    changed();
  };
  const finish = (to) => {
    if (!kept.current) return toast('Add a title or a term first.');
    go(to);
  };
  const full = set.cards.filter((c) => !empty(c));
  const points = set.cards.filter((c) => c.point).length;
  const langs = LANGS;
  return html`<div class="page">
    <div class="sticky-head head"><h1 style="font-size:1.35rem">${isNew.current ? 'Create a flashcard set' : 'Edit set'}</h1><div class="row"><small class="muted">${kept.current ? 'Saved' : ''}</small><${Btn} kind="primary" onClick=${() => finish(`/set/${set.id}`)}>Done<//></div></div>
    <section class="stack">
      <label class="field"><span>Title</span><input class="input" value=${set.title} maxlength="200" placeholder="e.g. Biology, Chapter 22: Evolution" autofocus=${isNew.current} onInput=${(e) => ((set.title = e.target.value), changed())} /></label>
      <label class="field"><span>Description (optional)</span><textarea class="input" rows="2" onInput=${(e) => ((set.description = e.target.value), changed())}>${set.description}</textarea></label>
      <div class="grid"><${Select} label="Term language" value=${set.termLang} options=${langs} onChange=${(v) => ((set.termLang = v), changed())} /><${Select} label="Definition language" value=${set.defLang} options=${langs} onChange=${(v) => ((set.defLang = v), changed())} /></div>
      <div class="row"><${LinkBtn} icon="clipboard-paste" href=${kept.current ? `#/import?into=${set.id}` : folderId ? `#/import?folder=${folderId}` : '#/import'}>Import terms<//>
        ${!set.diagram && html`<${Btn} icon="map-pin" onClick=${setDiagram}>Add a diagram<//>`}
        <${Btn} icon="arrow-left-right" onClick=${swapSides} disabled=${!full.length}>Swap sides<//></div>
    </section>
    ${set.diagram && html`<section class="card stack"><div class="head"><h2>Diagram</h2><div class="row"><${Btn} onClick=${setDiagram}>Change image<//><${Btn} onClick=${dropDiagram}>Remove<//></div></div>
      <p class="muted">Tap the image to add a point, then name it below. ${points < 2 ? 'Add at least two points.' : ''}</p><div><${Diagram} set=${set} active=${focus} onAdd=${addPoint} /></div></section>`}
    <section ref=${box} class="stack" style="gap:0">
      ${set.cards.slice(0, limit).map((c, i) => html`<div key=${c.id}>
        <div class=${`ed-card ${dragId === c.id ? 'dragging' : ''} ${overId === c.id && dragId !== c.id ? 'drop' : ''}`} data-card=${c.id} onFocusIn=${() => c.point && setFocus(c.id)}>
          <div class="ed-head"><span>${i + 1}${c.point ? html` <span class="pill">Point</span>` : ''}</span><div>
            <button type="button" class="iconbtn grip" aria-label=${`Drag term ${i + 1} to reorder`} title="Drag to reorder" onPointerDown=${grab(c)}><${Icon} n="grip-vertical" /></button>
            <${Menu} label=${`More for term ${i + 1}`} items=${[
              { icon: 'list', label: open.has(c.id) ? 'Hide wrong answers' : 'Add wrong answers', run: () => { const n = new Set(open); n.has(c.id) ? n.delete(c.id) : n.add(c.id); setOpen(n); } },
              { icon: 'plus', label: 'Insert a term below', run: () => add(i + 1) },
              { icon: 'copy', label: 'Duplicate', run: () => { const d = makeCard({ ...structuredClone(c), id: null }); set.cards.splice(i + 1, 0, d); changed(); } },
              i > 0 && { icon: 'arrow-up', label: 'Move up', run: () => move(c, i - 1) },
              i < set.cards.length - 1 && { icon: 'arrow-down', label: 'Move down', run: () => move(c, i + 1) },
              c.point && { icon: 'map-pin', label: 'Remove its point', run: () => (delete c.point, changed()) },
            ]} />
            <${IconBtn} n="trash-2" size="18" label=${`Delete term ${i + 1}`} onClick=${() => remove(c)} /></div></div>
          <div class="ed-body">
            <${SideBox} card=${c} side="term" n=${i + 1} lang=${set.termLang !== 'en' ? langName(set.termLang) : ''} stamp=${stamp} focus=${focus === c.id && !dragId} onChange=${changed} onTab=${nextBox(null, i, 'term')} />
            <${SideBox} card=${c} side="def" n=${i + 1} lang=${set.defLang !== 'en' ? langName(set.defLang) : ''} stamp=${stamp} onChange=${changed} onTab=${nextBox(null, i, 'def')} /></div>
          ${open.has(c.id) && html`<${Wrongs} card=${c} onChange=${changed} />`}
        </div>
        <div class="between"><${IconBtn} n="plus" cls="box" label=${`Insert a term after ${i + 1}`} onClick=${() => add(i + 1)} /></div></div>`)}
      ${set.cards.length > limit ? html`<${Btn} cls="block" onClick=${() => setLimit(1e6)}>Show all ${plural(set.cards.length, 'term')}<//>` : html`<button type="button" class=${`addcard ${overId === 'end' ? 'drop' : ''}`} onClick=${() => add()}>+ Add a card</button>`}
    </section>
    <div class="row" style="justify-content:flex-end"><${Btn} kind="big" onClick=${() => finish(`/set/${set.id}`)}>Done<//><${Btn} kind="primary big" onClick=${() => finish(`/set/${set.id}/learn`)}>Done and study<//></div>
  </div>`;
}

/** Fix one card without leaving the page. */
export function QuickEdit({ set, card, onClose }) {
  const [copy] = useState(() => structuredClone(card));
  const [, bump] = useState(0);
  const redraw = () => bump((n) => n + 1);
  const save = () => {
    const i = set.cards.findIndex((c) => c.id === card.id);
    if (i >= 0 && !empty(copy)) {
      set.cards = set.cards.map((c) => (c.id === card.id ? copy : c));
      putSet(set);
    }
    onClose();
  };
  return html`<${Modal} title="Edit this term" wide onClose=${onClose} foot=${html`<${Btn} onClick=${onClose}>Cancel<//><${Btn} kind="primary" onClick=${save}>Save<//>`}>
    <div class="ed-body" style="padding:0"><${SideBox} card=${copy} side="term" onChange=${redraw} focus stamp="0" /><${SideBox} card=${copy} side="def" onChange=${redraw} stamp="0" /></div><//>`;
}
