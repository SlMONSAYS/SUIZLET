// Run with: node --test tests/games.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { SIZE, N, emptyBoard, fits, anyFit, deal, place, lineScore, runs, swapped, findMove, newCharms, collapse, reshuffle } from '../js/modes/grid-games.js';
import { seeded } from '../js/text.js';

test('blocks: placing, clearing and scoring', () => {
  const p = { m: [[1, 1]], color: 'x' };
  const b = emptyBoard();
  assert.ok(fits(b, p.m, 0, 6));
  assert.ok(!fits(b, p.m, 0, 7), 'may not hang over the edge');
  for (let i = 0; i < SIZE - 2; i++) b[3][i] = 'y';
  const r = place(b, p, 3, SIZE - 2);
  assert.equal(r.lines, 1);
  assert.equal(r.cleared.length, SIZE);
  assert.ok(r.board.flat().every((v) => !v));
  assert.equal(b[3][SIZE - 1], 0, 'the old board is not changed');
  assert.ok(lineScore(2, 1) > 2 * lineScore(1, 1));
});
test('blocks: a row and a column clear together', () => {
  const b = emptyBoard();
  for (let i = 1; i < SIZE; i++) b[0][i] = b[i][0] = 'y';
  const r = place(b, { m: [[1]], color: 'x' }, 0, 0);
  assert.equal(r.lines, 2);
  assert.equal(r.cleared.length, SIZE * 2 - 1);
});
test('blocks: a deal always has a usable piece while a square is free', () => {
  const rng = seeded('blocks');
  const b = emptyBoard().map((row) => row.map(() => 'y'));
  b[4][4] = 0;
  for (let i = 0; i < 200; i++) assert.ok(deal(b, rng).some((p) => anyFit(b, p.m)));
});
test('charms: long random games never break the board', () => {
  for (let g = 0; g < 25; g++) {
    const rng = seeded(`charms${g}`);
    let cells = newCharms(rng);
    assert.equal(runs(cells).length, 0, 'no matches at the start');
    for (let m = 0; m < 25; m++) {
      const mv = findMove(cells);
      if (!mv) {
        cells = reshuffle(cells, rng);
        continue;
      }
      const [a, b] = mv.map((id) => cells.find((x) => x.id === id));
      cells = swapped(cells, a, b);
      for (let r = runs(cells), n = 0; r.length; r = runs(cells)) {
        assert.ok(n++ < 100, 'chains end');
        cells = collapse(cells, new Set(r.flat()), rng).end;
        assert.equal(new Set(cells.map((x) => `${x.r},${x.c}`)).size, N * N);
        assert.equal(new Set(cells.map((x) => x.id)).size, N * N);
        assert.ok(cells.every((x) => x.r >= 0 && x.r < N));
      }
    }
  }
});
