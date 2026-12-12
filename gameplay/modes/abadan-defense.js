// Tukikohdan puolustuksen yksiköt ja tilannekuva.
(() => {
  'use strict';

  const modes = window.FlightModes ??= {};

  modes['abadan-defense'] = (session, { updateFlight, createTank, createHostile }) => {
    function setup() {
      const mission = session.assignment;
      session.tanks = mission.ground.filter(order => order.kind === 'tank').map(createTank);
      const soldiers = mission.ground.filter(order => order.kind === 'crew').map(order => ({ kind: 'crew', order }));
      const drones = mission.dronePatrols.map(route => ({ kind: 'drone', route }));
      session.hostiles = [...soldiers, ...drones].map(createHostile);
      session.objective = mission.createObjective([...session.tanks, ...session.hostiles.filter(actor => actor.order)]);
    }
    function hud() {
      return {
        statusLabel: 'Tukikohta', status: session.objective.strength + ' / ' + session.assignment.strength,
        remainingLabel: 'Hyökkääjiä', remaining: String(session.objective.remaining), waypointLabel: 'HYÖKKÄÄJÄ'
      };
    }

    // Etäisyys osumapisteestä kääntyneen rungon reunaan. Pelkkä ohilento ei laukaise osumaa.
    function nearbyTanks([x, y, z]) {
      const { hullHalfWidth, hullHalfLength, turretBaseY } = window.TankModels.tankModel;
      return session.tanks.filter(tank => {
        if (tank.destroyedAt !== null) return false;
        const dx = x - tank.x, dz = z - tank.z;
        const c = Math.cos(tank.yaw), s = Math.sin(tank.yaw);
        const across = Math.abs(dx * c + dz * s) - hullHalfWidth;
        const along = Math.abs(dz * c - dx * s) - hullHalfLength;
        const above = Math.max(tank.y - y, y - tank.y - turretBaseY);
        return Math.hypot(Math.max(0, across), Math.max(0, along), Math.max(0, above)) <= session.assignment.tankImpactMargin;
      });
    }

    return { setup, hud, nearbyTanks, update(dt) { updateFlight(dt); session.objective.update(session.playerHits); } };
  };
})();
