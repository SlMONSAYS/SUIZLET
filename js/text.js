// Pure text helpers. No DOM access, so these run in Node tests too.

export const uid = () => {
  const a = new Uint8Array(9);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => (b % 36).toString(36)).join('') + Date.now().toString(36).slice(-4);
};

export function shuffle(list, rng = Math.random) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const pick = (list, rng = Math.random) => list[Math.floor(rng() * list.length)];
export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/** Small seedable generator, used by the tests. */
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', rarr: '→', larr: '←', deg: '°', times: '×', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', bull: '•', middot: '·', alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', micro: 'µ', plusmn: '±', le: '≤', ge: '≥', ne: '≠' };
export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
    }
    return Object.hasOwn(ENT, e) ? ENT[e] : m;
  });
}
/** HTML to plain text with line breaks kept. */
export function htmlToText(s) {
  return decodeEntities(
    String(s ?? '')
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<li[^>]*>/gi, '\n• ')
      .replace(/<\/(p|div|tr|h[1-6]|ul|ol)>/gi, '\n')
      .replace(/<\/t[dh]>/gi, ' ')
      .replace(/<[^>]+>/g, '')
  )
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
export const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const stripAccents = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');

/** Case, quotes, dashes and spacing made uniform. */
export function norm(s) {
  return String(s ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u200b-\u200f\u2060\ufeff]/g, '')
    .replace(/[‘’‛`´]/g, "'")
    .replace(/[“”„«»]/g, '"')
    .replace(/[‐‑‒–—−]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

/** norm() plus sentence punctuation removed. Keeps signs that carry meaning (x+1, -5, 3.14, 50%). */
export function loose(s) {
  const n = norm(s);
  const out = n
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
    .replace(/(\d)\.(?=\d)/g, '$1\u0001')
    .replace(/[.,!?;:"()[\]{}…¿¡•·]/g, ' ')
    .replace(/'/g, '')
    .replace(/(\p{L})-(?=\p{L})/gu, '$1 ')
    .replace(/(^|\s)-(?=\s|$)/g, ' ')
    .replace(/\u0001/g, '.')
    .replace(/\s+/g, ' ')
    .trim();
  return out || n;
}

/** Edit distance where swapping two neighbouring letters counts as one slip. */
export function editDistance(a, b, max = 99) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const w = b.length + 1;
  let pp = null;
  let p = Array.from({ length: w }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    let best = i;
    for (let j = 1; j < w; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + cost);
      if (pp && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, pp[j - 2] + 1);
      c[j] = v;
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    pp = p;
    p = c;
  }
  return p[w - 1];
}

/** Split list-style content ("a, b, c" or bulleted lines) into items; [] when it is not a list. */
export function splitList(s) {
  const t = String(s ?? '').trim();
  const clean = (x) => x.replace(/^\s*(?:[-•*–·]|\d{1,2}[.)])\s+/, '').replace(/^\s*(?:and|&)\s+/i, '').trim();
  let parts = t.split(/\n+/).map(clean).filter(Boolean);
  if (parts.length < 2) parts = t.split(/\s*;\s*/).map(clean).filter(Boolean);
  if (parts.length < 2) {
    parts = t.split(/,\s+/).map(clean).filter(Boolean);
    const last = parts[parts.length - 1];
    if (parts.length >= 2 && / and /i.test(last) && last.split(' ').length <= 6) parts.splice(-1, 1, ...last.split(/\s+and\s+/i));
  }
  return parts.length >= 2 ? parts : [];
}

export function fmtTime(sec) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`;
}
export const plural = (n, one, many = one + 's') => `${n.toLocaleString()} ${n === 1 ? one : many}`;
export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function parseDay(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}
/** Whole local days from today to the given day key (negative when past). */
export function daysUntil(key, now = new Date()) {
  const a = parseDay(key);
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((a - b) / 86400000);
}
