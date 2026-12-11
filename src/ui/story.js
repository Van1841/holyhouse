/** The book on the library stand: who she was, and what became of her. Fiction. */
import { assetUrl } from '../core/assets.js';

export const STORY = [
  {
    title: 'The Girl in Red',
    photo: 'story/before.webp',
    caption: 'Van Ani, before.',
    text: 'A Saturday night. A red dress, a phone in her hand, the warm light beside her chair.\n\nShe laughed easily, hated horror films, and never once believed in ghosts.',
  },
  {
    title: 'The Message',
    text: 'At midnight her phone lit up.\n\n"The old house is open tonight. Something of yours is waiting. Come before 3:07."\n\nThe number was her own.\n\nShe should have laughed. Instead she went.',
  },
  {
    title: 'The House That Knew Her',
    text: 'Every fire was burning for her. A gramophone played a song only her mother used to hum.\n\nIn the hall hung her portrait, painted long ago, with her name already on it.\n\nBehind her, the front door shut. The golden keys were gone.',
  },
  {
    title: '3:07',
    text: 'She searched every drum, every drawer, every cupboard.\n\nThe fires died one by one. The storm took the lights. Somewhere below she heard anklets, though she was standing perfectly still.\n\nThen every clock in the house stopped.',
  },
  {
    title: 'What Sat in the Chair',
    photo: 'story/after.webp',
    caption: 'Van Ani, after.',
    text: 'When morning came the house was empty, except for a girl in a red dress, sitting very still.\n\nSame chair. Same dress.\n\nHer eyes had turned white, and she was no longer looking at her phone.',
  },
  {
    title: 'Why She Haunts',
    text: 'The house will not stay empty. It keeps one soul, always.\n\nIf someone else stays, she can leave.\n\nSo when you gather the keys she follows you, and says your name, and begs you, in her own way, to stay.',
  },
  {
    title: 'If You Want to Live',
    text: 'Feed the fires: she remembers the cold.\nPlay her song: she cannot walk past it.\nSalt, holy water and silver will hold her back.\n\nAnd when you reach the gate, do not look back.\n\nShe hates goodbyes.',
  },
];

export function storyPage(i) {
  const p = STORY[i];
  const photo = p.photo ? `<figure><img src="${assetUrl(p.photo)}" alt=""><figcaption>${p.caption}</figcaption></figure>` : '';
  return `<div class="spread ${p.photo ? 'with-photo' : ''}">${photo}<div><h2>${p.title}</h2><p>${p.text}</p><small>${i + 1} / ${STORY.length}</small></div></div>`;
}
