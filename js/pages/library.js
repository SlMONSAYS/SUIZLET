import { html, useState } from '../../vendor/preact.js';
import { db, setsByRecent, lastUsed, putFolder, deleteFolder, makeSet, putSet, counts, useStore } from '../store.js';
import { Icon, IconBtn, LinkBtn, Btn, Menu, Tabs, Empty, Modal, Select, toast, openModal, promptBox, confirmBox, Side } from '../ui.js';
import { plural, norm, stripAccents } from '../text.js';
import { go, parseRoute, MODES } from '../nav.js';
import { SAMPLES } from '../samples.js';
import { SampleTile, dueCount, ago } from './home.js';

const fold = (s) => stripAccents(norm(s));
export const SetRow = ({ set, extra }) => {
  const due = dueCount(set.cards);
  return html`<div class="item link"><a class="grow row" style="color:inherit;text-decoration:none;flex-wrap:nowrap;gap:14px" href=${`#/set/${set.id}`}><span class="glyph"><${Icon} n="layers" /></span><span class="grow"><b>${set.title || 'Untitled set'}</b><small>${plural(set.cards.length, 'term')}${set.cards.length ? ` · ${counts(set.cards).mastered} mastered` : ''}</small></span></a>${due > 0 && html`<span class="pill gold">${due} due</span>`}${extra}</div>`;
};

function bucket(t) {
  const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 86400000);
  if (d <= 0) return 'Today';
  if (d < 7) return 'This week';
  if (d < 31) return 'This month';
  return new Date(t).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function Library({ tab }) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('recent');
  const f = fold(q);
  const hit = (s) => !f || fold(s).includes(f);
  const tabs = [['sets', 'Flashcard sets', '#/library/sets'], ['folders', 'Folders', '#/library/folders'], ['tests', 'Practice tests', '#/library/tests'], ['guides', 'Study guides', '#/library/guides']];
  let body;
  if (tab === 'folders') {
    const list = [...db.folders.values()].filter((x) => hit(x.title)).sort((a, b) => b.updatedAt - a.updatedAt);
    body = list.length
      ? html`<div class="list">${list.map((x) => html`<a class="item" href=${`#/folder/${x.id}`}><span class="glyph"><${Icon} n="folder" /></span><span class="grow"><b>${x.title}</b><small>${plural(x.items.filter((i) => db.sets.has(i.id)).length, 'set')}</small></span></a>`)}</div>`
      : html`<${Empty} icon="folder" title=${q ? 'No folders match' : 'Keep a subject together'}><p>A folder holds every set for a class or an exam, and you can study them all at once.</p><${Btn} kind="primary" onClick=${makeFolder}>Create a folder<//><//>`;
  } else if (tab === 'tests') {
    const list = [...db.tests.values()].filter((x) => hit(x.title)).sort((a, b) => b.at - a.at);
    body = html`<div><${LinkBtn} kind="primary" icon="plus" href="#/practice/new">New practice test<//></div>${list.length
      ? html`<div class="list">${list.map((t) => html`<a class="item" href=${`#/practice/${t.id}`}><span class="glyph"><${Icon} n="clipboard-check" /></span><span class="grow"><b>${t.title}</b><small>${ago(t.at)} · ${plural(t.total, 'question')}</small></span><span class=${`pill ${t.score / t.total >= 0.8 ? 'good' : t.score / t.total >= 0.5 ? 'gold' : 'bad'}`}>${Math.round((t.score / t.total) * 100)}%</span></a>`)}</div>`
      : html`<${Empty} icon="clipboard-check" title=${q ? 'No tests match' : 'No practice tests yet'}><p>Mix questions from several sets, add a time limit, and see your score.</p><//>`}`;
  } else if (tab === 'guides') {
    const list = [...db.guides.values()].filter((x) => hit(x.title)).sort((a, b) => b.createdAt - a.createdAt);
    body = html`<div><${LinkBtn} kind="primary" icon="plus" href="#/guides/new">New study guide<//></div>${list.length
      ? html`<div class="list">${list.map((g) => html`<a class="item" href=${`#/guide/${g.id}`}><span class="glyph"><${Icon} n="notebook-pen" /></span><span class="grow"><b>${g.title}</b><small>Made ${ago(g.createdAt)}</small></span></a>`)}</div>`
      : html`<${Empty} icon="notebook-pen" title=${q ? 'No guides match' : 'Turn notes into a study guide'}><p>Paste your class notes to get an outline, key points and flashcards.</p><//>`}`;
  } else {
    let list = setsByRecent().filter((s) => hit(`${s.title} ${s.description}`));
    if (sort === 'az') list.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === 'created') list.sort((a, b) => b.createdAt - a.createdAt);
    const groups = [];
    for (const s of list) {
      const g = sort === 'az' ? 'All sets' : bucket(sort === 'created' ? s.createdAt : lastUsed(s.id));
      if (groups[groups.length - 1]?.[0] !== g) groups.push([g, []]);
      groups[groups.length - 1][1].push(s);
    }
    body = list.length
      ? html`<div style="width:210px"><${Select} label="Sort by" value=${sort} onChange=${setSort} options=${[['recent', 'Recently used'], ['created', 'Newest'], ['az', 'A to Z']]} /></div>${groups.map(([g, l]) => html`<section class="list"><p class="group-label">${g}</p>${l.map((s) => html`<${SetRow} key=${s.id} set=${s} />`)}</section>`)}`
      : html`<${Empty} icon="layers" title=${q ? 'No sets match' : 'You haven’t made any sets yet'}><p>${q ? 'Try a different word.' : 'Import the terms you need, or type them in.'}</p><div class="row"><${LinkBtn} kind="primary" href="#/import">Import terms<//><${LinkBtn} href="#/create">Type a set<//></div><//>`;
  }
  return html`<div class="page">
    <h1>Your library</h1>
    <${Tabs} value=${tab} options=${tabs} label="Library sections" />
    <label class="search" style="margin:0;max-width:420px"><${Icon} n="search" size="18" /><input type="search" value=${q} onInput=${(e) => setQ(e.target.value)} placeholder="Filter by title" aria-label="Filter by title" /></label>
    ${body}
  </div>`;
}
async function makeFolder() {
  const t = await promptBox({ title: 'Create a folder', label: 'Folder name', placeholder: 'e.g. Biology final', ok: 'Create' });
  if (t?.trim()) go(`/folder/${putFolder({ title: t.trim() }).id}`);
}

