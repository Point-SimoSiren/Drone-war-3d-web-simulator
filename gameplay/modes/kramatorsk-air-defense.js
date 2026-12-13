// Tehtaan ilmavartio. Huoltolennot ja rintaman tapahtumat jatkuvat taustalla.
(() => {
  'use strict';
  window.FlightModes['kramatorsk-air-defense'] = (session, services) => {
    const { level, returnAfter } = session.assignment;
    const { launch } = level;
    const front = window.FactoryFront, shotgun = window.PlayerShotgun;
    const pad = { x: launch.x, y: 0, z: launch.z };
    const droneSize = [1.32, .48, 1.06];
    const routes = [
      [launch.x + 5, launch.z - 64, 18, 19, 16, .25],
      [launch.x - 26, launch.z - 88, 23, 16, 23, -.22],
      [launch.x + 12, launch.z - 113, 25, 23, 18, .19]
    ];
    let nextArrival, arrivals;

    function setup() {
      session.field = front.createField(level, false);
      session.field.receipts = level.sites.map(site => ({ ...site }));
      session.field.nextShot = 0;
      session.field.firedAt = -Infinity;
      session.objective = { downed: 0, outcome: null };
      nextArrival = session.time;
      arrivals = 0;
    }

    function canFire() {
      return session.phase === 'playing' && session.respawnAt === Infinity &&
        !session.objective.outcome && session.time >= session.field.nextShot;
    }

    function queueShot() {
      if (!canFire()) return;
      session.field.firedAt = session.time;
      session.field.nextShot = session.time + shotgun.cooldown;
      const hits = shotgun.fire(session.camera, services, session.hostiles, 0, droneSize);
      if (!hits.size) return;
      for (const drone of hits) services.explosion(drone.x, drone.y, drone.z, .34);
      session.hostiles = session.hostiles.filter(drone => !hits.has(drone));
      const previous = session.objective.downed;
      session.objective.downed += hits.size;
      nextArrival = Math.max(nextArrival, session.time + 2.8);
      session.hitUntil = session.time + .38;
      if (previous < returnAfter && session.objective.downed >= returnAfter) {
        services.notice('Vartiovuoro täynnä · Jatka tai laskeudu tehtaalle', 5);
      } else {
        services.notice('Pudotuksia ' + session.objective.downed, 1.4);
      }
    }

    function update(dt) {
      const previous = { ...session.camera };
      const flying = session.respawnAt === Infinity;
      services.moveCamera(dt);
      front.crossfire(session, services, dt, flying ? previous : null);
      front.updateCouriers(session);
      front.updateDrops(session, dt);
      services.moveShots(dt, previous);
      if (session.respawnAt !== Infinity) return;
      const { x, y, z } = session.camera;
      if (session.objective.downed >= returnAfter && Math.hypot(x - pad.x, z - pad.z) < 7 && y < 3) {
        session.objective.outcome = 'won';
        return;
      }
      if (session.time >= nextArrival && session.hostiles.length < routes.length) {
        const route = routes.find(path => !session.hostiles.some(drone => drone.route === path));
        session.hostiles.push(services.createHostile({ kind: 'drone', route }, arrivals++));
        nextArrival = session.time + 4;
      }
      for (const drone of session.hostiles) services.engage(drone, 'drone', dt);
    }

    function collide(origin, ray, length, obstruction) {
      let distance = obstruction;
      for (const drone of session.hostiles) {
        distance = Math.min(distance, services.actorImpact(drone, 0, droneSize, origin, ray, Math.min(length, distance)));
      }
      if (distance === Infinity) return false;
      services.showImpact(origin.map((v, i) => v + ray[i] * distance), null);
      return true;
    }

    function waypoint() {
      if (session.objective.downed >= returnAfter) return pad;
      const { x, y, z } = session.camera;
      let nearest = null, distance = Infinity;
      for (const drone of session.hostiles) {
        const d = Math.hypot(drone.x - x, drone.y - y, drone.z - z);
        if (d < distance) {
          nearest = drone;
          distance = d;
        }
      }
      return nearest;
    }

    function hud() {
      return { statusLabel: 'Vihollisia ilmassa', status: String(session.hostiles.length),
        remainingLabel: 'Pudotuksia', remaining: String(session.objective.downed),
        waypointLabel: session.objective.downed >= returnAfter ? 'PALUU · ALLE 3 M' : 'VIHOLLISDROONI', canFire: canFire() };
    }

    return { setup, update, queueShot, collide, waypoint, hud };
  };
})();
