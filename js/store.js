// All data lives in this browser (IndexedDB). An in-memory copy keeps the interface instant.
import { useEffect, useReducer } from '../vendor/preact.js';
import { uid, dayKey, parseDay } from './text.js';
import { cleanRich } from './rich.js';

const DB_NAME = 'suizlet';
const KINDS = ['sets', 'folders', 'guides', 'tests', 'progress', 'sessions', 'kv'];
export const db = { persistent: true, ready: false };
for (const k of KINDS) db[k] = new Map();

let idb = null;
const owner = new Map(); // card id -> set id
const subs = new Set();
const dirty = new Map(); // "kind\0key" -> [kind, key]
let timer = 0;
let channel = null;

export const emit = () => subs.forEach((f) => f());
export function useStore() {
  const [, bump] = useReducer((n) => n + 1, 0);
  useEffect(() => {
    subs.add(bump);
    return () => subs.delete(bump);
  }, []);
  return db;
}

const wrap = (req) => new Promise((res, rej) => ((req.onsuccess = () => res(req.result)), (req.onerror = () => rej(req.error))));

function openDb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => KINDS.forEach((k) => r.result.objectStoreNames.contains(k) || r.result.createObjectStore(k));
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('blocked'));
  });
}

export async function load() {
  try {
    idb = await openDb();
    idb.onversionchange = () => idb.close();
    const tx = idb.transaction(KINDS);
    await Promise.all(
      KINDS.map(async (k) => {
        const s = tx.objectStore(k);
        const [keys, vals] = await Promise.all([wrap(s.getAllKeys()), wrap(s.getAll())]);
        keys.forEach((key, i) => db[k].set(key, vals[i]));
      })
    );
  } catch (e) {
    console.warn('Storage unavailable', e);
    idb = null;
    db.persistent = false;
  }
  if (idb) takeNote();
  for (const s of db.sets.values()) claim(s);
  try {
    channel = new BroadcastChannel(DB_NAME);
    channel.onmessage = async ({ data }) => {
      if (!idb) return;
      for (const [kind, key] of data) {
        const v = await wrap(idb.transaction(kind).objectStore(kind).get(key));
        if (v === undefined) db[kind].delete(key);
        else {
          db[kind].set(key, v);
          if (kind === 'sets') claim(v);
        }
      }
      emit();
    };
  } catch {
    /* single-tab only */
  }
  addEventListener('pagehide', () => (noteUnsaved(), flush()));
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush());
  db.ready = true;
}

const claim = (set) => set.cards.forEach((c) => owner.set(c.id, set.id));

const inflight = new Map();
let lastFlush = 0;
export function save(kind, key) {
  dirty.set(`${kind}\0${key}`, [kind, key]);
  clearTimeout(timer);
  // The first change is written at once; a burst of typing is written four times a second.
  timer = setTimeout(flush, Math.max(0, 250 - (Date.now() - lastFlush)));
}

// The database can't finish a write while the page is closing, so anything unsaved is also noted here.
const NOTE = 'suizlet-unsaved';
let noted = false;
function noteUnsaved() {
  const list = [...new Map([...inflight, ...dirty]).values()];
  if (!list.length || !idb) return;
  try {
    localStorage.setItem(NOTE, JSON.stringify(list.map(([k, key]) => [k, key, db[k].get(key) ?? null])));
    noted = true;
  } catch {
    /* too large; the normal write below is still tried */
  }
}
function takeNote() {
  try {
    const list = JSON.parse(localStorage.getItem(NOTE) || '[]');
    noted = list.length > 0;
    for (const [k, key, v] of list) {
      if (!db[k] || (k === 'sets' && v && db.sets.get(key)?.updatedAt > v.updatedAt)) continue;
      if (v === null) db[k].delete(key);
      else db[k].set(key, v);
      save(k, key);
    }
  } catch {
    localStorage?.removeItem(NOTE);
  }
}
let onFail = () => {};
export const onSaveError = (f) => (onFail = f);

