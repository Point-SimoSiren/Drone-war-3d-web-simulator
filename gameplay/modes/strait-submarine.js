// Syvyyspommin pudotus ja sukellusveneen pintaan nousu.
(() => {
  'use strict';

  window.FlightModes['strait-submarine'] = (session, services) => {
    const { moveCamera, showImpact, clearInput, updateAudio, notice, particle, random } = services;
    const { clamp } = window.FlightGeometry;
    const level = session.assignment.level;

    function setup() {
      session.naval = {
        warship: null, tankers: [], crew: [], gun: null,
        submarine: { ...level.submarine, y: -4 }, bomb: null, nextDrop: 0, nextSpray: 0, waypointIndex: 0
      };
      session.objective = session.assignment.createObjective();
      session.allies = [];
    }

    function startYaw({ x, z }) {
      const first = level.waypoints[0];
      return Math.atan2(first.x - x, z - first.z);
    }

    function queueShot() {
      if (session.phase !== 'playing' || session.respawnAt !== Infinity ||
          session.objective.playerHitAt !== null || session.naval.bomb || session.time < session.naval.nextDrop) return;
      const { x, y, z, vx, vy, vz } = session.camera;
      session.naval.bomb = { x, y: y - .5, z, vx, vy, vz };
      notice('Syvyyspommi pudotettu', 1.5);
    }

    function updateBomb(dt) {
      const bomb = session.naval.bomb;
      if (!bomb) return;
      const old = [bomb.x, bomb.y, bomb.z];
      bomb.vy -= 9.8 * dt;
      bomb.x += bomb.vx * dt;
      bomb.y += bomb.vy * dt;
      bomb.z += bomb.vz * dt;
      const delta = [bomb.x - old[0], bomb.y - old[1], bomb.z - old[2]];
      const length = Math.hypot(...delta);
      if (!length || session.renderer.worldImpact(old, delta.map(value => value / length), length) === Infinity) return;
      const fraction = bomb.y < 0 && old[1] > 0 ? old[1] / (old[1] - bomb.y) : 1;
      const x = old[0] + delta[0] * fraction, z = old[2] + delta[2] * fraction;
      const sub = session.naval.submarine;
      session.naval.bomb = null;
      session.naval.nextDrop = session.time + 1;
      const dx = x - sub.x, dz = z - sub.z, c = Math.cos(sub.yaw), s = Math.sin(sub.yaw);
      const across = dx * c + dz * s, along = dz * c - dx * s;
      if (bomb.y <= 0 && Math.hypot(across / 7, along / 23) <= 1) {
        session.objective.registerImpact(session.time);
        const view = level.channelPoint(sub.z + 75);
        const vx = sub.x - view.x, vz = sub.z - view.z;
        Object.assign(session.camera, { x: view.x, y: 38, z: view.z,
          yaw: Math.atan2(vx, -vz), pitch: Math.atan2(-27, Math.hypot(vx, vz)), vx: 0, vy: 0, vz: 0 });
        clearInput();
        updateAudio();
        notice('Osuma · Sukellusvene nousee pintaan', 4);
      } else {
        particle(x, Math.max(0, bomb.y), z, 0, 4, 0, [.77, .88, .91], 3, 1, 0, 2, .8);
        notice('Ohi · Uusi syvyyspommi käytettävissä', 2.5);
      }
    }

    function update(dt) {
      const { submarine: sub } = session.naval;
      if (session.objective.playerHitAt === null) {
        moveCamera(dt);
        updateBomb(dt);
        while (session.naval.waypointIndex < level.waypoints.length &&
            session.camera.z <= level.waypoints[session.naval.waypointIndex].z + 15) session.naval.waypointIndex++;
        return;
      }
      const elapsed = session.time - session.objective.playerHitAt;
      const rise = clamp((elapsed - 2) / 5.5, 0, 1);
      sub.y = -4 + 4 * (rise * rise * (3 - 2 * rise));
      if (elapsed < 4.5 && session.time >= session.naval.nextSpray) {
        session.naval.nextSpray = session.time + .06;
        for (let i = 0; i < 10; i++) {
          const angle = random(0, Math.PI * 2), radius = random(0, 8);
          particle(sub.x + Math.cos(angle) * radius, .5, sub.z + Math.sin(angle) * radius,
            Math.cos(angle) * random(1, 6), random(13, 30), Math.sin(angle) * random(1, 6),
            [.76, .88, .91], random(3, 7), random(1.4, 2.7), 0, 1.2, .8, 7);
        }
      }
      session.objective.update(session.time);
    }

    function collide(origin, direction, length, obstruction) {
      if (obstruction === Infinity) return false;
      showImpact(origin.map((value, i) => value + direction[i] * obstruction), null);
      return true;
    }

    function hud() {
      return {
        statusLabel: 'Kohde', status: 'Sukellusvene',
        remainingLabel: 'Vaihe', remaining: session.objective.playerHitAt === null ? 'Etsintä' : 'Nousee pintaan',
        waypointLabel: session.naval.waypointIndex < level.waypoints.length ? 'SALMEN REITTI' : 'HAVAINTOALUE',
        canFire: session.respawnAt === Infinity && session.objective.playerHitAt === null &&
          !session.naval.bomb && session.time >= session.naval.nextDrop
      };
    }

    return {
      setup, startYaw, queueShot, update, collide, hud,
      waypoint: () => session.objective.playerHitAt === null ?
        level.waypoints[session.naval.waypointIndex] ?? session.naval.submarine : null
    };
  };
})();
