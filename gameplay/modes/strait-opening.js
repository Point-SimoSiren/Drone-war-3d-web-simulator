// Parvilento, sotalaivan kohtaaminen ja tankkerien kulku.
(() => {
  'use strict';

  const modes = window.FlightModes ??= {};

  modes['strait-opening'] = (session, services) => {
    const { moveCamera, moveShots, playerExposed, engage, setHull, clearInput, updateAudio, explosion, notice, random, particle, showImpact } = services;
    const { clamp } = window.FlightGeometry;
    const { warshipGunPose } = window.StraitWorld;
    const strait = session.assignment.level;

    function setup() {
      const warship = { ...strait.warship, y: 0, pitch: 0 };
      const gun = { yaw: Math.PI, pitch: 0, nextShot: 0, roundsLeft: 0, nextBarrel: -1 };
      const [x, y, z] = warshipGunPose(warship, gun).barrels.position;
      Object.assign(gun, { x, y, z });
      session.naval = {
        warship, gun,
        tankers: strait.tankers.map(({ z, offset }) => ({ ...strait.channelPoint(z, offset), y: 0, pitch: 0, tanker: true })),
        crew: strait.crew.map(([x, z], index) => ({
          x, y: session.renderer.surfaceHeight(x, z), z, yaw: .65 + index * .85, kind: 'crew', index, origin: 0
        })),
        nextEffectAt: 0, waypointIndex: 0
      };
      session.objective = session.assignment.createObjective(strait.formation.length);
    }

    function startYaw({ x, z }) {
      const firstWaypoint = strait.waypoints[0];
      return Math.atan2(firstWaypoint.x - x, z - firstWaypoint.z);
    }

    function afterSpawn() {
      const { x, z, yaw } = session.camera;
      session.naval.waypointIndex = 0;
      session.allies = strait.formation.map(([dx, dy, dz]) => ({
        x: x + dx, y: Math.max(session.camera.y + dy, session.renderer.surfaceHeight(x + dx, z + dz) + 2.2),
        z: z + dz, yaw, pitch: 0
      }));
    }

    function lookAt(view, x, y, z) {
      const dx = x - view.x, dz = z - view.z;
      return { ...view, yaw: Math.atan2(dx, -dz), pitch: Math.atan2(y - view.y, Math.hypot(dx, dz)), vx: 0, vy: 0, vz: 0 };
    }

    function startNavalImpact(point) {
      session.objective.registerImpact(session.time);
      session.shots = [];
      const { warship } = session.naval;
      session.camera = lookAt(strait.strikeView, warship.x, 6, warship.z);
      session.allies.forEach((ally, index) => {
        // Loppukohtauksen paikat ja osumat ovat ennalta animoituja.
        ally.start = [warship.x - 19 + 8.5 * index, 12 + index * 1.7, warship.z + 44 + 4 * index];
        ally.end = [warship.x + (index % 2 ? 3.9 : -3.9), 4.3, warship.z + 19 - 8.4 * index];
        [ally.x, ally.y, ally.z] = ally.start;
      });
      setHull(0);
      clearInput();
      updateAudio();
      explosion(...point, .55);
      notice('Osuma · Parvi iskee sotalaivaan', 2.5);
    }

    function moveSwarm(dt) {
      const blend = 1 - Math.exp(-dt * 4.2);
      const { warship } = session.naval;
      const sine = Math.sin(session.camera.yaw), cosine = Math.cos(session.camera.yaw);
      session.allies.forEach((ally, index) => {
        const [dx, dy, dz] = strait.formation[index];
        const x = session.camera.x + dx * cosine - dz * sine;
        const z = session.camera.z + dx * sine + dz * cosine;
        const overShip = Math.abs(x - warship.x) < 11 && Math.abs(z - warship.z) < 34;
        const y = Math.max(session.camera.y + dy + .24 * Math.sin(session.time * 2.4 + index),
          session.renderer.surfaceHeight(x, z) + 2.2, overShip ? 15.5 : 0);
        ally.x += (x - ally.x) * blend;
        ally.y += (y - ally.y) * blend;
        ally.z += (z - ally.z) * blend;
        ally.yaw = session.camera.yaw;
        ally.pitch = session.camera.pitch * .48;
      });
    }

    function moveStrikeSwarm() {
      session.allies.forEach((ally, index) => {
        if (ally.hidden) return;
        const endAt = session.objective.impactAt(index);
        const progress = clamp((session.time - session.objective.playerHitAt) / (endAt - session.objective.playerHitAt), 0, 1);
        if (progress === 1) {
          ally.hidden = true;
          explosion(...ally.end, .45);
          return;
        }
        const [dx, dy, dz] = ally.end.map((value, axis) => value - ally.start[axis]);
        ally.x = ally.start[0] + dx * progress;
        ally.y = ally.start[1] + dy * progress + 3 * Math.sin(Math.PI * progress);
        ally.z = ally.start[2] + dz * progress;
        ally.yaw = Math.atan2(dx, -dz);
        ally.pitch = Math.atan2(dy + 3 * Math.PI * Math.cos(Math.PI * progress), Math.hypot(dx, dz));
      });
    }

    function updateNaval(dt) {
      if (session.objective.playerHitAt === null) {
        const player = { x: session.camera.x, y: session.camera.y, z: session.camera.z, yaw: 0 };
        moveCamera(dt);
        if (session.objective.playerHitAt !== null) return;
        moveShots(dt, player);
        if (playerExposed()) {
          while (session.naval.waypointIndex < strait.waypoints.length && session.camera.z <= strait.waypoints[session.naval.waypointIndex].z + 15) {
            session.naval.waypointIndex++;
          }
          moveSwarm(dt);
          engage(session.naval.gun, 'warship', dt);
        } else {
          session.naval.gun.roundsLeft = 0;
        }
        return;
      }
      const wasBurning = session.objective.fireAt !== null;
      session.objective.update(session.time);
      moveStrikeSwarm();
      if (session.objective.fireAt === null) return;
      const { warship, tankers } = session.naval;
      if (!wasBurning) {
        explosion(warship.x, 6, warship.z, 3.0);
        notice('Koko parvi osui · Sotalaiva palaa ja uppoaa', 6.8);
      }
      if (session.time < session.objective.passageAt) {
        const sink = (session.time - session.objective.fireAt) / (session.objective.passageAt - session.objective.fireAt);
        warship.y = -29 * sink * sink;
        warship.pitch = -.36 * sink;
        if (session.time >= session.naval.nextEffectAt && sink < .72) {
          session.naval.nextEffectAt = session.time + .115;
          const x = warship.x + random(-3.8, 3.8);
          const z = warship.z + random(-12, 14);
          const y = Math.max(1.7, warship.y + random(5, 9));
          particle(x, y, z, .1, 4.6, .3, [1, .49, .15], random(3, 5), .55, 1, .74, .78);
          particle(x, y + 3.1, z, -.35, 5.2, .8, [.22, .24, .24], random(6, 11), 4.2, 0, 1.9, .78);
        }
        return;
      }

      if (!warship.hidden) {
        warship.hidden = true;
        notice('Salmi vapaa · Öljytankkerit jatkavat matkaa', 5);
      }
      const elapsed = session.time - session.objective.passageAt;
      const distance = 21 * (elapsed - .85 * (1 - Math.exp(-elapsed / .85)));
      const foam = session.time >= session.naval.nextEffectAt;
      tankers.forEach((ship, index) => {
        const { z, offset } = strait.tankers[index];
        Object.assign(ship, strait.channelPoint(z - distance, offset));
        if (foam) {
          const sine = Math.sin(ship.yaw), cosine = Math.cos(ship.yaw);
          for (const side of [-1, 1]) {
            particle(ship.x + side * 4.2 * cosine - 27 * sine, .32, ship.z + side * 4.2 * sine + 27 * cosine,
              side * 1.4, .024, 1.0, [.73, .89, .91], 3.6, 1.6, 0, 1.35, .46);
          }
        }
      });
      if (foam) session.naval.nextEffectAt = session.time + .12;
      const midpoint = (tankers[0].z + tankers[1].z) / 2;
      const view = strait.channelPoint(midpoint + 129);
      session.camera = lookAt({ x: view.x, y: 91, z: view.z }, (tankers[0].x + tankers[1].x) / 2, 5, midpoint);
    }

    function collideAtSea(origin, direction, length, obstruction) {
      const hit = session.renderer.vesselImpact(session.naval.warship, origin, direction, Math.min(length, obstruction), session.naval.gun);
      const distance = Math.min(hit, obstruction);
      if (distance === Infinity) return false;
      const point = origin.map((value, axis) => value + direction[axis] * distance);
      if (hit < obstruction) startNavalImpact(point);
      else showImpact(point, null);
      return true;
    }

    function obstruction(origin, direction, length, impact) {
      for (const ship of session.naval.tankers) impact = Math.min(impact, session.renderer.vesselImpact(ship, origin, direction, length));
      return impact;
    }

    function hud() {
      const underway = session.objective.passageAt !== null && session.time >= session.objective.passageAt;
      const status = session.objective.fireAt !== null ? 'Uppoaa' : session.objective.playerHitAt === null ? 'Lento' : 'Parvi iskee';
      return {
        statusLabel: 'Parven osumat', status: session.objective.hits + ' / ' + session.objective.total,
        remainingLabel: 'Vaihe', remaining: underway ? 'Salmi vapaa' : status,
        waypointLabel: session.naval.waypointIndex < strait.waypoints.length ? 'SALMEN REITTI' : 'SOTALAIVA'
      };
    }

    return {
      setup, hud, startYaw, afterSpawn, update: updateNaval, collide: collideAtSea, obstruction,
      waypoint: () => session.objective.playerHitAt === null ? strait.waypoints[session.naval.waypointIndex] ?? session.naval.warship : null
    };
  };
})();
