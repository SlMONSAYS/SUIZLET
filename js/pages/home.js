import { html } from '../../vendor/preact.js';
import { db, settings, setsByRecent, lastUsed, counts, streak, activity, session, prog, getDeck, setSetting } from '../store.js';
import { Icon, IconBtn, LinkBtn, Bar } from '../ui.js';
import { plural, dayKey, daysUntil } from '../text.js';
import { isComplete } from '../questions.js';
import { modeName } from '../nav.js';
import { isIOS, isInstalled } from '../dom.js';
import { SAMPLES } from '../samples.js';

export const dueCount = (cards, now = Date.now()) => cards.filter((c) => { const s = prog(c.id).srs; return s?.reps && s.due <= now; }).length;
export const ago = (t) => {
  const d = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 86400000);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 30 ? `${d} days ago` : new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};
export const inDays = (n) => (n < 0 ? 'has passed' : n === 0 ? 'is today' : n === 1 ? 'is tomorrow' : `is in ${n} days`);

export function SetTile({ set }) {
  const n = counts(set.cards);
  const done = set.cards.length ? n.mastered / set.cards.length : 0;
  const due = dueCount(set.cards);
  return html`<a class="card" href=${`#/set/${set.id}`}>
    <h3>${set.title || 'Untitled set'}</h3>
    <div class="row"><span class="pill">${plural(set.cards.length, 'term')}</span>${due > 0 && html`<span class="pill gold">${due} due</span>`}</div>
    ${n.new < set.cards.length ? html`<${Bar} value=${done} label="Mastered" /><small class="muted">${n.mastered} of ${set.cards.length} mastered</small>` : html`<small class="muted">Not studied yet</small>`}
  </a>`;
}

export function WeekStrip() {
  const { days } = activity();
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
  return html`<div class="days">${Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const k = dayKey(d);
    return html`<span class=${`${days[k] ? 'hit' : ''} ${k === dayKey() ? 'today' : ''}`}>${d.toLocaleDateString(undefined, { weekday: 'narrow' })}<i>${days[k] ? html`<${Icon} n="flame" size="17" />` : d.getDate()}</i></span>`;
  })}</div>`;
}

export function Home() {
  const sets = setsByRecent();
  const name = settings().name;
  const played = [...db.sessions.entries()]
    .filter(([, s]) => s.at && s.mode)
    .map(([key, s]) => ({ s, deck: key.startsWith('folder:') ? getDeck('folder', key.slice(7)) : getDeck('set', key) }))
    .filter((x) => x.deck?.cards.length)
    .sort((a, b) => b.s.at - a.s.at)
    .slice(0, 2);
  const tests = sets.filter((s) => s.testDate && daysUntil(s.testDate) >= 0).sort((a, b) => a.testDate.localeCompare(b.testDate)).slice(0, 3);
  const due = sets.map((s) => ({ s, n: dueCount(s.cards) })).filter((x) => x.n).slice(0, 4);
  const run = streak();
  const today = activity().days[dayKey()]?.n || 0;

  return html`<div class="page">
    <h1 class="vh">Home</h1>
    ${isIOS() && !isInstalled() && !settings().hideInstall && html`<div class="note row" style="flex-wrap:nowrap;align-items:flex-start">
      <div class="grow"><b>Add SUIZLET to your Home Screen before you add sets.</b><br />Tap Share, then “Add to Home Screen”. It opens like an app, works offline, and Safari is much less likely to clear your sets.</div>
      <${IconBtn} n="x" label="Hide this tip" onClick=${() => setSetting({ hideInstall: true })} />
    </div>`}
    ${!sets.length && html`<section class="card stack" style="padding:28px 24px">
      <h2 style="font-size:1.5rem">${name ? `Hi ${name}, what` : 'What'} are you studying for?</h2>
      <p class="muted">Bring in your own terms, or start from a ready-made set. Everything stays on this device.</p>
      <div class="row"><${LinkBtn} kind="primary big" icon="clipboard-paste" href="#/import">Import my terms<//><${LinkBtn} kind="big" icon="plus" href="#/create">Type a set<//></div>
    </section>`}
    ${played.length > 0 && html`<section class="stack"><h2>Jump back in</h2><div class="grid">${played.map(({ s, deck }) => {
      const usable = deck.cards.filter(isComplete);
      const isLearn = s.mode === 'learn';
      const done = isLearn ? usable.filter((c) => prog(c.id).ln === 2).length : counts(usable).mastered;
      return html`<div class="card stack"><h3>${deck.title}</h3><${Bar} value=${usable.length ? done / usable.length : 0} label="Progress" /><small class="muted">${done} of ${usable.length} ${isLearn ? 'learned' : 'mastered'}</small><div><${LinkBtn} kind="primary" href=${`${deck.path}/${s.mode}`}>Continue ${modeName(s.mode)}<//></div></div>`;
    })}</div></section>`}
    ${tests.length > 0 && html`<section class="stack"><h2>Coming up</h2><div class="list">${tests.map((s) => {
      const d = daysUntil(s.testDate);
      const left = s.cards.length - counts(s.cards).mastered;
      const per = Math.ceil(left / Math.max(1, d));
      return html`<a class="item" href=${`#/set/${s.id}/learn`}><span class="glyph"><${Icon} n="calendar" /></span><span class="grow"><b>${s.title} test ${inDays(d)}</b><small>${left ? (d > 1 ? `${plural(left, 'term')} to go, about ${per} a day` : `${plural(left, 'term')} to go`) : 'Everything mastered. Nice.'}</small></span><${Icon} n="chevron-right" /></a>`;
    })}</div></section>`}
    ${due.length > 0 && html`<section class="stack"><h2>Due for review</h2><div class="list">${due.map(({ s, n }) => html`<a class="item" href=${`#/set/${s.id}/review`}><span class="glyph"><${Icon} n="calendar-clock" /></span><span class="grow"><b>${s.title}</b><small>${plural(n, 'card')} ready now</small></span><${Icon} n="chevron-right" /></a>`)}</div></section>`}
    ${sets.length > 0 && html`<section class="card stack"><div class="row spread"><h2>${run ? `${run}-day streak` : 'Start a streak today'}</h2><small class="muted">${today ? `${plural(today, 'answer')} today` : 'Answer one question to light up today'}</small></div><${WeekStrip} /></section>
    <section class="stack"><div class="row spread"><h2>Recents</h2><a href="#/library">See all</a></div><div class="grid">${sets.slice(0, 6).map((s) => html`<${SetTile} key=${s.id} set=${s} />`)}</div></section>`}
    <section class="stack"><div class="row spread"><h2>Ready-made sets</h2><a href="#/explore">See all</a></div><div class="grid">${SAMPLES.slice(0, 3).map((s, i) => html`<${SampleTile} s=${s} i=${i} />`)}</div></section>
    <footer class="foot">SUIZLET is a personal study tool. It is not made by, connected to or endorsed by Quizlet.</footer>
  </div>`;
}
export const SampleTile = ({ s, i }) => html`<a class="card" href=${`#/explore?open=${i}`}><h3>${s.title}</h3><div class="row"><span class="pill">${plural(s.cards.length, 'term')}</span><small class="muted">${s.topic}</small></div><small class="muted">${s.description}</small></a>`;
export { lastUsed };
