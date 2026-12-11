/** App shell: renderer, menus, state changes and the main loop. */
import '@fontsource/nosifer';
import '@fontsource/creepster';
import '@fontsource/special-elite';
import './styles.css';
import * as THREE from 'three';
import { Capacitor } from '@capacitor/core';
import { App as NativeApp } from '@capacitor/app';
import { settings, saveSettings, quality, lowerAutoTier } from './core/settings.js';
import { Input } from './core/input.js';
import { AudioEngine } from './core/audio.js';
import { STORY } from './ui/story.js';
import { loadAssets } from './core/assets.js';
import { PostFX } from './render/postfx.js';
import { HUD } from './ui/hud.js';
import { Menus } from './ui/menus.js';
import { Blood } from './ui/blood.js';
import { Game } from './game.js';
import { LastCandle } from './minigames/lastCandle.js';
import { LEVELS } from './config.js';
import { Voice } from './core/voice.js';
import { bindPiano } from './ui/piano.js';
import { TitleHall } from './ui/titleHall.js';

class App {
  constructor() {
    this.canvas = document.querySelector('#view');
    this.root = document.querySelector('#ui');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.4;
    this.renderer.info.autoReset = false;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.06, 90);

    this.audio = new AudioEngine();
    this.audio.volume = settings.volume;
    this.voice = new Voice(this.audio);
    this.input = new Input(this.canvas);
    this.postfx = new PostFX(this.renderer);
    this.blood = new Blood(this.root);
    this.hud = new HUD(this.root, this.input);
    this.menus = new Menus(this.root, this.actions());
    this.state = 'loading'; // loading | menu | play | paused | journal | runner
    this.game = null;
    this.runner = null;
    this.house = null; // a paused night, while in the bonus run
    this.frames = [];

