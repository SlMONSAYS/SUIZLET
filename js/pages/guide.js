// Study guides made from pasted notes, and practice tests that can mix several sets.
import { html, useState, useEffect, useMemo, useRef } from '../../vendor/preact.js';
import { db, save, emit, makeSet, putSet, setsByRecent, logStudy, prog } from '../store.js';
import { Icon, IconBtn, Btn, LinkBtn, Menu, Toggle, Select, Empty, toast, confirmBox, promptBox } from '../ui.js';
import { outline, keyPoints, notesToCards } from '../parse.js';
import { buildTest, isComplete, textOf } from '../questions.js';
import { uid, plural, fmtTime, norm } from '../text.js';
import { guessLang, blip } from '../speech.js';
import { confetti } from '../dom.js';
import { go } from '../nav.js';
import { Paper, TypeToggles, CountField, ResultCard, countAnswered, markAll, scoreOf, recordTest, TYPE_NAMES } from '../modes/test.js';
import { answerText, givenText, pairRight } from '../modes/question.js';
import { ago } from './home.js';

const put = (kind, x) => (db[kind].set(x.id, x), save(kind, x.id), emit(), x);
const drop = (kind, id) => {
  const old = db[kind].get(id);
  db[kind].delete(id);
  save(kind, id);
  emit();
  return () => put(kind, old);
};