function write(list) {
  return new Promise((res, rej) => {
    const tx = idb.transaction([...new Set(list.map((x) => x[0]))], 'readwrite');
    for (const [kind, key] of list) {
      const v = db[kind].get(key);
      if (v === undefined) tx.objectStore(kind).delete(key);
      else tx.objectStore(kind).put(v, key);
    }
    tx.oncomplete = res;
    tx.onabort = tx.onerror = () => rej(tx.error || new Error('write failed'));
  });
}
export async function flush() {
  clearTimeout(timer);
  if (!dirty.size || !idb) return;
  lastFlush = Date.now();
  const list = [...dirty.values()];
  for (const [id, x] of dirty) inflight.set(id, x);
  dirty.clear();
  const landed = () => list.forEach((x) => inflight.get(x.join('\0')) === x && inflight.delete(x.join('\0')));
  try {
    await write(list);
  } catch {
    // iPhones can drop the database connection while the page is in the background, so reconnect once.
    try {
      idb = await openDb();
      await write(list);
    } catch (e) {
      landed();
      list.forEach((x) => dirty.has(x.join('\0')) || dirty.set(x.join('\0'), x));
      onFail(e);
      return;
    }
  }
  landed();
  if (noted && !inflight.size && !dirty.size) {
    noted = false;
    localStorage.removeItem(NOTE);
  }
  channel?.postMessage(list);
}

// ---------- Settings ----------
const DEFAULTS = { theme: 'auto', name: '', avatar: '🦉', sounds: true, rate: 1, voices: {}, grading: 'auto', newPerDay: 20, sidebar: true, autoSpeed: 'normal' };
export const settings = () => ({ ...DEFAULTS, ...(db.kv.get('settings') || {}) });
export function setSetting(patch) {
  db.kv.set('settings', { ...settings(), ...patch });
  save('kv', 'settings');
  emit();
}
export function setKv(key, value) {
  if (value === undefined) db.kv.delete(key);
  else db.kv.set(key, value);
  save('kv', key);
}

// ---------- Sets ----------
const str = (x, max = 20000) => (typeof x === 'string' ? x.slice(0, max) : x == null ? '' : String(x).slice(0, max));
const media = (x, type) => (typeof x === 'string' && new RegExp(`^data:${type}/[\\w.+-]+(?:;[\\w=.+-]+)*;base64,`, 'i').test(x) ? x : undefined);
const unit = (n) => Math.min(1, Math.max(0, Number(n) || 0));

/** Build a card from any source, keeping only known, safe fields. */
export function makeCard(raw = {}) {
  const c = { id: raw.id && typeof raw.id === 'string' ? raw.id : uid(), term: str(raw.term), def: str(raw.def) };
  for (const k of ['term', 'def']) {
    const r = raw[`${k}Rich`] ? cleanRich(str(raw[`${k}Rich`], 60000)) : null;
    if (r?.html) {
      c[`${k}Rich`] = r.html;
      c[k] = r.text;
    }
  }
  const im = media(raw.image, 'image');
  const ti = media(raw.termImage, 'image');
  const ta = media(raw.termAudio, 'audio');
  const da = media(raw.defAudio, 'audio');
  if (im) c.image = im;
  if (ti) c.termImage = ti;
  if (ta) c.termAudio = ta;
  if (da) c.defAudio = da;
  if (Array.isArray(raw.choices)) {
    const ch = raw.choices.map((x) => str(x, 1000)).filter((x) => x.trim());
    if (ch.length) c.choices = ch.slice(0, 7);
  }
  if (raw.point && typeof raw.point === 'object') c.point = { x: unit(raw.point.x), y: unit(raw.point.y) };
  return c;
}
export function makeSet(raw = {}) {
  const now = Date.now();
  const s = {
    id: raw.id && typeof raw.id === 'string' ? raw.id : uid(),
    title: str(raw.title, 300),
    description: str(raw.description, 5000),
    termLang: str(raw.termLang, 12) || 'en',
    defLang: str(raw.defLang, 12) || 'en',
    cards: (Array.isArray(raw.cards) ? raw.cards : []).filter((c) => c && typeof c === 'object').map(makeCard),
    createdAt: Number(raw.createdAt) || now,
    updatedAt: Number(raw.updatedAt) || now,
  };
  const img = raw.diagram && media(raw.diagram.image, 'image');
  if (img) s.diagram = { image: img, w: Number(raw.diagram.w) || 0, h: Number(raw.diagram.h) || 0 };
  if (/^\d{4}-\d\d-\d\d$/.test(raw.testDate || '')) s.testDate = raw.testDate;
  if (raw.tags && Array.isArray(raw.tags)) s.tags = raw.tags.map((t) => str(t, 40)).filter(Boolean);
  return s;
}
export function putSet(set, { touch = true } = {}) {
  if (touch) set.updatedAt = Date.now();
  db.sets.set(set.id, set);
  claim(set);
  save('sets', set.id);
  emit();
  return set;
}
export function deleteSet(id) {
  const gone = { set: db.sets.get(id), progress: db.progress.get(id), session: db.sessions.get(id), folders: [] };
  for (const f of db.folders.values())
    if (f.items.some((i) => i.id === id)) {
      gone.folders.push([f.id, f.items]);
      f.items = f.items.filter((i) => i.id !== id);
      save('folders', f.id);
    }
  for (const k of ['sets', 'progress', 'sessions']) {
    db[k].delete(id);
    save(k, id);
  }
  emit();
  return () => {
    if (!gone.set) return;
    db.sets.set(id, gone.set);
    if (gone.progress) db.progress.set(id, gone.progress);
    if (gone.session) db.sessions.set(id, gone.session);
    for (const [fid, items] of gone.folders) {
      const f = db.folders.get(fid);
      if (f) {
        f.items = items;
        save('folders', fid);
      }
    }
    for (const k of ['sets', 'progress', 'sessions']) save(k, id);
    claim(gone.set);
    emit();
  };
}
/** A copy with fresh ids, so its progress is separate. */
export function copyOf(set, title = `${set.title} (copy)`) {
  const { testDate, ...rest } = structuredClone(set);
  return makeSet({ ...rest, id: null, title, createdAt: null, updatedAt: null, cards: rest.cards.map((c) => ({ ...c, id: null })) });
}
export const setsByRecent = () => [...db.sets.values()].sort((a, b) => lastUsed(b.id) - lastUsed(a.id));
export const lastUsed = (id) => Math.max(db.sessions.get(id)?.at || 0, db.sets.get(id)?.updatedAt || 0);
export const setOfCard = (cardId) => db.sets.get(owner.get(cardId));

