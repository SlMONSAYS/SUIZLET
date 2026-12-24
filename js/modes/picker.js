import { shuffle } from '../text.js';

/** Goes through every card before repeating; a missed card returns after a few others. */
export function recentPicker(pool, rng = Math.random) {
  let queue = shuffle(pool, rng);
  let last = null;
  return {
    pick(swapFrom) {
      if (!queue.length) {
        queue = shuffle(pool, rng);
        if (queue.length > 1 && queue[0].id === last) queue.push(queue.shift());
      }
      const card = queue.shift();
      last = card.id;
      const back = swapFrom && pool.find((c) => c.id === swapFrom);
      if (back && back.id !== card.id) queue.push(back);
      return card;
    },
    report(id, ok) {
      if (ok) return;
      const card = pool.find((c) => c.id === id);
      if (!card || queue.some((c) => c.id === id)) return;
      while (queue.length < 3 && pool.length > queue.length + 1) {
        const more = shuffle(pool, rng).find((c) => c.id !== id && !queue.includes(c));
        if (!more) break;
        queue.push(more);
      }
      queue.splice(Math.min(3, queue.length), 0, card);
    },
  };
}
