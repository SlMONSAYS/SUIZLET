// Turns pasted text into cards. Pure: no DOM access, no network.
//
// Auto mode tries, in order: a copied set page, code boxes and JSON, tables, strong separators
// (tab, ||, ::), question/answer labels, hand-typed lists, blocks, numbered groups, plain lines, prose.
// Anything left out is reported in `skipped`, and `guess` is true when the layout was ambiguous.
import { loose } from './text.js';

export const LAYOUTS = [
  ['auto', 'Work it out for me'],
  ['tab', 'Tab between term and definition'],
  ['dash', 'Dash:  term - definition'],
  ['colon', 'Colon:  term: definition'],
  ['equals', 'Equals:  term = definition'],
  ['arrow', 'Arrow:  term → definition'],
  ['bar', 'Bar:  term | definition'],
  ['comma', 'Comma:  term, definition'],
  ['semicolon', 'Semicolon:  term; definition'],
  ['lines', 'Term on one line, definition on the next'],
  ['halves', 'All the terms first, then all the definitions'],
  ['blocks', 'Blank line between cards'],
  ['terms', 'Terms only, no definitions'],
  ['notes', 'Class notes or paragraphs'],
  ['custom', 'Custom separators'],
];

const clean = (s) => String(s ?? '').replace(/\u0003/g, '\n').replace(/[ \t]+\n/g, '\n').trim();
const card = (term, def) => ({ term: clean(term), def: clean(def) });
const words = (s) => s.split(/\s+/).filter(Boolean).length;
const NUM = /^\s*\(?(\d{1,3})[.)](?:\s+|$)/;
const DOT = /^\s*(?:[-•*▪◦‣·●○–]|\[[ x]?\])\s+/i;
const LETTER = /^\s*([a-z])[.)]\s+/i;

