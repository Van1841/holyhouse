/** In-game overlay: meters, keys, prompts, messages, touch controls. */
import { CONFIG } from '../config.js';
import { ICONS } from './icons.js';
import { settings, saveSettings } from '../core/settings.js';

export class HUD {
  constructor(root, input) {
    this.input = input;
    this.el = document.createElement('div');
    this.el.className = 'hud hidden' + (input.touch ? ' touch' : '');
    this.el.innerHTML = `
      <div class="danger"></div>
      <div class="blackout"></div>
      <div class="meters">
        <div class="meter battery">${ICONS.torch}<div class="track"><i></i></div><b></b></div>
        <div class="torch-state"></div>
        <div class="ammo"></div>
        <div class="items"></div>
        <ol class="checklist"></ol>
      </div>
      <div class="gone"></div>
      <div class="suffocate"><b>LET GO. BREATHE!</b></div>
      <div class="looppanel"></div>
      <div class="loopcard">
        <h3>THE ENDLESS HALL</h3>
        <p>The same stretch of corridor repeats. Each time you walk it, look for <b>one strange thing</b>.</p>
        <div class="ways">
          <div><b>Something is strange</b><span>TURN AROUND<br>walk back the way you came</span></div>
          <div><b>Everything is normal</b><span>KEEP WALKING<br>straight ahead</span></div>
        </div>
        <p>Strange means: a bleeding or upside-down portrait, a missing or red lamp, an extra or open door, blood, footprints, skulls, a doll, a woman.</p>
        <p><b>4 right in a row</b> and a key appears. One mistake starts the count again. Stuck? ${input.touch ? 'Tap ?' : 'Press H'}.</p>
        <small>${input.touch ? 'Tap here to begin' : 'Press E or click to begin'}</small>
      </div>
      <div class="tome"><div class="page"><p class="first"></p><p class="text"></p><p class="warn"></p><small>${input.touch ? 'tap' : 'E'} to close the book</small></div></div>
      <div class="closet"><p>${input.touch ? 'Tap here to come out' : 'E · come out'}</p></div>
      <div class="keys">${ICONS.key.repeat(3)}<span class="count">0/3</span></div>
      <div class="player-name"></div>
      <div class="objective"></div>
      <div class="room-name"></div>
      <div class="guide"><i>▲</i><span></span></div>
      <div class="crosshair"></div>
      <div class="prompt"><kbd>E</kbd><span></span></div>
      <div class="breath"><span>${input.touch ? 'BREATH' : 'HOLD BREATH · SPACE'}</span><div class="track"><i></i></div></div>
      <div class="messages"></div>
      <div class="whisper"></div>
      <div class="omen"></div>
      <div class="seance"><p></p><small>${input.touch ? 'tap' : 'click'} to hurry the board</small></div>
      <div class="hint">WASD move · MOUSE look · SHIFT run · F torch · E use · SPACE hold breath · G shoot · H hint · J journal · ESC pause</div>
      <div class="controls">
        <div class="look-zone"></div>
        <div class="move-zone"></div>
        <div class="stick"><i></i></div>
        <button class="t-btn use" data-act="interact">${ICONS.hand}<small>USE</small></button>
        <button class="t-btn torch" data-act="flashlight">${ICONS.torch}<small>TORCH</small></button>
        <button class="t-btn shoot" data-act="shoot">✛<small>SHOOT</small></button>
        <button class="t-btn lungs" data-act="breath">${ICONS.lungs}<small>BREATH</small></button>
        <button class="t-btn small hintbtn" data-act="hint">?</button>
        <button class="t-btn small pause" data-act="pause">❚❚</button>
        <button class="t-btn charm salt" data-act="salt">SALT<small></small></button>
        <button class="t-btn charm water" data-act="water">HOLY<small></small></button>
      </div>`;
    root.append(this.el);
    const q = (s) => this.el.querySelector(s);
    this.refs = {
      battery: q('.battery'), torchState: q('.torch-state'), ammo: q('.ammo'), gone: q('.gone'), items: q('.items'), checklist: q('.checklist'), suffocate: q('.suffocate'), loopPanel: q('.looppanel'), loopCard: q('.loopcard'), tome: q('.tome'), salt: q('.t-btn.salt'), water: q('.t-btn.water'), closet: q('.closet'), keys: [...this.el.querySelectorAll('.keys svg')], count: q('.keys .count'),
      objective: q('.objective'), room: q('.room-name'), prompt: q('.prompt'), promptText: q('.prompt span'), cross: q('.crosshair'),
      breath: q('.breath'), breathBar: q('.breath i'), messages: q('.messages'), whisper: q('.whisper'), seance: q('.seance'),
      seanceText: q('.seance p'), blackout: q('.blackout'), danger: q('.danger'), hint: q('.hint'), use: q('.t-btn.use'),
    };
    this.cache = {};
    input.bindTouch(this.el);
    const tap = (el, act) => el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      input.pressed.add(act);
    });
    tap(this.refs.closet, 'interact');
    tap(this.refs.seance, 'interact');
    tap(this.refs.loopCard, 'interact');
    tap(this.refs.tome, 'interact');
    this.applyControls();
  }

  /** Which on-screen controls the player wants to see. */
  applyControls() {
    const off = { 'no-stick': !settings.touchStick, 'no-use': !settings.touchUse, 'no-torch': !settings.touchTorch, 'no-shoot': !settings.touchShoot, 'no-lungs': !settings.touchBreath };
    for (const [name, on] of Object.entries(off)) this.el.classList.toggle(name, on);
    this.el.style.setProperty('--btn-alpha', settings.touchAlpha);
  }

  loopCard(on) {
    this.refs.loopCard.classList.toggle('on', on);
  }

  tome(page) {
    const el = this.refs.tome;
    el.classList.toggle('on', !!page);
    if (!page) return;
    for (const key of ['first', 'text', 'warn']) el.querySelector('.' + key).textContent = page[key];
  }

  hiding(on) {
    this.el.classList.toggle('in-closet', on);
  }

  set(key, value, apply) {
    if (this.cache[key] === value) return;
    this.cache[key] = value;
    apply(value);
  }

  show(on) {
    this.el.classList.toggle('hidden', !on);
  }

  reset() {
    this.cache = {};
    this.el.querySelector('.player-name').textContent = settings.playerName || '';
    this.refs.messages.innerHTML = '';
    this.refs.hint.classList.remove('gone');
    this.seance(false);
    this.hiding(false);
    this.loopCard(false);
    this.tome(null);
    this.applyControls();
    this.prompt(null);
    this.hintTime = 16;
  }

  prompt(text) {
    this.set('prompt', text || '', (t) => {
      if (t) this.refs.promptText.textContent = t;
      this.refs.prompt.classList.toggle('on', !!t);
      this.refs.cross.classList.toggle('on', !!t);
      this.refs.use.classList.toggle('ready', !!t);
    });
  }

  /** Point the way: angle in radians clockwise from straight ahead. */
  arrow(angle, text) {
    const el = (this.guideEl ||= this.el.querySelector('.guide'));
    el.classList.toggle('on', angle !== null);
    if (angle === null) return;
    el.firstElementChild.style.rotate = `${angle.toFixed(2)}rad`;
    this.set('guide', text, (t) => (el.lastElementChild.textContent = t));
  }

  message(text, style = '') {
    const box = this.refs.messages;
    if (box.lastElementChild?.textContent === text) return;
    const p = document.createElement('p');
    p.className = style;
    p.textContent = text;
    box.append(p);
    while (box.children.length > (this.input.touch ? 1 : 3)) box.firstElementChild.remove();
    setTimeout(() => p.remove(), 4600);
  }

  /** Relief after a scare that was not her. */
  phew(text) {
    this.message(text, 'phew');
  }

  whisper(word) {
    const el = this.refs.whisper;
    el.textContent = word;
    el.style.left = `${20 + Math.random() * 60}%`;
    el.style.top = `${22 + Math.random() * 46}%`;
    el.classList.remove('on');
    void el.offsetWidth;
    el.classList.add('on');
  }

  /** Big shaking words for the moment before she arrives. */
  omen(text) {
    const el = this.el.querySelector('.omen');
    el.textContent = text;
    el.classList.remove('on');
    void el.offsetWidth;
    el.classList.add('on');
  }

  seance(on, text = '') {
    this.refs.seance.classList.toggle('on', on);
    this.el.classList.toggle('in-seance', on);
    this.refs.seanceText.innerHTML = [...text].map((c) => `<span>${c === ' ' ? '&nbsp;' : c}</span>`).join('');
  }

  blackout(seconds) {
    const el = this.refs.blackout;
    el.classList.add('on');
    clearTimeout(this.blackoutTimer);
    this.blackoutTimer = setTimeout(() => el.classList.remove('on'), seconds * 1000);
  }

  update(game, dt) {
    const { flashlight, player } = game;
    const meter = (key, el, value, off) => {
      this.set(key, Math.round(value), (v) => {
        el.querySelector('i').style.width = `${v}%`;
        el.querySelector('b').textContent = v;
        el.classList.toggle('low', v < 20);
      });
      this.set(key + 'off', off, (v) => el.classList.toggle('off', v));
    };
    meter('battery', this.refs.battery, flashlight.battery, !flashlight.on);
    const key = this.input.touch ? '' : 'F · ';
    this.set('torch', flashlight.on, (on) => {
      this.refs.torchState.textContent = `${key}TORCH ${on ? 'ON' : 'OFF'}`;
      this.refs.torchState.classList.toggle('off', !on);
    });
    this.set('ammo', game.tour ? -1 : game.gun.ammo, (n) => {
      this.refs.ammo.innerHTML = n < 0 ? '' : `<span>GUN</span>${'<i></i>'.repeat(n)}${'<i class="spent"></i>'.repeat(Math.max(0, game.level.bullets - n))}<em>${this.input.touch ? '' : 'G / right click'}</em>`;
    });
    const dead = !game.escape && !game.tour && game.ghost.dead > 0 ? Math.ceil(game.ghost.dead) : 0;
    this.set('dead', dead, (s) => {
      this.refs.gone.innerHTML = s ? `<span>SHE IS DOWN</span><b>${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</b><small>search while you can</small>` : '';
      this.refs.gone.classList.toggle('on', !!s);
    });
    const inv = game.charms.inv;
    this.set('inv', game.tour ? '' : `${inv.salt},${inv.water},${inv.wood}`, (v) => {
      const k = (t) => (this.input.touch ? '' : ` <kbd>${t}</kbd>`);
      this.refs.items.innerHTML = v ? `<span class="${inv.salt ? '' : 'none'}">SALT ${inv.salt}${k('Q')}</span><span class="${inv.water ? '' : 'none'}">HOLY WATER ${inv.water}${k('R')}</span><span class="${inv.wood ? '' : 'none'}">WOOD ${inv.wood}</span>` : '';
      for (const kind of ['salt', 'water']) {
        this.refs[kind].classList.toggle('have', !!inv[kind]);
        this.refs[kind].querySelector('small').textContent = '×' + inv[kind];
      }
    });
    const list = game.checklist;
    this.set('checklist', JSON.stringify(list), () => {
      const now = list.findIndex((s) => !s.done);
      this.refs.checklist.innerHTML = list.map((s, i) => `<li class="${s.done ? 'done' : i === now ? 'now' : ''}">${s.text}</li>`).join('');
    });
    const choking = player.holding && player.breath < 2.2;
    this.set('choke', choking ? Math.min(10, Math.round((2.2 - player.breath) * 2)) : 0, (v) => {
      this.refs.suffocate.classList.toggle('on', v > 0);
      this.refs.suffocate.style.opacity = v ? 0.45 + v * 0.055 : 0;
    });
    const inLoop = game.world.current === 'loop';
    this.set('loop', inLoop ? `${game.loop.count}/${game.loop.solved}` : '', (v) => {
      this.refs.loopPanel.classList.toggle('on', !!v);
      this.el.classList.toggle('in-loop', !!v);
      if (v) this.refs.loopPanel.innerHTML = game.loop.solved ? '<b>SOLVED</b> Walk on to the key, then to the door of light.' : `<b>${game.loop.count} / 4 right</b> Strange? <em>TURN BACK</em> · Normal? <em>WALK ON</em>`;
    });
    // SHOOT only turns up when there is someone to shoot
    this.set('threat', game.ghost.active && !game.safe, (v) => this.el.classList.toggle('threat', v));
    this.set('keys', game.keys, (n) => {
      this.refs.keys.forEach((k, i) => {
        k.classList.toggle('got', i < n);
        k.style.display = i < game.keyRing.total ? '' : 'none';
      });
      this.refs.count.textContent = game.keyRing.total ? `${n}/${game.keyRing.total}` : '';
    });
    this.set('objective', game.objective, (t) => (this.refs.objective.textContent = t));
    this.set('room', game.world.rooms[game.world.current].label, (t) => {
      const el = this.refs.room;
      el.textContent = t;
      el.classList.remove('on');
      void el.offsetWidth;
      el.classList.add('on');
    });
    const breath = Math.round((player.breath / CONFIG.player.breathSeconds) * 100);
    this.set('breath', Math.max(0, breath), (v) => (this.refs.breathBar.style.width = `${v}%`));
    this.set('breathOn', player.holding || breath < 99, (v) => this.refs.breath.classList.toggle('on', v));
    this.set('winded', player.winded, (v) => this.refs.breath.classList.toggle('winded', v));
    const danger = game.ghost.active && !game.safe ? Math.max(0, 1 - game.ghost.distance / 8) : 0;
    this.set('danger', Math.round(danger * 20), (v) => (this.refs.danger.style.opacity = v / 20));
    if (this.hintTime > 0) {
      this.hintTime -= dt;
      if (this.hintTime <= 0) this.refs.hint.classList.add('gone');
    }
  }
}
