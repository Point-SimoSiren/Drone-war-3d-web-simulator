// Aja projektin juuresta: node --test tests/mission.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { runInNewContext } = require('node:vm');

const window = {};
for (const file of ['levels/abadan.js', 'mission.js', 'missions/abadan-defense.js']) {
  runInNewContext(readFileSync(resolve(__dirname, '..', file), 'utf8'), { window });
}
const { positionGround } = window.MissionRules;
const mission = window.FlightMission;

test('Vetäytyminen alkaa vasta jatkotehtävän viidennestä omasta tankkituhoamisesta', () => {
  const tanks = Array.from({ length: 10 }, () => ({ destroyedAt: null }));
  tanks[0].destroyedAt = 0;
  const objective = window.MissionRules.clearArmor(tanks, 8, mission.followUp.quota);
  objective.update(8);
  assert.equal(objective.remaining, 9);
  assert.equal(objective.personalKills, 0);
  tanks[1].destroyedAt = 1; // Liittolaisen osuma.
  objective.update(8);
  assert.equal(objective.remaining, 8);
  assert.equal(objective.personalKills, 0);
  for (let hits = 1; hits <= 5; hits++) {
    tanks[hits + 1].destroyedAt = 1 + hits;
    objective.update(8 + hits);
    assert.equal(objective.personalKills, hits);
    assert.equal(objective.outcome, hits === 5 ? 'withdrawal' : null);
  }
});

test('Tiedustelu vaatii yhtäjaksoisen havainnon kummastakin rakennuksesta', () => {
  const [command, depot] = window.FlightLevel.reconArea.sites;
  const objective = window.MissionRules.reconAndStrike([command, depot]);
  objective.update(.7, .7, command);
  assert.ok(objective.scanProgress > 0);
  objective.update(.8, .1, null);
  assert.equal(objective.scanProgress, 0);
  objective.update(1.5, .7, command);
  objective.update(2.2, .7, depot);
  assert.equal(objective.located.size, 0);
  objective.update(2.8, .6, depot);
  assert.ok(objective.located.has(depot));
  assert.equal(objective.launchAt, null);
  objective.update(4, 1.2, depot);
  assert.equal(objective.located.size, 1);
  objective.update(5.2, 1.2, command);
  assert.equal(objective.located.size, 2);
  assert.equal(objective.launchAt, 5.2);
  assert.equal(objective.impactAt, 8);
  objective.update(12.7, .1, null);
  assert.equal(objective.outcome, null);
  objective.update(12.9, .2, null);
  assert.equal(objective.outcome, 'won');
});

test('Maayksikkö odottaa lähtöään, kulkee mutkan ja pysähtyy reitin päähän', () => {
  const unit = { order: { start: 5, speed: 2, path: [[0, 0], [4, 0], [4, 6]] } };
  const height = (x, z) => x + z;
  positionGround(unit, 3, height);
  assert.deepEqual([unit.x, unit.z, unit.moving], [0, 0, false]);
  positionGround(unit, 8, height);
  assert.deepEqual([unit.x, unit.z, unit.y, unit.moving], [4, 2, 6, true]);
  positionGround(unit, 20, height);
  assert.deepEqual([unit.x, unit.z, unit.moving], [4, 6, false]);
});

test('Portin ylitys lasketaan yksikköä kohden vain kerran ja kolmas murto päättää tehtävän', () => {
  const units = mission.ground.map(order => ({ order, destroyedAt: null }));
  const defense = mission.createObjective(units);
  for (const unit of units) positionGround(unit, 0, () => 0);
  for (let i = 0; i < 3; i++) {
    positionGround(defense.targets[i], 400, () => 0);
    defense.update();
    defense.update();
    assert.equal(defense.strength, 2 - i);
  }
  assert.equal(defense.outcome, 'lost');
});

test('Reservi saa jäädä kentälle mutta myös hyökkäävä jalkaväki kuuluu tavoitteeseen', () => {
  const units = mission.ground.map(order => ({ order, destroyedAt: null }));
  const defense = mission.createObjective(units);
  assert.equal(units.filter(unit => unit.order.kind === 'tank').length, 36);
  assert.equal(defense.remaining, 16);
  for (const unit of defense.targets.filter(unit => unit.order.kind === 'tank')) unit.destroyedAt = 1;
  defense.update();
  assert.equal(defense.remaining, 4);
  assert.equal(defense.outcome, null);
  for (const unit of defense.targets) unit.destroyedAt = 2;
  defense.update();
  assert.equal(defense.outcome, 'won');
  assert.equal(units.filter(unit => unit.destroyedAt === null).length, 28);
});
