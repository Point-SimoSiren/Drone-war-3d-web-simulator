// Abadanin panssarivaunujen, miehistön ja partiodroonien alkuasemat ja liike.
(() => {
  'use strict';

  function createAbadanActors(session) {
    const { surfaceHeight } = window.AbadanWorld;
    const { positionGround } = window.GroundPaths;
    function positionHostile(actor) {
      if (actor.order) {
        positionGround(actor, session.time, surfaceHeight);
        actor.pitch = 1;
        return;
      }
      const [centerX, centerZ, radiusX, radiusZ, clearance, rate] = actor.route;
      const angle = actor.origin + session.time * rate;
      actor.x = centerX + radiusX * Math.cos(angle);
      actor.z = centerZ + radiusZ * Math.sin(angle);
      actor.y = session.renderer.surfaceHeight(actor.x, actor.z) + clearance;
      actor.y += 1.5 * Math.sin(angle * 2);
      actor.yaw = Math.atan2(-radiusX * Math.sin(angle), -radiusZ * Math.cos(angle));
      actor.pitch = 0;
    }

    function createTank(order, index) {
      const tank = {
        order, index, destroyedAt: null, detachedTracks: 0, debris: [], turretPitch: 0,
        nextDust: session.time + index * .026, nextSmoke: 0, nextShot: session.time + 1.4 + (index % 4) * .5
      };
      positionGround(tank, session.time, surfaceHeight);
      tank.turret = tank.yaw;
      return tank;
    }

    function createHostile(unit, index) {
      const actor = { ...unit, index, origin: .58 + index * 1.84, destroyedAt: null,
        nextShot: session.time + 1 + (index % 4) * .45, roundsLeft: 0 };
      positionHostile(actor);
      return actor;
    }

    return { positionHostile, createTank, createHostile };
  }
  window.createAbadanActors = createAbadanActors;
})();
