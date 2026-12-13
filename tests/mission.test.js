// Aja projektin juuresta: node --test tests/mission.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { runInNewContext } = require('node:vm');

const window = {};
const html = readFileSync(resolve(__dirname, '..', 'index.html'), 'utf8');
const scripts = Array.from(html.matchAll(/<script defer src="([^"]+)"/g), match => match[1]);
for (const file of scripts.filter(path => /^(levels|missions|campaign)\//.test(path) || path === 'gameplay/ground-paths.js')) {
  runInNewContext(readFileSync(resolve(__dirname, '..', file), 'utf8'), { window });
}
const { positionGround } = window.GroundPaths;
const { defense: mission, armor, recon, naval, town, submarine, submarineStrike } = window.FlightMissions;
const { nextMissionNumber, readSavedMission, saveMission } = window.FlightCampaign;

test('Vetäytyminen alkaa vasta jatkotehtävän neljännestä omasta tankkituhoamisesta', () => {
  const tanks = Array.from({ length: 10 }, () => ({ destroyedAt: null }));
  tanks[0].destroyedAt = 0;
  const objective = armor.createObjective(tanks, 8, armor.quota);
  objective.update(8);
  assert.equal(objective.remaining, 9);
  assert.equal(objective.personalKills, 0);
  tanks[1].destroyedAt = 1; // Liittolaisen osuma.
  objective.update(8);
  assert.equal(objective.remaining, 8);
  assert.equal(objective.personalKills, 0);
  for (let hits = 1; hits <= 4; hits++) {
    tanks[hits + 1].destroyedAt = 1 + hits;
    objective.update(8 + hits);
    assert.equal(objective.personalKills, hits);
    assert.equal(objective.outcome, hits === 4 ? 'withdrawal' : null);
  }
});

test('Sotalaiva syttyy vasta koko parven osuttua ja väylä avautuu sen upottua', () => {
  const companions = window.StraitLevel.formation.length;
  const objective = naval.createObjective(companions);
  objective.update(20);
  assert.equal(objective.hits, 0);
  assert.equal(objective.fireAt, null);

  objective.registerImpact(21);
  objective.registerImpact(23);
  assert.equal(objective.playerHitAt, 21);
  assert.equal(objective.hits, 1);
  const lastImpact = objective.impactAt(companions - 1);
  objective.update(lastImpact - .01);
  assert.equal(objective.hits, objective.total - 1);
  assert.equal(objective.fireAt, null);
  assert.equal(objective.passageAt, null);

  objective.update(lastImpact);
  assert.equal(objective.hits, objective.total);
  assert.equal(objective.fireAt, lastImpact);
  assert.ok(objective.passageAt > lastImpact);
  objective.update(objective.passageAt);
  assert.equal(objective.outcome, null);
  objective.update(objective.passageAt + 12);
  assert.equal(objective.outcome, 'won');
});

test('Tiedustelu vaatii yhtäjaksoisen havainnon kummastakin rakennuksesta', () => {
  const [command, depot] = window.FlightLevel.reconArea.sites;
  const objective = recon.createObjective([command, depot]);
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

test('Minabin ensimmäinen osuma käynnistää paon ja tehtävä vaatii toisen osuman varaston sisältä', () => {
  const objective = town.createObjective(window.MinabLevel.alertDelay);
  objective.confirmHit(1);
  objective.update(3);
  assert.equal(objective.hitAt, null);
  assert.equal(objective.outcome, null);

  objective.enter(4);
  objective.enter(6);
  assert.equal(objective.enteredAt, 4);
  objective.confirmHit(7);
  assert.equal(objective.woundedAt, 7);
  assert.equal(objective.stage, 'escape');
  objective.confirmHit(8, true);
  objective.observeHeight(8, true);
  objective.observeHeight(20, true);
  objective.update(20);
  assert.equal(objective.hitAt, null);
  assert.equal(objective.outcome, null);
  objective.finishEscape();
  objective.confirmHit(21, false);
  assert.equal(objective.hitAt, null);
  objective.confirmHit(22, true);
  objective.confirmHit(23, true);
  assert.equal(objective.hitAt, 22);
  objective.update(22 + town.fallDuration);
  assert.equal(objective.outcome, null);
  objective.update(22 + town.fallDuration + .55);
  assert.equal(objective.outcome, 'won');
});

test('Minabissa lyhyt ylitys katkeaa laskeutuessa ja pitkittynyt havainto keskeyttää tehtävän', () => {
  const delay = window.MinabLevel.alertDelay;
  assert.equal(delay, 5);
  const objective = town.createObjective(delay);
  objective.observeHeight(1, true);
  objective.observeHeight(1 + delay / 2, false);
  assert.equal(objective.exposedAt, null);
  assert.equal(objective.outcome, null);

  objective.observeHeight(3, true);
  objective.observeHeight(3 + delay - .05, true);
  assert.equal(objective.outcome, null);
  objective.observeHeight(3 + delay, true);
  assert.equal(objective.outcome, 'lost');
  objective.enter(10);
  objective.confirmHit(10);
  objective.update(15);
  assert.equal(objective.hitAt, null);
  assert.equal(objective.outcome, 'lost');
});

test('Kampanja etenee tehtäväkortin tavoitteen perusteella järjestyksessä', () => {
  assert.equal(nextMissionNumber(mission, 'lost'), 0);
  assert.equal(nextMissionNumber(mission, 'won'), 2);
  assert.equal(nextMissionNumber(armor, 'won'), 0);
  assert.equal(nextMissionNumber(armor, 'withdrawal'), 3);
  assert.equal(nextMissionNumber(recon, 'won'), 4);
  assert.equal(nextMissionNumber(naval, 'won'), 5);
  assert.equal(nextMissionNumber(town, 'won'), 6);
  assert.equal(nextMissionNumber(submarine, 'won'), 7);
  assert.equal(nextMissionNumber(submarineStrike, 'won'), 8);
  assert.equal(nextMissionNumber(window.FlightMissions.factory, 'won'), 9);
  assert.equal(nextMissionNumber(window.FlightMissions.airDefense, 'won'), 0);
});

test('Sukellusvenetehtävä päättyy vasta pintaan nousun jälkeen', () => {
  const objective = submarine.createObjective();
  objective.update(20);
  assert.equal(objective.outcome, null);
  objective.registerImpact(21);
  objective.registerImpact(22);
  objective.update(31.99);
  assert.equal(objective.outcome, null);
  objective.update(32);
  assert.equal(objective.outcome, 'won');
  assert.equal(objective.playerHitAt, 21);
});

test('Kampanja lukee aiemman tallennuksen ja säilyttää pisimmälle avatun tehtävän', () => {
  assert.equal(readSavedMission(), 1);
  const storage = new Map([['dronewar3d.abadan.mission.3', '3']]);
  window.localStorage = { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) };
  assert.equal(readSavedMission(), 3);
  saveMission(5);
  saveMission(2);
  assert.equal(readSavedMission(), 5);
  assert.equal(storage.get('dronewar3d.abadan.mission.5'), '5');
  saveMission(6);
  assert.equal(readSavedMission(), 6);
  saveMission(7);
  assert.equal(readSavedMission(), 7);
  saveMission(8);
  assert.equal(readSavedMission(), 8);
  saveMission(9);
  assert.equal(readSavedMission(), 9);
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
  assert.equal(defense.remaining, 13);
  assert.equal(defense.targets.filter(unit => unit.order.kind === 'tank').length, 10);
  for (const unit of defense.targets.filter(unit => unit.order.kind === 'tank')) unit.destroyedAt = 1;
  defense.update();
  assert.equal(defense.remaining, 3);
  assert.equal(defense.outcome, null);
  for (const unit of defense.targets) unit.destroyedAt = 2;
  defense.update();
  assert.equal(defense.outcome, 'won');
  assert.equal(units.filter(unit => unit.destroyedAt === null).length, 31);
});
