// Pintaan nousseen veneen takaa-ajo ja torpedojen räjähdys.
(() => {
  'use strict';

  window.FlightModes['strait-submarine-strike'] = (session, services) => {
    const { moveCamera, showImpact, actorImpact, setHull, clearInput, updateAudio, explosion, notice, particle, random } = services;
    const { clamp } = window.FlightGeometry;
    const level = session.assignment.level;
    let patrols;

    function setup() {
      session.naval = {
        warship: null, tankers: [], crew: [], gun: null,
        submarine: { ...level.submarine, y: 0, pitch: 0 }, nextEffectAt: 0,
        detonations: 0, waypointIndex: 0
      };
      session.objective = session.assignment.createObjective();
      session.allies = [];
      patrols = window.createStraitPatrols(session, services);
      session.naval.crew = patrols.patrols;
    }

    function startYaw({ x, z }) {
      const first = level.waypoints[0];
      return Math.atan2(first.x - x, z - first.z);
    }

    function collide(origin, direction, length, obstruction) {
      const sub = session.naval.submarine;
      const enemy = patrols.impact(origin, direction, Math.min(length, obstruction));
      const hit = actorImpact(sub, 1.5, [4.6, 4.5, 20.5], origin, direction,
        Math.min(length, obstruction, enemy?.distance ?? Infinity));
      const impact = Math.min(hit, obstruction, enemy?.distance ?? Infinity);
      if (impact === Infinity) return false;
      const point = origin.map((value, i) => value + direction[i] * impact);
      if (obstruction <= hit && obstruction <= (enemy?.distance ?? Infinity)) {
        showImpact(point, null);
        return true;
      }
      if (enemy && enemy.distance <= hit) {
        patrols.destroy(enemy.patrol);
        showImpact(point, null, 'Vihollisdrooni tuhoutui');
        return true;
      }

      session.objective.registerImpact(session.time);
      sub.sinking = true;
      session.shots = [];
      const view = level.channelPoint(sub.z + 75);
      const dx = sub.x - view.x, dz = sub.z - view.z;
      Object.assign(session.camera, { x: view.x, y: 48, z: view.z,
        yaw: Math.atan2(dx, -dz), pitch: Math.atan2(-40, Math.hypot(dx, dz)), vx: 0, vy: 0, vz: 0 });
      setHull(0);
      clearInput();
      updateAudio();
      explosion(...point, .8);
      notice('Osuma · Torpedot räjähtävät', 4);
      return true;
    }

    function update(dt) {
      const sub = session.naval.submarine;
      if (session.objective.playerHitAt === null) {
        // Vene jatkaa pakenemista salmen vesialueella myös droonin paluun aikana.
        const distance = (session.time * 3.2) % 200;
        const north = distance <= 100;
        const z = level.submarine.z - (north ? distance : 200 - distance);
        const position = level.channelPoint(z);
        Object.assign(sub, position, { yaw: position.yaw + (north ? 0 : Math.PI) });
        const player = { x: session.camera.x, y: session.camera.y, z: session.camera.z, yaw: 0 };
        moveCamera(dt);
        if (session.objective.playerHitAt !== null) return;
        patrols.update(dt, player);
        while (session.naval.waypointIndex < level.waypoints.length &&
            session.camera.z <= level.waypoints[session.naval.waypointIndex].z + 15) session.naval.waypointIndex++;
        if (session.time >= session.naval.nextEffectAt) {
          session.naval.nextEffectAt = session.time + .16;
          particle(sub.x, .4, sub.z + (north ? 19 : -19), 0, .3, north ? 1 : -1,
            [.76, .88, .9], 3, 1.6, 0, 1.3, .56);
        }
        return;
      }

      const elapsed = session.time - session.objective.playerHitAt;
      const detonations = [.45, 1.2, 1.9];
      while (session.naval.detonations < detonations.length &&
          elapsed >= detonations[session.naval.detonations]) {
        const offset = [-11, 6, 0][session.naval.detonations++];
        explosion(sub.x - Math.sin(sub.yaw) * offset, 2, sub.z + Math.cos(sub.yaw) * offset, 3.4);
      }
      const sinking = clamp((elapsed - 2) / 5.2, 0, 1);
      sub.y = -10 * sinking * sinking;
      sub.pitch = -.23 * sinking;
      if (sinking === 1) sub.hidden = true;
      if (elapsed < 6.5 && session.time >= session.naval.nextEffectAt) {
        session.naval.nextEffectAt = session.time + .12;
        particle(sub.x + random(-5, 5), 3 + random(0, 4), sub.z + random(-13, 13),
          random(-1, 1), random(5, 9), random(-1, 1), [.24, .24, .23], random(6, 10), 4, 0, 2.3, .85);
      }
      session.objective.update(session.time);
    }

    function hud() {
      return {
        statusLabel: 'Kohde', status: 'Sukellusvene',
        remainingLabel: 'Vaihe', remaining: session.objective.playerHitAt === null ? 'Takaa-ajo' : 'Torpedot räjähtävät',
        waypointLabel: session.naval.waypointIndex < level.waypoints.length ? 'SALMEN REITTI' : 'SUKELLUSVENE'
      };
    }

    return {
      setup, startYaw, update, collide, hud,
      waypoint: () => session.objective.playerHitAt === null ?
        level.waypoints[session.naval.waypointIndex] ?? session.naval.submarine : null
    };
  };
})();
