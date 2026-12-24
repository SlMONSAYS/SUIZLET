import { html, useState, useEffect, useRef, useMemo } from '../../vendor/preact.js';
import { session, editSession, settings, setSetting, prog, recordAnswer, overrideAnswer, editProg, resetProgress, setOfCard, status, useStore } from '../store.js';
import { Icon, Btn, LinkBtn, Modal, Side, SpeakBtn, StarBtn, Toggle, Select, Donut, openModal, confirmBox, useKeys, toast } from '../ui.js';
import { GOALS, advance, buildRound } from '../learn-engine.js';
import { textOf, isComplete, other } from '../questions.js';
import { plural } from '../text.js';
import { speakCard, stopSpeaking, blip, canSpeak } from '../speech.js';
import { confetti, isPhone } from '../dom.js';
import { TermRow } from '../pages/set.js';
import { Study, TooFew, starredOf, pickCards } from './shell.js';
import { markAnswer, Answer, Statement, askText, kindNote, letterKeys, Letters, answerText, givenText } from './question.js';

export const LEARN = { goal: 'memorize', answerWith: 'term', star: false, shuffle: true, tts: false, retype: false, one: false, types: { mc: true, written: true, tf: false, flash: false, spell: false, select: false } };
const PRAISE = ['Nice work!', 'You’ve got this!', 'Great job!', 'Nailed it!', 'That’s right!', 'Excellent!'];

export function Learn({ deck }) {
  const load = () => {
    const s = session(deck.key).learn || {};
    return { ...LEARN, ...s, types: { ...LEARN.types, ...(s.types || {}) } };
  };
  const [cfg, setCfg] = useState(load);
  const [started, setStarted] = useState(!!session(deck.key).learn?.started);
  const cards = pickCards(deck, cfg, isComplete);
  const get = (id) => byId.get(id);
  const byId = new Map(deck.cards.map((c) => [c.id, c]));
  // In quick mode one right answer is enough, so a familiar card counts as finished.
  const stage = (c) => prog(c.id).ln;
  const newRound = (c = cfg, pool = pickCards(deck, c, isComplete)) => ({ qs: buildRound(pool, stage, (x) => prog(x.id).miss, { ...c, roundSize: 7 }), i: 0, log: [] });
  const [round, setRound] = useState(() => newRound());
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);

  const save = (patch, restart = true) => {
    const next = { ...cfg, ...patch };
    editSession(deck.key, { learn: { ...next, started: true } });
    setCfg(next);
    if (restart) {
      setRound(newRound(next));
      if (patch.types) setStreak(0);
    }
  };
  const restartAll = async () => {
    cards.forEach((c) => editProg(c.id, { ln: 0, miss: false }, true));
    setStreak(0);
    setRound(newRound());
  };
  const options = () => openModal((done) => html`<${Options} cfg=${load()} deck=${deck} onClose=${(next) => { done(); if (next) save(next); }} onRestart=${async () => { done(); if (await confirmBox({ title: 'Restart Learn?', body: 'You’ll start this set again from the first question. Your stars and overall stats stay.', ok: 'Restart' })) restartAll(); }} />`);

  const doneCount = cards.filter((c) => stage(c) >= 2).length;
  const points = cards.reduce((n, c) => n + Math.min(2, stage(c)), 0);
  const share = cards.length ? points / (cards.length * 2) : 0;
  const q = round.qs[round.i];

  if (!cards.length) return html`<${Study} deck=${deck} mode="learn"><${TooFew} deck=${deck} need="1" what="complete term" /><//>`;
  if (!started)
    return html`<${Study} deck=${deck} mode="learn"><${Setup} cfg=${cfg} n=${cards.length} onStart=${(goal) => { setStarted(true); save({ goal }); }} onOptions=${options} /><//>`;

  const segs = Math.max(3, Math.min(8, Math.ceil(cards.length / 7)));
  const bar = html`<div class="learn-bar" role="progressbar" aria-label="Learn progress" aria-valuenow=${Math.round(share * 100)} aria-valuemin="0" aria-valuemax="100"><span class="num">${doneCount}</span><span class="segs">${Array.from({ length: segs }, (_, k) => html`<i><b style=${`width:${Math.max(0, Math.min(1, share * segs - k)) * 100}%`}></b></i>`)}</span><span class="num end">${cards.length}</span></div>`;

  const finish = (entry) => {
    const n = streak;
    setRound((r) => ({ ...r, i: r.i + 1, log: [...r.log, entry] }));
    if (n > best) setBest(n);
  };
  let body;
  if (!round.qs.length) body = html`<${Finished} deck=${deck} cards=${cards} cfg=${cfg} best=${Math.max(best, streak)} onRestart=${restartAll} onHarder=${cfg.goal === 'quick' ? () => { cards.forEach((c) => editProg(c.id, { ln: 1 }, true)); save({ goal: 'memorize' }); } : null} />`;
  else if (!q) body = html`<${Checkpoint} round=${round} get=${get} done=${doneCount} total=${cards.length} share=${share} onNext=${() => setRound(newRound())} />`;
  else
    body = html`<${LearnQuestion} key=${q.id} q=${q} get=${get} cfg=${cfg} pool=${cards} streak=${streak} setStreak=${setStreak} onDone=${finish} />`;
  return html`<${Study} deck=${deck} mode="learn" bar=${bar} onOptions=${options}>${body}<//>`;
}

