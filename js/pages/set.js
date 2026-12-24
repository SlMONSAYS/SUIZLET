import { html, useState, useEffect, useMemo } from '../../vendor/preact.js';
import { db, getDeck, putSet, deleteSet, copyOf, status, counts, prog, editProg, resetProgress, makeSet, save, setsByRecent } from '../store.js';
import { Icon, IconBtn, Btn, LinkBtn, Menu, Modal, Side, SpeakBtn, StarBtn, Select, Seg, Diagram, Empty, toast, openModal, confirmBox } from '../ui.js';
import { plural, daysUntil } from '../text.js';
import { go, parseRoute } from '../nav.js';
import { copyText, download, fileName, shareLink } from '../dom.js';
import { FolderPicker, ModeTiles } from './library.js';
import { dueCount, inDays } from './home.js';
import { FlashDeck } from '../modes/flashcards.js';
import { QuickEdit } from './editor.js';

const GROUPS = [
  ['learning', 'Still learning', 'You’ve started these. Keep going.'],
  ['new', 'Not studied', 'You haven’t answered these yet.'],
  ['mastered', 'Mastered', 'You’ve been getting these right.'],
];

export function TermRow({ card, onEdit }) {
  return html`<div class="term" id=${`t-${card.id}`}>
    <${Side} card=${card} side="term" /><${Side} card=${card} side="def" noPoint />
    <div class="tools"><${StarBtn} id=${card.id} /><${SpeakBtn} card=${card} side="term" />${onEdit && html`<${IconBtn} n="pencil" size="18" label="Edit this term" onClick=${() => onEdit(card)} />`}</div>
  </div>`;
}