/** Add or remove one set from any folder. */
export function FolderPicker({ setId, onClose }) {
  useStore();
  const folders = [...db.folders.values()].sort((a, b) => a.title.localeCompare(b.title));
  return html`<${Modal} title="Add to folder" onClose=${onClose} foot=${html`<${Btn} kind="primary" onClick=${onClose}>Done<//>`}>
    <${Btn} icon="plus" onClick=${async () => {
      const t = await promptBox({ title: 'Create a folder', label: 'Folder name', ok: 'Create' });
      if (t?.trim()) putFolder({ title: t.trim(), items: [{ id: setId }] });
    }}>New folder<//>
    ${folders.map((f) => {
      const on = f.items.some((i) => i.id === setId);
      return html`<button type="button" class="opt" aria-pressed=${on} onClick=${() => putFolder({ ...f, items: on ? f.items.filter((i) => i.id !== setId) : [...f.items, { id: setId }] })}><${Icon} n="folder" /><span class="grow">${f.title}</span>${on && html`<${Icon} n="check" />`}</button>`;
    })}
  <//>`;
}

function SetsPicker({ folder, onClose }) {
  const [sel, setSel] = useState(new Set(folder.items.map((i) => i.id)));
  const [q, setQ] = useState('');
  const sets = setsByRecent().filter((s) => !q || fold(s.title).includes(fold(q)));
  return html`<${Modal} title=${`Add sets to ${folder.title}`} onClose=${onClose} foot=${html`<${Btn} onClick=${onClose}>Cancel<//><${Btn} kind="primary" onClick=${() => {
    const keep = folder.items.filter((i) => sel.has(i.id));
    const add = [...sel].filter((id) => !keep.some((k) => k.id === id)).map((id) => ({ id }));
    putFolder({ ...folder, items: [...keep, ...add] });
    onClose();
  }}>Save<//>`}>
    ${db.sets.size > 6 && html`<input class="input" type="search" placeholder="Filter by title" aria-label="Filter by title" value=${q} onInput=${(e) => setQ(e.target.value)} />`}
    ${sets.map((s) => html`<button type="button" class=${`opt ${sel.has(s.id) ? 'sel' : ''}`} aria-pressed=${sel.has(s.id)} onClick=${() => { const n = new Set(sel); n.has(s.id) ? n.delete(s.id) : n.add(s.id); setSel(n); }}><span class="grow">${s.title}<br /><small class="muted">${plural(s.cards.length, 'term')}</small></span>${sel.has(s.id) && html`<${Icon} n="check" />`}</button>`)}
    ${!sets.length && html`<p class="muted">No sets here yet.</p>`}
  <//>`;
}

