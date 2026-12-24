import { settings } from './store.js';
import { htmlToText } from './text.js';

export const LANGS = [
  ['en', 'English'], ['es', 'Spanish'], ['fr', 'French'], ['de', 'German'], ['it', 'Italian'], ['pt', 'Portuguese'], ['la', 'Latin'],
  ['zh-CN', 'Chinese (Simplified)'], ['zh-TW', 'Chinese (Traditional)'], ['ja', 'Japanese'], ['ko', 'Korean'], ['ar', 'Arabic'], ['he', 'Hebrew'],
  ['ru', 'Russian'], ['uk', 'Ukrainian'], ['pl', 'Polish'], ['cs', 'Czech'], ['sk', 'Slovak'], ['hu', 'Hungarian'], ['ro', 'Romanian'], ['bg', 'Bulgarian'], ['hr', 'Croatian'],
  ['nl', 'Dutch'], ['sv', 'Swedish'], ['no', 'Norwegian'], ['da', 'Danish'], ['fi', 'Finnish'], ['el', 'Greek'], ['tr', 'Turkish'],
  ['hi', 'Hindi'], ['bn', 'Bengali'], ['ta', 'Tamil'], ['fa', 'Persian'], ['ur', 'Urdu'], ['vi', 'Vietnamese'], ['th', 'Thai'], ['id', 'Indonesian'], ['tl', 'Filipino'], ['sw', 'Swahili'],
  ['math', 'Math / symbols'], ['chem', 'Chemistry'],
];
export const langName = (c) => LANGS.find((l) => l[0] === c)?.[1] || c || 'English';
const speakAs = (l) => (l === 'math' || l === 'chem' ? 'en' : l === 'la' ? 'it' : l || 'en');

/** Best guess at a language from the letters and very common words. Falls back to English. */
export function guessLang(texts) {
  const t = texts.join(' \n ').slice(0, 8000);
  const letters = (t.match(/\p{L}/gu) || []).length || 1;
  const share = (re) => (t.match(re) || []).length / letters;
  if (share(/[\u3040-\u30ff]/g) > 0.1) return 'ja';
  if (share(/[\u4e00-\u9fff]/g) > 0.3) return 'zh-CN';
  if (share(/[\uac00-\ud7af]/g) > 0.3) return 'ko';
  if (share(/[\u0400-\u04ff]/g) > 0.4) return /[іїєґ]/i.test(t) ? 'uk' : 'ru';
  if (share(/[\u0600-\u06ff]/g) > 0.4) return 'ar';
  if (share(/[\u0590-\u05ff]/g) > 0.4) return 'he';
  if (share(/[\u0370-\u03ff]/g) > 0.5) return 'el';
  if (share(/[\u0900-\u097f]/g) > 0.4) return 'hi';
  if (share(/[\u0e00-\u0e7f]/g) > 0.4) return 'th';
  const words = t.toLowerCase().match(/\p{L}+/gu) || [];
  const n = texts.length || 1;
  const count = (list) => words.filter((w) => list.has(w)).length;
  const L = {
    es: [new Set('el la los las un una unos unas de que y en por para con yo tú él ser estar no muy hola gracias'.split(' ')), /[ñ¿¡]/gi],
    fr: [new Set('le la les un une des de du et je tu il elle nous vous être avoir bonjour merci pour dans avec est'.split(' ')), /[çœèêëùûî]|\bl'|\bd'/gi],
    de: [new Set('der die das ein eine und ich du er sie wir ihr sein haben nicht mit für von zu ist'.split(' ')), /[ßäöü]/gi],
    it: [new Set('il lo la gli le un una di che e io tu lui lei essere avere ciao grazie per con sono'.split(' ')), /[ìò]/gi],
    pt: [new Set('o a os as um uma de que e em por para com eu tu ele ela ser estar não obrigado olá'.split(' ')), /[ãõ]/gi],
    en: [new Set('the of and to in is that for with a an on are be by or from as it to at'.split(' ')), /\bth/gi],
  };
  let best = ['en', 0.35];
  for (const [k, [set, re]] of Object.entries(L)) {
    const s = (count(set) + (t.match(re) || []).length * (k === 'en' ? 0.3 : 1.5)) / n;
    if (s > best[1] * (k === 'en' ? 1 : 1.05)) best = [k, s];
  }
  return best[0];
}

let voices = [];
const synth = typeof speechSynthesis === 'undefined' ? null : speechSynthesis;
const refresh = () => (voices = synth?.getVoices() || []);
refresh();
synth?.addEventListener?.('voiceschanged', refresh);
export const canSpeak = () => !!synth;
export const voicesFor = (lang) => {
  const l = speakAs(lang).toLowerCase().split('-')[0];
  return voices.filter((v) => v.lang.toLowerCase().replace('_', '-').split('-')[0] === l);
};

let playing = null;
export function stopSpeaking() {
  synth?.cancel();
  if (playing) {
    playing.pause();
    playing = null;
  }
}
/** Speak text; resolves when it ends (or right away when it cannot be spoken). */
export function speak(text, lang, { rate } = {}) {
  stopSpeaking();
  const t = htmlToText(text).replace(/_{2,}/g, ' blank ').trim();
  if (!synth || !t) return Promise.resolve();
  return new Promise((res) => {
    const u = new SpeechSynthesisUtterance(t);
    const code = speakAs(lang);
    const chosen = settings().voices[code];
    const list = voicesFor(lang);
    const v = list.find((x) => x.voiceURI === chosen) || list.find((x) => x.lang.replace('_', '-') === code) || list.find((x) => x.default) || list[0];
    if (v) u.voice = v;
    u.lang = v?.lang || (code === 'en' ? 'en-US' : code);
    u.rate = rate || settings().rate;
    const guard = setTimeout(res, 4000 + (t.length * 130) / u.rate);
    u.onend = u.onerror = () => {
      clearTimeout(guard);
      res();
    };
    // Safari ignores speak() called in the same tick as cancel().
    setTimeout(() => synth.speak(u), 30);
  });
}
export function playAudio(src) {
  stopSpeaking();
  return new Promise((res) => {
    const a = new Audio(src);
    playing = a;
    a.onended = a.onerror = a.onpause = () => res();
    a.play().catch(() => res());
  });
}
/** Read one side of a card: its own recording if there is one, otherwise a voice. */
export function speakCard(card, side, set, opts) {
  const own = side === 'term' ? card.termAudio : card.defAudio;
  if (own) return playAudio(own);
  return speak(side === 'term' ? card.term : card.def, side === 'term' ? set?.termLang : set?.defLang, opts);
}

let ctx = null;
export function blip(kind) {
  if (!settings().sounds) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const notes = { good: [660, 880], bad: [220, 180], win: [523, 659, 784, 1047], pop: [740], line: [600, 760, 920] }[kind] || [600];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const t = ctx.currentTime + i * 0.085;
      o.type = kind === 'bad' ? 'triangle' : 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.22);
    });
  } catch {
    /* sound is optional */
  }
}
