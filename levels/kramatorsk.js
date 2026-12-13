// Kuvitteellinen tehdasalue Kramatorskin ulkopuolella.
(() => {
  'use strict';

  const rows = [-198, -602, -758];
  const spacing = 12;
  const connections = [-48, 36];

  function bend(column, row) {
    return 3.4 * Math.sin(column * .89 + row) + 2.2 * Math.cos(column * 1.68 + row);
  }

  function trenchZ(x, row) {
    const column = Math.floor(x / spacing);
    const t = x / spacing - column;
    return rows[row] + bend(column, row) * (1 - t) + bend(column + 1, row) * t;
  }

  // Maaston siluetti, piirto ja hahmojen jalkojen korkeudet käyttävät samaa poikkileikkausta.
  function groundProfile(x) {
    const points = [[rows[2] - 1200, 0]];
    const sideDistance = Math.min(...connections.map(cx => Math.abs(x - cx)));
    const crossing = Math.max(0, Math.min(1, (4 - sideDistance) / 2));
    for (let row = rows.length - 1; row >= 0; row--) {
      const z = trenchZ(x, row);
      const depth = Math.max(0, Math.min(1, (110 - Math.abs(x)) / 12));
      for (const [offset, height] of [[-5, 0], [-3, .65], [-1.6, -1.35], [1.6, -1.35], [3, .65], [5, 0]]) {
        const junction = (row === 2 && offset > 0) || (row === 1 && offset < 0);
        const y = junction ? height + (-1.35 - height) * crossing : height;
        points.push([z + offset, y * depth]);
      }
    }
    points.push([1200, 0]);
    return points;
  }

  const friendlyStation = x => ({ x, y: -1.35, z: trenchZ(x, 0) });

  window.FactoryLevel = {
    location: 'Kramatorsk, Ukraina', scene: 'factory',
    bounds: { minX: -136, maxX: 136, minZ: rows[2] - 58, maxZ: 148, ceiling: 94 },
    launch: { x: 24, z: 98, clearance: 4, yaw: -.45, pitch: -.04 },
    landing: Array.from({ length: 9 }, (_, i) => ({
      x: -14 + i * 4.1, z: 100 + (i % 3) * 3.2
    })),
    sites: [-47, 42, -6].map(friendlyStation),
    courierSites: [71, -78].map(friendlyStation),
    rows, spacing, connections, trenchZ, groundProfile,
    terrainHeight(x, z) {
      if (Math.abs(x) > 120 || z < rows[2] - 12 || z > rows[0] + 12) return 0;
      const points = groundProfile(x);
      for (let i = 1; i < points.length; i++) {
        const [end, high] = points[i];
        if (z > end) continue;
        const [start, low] = points[i - 1];
        return low + (high - low) * (z - start) / (end - start);
      }
      return 0;
    }
  };
})();