export function GuideNew() {
  const [text, setText] = useState('');
  const [title, setTitle] = useState('');
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const make = () => {
    const first = text.split('\n').find((l) => l.trim())?.replace(/^[#\s*-]+/, '').replace(/[*:]+$/, '').trim() || '';
    go(`/guide/${put('guides', { id: uid(), title: title.trim() || (first.length <= 70 ? first : `${first.slice(0, 60).trim()}…`) || 'Study guide', text, createdAt: Date.now() }).id}`);
  };
  return html`<div class="page narrow"><div><h1>Turn your notes into a study guide</h1><p class="muted">Paste class notes or a reading. SUIZLET picks out the outline, the key points and the terms, using only what’s in your text.</p></div>
    <label class="field"><span>Notes</span><textarea class="input" rows="14" value=${text} placeholder="Paste your notes here" onInput=${(e) => setText(e.target.value)}></textarea></label>
    <label class="field"><span>Title (optional)</span><input class="input" value=${title} placeholder="e.g. Cell biology lecture 4" onInput=${(e) => setTitle(e.target.value)} /></label>
    <div class="row spread"><span class="muted">${words ? plural(words, 'word') : ''}</span><${Btn} kind="primary big" disabled=${words < 15} onClick=${make}>Make study guide<//></div>
    ${words > 0 && words < 15 && html`<p class="muted small">Add a little more text first.</p>`}</div>`;
}

export function GuidePage({ id }) {
  const g = db.guides.get(id);
  const [tab, setTab] = useState('outline');
  const parts = useMemo(() => ({ out: outline(g.text).filter((s) => s.points.length > 1 || norm(s.points[0] || '') !== norm(g.title)), key: keyPoints(g.text), cards: notesToCards(g.text) }), [g.text, g.title]);
  const [open, setOpen] = useState(new Set());
  const toSet = () => {
    const s = putSet(makeSet({ title: g.title, termLang: guessLang(parts.cards.map((c) => c.term)), defLang: guessLang(parts.cards.map((c) => c.def)), cards: parts.cards }));
    go(`/set/${s.id}`);
    toast('Set created from your notes');
  };
  const T = (k, l) => html`<button type="button" class=${tab === k ? 'on' : ''} role="tab" aria-selected=${tab === k} onClick=${() => setTab(k)}>${l}</button>`;
  return html`<div class="page narrow">
    <div class="head"><h1 class="grow">${g.title}</h1><${Menu} cls="boxed" label="Study guide options" items=${[
      { icon: 'pencil', label: 'Rename', run: async () => { const t = await promptBox({ title: 'Rename study guide', label: 'Title', value: g.title }); if (t?.trim()) put('guides', { ...g, title: t.trim() }); } },
      { icon: 'printer', label: 'Print', run: () => window.print() },
      { icon: 'trash-2', label: 'Delete', danger: true, run: () => { go('/library/guides'); const undo = drop('guides', id); toast('Study guide deleted', { action: 'Undo', onAction: undo }); } }]} /></div>
    <div class="row noprint">${parts.cards.length > 0 && html`<${Btn} kind="primary" icon="layers" onClick=${toSet}>Make ${plural(parts.cards.length, 'flashcard')}<//>`}${parts.cards.length >= 2 && html`<${LinkBtn} icon="clipboard-check" href=${`#/practice/new?set=guide:${id}`}>Practice test<//>`}</div>
    <div class="seg noprint" role="tablist">${T('outline', 'Outline')}${T('key', 'Key points')}${T('terms', `Terms (${parts.cards.length})`)}${T('notes', 'Your notes')}</div>
    ${tab === 'outline' && html`<article class="card guide">${parts.out.length ? parts.out.map((s) => html`<h2>${s.title}</h2><ul>${s.points.map((p) => html`<li>${p}</li>`)}</ul>`) : html`<p class="muted">There wasn’t enough structure to make an outline.</p>`}</article>`}
    ${tab === 'key' && html`<article class="card guide">${parts.key.length ? html`<ul>${parts.key.map((p) => html`<li>${p}</li>`)}</ul>` : html`<p class="muted">Add longer notes to get key points.</p>`}</article>`}
    ${tab === 'terms' && (parts.cards.length ? html`<section class="list"><p class="muted small">Tap a term to check yourself.</p>${parts.cards.map((c, i) => html`<button type="button" class="item link" style="border:0;text-align:left;width:100%" aria-expanded=${open.has(i)} onClick=${() => { const n = new Set(open); n.has(i) ? n.delete(i) : n.add(i); setOpen(n); }}><span class="grow"><b>${c.term}</b>${open.has(i) && html`<span>${c.def}</span>`}</span><${Icon} n=${open.has(i) ? 'chevron-up' : 'chevron-down'} size="18" /></button>`)}</section>` : html`<${Empty} icon="notebook-pen" title="No terms found"><p>Lines like “osmosis: movement of water” or sentences like “Osmosis is the…” become terms.</p><//>`)}
    ${tab === 'notes' && html`<article class="card rich">${g.text}</article>`}
    <p class="foot">Made ${ago(g.createdAt)} from your own notes. Check it against them before a test.</p></div>`;
}

// ---------- Practice tests ----------
let pending = null; // the test being taken; kept only while the page is open

export function PracticeNew({ preset }) {
  const [src, setSrc] = useState(() => new Set(preset ? [preset] : []));
  const [notes, setNotes] = useState('');
  const [useNotes, setUseNotes] = useState(false);
  const [count, setCount] = useState(20);
  const [types, setTypes] = useState({ tf: false, mc: true, matching: false, written: true });
  const [mins, setMins] = useState(0);
  const [answerWith, setWith] = useState('both');
  const [weak, setWeak] = useState(false);
  const [q, setQ] = useState('');
  const sets = setsByRecent().filter((s) => s.cards.some(isComplete));
  const guides = [...db.guides.values()];
  const cards = useMemo(() => {
    const own = [...src].flatMap((id) => (id.startsWith('guide:') ? asCards(db.guides.get(id.slice(6))?.text) : db.sets.get(id)?.cards.filter(isComplete) || []));
    return [...own, ...(useNotes ? asCards(notes) : [])];
  }, [src, notes, useNotes]);
  const tough = cards.filter((c) => prog(c.id).miss || !prog(c.id).c);
  const pool = weak && tough.length ? tough : cards;
  const flip = (id) => { const n = new Set(src); n.has(id) ? n.delete(id) : n.add(id); setSrc(n); };
  const names = [...src].map((id) => (id.startsWith('guide:') ? db.guides.get(id.slice(6))?.title : db.sets.get(id)?.title)).filter(Boolean);
  const start = () => {
    const n = Math.min(count, pool.length);
    // Pick from the weak terms, but draw wrong answers from everything chosen.
    const ids = new Set(pool.map((c) => c.id));
    let qs = buildTest(pool, { count: n, answerWith, types });
    if (pool.length < 4 && cards.length > pool.length) qs = buildTest(cards, { count: cards.length, answerWith, types }).filter((x) => (x.type === 'matching' ? false : ids.has(x.cardId))).slice(0, n);
    if (!qs.length) return toast('No questions fit those settings. Try another question type.');
    pending = { title: names.length ? names.slice(0, 3).join(', ') + (names.length > 3 ? ` and ${names.length - 3} more` : '') : 'Practice test', cards, qs, mins: Number(mins), answerWith };
    go('/practice/run');
  };
  const f = norm(q);
  const Row = ({ id, icon, title, sub }) => html`<button type="button" class=${`opt ${src.has(id) ? 'sel' : ''}`} aria-pressed=${src.has(id)} onClick=${() => flip(id)}><${Icon} n=${icon} /><span class="grow"><b style="font-weight:600">${title}</b><br /><small class="muted">${sub}</small></span>${src.has(id) && html`<${Icon} n="check" />`}</button>`;
  return html`<div class="page narrow"><div><h1>Create a practice test</h1><p class="muted">Choose what’s on it. You can mix several sets, study guides and pasted notes.</p></div>
    <section class="stack" style="gap:10px"><h2>What’s it on?</h2>
      ${sets.length > 8 && html`<input class="input" type="search" placeholder="Filter by title" aria-label="Filter by title" value=${q} onInput=${(e) => setQ(e.target.value)} />`}
      <div class="stack" style="gap:8px;max-height:380px;overflow-y:auto">${sets.filter((s) => !f || norm(s.title).includes(f)).map((s) => html`<${Row} id=${s.id} icon="layers" title=${s.title || 'Untitled set'} sub=${plural(s.cards.filter(isComplete).length, 'term')} />`)}${guides.map((g) => html`<${Row} id=${`guide:${g.id}`} icon="notebook-pen" title=${g.title} sub="Study guide" />`)}</div>
      <${Toggle} label="Add notes" note="Paste text and SUIZLET makes questions from the facts it finds" on=${useNotes} onChange=${setUseNotes} />
      ${useNotes && html`<textarea class="input" rows="7" value=${notes} aria-label="Notes" placeholder="Paste your notes here" onInput=${(e) => setNotes(e.target.value)}></textarea>${notes.trim().length > 30 && html`<small class="muted">${plural(asCards(notes).length, 'fact')} found</small>`}`}</section>
    ${cards.length > 0 ? html`<section class="card stack"><h2>How should it work?</h2>
      <${CountField} value=${Math.min(count, pool.length)} max=${pool.length} onChange=${setCount} />
      <${Select} inline label="Time limit" value=${mins} options=${[[0, 'No limit'], ...[5, 10, 15, 20, 30, 45, 60, 90].map((x) => [x, `${x} minutes`])]} onChange=${(v) => setMins(Number(v))} />
      <${Select} inline label="Answer with" value=${answerWith} options=${[['both', 'Both'], ['term', 'Term'], ['def', 'Definition']]} onChange=${setWith} />
      ${tough.length > 0 && tough.length < cards.length && html`<${Toggle} label="Focus on what I don’t know yet" note=${`${plural(tough.length, 'term')} you haven’t gotten right`} on=${weak} onChange=${setWeak} />`}
      <hr /><${TypeToggles} types=${types} onChange=${setTypes} />
      <${Btn} kind="primary big" onClick=${start}>Start test<//></section>` : html`<p class="muted">${sets.length || guides.length || useNotes ? 'Choose at least one source to continue.' : html`You don’t have any sets yet. <a href="#/import">Import some terms</a> or add notes above.`}</p>`}</div>`;
}
const noteCache = new Map();
/** Cards that exist only for one test; the same text always gives the same ids. */
function asCards(text) {
  const t = (text || '').trim();
  if (!t) return [];
  if (!noteCache.has(t)) {
    if (noteCache.size > 8) noteCache.clear();
    noteCache.set(t, notesToCards(t).map((c, i) => ({ ...c, id: `note-${t.length}-${i}` })));
  }
  return noteCache.get(t);
}

export function PracticeRun() {
  const t = pending;
  const [given, setGiven] = useState(t?.given || {});
  const [t0] = useState(() => (t ? (t.t0 ||= Date.now()) : 0));
  const [now, setNow] = useState(Date.now());
  const latest = useRef(given);
  latest.current = given;
  const done = useRef(false);
  const byId = useMemo(() => new Map((t?.cards || []).map((c) => [c.id, c])), []);
  const get = (id) => byId.get(id);
  const update = (g) => {
    t.given = g;
    setGiven(g);
  };
  const submit = async (late) => {
    if (done.current) return;
    const g = latest.current;
    const left = t.qs.length - countAnswered(t.qs, g);
    if (!late && left && !(await confirmBox({ title: `${plural(left, 'question')} not finished`, body: 'Hand in the test as it is?', ok: 'Submit test', cancel: 'Keep going' }))) return;
    if (done.current) return;
    done.current = true;
    const marks = markAll(t.qs, g, get, { pool: t.cards });
    recordTest(t.qs, marks, g, get);
    logStudy(null, 0);
    const s = scoreOf(marks);
    const items = t.qs.flatMap((q) =>
      q.type === 'matching'
        ? q.cardIds.map((id) => ({ kind: 'Matching', prompt: textOf(get(id), q.promptSide) || '(image)', answer: textOf(get(id), q.answerSide) || '(image)', given: g[q.id]?.[id] ? textOf(get(g[q.id][id]), q.answerSide) || '(image)' : '', ok: pairRight(q, id, g[q.id]?.[id], get) }))
        : [{ kind: TYPE_NAMES[q.type], prompt: `${textOf(get(q.cardId), q.promptSide) || '(image)'}${q.type === 'tf' ? ` = ${textOf(get(q.shown), q.answerSide) || '(image)'}` : ''}`, answer: answerText(q, get), given: givenText(q, g[q.id], get), ok: marks[q.id].ok }]
    );
    const rec = put('tests', { id: uid(), title: t.title, at: Date.now(), score: s.points, total: s.total, secs: Math.min((Date.now() - t0) / 1000, t.mins ? t.mins * 60 : Infinity), items, late: !!late });
    pending = null;
    if (s.points / s.total >= 0.9) confetti();
    blip('win');
    location.replace(`#/practice/${rec.id}`);
  };
  useEffect(() => {
    if (!t) return;
    const i = setInterval(() => {
      setNow(Date.now());
      if (t.mins && Date.now() - t0 >= t.mins * 60000) submit(true);
    }, 500);
    const f = (e) => e.preventDefault();
    addEventListener('beforeunload', f);
    return () => (clearInterval(i), removeEventListener('beforeunload', f));
  }, []);
  if (!t) return html`<div class="boot"><div class="stack" style="justify-items:center"><h1>No test is running</h1><p>A test in progress ends when the page is reloaded.</p><${LinkBtn} kind="primary" href="#/practice/new">Create a practice test<//></div></div>`;
  const left = t.mins ? Math.max(0, t.mins * 60 - (now - t0) / 1000) : null;
  const quit = async () => {
    if (Object.keys(given).length && !(await confirmBox({ title: 'Leave this test?', body: 'Your answers so far will be lost.', ok: 'Leave', cancel: 'Keep going', danger: true }))) return;
    pending = null;
    go('/library/tests');
  };
  return html`<div class="study"><header class="study-top"><div class="study-row"><span class="study-mode row" style="gap:8px;flex-wrap:nowrap"><${Icon} n="clipboard-check" /><span>Practice test</span></span><div class="study-title"><span>${t.title}</span><small>${countAnswered(t.qs, given)} / ${t.qs.length} answered</small></div>
      <div class="row" style="flex-wrap:nowrap">${left !== null && html`<span class=${`pill ${left < 60 ? 'bad' : ''}`} role="timer"><${Icon} n="clock" size="15" />${fmtTime(Math.ceil(left))}</span>`}<${IconBtn} n="x" label="Close" size="22" onClick=${quit} /></div></div></header>
    <main class="study-main"><${Paper} qs=${t.qs} get=${get} given=${given} setGiven=${update} marks=${null} pool=${t.cards} /><div class="over" style="margin:20px auto"><h2>All done? Ready to submit your test?</h2><${Btn} kind="primary big" onClick=${() => submit(false)}>Submit test<//></div></main></div>`;
}

export function PracticeResult({ id }) {
  const t = db.tests.get(id);
  const [only, setOnly] = useState(false);
  const list = only ? t.items.filter((x) => !x.ok) : t.items;
  const missed = t.items.filter((x) => !x.ok);
  const toSet = () => {
    const cards = missed.filter((x) => x.kind !== TYPE_NAMES.tf).map((x) => ({ term: x.prompt, def: x.answer }));
    const s = putSet(makeSet({ title: `Missed on ${t.title}`, cards }));
    go(`/set/${s.id}`);
  };
  return html`<div class="page narrow"><div><p class="muted">${t.title} · ${ago(t.at)}${t.late ? ' · Time ran out' : ''}</p></div>
    <${ResultCard} points=${t.score} total=${t.total} secs=${t.secs} />
    <div class="row"><${LinkBtn} kind="primary" href="#/practice/new">New practice test<//>${missed.some((x) => x.kind !== TYPE_NAMES.tf) && html`<${Btn} icon="layers" onClick=${toSet}>Make a set from what I missed<//>`}<${IconBtn} n="trash-2" cls="box" label="Delete this result" onClick=${() => { go('/library/tests'); const undo = drop('tests', id); toast('Result deleted', { action: 'Undo', onAction: undo }); }} /></div>
    ${missed.length > 0 && html`<${Toggle} label="Only show what I missed" on=${only} onChange=${setOnly} />`}
    <section class="stack">${list.map((x) => html`<div class="q" style="gap:10px"><div class="q-head" style="min-height:0"><span>${x.kind}</span></div><div class="rich" style="font-size:1.08rem">${x.prompt}</div><div class=${`reveal ${x.ok ? 'good' : 'bad'}`}><${Icon} n=${x.ok ? 'check' : 'x'} /><span class="rich">${x.given || 'Skipped'}</span></div>${!x.ok && html`<p class="q-ask">Correct answer</p><div class="reveal good"><${Icon} n="check" /><span class="rich">${x.answer}</span></div>`}</div>`)}</section></div>`;
}
