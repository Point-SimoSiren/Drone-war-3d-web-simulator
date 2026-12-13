// Pelaajan haulikon hajontakuvio, laukausääni ja pelimaailman osumat.
(() => {
  'use strict';
  const { cameraAxes, dot } = window.FlightGeometry;
  const shotgun = { range: 12, spread: .22, size: 1.15, cooldown: .82, color: [1, .77, .39] };
  const pattern = [[0, 0], [-.46, .10], [.38, .32], [.16, -.48],
    [-.93, -.28], [-.55, .82], [.26, .93], [.95, .19], [.64, -.71], [-.32, -.90]];

  function fire(camera, services, targets, lift, radii) {
    const { particle, playShot, actorImpact, flightObstruction, reducedMotion } = services;
    const origin = [camera.x, camera.y, camera.z];
    const { forward, right, up } = cameraAxes(camera);
    const muzzle = origin.map((v, i) => v + forward[i] * 1.53 + right[i] * .22 - up[i] * .25);
    particle(...muzzle, 0, 0, 0, shotgun.color, .37, .105, 1, .40, reducedMotion.matches ? .52 : .88);
    const hits = new Set();

    function trace(across, rise) {
      const scale = Math.hypot(1, across, rise);
      const ray = forward.map((v, i) => (v + across * right[i] + rise * up[i]) / scale);
      const blocked = flightObstruction(origin, ray, shotgun.range);
      let nearest = null, distance = Math.min(shotgun.range, blocked);
      for (const target of targets) {
        const hit = actorImpact(target, lift, radii, origin, ray, distance);
        if (hit < blocked && hit <= distance) {
          distance = hit;
          nearest = target;
        }
      }
      if (nearest) hits.add(nearest);
      if (distance > 1) {
        const start = origin.map((v, i) => v + ray[i]);
        particle(...start, ray[0] * 40, ray[1] * 40, ray[2] * 40, shotgun.color, .085, (distance - 1) / 40, 1, .05, .82);
      }
    }

    for (const [across, rise] of pattern) trace(across * shotgun.spread, rise * shotgun.spread);
    // Täytä näkyvien haulien väliin jäävät aukot samalla este- ja kantamatarkistuksella.
    for (const target of targets) {
      if (hits.has(target)) continue;
      const delta = [target.x - camera.x, target.y + lift - camera.y, target.z - camera.z];
      const depth = dot(delta, forward);
      if (depth <= 0) continue;
      const across = dot(delta, right), rise = dot(delta, up);
      const divisor = Math.max(depth, Math.hypot(across, rise) / shotgun.spread);
      trace(across / divisor, rise / divisor);
    }
    playShot(0, shotgun);
    return hits;
  }

  window.PlayerShotgun = { fire, cooldown: shotgun.cooldown };
})();
