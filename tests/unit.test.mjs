// Run with: node --test tests/unit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { grade, nearWord, confusable } from '../js/grading.js';
import { loose, splitList, editDistance, seeded, daysUntil, htmlToText } from '../js/text.js';
import { S as SAMPLES } from './paste-samples.mjs';
import { parseText, notesToCards, outline, keyPoints, parseDelimited } from '../js/parse.js';
import { schedule, buildQueue, intervalLabel, DAY } from '../js/srs.js';
import * as Q from '../js/questions.js';
import { buildRound, advance, questionFor } from '../js/learn-engine.js';

const ok = (a, b, o) => assert.equal(grade(a, b, o).ok, true, `"${a}" should be accepted for "${b}"`);
const no = (a, b, o) => assert.equal(grade(a, b, o).ok, false, `"${a}" should be rejected for "${b}" (${grade(a, b, o).kind})`);

test('grading: formatting never matters', () => {
  for (const level of ['strict', 'moderate', 'smart']) {
    ok('Mitochondria', 'mitochondria', { level });
    ok(' the  cell. ', 'The cell', { level });
    ok("don't", 'don’t', { level });
    ok('1000', '1,000', { level });
    ok('well known', 'well-known', { level });
  }
  no('', 'x');
  no('   ', 'x');
});
test('grading: strict', () => {
  no('mitocondria', 'mitochondria', { level: 'strict' });
  no('nino', 'niño', { level: 'strict' });
  no('cell', 'the cell', { level: 'strict' });
});
test('grading: small slips', () => {
  for (const level of ['moderate', 'smart']) {
    ok('mitocondria', 'mitochondria', { level });
    ok('photosythesis', 'photosynthesis', { level });
    ok('photo synthesis', 'photosynthesis', { level });
    ok('recieve', 'receive', { level });
    ok('nino', 'niño', { level });
    ok('a cell', 'the cell', { level });
    ok('cell', 'cell (biology)', { level });
    ok('cell biology', 'cell (biology)', { level });
    ok('George Washingtn', 'George Washington', { level });
  }
});
test('grading: look-alikes that mean something else are wrong', () => {
  for (const [a, b] of [['hypertension', 'hypotension'], ['effect', 'affect'], ['atypical', 'typical'], ['illegal', 'legal'], ['nitrite', 'nitrate'], ['efferent', 'afferent'], ['maltose', 'maltase'], ['meiosis', 'mitosis'], ['intracellular', 'intercellular'], ['cat', 'car'], ['1492', '1493'], ['x+1', 'x-1'], ['-5', '5'], ['3.14', '314'], ['abduction', 'adduction'], ['import', 'export'], ['employer', 'employee'], ['microscopic', 'macroscopic'], ['propene', 'propane'], ['is soluble in water', 'is not soluble in water']])
    for (const level of ['strict', 'moderate', 'smart']) {
      no(a, b, { level });
      no(b, a, { level });
    }
  no('ilium', 'ileum', { others: ['ilium', 'femur'] });
});
test('grading: alternatives and lists', () => {
  ok('big', 'big/large');
  ok('large', 'big / large');
  no('km', 'km/h');
  no('red', 'red, green, blue');
  ok('red', 'red, green, blue', { one: true });
  ok('blue, red', 'red, green, blue', { one: true });
  no('purple', 'red, green, blue', { one: true });
  ok('blue, green, red', 'red, green, blue');
  ok('green, blue and red', 'red, green, and blue');
  no('green, green, red', 'red, green, blue');
  ok('happy', 'happy; glad', { one: true });
});
test('grading: smart meaning', () => {
  const d = 'The process by which plants convert sunlight into chemical energy';
  ok('plants converting sunlight to energy', d);
  no('plants converting sunlight to energy', d, { level: 'moderate' });
  no('animals eating food', d);
  no('plants', d);
  no('plants do not convert sunlight into energy', d);
  no('plants release sunlight as chemical energy', 'plants absorb sunlight as chemical energy');
  no('the war ended in 1945 in Europe', 'the war ended in 1944 in Europe');
  ok('war ended in Europe in 1945', 'The war in Europe ended in 1945');
  no('increase in blood pressure over time', 'A decrease in blood pressure over time');
});
test('grading: other scripts', () => {
  ok('猫', '猫');
  no('犬', '猫');
  no('大猫', '小猫');
  ok('привет', 'Привет!');
  ok('안녕하세요', '안녕하세요');
});
test('text helpers', () => {
  assert.equal(editDistance('ab', 'ba'), 1);
  assert.equal(loose('Hello,   World!'), 'hello world');
  assert.equal(loose('?'), '?');
  assert.deepEqual(splitList('a, b, and c'), ['a', 'b', 'c']);
  assert.deepEqual(splitList('just a sentence'), []);
  assert.equal(daysUntil('2026-12-25', new Date(2026, 11, 23, 23, 59)), 2);
  assert.equal(daysUntil('2026-12-23', new Date(2026, 11, 23, 0, 1)), 0);
  assert.equal(htmlToText('<div>a</div><div>b &amp; c</div>'), 'a\nb & c');
  assert.equal(htmlToText('&constructor;'), '&constructor;');
});

