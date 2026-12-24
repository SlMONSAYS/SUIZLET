export const go = (path) => (location.hash = path.startsWith('#') ? path : `#${path}`);
let visit = 0;
export function parseRoute() {
  const [path, qs] = location.hash.replace(/^#\/?/, '').split('?');
  const seg = path.split('/').filter(Boolean).map((s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  });
  // A new number per navigation, so pages start fresh even when the address was changed quietly by the editor.
  return { seg, q: new URLSearchParams(qs || ''), visit: visit++ };
}
export const MODES = [
  { id: 'flashcards', label: 'Flashcards', icon: 'layers', min: 1 },
  { id: 'learn', label: 'Learn', icon: 'graduation-cap', min: 1 },
  { id: 'test', label: 'Test', icon: 'clipboard-check', min: 1 },
  { id: 'review', label: 'Spaced review', icon: 'calendar-clock', min: 1 },
  { id: 'match', label: 'Match', icon: 'shapes', min: 2 },
  { id: 'blocks', label: 'Blocks', icon: 'blocks', min: 4 },
  { id: 'blast', label: 'Blast', icon: 'rocket', min: 4 },
  { id: 'charms', label: 'Charms', icon: 'gem', min: 4 },
];
export const modeName = (id) => MODES.find((m) => m.id === id)?.label || 'Flashcards';
