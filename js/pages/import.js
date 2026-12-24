// Paste anything, check the cards it makes, save. The preview is live and every cell can be edited.
import { html, useState, useEffect, useMemo, useRef } from '../../vendor/preact.js';
import { db, makeSet, makeCard, putSet, putFolder, setsByRecent } from '../store.js';
import { Icon, IconBtn, Btn, Select, toast } from '../ui.js';
import { parseText, tableToCards, LAYOUTS } from '../parse.js';
import { LANGS, guessLang } from '../speech.js';
import { plural, uid, loose } from '../text.js';
import { isIOS, isPhone } from '../dom.js';
import { go } from '../nav.js';

const DRAFT = 'suizlet-import';
const NAMES = { tab: 'a tab', dash: 'a dash', colon: 'a colon', equals: 'an equals sign', arrow: 'an arrow', bar: 'a bar', comma: 'a comma', semicolon: 'a semicolon', dbar: '“||”', dcolon: '“::”', speech: 'the part of speech', gap: 'wide spaces', mixed: 'different separators' };
const HOW = {
  page: 'Read as text copied from a set page.', table: 'Read as a table.', json: 'Read as card data.', qa: 'Read as questions and answers.', lines: 'Read as a term on one line and its definition on the next.', halves: 'Read as all the terms first, then all the definitions.', blocks: 'Read as one card per paragraph, with the term on its first line.', numbered: 'Read as numbered items with the answer underneath.', headings: 'Read as headings with text underneath.', notes: 'Read as notes: found the definitions, facts and questions in your text.', terms: 'Read as a list of terms with no definitions.', custom: 'Split with your custom separators.',
};
export const howRead = (r) => HOW[r.format] || (NAMES[r.format] ? `Split each line at ${NAMES[r.format]}.` : '');

/** Tips for getting text out of the usual places. */
function Tips() {
  const T = ({ icon, title, children, open }) => html`<details class="tip" open=${open}><summary><${Icon} n=${icon} /><b>${title}</b><${Icon} n="chevron-down" size="18" /></summary><div>${children}</div></details>`;
  return html`<section class="list" aria-label="How to get your terms">
    <h2>Where are your terms?</h2>
    <${T} icon="layers" title="In a Quizlet set I made"><ol class="steps"><li>Open the set on quizlet.com in a browser${isPhone() ? ' (the app has no Export)' : ''}.</li><li>Tap the ••• menu, then <b>Export</b>.</li><li>Tap <b>Copy text</b>, come back here and paste.</li></ol><p class="muted small">Quizlet only shows Export to the person who made the set.</p><//>
    <${T} icon="book-open" title="In someone else’s Quizlet set"><ol class="steps"><li>Open the set’s page in a browser and scroll to the end so every term loads.</li><li>Select from “Terms in this set” down to the last definition, and copy.</li><li>Paste here. Buttons and labels are removed for you.</li></ol><//>
    <${T} icon="image" title="On paper, a slide or a screenshot"><ol class="steps">${isIOS() ? html`<li>Tap in the box above, then tap it again and choose <b>Scan Text</b> (it may show as a camera icon).</li><li>Point your iPhone at the page and tap <b>Insert</b>.</li><li>For a photo you already have, open it in Photos, press and hold on the text, and copy it.</li>` : html`<li>Take a photo and open it in your phone’s photo app.</li><li>Press and hold on the text (Live Text on iPhone, Google Lens on Android), then copy it.</li><li>Paste here.</li>`}</ol><p class="muted small">Works best with printed text. Check accents and symbols in the preview.</p><//>
    <${T} icon="table" title="In a spreadsheet or a document"><p>Select the two columns or the list, copy, and paste. If there are extra columns, you can choose which two to use.</p><//>
    <${T} icon="notebook-pen" title="In my class notes"><p>Paste them as they are. SUIZLET pulls out lines like “osmosis: movement of water” and sentences like “Osmosis is the movement of…”. Set the layout to <b>Class notes</b> if it guesses wrong.</p><//>
  </section>`;
}