function Setup({ cfg, n, onStart, onOptions }) {
  const [goal, setGoal] = useState(cfg.goal);
  return html`<div class="stack" style="max-width:560px;width:100%;margin:auto;gap:20px">
    <div><h1>How do you want to study?</h1><p class="muted">Learn asks about ${plural(n, 'term')} in short rounds and brings back the ones you miss.</p></div>
    <div class="stack" role="radiogroup" aria-label="Goal">${Object.entries(GOALS).map(([k, g]) => html`<button type="button" class=${`goal ${goal === k ? 'on' : ''}`} role="radio" aria-checked=${goal === k} onClick=${() => setGoal(k)}><b>${g.label}</b><span>${g.note}</span></button>`)}</div>
    <div class="row spread"><${Btn} kind="ghost" icon="settings" onClick=${onOptions}>More options<//><${Btn} kind="primary big" onClick=${() => onStart(goal)}>Start<//></div></div>`;
}

function LearnQuestion({ q, get, cfg, pool, streak, setStreak, onDone }) {
  useStore();
  const card = get(q.cardId);
  const [given, setGiven] = useState(q.type === 'select' ? [] : undefined);
  const [mark, setMark] = useState(null);
  const [text, setText] = useState('');
  const [retype, setRetype] = useState(false);
  const [re, setRe] = useState('');
  const [flipped, setFlipped] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const input = useRef();
  const next = useRef();
  const before = useRef(null);
  const hadStreak = useRef(streak);
  const timer = useRef(0);
  const finished = useRef(false);
  const praise = useMemo(() => PRAISE[Math.floor(Math.random() * PRAISE.length)], []);
  const letters = useMemo(() => (q.type === 'written' || q.type === 'spell' ? letterKeys(pool, q.answerSide) : []), []);
  const lang = setOfCard(card.id);

  useEffect(() => {
    if (q.type === 'spell') speakCard(card, q.answerSide, lang);
    else if (cfg.tts) speakCard(card, q.promptSide, lang);
    if (q.type === 'written' || q.type === 'spell') input.current?.focus({ preventScroll: true });
    return () => (clearTimeout(timer.current), stopSpeaking());
  }, []);

  const move = () => {
    if (finished.current) return;
    finished.current = true;
    clearTimeout(timer.current);
    onDone({ id: card.id, ok: mark?.ok || before.current?.fixed });
  };
  const settle = (value, m, skip = false) => {
    if (mark) return;
    const p = prog(card.id);
    before.current = { p, fixed: false };
    setGiven(value);
    setMark(m);
    setSkipped(skip);
    recordAnswer(card.id, m.ok, { ln: advance(p.ln, m.ok, cfg.goal) });
    setStreak(m.ok ? streak + 1 : 0);
    blip(m.ok ? 'good' : 'bad');
    document.activeElement?.blur?.();
    if (cfg.tts) speakCard(card, q.answerSide, lang);
    if (!m.ok && cfg.retype && ['written', 'spell'].includes(q.type)) setRetype(true);
  };
  // Right answers move on by themselves; close matches wait so the difference can be read.
  useEffect(() => {
    if (!mark) return;
    if (mark.ok && !mark.kind) timer.current = setTimeout(move, 1100);
    else if (mark.ok && mark.kind === 'exact') timer.current = setTimeout(move, 1100);
    else if (!retype) next.current?.focus({ preventScroll: true });
    return () => clearTimeout(timer.current);
  }, [mark]);

  const answer = (v) => {
    if (mark) return;
    if (q.type === 'select') return setGiven(v);
    settle(v, markAnswer(q, v, get, { one: cfg.one, pool }));
  };
  const submitText = (e) => {
    e?.preventDefault();
    if (!mark && text.trim()) settle(text, markAnswer(q, text, get, { one: cfg.one, pool }));
  };
  const giveUp = () => settle(undefined, { ok: false, kind: null }, true);
  const wasRight = () => {
    overrideAnswer(card.id, before.current.p, { ln: advance(before.current.p.ln, true, cfg.goal) });
    before.current.fixed = true;
    setStreak(hadStreak.current + 1);
    finished.current = true;
    onDone({ id: card.id, ok: true });
  };
  const wasWrong = () => {
    clearTimeout(timer.current);
    editProg(card.id, { ...before.current.p, w: before.current.p.w + 1, run: 0, miss: true, ln: 0 }, true);
    setStreak(0);
    finished.current = true;
    onDone({ id: card.id, ok: false });
  };
  const right = textOf(card, q.answerSide);
  const reOk = !retype || markAnswer({ ...q, type: 'spell' }, re, get, {}).ok;
  const cont = () => (mark && reOk ? move() : false);

  const pick = (n) => () => {
    if (mark) return cont();
    if (q.type === 'mc' && q.options[n]) return answer(n);
    if (q.type === 'tf' && n < 2) return answer(n === 0);
    if (q.type === 'select' && q.options[n]) return setGiven(given.includes(n) ? given.filter((x) => x !== n) : [...given, n]);
    if (q.type === 'flash' && flipped && n < 2) return settle(n === 1, { ok: n === 1, kind: null });
    return false;
  };
  useKeys({
    1: pick(0), 2: pick(1), 3: pick(2), 4: pick(3), 5: pick(4), 6: pick(5), 7: pick(6), 8: pick(7), 9: pick(8),
    Enter: () => (mark ? cont() : q.type === 'select' && given.length ? settle(given, markAnswer(q, given, get)) : false),
    ' ': () => (mark ? cont() : q.type === 'flash' ? setFlipped(!flipped) : false),
  });

  const typed = q.type === 'written' || q.type === 'spell';
  const label = q.type === 'spell' ? 'Spelling' : q.promptSide === 'term' ? 'Term' : 'Definition';
  let ask = askText(q);
  let tone = '';
  if (mark) {
    if (mark.ok) [ask, tone] = [kindNote(mark.kind) || praise, 'good'];
    else [ask, tone] = [skipped ? 'Give this one a try later.' : 'Not quite. You’re still learning this one.', skipped ? 'gold' : 'bad'];
  }
  return html`<section class="q">
    <div class="q-head"><span class="row" style="gap:4px">${label}${q.type !== 'spell' && html`<${SpeakBtn} card=${card} side=${q.promptSide} size="18" />`}</span><span class="row" style="gap:4px">${streak >= 5 && html`<span class="streak-pop"><${Icon} n="flame" size="18" />${streak} in a row</span>`}<${StarBtn} id=${card.id} /></span></div>
    <div class="q-prompt">${q.type === 'spell' ? html`<div class="stack" style="justify-items:center;gap:8px"><${Btn} icon="volume-2" kind="big" onClick=${() => (speakCard(card, q.answerSide, lang), input.current?.focus())}>Play it again<//>${!canSpeak() && !card.termAudio && html`<p class="muted small">This browser can’t speak, so here’s the ${q.promptSide === 'term' ? 'term' : 'definition'} instead.</p>`}<${Side} card=${card} side=${q.promptSide} /></div>` : html`<${Side} card=${card} side=${q.promptSide} />`}</div>
    ${q.type === 'tf' && html`<div class="q-ask">${q.answerSide === 'term' ? 'Term' : 'Definition'}</div><${Statement} q=${q} get=${get} />`}
    ${q.type === 'flash' && flipped && html`<div class="reveal good"><${Side} card=${card} side=${q.answerSide} noPoint /></div>`}
    <p class=${`q-ask ${tone}`} role="status">${ask}</p>
    ${!typed && q.type !== 'flash' && html`<${Answer} q=${q} get=${get} given=${given} mark=${mark} onAnswer=${answer} numbers=${!isPhone()} />`}
    ${mark && !mark.ok && q.type === 'tf' && !q.truth && html`<div class="reveal good"><${Icon} n="check" /><${Side} card=${card} side=${q.answerSide} noPoint /></div>`}
    ${q.type === 'flash' && !mark && (flipped
      ? html`<div class="row"><${Btn} cls="grow" onClick=${() => settle(false, { ok: false, kind: null })}>Still learning<//><${Btn} kind="primary" cls="grow" onClick=${() => settle(true, { ok: true, kind: null })}>Know<//></div>`
      : html`<${Btn} kind="primary" onClick=${() => setFlipped(true)}>Show the ${other(q.promptSide) === 'def' ? 'definition' : 'term'}<//>`)}
    ${typed && !mark && html`<form class="stack" style="gap:10px" onSubmit=${submitText}><div class="answer-row"><input class="input" ref=${input} value=${text} onInput=${(e) => setText(e.target.value)} placeholder="Type the answer" aria-label="Your answer" autocomplete="off" autocapitalize="off" autocorrect=${false} spellcheck=${false} enterkeyhint="done" lang=${q.answerSide === 'term' ? lang?.termLang : lang?.defLang} /><${Btn} kind="primary" type="submit" disabled=${!text.trim()}>Answer<//></div><${Letters} list=${letters} target=${input} /></form>`}
    ${typed && mark && html`<div class="stack" style="gap:10px">
      ${!skipped && !(mark.ok && (!mark.kind || mark.kind === 'exact')) && html`<div class=${`reveal ${mark.ok ? 'good' : 'bad'}`}><${Icon} n=${mark.ok ? 'check' : 'x'} /><span class="rich">${given}</span></div>`}
      ${!mark.ok && html`<p class="q-ask">Correct answer</p>`}
      ${mark.ok && mark.kind && mark.kind !== 'exact' && html`<p class="q-ask">Your card says</p>`}
      <div class="reveal good"><${Icon} n="check" /><${Side} card=${card} side=${q.answerSide} noPoint /></div>
      ${retype && !mark.ok && html`<label class="field"><span>Type the correct answer to continue</span><input class="input" autofocus ref=${(el) => el && !el.dataset.f && ((el.dataset.f = 1), el.focus({ preventScroll: true }))} value=${re} onInput=${(e) => setRe(e.target.value)} onKeyDown=${(e) => e.key === 'Enter' && reOk && move()} placeholder=${right} autocomplete="off" autocapitalize="off" autocorrect=${false} spellcheck=${false} /></label>`}
    </div>`}
    ${q.type === 'select' && !mark && html`<div class="row" style="justify-content:flex-end"><${Btn} kind="primary" disabled=${!given.length} onClick=${() => settle(given, markAnswer(q, given, get))}>Check<//></div>`}
    ${!mark && q.type !== 'flash' && html`<div style="text-align:center"><button type="button" class="linkish" onClick=${giveUp}>Don’t know?</button></div>`}
    ${mark && typed && !skipped && !mark.ok && html`<div style="text-align:center"><button type="button" class="linkish" onClick=${wasRight}>I was correct</button></div>`}
    ${mark?.ok && ['typo', 'meaning', 'accent'].includes(mark.kind) && html`<div style="text-align:center"><button type="button" class="linkish" onClick=${wasWrong}>Count it as wrong</button></div>`}
  </section>
  ${mark && (!mark.ok || (mark.kind && mark.kind !== 'exact')) && html`<div class="next-bar"><span>${isPhone() ? '' : 'Press any number, Space or Enter to continue'}</span><button type="button" class="btn primary big" ref=${next} data-keys disabled=${!reOk} onClick=${move}>Continue</button></div>`}`;
}

function Checkpoint({ round, get, done, total, share, onNext }) {
  const right = round.log.filter((x) => x.ok).length;
  useKeys({ any: (e) => (e.key === 'Enter' || e.key === ' ' ? onNext() : false) });
  return html`<div class="stack">
    <div class="card stack" style="padding:24px"><h1>${right === round.log.length ? 'Perfect round! Keep it going.' : right >= round.log.length / 2 ? 'Good progress. Keep going!' : 'Tough round. These will come back.'}</h1>
      <div class="row spread"><b>${Math.round(share * 100)}% complete</b><span class="muted">${done} of ${total} mastered</span></div><div class="bar" aria-hidden="true"><i style=${`width:${share * 100}%`}></i></div></div>
    <section class="terms"><h2>Terms from this round</h2>${round.log.map((x) => html`<div class="row" style="flex-wrap:nowrap;gap:8px"><span class=${`pill ${x.ok ? 'good' : 'bad'}`} aria-label=${x.ok ? 'Right' : 'Missed'}><${Icon} n=${x.ok ? 'check' : 'x'} size="16" /></span><div class="grow"><${TermRow} card=${get(x.id)} /></div></div>`)}</section>
  </div><div class="next-bar"><span>${isPhone() ? '' : 'Press Enter to continue'}</span><${Btn} kind="primary big" onClick=${onNext}>Continue<//></div>`;
}

