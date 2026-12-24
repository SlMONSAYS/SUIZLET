// Spaced repetition scheduling. Four ratings, as on Quizlet: Repeat, Hard, Okay, Easy.
export const MIN = 60000;
export const DAY = 86400000;
export const RATINGS = ['repeat', 'hard', 'okay', 'easy'];
const LATER_TODAY = { repeat: MIN, hard: 10 * MIN };

export const isNew = (s) => !s || !s.reps;

/** Next schedule for a card. `s` is the stored schedule or null for a new card. */
export function schedule(s, rating, now = Date.now()) {
  const cur = { ivl: 0, ease: 2.5, reps: 0, lapses: 0, ...(s || {}) };
  const next = { ...cur, reps: cur.reps + 1, last: now };
  const learning = cur.ivl < 1;
  if (rating === 'repeat') {
    if (!learning) {
      next.lapses++;
      next.ease = Math.max(1.3, cur.ease - 0.2);
    }
    next.ivl = 0;
    next.due = now + LATER_TODAY.repeat;
    return next;
  }
  if (learning) {
    if (rating === 'hard') {
      next.ivl = 0;
      next.due = now + LATER_TODAY.hard;
      return next;
    }
    next.ivl = rating === 'okay' ? 1 : 4;
  } else {
    // Credit for remembering a card that was overdue.
    const elapsed = Math.max(cur.ivl, (now - (cur.last || now)) / DAY);
    if (rating === 'hard') {
      next.ivl = Math.max(cur.ivl + 1, Math.round(cur.ivl * 1.2));
      next.ease = Math.max(1.3, cur.ease - 0.15);
    } else if (rating === 'okay') {
      next.ivl = Math.max(cur.ivl + 1, Math.round(((cur.ivl + elapsed) / 2) * cur.ease));
    } else {
      next.ivl = Math.max(cur.ivl + 2, Math.round(elapsed * cur.ease * 1.3));
      next.ease = cur.ease + 0.15;
    }
  }
  next.ivl = Math.min(next.ivl, 365);
  // Due from the start of that day, so a card studied tonight is ready any time tomorrow.
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + next.ivl);
  next.due = d.getTime();
  return next;
}

export function intervalLabel(s, rating, now = Date.now()) {
  const n = schedule(s, rating, now);
  if (n.ivl < 1) return rating === 'repeat' ? '1 min' : '10 min';
  if (n.ivl < 30) return `${n.ivl} ${n.ivl === 1 ? 'day' : 'days'}`;
  const m = Math.round(n.ivl / 30);
  return n.ivl >= 365 ? '1 year' : `${m} ${m === 1 ? 'month' : 'months'}`;
}

/**
 * Today's queue: cards already due, then new cards up to the daily limit.
 * getS(card) returns the stored schedule; introducedToday is how many new cards were started today.
 */
export function buildQueue(cards, getS, { newPerDay = 20, introducedToday = 0, now = Date.now() } = {}) {
  const due = [];
  const fresh = [];
  for (const c of cards) {
    const s = getS(c);
    if (isNew(s)) fresh.push(c);
    else if (s.due <= now) due.push(c);
  }
  due.sort((a, b) => getS(a).due - getS(b).due);
  return { due, fresh: fresh.slice(0, Math.max(0, newPerDay - introducedToday)), freshTotal: fresh.length };
}
