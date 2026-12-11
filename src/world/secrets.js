/**
 * What the house hides: more places a key can be, things to touch and writing on
 * the side walls.
 */
import * as THREE from 'three';
import { decals } from './textures.js';
import { rand } from '../core/utils.js';

/** id, room, x, y (above that room's floor), z, radius, prompt, séance words */
const HIDING = [
  ['coats', 'foyer', -5.9, 1.3, 10.95, 0.5, 'Search the old coats', 'IN THE OLD COATS'],
  ['crates', 'foyer', 6.35, 0.75, 4.2, 0.45, 'Look in the crate', 'IN THE CRATE'],
  ['halltable', 'hall', -1.65, 0.86, -3, 0.36, 'Open the hall drawer', 'BY THE FIRST STEPS'],
  ['hallend', 'hall', 1.6, 0.88, -20.1, 0.36, 'Search the far table', 'UNDER THE FAR WINDOW'],
  ['cushions', 'living', -8.6, 0.62, -5.4, 0.45, 'Dig between the cushions', 'WHERE GUESTS SAT'],
  ['shelf', 'living', -4.9, 1.2, -0.62, 0.5, 'Search the shelf', 'BETWEEN OLD PAGES'],
  ['plates', 'kitchen', 6.55, 0.9, -4.35, 0.4, 'Search the rotten food', 'UNDER THE ROT'],
  ['globe', 'library', -5, 0.82, -14.4, 0.42, 'Search the reading table', 'WHERE HE READ'],
  ['blocks', 'kids', -7.28, 0.2, -3.46, 0.4, 'Move the toy blocks', 'AMONG HER TOYS'],
  ['musicbox', 'kids', -2.4, 1.5, -6.2, 0.34, 'Open the music box', 'WHERE THE SONG IS'],
  ['candles', 'dining', 11.2, 0.92, 6, 0.45, 'Search the feast table', 'ON THE LONG TABLE'],
  ['hearth', 'dining', 18.3, 0.5, 6, 0.55, 'Search the dining hearth', 'BESIDE THE DINING FIRE'],
  ['vanity', 'guest', -13.5, 0.88, 0.7, 0.42, 'Open her jewel box', 'WHERE SHE PAINTED HER LIPS'],
  ['copper', 'guest', -9, 0.7, 10, 0.55, 'Reach into the copper bath', 'IN THE COPPER BATH'],
  ['nightstand', 'master', 11.3, 0.72, -8.1, 0.4, 'Open the night stand', 'BESIDE HIS PILLOW'],
  ['dresser', 'master', 7, 0.9, -0.7, 0.42, 'Search the dressing table', 'BEFORE HER MIRROR'],
  ['basin', 'bath', 0.7, 0.95, -14.2, 0.4, 'Reach into the basin', 'WHERE HE WASHED'],
  ['boiler', 'basement', 13.6, 0.65, -23.4, 0.5, 'Reach under the boiler', 'WHERE IT BURNS'],
  ['sidetable', 'foyer', -6.45, 0.92, 7.8, 0.4, 'Search the side table', 'BY THE TWO CANDLES'],
  ['tipchair', 'foyer', -5.2, 0.3, 2.7, 0.4, 'Look under the fallen chair', 'UNDER THE FALLEN SEAT'],
  ['planks', 'foyer', -3.8, 0.15, 3.6, 0.45, 'Lift the loose boards', 'BENEATH BROKEN WOOD'],
  ['doormat', 'foyer', 1.7, 0.12, 11.5, 0.35, 'Search beside the front door', 'WHERE YOU CAME IN'],
  ['papers', 'hall', 0.5, 0.1, -6, 0.35, 'Lift the torn papers', 'UNDER SCATTERED WORDS'],
  ['mirrorback', 'hall', -1.7, 0.9, -13, 0.35, 'Feel behind the mirror', 'BEHIND YOUR OWN FACE'],
  ['runner', 'hall', 0.7, 0.1, -17.6, 0.35, 'Lift the edge of the rug', 'UNDER HER LONG CARPET'],
  ['coffee', 'living', -10.1, 0.52, -5.35, 0.35, 'Search the low table', 'BEFORE THE FIRE'],
  ['livboards', 'living', -6.5, 0.15, -8, 0.45, 'Move the fallen planks', 'NEAR THE TIME KEEPER'],
  ['livchair', 'living', -6, 0.3, -1.8, 0.4, 'Check under the chair', 'BY THE SEWN SEAT'],
  ['oven', 'kitchen', 6.6, 0.55, -9.12, 0.4, 'Open the oven', 'WHERE BREAD BURNED'],
  ['crate2', 'kitchen', 10.4, 0.75, -0.7, 0.4, 'Search the kitchen crate', 'IN THE PANTRY BOX'],
  ['pans', 'kitchen', 6.4, 2.25, -6.4, 0.4, 'Reach up to the pans', 'AMONG HANGING IRON'],
  ['undertable', 'kitchen', 6.4, 0.35, -4.6, 0.4, 'Look under the table', 'AT THE FEET OF THE EATERS'],
  ['shelves', 'library', -11.35, 1.2, -12.5, 0.4, 'Search the west shelf', 'ON THE SILENT SHELF'],
  ['northshelf', 'library', -6.2, 1.15, -21.4, 0.4, 'Pull out a book', 'BEHIND THE NORTH PAGES'],
  ['readchair', 'library', -3.9, 0.55, -19.8, 0.35, 'Feel the reading chair', 'WHERE THE SCHOLAR SAT'],
  ['dollcorner', 'kids', -9.6, 0.15, -8.4, 0.45, 'Search Rosie\u2019s corner', 'WHERE ROSIE SLEEPS'],
  ['drawings', 'kids', -9.5, 0.9, -0.3, 0.35, 'Look behind her drawings', 'BEHIND CRAYON PICTURES'],
  ['horsefoot', 'kids', -3.5, 0.2, -6.3, 0.35, 'Check under the rocking horse', 'UNDER THE WOODEN HORSE'],
  ['dinchair', 'dining', 10.6, 0.55, 4.8, 0.35, 'Check the first chair', 'AT THE FIRST SEAT'],
  ['dinfloor', 'dining', 9.2, 0.15, 10, 0.45, 'Search the dark corner', 'WHERE CRUMBS FALL'],
  ['platter', 'dining', 16.3, 1.0, 5.95, 0.3, 'Lift the silver platter', 'UNDER THE SERVED HEAD'],
  ['guestbed', 'guest', -17.4, 0.9, 6.4, 0.5, 'Search the old bed', 'WHERE THE GUEST NEVER WOKE'],
  ['guestsofa', 'guest', -10.5, 0.6, 3, 0.4, 'Search the dark sofa', 'IN THE WAITING SEAT'],
  ['guestboards', 'guest', -9, 0.15, 5.6, 0.4, 'Lift the guest room planks', 'UNDER THE ROTTEN FLOOR'],
  ['mastsofa', 'master', 1.1, 0.6, -7, 0.4, 'Search the bedroom sofa', 'WHERE HE DRANK ALONE'],
  ['mastfire', 'master', -1.5, 1.75, -6.3, 0.35, 'Search above the bedroom fire', 'ABOVE HIS FIRE'],
  ['bathtub2', 'bath', 1.3, 0.75, -20.2, 0.4, 'Reach into the old tub', 'IN THE FORGOTTEN TUB'],
  ['pillar', 'bath', 3.8, 0.2, -21.1, 0.35, 'Feel behind the pillar', 'BEHIND WHITE STONE'],
  ['jars', 'basement', 6.4, 1.28, -25.35, 0.4, 'Search among the jars', 'AMONG RED JARS'],
  ['jars2', 'basement', 7.9, 1.95, -25.35, 0.4, 'Search the high jars', 'ON THE HIGHEST JAR'],
  ['cellcrate', 'basement', 14.4, 0.95, -13.7, 0.4, 'Search the cellar crate', 'IN THE BOX BELOW'],
  ['cellboards', 'basement', 11, 0.15, -20, 0.45, 'Turn over the boards', 'WHERE PLANKS HIDE'],
  ['switchfoot', 'basement', 10.9, 0.2, -25.4, 0.35, 'Search below the switch', 'AT THE FOOT OF POWER'],
  ['uptable', 'lounge', -7, 0.52, -19.5, 0.35, 'Search the tea table', 'WHERE TEA WENT COLD'],
  ['upshelf', 'lounge', -2.6, 1.2, -19.5, 0.4, 'Search her shelf', 'ON HER OWN SHELF'],
  ['herrobe', 'hers', -19.6, 1.2, -10.85, 0.45, 'Open her wardrobe', 'AMONG HER RED SILKS'],
  ['hercandle', 'hers', -14.6, 0.88, -10.9, 0.35, 'Search by the candelabra', 'UNDER THREE FLAMES'],
  ['musicsofa', 'music', 14.2, 0.6, -4.2, 0.45, 'Search the music sofa', 'WHERE SHE LISTENED'],
  ['stool', 'music', 18.7, 0.55, -7.2, 0.35, 'Check the piano seat', 'WHERE THE PLAYER SAT'],
];

