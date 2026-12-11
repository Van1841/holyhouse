/** Where the keys are this run, and the clues that point to them. */
import { pick } from '../core/utils.js';
import { settings, saveSettings } from '../core/settings.js';

export const LOOP_CLUE = 'WALK THE ENDLESS HALL';

export class KeyRing {
  /** `shut` keys must be inside something closed (its id is in `closed`). */
  constructor(spots, { keys = 3, loop = true, open = () => true, shut = 0, closed = new Set() } = {}) {
    const want = loop ? keys - 1 : keys;
    // never the places the last nights used
    const recent = new Set(settings.recentSpots || []);
    const used = new Set();
    this.hidden = [];
    for (let i = 0; i < want; i++) {
      const fits = (s) => open(s.room) && !used.has(s.room) && (i >= shut || closed.has(s.id));
      let list = Object.values(spots).filter((s) => fits(s) && !recent.has(s.id));
      if (!list.length) list = Object.values(spots).filter(fits);
      // a room first, then a place in it, so crowded rooms are not favoured
      const room = pick([...new Set(list.map((s) => s.room))]);
      const spot = pick(list.filter((s) => s.room === room));
      used.add(room);
      this.hidden.push({ spot, found: false });
    }
    this.all = [...this.hidden];
    settings.recentSpots = [...this.hidden.map((k) => k.spot.id), ...(settings.recentSpots || [])].slice(0, 30);
    saveSettings();
    if (loop) this.all.push({ spot: { id: 'loop', clue: LOOP_CLUE }, found: false });
    this.total = this.all.length;
    this.asked = new Set();
    this.searched = new Set();
  }

  get count() {
    return this.all.filter((k) => k.found).length;
  }

  at(spotId) {
    return this.hidden.find((k) => !k.found && k.spot.id === spotId);
  }

  /** Next séance message: a new clue first, then a cryptic repeat. */
  seance() {
    const fresh = this.all.find((k) => !k.found && !this.asked.has(k.spot.id));
    if (fresh) {
      this.asked.add(fresh.spot.id);
      return { message: fresh.spot.clue, clue: fresh.spot.clue };
    }
    const left = this.all.filter((k) => !k.found);
    if (!left.length) return { message: pick(['GET OUT', 'THE DOOR', 'RUN NOW']), clue: null };
    const k = pick(left);
    const word = k.spot.clue.split(' ').pop();
    return { message: pick([`I SAID ${word}`, `${word} ${word}`, `LOOK ${word}`]), clue: null };
  }
}

export const NOTES = [
  {
    title: 'Torn diary page',
    text: 'The doll was my daughter’s. Rosie, she named it. Since the fever took her, Rosie is never where I leave her. I have started leaving a candle in the nursery. I do not turn my back to the chair any more.',
  },
  {
    title: 'A note in a hurried hand',
    text: 'If you see her, she has seen you. Do not stand and stare: RUN. Shut doors behind you, they hold her for a breath. If your legs give out, find the dark and go silent.',
  },
  {
    title: 'Page from the caretaker’s log',
    text: 'The mains keep tripping. Something pulls at the wires. The big switch in the cellar is the only thing that holds. Push it up and pray. If she comes close in the dark, put out your lights and HOLD YOUR BREATH.',
  },
  {
    title: 'A child’s letter',
    text: 'The upstairs hall goes round and round. Mummy says count what is wrong. If anything is different, turn back. If nothing is different, keep walking. Four times right and the hall gives you something.',
  },
];
