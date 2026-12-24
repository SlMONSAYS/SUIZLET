import { html, useState, useEffect, useMemo, useRef } from '../../vendor/preact.js';
import { session, editSession, prog, recordAnswer, overrideAnswer, setOfCard, settings, setSetting } from '../store.js';
import { Icon, IconBtn, Btn, LinkBtn, Modal, Side, SpeakBtn, Toggle, Select, Donut, openModal, confirmBox, toast } from '../ui.js';
import { buildTest, isComplete, textOf } from '../questions.js';
import { plural, fmtTime, clamp } from '../text.js';
import { blip } from '../speech.js';
import { confetti } from '../dom.js';
import { Study, TooFew, starredOf, pickCards } from './shell.js';
import { markAnswer, Answer, Statement, Matching, askText, kindNote, letterKeys, Letters, pairRight } from './question.js';
import { GradeSelect } from './learn.js';

const TEST = { count: 20, answerWith: 'both', star: false, one: false, types: { tf: true, mc: true, matching: true, written: false } };
export const TYPE_NAMES = { tf: 'True / False', mc: 'Multiple choice', matching: 'Matching', written: 'Written', locate: 'Diagram' };
const answered = (q, a) => (q.type === 'matching' ? Object.keys(a || {}).length === q.cardIds.length : q.type === 'select' ? !!a?.length : a !== undefined && a !== null && String(a).trim() !== '');
export const countAnswered = (qs, given) => qs.filter((q) => answered(q, given[q.id])).length;

function Written({ q, get, value, onAnswer, mark, letters, onEnter }) {
  const ref = useRef();
  const lang = setOfCard(q.cardId);
  if (mark)
    return html`<div class="stack" style="gap:10px"><div class=${`reveal ${mark.ok ? 'good' : 'bad'}`}><${Icon} n=${mark.ok ? 'check' : 'x'} /><span class="rich">${value?.trim() || 'Skipped'}</span></div>
      ${(!mark.ok || (mark.kind && mark.kind !== 'exact')) && html`<p class="q-ask">${mark.ok ? kindNote(mark.kind) : 'Correct answer'}</p><div class="reveal good"><${Icon} n="check" /><${Side} card=${get(q.cardId)} side=${q.answerSide} noPoint /></div>`}</div>`;
  return html`<div class="stack" style="gap:10px"><input class="input" data-written ref=${ref} value=${value || ''} onInput=${(e) => onAnswer(e.target.value)} onKeyDown=${(e) => e.key === 'Enter' && (e.preventDefault(), onEnter?.(e.target))} placeholder="Type the answer" aria-label="Your answer" autocomplete="off" autocapitalize="off" autocorrect=${false} spellcheck=${false} enterkeyhint="next" lang=${q.answerSide === 'term' ? lang?.termLang : lang?.defLang} /><${Letters} list=${letters[q.answerSide]} target=${ref} /></div>`;
}

/** Every question on one page. `marks` is null until the test is handed in. */
export function Paper({ qs, get, given, setGiven, marks, pool, onFix }) {
  const letters = useMemo(() => ({ term: letterKeys(pool, 'term'), def: letterKeys(pool, 'def') }), []);
  const box = useRef();
  const enter = (el) => {
    const all = [...box.current.querySelectorAll('[data-written]')];
    all[all.indexOf(el) + 1]?.focus();
  };
  let n = 0;
  const total = qs.reduce((a, q) => a + (q.type === 'matching' ? q.cardIds.length : 1), 0);
  return html`<div class="test" ref=${box}>${qs.map((q) => {
    const from = n + 1;
    n += q.type === 'matching' ? q.cardIds.length : 1;
    const g = given[q.id];
    const mark = marks?.[q.id] || null;
    const set = (v) => setGiven({ ...given, [q.id]: v });
    const num = `${from}${n > from ? `–${n}` : ''} of ${total}`;
    if (q.type === 'matching')
      return html`<section class="q" id=${q.id} key=${q.id}><div class="q-head"><span>${TYPE_NAMES.matching}</span><span>${num}</span></div><p class="q-ask">${mark ? `${mark.points} of ${mark.total} matched` : 'Tap an answer, then tap where it goes'}</p><${Matching} q=${q} get=${get} given=${g} mark=${mark} onAnswer=${set} /></section>`;
    const card = get(q.cardId);
    const wrong = mark && !mark.ok;
    return html`<section class="q" id=${q.id} key=${q.id}>
      <div class="q-head"><span class="row" style="gap:4px">${q.promptSide === 'term' ? 'Term' : 'Definition'}<${SpeakBtn} card=${card} side=${q.promptSide} size="18" /></span><span>${num}</span></div>
      <div class="q-prompt"><${Side} card=${card} side=${q.promptSide} /></div>
      ${q.type === 'tf' && html`<div class="q-ask">${q.answerSide === 'term' ? 'Term' : 'Definition'}</div><${Statement} q=${q} get=${get} />`}
      <p class=${`q-ask ${mark ? (mark.ok ? 'good' : 'bad') : ''}`}>${mark ? (mark.ok ? (mark.fixed ? 'Marked as correct' : 'Correct') : g === undefined || g === '' ? 'Skipped' : 'Incorrect') : askText(q)}</p>
      ${q.type === 'written' ? html`<${Written} q=${q} get=${get} value=${g} mark=${mark} onAnswer=${set} letters=${letters} onEnter=${enter} />` : html`<${Answer} q=${q} get=${get} given=${g} mark=${mark} onAnswer=${set} />`}
      ${wrong && q.type === 'tf' && !q.truth && html`<div class="reveal good"><${Icon} n="check" /><${Side} card=${card} side=${q.answerSide} noPoint /></div>`}
      ${wrong && q.type === 'written' && g?.trim() && onFix && html`<div style="text-align:center"><button type="button" class="linkish" onClick=${() => onFix(q)}>I was correct</button></div>`}
    </section>`;
  })}</div>`;
}
export const markAll = (qs, given, get, opts) => Object.fromEntries(qs.map((q) => [q.id, markAnswer(q, given[q.id], get, opts)]));
export const scoreOf = (marks) => Object.values(marks).reduce((a, m) => ({ points: a.points + m.points, total: a.total + m.total }), { points: 0, total: 0 });

