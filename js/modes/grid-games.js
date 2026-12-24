// Rules for Blocks and Charms. Pure functions, no interface.

// ---------- Blocks ----------
export const SIZE = 8;
const SHAPES = [
  ['1', 1], ['11', 2], ['111', 3], ['1111', 2], ['11111', 1], ['11/11', 3], ['111/111/111', 1], ['111/111', 2],
  ['10/11', 3], ['10/10/11', 2], ['01/01/11', 2], ['100/100/111', 1], ['010/111', 2], ['110/011', 1.5], ['011/110', 1.5], ['11/10', 2],
];
const parse = (s) => s.split('/').map((r) => [...r].map(Number));
const turn = (m) => m[0].map((_, c) => m.map((r) => r[c]).reverse());
export const COLORS = ['#4a63f0', '#e0533a', '#1f9d63', '#d99400', '#8b54d9', '#1593b8'];

export const emptyBoard = () => Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
export function fits(board, m, r, c) {
  return m.every((row, i) => row.every((v, j) => !v || (r + i >= 0 && c + j >= 0 && r + i < SIZE && c + j < SIZE && !board[r + i][c + j])));
}
export const anyFit = (board, m) => board.some((row, r) => row.some((_, c) => fits(board, m, r, c)));
let pid = 0;
export function randomPiece(rng = Math.random) {
  const total = SHAPES.reduce((n, s) => n + s[1], 0);
  let x = rng() * total;
  let m = parse(SHAPES.find((s) => (x -= s[1]) < 0)?.[0] || '1');
  for (let i = Math.floor(rng() * 4); i > 0; i--) m = turn(m);
  return { id: ++pid, m, color: COLORS[Math.floor(rng() * COLORS.length)] };
}
/** Three pieces, at least one of which can be placed. */
export function deal(board, rng = Math.random) {
  for (let i = 0; i < 40; i++) {
    const t = [randomPiece(rng), randomPiece(rng), randomPiece(rng)];
    if (t.some((p) => anyFit(board, p.m))) return t;
  }
  return [{ id: ++pid, m: [[1]], color: COLORS[0] }, randomPiece(rng), randomPiece(rng)];
}
/** Returns { board, cleared: [[r, c]], lines, cells }. */
export function place(board, piece, r, c) {
  const b = board.map((row) => row.slice());
  let cells = 0;
  piece.m.forEach((row, i) => row.forEach((v, j) => {
    if (!v) return;
    b[r + i][c + j] = piece.color;
    cells++;
  }));
  const rows = b.map((row, i) => (row.every(Boolean) ? i : -1)).filter((i) => i >= 0);
  const cols = b[0].map((_, j) => (b.every((row) => row[j]) ? j : -1)).filter((j) => j >= 0);
  const cleared = [];
  for (let i = 0; i < SIZE; i++) for (let j = 0; j < SIZE; j++) if (rows.includes(i) || cols.includes(j)) cleared.push([i, j]);
  const after = b.map((row) => row.slice());
  cleared.forEach(([i, j]) => (after[i][j] = 0));
  return { full: b, board: after, cleared, lines: rows.length + cols.length, cells };
}
export const lineScore = (lines, combo) => (lines ? lines * lines * 100 * Math.min(4, combo) : 0);

// ---------- Charms ----------
export const N = 7;
export const KINDS = 6;
let cid = 0;
const charm = (r, c, rng, q = 0.07) => ({ id: ++cid, k: Math.floor(rng() * KINDS), q: rng() < q, r, c });
export const at = (cells, r, c) => cells.find((x) => x.r === r && x.c === c);

/** All charms in a straight run of three or more. Returns groups of ids. */
export function runs(cells) {
  const g = Array.from({ length: N }, () => Array(N).fill(null));
  for (const x of cells) if (x.r >= 0) g[x.r][x.c] = x;
  const out = [];
  const scan = (get) => {
    for (let a = 0; a < N; a++) {
      let run = [];
      for (let b = 0; b <= N; b++) {
        const x = b < N ? get(a, b) : null;
        if (x && run.length && run[0].k === x.k) run.push(x);
        else {
          if (run.length >= 3) out.push(run.map((y) => y.id));
          run = x ? [x] : [];
        }
      }
    }
  };
  scan((a, b) => g[a][b]);
  scan((a, b) => g[b][a]);
  return out;
}
export const swapped = (cells, a, b) => cells.map((x) => (x.id === a.id ? { ...x, r: b.r, c: b.c } : x.id === b.id ? { ...x, r: a.r, c: a.c } : x));
export function findMove(cells) {
  for (const a of cells)
    for (const [dr, dc] of [[0, 1], [1, 0]]) {
      const b = at(cells, a.r + dr, a.c + dc);
      if (b && a.k !== b.k && runs(swapped(cells, a, b)).length) return [a.id, b.id];
    }
  return null;
}
export function newCharms(rng = Math.random) {
  for (;;) {
    const cells = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const x = charm(r, c, rng);
      const bad = (k) => (cells.find((y) => y.r === r && y.c === c - 1)?.k === k && cells.find((y) => y.r === r && y.c === c - 2)?.k === k) || (cells.find((y) => y.r === r - 1 && y.c === c)?.k === k && cells.find((y) => y.r === r - 2 && y.c === c)?.k === k);
      while (bad(x.k)) x.k = (x.k + 1) % KINDS;
      cells.push(x);
    }
    // Start with a few question charms in sight.
    while (cells.filter((x) => x.q).length < 3) cells[Math.floor(rng() * cells.length)].q = true;
    if (findMove(cells)) return cells;
  }
}
/** Remove matched charms. `start` puts new ones above the board; `end` is where everything lands. */
export function collapse(cells, gone, rng = Math.random) {
  const start = [];
  const end = [];
  for (let c = 0; c < N; c++) {
    const col = cells.filter((x) => x.c === c && !gone.has(x.id)).sort((a, b) => b.r - a.r);
    let r = N - 1;
    for (const x of col) {
      start.push(x);
      end.push({ ...x, r: r-- });
    }
    let above = -1;
    while (r >= 0) {
      const x = charm(above--, c, rng);
      start.push(x);
      end.push({ ...x, r: r-- });
    }
  }
  return { start, end };
}
/** No moves left: same charms, new places. */
export function reshuffle(cells, rng = Math.random) {
  for (let t = 0; t < 200; t++) {
    const spots = cells.map((x) => [x.r, x.c]);
    for (let i = spots.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [spots[i], spots[j]] = [spots[j], spots[i]];
    }
    const next = cells.map((x, i) => ({ ...x, r: spots[i][0], c: spots[i][1] }));
    if (!runs(next).length && findMove(next)) return next;
  }
  return newCharms(rng);
}
