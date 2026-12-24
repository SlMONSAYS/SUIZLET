import { html, render, useState, useEffect, useErrorBoundary } from '../vendor/preact.js';
import * as store from './store.js';
import { db, useStore, settings, getDeck, setsByRecent } from './store.js';
import { Icon, IconBtn, Menu, Btn, LinkBtn, Empty, toast, promptBox } from './ui.js';
import { go, parseRoute, MODES } from './nav.js';
import { stopSpeaking } from './speech.js';
import { Home } from './pages/home.js';
import { Library, FolderPage, SearchPage, Explore } from './pages/library.js';
import { SetPage } from './pages/set.js';
import { Editor } from './pages/editor.js';
import { ImportPage } from './pages/import.js';
import { ProgressPage, SettingsPage } from './pages/you.js';
import { GuideNew, GuidePage, PracticeNew, PracticeRun, PracticeResult } from './pages/guide.js';
import { PrintPage } from './pages/print.js';
import { SharedPage } from './pages/shared.js';
import { Flashcards } from './modes/flashcards.js';
import { Review } from './modes/review.js';
import { Learn } from './modes/learn.js';
import { Test } from './modes/test.js';
import { Match } from './modes/match.js';
import { Blast } from './modes/blast.js';
import { Blocks } from './modes/blocks.js';
import { Charms } from './modes/charms.js';

const STUDY = { flashcards: Flashcards, review: Review, learn: Learn, test: Test, match: Match, blast: Blast, blocks: Blocks, charms: Charms };

export const Logo = () => html`<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="12" y="6" width="42" height="42" rx="11" fill="#ffc21f" transform="rotate(9 33 27)" /><rect x="7" y="13" width="45" height="45" rx="12" fill="#4351f0" /><path d="M39.5 28c-1.6-3.2-5.2-5-9.6-5-5.4 0-9.6 2.8-9.6 7 0 9 19 4.2 19 12.4 0 4.3-4.3 7-9.8 7-4.9 0-8.9-2-10.7-5.5" fill="none" stroke="#fff" stroke-width="5.6" stroke-linecap="round" /></svg>`;

export async function newFolder() {
  const title = await promptBox({ title: 'Create a folder', label: 'Folder name', placeholder: 'e.g. Biology final', ok: 'Create' });
  if (title?.trim()) go(`/folder/${store.putFolder({ title: title.trim() }).id}`);
}
const createItems = () => [
  { icon: 'layers', label: 'Flashcard set', run: () => go('/create') },
  { icon: 'clipboard-paste', label: 'Import terms', run: () => go('/import') },
  { icon: 'folder-plus', label: 'Folder', run: newFolder },
  { icon: 'clipboard-check', label: 'Practice test', run: () => go('/practice/new') },
  { icon: 'notebook-pen', label: 'Study guide', run: () => go('/guides/new') },
];

function Top({ q, onMenu }) {
  const s = settings();
  return html`<header class="top">
    <${IconBtn} n="menu" label="Menu" size="22" onClick=${onMenu} />
    <a class="logo" href="#/" aria-label="SUIZLET home"><${Logo} /><b>SUIZLET</b></a>
    <form class="search" role="search" onSubmit=${(e) => {
      e.preventDefault();
      const v = e.target.elements.q.value.trim();
      e.target.elements.q.blur();
      go(v ? `/search?q=${encodeURIComponent(v)}` : '/library');
    }}>
      <${Icon} n="search" size="18" /><input name="q" type="search" key=${q} defaultValue=${q} placeholder="Search your sets and topics" aria-label="Search your sets and topics" enterkeyhint="search" autocomplete="off" />
    </form>
    <${Menu} label="Create" button=${html`<span class="plus"><${Icon} n="plus" size="22" /></span>`} items=${createItems()} />
    <a class="avatar" href="#/settings" aria-label="Settings">${s.avatar}</a>
  </header>`;
}

