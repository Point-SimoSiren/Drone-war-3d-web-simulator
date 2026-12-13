// Rintaman taustatapahtumat etenevät myös pelaajan palatessa tehtaalle.
(() => {
  'use strict';
  const { clamp } = window.FlightGeometry;
  const colors = [[1, .83, .51], [1, .61, .44]];
  const tracer = colors.map(color => ({ color, tracer: 5, size: .34 }));

  function crossfire(session, services, dt, previousCamera) {
    const field = session.field;
    const movement = previousCamera && [session.camera.x - previousCamera.x,
      session.camera.y - previousCamera.y, session.camera.z - previousCamera.z];
    for (const streak of field.tracers) {
      const old = streak.position;
      streak.traveled = Math.min(streak.traveled + dt * 85, streak.distance);
      streak.position = streak.start.map((v, i) => v + streak.traveled * streak.direction[i]);
      if (!previousCamera || session.respawnAt !== Infinity || session.time < session.damageUntil) continue;
      const { x, y, z } = session.camera;
      const relative = streak.position.map((v, i) => v - old[i] - movement[i]);
      const length = Math.hypot(...relative);
      if (!length || services.actorImpact(previousCamera, 0, [.95, .7, .95], old, relative.map(v => v / length), length) === Infinity) continue;
      streak.traveled = streak.distance;
      session.damageUntil = session.time + 1.05;
      services.setHull(session.hull - 1);
      if (session.hull === 0) services.showImpact([x, y, z], null, 'Drooni menetettiin ristitulessa');
      else services.notice('Osuma ristitulessa · Runko ' + session.hull + ' / 3');
    }
    field.tracers = field.tracers.filter(streak => streak.traveled < streak.distance);
    if (session.time < field.nextFlash) return;
    field.nextFlash = session.time + services.random(.27, .58);
    const side = field.firingSide;
    field.firingSide = 1 - side;
    const line = field.people.filter(p => p.row === side);
    const other = field.people.filter(p => p.row === 1 - side);
    const shooter = line[Math.floor(services.random(0, line.length))];
    const receiver = other[Math.floor(services.random(0, other.length))];
    const start = [shooter.x, shooter.y + 2.2, shooter.z];
    const delta = [receiver.x + services.random(-5, 5) - shooter.x, services.random(.1, 10),
      (receiver.z - shooter.z) * 1.12];
    const distance = Math.hypot(...delta);
    field.tracers.push({ start, position: start, distance, traveled: 0,
      direction: delta.map(v => v / distance), weapon: tracer[side] });
    services.particle(...start, 0, .6, 0, colors[side], .65, .12, 1, .4, .9);
    services.playShot(Math.hypot(shooter.x - session.camera.x, shooter.z - session.camera.z), tracer[side]);
  }

  // Liittolaiskoneet kulkevat tehtaan pihan ja kentän välillä eri aikaan.
  function courierPosition(drone, age, launch, destination) {
    const t = clamp(age / 9, 0, 2);
    const outward = t < 1;
    const progress = outward ? t : 2 - t;
    const x = launch.x + (destination.x - launch.x) * progress;
    const z = launch.z + (destination.z - launch.z) * progress;
    const y = 2.2 + 20 * Math.sin(progress * Math.PI) + progress * 5;
    Object.assign(drone, { x, y, z, yaw: Math.atan2(destination.x - launch.x, launch.z - destination.z)
      + (outward ? 0 : Math.PI), pitch: 0 });
  }

  window.FactoryFront = { crossfire, courierPosition };
})();
