import { html, useState } from '../../vendor/preact.js';
import { db, settings, setSetting, activity, streak, bestStreak, counts, backup, restore, wipe, flush } from '../store.js';
import { Icon, IconBtn, Btn, Toggle, Select, Seg, toast, confirmBox } from '../ui.js';
import { plural, dayKey, parseDay } from '../text.js';
import { LANGS, langName, voicesFor, speak, canSpeak } from '../speech.js';
import { download, pickFile, isIOS, isInstalled } from '../dom.js';
import { GRADES } from '../modes/learn.js';
import { applyTheme } from '../app.js';

const sum = (a) => a.reduce((n, x) => n + x, 0);

function badges() {
  const { days } = activity();
  const best = bestStreak();
  const all = Object.values(days);
  const answers = sum(all.map((d) => d.n));
  const top = Math.max(0, ...all.map((d) => d.n));
  const hours = all.flatMap((d) => d.hours || []);
  const mastered = sum([...db.sets.values()].map((s) => counts(s.cards).mastered));
  const tests = [...db.tests.values()];
  return [
    ['🌱', 'First steps', 'Study on 1 day', all.length >= 1],
    ['🔥', '3-day streak', 'Study 3 days in a row', best >= 3],
    ['⚡', '7-day streak', 'Study 7 days in a row', best >= 7],
    ['🌟', '30-day streak', 'Study 30 days in a row', best >= 30],
    ['🏔️', '100-day streak', 'Study 100 days in a row', best >= 100],
    ['💯', '100 answers', 'Answer 100 questions', answers >= 100],
    ['🚀', '1,000 answers', 'Answer 1,000 questions', answers >= 1000],
    ['🏃', 'Big day', '150 answers in one day', top >= 150],
    ['🧠', '50 mastered', 'Master 50 terms', mastered >= 50],
    ['🎓', '250 mastered', 'Master 250 terms', mastered >= 250],
    ['📝', 'Test taker', 'Finish a practice test', tests.length > 0],
    ['🎯', 'Perfect score', '100% on a practice test', tests.some((t) => t.total >= 5 && t.score === t.total)],
    ['🌅', 'Early bird', 'Study before 7 am', hours.some((h) => h >= 4 && h < 7)],
    ['🦉', 'Night owl', 'Study after 10 pm', hours.some((h) => h >= 22 || h < 3)],
  ];
}

export function ProgressPage() {
  const { days } = activity();
  const now = new Date();
  const [at, setAt] = useState([now.getFullYear(), now.getMonth()]);
  const first = new Date(at[0], at[1], 1);
  const len = new Date(at[0], at[1] + 1, 0).getDate();
  const names = Array.from({ length: 7 }, (_, i) => new Date(2023, 0, 1 + i).toLocaleDateString(undefined, { weekday: 'narrow' }));
  const shift = (n) => {
    const d = new Date(at[0], at[1] + n, 1);
    setAt([d.getFullYear(), d.getMonth()]);
  };
  const run = streak();
  const cards = [...db.sets.values()].flatMap((s) => s.cards);
  const n = counts(cards);
  const week = sum(Object.entries(days).filter(([k]) => (now - parseDay(k)) / 86400000 < 7).map(([, d]) => d.n));
  const list = badges();
  const got = list.filter((b) => b[3]).length;
  const Stat = ({ v, l, icon }) => html`<div class="card" style="display:grid;gap:4px"><span class="row" style="gap:6px;color:var(--muted)"><${Icon} n=${icon} size="18" /><small>${l}</small></span><strong style="font-size:1.6rem;line-height:1.1">${v}</strong></div>`;
  return html`<div class="page">
    <h1>Your progress</h1>
    <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">
      <${Stat} icon="flame" l="Current streak" v=${plural(run, 'day')} /><${Stat} icon="trophy" l="Longest streak" v=${plural(bestStreak(), 'day')} />
      <${Stat} icon="zap" l="Answers in the last 7 days" v=${week.toLocaleString()} /><${Stat} icon="graduation-cap" l="Terms mastered" v=${`${n.mastered} / ${cards.length}`} />
    </div>
    ${run > 0 && !days[dayKey()] && html`<p class="note gold">You haven’t studied yet today. One answer keeps your streak going.</p>`}
    <section class="card stack"><div class="row spread"><${IconBtn} n="chevron-left" label="Previous month" onClick=${() => shift(-1)} /><h2>${first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2><${IconBtn} n="chevron-right" label="Next month" disabled=${at[0] === now.getFullYear() && at[1] === now.getMonth()} onClick=${() => shift(1)} /></div>
      <div class="month">${names.map((x) => html`<i>${x}</i>`)}${Array.from({ length: first.getDay() }, () => html`<span></span>`)}${Array.from({ length: len }, (_, i) => {
        const k = dayKey(new Date(at[0], at[1], i + 1));
        return html`<span class=${`${days[k] ? 'hit' : ''} ${k === dayKey() ? 'today' : ''}`} title=${days[k] ? plural(days[k].n, 'answer') : ''}>${i + 1}${days[k] ? html`<span class="vh">studied</span>` : ''}</span>`;
      })}</div></section>
    <section class="stack"><div class="head"><h2>Badges</h2><span class="muted">${got} of ${list.length}</span></div><div class="badges">${list.map(([e, name, how, on]) => html`<div class=${`badge ${on ? '' : 'off'}`}><i aria-hidden="true">${e}</i><span>${name}</span><small>${on ? 'Earned' : how}</small></div>`)}</div></section>
  </div>`;
}