const cards = (r) => r.cards.map((c) => [c.term, c.def]);
test('import: Quizlet export (tab + new line)', () => {
  const r = parseText('hola\thello\nadiós\tgoodbye, bye\ngracias\tthank you: thanks\n');
  assert.deepEqual(cards(r), [['hola', 'hello'], ['adiós', 'goodbye, bye'], ['gracias', 'thank you: thanks']]);
  assert.equal(r.format, 'tab');
});
test('import: Quizlet export with multi-line definitions', () => {
  const r = parseText('Cell\tBasic unit of life\nSmallest living thing\nAtom\tBasic unit of matter\nOrgan\tGroup of tissues\nworking together');
  assert.deepEqual(cards(r), [['Cell', 'Basic unit of life\nSmallest living thing'], ['Atom', 'Basic unit of matter'], ['Organ', 'Group of tissues\nworking together']]);
  assert.equal(r.joined, 2);
});
test('import: Quizlet semicolon rows and custom separators', () => {
  assert.deepEqual(cards(parseText('a,b;c,d;e,f')), [['a', 'b'], ['c', 'd'], ['e', 'f']]);
  assert.deepEqual(cards(parseText('a@@b\nline 2##c@@d', { layout: 'custom', a: '@@', b: '##' })), [['a', 'b\nline 2'], ['c', 'd']]);
  assert.deepEqual(cards(parseText('a - b\nc - d', { layout: 'dash' })), [['a', 'b'], ['c', 'd']]);
});
test('import: common hand-typed layouts', () => {
  assert.deepEqual(cards(parseText('1. Mitosis - cell division\n2. Meiosis - makes gametes\n3. Well-known - famous')), [['Mitosis', 'cell division'], ['Meiosis', 'makes gametes'], ['Well-known', 'famous']]);
  assert.deepEqual(cards(parseText('Osmosis: movement of water\nDiffusion: movement of particles')), [['Osmosis', 'movement of water'], ['Diffusion', 'movement of particles']]);
  assert.deepEqual(cards(parseText('dog || perro\ncat || gato')), [['dog', 'perro'], ['cat', 'gato']]);
  assert.deepEqual(cards(parseText('Sure! Here are your cards:\n```\ndog || perro, el\ncat || gato: animal\n```\nEnjoy!')), [['dog', 'perro, el'], ['cat', 'gato: animal']]);
  assert.deepEqual(cards(parseText('| Term | Definition |\n|---|---|\n| **ATP** | energy |\n| DNA | genes |')), [['ATP', 'energy'], ['DNA', 'genes']]);
  assert.deepEqual(cards(parseText('Q: What is 2+2?\nA: 4\n\nQ: Capital of France?\nA: Paris')), [['What is 2+2?', '4'], ['Capital of France?', 'Paris']]);
  assert.deepEqual(cards(parseText('cat\ngato\ndog\nperro')), [['cat', 'gato'], ['dog', 'perro']]);
  assert.deepEqual(cards(parseText('cat\nanimal\nsays meow\n\ndog\nanimal\nsays woof')), [['cat', 'animal\nsays meow'], ['dog', 'animal\nsays woof']]);
  assert.deepEqual(cards(parseText('[{"term":"a","definition":"b"},{"front":"c","back":"d"}]')), [['a', 'b'], ['c', 'd']]);
  assert.deepEqual(cards(parseText('H2O → water\nNaCl → salt')), [['H2O', 'water'], ['NaCl', 'salt']]);
  assert.deepEqual(parseText('').cards, []);
});
test('import: text copied from a set page', () => {
  const t = 'Biology 101\nFlashcards\nLearn\nTest\nMatch\nCreated by\nsomeone\nTerms in this set (3)\nOriginal\nStill learning (2)\nYou\'ve started learning these terms. Keep it up!\nSelect these 2\nCell\nBasic unit of life\nAtom\nBasic unit of matter\nNot studied (1)\nOrgan\nGroup of tissues\nAbout us\nHelp\nTerms\n';
  const r = parseText(t);
  assert.equal(r.format, 'page');
  assert.deepEqual(cards(r), [['Cell', 'Basic unit of life'], ['Atom', 'Basic unit of matter'], ['Organ', 'Group of tissues']]);
});
test('import: CSV and spreadsheets', () => {
  assert.deepEqual(parseDelimited('a,"b, ""c""\nnext",d\n', ','), [['a', 'b, "c"\nnext', 'd']]);
  assert.deepEqual(cards(parseText('Term,Definition\n"Big, red",Colour\nx,y', { layout: 'comma' })), [['Big, red', 'Colour'], ['x', 'y']]);
  assert.deepEqual(cards(parseText('#\tWord\tMeaning\n1\tuno\tone\n2\tdos\ttwo')), [['uno', 'one'], ['dos', 'two']]);
  assert.deepEqual(cards(parseText('1\tuno\tone\n2\tdos\ttwo\n3\ttres\tthree')), [['uno', 'one'], ['dos', 'two'], ['tres', 'three']]);
  assert.deepEqual(cards(parseText('1\tone\n2\ttwo\n3\tthree')), [['1', 'one'], ['2', 'two'], ['3', 'three']]);
});
test('import: messy pastes', () => {
  const n = (s) => String(s).replace(/\s+/g, ' ').trim();
  for (const s of SAMPLES) {
    const r = parseText(s.text);
    const got = r.cards.map((c) => [n(c.term), n(c.def)]);
    if (s.known) continue;
    assert.deepEqual(got.sort(), s.want.map((w) => w.map(n)).sort(), s.id);
  }
});
test('import: left-out lines are reported, never lost', () => {
  const r = parseText('Unit 4 Vocab\n\nInertia: resistance to change\nForce: a push or pull\nsee p. 40\nFriction: opposes motion');
  assert.equal(r.cards.length, 3);
  assert.deepEqual(r.skipped, ['Unit 4 Vocab']);
  const halves = parseText('perro\ngato\ncasa\ndog\ncat\nhouse', { layout: 'halves' });
  assert.deepEqual(cards(halves), [['perro', 'dog'], ['gato', 'cat'], ['casa', 'house']]);
  assert.deepEqual(cards(parseText('a\nb\nc', { layout: 'terms' })), [['a', ''], ['b', ''], ['c', '']]);
});
const NOTES = `Cell Biology
A cell is the basic unit of life. The nucleus is the control center of the cell. It contains DNA.
Osmosis refers to the movement of water across a membrane.

Key terms:
- Mitochondria: organelle that makes ATP
- **Ribosome** - builds proteins

History
In 1665, Robert Hooke discovered cells using a microscope. He named them.
Who proposed cell theory?
Schleiden and Schwann`;
test('notes to cards', () => {
  const got = Object.fromEntries(notesToCards(NOTES).map((c) => [c.term, c.def]));
  assert.equal(got.Cell, 'The basic unit of life');
  assert.equal(got.Nucleus, 'The control center of the cell');
  assert.equal(got.Osmosis, 'The movement of water across a membrane');
  assert.equal(got.Mitochondria, 'organelle that makes ATP');
  assert.equal(got.Ribosome, 'builds proteins');
  assert.equal(got['1665'], 'Robert Hooke discovered cells using a microscope');
  assert.equal(got['Who proposed cell theory?'], 'Schleiden and Schwann');
  assert.ok(!Object.keys(got).some((k) => /^it$/i.test(k)));
  const o = outline(NOTES);
  assert.deepEqual(o.map((s) => s.title), ['Cell Biology', 'Key terms', 'History']);
  assert.ok(keyPoints(NOTES).length >= 2);
});