export function SetPage({ id }) {
  const set = db.sets.get(id);
  const deck = getDeck('set', id);
  const [sort, setSort] = useState('stats');
  const [only, setOnly] = useState('all');
  const [limit, setLimit] = useState(120);
  const [point, setPoint] = useState(null);
  const target = parseRoute().q.get('card');
  useEffect(() => {
    if (!target) return;
    setLimit(1e6);
    const t = setTimeout(() => document.getElementById(`t-${target}`)?.scrollIntoView({ block: 'center' }), 80);
    return () => clearTimeout(t);
  }, [target]);
  const stars = set.cards.filter((c) => prog(c.id).star).length;
  const n = counts(set.cards);
  const pool = only === 'star' ? set.cards.filter((c) => prog(c.id).star) : set.cards;
  const edit = (card) => openModal((done) => html`<${QuickEdit} set=${set} card=${card} onClose=${() => done()} />`);
  const starAll = (cards, on) => {
    cards.forEach((c) => editProg(c.id, { star: on }, true));
    putSet(set, { touch: false });
  };
  const dup = (title) => {
    const c = putSet(copyOf(set, title));
    go(`/set/${c.id}`);
    toast('Copy created');
  };
  const remove = async () => {
    if (!(await confirmBox({ title: `Delete “${set.title || 'Untitled set'}”?`, body: 'This removes the set and its study progress from this device.', ok: 'Delete', danger: true }))) return;
    go('/library');
    const undo = deleteSet(id);
    toast('Set deleted', { action: 'Undo', onAction: undo });
  };
  const show = (View, props) => openModal((done) => html`<${View} set=${set} ...${props} onClose=${() => done()} />`);

  if (!set.cards.length)
    return html`<div class="page"><h1>${set.title || 'Untitled set'}</h1><${Empty} icon="layers" title="This set has no terms yet"><div class="row"><${LinkBtn} kind="primary" href=${`#/set/${id}/edit`}>Add terms<//><${LinkBtn} href=${`#/import?into=${id}`}>Import terms<//></div><//></div>`;

  const row = (c) => html`<${TermRow} key=${c.id} card=${c} onEdit=${edit} />`;
  let left = limit;
  const cut = (l) => { const x = l.slice(0, Math.max(0, left)); left -= l.length; return x; };
  let list;
  if (sort === 'stats')
    list = GROUPS.map(([k, label, note]) => {
      const cs = pool.filter((c) => status(c.id) === k);
      const vis = cut(cs);
      const allStar = cs.every((c) => prog(c.id).star);
      return vis.length > 0 && html`<div class="row spread" key=${`h-${k}`} style="margin-top:14px"><div><h3 style=${`color:var(--${k === 'learning' ? 'gold' : k === 'mastered' ? 'good' : 'muted'})`}>${label} (${cs.length})</h3><small class="muted">${note}</small></div><button type="button" class="linkish" onClick=${() => starAll(cs, !allStar)}>${allStar ? 'Unstar' : 'Star'} these ${cs.length}</button></div>${vis.map(row)}`;
    });
  else {
    const cs = sort === 'az' ? pool.slice().sort((a, b) => a.term.localeCompare(b.term, undefined, { numeric: true })) : pool;
    list = cut(cs).map(row);
  }
  return html`<div class="page">
    <div class="stack"><div class="head"><h1 class="grow">${set.title || 'Untitled set'}</h1><div class="row" style="flex-wrap:nowrap">
      <${Btn} icon="folder-plus" onClick=${() => show(({ onClose }) => html`<${FolderPicker} setId=${id} onClose=${onClose} />`)}>Save<//>
      <${IconBtn} cls="box" n="share-2" label="Share" onClick=${() => show(ShareBox)} />
      <${Menu} cls="boxed" label="More set options" items=${[
        { icon: 'pencil', label: 'Edit', run: () => go(`/set/${id}/edit`) },
        { icon: 'clipboard-paste', label: 'Import more terms', run: () => go(`/import?into=${id}`) },
        { icon: 'copy', label: 'Make a copy', run: () => dup() },
        { icon: 'calendar', label: set.testDate ? 'Change test date' : 'Set a test date', run: () => show(DateBox) },
        '-',
        { icon: 'printer', label: 'Print', run: () => go(`/set/${id}/print`) },
        { icon: 'merge', label: 'Combine with other sets', run: () => show(CombineBox) },
        { icon: 'upload', label: 'Export', run: () => show(ExportBox) },
        { icon: 'message-circle', label: 'Practice with an AI chat', run: () => show(AiBox) },
        '-',
        { icon: 'rotate-ccw', label: 'Reset progress', run: async () => { if (await confirmBox({ title: 'Reset your progress?', body: 'Every term goes back to “Not studied”, and spaced review starts over. Stars are kept.', ok: 'Reset' })) resetProgress(set.cards); } },
        { icon: 'trash-2', label: 'Delete', danger: true, run: remove },
      ]} /></div></div>
      ${set.testDate && daysUntil(set.testDate) >= 0 && html`<button type="button" class="note row" style="border:0;text-align:left;color:inherit" onClick=${() => show(DateBox)}><${Icon} n="calendar" /><span class="grow">Your test <b>${inDays(daysUntil(set.testDate))}</b>. ${set.cards.length - n.mastered ? `${plural(set.cards.length - n.mastered, 'term')} left to master.` : 'Every term is mastered.'}</span></button>`}
      <${ModeTiles} path=${`#/set/${id}`} due=${dueCount(set.cards)} />
    </div>
    <${FlashDeck} deck=${deck} onEdit=${edit} />
    ${set.description && html`<p class="rich">${set.description}</p>`}
    ${set.diagram && html`<section class="stack"><h2>Diagram</h2><div><${Diagram} set=${set} active=${point} onPick=${(cid) => { setPoint(cid); setLimit(1e6); setTimeout(() => document.getElementById(`t-${cid}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 30); }} /></div></section>`}
    <section class="terms">
      <div class="head"><h2>Terms in this set (${set.cards.length})</h2><div style="width:170px"><${Select} label="" value=${sort} onChange=${setSort} options=${[['stats', 'Your stats'], ['original', 'Original'], ['az', 'Alphabetical']]} /></div></div>
      ${stars > 0 && html`<div><${Seg} label="Show" value=${only} onChange=${setOnly} options=${[['all', 'Show all'], ['star', `Starred (${stars})`]]} /></div>`}
      ${list}
      ${only === 'star' && !stars && html`<p class="muted">No starred terms.</p>`}
      ${pool.length > limit && html`<${Btn} onClick=${() => setLimit(1e6)}>Show all ${pool.length} terms<//>`}
      <div class="row" style="justify-content:center;margin-top:12px"><${LinkBtn} kind="primary big" href=${`#/set/${id}/edit`}>Add or remove terms<//></div>
    </section>
  </div>`;
}

function DateBox({ set, onClose }) {
  const [v, setV] = useState(set.testDate || '');
  const done = (d) => {
    if (d) set.testDate = d;
    else delete set.testDate;
    putSet(set, { touch: false });
    onClose();
  };
  return html`<${Modal} title="When is your test?" onClose=${onClose} foot=${html`${set.testDate && html`<${Btn} onClick=${() => done('')}>Remove date<//>`}<${Btn} kind="primary" disabled=${!v} onClick=${() => done(v)}>Save<//>`}>
    <label class="field"><span>Test date</span><input class="input" type="date" value=${v} onInput=${(e) => setV(e.target.value)} /></label>
    <p class="muted">Your home page will count down and tell you how many terms to learn each day.</p><//>`;
}

