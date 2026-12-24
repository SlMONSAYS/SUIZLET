// The frame around every study mode: mode switcher, title, options, close.
import { html, useEffect } from '../../vendor/preact.js';
import { Icon, IconBtn, Menu, LinkBtn, Empty } from '../ui.js';
import { MODES, modeName, go } from '../nav.js';
import { editSession, setOfCard, settings, prog } from '../store.js';
import { hasSide } from '../questions.js';

/** Remember when and how this deck was last studied, for the home page. */
export function useVisit(deck, mode) {
  useEffect(() => editSession(deck.key, { at: Date.now(), mode }), [deck.key, mode]);
}
export function Study({ deck, mode, title, sub, onOptions, extra, leave, wide, bar, children }) {
  useVisit(deck, mode);
  const move = async (to) => {
    if (!leave || (await leave())) go(to);
  };
  return html`<div class="study">
    <header class="study-top">
      <div class="study-row">
        <${Menu} align="left" label="Switch study mode" button=${html`<span class="study-mode row" style="gap:8px;flex-wrap:nowrap"><${Icon} n=${MODES.find((m) => m.id === mode).icon} /><span>${modeName(mode)}</span><${Icon} n="chevron-down" size="16" /></span>`}
          items=${MODES.map((m) => ({ icon: m.icon, label: m.label, on: m.id === mode, run: () => m.id !== mode && move(`${deck.path}/${m.id}`) }))} />
        <div class="study-title" aria-live="off">${title}<span title=${deck.title}>${deck.title}</span>${sub && html`<small>${sub}</small>`}</div>
        <div>${extra}${onOptions && html`<${IconBtn} n="settings" label="Options" onClick=${onOptions} />`}<${IconBtn} n="x" label="Close" size="22" onClick=${() => move(deck.path)} /></div>
      </div>
      ${bar}
    </header>
    <main class=${`study-main ${wide ? 'wide' : ''}`}>${children}</main>
  </div>`;
}
export const starredOf = (cards) => cards.filter((c) => prog(c.id).star);
/** Cards this mode can use, honouring "starred only" when there are any stars. */
export function pickCards(deck, cfg, ok = () => true) {
  const cards = deck.cards.filter(ok);
  const stars = cfg.star ? starredOf(cards) : [];
  return stars.length ? stars : cards;
}
export const anySide = (c) => hasSide(c, 'term') || hasSide(c, 'def');
/** Written answers: relaxed grading when both sides share a language, spelling-focused when they differ. */
export function levelFor(cardId) {
  const g = settings().grading;
  if (g !== 'auto') return g;
  const s = setOfCard(cardId);
  return s && s.termLang !== s.defLang ? 'moderate' : 'smart';
}
export const sideName = (side, cap) => (side === 'term' ? (cap ? 'Term' : 'term') : cap ? 'Definition' : 'definition');
export const TooFew = ({ deck, need, what = 'complete terms' }) => html`<${Empty} icon="layers" title=${`This needs at least ${need} ${what}`}>
  <p>A complete term has both a term and a definition.</p>
  <div class="row">${deck.set ? html`<${LinkBtn} kind="primary" href=${`#/set/${deck.id}/edit`}>Add terms<//>` : ''}<${LinkBtn} href=${deck.path}>Go back<//></div><//>`;
export const ScoreList = ({ list, fmt, meAt }) => html`<ol class="board-list">${list.map((s, i) => html`<li class=${s.at === meAt ? 'me' : ''}><span>${i + 1}. ${new Date(s.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span><span>${fmt(s.v)}</span></li>`)}</ol>`;
