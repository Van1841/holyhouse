/** Takes the pictures the README uses, into screenshots/readme/. Then: python scripts/make_docs.py */
import { launch, sleep } from './browser.mjs';

const t = await launch({ width: 1600, height: 900, out: 'screenshots/readme' });
const ev = (f, a) => t.page.evaluate(f, a);
const clean = () => t.page.addStyleTag({ content: '.hud{display:none!important}' });
await ev(() => localStorage.setItem('midnight-manor-v1', JSON.stringify({ warned: true, playerName: 'Guest', quality: 'high' })));
await t.page.reload();
await t.state('menu');
await sleep(3500);
await t.shot('title');

await t.page.click('[data-do="play"]');
await sleep(500);
await t.shot('levels');
await t.page.click('[data-do="level:advanced"]');
await t.state('rules');
await sleep(2500);
for (let i = 0; i < 3; i++) {
  await sleep(600);
  await t.page.keyboard.press('KeyW');
}
await t.state('play');
await sleep(800);
await ev(() => {
  const g = window.__mm.game;
  g.director.triggers = () => {};
  g.director.ambientIn = 1e9;
  g.director.update = () => {};
  g.owner.update = () => {};
  g.caught = () => {};
});
await clean();

/** Stand at x,y,z looking along yaw; optionally put her `ghost.at` metres ahead. */
async function view(name, [x, y, z, yaw, pitch = 0], { ghost, lit = false, gun = false, wait = 1800 } = {}) {
  await ev(([x, y, z, yaw, pitch, ghost, lit, gun]) => {
    const g = window.__mm.game;
    g.player.teleport(x, y, z, yaw);
    g.player.pitch = pitch;
    g.player.apply(0);
    g.world.setCurrent(g.world.roomAt(g.player.pos));
    g.power.restored = lit;
    g.lights.power = lit ? 1.5 : 1;
    g.gun.model.visible = gun;
    const h = g.ghost;
    h.update = () => {};
    h.dead = 0;
    h.group.visible = false;
    if (!ghost) return;
    h.state = 'patrol';
    h.shift(ghost.form);
    h.pos.set(x - Math.sin(yaw) * ghost.at, y, z - Math.cos(yaw) * ghost.at);
    h.group.position.copy(h.pos);
    h.group.visible = true;
    h.hidden = false;
    h.board.setOpacity(1);
    h.board.mesh.position.set(0, 0, 0);
    h.board.animate(0.016, 0);
    h.board.face(g.camera);
  }, [x, y, z, yaw, pitch, ghost, lit, gun]);
  await sleep(wait);
  await t.shot(name);
}

const east = -Math.PI / 2;
await view('ghost_hall', [0, 0, 0.5, 0], { ghost: { form: 'red', at: 2.6 }, gun: true });
await view('ghost_close', [0, 0, -3, 0], { ghost: { form: 'red', at: 1.35 } });
await view('ghost_stand', [0, 0, 0.5, 0], { ghost: { form: 'stand', at: 2.2 }, lit: true });
await view('ghost_lunge', [0, 0, 0.5, 0], { ghost: { form: 'lunge', at: 2.2 }, lit: true });
await view('ghost_jeans', [0, 0, 0.5, 0], { ghost: { form: 'jeans', at: 2.4 }, lit: true });
await view('dining_table', [10.6, 0, 4.9, -1.9, -0.55]);
await view('dining_ghost', [9.3, 0, 6, east, -0.14], { ghost: { form: 'red', at: 1.9 } });
await view('foyer', [0, 0, 9.6, 0, 0.12], { lit: true });
await view('living', [-4, 0, -7, 1.2, -0.05], { lit: true });
await view('library', [-4.5, 0, -14.5, 0.5, -0.05], { lit: true });
await view('kitchen', [4, 0, -6.5, -0.4, -0.12], { lit: true });
await view('music', [14, 4, -8, east], { lit: true });
await view('her_room', [-17.5, 4, -15.5, 0.9], { lit: true });
await ev(() => {
  const g = window.__mm.game;
  g.keyRing.all.forEach((k) => g.giveKey(k));
  g.power.restored = true;
  g.tryEscape();
  g.escape.t = -1e6;
  g.player.teleport(300, 0, 8.6, 0);
  g.player.pitch = 0.2;
});
await sleep(3000);
await t.shot('outside');
console.log(t.errors.join('\n'));
await t.close();