function ShareBox({ set, onClose }) {
  const [url, setUrl] = useState('');
  useEffect(() => { shareLink(set).then(setUrl, () => setUrl('error')); }, []);
  const media = set.diagram || set.cards.some((c) => c.image || c.termImage || c.termAudio || c.defAudio);
  const long = url.length > 8000;
  return html`<${Modal} title="Share this set" onClose=${onClose}>
    <p>The whole set is packed inside the link, so nothing is uploaded. Whoever opens it gets their own copy.</p>
    ${media && html`<p class="note gold">Images and recordings don’t fit in a link. To send those, use Export and choose the SUIZLET file.</p>`}
    ${long && html`<p class="note gold">This set makes a very long link (${plural(url.length, 'character')}). Some messaging apps cut long links short, so sending the SUIZLET file from Export is safer.</p>`}
    <input class="input" readonly value=${url} aria-label="Share link" onFocus=${(e) => e.target.select()} />
    <div class="row"><${Btn} kind="primary" icon="link" disabled=${!url} onClick=${async () => toast((await copyText(url)) ? 'Link copied' : 'Copying was blocked. Select the link and copy it by hand.')}>Copy link<//>
    ${navigator.share && html`<${Btn} icon="share-2" disabled=${!url} onClick=${() => navigator.share({ title: set.title, url }).catch(() => {})}>Send…<//>`}</div><//>`;
}

