// Salmen ilmavartiot sukellusvenetehtävissä.
(() => {
  'use strict';

  window.createStraitPatrols = (session, { actorImpact, engage, moveShots, playerExposed }) => {
    const level = session.assignment.level;
    const patrols = [];
    for (const z of [-55, -120, -180, -240, -300, -360, -420, -485, -545, -650, -755]) {
      for (let index = 0; index < 3; index++) {
        const flightHeight = 13 + index * 7;
        patrols.push({
          kind: 'drone', index: patrols.length, centerZ: z, phase: index * Math.PI * 2 / 3,
          x: level.channelPoint(z).x, flightHeight, y: flightHeight, z, yaw: 0, pitch: 0,
          nextShot: session.time + 1 + index * .5, roundsLeft: 0
        });
      }
    }

    function update(dt, player) {
      for (const patrol of patrols) {
        const angle = session.time * .37 + patrol.phase;
        const z = patrol.centerZ + Math.sin(angle) * 16;
        const x = level.channelPoint(z).x + Math.cos(angle) * 21;
        patrol.x = x;
        patrol.z = z;
        patrol.y = session.renderer.surfaceHeight(x, z) + patrol.flightHeight + 3 * Math.sin(angle * 2 + patrol.index);
        patrol.yaw = Math.atan2(-Math.sin(angle), -Math.cos(angle));
        patrol.pitch = 0;
      }
      moveShots(dt, player);
      if (playerExposed()) {
        for (const patrol of patrols) engage(patrol, 'drone', dt);
      } else {
        for (const patrol of patrols) patrol.roundsLeft = 0;
      }
    }

    function impact(origin, direction, length) {
      let nearest = null;
      for (const patrol of patrols) {
        const distance = actorImpact(patrol, 0, [1.32, .48, 1.06], origin, direction, length);
        if (distance === Infinity) continue;
        nearest = { patrol, distance };
        length = distance;
      }
      return nearest;
    }

    function destroy(patrol) {
      patrols.splice(patrols.indexOf(patrol), 1);
    }

    return { patrols, update, impact, destroy };
  };
})();