export function TypeToggles({ types, onChange }) {
  const set = (k, v) => {
    const t = { ...types, [k]: v };
    if (!Object.values(t).some(Boolean)) return toast('Keep at least one question type on.');
    onChange(t);
  };
  return ['tf', 'mc', 'matching', 'written'].map((k) => html`<${Toggle} key=${k} label=${TYPE_NAMES[k]} on=${types[k]} onChange=${(v) => set(k, v)} />`);
}
export function CountField({ value, max, onChange }) {
  const [v, setV] = useState(String(value));
  useEffect(() => setV(String(Math.min(value, max))), [max]);
  return html`<label class="field inline"><span>Questions (up to ${max})</span><input class="input" style="width:100px" type="number" inputmode="numeric" min="1" max=${max} value=${v} onInput=${(e) => (setV(e.target.value), e.target.value && onChange(clamp(Math.round(Number(e.target.value)) || 1, 1, max)))} onBlur=${() => setV(String(clamp(Math.round(Number(v)) || 1, 1, max)))} /></label>`;
}
export function ResultCard({ points, total, secs, children }) {
  const share = total ? points / total : 0;
  const line = share === 1 ? 'Perfect score!' : share >= 0.8 ? 'Great work. You’re nearly there.' : share >= 0.5 ? 'Good start. Practice the ones you missed.' : 'Keep at it. You’re still learning these.';
  return html`<section class="stack"><h1>${line}</h1><div class="card" style="padding:24px"><div class="result"><${Donut} value=${share} size="132" label=${`${points} of ${total} correct`} /><div class="tally"><div class="good"><span>Correct</span><span>${points}</span></div><div class="bad"><span>Incorrect</span><span>${total - points}</span></div><div class="muted"><span>Time</span><span>${fmtTime(secs)}</span></div></div></div></div>${children}</section>`;
}
/** Save what a finished test says about each card. */
export function recordTest(qs, marks, given, get) {
  const before = {};
  for (const q of qs)
    for (const id of q.type === 'matching' ? q.cardIds : [q.cardId]) {
      if (!setOfCard(id)) continue;
      before[id] = prog(id);
      recordAnswer(id, q.type === 'matching' ? pairRight(q, id, given[q.id]?.[id], get) : marks[q.id].ok);
    }
  return before;
}