const csv = (s) => (/[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
function ExportBox({ set, onClose }) {
  const [a, setA] = useState('tab');
  const [b, setB] = useState('line');
  const [ca, setCa] = useState(' - ');
  const [cb, setCb] = useState('\\n\\n');
  const [az, setAz] = useState(false);
  const un = (s) => s.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
  const A = { tab: '\t', comma: ',', custom: un(ca) }[a];
  const B = { line: '\n', semi: ';', custom: un(cb) }[b];
  const cards = az ? set.cards.slice().sort((x, y) => x.term.localeCompare(y.term)) : set.cards;
  const text = cards.map((c) => c.term + A + c.def).join(B);
  const name = fileName(set.title);
  return html`<${Modal} title="Export" wide onClose=${onClose}>
    <div class="grid">
      <div class="stack"><${Select} label="Between term and definition" value=${a} onChange=${setA} options=${[['tab', 'Tab'], ['comma', 'Comma'], ['custom', 'Custom']]} />${a === 'custom' && html`<input class="input" aria-label="Custom separator between term and definition" value=${ca} onInput=${(e) => setCa(e.target.value)} />`}</div>
      <div class="stack"><${Select} label="Between rows" value=${b} onChange=${setB} options=${[['line', 'New line'], ['semi', 'Semicolon'], ['custom', 'Custom']]} />${b === 'custom' && html`<input class="input" aria-label="Custom separator between rows" value=${cb} onInput=${(e) => setCb(e.target.value)} />`}</div>
    </div>
    <label class="row"><input type="checkbox" checked=${az} onChange=${(e) => setAz(e.target.checked)} /> Alphabetical order</label>
    <textarea class="input" rows="7" readonly aria-label="Exported text" value=${text}></textarea>
    <div class="row"><${Btn} kind="primary" icon="copy" onClick=${async () => toast((await copyText(text)) ? 'Copied' : 'Copying was blocked. Select the text and copy it by hand.')}>Copy text<//>
      <${Btn} icon="download" onClick=${() => download(`${name}.csv`, `\ufeffTerm,Definition\r\n${cards.map((c) => `${csv(c.term)},${csv(c.def)}`).join('\r\n')}`, 'text/csv')}>Spreadsheet (CSV)<//>
      <${Btn} icon="download" onClick=${() => download(`${name} for Anki.txt`, `#separator:tab\n#html:true\n${cards.map((c) => [c.termRich || esc(c.term), c.defRich || esc(c.def)].join('\t')).join('\n')}`)}>Anki<//>
      <${Btn} icon="download" onClick=${() => download(`${name}.suizlet.json`, JSON.stringify({ app: 'suizlet', version: 1, sets: [set] }), 'application/json')}>SUIZLET file<//></div>
    <small class="muted">The SUIZLET file keeps images, recordings and formatting. Open it from Settings, under “Restore from a backup”.</small><//>`;
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\t/g, ' ').replace(/\n/g, '<br>');

function CombineBox({ set, onClose }) {
  const [sel, setSel] = useState([]);
  const [title, setTitle] = useState(`${set.title} (combined)`);
  const others = setsByRecent().filter((s) => s.id !== set.id && s.cards.length);
  const merge = () => {
    const all = [set, ...sel.map((id) => db.sets.get(id))];
    const c = makeSet({ title, termLang: set.termLang, defLang: set.defLang, diagram: set.diagram, cards: all.flatMap((s) => structuredClone(s.cards).map(({ point, ...x }) => ({ ...x, id: null, ...(s === set && point ? { point } : {}) }))) });
    putSet(c);
    onClose();
    go(`/set/${c.id}`);
    toast('Combined into a new set. The originals are unchanged.');
  };
  return html`<${Modal} title="Combine sets" onClose=${onClose} foot=${html`<${Btn} onClick=${onClose}>Cancel<//><${Btn} kind="primary" disabled=${!sel.length || !title.trim()} onClick=${merge}>Combine<//>`}>
    <label class="field"><span>Name of the new set</span><input class="input" value=${title} onInput=${(e) => setTitle(e.target.value)} /></label>
    ${others.length ? others.map((s) => html`<button type="button" class=${`opt ${sel.includes(s.id) ? 'sel' : ''}`} aria-pressed=${sel.includes(s.id)} onClick=${() => setSel(sel.includes(s.id) ? sel.filter((x) => x !== s.id) : [...sel, s.id])}><span class="grow">${s.title}<br /><small class="muted">${plural(s.cards.length, 'term')}</small></span>${sel.includes(s.id) && html`<${Icon} n="check" />`}</button>`) : html`<p class="muted">You need at least one other set to combine with.</p>`}<//>`;
}

function AiBox({ set, onClose }) {
  const [kind, setKind] = useState('tutor');
  const missed = set.cards.filter((c) => status(c.id) === 'learning');
  const list = (cs) => cs.filter((c) => c.term || c.def).map((c) => `- ${c.term} = ${c.def}`.replace(/\n+/g, ' / ')).join('\n');
  const kinds = {
    tutor: ['Quiz me like a tutor', `Act as a patient tutor. Quiz me on the terms below, one question at a time. Mix recall, application and compare-and-contrast questions. Wait for my answer, tell me what was right or missing, then ask the next one. Come back to anything I miss.\n\n${set.title}\n${list(set.cards)}`],
    explain: ['Explain what I keep missing', `I keep getting these terms wrong. For each one, explain it simply, give one example, and give me a memory trick.\n\n${set.title}\n${list(missed.length ? missed : set.cards)}`],
    essay: ['Write essay questions', `Write 5 short-answer and 2 essay questions a teacher might ask about the material below. Do not show the answers until I ask. When I answer, grade me and explain why.\n\n${set.title}\n${list(set.cards)}`],
  };
  return html`<${Modal} title="Practice with an AI chat" onClose=${onClose} foot=${html`<${Btn} kind="primary" icon="copy" onClick=${async () => { if (await copyText(kinds[kind][1])) { toast('Copied. Paste it into Claude, ChatGPT or any other AI chat.'); onClose(); } else toast('Copying was blocked. Select the text and copy it by hand.'); }}>Copy prompt<//>`}>
    <p>SUIZLET has no AI built in. This writes a prompt with your terms in it, ready to paste into whichever AI chat you use.</p>
    <${Select} label="What would you like?" value=${kind} onChange=${setKind} options=${Object.entries(kinds).map(([k, v]) => [k, v[0]])} />
    <textarea class="input" rows="7" readonly aria-label="Prompt" value=${kinds[kind][1]}></textarea><//>`;
}