export const ModeTiles = ({ path, count, due }) => html`<nav class="modes" aria-label="Study modes">${MODES.map((m) => html`<a href=${`${path}/${m.id}`}><${Icon} n=${m.icon} size="22" /><span>${m.label}</span>${m.id === 'review' && due > 0 && html`<em>${due}</em>`}</a>`)}</nav>`;

export function FolderPage({ id }) {
  const f = db.folders.get(id);
  const [tag, setTag] = useState(null);
  const items = f.items.filter((i) => db.sets.has(i.id));
  const tags = [...new Set(items.flatMap((i) => i.tags || []))].sort();
  const shown = items.filter((i) => !tag || i.tags?.includes(tag));
  const cards = items.flatMap((i) => db.sets.get(i.id).cards);
  const update = (it, patch) => putFolder({ ...f, items: f.items.map((x) => (x.id === it.id ? { ...x, ...patch } : x)) });
  const editTags = async (it) => {
    const v = await promptBox({ title: 'Tags in this folder', label: 'Separate tags with commas', value: (it.tags || []).join(', '), placeholder: 'e.g. Unit 3, Midterm' });
    if (v !== null) update(it, { tags: [...new Set(v.split(',').map((t) => t.trim()).filter(Boolean))] });
  };
  return html`<div class="page">
    <div class="head"><div><h1>${f.title}</h1><p class="muted">${plural(items.length, 'set')} · ${plural(cards.length, 'term')}</p></div>
      <div class="row"><${Btn} icon="plus" onClick=${() => openModal((done) => html`<${SetsPicker} folder=${f} onClose=${() => done()} />`)}>Add sets<//>
      <${Menu} label="Folder options" items=${[
        { icon: 'pencil', label: 'Rename', run: async () => { const t = await promptBox({ title: 'Rename folder', label: 'Folder name', value: f.title }); if (t?.trim()) putFolder({ ...f, title: t.trim() }); } },
        { icon: 'plus', label: 'Create a set here', run: () => go(`/create?folder=${id}`) },
        { icon: 'clipboard-paste', label: 'Import terms here', run: () => go(`/import?folder=${id}`) },
        '-',
        { icon: 'trash-2', label: 'Delete folder', danger: true, run: async () => { if (await confirmBox({ title: 'Delete this folder?', body: 'The sets inside it stay in your library.', ok: 'Delete', danger: true })) { const undo = deleteFolder(id); go('/library/folders'); toast('Folder deleted', { action: 'Undo', onAction: undo }); } } },
      ]} /></div></div>
    ${cards.length > 0 && html`<section class="stack"><h2>Study the whole folder</h2><${ModeTiles} path=${`#/folder/${id}`} due=${dueCount(cards)} /></section>`}
    ${tags.length > 0 && html`<div class="row"><button type="button" class=${`chip ${!tag ? 'sel' : ''}`} onClick=${() => setTag(null)}>All</button>${tags.map((t) => html`<button type="button" class=${`chip ${tag === t ? 'sel' : ''}`} onClick=${() => setTag(tag === t ? null : t)}>${t}</button>`)}</div>`}
    ${items.length
      ? html`<div class="list">${shown.map((i) => html`<${SetRow} key=${i.id} set=${db.sets.get(i.id)} extra=${html`${(i.tags || []).map((t) => html`<span class="pill">${t}</span>`)}<${Menu} label="Set options" items=${[{ icon: 'tag', label: 'Edit tags', run: () => editTags(i) }, { icon: 'x', label: 'Remove from folder', run: () => putFolder({ ...f, items: f.items.filter((x) => x.id !== i.id) }) }]} />`} />`)}</div>`
      : html`<${Empty} icon="folder" title="This folder is empty"><p>Add the sets you need for this class or exam.</p><${Btn} kind="primary" onClick=${() => openModal((done) => html`<${SetsPicker} folder=${f} onClose=${() => done()} />`)}>Add sets<//><//>`}
  </div>`;
}

export function Explore() {
  const { q } = parseRoute();
  const open = SAMPLES[Number(q.get('open'))] && q.has('open') ? SAMPLES[Number(q.get('open'))] : null;
  if (open) {
    const add = () => {
      const { topic, ...rest } = open;
      go(`/set/${putSet(makeSet(rest)).id}`);
      toast('Added to your library');
    };
    return html`<div class="page"><div class="head"><div><p class="muted">${open.topic}</p><h1>${open.title}</h1><p class="muted">${open.description}</p></div><${Btn} kind="primary big" icon="plus" onClick=${add}>Add to my library<//></div>
      <section class="terms">${open.cards.map((c) => html`<div class="term"><${Side} card=${c} side="term" /><${Side} card=${c} side="def" /></div>`)}</section></div>`;
  }
  const topics = [...new Set(SAMPLES.map((s) => s.topic))];
  return html`<div class="page"><div><h1>Ready-made sets</h1><p class="muted">Add one to your library, then study or edit it like any other set.</p></div>
    ${topics.map((t) => html`<section class="stack"><h2>${t}</h2><div class="grid">${SAMPLES.map((s, i) => s.topic === t && html`<${SampleTile} s=${s} i=${i} />`)}</div></section>`)}</div>`;
}

export function SearchPage({ q }) {
  const f = fold(q);
  const words = f.split(' ').filter(Boolean);
  const all = (s) => { const t = fold(s); return words.every((w) => t.includes(w)); };
  const sets = [];
  const cards = [];
  if (words.length)
    for (const s of setsByRecent()) {
      if (all(`${s.title} ${s.description}`)) sets.push(s);
      for (const c of s.cards) if (cards.length < 60 && all(`${c.term} ${c.def}`)) cards.push([s, c]);
    }
  const folders = words.length ? [...db.folders.values()].filter((x) => all(x.title)) : [];
  const guides = words.length ? [...db.guides.values()].filter((x) => all(`${x.title} ${x.text}`)) : [];
  const samples = words.length ? SAMPLES.map((s, i) => ({ s, i })).filter(({ s }) => all(`${s.title} ${s.topic} ${s.description} ${s.cards.map((c) => `${c.term} ${c.def}`).join(' ')}`)) : [];
  const none = !sets.length && !cards.length && !folders.length && !guides.length && !samples.length;
  return html`<div class="page"><h1>${q ? `Results for “${q}”` : 'Search'}</h1>
    ${none && html`<${Empty} icon="search" title="Nothing found"><p>Search looks through your own sets and the ready-made ones. SUIZLET isn’t connected to Quizlet’s library, so bring outside material in with Import.</p><${LinkBtn} kind="primary" href="#/import">Import terms<//><//>`}
    ${(sets.length > 0 || folders.length > 0 || guides.length > 0) && html`<section class="list"><h2>In your library</h2>${sets.map((s) => html`<${SetRow} set=${s} />`)}${folders.map((x) => html`<a class="item" href=${`#/folder/${x.id}`}><span class="glyph"><${Icon} n="folder" /></span><b>${x.title}</b></a>`)}${guides.map((g) => html`<a class="item" href=${`#/guide/${g.id}`}><span class="glyph"><${Icon} n="notebook-pen" /></span><b>${g.title}</b></a>`)}</section>`}
    ${cards.length > 0 && html`<section class="list"><h2>Matching terms</h2>${cards.map(([s, c]) => html`<a class="item" href=${`#/set/${s.id}?card=${c.id}`}><span class="grow"><b class="rich">${c.term}</b><span class="rich small">${c.def}</span><small style="display:block">${s.title}</small></span></a>`)}</section>`}
    ${samples.length > 0 && html`<section class="stack"><h2>Ready-made sets</h2><div class="grid">${samples.map(({ s, i }) => html`<${SampleTile} s=${s} i=${i} />`)}</div></section>`}
  </div>`;
}