const WRITING = [
  ['foyer', 'w', 5.6, 1.7, 'SHE DIED HERE'], ['foyer', 'e', 5.4, 1.9, 'LEAVE NOW'],
  ['hall', 'w', -7.6, 2.35, 'SHE DIED HERE'], ['hall', 'e', -15.2, 2.2, 'IT WAS NOT A FALL'], ['hall', 'w', -13.8, 1.5, 'HELP ME'], ['hall', 'e', -6.9, 2.3, 'HER HOUSE'],
  ['living', 's', -6.8, 2.4, 'ASK THE BOARD'], ['kitchen', 's', 8.2, 2.3, 'DO NOT EAT IT'], ['library', 'n', -3.4, 2.6, 'BURN THE DIARY'],
  ['dining', 'e', 2.4, 2.2, 'THE LAST SUPPER'], ['guest', 'e', 9.4, 2.4, 'SHE SLEPT HERE'], ['master', 'w', -10, 2.3, 'SHE DIED HERE'],
  ['bath', 'w', -20.4, 2.4, 'HE HELD HER UNDER'], ['basement', 'w', -23, 1.9, 'BURIED HERE'], ['kids', 'e', -8.4, 2.2, 'MUMMY'],
];

/** Things to prod: x, y above the floor, z, radius, name, what you learn. */
const CURIOS = [
  ['foyer', 0, 2.6, 6, 0.8, 'Look up at the chandelier', ['It swings. There is no wind in here.', 'One crystal is missing. Something took it.']],
  ['living', -7.4, 1.97, -9.4, 0.4, 'Read the clock face', ['Stopped at 3:07. All the clocks stopped at 3:07.', 'Something is ticking inside. The hands do not move.']],
  ['living', -11.5, 1.8, -5, 0.5, 'Study the mantel', ['"V. — forgive me." Scratched with a nail.', 'A wedding ring, black with soot.']],
  ['living', -10.2, 0.6, -2.6, 0.5, 'Touch the armchair', ['Still warm. Someone was just sitting here.', 'Long black hairs on the velvet.']],
  ['kitchen', 10.4, 1.4, -8.6, 0.5, 'Listen to the ice box', ['Three slow knocks from inside.', 'It hums. It has no power cord.']],
  ['dining', 13.25, 1.0, 6, 0.7, 'Look at the feast', ['Thirteen plates. Twelve chairs.', 'The soup is still warm.']],
  ['dining', 9.2, 1.0, 11.5, 0.6, 'Peer into the dark', ['Something under the table peers back.', 'A child hums, very close to your knee.']],
  ['guest', -17.2, 0.9, 6, 0.9, 'Lift the sheet', ['The shape of a body, pressed into the mattress.', 'The pillow is wet. It smells of the river.']],
  ['guest', -15, 1.6, 11.2, 0.5, 'Listen at the wardrobe', ['Fingernails. Slowly. From the inside.', 'Her dresses sway by themselves.']],
  ['master', 10.2, 1.0, -6, 0.9, 'Touch the great bed', ['Two hollows. One is still breathing.', 'The sheets pull tighter under your hand.']],
  ['master', 1, 1.5, -11.2, 0.6, 'Open the wardrobe a crack', ['An eye. Then it is gone.', 'His suits, all slashed.']],
  ['bath', 0.6, 1.6, -16.4, 0.5, 'Wipe the mirror', ['Behind your face: another face.', '"STILL HERE" appears in the steam.']],
  ['bath', 9.4, 0.6, -13.2, 0.4, 'Lift the lid', ['Black water. Hair. Close it.', 'Something taps the porcelain from below.']],
  ['basement', 13.7, 1.6, -24, 0.6, 'Put your ear to the boiler', ['Someone is singing inside it.', 'It breathes in. It does not breathe out.']],
  ['library', -9.4, 1.4, -11.8, 0.5, 'Knock on the cupboard', ['Something knocks back.', 'A long exhale through the keyhole.']],
  ['kids', -3.5, 0.9, -6.8, 0.5, 'Rock the horse', ['It keeps rocking after you stop.', 'A child giggles behind you.']],
];

export function furnishSecrets(m) {
  for (const [id, room, x, y, z, radius, label, clue] of HIDING) m.spot(id, { room, x, y: m.rooms[room].y0 + y, z, radius, label, clue });

  for (const [room, side, along, y, text] of WRITING) {
    m.wallDecal(room, side, along, y, decals.words(text), Math.min(2.4, 0.5 + text.length * 0.13), 0.55, rand(-0.07, 0.07));
  }

  const curio = (id, room, pos, radius, label, lines) =>
    m.interact({ id: 'curio_' + id, room, pos, radius, prompt: label, use: () => m.hooks.use('examine', lines) });
  CURIOS.forEach(([room, x, y, z, radius, label, lines], i) => curio(i, room, new THREE.Vector3(x, m.rooms[room].y0 + y, z), radius, label, lines));
  m.paintings.forEach((p, i) =>
    curio('painting' + i, p.room, p.group.position, p.w * 0.45, 'Study the portrait', ['Her eyes follow your hand.', 'The paint is wet. It is red.', '"She never left," says the brass plate.', 'The mouth was closed a moment ago.']),
  );
}
