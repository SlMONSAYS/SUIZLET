import { html, useState, useEffect } from '../../vendor/preact.js';
import { db, putSet, copyOf } from '../store.js';
import { Btn, LinkBtn, Empty, Rich, toast } from '../ui.js';
import { plural } from '../text.js';
import { readShareLink } from '../dom.js';
import { go } from '../nav.js';

export function SharedPage({ body }) {
  const [set, setSet] = useState(null);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    readShareLink(body || '').then((s) => (s.cards.length ? setSet(s) : setBad(true)), () => setBad(true));
  }, []);
  if (bad) return html`<${Empty} icon="link" title="This link is incomplete"><p>Part of it may have been cut off when it was sent. Ask for the link again, or for the SUIZLET file from Export.</p><${LinkBtn} kind="primary" href="#/">Go home<//><//>`;
  if (!set) return html`<p class="boot">Opening the set…</p>`;
  const keep = (to) => {
    const s = putSet(copyOf(set, set.title || 'Shared set'));
    go(`/set/${s.id}${to}`);
    toast('Added to your library');
  };
  const have = [...db.sets.values()].find((s) => s.title === set.title && s.cards.length === set.cards.length);
  return html`<div class="page"><div class="stack"><p class="muted">Shared with you</p><h1>${set.title || 'Untitled set'}</h1>${set.description && html`<p class="rich">${set.description}</p>`}
    <div class="row"><${Btn} kind="primary big" onClick=${() => keep('')}>Add to my library<//><${Btn} kind="big" onClick=${() => keep('/learn')}>Add and study<//></div>
    ${have && html`<p class="note">You already have a set with this name. <a href=${`#/set/${have.id}`}>Open it</a></p>`}</div>
    <section class="terms"><h2>${plural(set.cards.length, 'term')}</h2>${set.cards.slice(0, 200).map((c) => html`<div class="term"><span class="side"><${Rich} card=${c} side="term" /></span><span class="side"><${Rich} card=${c} side="def" /></span></div>`)}</section></div>`;
}
