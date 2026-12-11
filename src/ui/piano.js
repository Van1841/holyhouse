/**
 * The grand piano, filling the screen: two octaves, played by touch (several
 * fingers at once, or slide along), mouse or the computer keyboard.
 */

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** One computer key per note, lowest first: the bottom row, then the top row. */
const CODES = [
  'KeyZ', 'KeyS', 'KeyX', 'KeyD', 'KeyC', 'KeyV', 'KeyG', 'KeyB', 'KeyH', 'KeyN', 'KeyJ', 'KeyM',
  'KeyQ', 'Digit2', 'KeyW', 'Digit3', 'KeyE', 'KeyR', 'Digit5', 'KeyT', 'Digit6', 'KeyY', 'Digit7', 'KeyU', 'KeyI',
];
const WHITES = CODES.filter((_, n) => !NAMES[n % 12].includes('#')).length;

export function pianoHTML(touch) {
  let white = 0;
  const keys = CODES.map((code, n) => {
    const black = NAMES[n % 12].includes('#');
    // a black key straddles the join between two white ones
    const left = black ? (white - 0.32) / WHITES : white++ / WHITES;
    const width = (black ? 0.64 : 1) / WHITES;
    const letter = touch ? '' : `<small>${code.replace(/Key|Digit/, '')}</small>`;
    return `<div class="pkey ${black ? 'black' : 'white'}" data-n="${n}" style="left:${left * 100}%;width:${width * 100}%">${letter}</div>`;
  });
  return `<h2 class="drip-title small">Sing for me</h2><div class="keybed">${keys.join('')}</div>`;
}

/** Wire up the keyboard just put on screen; listeners go when it leaves. */
export function bindPiano(root, audio) {
  const bed = root.querySelector('.keybed');
  const keys = [...bed.children];
  keys.sort((a, b) => a.dataset.n - b.dataset.n);
  const fingers = new Map(); // pointer or computer key -> the note it holds

  const press = (id, n) => {
    if (fingers.get(id) === n) return;
    release(id);
    if (n === undefined) return;
    fingers.set(id, n);
    keys[n].classList.add('down');
    audio.play('piano', { volume: 0.75, rate: 2 ** (n / 12) });
  };
  const release = (id) => {
    const n = fingers.get(id);
    fingers.delete(id);
    if (n !== undefined && ![...fingers.values()].includes(n)) keys[n].classList.remove('down');
  };
  const under = (e) => {
    const k = document.elementFromPoint(e.clientX, e.clientY)?.closest('.pkey');
    return k ? Number(k.dataset.n) : undefined;
  };

  const held = new Set(); // pointers that went down on the keys
  bed.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    held.add(e.pointerId);
    press(e.pointerId, under(e));
  });
  const move = (e) => held.has(e.pointerId) && press(e.pointerId, under(e));
  const up = (e) => {
    held.delete(e.pointerId);
    release(e.pointerId);
  };
  const keydown = (e) => {
    const n = CODES.indexOf(e.code);
    if (n < 0 || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    press(e.code, n);
  };
  const keyup = (e) => release(e.code);

  const events = { pointermove: move, pointerup: up, pointercancel: up, keydown, keyup };
  for (const [name, fn] of Object.entries(events)) addEventListener(name, fn);
  const gone = new MutationObserver(() => {
    if (bed.isConnected) return;
    for (const [name, fn] of Object.entries(events)) removeEventListener(name, fn);
    gone.disconnect();
  });
  gone.observe(root, { childList: true });
}