export function ImportPage({ into, folderId }) {
  const target = into && db.sets.get(into);
  const saved = useMemo(() => {
    try {
      return JSON.parse(sessionStorage.getItem(DRAFT)) || {};
    } catch {
      return {};
    }
  }, []);
  const [text, setText] = useState(saved.text || '');
  const [layout, setLayout] = useState('auto');
  const [sepA, setSepA] = useState(' - ');
  const [sepB, setSepB] = useState('\\n');
  const [cols, setCols] = useState(null);
  const [swap, setSwap] = useState(false);
  const [rows, setRows] = useState([]);
  const [title, setTitle] = useState(saved.title || '');
  const [dest, setDest] = useState(target ? target.id : '');
  const [langs, setLangs] = useState(null);
  const [limit, setLimit] = useState(100);
  const [showSkipped, setShowSkipped] = useState(false);
  const box = useRef();
  const un = (s) => s.replace(/\\n/g, '\n').replace(/\\t/g, '\t');

  const result = useMemo(() => parseText(text, { layout, a: un(sepA), b: un(sepB) }), [text, layout, sepA, sepB]);
  const table = result.rows && result.info?.width > 2 ? result.info : null;
  // A new parse replaces the table; edits made below stay until the text or layout changes.
  useEffect(() => {
    const cards = cols && result.rows ? tableToCards(result.rows, { ...result.info, blocks: null, ...cols }) : result.cards;
    setRows(cards.map((c) => ({ id: uid(), term: swap ? c.def : c.term, def: swap ? c.term : c.def })));
  }, [result, cols, swap]);
  useEffect(() => {
    try {
      if (text) sessionStorage.setItem(DRAFT, JSON.stringify({ text: text.slice(0, 2e6), title }));
      else sessionStorage.removeItem(DRAFT);
    } catch {
      /* only a convenience */
    }
  }, [text, title]);
  const guess = useMemo(() => [guessLang(rows.slice(0, 60).map((r) => r.term)), guessLang(rows.slice(0, 60).map((r) => r.def))], [rows]);
  const lang = langs || guess;

  const good = rows.filter((r) => r.term.trim() || r.def.trim());
  const half = good.filter((r) => !r.term.trim() || !r.def.trim()).length;
  const into2 = dest ? db.sets.get(dest) : null;
  const old = new Set((into2?.cards || []).map((c) => `${loose(c.term)}|${loose(c.def)}`));
  const repeats = into2 ? good.filter((r) => old.has(`${loose(r.term)}|${loose(r.def)}`)).length : 0;
  const missing = result.want && result.cards.length < result.want;

  const newText = (v) => {
    setText(v);
    setCols(null);
    setSwap(false);
    setLimit(100);
  };
  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t.trim()) newText(t);
      else toast('The clipboard has no text in it.');
    } catch {
      box.current.focus();
      toast(isPhone() ? 'Tap and hold in the box, then choose Paste.' : 'Click in the box and press Ctrl+V (or ⌘V).');
    }
  };
  const edit = (id, k, v) => setRows(rows.map((r) => (r.id === id ? { ...r, [k]: v } : r)));
  const save = (study) => {
    const cards = good.filter((r) => !into2 || !old.has(`${loose(r.term)}|${loose(r.def)}`)).map((r) => makeCard({ term: r.term.trim(), def: r.def.trim() }));
    if (!cards.length) return toast(repeats ? 'All of these terms are already in that set.' : 'There are no terms to save yet.');
    let set = into2;
    if (set) {
      set.cards = [...set.cards.filter((c) => c.term || c.def || c.image || c.termImage || c.point), ...cards];
      putSet(set);
    } else {
      set = putSet(makeSet({ title: title.trim() || `Imported ${new Date().toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}`, termLang: lang[0], defLang: lang[1] }));
      set.cards = cards;
      putSet(set);
      const f = folderId && db.folders.get(folderId);
      if (f) putFolder({ ...f, items: [...f.items, { id: set.id }] });
    }
    try {
      sessionStorage.removeItem(DRAFT);
    } catch {
      /* nothing to clear */
    }
    go(`/set/${set.id}${study ? '/learn' : ''}`);
    toast(`${plural(cards.length, 'term')} added${repeats ? `. Skipped ${repeats} you already had.` : ''}`);
  };

  const heads = table && Array.from({ length: table.width }, (_, i) => [i, table.head?.[i]?.trim() || `Column ${i + 1}: ${(result.rows[Number(table.header)]?.[i] || 'empty').slice(0, 24)}`]);
  const setCol = (k) => (v) => setCols({ term: table.term, def: table.def, ...(cols || {}), [k]: Number(v) });
  return html`<div class="page">
    <div><h1>Import terms</h1><p class="muted">Paste a Quizlet export, a list, a table or your notes. SUIZLET works out the layout and shows you the cards before anything is saved.</p></div>
    <section class="stack">
      <textarea class="input" ref=${box} rows=${text ? 7 : 9} value=${text} autofocus=${!isPhone()} aria-label="Paste your terms here" placeholder=${'Paste your terms here. For example:\n\nmitosis - cell division\nosmosis: movement of water\nel perro = the dog'} spellcheck=${false} autocapitalize="off" autocorrect=${false} onInput=${(e) => newText(e.target.value)} onKeyDown=${(e) => {
        if (e.key !== 'Tab' || e.shiftKey || !text) return;
        e.preventDefault();
        document.execCommand('insertText', false, '\t');
      }}></textarea>
      <div class="row">${navigator.clipboard?.readText && html`<${Btn} kind=${text ? '' : 'primary'} icon="clipboard-paste" onClick=${paste}>Paste<//>`}${text && html`<${Btn} onClick=${() => (newText(''), setLayout('auto'), box.current.focus())}>Clear<//>`}</div>
    </section>
    ${!text.trim() && html`<${Tips} />`}
    ${text.trim() && html`<section class="stack">
      <div class="head"><h2 aria-live="polite">${rows.length ? `${plural(good.length, 'card')} found` : 'No cards found yet'}</h2>${rows.length > 0 && html`<${Btn} icon="arrow-left-right" onClick=${() => { setSwap(!swap); if (langs) setLangs([langs[1], langs[0]]); }}>Swap sides<//>`}</div>
      <p class=${result.guess || missing || !rows.length ? 'note gold' : 'muted'}>${!rows.length ? 'Nothing in this text looks like a card. Try a different layout below.' : html`${howRead(result)}${result.guess ? ' This was a guess, so check a few cards and change the layout if they look wrong.' : ''}${missing ? ` The page says ${result.want} terms but only ${result.cards.length} were copied. Scroll to the end of the set before copying.` : ''}${result.joined ? ` ${plural(result.joined, 'line')} without a separator ${result.joined === 1 ? 'was' : 'were'} added to the definition above.` : ''}`}</p>
      <div class="grid"><${Select} label="Layout" value=${layout} options=${LAYOUTS} onChange=${(v) => (setLayout(v), setCols(null))} />
        ${layout === 'custom' && html`<label class="field"><span>Between term and definition</span><input class="input" value=${sepA} onInput=${(e) => setSepA(e.target.value)} /></label><label class="field"><span>Between cards (\\n is a new line)</span><input class="input" value=${sepB} onInput=${(e) => setSepB(e.target.value)} /></label>`}
        ${table && html`<${Select} label="Column for terms" value=${cols?.term ?? table.term} options=${heads} onChange=${setCol('term')} /><${Select} label="Column for definitions" value=${cols?.def ?? table.def} options=${heads} onChange=${setCol('def')} />`}</div>
      ${result.skipped?.length > 0 && html`<div class="note stack" style="gap:8px"><div class="row spread"><span><b>${plural(result.skipped.length, 'line')} left out</b> because ${result.skipped.length === 1 ? 'it looks' : 'they look'} like headings or comments.</span><button type="button" class="linkish" onClick=${() => setShowSkipped(!showSkipped)}>${showSkipped ? 'Hide' : 'Show'}</button></div>
        ${showSkipped && result.skipped.slice(0, 60).map((s) => html`<div class="row" style="flex-wrap:nowrap"><span class="grow">${s}</span><button type="button" class="linkish" onClick=${() => setRows([...rows, { id: uid(), term: s, def: '' }])}>Add as a card</button></div>`)}</div>`}
      ${rows.length > 0 && html`<div class="preview"><table><thead><tr><th></th><th>Term</th><th>Definition</th><th></th></tr></thead><tbody>${rows.slice(0, limit).map((r, i) => html`<tr key=${r.id} class=${!r.term.trim() || !r.def.trim() ? 'warn' : ''}><td>${i + 1}</td>
          <td><${Cell} value=${r.term} label=${`Term ${i + 1}`} onChange=${(v) => edit(r.id, 'term', v)} /></td><td><${Cell} value=${r.def} label=${`Definition ${i + 1}`} onChange=${(v) => edit(r.id, 'def', v)} /></td>
          <td><${IconBtn} n="x" size="16" label=${`Remove card ${i + 1}`} onClick=${() => setRows(rows.filter((x) => x.id !== r.id))} /></td></tr>`)}</tbody></table>
          ${rows.length > limit && html`<${Btn} kind="ghost" cls="block" onClick=${() => setLimit(1e6)}>Show all ${rows.length}<//>`}</div>
        ${half > 0 && html`<p class="small muted">${plural(half, 'card')} ${half === 1 ? 'is' : 'are'} missing a side (highlighted). You can fill ${half === 1 ? 'it' : 'them'} in here or later. Learn and Test skip ${half === 1 ? 'it' : 'them'} until then.</p>`}`}
    </section>
    ${good.length > 0 && html`<section class="card stack">
      ${db.sets.size > 0 && html`<${Select} label="Save to" value=${dest} options=${[['', 'A new set'], ...setsByRecent().map((s) => [s.id, `Add to: ${s.title || 'Untitled set'}`])]} onChange=${setDest} />`}
      ${!into2 && html`<label class="field"><span>Set title</span><input class="input" value=${title} placeholder="e.g. Biology chapter 5" onInput=${(e) => setTitle(e.target.value)} /></label>
        <div class="grid"><${Select} label="Term language" value=${lang[0]} options=${LANGS} onChange=${(v) => setLangs([v, lang[1]])} /><${Select} label="Definition language" value=${lang[1]} options=${LANGS} onChange=${(v) => setLangs([lang[0], v])} /></div>`}
      ${repeats > 0 && html`<p class="small muted">${plural(repeats, 'card')} already in that set will be skipped.</p>`}
      <div class="row" style="justify-content:flex-end"><${Btn} kind="big" onClick=${() => save(false)}>${into2 ? 'Add to set' : 'Save set'}<//><${Btn} kind="primary big" onClick=${() => save(true)}>Save and study<//></div>
    </section>`}`}
  </div>`;
}

/** A cell that grows with its text. */
function Cell({ value, label, onChange }) {
  return html`<span class="cell-edit" data-v=${`${value} `}><textarea rows="1" aria-label=${label} dir="auto" value=${value} onInput=${(e) => onChange(e.target.value)}></textarea></span>`;
}