function Side({ page }) {
  const folders = [...db.folders.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  const L = (href, icon, label, on) => html`<a href=${href} class=${on ? 'on' : ''} title=${label} aria-current=${on ? 'page' : undefined}><${Icon} n=${icon} /><span>${label}</span></a>`;
  return html`<nav class=${`sidebar ${settings().sidebar ? '' : 'slim'}`} aria-label="Main">
    ${L('#/', 'house', 'Home', !page)}
    ${L('#/library', 'library', 'Your library', page === 'library')}
    ${L('#/progress', 'flame', 'Your progress', page === 'progress')}
    <hr /><h3>Your folders</h3>
    ${folders.slice(0, 8).map((f) => L(`#/folder/${f.id}`, 'folder', f.title, location.hash.startsWith(`#/folder/${f.id}`)))}
    <button type="button" class="nav" onClick=${newFolder} title="New folder"><${Icon} n="plus" /><span>New folder</span></button>
    <hr /><h3>Start here</h3>
    ${L('#/create', 'layers', 'Flashcards', page === 'create')}
    ${L('#/import', 'clipboard-paste', 'Import terms', page === 'import')}
    ${L('#/guides/new', 'notebook-pen', 'Study guides', page === 'guides' || page === 'guide')}
    ${L('#/practice/new', 'clipboard-check', 'Practice tests', page === 'practice')}
    ${L('#/explore', 'book-open', 'Ready-made sets', page === 'explore')}
    <hr />${L('#/settings', 'settings', 'Settings', page === 'settings')}
  </nav>`;
}

const Tabbar = ({ page }) => {
  const T = (href, icon, label, on) => html`<a href=${href} class=${on ? 'on' : ''} aria-current=${on ? 'page' : undefined}><${Icon} n=${icon} size="22" />${label}</a>`;
  return html`<nav class="tabbar" aria-label="Quick links">
    ${T('#/', 'house', 'Home', !page)}
    ${T('#/library', 'library', 'Library', page === 'library')}
    <button type="button" aria-label="Create" onClick=${createSheet}><span class="add"><${Icon} n="plus" size="24" /></span></button>
    ${T('#/progress', 'flame', 'Progress', page === 'progress')}
    ${T('#/settings', 'settings', 'Settings', page === 'settings')}
  </nav>`;
};
async function createSheet() {
  const { openModal, Modal } = await import('./ui.js');
  openModal((done) => html`<${Modal} title="Create" onClose=${() => done()}><div class="next-steps">${createItems().map((i) => html`<button type="button" class="step" onClick=${() => (done(), i.run())}><${Icon} n=${i.icon} size="22" /><b>${i.label}</b></button>`)}</div><//>`);
}

const Missing = () => html`<${Empty} icon="search" title="This page isn’t here"><p>The set may have been deleted, or it lives in a different browser.</p><${LinkBtn} kind="primary" href="#/library">Go to your library<//><//>`;

function Page({ route }) {
  const [a, b, c, d] = route.seg;
  switch (a) {
    case undefined: return html`<${Home} />`;
    case 'library': return html`<${Library} tab=${b || 'sets'} />`;
    case 'explore': return html`<${Explore} />`;
    case 'search': return html`<${SearchPage} q=${route.q.get('q') || ''} />`;
    case 'create': return html`<${Editor} key="new" folderId=${route.q.get('folder')} />`;
    case 'import': return html`<${ImportPage} into=${route.q.get('into')} folderId=${route.q.get('folder')} />`;
    case 'progress': return html`<${ProgressPage} />`;
    case 'settings': return html`<${SettingsPage} />`;
    case 'guides': return html`<${GuideNew} />`;
    case 'guide': return db.guides.has(b) ? html`<${GuidePage} key=${b} id=${b} />` : html`<${Missing} />`;
    case 'practice': return b === 'new' ? html`<${PracticeNew} preset=${route.q.get('set')} />` : db.tests.has(b) ? html`<${PracticeResult} key=${b} id=${b} />` : html`<${Missing} />`;
    case 'shared': return html`<${SharedPage} key=${b} body=${b} />`;
    case 'set': {
      if (!db.sets.has(b)) return html`<${Missing} />`;
      if (c === 'edit') return html`<${Editor} key=${b} id=${b} />`;
      if (c === 'print') return html`<${PrintPage} key=${b} id=${b} />`;
      return html`<${SetPage} key=${b} id=${b} />`;
    }
    case 'folder': return db.folders.has(b) ? html`<${FolderPage} key=${b} id=${b} />` : html`<${Missing} />`;
    default: return html`<${Missing} />`;
  }
}

function Guarded({ children }) {
  const [error, reset] = useErrorBoundary((e) => console.error(e));
  if (!error) return children;
  return html`<div class="boot"><div class="stack" style="justify-items:center"><h1>Something went wrong here</h1><p>Your sets are safe. Going back usually fixes it.</p><p class="small muted">${String(error.message || error)}</p><${Btn} kind="primary" onClick=${() => (reset(), go('/library'))}>Back to your library<//></div></div>`;
}

function App() {
  useStore();
  const [route, setRoute] = useState(parseRoute);
  const [drawer, setDrawer] = useState(false);
  useEffect(() => {
    const f = () => {
      stopSpeaking();
      setDrawer(false);
      setRoute(parseRoute());
      scrollTo(0, 0);
    };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  const [a, b, c] = route.seg;
  const deck = (a === 'set' || a === 'folder') && STUDY[c] ? getDeck(a, b) : null;
  const title = deck?.title || (a === 'set' && db.sets.get(b)?.title) || (a === 'folder' && db.folders.get(b)?.title);
  useEffect(() => {
    document.title = title ? `${title} | SUIZLET` : 'SUIZLET';
  }, [title]);
  if (a === 'practice' && b === 'run') return html`<${Guarded} key="run"><${PracticeRun} /><//>`;
  if (deck) return html`<${Guarded} key=${route.visit}><${STUDY[c]} key=${`${deck.key}/${c}`} deck=${deck} /><//>`;
  return html`<div class=${drawer ? 'drawer' : ''}>
    <${Top} q=${route.q.get('q') || ''} onMenu=${() => (matchMedia('(max-width: 760px)').matches ? setDrawer(!drawer) : store.setSetting({ sidebar: !settings().sidebar }))} />
    <button type="button" class="drawer-scrim" aria-label="Close menu" onClick=${() => setDrawer(false)}></button>
    <div class="layout">
      <${Side} page=${a} />
      <main class="main" id="main"><${Guarded} key=${route.visit}><${Page} route=${route} /><//></main>
    </div>
    <${Tabbar} page=${a} />
  </div>`;
}

// ---------- Theme ----------
const darkMq = matchMedia('(prefers-color-scheme: dark)');
export function applyTheme() {
  const t = settings().theme;
  const dark = t === 'dark' || (t === 'auto' && darkMq.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').content = dark ? '#0b0b2b' : '#f6f7fb';
  try {
    localStorage.setItem('suizlet-theme', t);
  } catch {
    /* theme still applies for this visit */
  }
}
darkMq.addEventListener?.('change', applyTheme);

await store.load();
applyTheme();
store.onSaveError((e) => toast(e?.name === 'QuotaExceededError' ? 'Your browser is out of storage space. Delete some sets with photos, then try again.' : 'Your last change could not be saved. Download a backup in Settings to be safe.', { ms: 9000 }));
const root = document.getElementById('app');
root.textContent = '';
render(html`<${App} />`, root);
if (!db.persistent) toast('This browser is blocking storage, so sets will be lost when you close the page. Private browsing often causes this.', { ms: 12000 });
if (setsByRecent().length) store.askPersist();
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
