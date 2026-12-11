// Maayksikön eteneminen reitillä ja reittien osumattomana pitäminen.
(() => {
  'use strict';

  // Kentän somistus jättää käsin laaditun kulkureitin levyisen käytävän vapaaksi.
  function nearPath(path, x, z, radius) {
    return path.slice(1).some(([bx, bz], i) => {
      const [ax, az] = path[i];
      const dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(x - ax - t * dx, z - az - t * dz) <= radius;
    });
  }

  // Reitti luetaan alkupisteestä peliajan perusteella. Tauko ja ruudunpäivitysnopeus
  // eivät muuta kuljettua matkaa. Reservillä on pelkkä asemapiste ja katsesuunta.
  function positionGround(unit, time, surfaceHeight) {
    const order = unit.order;
    unit.moving = false;
    if (!order.path) {
      [unit.x, unit.z] = order.station;
      unit.yaw = order.yaw;
    } else {
      let distance = Math.max(0, time - order.start) * order.speed;
      for (let i = 1; i < order.path.length; i++) {
        const [ax, az] = order.path[i - 1], [bx, bz] = order.path[i];
        const dx = bx - ax, dz = bz - az;
        const length = Math.hypot(dx, dz);
        if (distance < length || i === order.path.length - 1) {
          const fraction = Math.min(1, distance / length);
          unit.x = ax + fraction * dx;
          unit.z = az + fraction * dz;
          unit.yaw = Math.atan2(dx, -dz);
          unit.arrived = fraction === 1;
          unit.moving = time >= order.start && !unit.arrived;
          break;
        }
        distance -= length;
      }
    }
    unit.y = surfaceHeight(unit.x, unit.z);
  }

  window.GroundPaths = { nearPath, positionGround };
})();
