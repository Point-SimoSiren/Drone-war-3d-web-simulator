// Syvyyspommin pudotus ja sukellusveneen pintaan nousu.
(() => {
  'use strict';

  window.FlightModes['strait-submarine'] = (session, services) => {
    const { moveCamera, showImpact, clearInput, updateAudio, notice, particle, random } = services;
    const { clamp } = window.FlightGeometry;
    const level = session.assignment.level;
    let patrols;

    function setup() {
      session.naval = {
        warship: null, tankers: [], crew: [], gun: null,
        submarine: { ...level.submarine, y: -4 }, bomb: null, nextDrop: 0, splashes: [], waypointIndex: 0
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
      if (!length) return;
      const impact = session.renderer.worldImpact(old, delta.map(value => value / length), length);
      if (impact === Infinity) return;
      const fraction = impact / length;
      const x = old[0] + delta[0] * fraction, z = old[2] + delta[2] * fraction;
      const y = old[1] + delta[1] * fraction;
      const waterImpact = Math.abs(y) < .02 && bomb.y <= 0;
      const sub = session.naval.submarine;
      session.naval.bomb = null;
      session.naval.nextDrop = session.time + 1;
      if (waterImpact) session.naval.splashes.push({ x, z, startedAt: session.time, nextAt: session.time });
      const dx = x - sub.x, dz = z - sub.z, c = Math.cos(sub.yaw), s = Math.sin(sub.yaw);
      const across = dx * c + dz * s, along = dz * c - dx * s;
      if (waterImpact && Math.hypot(across / 7, along / 23) <= 1) {
        session.objective.registerImpact(session.time);
        session.shots = [];
        const view = level.channelPoint(sub.z + 75);
        const vx = sub.x - view.x, vz = sub.z - view.z;
        Object.assign(session.camera, { x: view.x, y: 38, z: view.z,
          yaw: Math.atan2(vx, -vz), pitch: Math.atan2(-27, Math.hypot(vx, vz)), vx: 0, vy: 0, vz: 0 });
        clearInput();
        updateAudio();
        notice('Osuma · Sukellusvene nousee pintaan', 4);
      } else {
        if (!waterImpact) particle(x, y, z, 0, 4, 0, [.62, .60, .51], 3, 1, 0, 2, .8);
        notice('Ohi · Uusi syvyyspommi käytettävissä', 2.5);
      }
    }

    function updateSplashes() {
      session.naval.splashes = session.naval.splashes.filter(splash => {
        const elapsed = session.time - splash.startedAt;
        if (elapsed >= 1.8) return false;
        if (session.time < splash.nextAt) return true;
        splash.nextAt = session.time + .06;
        for (let i = 0; i < 14; i++) {
          const angle = random(0, Math.PI * 2), radius = random(0, 8);
          const speed = random(1, 8);
          particle(splash.x + Math.cos(angle) * radius, .5, splash.z + Math.sin(angle) * radius,
            Math.cos(angle) * speed, random(45, 70) * (1 - elapsed * .18), Math.sin(angle) * speed,
            [.78, .90, .93], random(4, 9), random(5, 7), 0, 1.6, .82, 12);
        }
        return true;
      });
    }

    function update(dt) {
      const { submarine: sub } = session.naval;
      updateSplashes();
      if (session.objective.playerHitAt === null) {
        const player = { x: session.camera.x, y: session.camera.y, z: session.camera.z, yaw: 0 };
        moveCamera(dt);
        updateBomb(dt);
        if (session.objective.playerHitAt !== null) return;
        patrols.update(dt, player);
        while (session.naval.waypointIndex < level.waypoints.length &&
            session.camera.z <= level.waypoints[session.naval.waypointIndex].z + 15) session.naval.waypointIndex++;
        return;
      }
      const elapsed = session.time - session.objective.playerHitAt;
      const rise = clamp((elapsed - 2) / 5.5, 0, 1);
      sub.y = -4 + 4 * (rise * rise * (3 - 2 * rise));
      session.objective.update(session.time);
    }

    function collide(origin, direction, length, obstruction) {
      const enemy = patrols.impact(origin, direction, Math.min(length, obstruction));
      const distance = Math.min(obstruction, enemy?.distance ?? Infinity);
      if (distance === Infinity) return false;
      const hitEnemy = enemy && enemy.distance < obstruction;
      if (hitEnemy) patrols.destroy(enemy.patrol);
      showImpact(origin.map((value, i) => value + direction[i] * distance), null,
        hitEnemy ? 'Vihollisdrooni tuhoutui' : undefined);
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
