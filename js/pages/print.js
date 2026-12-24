import { html, useState } from '../../vendor/preact.js';
import { db } from '../store.js';
import { Btn, LinkBtn, Select, Side, Toggle, Diagram } from '../ui.js';

const LAYOUT = { table: 'Table', glossary: 'Glossary', small: 'Small cards (3 across)', large: 'Large cards (2 across)', double: 'Double-sided cards' };

export function PrintPage({ id }) {
  const set = db.sets.get(id);
  const [layout, setLayout] = useState('table');
  const [az, setAz] = useState(false);
  const cards = az ? set.cards.slice().sort((a, b) => a.term.localeCompare(b.term, undefined, { numeric: true })) : set.cards;
  const S = (c, s) => html`<${Side} card=${c} side=${s} noPoint />`;
  let body;
  if (layout === 'table') body = html`<table class="print-table"><tbody>${cards.map((c, i) => html`<tr><td style="width:36px">${i + 1}</td><td style="width:36%">${S(c, 'term')}</td><td>${S(c, 'def')}</td></tr>`)}</tbody></table>`;
  else if (layout === 'glossary') body = html`<div class="print-gloss">${cards.map((c) => html`<p><b>${S(c, 'term')}</b>${S(c, 'def')}</p>`)}</div>`;
  else if (layout === 'double') {
    // Fronts, then the backs mirrored left to right, so they line up when flipped on the long edge.
    const pages = [];
    for (let i = 0; i < cards.length; i += 8) pages.push(cards.slice(i, i + 8));
    body = pages.map((p, n) => {
      const grid = [...p, ...Array(8 - p.length).fill(null)];
      const backs = grid.map((_, i) => grid[i % 2 ? i - 1 : i + 1]);
      return html`<div class="print-cards page-break" style="--cols:2;--ph:64mm">${grid.map((c) => html`<div>${c && S(c, 'term')}</div>`)}</div><div class=${`print-cards ${n < pages.length - 1 ? 'page-break' : ''}`} style="--cols:2;--ph:64mm">${backs.map((c) => html`<div>${c && S(c, 'def')}</div>`)}</div>`;
    });
  } else {
    const big = layout === 'large';
    body = html`<div class="print-cards" style=${`--cols:${big ? 2 : 3};--ph:${big ? 62 : 48}mm`}>${cards.map((c) => html`<div><span style="display:grid;gap:8px;justify-items:center"><b>${S(c, 'term')}</b>${S(c, 'def')}</span></div>`)}</div>`;
  }
  return html`<div class="page">
    <div class="stack noprint"><div class="head"><h1>Print</h1><${LinkBtn} href=${`#/set/${id}`}>Back to the set<//></div>
      <div class="grid"><${Select} label="Layout" value=${layout} options=${Object.entries(LAYOUT)} onChange=${setLayout} /></div>
      <${Toggle} label="Alphabetical order" on=${az} onChange=${setAz} />
      ${layout === 'double' && html`<p class="muted">Print on both sides and flip on the long edge.</p>`}
      <div><${Btn} kind="primary" icon="printer" onClick=${() => window.print()}>Print or save as PDF<//></div></div>
    <div class="sheet"><h1>${set.title || 'Untitled set'}</h1>${set.diagram && ['table', 'glossary'].includes(layout) && html`<p><${Diagram} set=${set} /></p>`}${body}</div></div>`;
}