    this.input.onPointerUnlock = () => this.state === 'play' && this.game?.state === 'play' && this.pause();
    addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (this.state === 'play' && this.game?.state === 'play') this.pause();
        this.audio.pause(true);
      } else {
        this.audio.pause(false);
        if (this.state === 'play') this.requestWake();
      }
    });
    addEventListener('keydown', (e) => {
      if (this.state === 'journal' && this.menus.current === 'storybook' && !e.repeat) {
        const turn = e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : 0;
        const next = this.storyPage + turn;
        if (turn && next >= 0 && next < STORY.length) return this.openStory(next);
      }
      // at the piano those letters are notes: only Esc gets up
      if (this.menus.current === 'piano' && e.code !== 'Escape') return;
      if (e.code === 'Escape' || e.code === 'KeyP' || e.code === 'KeyJ' || e.code === 'Tab') {
        // give the same keys a way back out of pause and journal
        if (this.state === 'journal' && !e.repeat) {
          e.preventDefault();
          this.closeJournal();
        } else if (this.state === 'paused' && (e.code === 'KeyP' || e.code === 'Escape') && this.menus.current === 'pause') this.resume();
      }
    });
    // Android back button: step out of screens instead of killing the app
    if (Capacitor.isNativePlatform()) NativeApp.addListener('backButton', () => this.back());
    // the title screen is alive: everything behind the menu can be poked
    addEventListener('pointermove', (e) => this.peek(e));
    addEventListener('keydown', (e) => {
      if (this.state === 'rules' && !e.repeat) this.nextRules();
    });
    // browsers only allow sound after a gesture
    addEventListener('pointerdown', () => this.audio.unlock(), { capture: true });
    this.resize();
  }

  peek(e) {
    if (this.state !== 'menu' || !this.game?.attract) return;
    this.game.mouse.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    this.game.haunt.stir();
    const onButton = e.target.closest?.('.btn');
    const spot = this.menus.current === 'title' && !onButton && !this.menus.overMenu(e.clientX, e.clientY) ? this.game.haunt.hit(e.clientX, e.clientY) : null;
    this.menus.tip(spot?.label, e.clientX, e.clientY);
  }

  /** The rules, shown once as the night begins. */
  showRules() {
    this.state = 'rules';
    this.input.enabled = false;
    this.page = 0;
    this.drawRules();
    this.audio.play('sting', { volume: 0.5, rate: 0.7 });
    this.rulesAt = performance.now();
  }

  drawRules() {
    this.menus.rules(this.game.level, this.game.keyRing.total, this.input.touch, this.page);
  }

  /** On to the next page of the guide, or into the night. */
  nextRules() {
    // a moment's grace so the click that started the night does not turn the page
    if (this.state !== 'rules' || performance.now() - this.rulesAt < 400) return;
    if (this.page >= 2) return this.endRules();
    this.page++;
    this.rulesAt = performance.now();
    this.drawRules();
  }

  endRules(timedOut = false) {
    if (this.state !== 'rules' || (!timedOut && performance.now() - this.rulesAt < 400)) return;
    this.enterHouse(!timedOut);
  }

  back() {
    if (this.state === 'rules') return this.endRules(true);
    if (this.state === 'play') {
      if (this.game.state === 'play') this.pause();
      else if (this.game.state !== 'dying') this.actions().quit(); // end screens
    } else if (this.state === 'runner') {
      // first press ends the run, the next one leaves its score screen
      if (!this.runner.over) this.runner.end();
      else if (this.house) this.returnFromRunner();
      else this.actions().quit();
    } else if (this.state === 'journal') this.closeJournal();
    else if (this.state === 'paused') {
      if (this.menus.current === 'pause') this.resume();
      else this.menus.pause({ inLoop: this.game.world.current === 'loop' });
    } else if (this.state === 'menu') {
      if (this.menus.current === 'title') NativeApp.exitApp();
      else if (this.menus.current !== 'warning') this.menus.title();
    }
  }

  resize() {
    const ratio = Math.min(devicePixelRatio || 1, 1.5) * quality().pixelRatio;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.postfx.resize(innerWidth, innerHeight, ratio);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }

  async start() {
    this.menus.loading(0.05);
    // canvas textures use these fonts, so they must be ready first
    await Promise.all(['40px Nosifer', '40px Creepster', '40px "Special Elite"'].map((f) => document.fonts.load(f).catch(() => {})));
    await loadAssets((p) => this.menus.loading(0.1 + p * 0.5));
    this.menus.loading(0.7);
    await new Promise((r) => setTimeout(r, 30));
    this.showAttract();
    this.menus.loading(1);
    this.last = performance.now();
    this.renderer.setAnimationLoop((t) => this.frame(t));
    if (settings.warned) this.menus.title();
    else this.menus.warning();
    this.state = 'menu';
  }

  clearScenes() {
    this.runner?.dispose();
    this.runner = null;
    this.house?.dispose();
    this.house = null;
    this.game?.dispose();
    this.game = null;
  }

  showAttract() {
    this.voice.stop();
    this.clearScenes();
    this.hud.show(false);
    this.blood.clear();
    this.resize();
    this.game = new TitleHall(this);
    this.postfx.setView(this.game.scene, this.camera);
    this.postfx.applyQuality();
    this.camera.fov = 62;
    this.camera.updateProjectionMatrix();
  }

  async play(opts = {}) {
    if (this.starting) return;
    this.starting = true;
    // the guide has buttons, so the mouse stays free until the night begins
    if (opts.tour) this.input.lock();
    else this.input.unlock();
    await this.audio.unlock();
    this.menus.loading(0.2, 'Opening the door');
    await new Promise((r) => setTimeout(r, 60));
    await this.audio.warmup((p) => this.menus.loading(0.2 + p * 0.6, 'Opening the door'));
    this.goFullscreen();
    this.clearScenes();
    this.resize();
    this.game = new Game(this, opts);
    this.postfx.setView(this.game.scene, this.camera);
    this.postfx.applyQuality();
    // compile shaders now so the first scare does not stutter
    this.renderer.compile(this.game.scene, this.camera);
    this.hud.show(false);
    this.frames = [];
    this.requestWake();
    this.starting = false;
    this.game.player.apply(0);
    if (opts.tour) this.enterHouse();
    else this.showRules();
  }

  /** Hand the controls to the player. */
  enterHouse(locked = true) {
    this.menus.close();
    this.state = 'play';
    this.input.enabled = true;
    this.input.release();
    if (locked) this.input.lock();
    this.hud.show(true);
    if (!this.input.touch && !document.pointerLockElement) this.hud.message('Click to look around.');
  }

  pause() {
    if (this.state !== 'play') return;
    this.state = 'paused';
    this.input.enabled = false;
    this.input.release();
    this.input.unlock();
    this.audio.pause(true);
    this.voice.stop();
    this.menus.pause({ inLoop: this.game.world.current === 'loop' });
  }

  resume() {
    this.menus.close();
    this.state = 'play';
    this.input.enabled = true;
    this.input.release();
    this.input.lock();
    this.audio.pause(false);
    this.requestWake();
  }

  openJournal() {
    if (!this.game || this.game.attract) return;
    this.journalFrom = this.state;
    this.state = 'journal';
    this.input.enabled = false;
    this.input.release();
    this.input.unlock();
    this.audio.play('paper', { volume: 0.8 });
    this.menus.journal(this.game.journal);
  }

  /** Her book. The night stands still while it is open. */
  openStory(page = 0) {
    if (this.state !== 'journal') {
      this.journalFrom = this.state;
      this.state = 'journal';
      this.input.enabled = false;
      this.input.release();
      this.input.unlock();
    }
    this.storyPage = page;
    this.audio.play('paper', { volume: 0.9 });
    this.menus.storybook(page);
  }

  /** Sit down at the piano. Like her book, it holds the night still. */
  openPiano() {
    this.journalFrom = this.state;
    this.state = 'journal';
    this.input.enabled = false;
    this.input.release();
    this.input.unlock();
    this.menus.piano(this.input.touch);
    bindPiano(this.menus.el, this.audio);
  }

  closeJournal() {
    if (this.journalFrom === 'paused') {
      this.state = 'paused';
      this.menus.pause({ inLoop: this.game.world.current === 'loop' });
    } else this.resume();
  }

  async startRunner(fromHouse = false) {
    await this.audio.unlock();
    await this.audio.warmup();
    this.input.enabled = false;
    this.input.release();
    this.input.unlock();
    if (fromHouse) {
      // freeze the night exactly where it is
      this.house = this.game;
      this.game = null;
      this.audio.stopAll();
      this.camera.remove(this.house.flashlight.model, this.house.candle.model, this.house.gun.model);
      this.house.scene.remove(this.camera);
      this.house.doll.dispose();
      this.house.doll.music = null;
    } else this.clearScenes();
    this.hud.show(false);
    this.blood.clear();
    this.menus.close();
    this.goFullscreen();
    this.runner = new LastCandle(this, { fromHouse });
    this.postfx.setView(this.runner.scene, this.camera);
    this.state = 'runner';
    this.requestWake();
  }

  returnFromRunner() {
    const score = this.runner.result;
    this.runner.dispose();
    this.runner = null;
    this.blood.clear();
    this.game = this.house;
    this.house = null;
    const g = this.game;
    g.scene.add(this.camera);
    this.camera.add(g.flashlight.model, g.candle.model, g.gun.model);
    this.camera.fov = 72;
    this.camera.updateProjectionMatrix();
    g.score.bonus += score;
    g.player.teleport(13.4, -4, -19.5, Math.PI / 2);
    if (g.ghost.active) g.ghost.banish();
    this.postfx.setView(g.scene, this.camera);
    this.hud.show(true);
    this.hud.message(`The cursed door pays ${score} points.`, 'blood');
    this.resume();
  }

  actions() {
    const back = () => (this.state === 'paused' ? this.menus.pause({ inLoop: this.game.world.current === 'loop' }) : this.menus.title());
    return {
      click: () => this.audio.unlock().then(() => this.audio.play('squelch', { volume: 0.35, rate: 1.3 })),
      hover: () => this.audio.play('click', { volume: 0.25, rate: 0.6 }),
      accept: () => {
        settings.warned = true;
        saveSettings();
        this.menus.title();
        this.audio.unlock().then(() => this.audio.play('sting', { volume: 0.5, rate: 0.8 }));
      },
      play: () => (settings.playerName ? this.menus.levels(settings.level) : this.menus.askName()),
      rename: () => this.menus.askName(),
      saveName: () => {
        const typed = this.menus.el.querySelector('#who')?.value || '';
        const name = typed.replace(/[^\p{L}\p{M} '-]/gu, '').trim().slice(0, 18);
        if (!name) return this.menus.askName(true);
        settings.playerName = name;
        saveSettings();
        this.menus.levels(settings.level);
        // inside the click, so phones allow the voice from now on
        this.audio.unlock().then(() => this.voice.say('welcome', { urgent: true }));
      },
      again: () => this.play(),
      tour: () => this.play({ tour: true }),
      level: (id) => {
        if (!LEVELS[id]) return;
        settings.level = id;
        saveSettings();
        this.play();
      },
      poke: (x, y) => this.state === 'menu' && this.game?.attract && !this.menus.overMenu(x, y) && this.game.haunt.poke(x, y),
      skipRules: () => this.nextRules(),
      nextRules: () => this.nextRules(),
      startNight: () => this.endRules(),
      runner: () => this.startRunner(false),
      runnerReturn: () => this.returnFromRunner(),
      how: () => this.menus.how(this.input.touch),
      openSettings: () => this.menus.settingsScreen(),
      scores: () => this.menus.scores(),
      back,
      resume: () => this.resume(),
      journal: () => this.openJournal(),
      closeJournal: () => this.closeJournal(),
      storyNext: () => this.openStory(this.storyPage + 1),
      storyPrev: () => this.openStory(this.storyPage - 1),
      leaveLoop: () => {
        this.resume();
        this.game.exitLoop();
      },
      quit: () => {
        this.input.enabled = false;
        this.input.unlock();
        this.audio.pause(false);
        this.releaseWake();
        this.showAttract();
        this.state = 'menu';
        this.menus.title();
      },
      settingsChanged: (key) => {
        if (key.startsWith('touch')) this.hud.applyControls();
        if (key === 'volume') this.audio.setVolume(settings.volume);
        if (key === 'quality') {
          this.resize();
          this.postfx.applyQuality();
        }
      },
    };
  }

  async requestWake() {
    try {
      if (!this.wake && 'wakeLock' in navigator) {
        this.wake = await navigator.wakeLock.request('screen');
        this.wake.addEventListener('release', () => (this.wake = null));
      }
    } catch {
      /* not granted: nothing to do */
    }
  }

  releaseWake() {
    this.wake?.release().catch(() => {});
    this.wake = null;
  }

  goFullscreen() {
    if (!this.input.touch) return;
    const el = document.documentElement;
    el.requestFullscreen?.()
      .then(() => screen.orientation?.lock?.('landscape'))
      .catch(() => {});
  }

  /** On "auto", step graphics down if the frame rate stays low. */
  watchPerformance(dt) {
    this.frames.push(dt);
    if (this.frames.length < 240) return;
    const avg = this.frames.reduce((a, b) => a + b, 0) / this.frames.length;
    this.frames = [];
    this.fps = Math.round(1 / avg);
    if (avg > 1 / 28 && lowerAutoTier()) {
      this.resize();
      this.postfx.applyQuality();
    }
  }

  frame(now) {
    const raw = Math.max(0, (now - this.last) / 1000);
    const dt = Math.min(0.05, raw);
    this.last = now;
    if (this.state === 'runner') this.runner.update(dt);
    else if (this.state !== 'paused' && this.state !== 'journal' && this.game) {
      this.game.update(dt);
      if (this.state === 'play') this.watchPerformance(raw);
    }
    this.blood.update(this.state === 'paused' ? 0 : dt);
    this.renderer.info.reset();
    this.postfx.render(dt);
  }
}

const app = new App();
if (import.meta.env.DEV || location.search.includes('debug')) window.__mm = app;
app.start().catch((err) => {
  console.error(err);
  document.querySelector('#ui').innerHTML = `<div class="screen loading"><h2 class="drip-title small">The house would not open</h2><p>${String(err.message || err)}</p><p class="sub">This game needs a browser with WebGL 2.</p></div>`;
});
