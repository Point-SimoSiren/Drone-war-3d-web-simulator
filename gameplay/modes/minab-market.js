// Toriväki, korkeusvaroitus, komentaja ja pelaajan haulikko.
(() => {
  'use strict';

  const modes = window.FlightModes ??= {};

  modes['minab-market'] = (session, services) => {
    const { playerExposed, flightObstruction, actorImpact, crewRadii, particle, reducedMotion, playShot,
      clearInput, updateAudio, notice, moveCamera, moveShots, eventLabel, weapons, engage, showImpact } = services;
    const { cameraAxes, clamp, dot } = window.FlightGeometry;
    const { positionGround } = window.GroundPaths;
    const minab = session.assignment.level;
    const warehouse = minab.warehouse;
    const shotgun = { range: 12, spread: .22, size: 1.15, cooldown: .82, color: [1, .77, .39] };
    // Poikkeamat tähtäyspisteestä hauliparven säteen osuuksina.
    const pelletPattern = [[0, 0], [-.46, .10], [.38, .32], [.16, -.48],
      [-.93, -.28], [-.55, .82], [.26, .93], [.95, .19], [.64, -.71], [-.32, -.90]];
    const runPath = minab.commander.path;
    const lapTime = runPath.slice(1).reduce((length, [x, z], i) =>
      length + Math.hypot(x - runPath[i][0], z - runPath[i][1]), 0) / minab.commander.speed;
    const streetHeight = () => 0;

    function setup() {
      const person = (order, index, commander = false) => {
        const [[x, z]] = order.path;
        return { x, y: 0, z, order, index, commander, yaw: commander ? Math.PI : index * 1.13,
          startledAt: null, nextShot: 0, roundsLeft: 0 };
      };
      const civilians = minab.crowd.map((order, index) => person(order, index));
      const commander = person(minab.commander, civilians.length, true);
      commander.runTime = 0;
      const guard = { ...minab.roofGuard, isGuard: true, index: 6, calling: false };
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
      function tracePellet(across, rise) {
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
      for (const [across, rise] of pelletPattern) tracePellet(across * shotgun.spread, rise * shotgun.spread);
      if (!hitCommander && session.objective.enteredAt !== null) {
        // Kokeile myös parven sisältä kohdetta lähintä suuntaa, jotta kiinteiden
        // haulien väliin ei jää aukkoa. Sama este- ja kantamatarkistus pätee.
        const target = session.town.commander;
        const delta = [target.x - origin[0], target.y + .94 - origin[1], target.z - origin[2]];
        const depth = dot(delta, forward);
        if (depth > 0) {
          const across = dot(delta, right), rise = dot(delta, up);
          const divisor = Math.max(depth, Math.hypot(across, rise) / shotgun.spread);
          tracePellet(across / divisor, rise / divisor);
        }
      }
      playShot(0, shotgun);
      if (!hitCommander) return;
      const { objective, town, camera, time } = session;
      objective.confirmHit(time, warehouse.contains(camera));
      if (objective.stage === 'escape') {
        town.escape = { originX: town.commander.x, originZ: town.commander.z,
          flightCamera: { ...camera, vx: 0, vy: 0, vz: 0 } };
        town.commander.wounded = true;
        notice('Komentaja haavoittui', 2);
      } else if (objective.hitAt !== null) {
        updateFall(0);
        notice('Komentaja eliminoitu', session.assignment.fallDuration);
      } else {
        notice('Etsi komentaja varaston sisältä');
        return;
      }
      town.commander.aiming = false;
      session.shots = [];
      clearInput();
      updateAudio();
      session.hitUntil = session.time + .38;
    }

    // Kaksi peräkkäistä kuvakulmaa pelimaailmassa. Pelikello pysähtyy tauolla.
    function updateEscape() {
      const { commander, escape } = session.town;
      const t = session.time - session.objective.woundedAt;
      const door = warehouse.entrance;
      commander.moving = true;
      if (t < 1.7) {
        commander.x = escape.originX;
        commander.z = escape.originZ - 1.35 * t;
        commander.yaw = 0;
        frameEscape(escape.originX + 2.4, 1.65, escape.originZ - 4.8, commander);
      } else {
        const distance = (t - 1.7) * 1.9;
        commander.z = door.z + 4 - Math.min(7.5, distance);
        commander.x = door.x + Math.max(0, distance - 7.5);
        commander.yaw = distance < 7.5 ? 0 : Math.PI / 2;
        frameEscape(door.x + 3.2, 4.1, door.z + 11, commander);
        if (distance >= 13) {
          // Kuvakulma vaihtuu, kun hahmo on kadonnut ovenpielen taakse.
          commander.x = warehouse.x + 6.8;
          commander.z = warehouse.z - 4.6;
          commander.yaw = Math.PI;
          commander.moving = false;
          session.camera = escape.flightCamera;
          session.town.escape = null;
          session.objective.finishEscape();
          clearInput();
          updateAudio();
          notice('Komentaja pakeni varastoon · Lennä sisään ja etsi hänet', 5);
        }
      }
    }

    function frameEscape(x, y, z, person) {
      const dx = person.x - x, dz = person.z - z;
      Object.assign(session.camera, { x, y, z, yaw: Math.atan2(dx, -dz),
        pitch: Math.atan2(1.05 - y, Math.hypot(dx, dz)), vx: 0, vy: 0, vz: 0 });
    }

    function updateFall(dt) {
      const { camera, town, objective, assignment } = session;
      const person = town.commander;
      const progress = (session.time - objective.hitAt) / assignment.fallDuration;
      const ease = (start, end) => {
        const t = clamp((progress - start) / (end - start), 0, 1);
        return t * t * (3 - 2 * t);
      };
      const recoil = ease(0, .13), step = ease(.08, .36);
      const fall = ease(.27, .91), rest = ease(.91, 1);
      const yaw = person.yaw + .21 * recoil + .28 * fall;
      const pitch = -.17 + .43 * recoil - .24 * step - 1.60 * fall + .05 * rest;
      const pose = person.fallPose = {
        x: person.x + .26 * step * Math.cos(person.yaw), y: person.y + .30 * fall - .04 * rest,
        z: person.z + .26 * step * Math.sin(person.yaw), yaw, pitch, heightScale: 1 - .13 * step * (1 - fall)
      };

      // Drooni pysyy laukaisupaikalla. Katse seuraa vartaloa myös parven reunaosumassa.
      const bodyHeight = 1.05 * pose.heightScale;
      const dx = pose.x - Math.sin(yaw) * Math.sin(pitch) * bodyHeight - camera.x;
      const dz = pose.z + Math.cos(yaw) * Math.sin(pitch) * bodyHeight - camera.z;
      const dy = pose.y + Math.cos(pitch) * bodyHeight - camera.y;
      const turn = Math.atan2(dx, -dz) - camera.yaw;
      const blend = 1 - Math.exp(-5 * dt);
      camera.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * blend;
      camera.pitch += (Math.atan2(dy, Math.hypot(dx, dz)) - camera.pitch) * blend;
    }

    function noticesDrone(person) {
      if (session.respawnAt !== Infinity) return false;
      const origin = [person.x, person.y + 1.6, person.z];
      const delta = [session.camera.x - person.x, session.camera.y - origin[1], session.camera.z - person.z];
      const distance = Math.hypot(...delta);
      if (distance > minab.scareRadius) return false;
      return distance < .01 || session.renderer.worldImpact(origin, delta.map(value => value / distance), distance) === Infinity;
    }

    function moveCivilians(startleNearby = true) {
      for (const person of session.town.civilians) {
        if (person.hidden) continue;
        if (person.startledAt === null) {
          if (!startleNearby || !noticesDrone(person)) continue;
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
        updateFall(dt);
        session.objective.update(session.time);
        return;
      }
      if (session.objective.stage === 'escape') {
        moveCivilians(false);
        updateEscape();
        return;
      }
      const player = { x: session.camera.x, y: session.camera.y, z: session.camera.z, yaw: 0 };
      moveCamera(dt);
      const wasExposed = session.objective.exposedAt !== null;
      session.objective.observeHeight(session.time, session.respawnAt === Infinity && session.camera.y > minab.roofline &&
        !warehouse.contains(session.camera));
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
      if (session.objective.stage === 'market') moveCommander(dt);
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
      const { stage, exposedAt, outcome, hitAt } = session.objective;
      const activity = { market: 'Etsintä', escape: 'Pakenee', warehouse: 'Etsi varastosta' };
      const status = exposedAt === null ? activity[stage] : 'Varoitus ' + Math.ceil(minab.alertDelay - (session.time - exposedAt)) + ' s';
      return {
        statusLabel: 'Kohde', status: 'Komentaja',
        remainingLabel: 'Vaihe', remaining: outcome === 'lost' ? 'Paljastunut' : hitAt === null ? status : 'Osuma',
        waypointLabel: stage === 'warehouse' ? 'VARASTO' : 'TORI',
        canFire: stage !== 'escape' && session.respawnAt === Infinity && session.time >= session.town.nextShot && hitAt === null && outcome === null
      };
    }

    return {
      setup, hud, update: updateTown, queueShot: queueTownShot, collide: collideInTown, obstruction,
      clearInput() { session.town.fireQueued = false; },
      afterSpawn() { session.town.nextShot = session.time; },
      waypoint() {
        if (session.objective.enteredAt === null) return minab.market;
        if (session.objective.stage === 'warehouse' && !warehouse.contains(session.camera)) return warehouse.entrance;
        return null;
      }
    };
  };
})();