function Finished({ deck, cards, best, onRestart, onHarder }) {
  useEffect(() => {
    confetti();
    blip('win');
  }, []);
  return html`<div class="over" style="gap:20px"><h1>You’ve learned all ${plural(cards.length, 'term')}!</h1>
    ${best >= 5 && html`<span class="streak-pop"><${Icon} n="flame" />Best streak: ${best} right in a row</span>`}
    <div class="next-steps" style="width:100%">
      ${onHarder && html`<button type="button" class="step" onClick=${onHarder}><${Icon} n="graduation-cap" /><span><b>Memorize it all</b><small>Go again, typing the answers from memory</small></span></button>`}
      <a href=${`${deck.path}/test`}><${Icon} n="clipboard-check" /><span><b>Take a practice test</b><small>See how ready you are</small></span></a>
      <a href=${`${deck.path}/review`}><${Icon} n="calendar-clock" /><span><b>Keep it fresh with spaced review</b><small>A few minutes a day so you don’t forget</small></span></a>
      <button type="button" class="step" onClick=${onRestart}><${Icon} n="rotate-ccw" /><span><b>Restart Learn</b><small>Start these terms again from the beginning</small></span></button>
      <a href=${deck.path}><${Icon} n="arrow-left" /><span><b>Back to ${deck.title}</b></span></a>
    </div></div>`;
}