// ---------- Folders ----------
export function putFolder(f) {
  const folder = { id: f.id || uid(), title: str(f.title, 200), items: f.items || [], tags: f.tags || [], createdAt: f.createdAt || Date.now(), updatedAt: Date.now() };
  db.folders.set(folder.id, folder);
  save('folders', folder.id);
  emit();
  return folder;
}
export function deleteFolder(id) {
  const old = db.folders.get(id);
  db.folders.delete(id);
  db.sessions.delete(`folder:${id}`);
  save('folders', id);
  save('sessions', `folder:${id}`);
  emit();
  return () => {
    db.folders.set(id, old);
    save('folders', id);
    emit();
  };
}

/** Anything that can be studied: a set, or a whole folder at once. */
export function getDeck(kind, id) {
  if (kind === 'set') {
    const s = db.sets.get(id);
    return s && { key: id, kind, id, title: s.title || 'Untitled set', cards: s.cards, set: s, path: `#/set/${id}` };
  }
  const f = db.folders.get(id);
  if (!f) return null;
  const sets = f.items.map((i) => db.sets.get(i.id)).filter(Boolean);
  return { key: `folder:${id}`, kind, id, title: f.title, cards: sets.flatMap((s) => s.cards), folder: f, path: `#/folder/${id}` };
}

// ---------- Progress ----------
// Per card: c/w = right/wrong counts, run = right in a row, miss = last answer was wrong,
// ln = Learn stage 0-2, star, srs = spaced repetition schedule.
const NONE = Object.freeze({ c: 0, w: 0, run: 0, ln: 0, miss: false, star: false, srs: null });
export const prog = (cardId) => db.progress.get(owner.get(cardId))?.[cardId] || NONE;
export function editProg(cardId, patch, quiet) {
  const sid = owner.get(cardId);
  if (!sid) return;
  let rec = db.progress.get(sid);
  if (!rec) db.progress.set(sid, (rec = {}));
  rec[cardId] = { ...NONE, ...rec[cardId], ...patch };
  save('progress', sid);
  if (!quiet) emit();
}
export function recordAnswer(cardId, correct, extra = {}) {
  const p = prog(cardId);
  editProg(cardId, { c: p.c + (correct ? 1 : 0), w: p.w + (correct ? 0 : 1), run: correct ? p.run + 1 : 0, miss: !correct, at: Date.now(), ...extra }, true);
  logStudy(owner.get(cardId));
}
/** Turn the answer just recorded as wrong into a right one. */
export function overrideAnswer(cardId, before, extra = {}) {
  editProg(cardId, { ...before, c: before.c + 1, run: before.run + 1, miss: false, at: Date.now(), ...extra }, true);
}
export function status(cardId) {
  const p = prog(cardId);
  if (!(p.c + p.w)) return 'new';
  return p.run >= 2 || (p.ln === 2 && p.run >= 1) ? 'mastered' : 'learning';
}
export function counts(cards) {
  const n = { new: 0, learning: 0, mastered: 0 };
  for (const c of cards) n[status(c.id)]++;
  return n;
}
export const toggleStar = (cardId) => editProg(cardId, { star: !prog(cardId).star });
export function resetProgress(cards) {
  for (const c of cards) editProg(c.id, { ...NONE, star: prog(c.id).star }, true);
  emit();
}