/** Bold and inline-code marks as chat apps copy them. */
const unmark = (s) => s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/(^|\s)__(.+?)__(?=\s|$|[:.,])/g, '$1$2').replace(/`([^`\n]+)`/g, '$1');

function prepare(input) {
  return String(input ?? '')
    .replace(/\r\n?|[\u2028\u2029\u0085]/g, '\n')
    .replace(/[\u200b-\u200d\u2060\ufeff]/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/：/g, ': ')
    .replace(/｜｜|\\\|\\\|/g, '||')
    .replace(/ ?(?:\[cite: ?[\d, ]+\]|【[^】\n]*】)/g, '');
}

// ---------- Tables ----------

/** Delimited text with quoted fields, as spreadsheets write it. */
export function parseDelimited(text, delim) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const end = () => {
    row.push(cell);
    cell = '';
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (ch === '"' && !cell.trim()) {
      quoted = true;
      cell = '';
    } else if (ch === delim) end();
    else if (ch === '\n') {
      end();
      rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell || row.length) {
    end();
    rows.push(row);
  }
  return rows.map((r) => r.map(clean)).filter((r) => r.some(Boolean));
}

const LANG = /^(?:english|spanish|español|french|français|german|deutsch|italian|italiano|portuguese|latin|chinese|mandarin|hanzi|japanese|kanji|korean|arabic|hebrew|russian|polish|dutch|swedish|norwegian|danish|finnish|greek|turkish|hindi|vietnamese|thai|ukrainian|czech|asl)$/i;
const bare = (s) => s.replace(/\(.*?\)/g, '').replace(/[*:]/g, '').trim();
const headWord = (re) => (s) => { const b = bare(s); return b && words(b) <= 4 && b.length <= 34 && re.test(b); };
const isTermHead = headWord(/^(?:.*\b)?(?:terms?|words?|vocab(?:ulary)?|front|questions?|concepts?|phrases?|symbols?|prompt|key ?words?)$/i);
const isDefHead = headWord(/^(?:.*\b)?(?:definitions?|meanings?|back|answers?|translations?|descriptions?|explanations?|response)$/i);
const POS = /^(?:n|v|adj|adv|noun|verb|adjective|adverb|prep|preposition|conj|conjunction|pron|pronoun|interj|phrase|idiom|m|f|nf|nm|pl|sing|masc|fem)\.?(?:\s*[/,]\s*(?:n|v|adj|adv|noun|verb|adjective|adverb)\.?)?$/i;
const BROKEN = /^(?:#(?:N\/A|REF!|VALUE!|NAME\?|ERROR!|DIV\/0!|NUM!|NULL!)|Loading\.\.\.)$/;

/** Find the header row, if there is one, and the columns that hold terms and definitions. */
export function tableInfo(rows) {
  const width = Math.max(0, ...rows.map((r) => r.length));
  for (let r = 0; r < Math.min(rows.length, 6); r++) {
    const cells = Array.from({ length: width }, (_, i) => (rows[r][i] || '').trim());
    const ts = cells.map((c, i) => (isTermHead(c) ? i : -1)).filter((i) => i >= 0);
    const ds = cells.map((c, i) => (isDefHead(c) ? i : -1)).filter((i) => i >= 0);
    if (ts.length && ds.length) {
      if (ts.length === ds.length && ts.length > 1) return { width, header: r + 1, term: ts[0], def: ds[0], blocks: ts.map((t, i) => [t, ds[i]]), head: cells };
      return { width, header: r + 1, term: ts[0], def: ds.find((d) => d !== ts[0]) ?? ds[0], head: cells };
    }
    const names = cells.findIndex((c) => /^(?:full )?name$/i.test(bare(c)));
    if (ts.length && names >= 0 && names !== ts[0]) return { width, header: r + 1, term: ts[0], def: names, head: cells };
    const ls = cells.map((c, i) => (LANG.test(bare(c)) ? i : -1)).filter((i) => i >= 0);
    if (ls.length >= 2) return { width, header: r + 1, term: ls[0], def: ls[ls.length - 1], head: cells };
  }
  // No header: drop title rows, then skip empty, counting and part-of-speech columns.
  const filledIn = (r) => r.filter((c) => c.trim()).length;
  const usual = rows.map(filledIn).sort((a, b) => a - b)[Math.floor(rows.length / 2)] || 0;
  let header = 0;
  while (usual >= 2 && header < rows.length - 1 && filledIn(rows[header]) < 2) header++;
  const body = rows.slice(header);
  const col = (i) => body.map((r) => (r[i] || '').trim()).filter(Boolean);
  let useful = [];
  for (let i = 0; i < width; i++) {
    const c = col(i);
    const counting = c.length > 1 && c.every((v, k) => /^\d+[.)]?$/.test(v) && (!k || parseInt(v, 10) === parseInt(c[k - 1], 10) + 1));
    if (c.length >= Math.max(1, body.length * 0.3) && !(counting && width > 2)) useful.push(i);
  }
  if (useful.length > 2) useful = useful.filter((i) => !col(i).every((v) => POS.test(v)));
  let [term = 0, def = term === 0 ? 1 : 0] = useful;
  if (useful.length > 2) {
    // Characters, reading, meaning: use the meaning rather than the reading.
    const share = (i, re) => col(i).filter((v) => re.test(v)).length / (col(i).length || 1);
    const last = useful[2];
    if (share(term, /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/) > 0.7 && share(last, /^[\x20-\x7e’]+$/) > 0.7 && share(def, /[^\x20-\x7e’]/) > 0.5) def = last;
  }
  return { width, header, term, def, head: null };
}
export function tableToCards(rows, { term, def, header = 0, blocks }) {
  const val = (r, i) => (BROKEN.test((r[i] || '').trim()) ? '' : r[i]);
  const body = rows.slice(Number(header));
  return (blocks || [[term, def]]).flatMap(([t, d]) => body.map((r) => card(val(r, t), val(r, d)))).filter((c) => c.term || c.def);
}

function splitBars(line) {
  const cells = [];
  let cur = '';
  const s = line.trim().replace(/^\|/, '');
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && s[i + 1] === '|') {
      cur += '|';
      i++;
    } else if (s[i] === '|') {
      cells.push(cur);
      cur = '';
    } else cur += s[i];
  }
  if (cur.trim()) cells.push(cur);
  return cells.map((c) => clean(unmark(c.replace(/<br\s*\/?>/gi, '\n'))));
}
function markdownTable(text) {
  const lines = text.split('\n');
  const rule = lines.findIndex((l, i) => i && /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(l));
  if (rule < 1) return null;
  const rows = [splitBars(lines[rule - 1])];
  const skipped = [];
  lines.forEach((l, i) => {
    if (i === rule || i === rule - 1 || !l.trim()) return;
    if (i > rule && /\|/.test(l) && !/^\s*\|?\s*:?-{2,}/.test(l)) rows.push(splitBars(l));
    else if (!/^\s*\|?\s*:?-{2,}/.test(l)) skipped.push(l.trim());
  });
  return rows.length > 1 ? { rows, skipped } : null;
}

// ---------- Copied set page, JSON, labels ----------

const PAGE_JUNK = /^(?:your stats|original|alphabetical|you(?:'|’)ve (?:started|begun|learned|not|been).*|keep it up!?|select (?:these|all) \d+|star(?:red)?(?: \(\d+\))?|edit|audio|(?:still learning|not studied|mastered|know) \(\d+\)|you haven.t (?:studied|answered).*|add or remove terms|see more|show more|top creator.*|view this set|save|share|report)$/i;
function pageCopy(text) {
  const m = /(?:^|\n)[^\n]*\b(?:terms|flashcards|cards) in this set[ \t]*(?:\((\d+)\))?[^\n]*\n([\s\S]*)/i.exec(text);
  if (!m) return null;
  const lines = m[2].split('\n').map(clean).filter((l) => l && !PAGE_JUNK.test(l));
  if (lines.length < 2 || lines.filter((l) => l.includes('\t')).length > 1) return null;
  const want = m[1] ? Number(m[1]) : Math.floor(lines.length / 2);
  const n = Math.min(want, Math.floor(lines.length / 2));
  const cards = Array.from({ length: n }, (_, i) => card(lines[i * 2], lines[i * 2 + 1]));
  return { cards, format: 'page', want, guess: lines.length < want * 2 || !m[1], skipped: m[1] ? [] : lines.slice(n * 2) };
}

function fromJson(data) {
  const list = Array.isArray(data) ? data : ['cards', 'terms', 'flashcards', 'notes', 'questions'].map((k) => data?.[k]).find(Array.isArray);
  if (!list) return null;
  const get = (o, keys) => {
    const k = Object.keys(o).find((x) => keys.includes(x.toLowerCase()) && o[x] != null);
    return !k ? '' : Array.isArray(o[k]) ? o[k].join('\n') : typeof o[k] === 'object' ? '' : String(o[k]);
  };
  const cards = list
    .map((o) => (Array.isArray(o) ? card(o[0], o[1]) : o && typeof o === 'object' ? card(get(o, ['term', 'front', 'question', 'word', 'q', 'prompt', 'name', 'key']), get(o, ['definition', 'def', 'back', 'answer', 'meaning', 'a', 'translation', 'value', 'description'])) : null))
    .filter((c) => c && (c.term || c.def));
  return cards.length ? cards : null;
}

const NOISE = /^(?:[-*_=~#]{3,}|(?:flash)?card\s*#?\d+[:.]?|page\s*\d+(?:\s*of\s*\d+)?|end(?: of cards| \d+)?|copy code|(?:name|date|period|class|teacher|score|hour|block)\s*:\s*[_\s./]*|(?:see|read|refer to|look at)\b.{0,30}\b(?:pp?\.|pages?|ch(?:apter)?\.?|slides?|diagram|fig(?:ure)?\.?)\s*\w*\s*\d*)$/i;
const CHAT = /^(?:let me know|would you like|do you want|want me to|if you(?:'|’)?d? (?:want|need|like|would)|hope (?:this|these)|good luck|feel free|i can also|happy studying|need (?:more|anything)|here (?:are|is)|here(?:'|’)s|sure[,!]|got it[,!.]|of course[,!])/i;
const PART = /^(?:and )?(?:here(?:'|’)s |now )?(?:part \d+|continu(?:ing|ed)|the rest)\b.{0,20}:$/i;
const SECTION = /^(?:[IVX]{1,5}\.\s+\p{Lu}|(?:chapter|unit|section|lesson|lecture|part|topic|module|week)\s+\d+\b\s*(?:[:.–—-]|$))/iu;
const ASIDE = /^(?:note|tip|reminder|hint|warning|nb|p\.?s\.?|disclaimer|heads up)$/i;

function labelled(lines) {
  const Q = /^\s*(?:\d+[.)]\s*)?(?:(?:question|front|term|word|side a)\s*\d*\s*[:.)]|q\s*\d+\s*[:.)]|q\s*:)\s*(.*)$/i;
  const A = /^\s*(?:(?:answer|back|definition|def|meaning|side b)\s*\d*\s*[:.)]|a\s*\d+\s*[:.)]|a\s*:)\s*(.*)$/i;
  const cards = [];
  const skipped = [];
  let side = null;
  let blank = false;
  for (const l of lines) {
    if (!l.trim()) {
      blank = true;
      continue;
    }
    const q = Q.exec(l);
    const a = !q && A.exec(l);
    if (q) {
      cards.push({ term: q[1], def: '' });
      side = 'term';
    } else if (a && cards.length && side === 'term') {
      cards[cards.length - 1].def = a[1];
      side = 'def';
    } else if (NOISE.test(l.trim())) {
      /* ruled line or card number */
    } else if (side && !(blank && (side === 'def' || CHAT.test(l.trim())))) cards[cards.length - 1][side] += `\n${l}`;
    else skipped.push(l.trim());
    blank = false;
  }
  const done = cards.map((c) => card(c.term, c.def));
  const pairs = done.filter((c) => c.term && c.def).length;
  return pairs >= Math.max(1, done.length * 0.6) && (pairs > 1 || lines.filter((l) => l.trim()).length <= 4) ? { cards: done, skipped } : null;
}

// ---------- Separators ----------

const SEP = {
  dbar: /\s*\|\|\s*/,
  dcolon: /\s*::\s*/,
  arrow: /\s*(?:→|⇒|⟶|=>|-+>|–>)\s*/,
  dash: /\s+(?:[-–—]{1,2}|~)\s+|\s*—\s*/,
  colon: /\s*:\s+/,
  equals: /\s+=\s+/,
  bar: /\s*\|\s*/,
  gap: /\s{3,}/,
};
const LOOSE = { ...SEP, colon: /\s*:\s*/, equals: /\s*=\s*/, comma: /\s*,\s*/, semicolon: /\s*;\s*/, tab: /[ ]*\t+[ ]*/ };
const JOINED_DASH = /^(.*?[\p{L}\p{N})'"’”]{2})-\s+(?=\S)/u; // "Monarchy- rule by a king"
const SPEECH = /^([\p{L}'’ -]{2,40}?\s*\((?:n|v|adj|adv|noun|verb|adjective|adverb|prep|conj|pron|interj|m|f|pl)\.?\))\s*[-–—:]?\s+(?=\S)/iu;
const ABBR = /\b(?:Dr|Mr|Mrs|Ms|St|Jr|Sr|vs|No|Mt|etc|approx|U\.S|e\.g|i\.e)\./g;
const goodLeft = (s) => {
  const t = s.trim();
  return !!t && t.length <= 90 && words(t) <= 12 && !/[.!?]["”)]?\s+\p{Lu}/u.test(t.replace(ABBR, ''));
};

/** Every separator that could split this line, as { type: [start, end] }. */
function splitsOf(line) {
  const out = {};
  for (const [k, re] of Object.entries(SEP)) {
    const m = re.exec(line);
    if (m && m.index > 0 && line.slice(m.index + m[0].length).trim() && goodLeft(line.slice(0, m.index))) out[k] = [m.index, m.index + m[0].length];
  }
  const j = !out.dash && JOINED_DASH.exec(line);
  if (j && goodLeft(j[1])) out.dash = [j[1].length, j[0].length];
  const p = SPEECH.exec(line);
  if (p) out.speech = [p[1].length, p[0].length];
  return out;
}
const earliest = (s) => Object.entries(s).sort((a, b) => a[1][0] - b[1][0])[0];
const cut = (line, [a, b]) => card(line.slice(0, a), line.slice(b));

const startsLower = (s) => /^[\p{Ll}(,;&]/u.test(s.trim());
const endsOpen = (s) => /(?:[-,;–&]|\b(?:a|an|the|of|and|or|to|in|on|by|for|with|from|that|is|are|as|at|which|into|between|be|than|must|can|when|its|their))$/i.test(s.trim());
function glue(a, b) {
  // Put a word split by a hyphen at the end of a line back together.
  if (/\p{L}-$/u.test(a) && /^\p{Ll}/u.test(b.trim())) return a.slice(0, -1) + b.trim();
  return `${a} ${b.trim()}`;
}

/** Work out whether lines carry numbering or bullets, and return a function that removes it. */
function bulletInfo(lines) {
  const full = lines.filter((l) => l.trim());
  const nums = full.map((l) => NUM.exec(l)).map((m) => (m ? Number(m[1]) : null));
  const seq = nums.filter((n) => n !== null);
  const rising = seq.filter((n, i) => i && (n > seq[i - 1] || n === 1)).length;
  const numbered = seq.length >= 2 && rising >= (seq.length - 1) * 0.7;
  const letters = full.map((l) => LETTER.exec(l)?.[1].toLowerCase()).filter(Boolean);
  const lettered = letters.length >= 2 && letters[0] === 'a' && letters[1] === 'b' && letters.length / full.length >= 0.5;
  const strip = (l) => (DOT.test(l) ? l.replace(DOT, '') : numbered && NUM.test(l) ? l.replace(NUM, '') : lettered ? l.replace(LETTER, '') : l);
  return { strip, numbered, has: (l) => DOT.test(l) || (numbered && NUM.test(l)) || (lettered && LETTER.test(l)), isNum: (l) => numbered && NUM.test(l), numCount: numbered ? seq.length : 0 };
}

/** Lines split by one strong separator. Lines without it continue the definition above. */
function strong(lines, re, { keepAfterBlank }) {
  const cards = [];
  const skipped = [];
  let joined = 0;
  let blank = false;
  const info = bulletInfo(lines.filter((l) => re.test(l)));
  const end = lines.findLastIndex((l) => l.trim());
  for (const [i, raw] of lines.entries()) {
    if (!raw.trim()) {
      blank = true;
      continue;
    }
    const line = info.strip(raw);
    const m = re.exec(line);
    if (m) cards.push(card(unmark(line.slice(0, m.index)), unmark(line.slice(m.index + m[0].length))));
    else if (!cards.length || NOISE.test(raw.trim()) || /^#{1,6}\s/.test(raw) || PART.test(raw.trim()) || (i === end && CHAT.test(raw.trim())) || (blank && (CHAT.test(raw.trim()) || (!keepAfterBlank && !startsLower(raw))))) {
      if (!NOISE.test(raw.trim())) skipped.push(raw.trim());
    } else {
      const last = cards[cards.length - 1];
      last.def = clean(`${last.def}\n${unmark(raw)}`);
      joined++;
    }
    blank = false;
  }
  return { cards: cards.filter((c) => c.term || c.def), joined, skipped };
}

/** Hand-typed lists: "term - definition", mixed separators, wrapped lines, headings between groups. */
function list(lines) {
  const rows = [];
  let blank = false;
  const info = bulletInfo(lines);
  for (const raw of lines) {
    if (!raw.trim()) {
      blank = true;
      continue;
    }
    if (NOISE.test(raw.trim())) {
      blank = true;
      continue;
    }
    const line = unmark(info.strip(raw)).trim();
    rows.push({ raw: raw.trim(), line, blank, bullet: info.has(raw), hash: /^#{1,6}\s/.test(raw) || SECTION.test(line), s: splitsOf(line) });
    blank = false;
  }
  const leads = rows.filter((r) => Object.keys(r.s).length && !r.hash);
  if (!leads.length) return null;
  const tally = {};
  for (const r of leads) {
    const k = earliest(r.s)[0];
    tally[k] = (tally[k] || 0) + 1;
  }
  const [main, n] = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
  const dominant = n / leads.length >= 0.7 ? main : null;
  // A line that wraps from the one above does not count against the list.
  const body = rows.filter((r, i) => !(i && !Object.keys(r.s).length && !r.bullet && !r.blank && (startsLower(r.line) || endsOpen(rows[i - 1].line))));
  const share = leads.length / (body.length || 1);
  const bulletLeads = leads.filter((r) => r.bullet).length / leads.length >= 0.6;
  const longest = Math.max(...rows.map((r) => r.line.length));
  const cards = [];
  const skipped = [];
  let joined = 0;
  rows.forEach((r, i) => {
    const keys = Object.keys(r.s);
    const isAside = keys.length && i === rows.length - 1 && ASIDE.test(cut(r.line, earliest(r.s)[1]).term) && (r.blank || words(r.line) > 7);
    if (keys.length && !r.hash && !isAside && !(r.blank && CHAT.test(r.line))) {
      cards.push(cut(r.line, (dominant && r.s[dominant]) || earliest(r.s)[1]));
      return;
    }
    const last = cards[cards.length - 1];
    const wrapped = startsLower(r.line) || endsOpen(rows[i - 1]?.line || '');
    const heading = r.hash || r.blank || (bulletLeads && !r.bullet && !!rows[i + 1]?.bullet);
    if (!last || isAside || (heading && !(wrapped && !r.hash && !r.blank)) || (r.blank && !wrapped) || CHAT.test(r.line)) {
      skipped.push(r.raw);
      return;
    }
    const full = rows[i - 1].line.length >= longest * 0.7;
    last.def = clean(r.bullet ? `${last.def}\n• ${r.line}` : wrapped || full ? glue(last.def, r.line) : `${last.def}\n${r.line}`);
    joined++;
  });
  return { cards, skipped, joined, share, count: leads.length, total: body.length, format: dominant || 'mixed', perLine: rows.reduce((a, r) => a + words(r.line), 0) / rows.length };
}

// ---------- Plain lines ----------

const longer = (a, b) => (words(b) > words(a) ? 1 : 0);
const share = (pairs, f) => pairs.reduce((n, [a, b]) => n + f(a, b), 0) / (pairs.length || 1);
const zip = (a, b) => a.map((x, i) => [x, b[i]]);
const dropHead = (l) => (l.length > 2 && isTermHead(l[0]) && isDefHead(l[1]) ? l.slice(2) : l);

export function alternating(lines) {
  const l = dropHead(lines);
  const cards = [];
  for (let i = 0; i < l.length; i += 2) cards.push(card(l[i], l[i + 1] || ''));
  return cards;
}
function halves(lines, defsFirst) {
  const n = Math.ceil(lines.length / 2);
  const a = lines.slice(0, n);
  const b = lines.slice(n);
  return a.map((x, i) => (defsFirst ? card(b[i] || '', x) : card(x, b[i] || '')));
}
function unwrapLines(lines) {
  const upper = lines.filter((l) => !startsLower(l)).length / lines.length;
  if (upper < 0.55) return lines;
  const out = [];
  for (const l of lines) {
    if (out.length && (startsLower(l) || (endsOpen(out[out.length - 1]) && words(out[out.length - 1]) > 2))) out[out.length - 1] = glue(out[out.length - 1], l);
    else out.push(l);
  }
  return out;
}

/** One item per line with no separators. */
function plainLines(raw) {
  const l = dropHead(raw);
  const joined = unwrapLines(l);
  for (const c of joined.length !== l.length ? [joined, l] : [l]) {
    if (c.length < 2 || c.length % 2) continue;
    const n = c.length / 2;
    const alt = zip(c.filter((_, i) => i % 2 === 0), c.filter((_, i) => i % 2));
    const half = zip(c.slice(0, n), c.slice(n));
    const a = share(alt, longer);
    if (n >= 3 && a <= 0.67) {
      if (share(half, longer) >= 0.9) return { cards: halves(c), format: 'halves', guess: false };
      if (share(half, (x, y) => longer(y, x)) >= 0.9) return { cards: halves(c, true), format: 'halves', guess: true };
    }
    const shortTerms = share(alt, (x) => (words(x) <= 9 && x.length <= 80) || /\?$/.test(x));
    if (shortTerms >= 0.7) return { cards: alternating(c), format: 'lines', guess: a < 0.7 };
  }
  return null;
}

/** "1." starts each card: the numbered line is the term and the lines below it are the definition. */
function numberedGroups(lines) {
  const info = bulletInfo(lines);
  const full = lines.filter((l) => l.trim());
  if (info.numCount < 2 || info.numCount / full.length > 0.6) return null;
  const groups = [];
  const skipped = [];
  for (const l of full) {
    if (info.isNum(l)) groups.push([l.replace(NUM, '')].filter((x) => x.trim()));
    else if (groups.length) groups[groups.length - 1].push(l.replace(DOT, ''));
    else skipped.push(l.trim());
  }
  if (groups.filter((g) => g.length >= 2).length / groups.length < 0.7) return null;
  return { cards: groups.filter((g) => g.length).map((g) => card(unmark(g[0]), unmark(g.slice(1).join('\n')))), skipped, format: 'numbered' };
}
function headingCards(lines) {
  const at = lines.map((l, i) => (/^#{1,6}\s+\S/.test(l) ? i : -1)).filter((i) => i >= 0);
  if (at.length < 2) return null;
  const cards = at.map((i, k) => card(unmark(lines[i].replace(/^#+\s+/, '')), unmark(lines.slice(i + 1, at[k + 1] ?? lines.length).join('\n'))));
  const ok = cards.filter((c) => c.def && c.def.split('\n').length <= 4);
  return ok.length / cards.length >= 0.7 ? { cards: cards.filter((c) => c.def), skipped: lines.slice(0, at[0]).map((l) => l.trim()).filter(Boolean), format: 'headings' } : null;
}
const blocksOf = (text) => text.split(/\n[ \t]*\n+/).map((b) => b.split('\n').map((l) => unmark(l).trim()).filter((l) => l && !NOISE.test(l))).filter((b) => b.length);
const isProse = (lines) => lines.filter((l) => /\p{Ll}[.!?]\s+["“]?\p{Lu}/u.test(l.replace(ABBR, ''))).length / lines.length >= 0.25 || lines.reduce((n, l) => n + words(l), 0) / lines.length > 13;

// ---------- Entry point ----------

/** opts: { layout, a, b } where a and b are the custom separators between sides and between cards. */
export function parseText(input, opts = {}) {
  const layout = opts.layout || 'auto';
  let text = prepare(input);
  const res = (r) => {
    let { cards } = r;
    // A header row can reach here from any route.
    if (cards.length > 1 && isTermHead(cards[0].term) && isDefHead(cards[0].def)) cards = cards.slice(1);
    return { skipped: [], joined: 0, rows: null, guess: false, ...r, cards };
  };
  if (!text.trim()) return res({ cards: [], format: 'empty' });
  const linesOf = (t) => t.split('\n').map((l) => unmark(l).trim()).filter((l) => l && !NOISE.test(l));

  // ---- The user picked a layout ----
  if (layout === 'notes') return res({ cards: notesToCards(text), format: 'notes' });
  if (layout === 'terms') return res({ cards: linesOf(text).map((l) => card(l.replace(DOT, '').replace(NUM, ''), '')), format: 'terms' });
  if (layout === 'lines') return res({ cards: alternating(linesOf(text)), format: 'lines' });
  if (layout === 'halves') return res({ cards: halves(linesOf(text)), format: 'halves' });
  if (layout === 'blocks') return res({ cards: blocksOf(text).map((b) => card(b[0], b.slice(1).join('\n'))), format: 'blocks' });
  if (layout === 'custom') {
    const a = opts.a || '\t';
    const b = opts.b || '\n';
    const cards = [];
    for (const seg of text.split(b)) {
      if (!seg.trim()) continue;
      const i = seg.indexOf(a);
      if (i >= 0) cards.push(card(seg.slice(0, i), seg.slice(i + a.length)));
      else if (cards.length && b === '\n') cards[cards.length - 1].def = clean(`${cards[cards.length - 1].def}\n${seg}`);
      else cards.push(card(seg, ''));
    }
    return res({ cards, format: 'custom' });
  }
  if (layout !== 'auto' && layout !== 'tab') {
    if (layout === 'comma' && /"/.test(text)) return tableResult(parseDelimited(text, ','), 'comma', res);
    return res({ ...strong(text.split('\n'), LOOSE[layout] || LOOSE.dash, { keepAfterBlank: true }), format: layout });
  }

  // ---- Work it out ----
  const page = layout === 'auto' && pageCopy(text);
  if (page) return res(page);

  if (text.includes('```')) {
    const inner = [...text.matchAll(/```[^\n]*\n([\s\S]*?)(?:```|$)/g)].map((m) => m[1]).filter((t) => t.trim());
    if (inner.length) {
      const r = parseText(inner.join('\n'));
      if (r.cards.some((c) => c.def)) return r;
    }
    text = text.replace(/```[^\n]*/g, '');
  }
  const t = text.trim();
  if (/^[[{]/.test(t)) {
    try {
      const cards = fromJson(JSON.parse(t));
      if (cards) return res({ cards, format: 'json' });
    } catch {
      /* not JSON after all */
    }
  }
  // A whole set pasted into one spreadsheet cell arrives wrapped in quotes.
  const cell = /^"((?:[^"]|"")*)"$/.exec(t);
  if (cell && /\n/.test(cell[1]) && !/","/.test(t)) return parseText(cell[1].replace(/""/g, '"'), opts);
  const md = markdownTable(text);
  if (md) return tableResult(md.rows, 'table', res, md.skipped);

  let lines = text.split('\n');
  const full = lines.filter((l) => l.trim());

  // Tabs: a Quizlet export, or cells copied from a spreadsheet or document.
  const tabs = full.filter((l) => /\S.*\t|\t.*\S/.test(l)).length;
  if (tabs >= 2 || (tabs && full.length <= 3) || (tabs && layout === 'tab')) {
    // A quoted cell that contains a line break or tab came from a spreadsheet; other quotes are just quotes.
    text = text.replace(/(^|\t|\n)"((?:[^"]|"")*)"(?=\t|\n|$)/g, (m, pre, body) => (/[\n\t]|""/.test(body) ? pre + body.replace(/""/g, '"').replace(/\n/g, '\u0003').replace(/\t/g, ' ') : m));
    lines = text.split('\n');
    const rows = lines.filter((l) => l.includes('\t')).map((l) => l.split('\t').map(clean));
    const info = tableInfo(rows);
    const strays = lines.filter((l) => l.trim() && !l.includes('\t')).length;
    if (info.width > 2 || info.header || info.term !== 0) {
      if (!strays || info.width > 2) return tableResult(rows, 'tab', res, lines.filter((l) => l.trim() && !l.includes('\t')).map((l) => l.trim()));
      const first = lines.findIndex((l) => l.includes('\t'));
      if (info.header) lines = lines.slice(first + info.header);
    }
    return res({ ...strong(lines, /[ ]*\t+[ ]*/, { keepAfterBlank: true }), format: 'tab' });
  }
  for (const k of ['dbar', 'dcolon']) {
    const n = full.filter((l) => SEP[k].test(l)).length;
    if (n >= 2 || (n && full.length <= 3)) return res({ ...strong(lines, SEP[k], { keepAfterBlank: false }), format: k });
  }

  const qa = labelled(lines.map(unmark));
  if (qa) return res({ ...qa, format: 'qa' });

  // "a,b;c,d" on one line
  if (full.length === 1 && /;/.test(text)) {
    const seg = text.split(';').map((s) => s.trim()).filter(Boolean);
    for (const k of ['arrow', 'dash', 'equals', 'colon', 'comma']) if (seg.length > 1 && seg.every((s) => LOOSE[k].test(s) && s.split(LOOSE[k])[1]?.trim())) return res({ cards: seg.map((s) => { const m = LOOSE[k].exec(s); return cut(s, [m.index, m.index + m[0].length]); }), format: k });
  }

  // A CSV with a header or quotes is unmistakable.
  const csvish = full.length > 1 && (full.filter((l) => l.includes(',')).length / full.length >= 0.7 || /,"[^"]*\n[^"]*(?:""[^"]*)*"(?=,|\n|$)/.test(text));
  const csv = csvish ? parseDelimited(text, ',') : null;
  const even = csv && csv[0].length >= 2 && csv.filter((r) => r.length === csv[0].length).length / csv.length >= 0.9;
  if (even && (tableInfo(csv).header || /(?:^|,|\n)"[^"\n]*(?:""[^"\n]*)*"(?=,|\n|$)/.test(text))) return tableResult(csv, 'comma', res);

  const L = list(lines);
  if (L && ((L.count >= 2 && L.share >= 0.5) || (L.count >= 4 && L.share >= 0.35 && L.perLine < 12) || (L.count === 1 && L.total <= 2))) return res({ ...L, guess: L.share < 0.6 });

  const heads = headingCards(lines);
  if (heads) return res(heads);
  const plain = linesOf(text);
  if (!plain.length) return res({ cards: [], format: 'none' });
  const prose = isProse(plain);
  const nums = numberedGroups(lines.filter((l) => l.trim() && !NOISE.test(l.trim())));
  if (nums) return res(nums);
  const blocks = blocksOf(text);
  if (!prose && blocks.length > 1 && blocks.every((b) => b.length >= 2 && b.length <= 6 && words(b[0]) <= 14)) return res({ cards: blocks.map((b) => card(b[0], unwrapLines(b.slice(1)).join('\n'))), format: 'blocks' });

  if (even && csv.length > 1) return tableResult(csv, 'comma', res);
  if (!prose) {
    for (const k of ['comma', 'semicolon', 'colon', 'equals']) {
      const hits = plain.filter((l) => { const m = LOOSE[k].exec(l); return m && m.index > 0 && words(l.slice(0, m.index)) <= 5 && l.slice(m.index + m[0].length).trim(); }).length;
      if (hits === plain.length && plain.length > 1) return res({ ...strong(plain, LOOSE[k], { keepAfterBlank: true }), format: k, guess: k === 'comma' });
    }
    const p = plainLines(plain.map((l) => l.replace(DOT, '')));
    if (p) return res(p);
  }
  const notes = notesToCards(text);
  if (notes.length && (prose || notes.length >= plain.length * 0.4)) return res({ cards: notes, format: 'notes', guess: true });
  if (prose || plain.some((l) => words(l) > 10)) return res({ cards: notes, format: notes.length ? 'notes' : 'none', guess: true });
  return res({ cards: plain.map((l) => card(l.replace(DOT, ''), '')), format: 'terms', guess: true });
}

function tableResult(rows, format, res, skipped = []) {
  const info = tableInfo(rows);
  return res({ cards: tableToCards(rows, info), rows, info, format, skipped: [...skipped, ...rows.slice(0, Math.max(0, Number(info.header) - (info.head ? 1 : 0))).map((r) => r.filter(Boolean).join(' '))].filter(Boolean) });
}

// ---------- Notes ----------

const PRONOUN = /^(?:it|its|this|that|these|those|they|there|here|he|she|we|you|i|who|which|what|when|where|why|how|his|her|their|our|one|some|many|most|all|each|both|such|another|other|others|if|as|but|and|so|because|although|while|for example|in addition|however|therefore|then|also|please)\b/i;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Join lines that were broken mid-sentence, as textbooks, PDFs and photos do. */
export function unwrap(text) {
  const out = [];
  for (const raw of text.split('\n')) {
    const prev = out[out.length - 1];
    const l = raw.trim();
    const joins = prev?.trim() && l && !DOT.test(raw) && !NUM.test(raw) && !/^#/.test(l) && words(prev) >= 5 && !/[.!?:]["”)]?$/.test(prev.trim()) && (startsLower(l) || endsOpen(prev) || (prev.length > 38 && !/[:=]|\s[-–—]\s/.test(l.slice(0, 40)) && words(l) > 3));
    if (joins) out[out.length - 1] = glue(prev.trimEnd(), l);
    else out.push(raw);
  }
  return out.join('\n');
}

export function sentences(text) {
  const t = text.replace(/\s+/g, ' ').replace(ABBR, (m) => m.replace(/\./g, '\u0002')).replace(/\b([ap])\.m\./g, '$1\u0002m\u0002').replace(/(\d)\.(\d)/g, '$1\u0002$2');
  return t
    .replace(/([.!?]["”)]?)\s+(?=["“(]?[\p{Lu}\d])/gu, '$1\u0004')
    .split('\u0004')
    .map((s) => s.replace(/\u0002/g, '.').trim())
    .filter(Boolean);
}
const okTerm = (s) => s.length > 1 && s.length <= 70 && words(s) <= 8 && !PRONOUN.test(s);
const tidyDef = (d) => cap(d.trim().replace(/[.;,]+$/, ''));

function fromSentence(s) {
  let m = /^(?:In|On|By|Around|During)\s+((?:(?:early|late|mid)[- ])?(?:[A-Z][a-z]+\s+)?(?:\d{1,2},?\s+)?\d{3,4}(?:s)?(?:\s*(?:BCE|BC|CE|AD))?),?\s+(.{12,})$/.exec(s);
  if (m) return card(m[1], tidyDef(m[2]));
  m = /^(?:(?:An?|The)\s+)?(.{2,70}?)\s*(?:,\s*(?:also\s+)?(?:known|called)\s+(?:as\s+)?[^,]+,)?\s+(?:is|are|was|were)\s+(?:defined as|known as|called|the term for|when|where)\s+(.{6,})$/.exec(s);
  if (m && okTerm(m[1])) return card(cap(m[1]), tidyDef(m[2]));
  m = /^(?:(?:An?|The)\s+)?(.{2,70}?)\s+(?:refers? to|means?|describes?|stands? for|consists? of|occurs? when|happens? when)\s+(.{6,})$/.exec(s);
  if (m && okTerm(m[1])) return card(cap(m[1]), tidyDef(m[2]));
  m = /^(?:(?:An?|The)\s+)?([^,]{2,60}?)\s+(is|are|was|were)\s+((?:an?|the|one of|any|made|used|found|located|responsible|composed|caused|formed)\b.{5,})$/.exec(s);
  if (m && okTerm(m[1]) && !/\b(?:is|are|was|were|has|have|that|which)\b/i.test(m[1])) return card(cap(m[1]), tidyDef(m[3]));
  return null;
}

const isHeading = (l, next) => {
  const t = l.trim();
  if (/^#{1,6}\s+\S/.test(t) || SECTION.test(t)) return true;
  if (/^\*\*[^*]+\*\*:?$/.test(t)) return true;
  if (DOT.test(l) || (NUM.test(l) && !/^\s*\d+[.)]\s+[A-Z][^.:]{2,50}$/.test(t))) return false;
  if (t.length > 70 || /[.!?,;]$/.test(t) || !next) return false;
  if (/^[^:]+:$/.test(t)) return true;
  if (/^[\p{Lu}\d\s&:'’,/()-]{4,}$/u.test(t) && /\p{Lu}{3}/u.test(t)) return true;
  // A short title-like line followed by a bullet or a much longer line.
  return words(t) <= 7 && !/[:=]|\s[-–—]\s/.test(t) && /^\p{Lu}/u.test(t) && (DOT.test(next) || NUM.test(next) || next.trim().length > t.length * 2.2 + 20);
};
const cleanHeading = (l) => unmark(clean(l)).replace(/^#{1,6}\s+/, '').replace(NUM, '').replace(/:$/, '');

/** Find "term: definition" lines, "X is a ..." sentences, dated events and question/answer pairs in notes. */
export function notesToCards(input) {
  const text = unwrap(prepare(input));
  const out = [];
  const seen = new Set();
  const add = (c) => {
    if (!c || !c.term || !c.def) return false;
    const k = loose(c.term);
    if (!k || seen.has(k) || k === loose(c.def)) return false;
    seen.add(k);
    out.push(c);
    return true;
  };
  const lines = text.split('\n').filter((l) => !NOISE.test(l.trim()));
  labelled(lines.map(unmark))?.cards.forEach(add);
  const strip = (l) => l.replace(DOT, '').replace(NUM, '');
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw.trim()) continue;
    let j = i + 1;
    while (j < lines.length && !lines[j].trim()) j++;
    const next = lines[j];
    if (isHeading(raw, next)) continue;
    const line = unmark(strip(raw)).trim();
    const bold = /^\s*(?:[-•*]\s+)?\*\*(.+?)\*\*\s*[:–—-]?\s*(.+)$/.exec(raw);
    if (bold && okTerm(clean(bold[1]).replace(/:$/, ''))) {
      add(card(clean(bold[1]).replace(/:$/, ''), unmark(bold[2]).replace(/^[:–—-]\s*/, '')));
      continue;
    }
    if (/\?$/.test(line) && next && !/\?$/.test(next.trim()) && line.length <= 200 && add(card(line, unmark(strip(next))))) {
      i = j;
      continue;
    }
    const s = splitsOf(line);
    delete s.gap;
    const e = Object.keys(s).length && earliest(s)[1];
    if (e) {
      const c = cut(line, e);
      if (okTerm(c.term) && c.def.length > 1 && !/^https?$/i.test(c.term) && add(card(cap(c.term), c.def.replace(/;$/, '')))) continue;
    }
    for (const x of sentences(line)) add(fromSentence(x));
  }
  return out;
}

/** Headings and points, for study guides. */
export function outline(input) {
  const lines = unwrap(prepare(input)).split('\n');
  const sections = [];
  let cur = null;
  const open = (title) => sections.push((cur = { title, points: [] }));
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!l.trim()) continue;
    const next = lines.slice(i + 1).find((x) => x.trim());
    if (isHeading(l, next)) {
      open(cleanHeading(l));
      continue;
    }
    if (!cur) open('Overview');
    if (DOT.test(l) || NUM.test(l)) cur.points.push(unmark(l.replace(DOT, '').replace(NUM, '')).trim());
    else for (const s of sentences(unmark(l))) cur.points.push(s);
  }
  return sections.filter((s) => s.points.length);
}

/** Sentences that carry the most of the notes' own key vocabulary. */
export function keyPoints(input, max = 6) {
  const all = outline(input).flatMap((s, si) => s.points.map((p, pi) => ({ p, order: si * 1000 + pi, first: pi === 0 })));
  const terms = (s) => loose(s).match(/\p{L}{5,}/gu) || [];
  const freq = new Map();
  all.forEach(({ p }) => new Set(terms(p)).forEach((w) => freq.set(w, (freq.get(w) || 0) + 1)));
  const scored = all
    .filter(({ p }) => p.length >= 25 && p.length <= 320)
    .map((x) => ({ ...x, s: terms(x.p).reduce((n, w) => n + Math.min(freq.get(w), 6), 0) / Math.sqrt(terms(x.p).length + 3) + (x.first ? 1.5 : 0) + (/\d/.test(x.p) ? 0.5 : 0) }));
  return scored.sort((a, b) => b.s - a.s).slice(0, max).sort((a, b) => a.order - b.order).map((x) => x.p);
}
