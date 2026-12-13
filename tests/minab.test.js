const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { runInNewContext } = require('node:vm');

const window = { FlightMissions: {} };
for (const file of ['levels/minab.js', 'missions/minab-market.js', 'rendering/geometry.js',
  'rendering/heightfield.js', 'rendering/models/crew.js', 'rendering/worlds/minab.js',
  'gameplay/ground-paths.js', 'gameplay/player-shotgun.js', 'gameplay/modes/minab-market.js']) {
  runInNewContext(readFileSync(resolve(__dirname, '..', file), 'utf8'), { window });
}
const level = window.MinabLevel;
const colliders = [];
window.MinabWorld.minabMarket(level, colliders);

function worldImpact(origin, direction, length) {
  const end = origin.map((v, i) => v + direction[i] * length);
  return window.FlightHeightfield.colliderImpact(origin, direction, length,
    origin.map((v, i) => Math.min(v, end[i])), origin.map((v, i) => Math.max(v, end[i])), colliders);
}

test('Minabin jalankulkureiteillä on tilaa myös pysäköityjen autojen ja kojujen kohdalla', () => {
  for (const { path } of [...level.crowd, level.commander]) {
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1];
      const dx = path[i][0] - x, dz = path[i][1] - z;
      const length = Math.hypot(dx, dz);
      assert.ok(length > 0);
      const ray = [dx / length, 0, dz / length];
      for (const offset of [-.3, 0, .3]) {
        const origin = [x + ray[2] * offset, 1.3, z - ray[0] * offset];
        assert.equal(worldImpact(origin, ray, length), Infinity, `Reitti ${path[i - 1]} → ${path[i]}`);
      }
    }
  }
});

test('Varaston oviaukko on lennettävä ja seinät, oven yläpuoli ja katto ovat kiinteitä', () => {
  const w = level.warehouse;
  const front = w.entrance.z;
  assert.equal(worldImpact([w.x, 3, front + 2], [0, 0, -1], 10), Infinity);
  assert.ok(worldImpact([w.x + w.doorWidth / 2 + 1, 3, front + 2], [0, 0, -1], 5) < 2);
  assert.ok(worldImpact([w.x, w.doorHeight + 1, front + 2], [0, 0, -1], 5) < 2);
  assert.ok(worldImpact([w.x, 3, w.z], [0, 1, 0], w.height) < w.height);
  assert.equal(w.contains({ x: w.x, y: 3, z: front + 1 }), false);
  assert.equal(w.contains({ x: w.x, y: 3, z: front - 2 }), true);
  assert.equal(w.contains({ x: w.x, y: w.height + 1, z: w.z }), false);
});

test('Katuväki reagoi paikallisesti jo ennen torille saapumista', () => {
  const session = {
    assignment: window.FlightMissions.town, time: 1, respawnAt: Infinity,
    renderer: { worldImpact }, camera: { x: 134, y: 3, z: 142 }
  };
  const mode = window.FlightModes['minab-market'](session, {
    moveCamera() {}, moveShots() {}, playerExposed: () => true
  });
  mode.setup();
  mode.update(.05);
  const alerted = session.town.civilians.filter(person => person.startledAt !== null);
  assert.ok(alerted.length > 0);
  assert.ok(alerted.every(person => Math.hypot(person.x - 134, person.z - 142) <= level.scareRadius));
  assert.equal(session.objective.enteredAt, null);
  assert.equal(session.town.commander.startledAt, null);

  session.time++;
  mode.update(.05);
  assert.ok(alerted.every(person => person.moving));
  assert.ok(session.town.civilians.filter(person => person.startledAt === null)
    .every(person => person.x === person.order.path[0][0] && person.z === person.order.path[0][1]));
});
