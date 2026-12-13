const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { runInNewContext } = require('node:vm');

const window = { FlightMissions: {}, FlightModes: {} };
for (const file of ['levels/strait.js', 'missions/strait-submarine.js', 'missions/strait-submarine-strike.js',
  'rendering/geometry.js', 'gameplay/strait-patrols.js', 'gameplay/modes/strait-submarine.js', 'gameplay/modes/strait-submarine-strike.js']) {
  runInNewContext(readFileSync(resolve(__dirname, '..', file), 'utf8'), { window });
}

test('Syvyyspommin ohilaukaus voidaan uusia ja osuma nostaa sukellusveneen pintaan', () => {
  const assignment = window.FlightMissions.submarine;
  const session = {
    assignment, phase: 'playing', time: 0, respawnAt: Infinity,
    camera: { x: 0, y: 10, z: 0, vx: 0, vy: 0, vz: 0 },
    renderer: {
      surfaceHeight: () => 0,
      worldImpact(origin, direction, length) {
        const distance = -origin[1] / direction[1];
        return distance >= 0 && distance <= length ? distance : Infinity;
      }
    }
  };
  const particles = [];
  const services = {
    moveCamera() {}, showImpact() {}, clearInput() {}, updateAudio() {}, notice() {},
    particle(...args) { particles.push(args); },
    random: (a, b) => (a + b) / 2, actorImpact: () => Infinity,
    moveShots() {}, engage() {}, playerExposed: () => true
  };
  const mode = window.FlightModes['strait-submarine'](session, services);
  mode.setup();
  const { level } = assignment;
  assert.equal(mode.waypoint(), level.waypoints[0]);
  const step = () => { session.time += .05; mode.update(.05); };
  session.camera.z = level.waypoints.at(-1).z;
  step();
  assert.equal(mode.waypoint(), null, 'salmen jälkeen tutka ja opasteet eivät saa kohdekoordinaatteja');
  mode.queueShot();
  for (let i = 0; i < 50; i++) step();
  assert.equal(session.objective.playerHitAt, null);
  assert.equal(session.naval.bomb, null);
  assert.ok(particles.some(p => Math.abs(p[0]) <= 8 && p[4] > 45), 'ohilaukaus tuottaa korkean vesipatsaan');
  particles.length = 0;
  const sub = session.naval.submarine;
  assert.ok(sub.z > level.bounds.minZ && sub.z < level.warship.z);
  for (let x = level.bounds.minX; x <= level.bounds.maxX; x += 10) {
    assert.ok(level.terrainHeight(x, sub.z) < 0, 'vene on salmen vuorten ulkopuolella avovedessä');
  }
  Object.assign(session.camera, { x: sub.x, y: 10, z: sub.z, vx: 0, vy: 0, vz: 0 });
  step();
  assert.equal(mode.waypoint(), null, 'vene pysyy merkitsemättömänä myös lähietäisyydellä');
  session.time += 2;
  mode.queueShot();
  for (let i = 0; i < 50; i++) step();
  assert.notEqual(session.objective.playerHitAt, null);
  assert.ok(particles.some(p => Math.abs(p[0] - sub.x) <= 8 && p[4] > 45), 'osuma tuottaa vesipatsaan');
  assert.equal(session.objective.outcome, null);
  for (let i = 0; i < 200; i++) step();
  assert.equal(sub.y, 0);
  assert.equal(session.objective.outcome, 'won');
});

test('Takaa-ajossa este pysäyttää droonin ja osuma käynnistää torpedojen räjähdykset', () => {
  const session = {
    assignment: window.FlightMissions.submarineStrike, phase: 'playing', time: 0,
    respawnAt: Infinity, camera: { x: 0, y: 10, z: 0, yaw: 0, pitch: 0 },
    shots: [], allies: [], renderer: { surfaceHeight: () => 0 }
  };
  const blasts = [];
  let blocked = 0;
  const services = {
    moveCamera() {}, showImpact() { blocked++; }, actorImpact: (actor, lift) => lift ? 2 : Infinity,
    setHull() {}, clearInput() {}, updateAudio() {}, notice() {}, particle() {},
    explosion(...args) { blasts.push(args); }, random: (a, b) => (a + b) / 2,
    moveShots() {}, engage() {}, playerExposed: () => true
  };
  const mode = window.FlightModes['strait-submarine-strike'](session, services);
  mode.setup();
  const initialZ = session.naval.submarine.z;
  const initialX = session.naval.submarine.x;
  const turnTime = 100 / 3.2;
  session.time = turnTime;
  mode.update(.05);
  assert.ok(session.naval.submarine.z > session.assignment.level.bounds.minZ);
  assert.ok(session.naval.submarine.z < initialZ);
  assert.equal(session.naval.submarine.x, initialX, 'takaa-ajo jatkuu veneen pintaan nousun paikalta');
  assert.equal(mode.collide([0, 3, 0], [0, 0, -1], 5, 1), true);
  assert.equal(blocked, 1);
  assert.equal(session.objective.playerHitAt, null);
  assert.equal(mode.collide([0, 3, 0], [0, 0, -1], 5, Infinity), true);
  assert.equal(session.objective.playerHitAt, turnTime);
  session.time += 3;
  mode.update(.05);
  assert.equal(blasts.length, 4);
  assert.equal(session.objective.outcome, null);
  session.time += 6;
  mode.update(.05);
  assert.equal(session.naval.submarine.hidden, true);
  assert.equal(session.objective.outcome, 'won');
});

test('Molempien sukellusvenetehtävien vartiot liikkuvat ja lopettavat tulituksen osuman jälkeen', () => {
  for (const assignment of [window.FlightMissions.submarine, window.FlightMissions.submarineStrike]) {
    let engagements = 0, shotUpdates = 0;
    const session = {
      assignment, phase: 'playing', time: 0, respawnAt: Infinity,
      camera: { x: 0, y: 10, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0 },
      renderer: { surfaceHeight: () => 0 }, shots: [], allies: []
    };
    const services = {
      moveCamera() {}, showImpact() {}, clearInput() {}, updateAudio() {}, notice() {}, particle() {},
      actorImpact: () => Infinity, setHull() {}, explosion() {}, random: (a, b) => (a + b) / 2,
      moveShots() { shotUpdates++; }, engage() { engagements++; }, playerExposed: () => true
    };
    const mode = window.FlightModes[assignment.id](session, services);
    mode.setup();
    const patrols = session.naval.crew;
    const patrol = patrols[0];
    assert.ok(patrols.some(p => p.centerZ < -700 && p.centerZ > assignment.level.submarine.z));
    const initialX = patrol.x;
    session.time = 1;
    mode.update(.05);
    assert.notEqual(patrol.x, initialX);
    assert.ok(Math.max(...patrols.map(p => p.y)) - Math.min(...patrols.map(p => p.y)) > 10);
    assert.equal(engagements, patrols.length);
    assert.equal(shotUpdates, 1);
    session.objective.registerImpact(1);
    session.time = 2;
    mode.update(.05);
    assert.equal(engagements, patrols.length);
    assert.equal(shotUpdates, 1);
  }
});