// ---------- Study sessions (place in a set, options, best scores) ----------
export const session = (key) => db.sessions.get(key) || {};
export function editSession(key, patch, quiet = true) {
  db.sessions.set(key, { ...session(key), ...patch });
  save('sessions', key);
  if (!quiet) emit();
}
/** Keeps the best five results. lower = true when a smaller number wins (Match). */
export function addScore(key, game, value, lower = false) {
  const best = { ...(session(key).best || {}) };
  const list = [...(best[game] || []), { v: value, at: Date.now() }].sort((a, b) => (lower ? a.v - b.v : b.v - a.v)).slice(0, 5);
  const isBest = list[0].v === value && (list.length === 1 || list[1].v !== value || list[0].at !== list[1].at);
  const first = !(best[game] || []).length;
  best[game] = list;
  editSession(key, { best });
  return { list, isBest, first };
}

// ---------- Activity ----------
export const activity = () => db.kv.get('activity') || { days: {} };
export function logStudy(setId, n = 1) {
  const a = activity();
  const k = dayKey();
  const d = a.days[k] || { n: 0, sets: [], hours: [] };
  d.n += n;
  if (setId && !d.sets.includes(setId)) d.sets.push(setId);
  const h = new Date().getHours();
  if (!d.hours.includes(h)) d.hours.push(h);
  a.days[k] = d;
  setKv('activity', a);
}
/** Days in a row up to today; still alive if today has not been studied yet. */
export function streak(now = new Date()) {
  const { days } = activity();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days[dayKey(d)]) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days[dayKey(d)]) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
export function bestStreak() {
  const keys = Object.keys(activity().days).sort();
  let best = 0;
  let run = 0;
  let prev = null;
  for (const k of keys) {
    const d = parseDay(k);
    const next = prev && new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 1);
    run = next && dayKey(next) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

// ---------- Backup ----------
export function backup() {
  const out = { app: 'suizlet', version: 1, exportedAt: new Date().toISOString() };
  for (const k of ['sets', 'folders', 'guides', 'tests']) out[k] = [...db[k].values()];
  for (const k of ['progress', 'sessions', 'kv']) out[k] = Object.fromEntries(db[k]);
  return out;
}
const plain = (x) => x && typeof x === 'object' && !Array.isArray(x);
/** Merge a backup into this browser. Items with the same id are replaced by the backup's version. */
export function restore(data) {
  if (!plain(data) || data.app !== 'suizlet' || !Array.isArray(data.sets)) throw new Error('This file is not a SUIZLET backup.');
  let n = 0;
  for (const raw of data.sets) {
    if (!plain(raw)) continue;
    const s = makeSet(raw);
    db.sets.set(s.id, s);
    claim(s);
    save('sets', s.id);
    n++;
  }
  for (const f of data.folders || []) if (plain(f) && f.id) putFolder({ ...f, items: (f.items || []).filter((i) => plain(i) && typeof i.id === 'string') });
  for (const g of data.guides || []) if (plain(g) && g.id) (db.guides.set(g.id, { id: str(g.id), title: str(g.title, 300), text: str(g.text, 2e6), createdAt: Number(g.createdAt) || Date.now() }), save('guides', g.id));
  for (const t of data.tests || []) if (plain(t) && t.id && Array.isArray(t.items)) (db.tests.set(t.id, t), save('tests', t.id));
  for (const [k, v] of Object.entries(plain(data.progress) ? data.progress : {}))
    if (plain(v) && db.sets.has(k)) {
      db.progress.set(k, Object.fromEntries(Object.entries(v).filter(([, p]) => plain(p)).map(([id, p]) => [id, { ...NONE, ...p }])));
      save('progress', k);
    }
  for (const [k, v] of Object.entries(plain(data.sessions) ? data.sessions : {}))
    if (plain(v)) {
      db.sessions.set(k, v);
      save('sessions', k);
    }
  const kv = plain(data.kv) ? data.kv : {};
  if (plain(kv.settings)) setKv('settings', { ...settings(), ...kv.settings });
  if (plain(kv.activity?.days)) setKv('activity', { days: { ...kv.activity.days, ...activity().days } });
  if (plain(kv.badges)) setKv('badges', { ...kv.badges, ...(db.kv.get('badges') || {}) });
  emit();
  return n;
}
export async function wipe() {
  for (const k of KINDS) {
    for (const key of [...db[k].keys()]) save(k, key);
    db[k].clear();
  }
  owner.clear();
  await flush();
  emit();
}
export async function askPersist() {
  try {
    return (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false;
  } catch {
    return false;
  }
}
