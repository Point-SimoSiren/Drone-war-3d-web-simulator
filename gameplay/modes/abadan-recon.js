// Tiedustelu, tunnistaminen ja varaston loppukohtaus.
(() => {
  'use strict';

  const modes = window.FlightModes ??= {};

  modes['abadan-recon'] = (session, services) => {
    const { reconSites, depot, command, searchArea, reducedMotion, random, explosion, particle, notice, clearInput, createHostile, updateFlight } = services;
    const { TAU, dot, cameraAxes } = window.FlightGeometry;
    const { base, reconArea } = session.assignment.level;

    function setup() {
      session.objective = session.assignment.createObjective(reconSites);
      for (const station of session.assignment.guards ?? []) {
        const [x, z] = station;
        const order = { station, yaw: Math.atan2(base.x - x, z - base.z) };
        session.hostiles.push(createHostile({ kind: 'crew', order, guard: true }, session.hostiles.length));
      }
      session.allies = [];
    }

    function reconTarget() {
      if (session.respawnAt !== Infinity) return null;
      const origin = [session.camera.x, session.camera.y, session.camera.z];
      const forward = cameraAxes(session.camera).forward;
      let bestAlignment = .985;
      let target = null;
      for (const site of reconSites) {
        if (session.objective.located.has(site)) continue;
        const offset = [site.x - session.camera.x, site.y + 3.5 - session.camera.y, site.z - session.camera.z];
        const distance = Math.hypot(...offset);
        if (distance < 1 || distance > 105) continue;
        const direction = offset.map(value => value / distance);
        const alignment = dot(direction, forward);
        if (alignment <= bestAlignment || session.renderer.worldImpact(origin, direction, distance, site) !== Infinity) continue;
        bestAlignment = alignment;
        target = site;
      }
      return target;
    }

    function startStrikeView() {
      const { x, y, z } = reconArea.view;
      const dx = (command.x + depot.x) / 2 - x;
      const dz = (command.z + depot.z) / 2 - z;
      const dy = (command.y + depot.y) / 2 + 11 - y;
      session.camera = { x, y, z, yaw: Math.atan2(dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), vx: 0, vy: 0, vz: 0 };
      session.shots = [];
      session.damageUntil = 0;
      clearInput();
      notice('Kohteet tunnistettu · Omien joukkojen ohjus matkalla', 2.8);
    }

    function destroyReconSite(site, scale) {
      site.destroyedAt = session.time;
      explosion(site.x, site.y + 3, site.z, scale);
      const flash = reducedMotion.matches ? .4 : .82;
      particle(site.x, site.y + 5, site.z, 0, 7, 0, [1, .77, .39], 8 * scale, .67, 1, 1.65, flash);
      for (let i = 0; i < 14; i++) {
        const angle = random(0, TAU);
        const speed = random(.7, 4.2);
        particle(site.x + 5 * Math.sin(angle), site.y + 2, site.z + 5 * Math.cos(angle),
          Math.sin(angle) * speed, random(3, 10), Math.cos(angle) * speed,
          [.30, .27, .23], random(8, 15), random(3.9, 6), 0, 1.7, .82);
      }
    }

    function updateRecon(dt) {
      const target = session.objective.launchAt === null ? reconTarget() : null;
      const located = session.objective.located.size;
      session.objective.update(session.time, dt, target);
      if (session.objective.located.size > located) {
        if (session.objective.launchAt !== null) startStrikeView();
        else notice(target.name + ' tunnistettu · Etsi toinen rakennus', 3.4);
      }
      if (session.objective.launchAt === null) return;
      if (session.time < session.objective.impactAt) {
        // Ohjus on ennalta animoitu tehoste. Se katoaa varaston mallin kohdalla.
        const remaining = (session.objective.impactAt - session.time) / (session.objective.impactAt - session.objective.launchAt);
        const x = depot.x - 20 * remaining;
        const y = depot.y + 4 + 86 * remaining;
        const z = depot.z + 35 * remaining;
        particle(x, y, z, 0, 0, 0, [1, .82, .42], 2.8, .14, 1, .18, .95);
        particle(x - .4, y + 1.6, z + .6, 0, 1.8, 0, [.69, .66, .56], 2.2, 1.25, 0, 2.3, .64);
      } else if (depot.destroyedAt === null) {
        destroyReconSite(depot, 4.1);
        notice('Osuma ammusvarastoon', 1.3);
      }
      if (session.time >= session.objective.impactAt + .62 && command.destroyedAt === null) {
        destroyReconSite(command, 3.2);
        notice('Ketjuräjähdys · Komentokeskus ja ammusvarasto tuhottu', 4.2);
      }
    }

    function hud() {
      const searching = session.objective.launchAt === null;
      return {
        statusLabel: 'Tunnistettu', status: session.objective.located.size + ' / ' + reconSites.length,
        remainingLabel: 'Vaihe', remaining: depot.destroyedAt !== null ? 'Osuma' : searching ? 'Etsintä' : 'Ohjus matkalla',
        waypointLabel: searching ? 'ETSINTÄALUE' : 'ISKUKOHDE'
      };
    }

    return {
      setup, hud, waypoint: () => session.objective.launchAt === null ? searchArea : depot,
      update(dt) {
        if (session.objective.launchAt === null) updateFlight(dt);
        updateRecon(dt);
      }
    };
  };
})();
