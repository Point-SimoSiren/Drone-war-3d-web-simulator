// Tehtaan maahanlasku, lentokierrot ja paluu varustepisteelle.
(() => {
  'use strict';
  window.FlightModes['kramatorsk-factory'] = (session, services) => {
    const { level } = session.assignment;
    const { launch } = level;
    const supplyPoint = { ...launch, y: 0 };
    const landing = window.FactoryLanding;
    const front = window.FactoryFront;
    let field;

    function setup() {
      field = session.field = {
        intro: true, people: landing.people(level), helicopter: null,
        tracers: [], nextFlash: 0, firingSide: 0, drops: [], receipts: [], nextCourier: 0, flights: 0, loaded: true
      };
      session.objective = { delivered: 0, outcome: null };
    }

    function afterSpawn() {
      field.loaded = true;
      if (field.intro) landing.update(field, level, session.camera, 0);
    }

    function finishLanding() {
      field.intro = false;
      Object.assign(session.camera, { x: launch.x, y: launch.clearance, z: launch.z,
        yaw: launch.yaw, pitch: launch.pitch, vx: 0, vy: 0, vz: 0 });
      services.clearInput();
      services.updateAudio();
      services.notice('Ryhmä maassa · Drooni valmis', 2.8);
    }

    function activeSite() {
      return level.sites[session.objective.delivered];
    }

    function canDrop() {
      return !field.intro && field.loaded && session.phase === 'playing' && session.respawnAt === Infinity &&
        !session.objective.outcome && !field.drops.some(drop => drop.player);
    }

    function queueShot() {
      if (!canDrop()) return;
      field.loaded = false;
      const { x, y, z } = session.camera;
      field.drops.push({ x, y, z, player: true });
      services.notice('Kuorma irti', 1.2);
    }

    function updateDrops(dt) {
      field.drops = field.drops.filter(drop => {
        const step = dt * 6;
        const hit = session.renderer.worldImpact([drop.x, drop.y, drop.z], [0, -1, 0], step);
        if (hit === Infinity) {
          drop.y -= step;
          return true;
        }
        if (drop.player) {
          const site = activeSite();
          const arrived = site && Math.hypot(drop.x - site.x, drop.z - site.z) <= 7 &&
            Math.abs(drop.y - hit - level.terrainHeight(drop.x, drop.z)) < 1;
          if (arrived) {
            session.objective.delivered++;
            field.receipts.push({ x: drop.x, y: drop.y - hit, z: drop.z });
          }
          if (session.objective.delivered === level.sites.length) session.objective.outcome = 'won';
          else services.notice(arrived ? 'Kuorma perillä · Hae uusi tehtaalta' : 'Kuorma sivussa · Hae uusi tehtaalta', 3);
        }
        return false;
      });
    }

    function updateCouriers() {
      if (session.time >= field.nextCourier) {
        const destination = level.courierSites[field.flights % level.courierSites.length];
        session.allies.push({ born: session.time, destination, loaded: true });
        field.flights++;
        field.nextCourier = session.time + 13;
      }
      session.allies = session.allies.filter(drone => {
        const age = session.time - drone.born;
        if (age >= 18) return false;
        front.courierPosition(drone, age, launch, drone.destination);
        if (age >= 9 && drone.loaded) {
          field.drops.push({ ...drone.destination, y: drone.y, player: false });
          drone.loaded = false;
        }
        return true;
      });
    }

    function update(dt) {
      if (field.intro) {
        front.crossfire(session, services, dt);
        const time = services.reducedMotion.matches ? landing.duration : session.time;
        if (landing.update(field, level, session.camera, time)) finishLanding();
        return;
      }
      const previousCamera = session.respawnAt === Infinity ? { ...session.camera } : null;
      services.moveCamera(dt);
      front.crossfire(session, services, dt, previousCamera);
      updateCouriers();
      updateDrops(dt);
      if (session.respawnAt !== Infinity || field.loaded || field.drops.some(drop => drop.player)) return;
      const { x, y, z } = session.camera;
      if (Math.hypot(x - launch.x, z - launch.z) < 7 && y < 7) {
        field.loaded = true;
        services.notice('Uusi kuorma kyydissä', 2);
      }
    }

    function waypoint() {
      if (field.intro || session.objective.outcome) return null;
      return field.loaded ? activeSite() : supplyPoint;
    }

    function hud() {
      return { statusLabel: 'Kuorma', status: field.intro ? 'Maahanlasku' : field.loaded ? 'Kyydissä' : 'Tyhjä',
        remainingLabel: 'Toimitettu', remaining: session.objective.delivered + ' / ' + level.sites.length,
        waypointLabel: field.loaded ? 'TOIMITUSPAIKKA' : 'LASTAUS · ALLE 7 M', canFire: canDrop() };
    }

    function collide(origin, direction, length, obstruction) {
      if (obstruction === Infinity) return false;
      services.showImpact(origin.map((v, i) => v + direction[i] * obstruction), null);
      return true;
    }

    return { setup, afterSpawn, update, queueShot, waypoint, hud, collide };
  };
})();
