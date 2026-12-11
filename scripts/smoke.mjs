/**
 * Quick health check: boots the game in headless Chrome, walks the main
 * screens and rooms, fires every scare, plays the bonus run, and fails on any
 * console error.
 *
 *   npm run test:smoke        (screenshots land in ./screenshots)
 */
import { launch, sleep } from './browser.mjs';

const ROOMS = [
  ['foyer', 0, 0, 8, 0],
  ['hall', 0, 0, -3, 0],
  ['living', -4, 0, -7, Math.PI / 2],
  ['basement', 10, -4, -22, 0],
];
const UPSTAIRS = [
  ['lounge', -3.3, 4, -11.4, 0.6],
  ['hers', -13.2, 4, -16, 1.2],
  ['music', 13, 4, -1.8, -0.9],
  ['kids', -3, 4, -2, 0.9],
  ['master', 6, 4, -2, -0.5],
  ['portrait', 0, 0, -6.4, -1.2],
  ['living', -4, 0, -7, 1.2],
];
const SCARES = [
  'faceFlash', 'ceilingDrop', 'chandelierCrash', 'blackCat', 'lightningFigure', 'doorSlam', 'mirrorGhost',
  'handGrab', 'painting', 'whispers', 'dollCreep', 'blackoutStand', 'skullTurn', 'skeletonDrop', 'fakeout',
  'rush', 'ratJump', 'batSwarm', 'catLeap', 'jackBox',
];

const t = await launch();
const ev = (f, a) => t.page.evaluate(f, a);
let failed = false;
const step = (name) => console.log('  ok  ' + name);
// three pages of guide before a night
const begin = async () => {
  for (let i = 0; i < 3; i++) {
    await sleep(600);
    await t.page.keyboard.press('KeyW');
  }
  await t.state('play');
};