function Options({ cfg, deck, onClose, onRestart }) {
  const [c, setC] = useState(cfg);
  const [g, setG] = useState(settings().grading);
  const stars = starredOf(deck.cards.filter(isComplete)).length;
  const set = (p) => setC({ ...c, ...p });
  const type = (k, v) => {
    const types = { ...c.types, [k]: v };
    // Select all that apply builds on multiple choice.
    if (k === 'mc' && !v) types.select = false;
    if (k === 'select' && v) types.mc = true;
    if (!Object.values(types).some(Boolean)) return toast('Keep at least one question type on.');
    set({ types });
  };
  const done = () => {
    if (g !== settings().grading) setSetting({ grading: g });
    onClose(JSON.stringify(c) === JSON.stringify(cfg) ? null : c);
  };
  const T = (k, label, note) => html`<${Toggle} label=${label} note=${note} on=${c.types[k]} onChange=${(v) => type(k, v)} />`;
  return html`<${Modal} title="Options" onClose=${done} foot=${html`<${Btn} kind="primary" onClick=${done}>Done<//>`}>
    <${Select} inline label="Goal" value=${c.goal} options=${Object.entries(GOALS).map(([k, v]) => [k, v.label])} onChange=${(v) => set({ goal: v })} />
    <${Select} inline label="Answer with" value=${c.answerWith} options=${[['term', 'Term'], ['def', 'Definition'], ['both', 'Both']]} onChange=${(v) => set({ answerWith: v })} />
    <${Toggle} label="Study starred terms only" note=${stars ? plural(stars, 'starred term') : 'Star some terms first'} on=${c.star && stars > 0} disabled=${!stars} onChange=${(v) => set({ star: v })} />
    <${Toggle} label="Shuffle terms" on=${c.shuffle} onChange=${(v) => set({ shuffle: v })} />
    <${Toggle} label="Read questions aloud" on=${c.tts} onChange=${(v) => set({ tts: v })} />
    <hr /><h3>Question types</h3>
    ${T('mc', 'Multiple choice')}${T('written', 'Written')}${T('tf', 'True / False')}${T('flash', 'Flashcards')}
    ${T('spell', 'Spelling', 'Hear a term and type it')}${T('select', 'Select all that apply', 'For definitions that are lists')}
    <hr /><h3>Grading</h3>
    <${GradeSelect} value=${g} onChange=${setG} />
    <${Toggle} label="Retype correct answers" note="After a wrong written answer, type the right one" on=${c.retype} onChange=${(v) => set({ retype: v })} />
    <${Toggle} label="Require one answer only" note="For cards like “big, large”, either one counts" on=${c.one} onChange=${(v) => set({ one: v })} />
    <hr /><div><${Btn} icon="rotate-ccw" onClick=${onRestart}>Restart Learn<//></div><//>`;
}
export const GRADES = [['auto', 'Automatic'], ['smart', 'Smart: accepts your own words'], ['moderate', 'Moderate: allows small typos'], ['strict', 'Strict: exact spelling']];
export const GradeSelect = ({ value, onChange }) => html`<${Select} label="Written answers" value=${value} options=${GRADES} onChange=${onChange} />`;