test('spaced repetition', () => {
  const now = new Date(2026, 5, 10, 22, 0).getTime();
  const a = schedule(null, 'okay', now);
  assert.equal(a.ivl, 1);
  assert.ok(a.due > now && a.due <= now + DAY);
  assert.equal(schedule(null, 'easy', now).ivl, 4);
  assert.equal(schedule(null, 'repeat', now).due, now + 60000);
  assert.equal(schedule(null, 'hard', now).due, now + 600000);
  let s = null;
  let t = now;
  const seen = [];
  for (let i = 0; i < 6; i++) {
    s = schedule(s, 'okay', t);
    seen.push(s.ivl);
    t = s.due + 3600000;
  }
  assert.ok(seen.every((v, i) => !i || v > seen[i - 1]), seen.join());
  const lapse = schedule(s, 'repeat', t);
  assert.equal(lapse.ivl, 0);
  assert.equal(lapse.lapses, 1);
  assert.ok(lapse.ease < s.ease);
  for (const st of [null, a, s]) {
    const d = ['repeat', 'hard', 'okay', 'easy'].map((r) => schedule(st, r, t).due);
    assert.ok(d[0] <= d[1] && d[1] <= d[2] && d[2] <= d[3], d.join());
  }
  assert.equal(intervalLabel(null, 'easy', now), '4 days');
  const cs = Array.from({ length: 30 }, (_, i) => ({ id: i }));
  const q = buildQueue(cs, (c) => (c.id < 3 ? { reps: 1, due: now - c.id } : null), { newPerDay: 10, introducedToday: 4, now });
  assert.equal(q.due.length, 3);
  assert.equal(q.due[0].id, 2);
  assert.equal(q.fresh.length, 6);
});