const FACES = ['🦉', '🐼', '🦊', '🐸', '🐙', '🦄', '🐯', '🐧', '🐝', '🦖', '🐳', '🐢', '🌵', '🍄', '⚽', '🎧', '🚀', '⭐'];

export function SettingsPage() {
  const s = settings();
  const [lang, setLang] = useState('en');
  const voices = canSpeak() ? voicesFor(lang) : [];
  const set = (p) => setSetting(p);
  const save = async () => {
    await flush();
    download(`suizlet-backup-${dayKey()}.json`, JSON.stringify(backup()), 'application/json');
    set({ lastBackup: Date.now() });
  };
  const open = async () => {
    const [f] = await pickFile('.json,application/json');
    if (!f) return;
    try {
      const n = restore(JSON.parse(await f.text()));
      applyTheme();
      toast(`${plural(n, 'set')} restored`);
    } catch (e) {
      toast(e instanceof SyntaxError ? 'That file isn’t a SUIZLET backup.' : e.message);
    }
  };
  const erase = async () => {
    if (!(await confirmBox({ title: 'Delete everything?', body: 'Every set, folder, test, note and streak on this device will be deleted. Without a backup, they can’t be brought back.', ok: 'Delete everything', danger: true }))) return;
    await wipe();
    applyTheme();
    toast('Everything was deleted');
  };
  return html`<div class="page narrow">
    <h1>Settings</h1>
    <section class="card stack"><h2>You</h2><label class="field"><span>Name</span><input class="input" value=${s.name} maxlength="40" autocomplete="given-name" placeholder="What should SUIZLET call you?" onChange=${(e) => set({ name: e.target.value.trim() })} /></label>
      <div class="faces" role="radiogroup" aria-label="Profile picture">${FACES.map((f) => html`<button type="button" role="radio" aria-checked=${s.avatar === f} aria-label=${`Picture ${f}`} class=${s.avatar === f ? 'on' : ''} onClick=${() => set({ avatar: f })}>${f}</button>`)}</div></section>
    <section class="card stack"><h2>Look and sound</h2>
      <div class="row spread"><b style="font-weight:600">Theme</b><${Seg} label="Theme" value=${s.theme} options=${[['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']]} onChange=${(v) => (set({ theme: v }), applyTheme())} /></div>
      <${Toggle} label="Sound effects" on=${s.sounds} onChange=${(v) => set({ sounds: v })} />
      ${canSpeak() && html`<${Select} inline label="Reading speed" value=${s.rate} options=${[[0.6, 'Slow'], [0.8, 'A little slow'], [1, 'Normal'], [1.2, 'Fast']]} onChange=${(v) => (set({ rate: Number(v) }), speak('This is how fast I will read.', 'en'))} />
        <${Select} inline label="Choose a voice for" value=${lang} options=${LANGS.filter(([c]) => c !== 'math' && c !== 'chem')} onChange=${setLang} />
        ${voices.length ? html`<${Select} inline label="Voice" value=${s.voices[lang] || ''} options=${[['', 'Automatic'], ...voices.map((v) => [v.voiceURI, v.name])]} onChange=${(v) => (set({ voices: { ...s.voices, [lang]: v } }), speak(langName(lang), lang))} />` : html`<p class="muted small">This device has no ${langName(lang)} voice. You can usually add one in its accessibility or language settings.</p>`}`}</section>
    <section class="card stack"><h2>Studying</h2>
      <${Select} inline label="Grading typed answers" value=${s.grading} options=${GRADES} onChange=${(v) => set({ grading: v })} />
      <p class="muted small">Automatic accepts answers in your own words when both sides are in one language, and checks spelling more closely for vocabulary in two languages.</p>
      <${Select} inline label="New spaced review cards a day" value=${s.newPerDay} options=${[5, 10, 15, 20, 30, 50, 100, 9999].map((x) => [x, x === 9999 ? 'No limit' : x])} onChange=${(v) => set({ newPerDay: Number(v) })} /></section>
    <section class="card stack"><h2>Your data</h2>
      <p>Everything is stored in this browser, on this device. Nothing is sent anywhere, so nobody can recover it for you. Download a backup now and then, and use it to move to another device.</p>
      ${isIOS() && !isInstalled() && html`<p class="note gold">Safari can clear a site’s data if you don’t open it for about a week. Adding SUIZLET to your Home Screen (Share, then “Add to Home Screen”) makes that much less likely. The Home Screen app may start empty, so move your sets with a backup.</p>`}
      <div class="row"><${Btn} kind="primary" icon="hard-drive-download" onClick=${save}>Download a backup<//><${Btn} icon="upload" onClick=${open}>Restore from a backup<//></div>
      <small class="muted">${plural(db.sets.size, 'set')} on this device. ${s.lastBackup ? `Last backup: ${new Date(s.lastBackup).toLocaleDateString()}.` : 'No backup yet.'}</small>
      <hr /><div><${Btn} icon="trash-2" onClick=${erase}>Delete everything<//></div></section>
    <p class="foot">SUIZLET is a personal study project. It isn’t made by, connected to or endorsed by Quizlet.</p>
  </div>`;
}
