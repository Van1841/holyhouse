/** Every full-screen menu: warning, title, settings, pause, journal, endings. */
import { pianoHTML } from './piano.js';
import { STORY, storyPage } from './story.js';
import { settings, saveSettings, tierName, isTouchDevice } from '../core/settings.js';
import { QUALITY, LEVELS } from '../config.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clockText = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const opened = Date.now();
/** Starts at 3:07 and runs; after 4:59 it is midnight again, never morning. */
function nightTime() {
  const s = (3 * 3600 + 7 * 60 + Math.floor((Date.now() - opened) / 1000)) % (5 * 3600);
  const two = (n) => String(n).padStart(2, '0');
  return `${Math.floor(s / 3600) || 12}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)} AM`;
}

export class Menus {
  constructor(root, actions) {
    this.actions = actions;
    this.el = document.createElement('div');
    this.el.className = 'screens';
    root.append(this.el);
    this.current = null;

    this.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-do]');
      if (!b) {
        if (this.current === 'title') this.actions.poke?.(e.clientX, e.clientY);
        if (this.current === 'rules') this.actions.skipRules?.();
        return;
      }
      this.actions.click?.();
      const [name, arg] = b.dataset.do.split(':');
      this.actions[name]?.(arg);
    });
    this.el.addEventListener('pointerover', (e) => {
      const b = e.target.closest('.btn');
      if (b && !b.contains(e.relatedTarget)) this.actions.hover?.();
    });
    this.el.addEventListener('input', (e) => this.change(e.target));
  }

  change(input) {
    const key = input.dataset.set;
    if (!key) return;
    if (input.type === 'checkbox') settings[key] = input.checked;
    else if (input.type === 'range') settings[key] = Number(input.value);
    else settings[key] = input.value;
    saveSettings();
    const out = input.closest('label')?.querySelector('output');
    if (out) out.textContent = Math.round(settings[key] * 100) + '%';
    this.actions.settingsChanged?.(key);
  }

  screen(name, html) {
    this.current = name.split(' ')[0];
    this.el.innerHTML = `<section class="screen ${name}">${html}</section>`;
  }

  close() {
    this.current = null;
    this.el.innerHTML = '';
  }

  btn(label, action, extra = '') {
    return `<button class="btn ${extra}" data-do="${action}">${label}</button>`;
  }

  loading(progress, label = 'Waking the house') {
    if (this.current !== 'loading') this.screen('loading', `<h2 class="drip-title small">${label}</h2><div class="load"><i></i></div><p class="sub">Best played with headphones.</p>`);
    this.el.querySelector('.load i').style.width = `${Math.round(progress * 100)}%`;
  }

  warning() {
    this.screen(
      'warning',
      `<div class="tape">WARNING</div>
       <h2 class="drip-title">DO NOT PLAY ALONE</h2>
       <p>This is a <strong>horror game</strong>. It contains <strong>sudden loud sounds</strong>, <strong>flashing lights</strong>, blood and frightening faces.</p>
       <p>If you have epilepsy, a heart condition, or are easily distressed, please do not play.</p>
       <label class="check"><input type="checkbox" data-set="reduceFlash" ${settings.reduceFlash ? 'checked' : ''}> Reduce screen flashes</label>
       <div class="row">${this.btn('I understand. Let me in', 'accept', 'primary')}</div>`,
    );
  }

  title() {
    const best = settings.highScores[0];
    this.screen(
      'title',
      `<div class="fog"></div><div class="clock">${nightTime()}</div>
       <div class="title-block">
         <p class="kicker">Some doors only lock from the inside</p>
         <h1 class="logo"><span>HOLY</span><span>HOUSE</span></h1>
         <nav class="grave">
           ${this.btn('Enter the House', 'play', 'primary')}
           ${this.btn('House tour', 'tour')}
           ${this.btn('Last Candle', 'runner')}
           ${this.btn('How to survive', 'how')}
           ${this.btn('Settings', 'openSettings')}
           ${this.btn('High scores', 'scores')}
         </nav>
         ${best ? `<p class="best">Best soul score: <b>${best.score}</b></p>` : ''}
       </div>
       <p class="dare">Touch anything in the house… if you dare. Do not stand still too long.</p>
       <div class="tip"></div>`,
    );
    clearInterval(this.clockTimer);
    this.clockTimer = setInterval(() => {
      const clock = this.el.querySelector('.clock');
      if (clock) clock.textContent = nightTime();
      else clearInterval(this.clockTimer);
    }, 250);
  }

  /** Hide the menu while the player looks at something in the hall. */
  peeking(on) {
    this.el.querySelector('.screen.title')?.classList.toggle('peeking', on);
  }

  /** Little label that follows the pointer over things in the house. */
  tip(text, x, y) {
    const t = this.el.querySelector('.tip');
    if (!t) return;
    t.textContent = text || '';
    t.classList.toggle('on', !!text);
    t.style.transform = `translate(${x + 18}px, ${y + 14}px)`;
    this.el.querySelector('.screen')?.classList.toggle('poking', !!text);
  }

  /** Is this point on the menu itself? Nothing behind it should react there. */
  overMenu(x, y) {
    const r = this.el.querySelector('.title-block')?.getBoundingClientRect();
    return !this.el.querySelector('.peeking') && !!r && x > r.left - 20 && x < r.right + 60 && y > r.top - 20 && y < r.bottom + 20;
  }

  askName(again = false) {
    this.screen(
      'panel naming',
      `<h2 class="drip-title small">Who dares enter?</h2>
       <p class="sub">${again ? 'She needs a name. Letters only.' : 'Tell the house your name. She will remember it.'}</p>
       <input id="who" type="text" maxlength="18" autocomplete="off" spellcheck="false" placeholder="your name" value="${settings.playerName || ''}">
       <div class="row">${this.btn('Back', 'back')}${this.btn('She may know me', 'saveName', 'primary')}</div>`,
    );
    const box = this.el.querySelector('#who');
    box.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') this.actions.saveName();
    });
    box.focus();
  }

  levels(current) {
    const cards = Object.entries(LEVELS)
      .map(
        ([id, l], i) => `<button class="tomb ${id === current ? 'last' : ''}" data-do="level:${id}">
           <span class="skulls">${'☠'.repeat(i + 1)}</span><b>${l.label}</b><em>${l.tag}</em>
           <small>${l.keys} keys${l.needPower ? ' · power' : ''}${l.loop ? ' · endless hall some nights' : ''}</small></button>`,
      )
      .join('');
    this.screen('panel levels', `<h2 class="drip-title small">Choose your night</h2><div class="tombs">${cards}</div><div class="row">${this.btn('Back', 'back')}${this.btn(`Name: ${settings.playerName}`, 'rename')}</div>`);
  }

  /** The guide shown before a night: goal, controls, then how not to die. */
  rules(level, keys, touch, page = 0) {
    const card = (n, title, text) => `<div class="card" style="animation-delay:${0.1 + n * 0.14}s"><i>${n}</i><b>${title}</b><span>${text}</span></div>`;
    const keysHelp = touch
      ? [['Left thumb', 'walk (push far: run)'], ['Right side', 'drag to look, tap to use'], ['USE', 'open, take, hide'], ['TORCH', 'on / off'], ['BREATH', 'HOLD it'], ['SHOOT', 'fire'], ['SALT · HOLY', 'throw a charm'], ['?', 'hint'], ['II', 'pause, journal']]
      : [['W A S D', 'walk'], ['Shift', 'run'], ['Mouse', 'look'], ['E / click', 'open, take, hide'], ['F', 'torch on / off'], ['HOLD Space', 'hold breath'], ['G / right click', 'shoot'], ['Q', 'throw salt'], ['R', 'holy water'], ['H', 'hint'], ['J', 'journal'], ['Esc', 'pause']];
    const pages = [
      [
        'YOUR GOAL',
        `<div class="cards">
          ${card(1, 'Ask', 'The Ouija board in the living room: first door on the left in the hallway.')}
          ${card(2, 'Search', `Find <em>${keys} golden keys</em> in drums, cupboards, beds, shelves.${level.loop ? ' One waits in the endless hall.' : ''}`)}
          ${card(3, level.needPower ? 'Power' : 'Door', level.needPower ? 'Push the <em>main switch</em> in the basement.' : 'Take the keys to the <em>front door</em>.')}
          ${card(4, 'Escape', '<em>Run through the forest</em> and open the iron gate.')}
        </div><p class="sub">The list in the top left corner always shows the next step. The golden arrow shows the way.</p>`,
      ],
      ['CONTROLS', `<div class="keys-help">${keysHelp.map(([k, v]) => `<span><kbd>${k}</kbd></span><em>${v}</em>`).join('')}</div>`],
      [
        'STAY ALIVE',
        `<div class="cards">
          ${card(1, 'If you see her', 'She has seen you. <em>Run</em>, shut doors, get into a cupboard.')}
          ${card(2, 'Breath', 'Torch off and hold your breath to vanish. When the screen turns red, <em>let go</em> or you die.')}
          ${card(3, 'Fight', `Revolver: <em>${level.bullets} bullets</em>, 2 minutes each. Salt makes her flee, holy water drops her.`)}
          ${card(4, 'Tricks', 'Feed the fires. Turn on the tap or the gramophone to draw her away. Read the red book.')}
        </div>`,
      ],
    ];
    const [title, body] = pages[page];
    this.screen(
      'rules',
      `<h2 class="dead">${page === 0 && settings.playerName ? `${esc(settings.playerName.toUpperCase())}, ` : ''}${title}</h2>
       ${body}
       <div class="row">${page < 2 ? this.btn('Next', 'nextRules', 'primary') + this.btn('Skip guide', 'startNight') : this.btn('Begin the night', 'startNight', 'primary')}</div>
       <p class="skip">${page + 1} / 3</p>`,
    );
  }

  how(touch) {
    this.screen(
      'panel',
      `<h2 class="drip-title small">How to survive</h2>
       <ul>
         <li><b>Find the golden keys</b> (2 on Basic, 3 otherwise). Ask the Ouija board in the living room.</li>
         <li>Stuck? Follow the golden arrow to the board. After that, ${touch ? 'tap <b>?</b>' : 'press <b>H</b>'} for a hint.</li>
         <li>On Medium and Advanced, <b>restore the main power</b> in the basement.</li>
         <li>Open the <b>front door</b>, then <b>run through the forest</b> to the gate.</li>
         <li><b>If you see her, she has seen you.</b> Run. Shut doors behind you.</li>
         <li><b>Hide</b> in a cupboard, or switch the torch off and <b>hold your breath</b> (${touch ? 'hold BREATH' : 'hold SPACE'}).</li>
         <li><b>Shoot</b> her and she stays down for 2 minutes. Bullets: 2 Basic, 3 Medium, 5 Advanced.</li>
         <li><b>Salt</b> (${touch ? 'SALT button' : 'Q'}) makes her flee. <b>Holy water</b> (${touch ? 'HOLY button' : 'R'}) drops her for a minute. Find them around the house.</li>
         <li><b>Feed a fire</b> with sticks and she keeps out of that room. The <b>kitchen tap</b> and the <b>gramophone</b> draw her to them.</li>
         <li>The glowing <b>red book</b> tells you where a key is.</li>
         <li><b>Endless hall</b> (Advanced): upstairs door in the foyer. Something strange: <b>turn back</b>. All normal: <b>walk on</b>. Four right in a row gives the key.</li>
         <li><b>House tour</b> lets you walk the whole house with nothing hunting you.</li>
       </ul>
       <p class="sub">${touch ? 'Left thumb: move (push fully to run). Right side: look. Buttons: use, torch, shoot, breath.' : 'WASD move · Mouse look · Shift run · E use · F torch · Space hold breath · G shoot · H hint · J journal · Esc pause'}</p>
       <div class="row">${this.btn('Back', 'back')}</div>`,
    );
  }

  settingsScreen() {
    const opt = (set, value, label) => `<option value="${value}" ${settings[set] === value ? 'selected' : ''}>${label}</option>`;
    this.screen(
      'panel',
      `<h2 class="drip-title small">Settings</h2>
       <div class="form">
         <label>Jump scare intensity<select data-set="intensity">${opt('intensity', 'low', 'Low')}${opt('intensity', 'normal', 'Normal')}${opt('intensity', 'extreme', 'Extreme')}</select></label>
         <label>Graphics<select data-set="quality">${opt('quality', 'auto', `Auto (${QUALITY[tierName()].label})`)}${opt('quality', 'high', 'High')}${opt('quality', 'medium', 'Medium')}${opt('quality', 'low', 'Low')}</select></label>
         <label>Master volume<input type="range" min="0" max="1" step="0.05" value="${settings.volume}" data-set="volume"><output>${Math.round(settings.volume * 100)}%</output></label>
         <label>Look sensitivity<input type="range" min="0.4" max="2.2" step="0.1" value="${settings.sensitivity}" data-set="sensitivity"><output>${Math.round(settings.sensitivity * 100)}%</output></label>
         <label class="check"><input type="checkbox" data-set="reduceFlash" ${settings.reduceFlash ? 'checked' : ''}> Reduce screen flashes</label>
         ${isTouchDevice() ? `<p class="sub">Show on screen (hidden joystick still works: drag on the left)</p>
         <div class="toggles">${[['touchStick', 'Joystick'], ['touchUse', 'Use button'], ['touchTorch', 'Torch button'], ['touchShoot', 'Shoot button'], ['touchBreath', 'Breath button']].map(([k, label]) => `<label class="check"><input type="checkbox" data-set="${k}" ${settings[k] ? 'checked' : ''}> ${label}</label>`).join('')}</div>
         <label>Button strength<input type="range" min="0.2" max="1" step="0.1" value="${settings.touchAlpha}" data-set="touchAlpha"><output>${Math.round(settings.touchAlpha * 100)}%</output></label>` : ''}
       </div>
       <p class="sub">Graphics changes apply from your next run.</p>
       <div class="row">${this.btn('Back', 'back')}</div>`,
    );
  }

  scores() {
    const rows = settings.highScores.map((s, i) => `<tr><td>${i + 1}</td><td>${s.score}</td><td>${s.won ? 'Escaped' : 'Taken'}</td><td>${esc(s.date)}</td></tr>`).join('');
    this.screen(
      'panel',
      `<h2 class="drip-title small">High scores</h2>
       ${rows ? `<table>${rows}</table>` : '<p>No one has lived to be remembered yet.</p>'}
       ${settings.runnerBest ? `<p class="sub">Last Candle best: ${Number(settings.runnerBest)}</p>` : ''}
       <div class="row">${this.btn('Back', 'back')}</div>`,
    );
  }

  pause({ inLoop }) {
    this.screen(
      'pause',
      `<h2 class="drip-title">PAUSED</h2>
       <p class="sub">She is still in the house.</p>
       ${this.btn('Resume', 'resume', 'primary')}
       ${this.btn('Journal', 'journal')}
       ${inLoop ? this.btn('Leave the endless hall', 'leaveLoop') : ''}
       ${this.btn('Settings', 'openSettings')}
       ${this.btn('Abandon the night', 'quit')}`,
    );
  }

  storybook(page) {
    const last = page === STORY.length - 1;
    this.screen('storybook', `${storyPage(page)}<div class="row">${page ? this.btn('Back', 'storyPrev') : ''}${last ? '' : this.btn('Turn the page', 'storyNext', 'primary')}${this.btn('Close', 'closeJournal', last ? 'primary' : '')}</div>`);
  }

  piano(touch) {
    this.screen('piano', `${pianoHTML(touch)}<div class="row">${this.btn('Get up', 'closeJournal', 'primary')}</div>`);
  }

  journal(entries) {
    const list = entries.length
      ? [...entries]
          .reverse()
          .map((e) => `<article class="${e.type}"><h3>${e.type === 'clue' ? 'The board spelled' : esc(e.title)}</h3><p>${esc(e.text)}</p></article>`)
          .join('')
      : '<p class="empty">Nothing written yet. Try the Ouija board in the living room.</p>';
    this.screen('journal', `<div class="book"><h2>Journal</h2>${list}</div><div class="row">${this.btn('Close', 'closeJournal', 'primary')}</div>`);
  }

  table(b) {
    return `<table class="score">${b.rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}<tr class="total"><td>Total</td><td>${b.total}</td></tr></table>`;
  }

  gameOver(b, why) {
    this.screen(
      'over',
      `<h2 class="dead">YOU DIED</h2>
       <p class="sub">${why === 'breath' ? 'You held your breath too long.' : 'The Watcher has you now.'} You lasted ${clockText(b.time)}.</p>
       ${this.table(b)}
       <div class="row">${this.btn('Try again', 'again', 'primary')}${this.btn('Title', 'quit')}</div>`,
    );
  }

  win(b) {
    this.screen(
      'win',
      `<h2 class="drip-title">YOU ESCAPED</h2>
       <p class="sub">The rain has never felt so kind. Escape time ${clockText(b.time)}.</p>
       ${this.table(b)}
       <p class="sub small">…something in an upstairs window is waving.</p>
       <div class="row">${this.btn('Play again', 'again', 'primary')}${this.btn('Title', 'quit')}</div>`,
    );
  }

  runnerOver(score, best, fromHouse) {
    this.screen(
      'over',
      `<h2 class="dead">CANDLE OUT</h2>
       <p class="sub">Score <b>${score}</b> · Best <b>${best}</b></p>
       <div class="row">${fromHouse ? this.btn('Back to the house', 'runnerReturn', 'primary') : this.btn('Run again', 'runner', 'primary') + this.btn('Title', 'quit')}</div>`,
    );
  }
}
