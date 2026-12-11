// Panssaritehtävän täydennys ja omien osumien seuranta.
(() => {
  'use strict';

  const modes = window.FlightModes ??= {};

  modes['abadan-armor'] = (session, { updateFlight, createTank }) => {
    const { base } = session.assignment.level;
    function setup() {
      const missing = Math.max(0, session.assignment.quota - session.tanks.filter(tank => tank.destroyedAt === null).length);
      for (const station of session.assignment.reinforcements.slice(0, missing)) {
        session.tanks.push(createTank({ kind: 'tank', station, yaw: Math.atan2(base.x - station[0], station[1] - base.z) }, session.tanks.length));
      }
      session.objective = session.assignment.createObjective(session.tanks, session.playerHits, session.assignment.quota);
      session.objective.update(session.playerHits);
      session.allies = [];
      session.nextAlly = Infinity;
    }
    function hud() {
      return {
        statusLabel: 'Omat tankkituhoamiset', status: session.objective.personalKills + ' / ' + session.assignment.quota,
        remainingLabel: 'Tankkeja', remaining: String(session.objective.remaining), waypointLabel: 'TANKKI'
      };
    }

    return { setup, hud, update(dt) { updateFlight(dt); session.objective.update(session.playerHits); } };
  };
})();
