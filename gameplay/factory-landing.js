// Maahanlasku etenee pelin kellolla, joten myös laskuvarjot pysähtyvät tauolla.
(() => {
  'use strict';
  const { clamp } = window.FlightGeometry;
  const exitTime = i => 2.4 + i * .72;
  const flightX = time => -22 + 6 * time;
  const flightZ = 101;
  const flightY = 32;
  const descent = 7.6;
  const duration = exitTime(8) + descent + 1.2;

  function people(level) {
    const volunteers = level.landing.map(({ x, z }, index) =>
      ({ x, z, y: 0, index, origin: index, yaw: .3 * Math.sin(index), hidden: true, chute: false }));
    const fighters = [];
    level.rows.forEach((_, row) => {
      for (let i = 0; i < (row === 0 ? 11 : 9); i++) {
        const x = -86 + i * (row === 0 ? 17 : 20) + (row === 2 ? 4 : 0);
        const z = level.trenchZ(x, row);
        fighters.push({ x, z, y: level.terrainHeight(x, z), index: i + row, origin: i,
          yaw: row === 0 ? 0 : Math.PI, row });
      }
    });
    return [...volunteers, ...fighters];
  }

  function update(field, level, camera, time) {
    const progress = clamp(time / duration, 0, 1);
    field.helicopter = time < duration ? { x: flightX(time), y: flightY, z: flightZ } : null;
    level.landing.forEach((landing, index) => {
      const actor = field.people[index], exit = exitTime(index);
      const t = clamp((time - exit) / descent, 0, 1);
      const drift = Math.sin(t * Math.PI);
      actor.hidden = time < exit;
      actor.chute = time >= exit && t < 1;
      actor.canopyScale = clamp(t * 8, .03, 1);
      actor.x = (flightX(exit) - 7) * (1 - t) + landing.x * t + drift * Math.sin(index) * 1.5;
      actor.z = flightZ * (1 - t) + landing.z * t + drift * Math.cos(index) * 2;
      actor.y = (1 - t) * (flightY - 2);
    });
    // Kuvassa näkyvät ensin kuljetuskone ja takaramppi, sitten koko laskeutuva ryhmä.
    const focusX = Math.min(flightX(time), 12) * (1 - progress);
    const focusY = 30 * (1 - progress) + 2;
    const x = focusX - 18, y = 18 + 5 * progress, z = 143;
    Object.assign(camera, { x, y, z, yaw: Math.atan2(focusX - x, z - flightZ),
      pitch: Math.atan2(focusY - y, Math.hypot(focusX - x, z - flightZ)), vx: 0, vy: 0, vz: 0 });
    return time >= duration;
  }

  window.FactoryLanding = { people, update, duration };
})();
