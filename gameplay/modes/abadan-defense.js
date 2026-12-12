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

    return { setup, hud, update(dt) { updateFlight(dt); session.objective.update(session.playerHits); } };
  };
})();