const deck = (n) => Array.from({ length: n }, (_, i) => ({ id: `c${i}`, term: `term ${String.fromCharCode(97 + (i % 26))}${i}`, def: `definition number ${i}` }));
const ALL = { tf: true, mc: true, matching: true, written: true };
test('questions: every generated test is fair', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const rng = seeded(seed);
    const n = 1 + Math.floor(rng() * 40);
    const pool = deck(n);
    if (n > 4) {
      pool[1].term = pool[0].term;
      pool[3].def = pool[2].def;
      pool[4].def = '';
    }
    const types = {};
    for (const k of Object.keys(ALL)) types[k] = rng() < 0.6;
    if (!Object.values(types).some(Boolean)) types.mc = true;
    const count = 1 + Math.floor(rng() * n);
    const usable = pool.filter(Q.isComplete);
    const byId = new Map(pool.map((c) => [c.id, c]));
    const t = Q.buildTest(pool, { count, answerWith: Q.sideFor('both', rng) === 'term' ? 'both' : 'def', types, rng });
    const asked = t.flatMap((q) => (q.type === 'matching' ? q.cardIds : [q.cardId]));
    assert.equal(asked.length, Math.min(count, usable.length), `seed ${seed}`);
    assert.equal(new Set(asked).size, asked.length, 'no repeats');
    assert.ok(!asked.includes('c4') || pool.length <= 4);
    for (const q of t) {
      if (q.type === 'mc') {
        assert.equal(q.options.filter((o) => o.correct).length, 1);
        assert.equal(new Set(q.options.map((o) => loose(o.text))).size, q.options.length, 'options differ');
        const me = byId.get(q.cardId);
        for (const o of q.options) if (!o.correct) assert.notEqual(Q.sideKey(byId.get(o.cardId), q.promptSide), Q.sideKey(me, q.promptSide), 'a wrong option must not also be right');
      }
      if (q.type === 'tf') {
        const same = Q.sideKey(byId.get(q.shown), q.answerSide) === Q.sideKey(byId.get(q.cardId), q.answerSide);
        assert.equal(same, q.truth);
      }
      if (q.type === 'matching') {
        assert.ok(q.cardIds.length >= 2 || Object.values(types).filter(Boolean).length === 1);
        for (const s of ['term', 'def']) assert.equal(new Set(q.cardIds.map((i) => Q.sideKey(byId.get(i), s))).size, q.cardIds.length);
      }
    }
  }
});
test('questions: custom choices, lists and diagrams', () => {
  const c = { id: 'a', term: 'Capital of France', def: 'Paris', choices: ['Lyon', 'Nice', 'paris'] };
  const q = Q.makeChoice(c, 'def', [c]);
  assert.deepEqual(q.options.map((o) => o.text).sort(), ['Lyon', 'Nice', 'Paris']);
  const l = [{ id: '1', term: 'Primary', def: 'red, yellow, blue' }, { id: '2', term: 'Secondary', def: 'green, orange, purple' }];
  const s = Q.makeSelect(l[0], l);
  assert.equal(s.options.filter((o) => o.correct).length, 3);
  assert.ok(s.options.length >= 5);
  const p = { id: 'p', term: 'Aorta', def: '', point: { x: 0.2, y: 0.3 } };
  assert.equal(Q.isComplete(p), true);
  assert.equal(Q.makeChoice(p, 'def', [p, ...l]).type, 'locate');
});

