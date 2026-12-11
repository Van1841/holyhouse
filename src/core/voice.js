/**
 * She knows your name. There is no spoken voice: the words appear in the dark,
 * with a breath of whisper, and her lips shape them.
 */
import { settings } from './settings.js';
import { shuffle, rand } from './utils.js';

/** {N} = the name dragged out: "Van Aniii". */
const LINES = {
  call: [
    'Heyyy {N}... where are youuu?', '{N}... come here...', 'I can seee youuu, {N}.', '{N}... why did you come into my house?',
    'Don\'t hide from me, {N}.', 'Psst... {N}... behind you.', '{N}... {N}... {N}...', 'Stay with me tonight, {N}.',
    'I have been waiting for you, {N}.', 'Wrong way, {N}...', '{N}... did you hear that?', 'Open the door, {N}. Please.',
    'You look so scared, {N}.', 'Come and play, {N}...', 'I know where you are, {N}.', 'Turn around, {N}. Slowly.',
    'The keys will not save you, {N}.', 'Your heart is so loud, {N}.', '{N}... I am so cold.', 'Nobody is coming for you, {N}.',
    'Shhh... {N}... she is listening.', 'Look in the mirror, {N}.', 'This is my house, {N}.', '{N}... don\'t leave me here.',
  ],
  hunt: ['There you are, {N}!', 'Found you, {N}!', 'Run, {N}. Run!', '{N}! Come to me!', 'You cannot hide, {N}!'],
  lost: ['Where did you go, {N}?', 'I will find you, {N}...', 'Heyyy {N}... come out...'],
  welcome: ['Welcome home, {N}.', 'Welcome to my house, {N}...', 'You came, {N}. At last.'],
  death: ['Now you stay with me, {N}. Forever.'],
};

const drag = (name) => name.replace(/([aeiouy])$/i, '$1$1$1');
const decks = {};

export class Voice {
  constructor(audio) {
    this.audio = audio;
    this.busyUntil = 0;
  }

  /** The next line of a kind; every one is seen before any repeats. */
  line(kind) {
    if (!decks[kind]?.length) decks[kind] = shuffle(LINES[kind].slice());
    return decks[kind].pop().replaceAll('{N}', drag(settings.playerName || 'stranger'));
  }

  /**
   * Returns the line and roughly how long it lasts, for moving her lips (null
   * if she is already talking).
   */
  say(kind = 'call', { pos = null, urgent = false } = {}) {
    const now = performance.now();
    if (now < this.busyUntil && !urgent) return null;
    const text = this.line(kind);
    const seconds = 1.2 + text.length * 0.075;
    this.busyUntil = now + seconds * 1000 + 1500;
    this.audio.play('whisper', { pos, volume: 0.8, ref: 4, rate: rand(0.65, 0.85) });
    return { seconds, text };
  }

  stop() {
    this.busyUntil = 0;
  }
}
