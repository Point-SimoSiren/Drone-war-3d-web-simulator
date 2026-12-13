const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { runInNewContext } = require('node:vm');

const window = { FlightModes: {}, FlightMissions: {} };
for (const file of ['levels/kramatorsk.js', 'missions/kramatorsk-factory.js', 'rendering/geometry.js',
  'rendering/heightfield.js', 'rendering/worlds/kramatorsk.js', 'gameplay/factory-landing.js',
  'gameplay/factory-front.js', 'gameplay/modes/kramatorsk-factory.js']) {
  runInNewContext(readFileSync(resolve(__dirname, '..', file), 'utf8'), { window });
}
const level = window.FactoryLevel;

test('Chinook pudottaa kaikki yhdeksän vapaaehtoista ja ryhmä jää tehtaan taakse', () => {
  const scene = window.FactoryLanding;
  const field = { people: scene.people(level) }, camera = {};
  scene.update(field, level, camera, 0);
  assert.ok(field.helicopter);
  assert.ok(field.people.slice(0, 9).every(p => p.hidden));
  scene.update(field, level, camera, 5);
  assert.equal(field.people.filter(p => p.chute).length, 4);
  assert.equal(scene.update(field, level, camera, scene.duration), true);
  assert.equal(field.helicopter, null);
  level.landing.forEach(({ x, z }, i) => {
    const soldier = field.people[i];
    assert.ok(!soldier.hidden && !soldier.chute);
    assert.deepEqual([soldier.x, soldier.y, soldier.z], [x, 0, z]);
  });
});

test('Kentän törmäyspinnat seuraavat juoksuhautojen pohjia ja raunioitunutta tehdasta', () => {
  const { colliders } = window.FactoryWorld.build({ upload: mesh => mesh.data.length }, level);
  function surfaceAt(x, z) {
    const distance = window.FlightHeightfield.colliderImpact([x, 100, z], [0, -1, 0], 150,
      [x, -50, z], [x, 100, z], colliders);
    return 100 - distance;
  }
  for (const point of level.sites) {
    assert.ok(Math.abs(surfaceAt(point.x, point.z) - point.y) < .01);
    assert.ok(level.launch.z - point.z > 285);
    assert.ok(point.z - level.trenchZ(point.x, 1) > 390);
    assert.ok(level.trenchZ(point.x, 2) > level.bounds.minZ);
  }
  for (const x of level.connections) {
    const midpoint = (level.trenchZ(x, 1) + level.trenchZ(x, 2)) / 2;
    assert.ok(surfaceAt(x, midpoint) < -1);
    assert.equal(surfaceAt(x + 6, midpoint), 0);
  }
  assert.ok(surfaceAt(-31, 64) > 15);
  assert.equal(surfaceAt(level.launch.x, level.launch.z), 0);
  for (const destination of level.courierSites) {
    const drone = { legDuration: Math.hypot(destination.x - level.launch.x, destination.z - level.launch.z) / 12 };
    for (let age = 0; age < drone.legDuration * 2; age += .15) {
      window.FactoryFront.courierPosition(drone, age, level.launch, destination);
      assert.ok(drone.y > surfaceAt(drone.x, drone.z) + 1, 'huoltodroonille jää lentotilaa reitin molempiin suuntiin');
    }
  }
});

test('Pelaaja voi uusia ohilennon ja hakea seuraavan kuorman tehtaalta', () => {
  const session = { assignment: window.FlightMissions.factory, camera: {}, phase: 'playing', time: 0,
    allies: [], respawnAt: Infinity, renderer: {
      worldImpact([x, y, z], _, step) {
        const height = y - level.terrainHeight(x, z);
        return height <= step ? height : Infinity;
      }
    } };
  const services = { reducedMotion: { matches: true }, moveCamera() {}, clearInput() {}, updateAudio() {},
    notice() {}, particle() {}, playShot() {}, actorImpact: () => Infinity, random: (a, b) => (a + b) / 2 };
  const mode = window.FlightModes['kramatorsk-factory'](session, services);
  mode.setup();
  mode.afterSpawn();
  mode.queueShot();
  assert.equal(session.field.drops.length, 0);
  const step = () => { session.time += .1; mode.update(.1); };
  step();
  Object.assign(session.camera, { x: 43, y: 3, z: 50 });
  mode.queueShot();
  mode.queueShot();
  assert.equal(session.field.drops.length, 1);
  for (let i = 0; i < 10; i++) step();
  assert.equal(session.objective.delivered, 0);
  assert.equal(session.field.loaded, false);
  for (const point of level.sites) {
    Object.assign(session.camera, { ...level.launch, y: 4 });
    step();
    assert.equal(mode.hud().canFire, true);
    Object.assign(session.camera, { ...point, y: 4 });
    mode.queueShot();
    for (let i = 0; i < 12; i++) step();
    if (session.objective.delivered === 1) {
      mode.afterSpawn();
      assert.equal(session.objective.delivered, 1);
      assert.equal(mode.hud().canFire, true);
    }
  }
  assert.equal(session.objective.outcome, 'won');
  assert.equal(mode.waypoint(), null);
});
