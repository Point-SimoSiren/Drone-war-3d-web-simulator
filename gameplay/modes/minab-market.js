// Toriväki, korkeusvaroitus, komentaja ja pelaajan haulikko.
(() => {
  'use strict';

  const modes = window.FlightModes ??= {};

  modes['minab-market'] = (session, services) => {
    const { playerExposed, flightObstruction, actorImpact, crewRadii, particle, reducedMotion, playShot,
      clearInput, updateAudio, notice, moveCamera, moveShots, eventLabel, weapons, engage, showImpact } = services;
    const { cameraAxes } = window.FlightGeometry;
    const { positionGround } = window.GroundPaths;
    const minab = session.assignment.level;
    const shotgun = { range: 12, size: 1.15, cooldown: .82, color: [1, .77, .39] };
    const pelletPattern = [[0, 0], [-.09, .01], [.08, -.02], [-.04, .07], [.05, .06], [-.05, -.06], [.03, -.08]];
    const runPath = minab.commander.path;
    const lapTime = runPath.slice(1).reduce((length, [x, z], i) =>
      length + Math.hypot(x - runPath[i][0], z - runPath[i][1]), 0) / minab.commander.speed;
    const streetHeight = () => 0;

    function setup() {
      const person = (order, index, commander = false) => {
        const [[x, z]] = order.path;
        return { x, y: 0, z, order, index, commander, yaw: commander ? Math.PI : index * 1.13,
          downAt: null, startledAt: null, nextShot: 0, roundsLeft: 0 };
      };
      const civilians = minab.crowd.map((order, index) => person(order, index));
      const commander = person(minab.commander, civilians.length, true);
      commander.runTime = 0;
      const guard = { ...minab.roofGuard, isGuard: true, index: 6, downAt: null, calling: false };
      session.town = { civilians, commander, guard, people: [...civilians, commander, guard], firedAt: -Infinity, nextShot: 0, fireQueued: false };
      session.objective = session.assignment.createObjective(minab.alertDelay);
    }

    function queueTownShot() {
      if (session.town && session.phase === 'playing' && playerExposed() && session.time >= session.town.nextShot) session.town.fireQueued = true;
    }

    function fireTownShot() {
      session.town.fireQueued = false;
      session.town.firedAt = session.time;
      session.town.nextShot = session.time + shotgun.cooldown;
      const origin = [session.camera.x, session.camera.y, session.camera.z];
      const { forward, right, up } = cameraAxes(session.camera);
      const muzzle = origin.map((value, i) => value + forward[i] * 1.53 + right[i] * .22 - up[i] * .25);
      particle(...muzzle, 0, 0, 0, shotgun.color, .37, .105, 1, .40, reducedMotion.matches ? .52 : .88);
      let hitCommander = false;
      for (const [across, rise] of pelletPattern) {
        const scale = Math.hypot(1, across, rise);
        const ray = forward.map((value, i) => (value + across * right[i] + rise * up[i]) / scale);
        const blocked = flightObstruction(origin, ray, shotgun.range);
        const hit = session.objective.enteredAt === null ? Infinity :
          actorImpact(session.town.commander, .94, crewRadii, origin, ray, Math.min(shotgun.range, blocked));
        if (hit < blocked) hitCommander = true;
        const distance = Math.min(shotgun.range, blocked, hit);
        if (distance > 1) {
          const start = origin.map((value, i) => value + ray[i]);
          particle(...start, ray[0] * 40, ray[1] * 40, ray[2] * 40, shotgun.color, .085, (distance - 1) / 40, 1, .05, .82);
        }
      }
      playShot(0, shotgun);
      if (!hitCommander) return;
      session.objective.confirmHit(session.time);
      session.town.commander.downAt = session.time;
      session.town.commander.aiming = false;
      session.shots = [];
      clearInput();
      updateAudio();
      session.hitUntil = session.time + .38;
      notice('Komentaja eliminoitu', 1.65);
    }

    function noticesDrone(person) {
      if (session.respawnAt !== Infinity) return false;
      const origin = [person.x, person.y + 1.6, person.z];
      const delta = [session.camera.x - person.x, session.camera.y - origin[1], session.camera.z - person.z];
      const distance = Math.hypot(...delta);
      if (distance > minab.scareRadius) return false;
      return distance < .01 || session.renderer.worldImpact(origin, delta.map(value => value / distance), distance) === Infinity;
    }

    function moveCivilians() {
      for (const person of session.town.civilians) {
        if (person.hidden) continue;
        if (person.startledAt === null) {
          if (!noticesDrone(person)) continue;
          person.startledAt = session.time;
        }
        positionGround(person, session.time - person.startledAt, streetHeight);
        if (person.arrived) person.hidden = true;
      }
    }

    function moveCommander(dt) {
      const { commander } = session.town;
      if (commander.startledAt === null) {
        if (session.objective.enteredAt === null || !noticesDrone(commander)) return;
        commander.startledAt = session.time;
      }
      const cycle = (session.time - commander.startledAt) % 5.2;
      const wasAiming = commander.aiming;
      commander.aiming = cycle >= 3.2 && playerExposed() &&
        Math.hypot(commander.x - session.camera.x, commander.y + weapons.commander.lift - session.camera.y, commander.z - session.camera.z) <= weapons.commander.range;
      if (commander.aiming) {
        commander.moving = false;
        commander.yaw = Math.atan2(session.camera.x - commander.x, commander.z - session.camera.z);
      } else {
        if (wasAiming || commander.runDirection === undefined) {
          // Kumpi suunta torin kiertoreitillä vie kauemmas pelaajasta?
          const distanceAhead = direction => {
            const point = { order: commander.order };
            positionGround(point, (commander.runTime + direction + lapTime) % lapTime, streetHeight);
            return Math.hypot(point.x - session.camera.x, point.z - session.camera.z);
          };
          commander.runDirection = distanceAhead(1) >= distanceAhead(-1) ? 1 : -1;
        }
        commander.runTime = (commander.runTime + commander.runDirection * dt + lapTime) % lapTime;
        positionGround(commander, commander.runTime, streetHeight);
        if (commander.runDirection < 0) commander.yaw += Math.PI;
      }
    }

    function updateTown(dt) {
      if (session.objective.hitAt !== null) {
        session.objective.update(session.time);
        return;
      }
      const player = { x: session.camera.x, y: session.camera.y, z: session.camera.z, yaw: 0 };
      moveCamera(dt);
      const wasExposed = session.objective.exposedAt !== null;
      session.objective.observeHeight(session.time, session.respawnAt === Infinity && session.camera.y > minab.roofline);
      const { guard, commander } = session.town;
      if (session.objective.outcome === 'lost') {
        guard.calling = true;
        commander.hidden = true;
        session.shots = [];
        // Pysäytyskuva näyttää soittajan rakennuksen katolla.
        Object.assign(session.camera, { x: guard.x, y: guard.y + 1.85, z: guard.z + 4.7,
          yaw: 0, pitch: -.33, vx: 0, vy: 0, vz: 0 });
        return;
      }
      const warning = 'Liian korkealla · Korkeusraja ' + minab.roofline + ' m';
      if (!wasExposed && session.objective.exposedAt !== null) notice(warning, minab.alertDelay);
      if (wasExposed && session.objective.exposedAt === null && eventLabel.textContent === warning) eventLabel.hidden = true;
      const market = minab.market;
      if (session.respawnAt === Infinity && session.objective.enteredAt === null && session.camera.y < 29 &&
          session.camera.x >= market.minX && session.camera.x <= market.maxX && session.camera.z >= market.minZ && session.camera.z <= market.maxZ) {
        session.objective.enter(session.time);
        if (session.objective.exposedAt === null) notice('Tori · Etsi valkoinen kaapu, huivi ja pistooli', 3.2);
      }
      moveCivilians();
      moveCommander(dt);
      moveShots(dt, player);
      if (!playerExposed()) {
        commander.aiming = false;
        return;
      }
      if (session.town.fireQueued) fireTownShot();
      if (session.objective.hitAt !== null) return;
      if (commander.aiming) engage(commander, 'commander', dt);
    }

    function collideInTown(origin, direction, length, obstruction) {
      const body = actorImpact(session.town.commander, .95, crewRadii, origin, direction, Math.min(length, obstruction));
      const impact = Math.min(obstruction, body);
      if (impact === Infinity) return false;
      showImpact(origin.map((value, axis) => value + direction[axis] * impact), null);
      return true;
    }

    function obstruction(origin, direction, length, impact) {
      for (const person of session.town.people) {
        if (!person.commander && !person.hidden) impact = Math.min(impact, actorImpact(person, .95, crewRadii, origin, direction, Math.min(length, impact)));
      }
      return impact;
    }

    function hud() {
      const { exposedAt, outcome, hitAt } = session.objective;
      const status = exposedAt === null ? 'Etsintä' : 'Varoitus ' + Math.ceil(minab.alertDelay - (session.time - exposedAt)) + ' s';
      return {
        statusLabel: 'Kohde', status: 'Komentaja',
        remainingLabel: 'Vaihe', remaining: outcome === 'lost' ? 'Paljastunut' : hitAt === null ? status : 'Osuma',
        waypointLabel: 'TORI',
        canFire: session.respawnAt === Infinity && session.time >= session.town.nextShot && hitAt === null && outcome === null
      };
    }

    return {
      setup, hud, update: updateTown, queueShot: queueTownShot, collide: collideInTown, obstruction,
      clearInput() { session.town.fireQueued = false; },
      afterSpawn() { session.town.nextShot = session.time; },
      waypoint: () => session.objective.enteredAt === null ? minab.market : null
    };
  };
})();
