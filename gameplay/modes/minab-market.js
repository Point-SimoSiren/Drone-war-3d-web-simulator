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
    const shotgun = { range: 24, size: 1.15, cooldown: .82, color: [1, .77, .39] };

    function setup() {
      const person = (order, index, commander = false) => {
        const [[x, z]] = order.path;
        return { x, y: 0, z, order, index, commander, yaw: commander ? Math.PI : index * 1.13,
          downAt: null, nextShot: 0, roundsLeft: 0 };
      };
      const civilians = minab.crowd.map((order, index) => person(order, index));
      const commander = person(minab.commander, civilians.length, true);
      session.town = { civilians, commander, people: [...civilians, commander], firedAt: -Infinity, nextShot: 0, fireQueued: false };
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
      const blocked = flightObstruction(origin, forward, shotgun.range);
      const hit = session.objective.enteredAt === null ? Infinity : actorImpact(session.town.commander, .94, crewRadii, origin, forward,
        Math.min(shotgun.range, blocked));
      const distance = Math.min(shotgun.range, blocked, hit);
      const muzzle = origin.map((value, i) => value + forward[i] * 1.53 + right[i] * .22 - up[i] * .25);
      particle(...muzzle, 0, 0, 0, shotgun.color, .37, .105, 1, .40, reducedMotion.matches ? .52 : .88);
      for (let step = 2; step < distance; step += 2.5) {
        const point = origin.map((value, i) => value + forward[i] * step);
        particle(...point, 0, 0, 0, shotgun.color, .12, .09, 1, .12, .60);
      }
      playShot(0, shotgun);
      if (hit === Infinity || hit >= blocked) return;
      session.objective.confirmHit(session.time);
      session.town.commander.downAt = session.time;
      session.town.commander.aiming = false;
      session.shots = [];
      clearInput();
      updateAudio();
      session.hitUntil = session.time + .38;
      notice('Komentaja eliminoitu', 1.65);
    }

    function updateTown(dt) {
      if (session.objective.hitAt !== null) {
        session.objective.update(session.time);
        return;
      }
      const player = { x: session.camera.x, y: session.camera.y, z: session.camera.z, yaw: 0 };
      moveCamera(dt);
      const wasExposed = session.objective.exposedAt !== null;
      session.objective.observeHeight(session.time, session.respawnAt === Infinity && session.camera.y >= minab.roofline);
      if (session.objective.outcome === 'lost') {
        session.town.commander.hidden = true;
        session.shots = [];
        return;
      }
      const warning = 'Liian korkealla · Laskeudu alle ' + minab.roofline + ' m';
      if (!wasExposed && session.objective.exposedAt !== null) notice(warning, minab.alertDelay);
      if (wasExposed && session.objective.exposedAt === null && eventLabel.textContent === warning) eventLabel.hidden = true;
      const market = minab.market;
      if (session.respawnAt === Infinity && session.objective.enteredAt === null && session.camera.y < 29 &&
          session.camera.x >= market.minX && session.camera.x <= market.maxX && session.camera.z >= market.minZ && session.camera.z <= market.maxZ) {
        session.objective.enter(session.time);
        if (session.objective.exposedAt === null) notice('Tori · Etsi valkoinen kaapu, huivi ja pistooli', 3.2);
      }
      const { commander } = session.town;
      if (session.objective.enteredAt !== null) {
        const elapsed = session.time - session.objective.enteredAt;
        for (const person of session.town.people) {
          if (person.hidden) continue;
          positionGround(person, elapsed, () => 0);
          if (!person.commander && person.arrived) person.hidden = true;
        }
      }
      moveShots(dt, player);
      if (!playerExposed()) {
        commander.aiming = false;
        return;
      }
      if (session.town.fireQueued) fireTownShot();
      if (session.objective.hitAt !== null) return;
      commander.aiming = session.objective.enteredAt !== null &&
        Math.hypot(commander.x - session.camera.x, commander.y + weapons.commander.lift - session.camera.y, commander.z - session.camera.z) <= weapons.commander.range;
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
      for (const person of session.town.civilians) {
        if (!person.hidden) impact = Math.min(impact, actorImpact(person, .95, crewRadii, origin, direction, Math.min(length, impact)));
      }
      return impact;
    }

    function hud() {
      const { exposedAt, outcome, hitAt } = session.objective;
      const status = exposedAt === null ? 'Etsintä' : 'Havaitaan';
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