export function Test({ deck }) {
  const load = () => {
    const s = session(deck.key).test || {};
    return { ...TEST, ...s, types: { ...TEST.types, ...(s.types || {}) } };
  };
  const [cfg, setCfg] = useState(load);
  const byId = new Map(deck.cards.map((c) => [c.id, c]));
  const get = (id) => byId.get(id);
  const all = deck.cards.filter(isComplete);
  const [run, setRun] = useState(null); // { qs, given, marks, t0, secs, before }

  const start = (c = cfg, qs) => {
    editSession(deck.key, { test: c });
    setCfg(c);
    const pool = pickCards(deck, c, isComplete);
    setRun({ qs: qs || buildTest(pool, { ...c, count: Math.min(c.count, pool.length) }), given: {}, marks: null, t0: Date.now() });
    scrollTo(0, 0);
  };
  const setup = () => openModal((done) => html`<${Setup} deck=${deck} cfg=${load()} onClose=${(c) => (done(), c && start(c))} />`);
  useEffect(() => {
    if (all.length) setup();
  }, []);
  const open = run && !run.marks;
  const dirty = open && Object.keys(run.given).length > 0;
  useEffect(() => {
    if (!dirty) return;
    const f = (e) => e.preventDefault();
    addEventListener('beforeunload', f);
    return () => removeEventListener('beforeunload', f);
  }, [dirty]);
  const leave = async () => !dirty || confirmBox({ title: 'Leave this test?', body: 'Your answers so far will be lost.', ok: 'Leave', cancel: 'Keep going', danger: true });

  const submit = async () => {
    const left = run.qs.length - countAnswered(run.qs, run.given);
    if (left && !(await confirmBox({ title: `${plural(left, 'question')} not finished`, body: 'Do you want to look over them, or hand in the test as it is?', ok: 'Submit test', cancel: 'Review' }))) {
      const first = run.qs.find((q) => !answered(q, run.given[q.id]));
      document.getElementById(first.id)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    const marks = markAll(run.qs, run.given, get, { one: cfg.one, pool: all });
    const before = recordTest(run.qs, marks, run.given, get);
    const s = scoreOf(marks);
    setRun({ ...run, marks, before, secs: (Date.now() - run.t0) / 1000 });
    if (s.points / s.total >= 0.9) confetti();
    blip(s.points / s.total >= 0.5 ? 'win' : 'bad');
    scrollTo(0, 0);
  };
  const fix = (q) => {
    overrideAnswer(q.cardId, run.before[q.cardId]);
    setRun({ ...run, marks: { ...run.marks, [q.id]: { ok: true, points: 1, total: 1, kind: null, fixed: true } } });
  };

  let body;
  let sub = '';
  if (!all.length) body = html`<${TooFew} deck=${deck} need="1" what="complete term" />`;
  else if (!run) body = html`<div class="over"><${Icon} n="clipboard-check" size="40" /><h1>Ready for a practice test?</h1><${Btn} kind="primary big" onClick=${setup}>Set up a test<//></div>`;
  else if (!run.qs.length) body = html`<div class="over"><h1>No questions fit those settings</h1><p>Try turning on another question type.</p><${Btn} kind="primary" onClick=${setup}>Change options<//></div>`;
  else if (!run.marks) {
    sub = `${countAnswered(run.qs, run.given)} / ${run.qs.length} answered`;
    body = html`<${Paper} qs=${run.qs} get=${get} given=${run.given} setGiven=${(g) => setRun({ ...run, given: g })} marks=${null} pool=${all} /><div class="over" style="margin:20px auto"><${Icon} n="clipboard-check" size="36" /><h2>All done? Ready to submit your test?</h2><${Btn} kind="primary big" onClick=${submit}>Submit test<//></div>`;
  } else {
    const s = scoreOf(run.marks);
    const missed = new Set(run.qs.flatMap((q) => (q.type === 'matching' ? q.cardIds.filter((id) => !pairRight(q, id, run.given[q.id]?.[id], get)) : run.marks[q.id].ok ? [] : [q.cardId])));
    const retry = () => {
      const pool = all.filter((c) => missed.has(c.id));
      const c = { ...cfg, count: pool.length };
      const qs = buildTest(all, { ...c, count: all.length }).flatMap((q) => (q.type === 'matching' ? [] : missed.has(q.cardId) ? [q] : []));
      const have = new Set(qs.map((q) => q.cardId));
      const rest = buildTest(pool.filter((x) => !have.has(x.id)), { ...c });
      start(cfg, [...qs, ...rest]);
    };
    body = html`<${ResultCard} points=${s.points} total=${s.total} secs=${run.secs}><div class="next-steps"><h2>Next steps</h2>
        ${missed.size > 0 && html`<button type="button" class="step" onClick=${retry}><${Icon} n="target" /><span><b>Retest what you missed</b><small>${plural(missed.size, 'term')}</small></span></button>`}
        <a href=${`${deck.path}/learn`}><${Icon} n="graduation-cap" /><span><b>Practice in Learn</b><small>Missed terms come first</small></span></a>
        <button type="button" class="step" onClick=${setup}><${Icon} n="clipboard-check" /><span><b>Take a new test</b><small>Different questions every time</small></span></button></div><//>
      <h2>Your answers</h2><${Paper} qs=${run.qs} get=${get} given=${run.given} setGiven=${() => {}} marks=${run.marks} pool=${all} onFix=${fix} />
      <div class="row" style="justify-content:center"><${Btn} kind="primary big" onClick=${setup}>Take a new test<//><${LinkBtn} kind="big" href=${deck.path}>Done<//></div>`;
  }
  return html`<${Study} deck=${deck} mode="test" sub=${sub} leave=${leave} onOptions=${all.length ? async () => (await leave()) && setup() : null} extra=${run?.qs.length > 0 && html`<${IconBtn} n="printer" label="Print this test" onClick=${() => openModal((done) => html`<${PrintTest} title=${deck.title} qs=${run.qs} get=${get} onClose=${() => done()} />`)} />`}>${body}<//>`;
}

function Setup({ deck, cfg, onClose }) {
  const [c, setC] = useState(cfg);
  const [g, setG] = useState(settings().grading);
  const all = deck.cards.filter(isComplete);
  const stars = starredOf(all).length;
  const max = c.star && stars ? stars : all.length;
  const go = () => {
    if (g !== settings().grading) setSetting({ grading: g });
    onClose({ ...c, count: Math.min(c.count, max) });
  };
  return html`<${Modal} title="Set up your test" onClose=${() => onClose()} foot=${html`<${Btn} kind="primary" autofocus onClick=${go}>Start test<//>`}>
    <p class="muted">${deck.title}</p>
    <${CountField} value=${Math.min(c.count, max)} max=${max} onChange=${(count) => setC({ ...c, count })} />
    <${Select} inline label="Answer with" value=${c.answerWith} options=${[['both', 'Both'], ['term', 'Term'], ['def', 'Definition']]} onChange=${(v) => setC({ ...c, answerWith: v })} />
    <${Toggle} label="Study starred terms only" note=${stars ? plural(stars, 'starred term') : ''} on=${c.star && stars > 0} disabled=${!stars} onChange=${(v) => setC({ ...c, star: v })} />
    <hr /><${TypeToggles} types=${c.types} onChange=${(types) => setC({ ...c, types })} />
    ${c.types.written && html`<hr /><${GradeSelect} value=${g} onChange=${setG} /><${Toggle} label="Require one answer only" note="For cards like “big, large”, either one counts" on=${c.one} onChange=${(v) => setC({ ...c, one: v })} />`}<//>`;
}

/** A paper version with an answer key on its own page. */
function PrintTest({ title, qs, get, onClose }) {
  const [key, setKey] = useState(true);
  const print = () => {
    const w = document.createElement('div');
    w.className = 'print-only sheet';
    w.append(document.getElementById('paper-test').cloneNode(true));
    document.body.append(w);
    document.documentElement.classList.add('printing');
    const done = () => (document.documentElement.classList.remove('printing'), w.remove());
    addEventListener('afterprint', done, { once: true });
    window.print();
  };
  const T = (id, side) => html`<${Side} card=${get(id)} side=${side} />`;
  return html`<${Modal} title="Print this test" wide onClose=${onClose} foot=${html`<${Btn} kind="primary" icon="printer" onClick=${print}>Print<//>`}>
    <${Toggle} label="Include an answer key" on=${key} onChange=${setKey} />
    <div class="sheet"><div id="paper-test"><h1>${title}</h1><p>Name: ______________________</p><br /><ol>${qs.map((q) => html`<li key=${q.id}>${
      q.type === 'matching'
        ? html`<p><b>Match each item to its answer.</b></p><table class="print-table">${q.cardIds.map((id, i) => html`<tr><td>____ ${i + 1}. ${T(id, q.promptSide)}</td><td>${String.fromCharCode(65 + i)}. ${T(q.bank[i], q.answerSide)}</td></tr>`)}</table>`
        : html`${T(q.cardId, q.promptSide)}${q.type === 'mc' && html`<ol type="A">${q.options.map((o) => html`<li>${o.text || '(image)'}</li>`)}</ol>`}${q.type === 'tf' && html`<p><i>${textOf(get(q.shown), q.answerSide) || '(image)'}</i></p><p>True &nbsp; / &nbsp; False</p>`}${(q.type === 'written' || q.type === 'locate') && html`<p>______________________________</p>`}`
    }</li>`)}</ol>${key && html`<div class="page-break"></div><h2>Answer key</h2><ol>${qs.map((q) => html`<li>${q.type === 'matching' ? q.cardIds.map((id, i) => `${i + 1}: ${String.fromCharCode(65 + q.bank.indexOf(id))}`).join(',  ') : q.type === 'tf' ? (q.truth ? 'True' : 'False') : q.type === 'mc' ? String.fromCharCode(65 + q.options.findIndex((o) => o.correct)) : textOf(get(q.cardId), q.answerSide)}</li>`)}</ol>`}</div></div><//>`;
}