test('learn: always finishes, and only after enough correct answers', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const rng = seeded(seed);
    const n = 1 + Math.floor(rng() * 25);
    const pool = deck(n);
    const goal = rng() < 0.5 ? 'quick' : 'memorize';
    const types = { mc: rng() < 0.7, tf: rng() < 0.4, flash: rng() < 0.4, written: rng() < 0.6, spell: rng() < 0.2, select: rng() < 0.2 };
    const cfg = { types, goal, answerWith: ['term', 'def', 'both'][Math.floor(rng() * 3)], roundSize: 7, shuffle: rng() < 0.5 };
    const stage = new Map();
    const miss = new Map();
    const right = new Map();
    let rounds = 0;
    for (;;) {
      const r = buildRound(pool, (c) => stage.get(c.id) || 0, (c) => !!miss.get(c.id), cfg, rng);
      if (!r.length) break;
      assert.ok(r.length <= 7);
      assert.equal(new Set(r.map((q) => q.cardId)).size, r.length);
      assert.ok(++rounds < 400, 'must finish');
      for (const q of r) {
        const good = rng() < 0.75;
        miss.set(q.cardId, !good);
        right.set(q.cardId, good ? (right.get(q.cardId) || 0) + 1 : 0);
        stage.set(q.cardId, advance(stage.get(q.cardId) || 0, good, goal));
      }
    }
    for (const c of pool) assert.ok(right.get(c.id) >= (goal === 'quick' ? 1 : 2));
  }
});
test('learn: recognise first, recall second', () => {
  const pool = deck(8);
  const cfg = { types: { mc: true, written: true }, goal: 'memorize', answerWith: 'term', roundSize: 7, shuffle: true };
  assert.equal(questionFor(pool[0], 0, cfg, pool).type, 'mc');
  assert.equal(questionFor(pool[0], 1, cfg, pool).type, 'written');
  assert.equal(questionFor(pool[0], 0, { ...cfg, types: { written: true } }, [pool[0]]).type, 'written');
  assert.equal(questionFor({ id: 'z', term: 'only one', def: 'x' }, 0, { ...cfg, types: { mc: true } }, [{ id: 'z', term: 'only one', def: 'x' }]).type, 'flash');
});