try {
  await ev(() => localStorage.setItem('midnight-manor-v1', JSON.stringify({ warned: true, playerName: 'Tester' })));
  await t.page.reload();
  await t.state('menu');
  await t.shot('title');
  step('title screen');

  await t.page.click('[data-do="play"]');
  await t.shot('levels');
  await t.page.click('[data-do="level:advanced"]');
  await t.state('rules');
  await sleep(4000);
  await t.shot('rules');
  await begin();
  await sleep(800);
  // keep the run predictable while we poke at it
  await ev(() => {
    const g = window.__mm.game;
    g.director.ambientIn = 1e9;
    g.director.triggers = () => {};
    g.director.tension = -1e9;
  });
  step('new night');

  for (const [name, x, y, z, yaw] of ROOMS) {
    await ev(([x, y, z, yaw]) => {
      const g = window.__mm.game;
      g.player.teleport(x, y, z, yaw);
      g.world.setCurrent(g.world.roomAt(g.player.pos));
    }, [x, y, z, yaw]);
    await sleep(600);
    await t.shot('room_' + name);
    step('room: ' + name);
  }

  await ev(() => {
    const g = window.__mm.game;
    g.player.teleport(0, 0, -8, 0);
    g.world.setCurrent('hall');
  });
  for (const name of SCARES) {
    await ev((n) => {
      const d = window.__mm.game.director;
      d.cooldown = 0;
      d.force(n);
    }, name);
    await sleep(350);
    step('scare: ' + name);
  }

  // she must actually come for you, and catch you if you just stand there
  await sleep(2500);
  await ev(() => {
    const g = window.__mm.game;
    g.player.teleport(0, 0, -3, 0);
    g.world.setCurrent('hall');
    g.ghost.wake();
    g.ghost.pos.set(0, 0, -12);
    g.ghost.grace = 0;
  });
  await t.page.waitForFunction(() => window.__mm.game.ghost.state === 'chase', { timeout: 5000 });
  await sleep(500);
  await t.shot('chase');
  await t.page.waitForFunction(() => window.__mm.game.state === 'over', { timeout: 20000 });
  step('ghost sees, runs and catches');
  await t.page.click('[data-do="again"]');
  await t.state('rules');
    await begin();

  // each night builds, and the small one is boarded up
  for (const level of ['basic', 'medium']) {
    await ev(() => window.__mm.pause());
    await t.page.click('[data-do="quit"]');
    await t.state('menu');
    await t.page.click('[data-do="play"]');
    await t.page.click(`[data-do="level:${level}"]`);
    await t.state('rules');
        await begin();
    await sleep(500);
    const info = await ev(() => {
      const g = window.__mm.game;
      return { keys: g.keyRing.total, closed: [...g.world.closed], spots: g.keyRing.hidden.map((k) => k.spot.room) };
    });
    if (info.spots.some((r) => info.closed.includes(r))) throw new Error('key hidden in a boarded room ' + JSON.stringify(info));
    step(`level ${level}: ${info.keys} keys in ${info.spots.join(', ')}`);
  }

  await ev(() => window.__mm.pause());
  await sleep(300);
  await t.page.click('[data-do="quit"]');
  await t.state('menu');
  // house tour: no rules, nothing hunts, every room open
  await t.page.click('[data-do="tour"]');
  await t.state('play');
  await sleep(1200);
  for (const [name, x, y, z, yaw] of UPSTAIRS) {
    await ev(([x, y, z, yaw]) => {
      const g = window.__mm.game;
      g.player.teleport(x, y, z, yaw);
      g.world.setCurrent(g.world.roomAt(g.player.pos));
    }, [x, y, z, yaw]);
    await sleep(900);
    await t.shot('tour_' + name);
    const room = await ev(() => window.__mm.game.world.current);
    step(`tour: ${name} (${room})`);
  }
  if (await ev(() => window.__mm.game.ghost.active)) throw new Error('she woke during the house tour');

  // a hunted night: hide, shoot, escape through the forest
  await ev(() => window.__mm.pause());
  await t.page.click('[data-do="quit"]');
  await t.state('menu');
  await t.page.click('[data-do="play"]');
  await t.page.click('[data-do="level:medium"]');
  await t.state('rules');
    await begin();
  await ev(() => {
    const g = window.__mm.game;
    g.director.ambientIn = 1e9;
    g.director.triggers = () => {};
    g.director.tension = -1e9;
    g.director.fakeIn = g.director.popIn = 1e9;
  });
  await sleep(500);
  const hideouts = await ev(() => {
    const g = window.__mm.game;
    const spot = g.world.hideouts[0];
    g.world.setCurrent(g.world.roomAt(spot.exit));
    g.hiding.enter(spot);
    return g.world.hideouts.length;
  });
  await sleep(700);
  await t.shot('in_cupboard');
  await t.page.keyboard.press('KeyE');
  await sleep(300);
  if (await ev(() => !!window.__mm.game.hiding.at)) throw new Error('could not leave the cupboard');
  step(`hide and come out (${hideouts} cupboards)`);

  await ev(() => {
    const g = window.__mm.game;
    g.player.teleport(0, 0, -3, 0);
    g.world.setCurrent('hall');
    g.ghost.wake();
    g.ghost.pos.set(0, 0, -9);
    g.ghost.grace = 30;
    g.ghost.group.visible = true;
  });
  await sleep(700);
  await t.shot('aim');
  // she has been wandering: back onto the line of fire
  await ev(() => window.__mm.game.ghost.pos.set(0, 0, -9));
  await t.page.keyboard.press('KeyG');
  await sleep(1200);
  const shot = await ev(() => { const g = window.__mm.game; return { dead: g.ghost.dead, ammo: g.gun.ammo, state: window.__mm.state, night: g.state, locked: g.player.locked, enabled: g.input.enabled, hidden: !!g.hiding.at, wait: g.gun.wait, level: g.levelId, z: g.ghost.pos.z, vis: g.ghost.group.visible, st: g.ghost.state }; });
  if (!(shot.dead > 100) || shot.ammo !== 2) throw new Error('gun did not put her down ' + JSON.stringify(shot));
  await t.shot('ghost_down');
  step(`gun: down for ${Math.round(shot.dead)}s, ${shot.ammo} bullets left`);

  await ev(() => {
    const g = window.__mm.game;
    g.ghost.dead = 0.2;
  });
  await sleep(900);
  step('she gets up again: ' + (await ev(() => window.__mm.game.ghost.active)));

  await ev(() => {
    const g = window.__mm.game;
    g.keyRing.hidden.forEach((k) => g.giveKey(k));
    g.power.restored = true;
    g.tryEscape();
    g.escape.t = -30; // stands still to be photographed
  });
  await sleep(1500);
  await t.shot('forest_start');
  await sleep(3200);
  await ev(() => {
    const g = window.__mm.game;
    g.player.yaw = 0;
  });
  await sleep(250);
  await t.shot('forest_chaser');
  await ev(() => {
    const g = window.__mm.game;
    g.player.teleport(g.escape.forest.gate.x, 0, g.escape.forest.gate.z - 3, Math.PI);
    g.escape.shot();
  });
  await sleep(1500);
  await t.shot('forest_gate');
  await ev(() => window.__mm.game.escape.openGate());
  await t.page.waitForFunction(() => window.__mm.game.state === 'win' || window.__mm.game.state === 'over', { timeout: 15000 });
  await sleep(800);
  await t.shot('won');
  if ((await ev(() => window.__mm.game.state)) !== 'win') throw new Error('the gate did not let us out');
  step('forest, gate and escape');
  await t.page.click('[data-do="quit"]');
  await t.state('menu');

  await t.page.click('[data-do="runner"]');
  await t.state('runner');
  await sleep(2000);
  await t.shot('last_candle');
  step('Last Candle');
} catch (err) {
  failed = true;
  console.error(err.stack);
  await t.shot('failure').catch(() => {});
}

if (t.errors.length) {
  failed = true;
  console.error('\nConsole problems:\n' + t.errors.join('\n'));
}
await t.close();
console.log(failed ? '\nSMOKE TEST FAILED' : '\nSMOKE TEST PASSED');
process.exit(failed ? 1 : 0);
