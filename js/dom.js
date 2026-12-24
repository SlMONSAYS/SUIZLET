// Browser helpers: files, clipboard, images, share links.
import { makeSet } from './store.js';

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const t = document.createElement('textarea');
    t.value = text;
    t.style.cssText = 'position:fixed;opacity:0;top:0';
    document.body.append(t);
    t.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      /* reported below */
    }
    t.remove();
    return ok;
  }
}
export function download(name, content, type = 'text/plain') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export const fileName = (s) => (s || 'set').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 60) || 'set';
export const readDataUrl = (blob) =>
  new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });
function loadImage(src) {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error('This image could not be read. Try a JPG or PNG.'));
    i.src = src;
  });
}
/** Shrink a photo so sets stay small. Returns { image, w, h }. */
export async function shrinkImage(blob, max = 900) {
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImage(url);
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * k));
    const h = Math.max(1, Math.round(img.naturalHeight * k));
    const small = blob.size < 150000 && k === 1 && /image\/(?:png|jpeg|gif|webp)/.test(blob.type);
    if (small) return { image: await readDataUrl(blob), w, h };
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    g.drawImage(img, 0, 0, w, h);
    return { image: c.toDataURL('image/jpeg', 0.84), w, h };
  } finally {
    URL.revokeObjectURL(url);
  }
}
export function pickFile(accept, multiple = false) {
  return new Promise((res) => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = accept;
    i.multiple = multiple;
    i.style.display = 'none';
    document.body.append(i);
    const done = (v) => {
      i.remove();
      res(v);
    };
    i.onchange = () => done([...i.files]);
    i.oncancel = () => done([]);
    i.click();
  });
}

// ---------- Share links: the whole set travels inside the link, nothing is uploaded ----------
const b64 = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const pump = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

export async function shareLink(set) {
  const data = { t: set.title, d: set.description || undefined, l: [set.termLang, set.defLang], c: set.cards.map((c) => [c.termRich || c.term, c.defRich || c.def, (c.termRich ? 1 : 0) | (c.defRich ? 2 : 0), c.choices].slice(0, c.choices ? 4 : c.termRich || c.defRich ? 3 : 2)) };
  const raw = new TextEncoder().encode(JSON.stringify(data));
  const body = typeof CompressionStream === 'undefined' ? `0${b64(raw)}` : `1${b64(await pump(raw, new CompressionStream('deflate-raw')))}`;
  return `${location.origin}${location.pathname}#/shared/${body}`;
}
export async function readShareLink(body) {
  let bytes = unb64(body.slice(1));
  if (body[0] === '1') bytes = await pump(bytes, new DecompressionStream('deflate-raw'));
  const d = JSON.parse(new TextDecoder().decode(bytes));
  return makeSet({
    title: d.t,
    description: d.d,
    termLang: d.l?.[0],
    defLang: d.l?.[1],
    cards: d.c.map(([a, b, rich = 0, choices]) => ({ term: rich & 1 ? '' : a, def: rich & 2 ? '' : b, termRich: rich & 1 ? a : null, defRich: rich & 2 ? b : null, choices })),
  });
}
export const isPhone = () => matchMedia('(pointer: coarse)').matches;
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

export function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas');
  c.className = 'confetti';
  c.width = innerWidth;
  c.height = innerHeight;
  document.body.append(c);
  const g = c.getContext('2d');
  const colors = ['#4a55f5', '#ffcd1f', '#23b26d', '#ff725b', '#98e3ff', '#b58cff'];
  const bits = Array.from({ length: 130 }, () => ({ x: c.width / 2 + (Math.random() - 0.5) * c.width * 0.5, y: c.height * 0.35, vx: (Math.random() - 0.5) * 13, vy: -Math.random() * 13 - 3, r: Math.random() * 6 + 4, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.35, c: colors[(Math.random() * colors.length) | 0] }));
  const here = location.hash;
  const t0 = performance.now();
  (function tick(t) {
    g.clearRect(0, 0, c.width, c.height);
    for (const b of bits) {
      b.vy += 0.33;
      b.vx *= 0.99;
      b.x += b.vx;
      b.y += b.vy;
      b.a += b.va;
      g.save();
      g.translate(b.x, b.y);
      g.rotate(b.a);
      g.fillStyle = b.c;
      g.fillRect(-b.r / 2, -b.r / 2, b.r, b.r * 0.6);
      g.restore();
    }
    if (t - t0 < 2600 && location.hash === here) requestAnimationFrame(tick);
    else c.remove();
  })(t0);
}
