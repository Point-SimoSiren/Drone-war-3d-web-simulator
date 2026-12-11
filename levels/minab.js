// Kuvitteellisen Minabin torikentän kulkureitit ja rakennusten paikat.
(() => {
  'use strict';

  const exits = {
    west: [[-25, 4], [-45, 4], [-69, 3]],
    east: [[26, 4], [46, 4], [68, 6]],
    north: [[0, -31], [2, -48], [5, -74]],
    south: [[3, 21], [4, 37], [7, 72]]
  };
  const people = [
    [-14, -15, 'west'], [-9, -9, 'west'], [-18, 1, 'west'], [-14, 8, 'west'],
    [13, -17, 'east'], [12, -6, 'east'], [17, 0, 'east'], [9, 8, 'east'],
    [-13, -24, 'north'], [-5, -19, 'north'], [4, -17, 'north'], [15, -24, 'north'],
    [-12, 14, 'south'], [-2, 10, 'south'], [8, 15, 'south'], [13, 19, 'south'],
    [-5, 1, 'west'], [5, -8, 'east']
  ];
  const crowd = people.map(([x, z, exit], index) => {
    const lane = (index % 4 - 1.5) * 1.25;
    const path = exits[exit].map(([px, pz]) => exit === 'west' || exit === 'east' ? [px, pz + lane] : [px + lane, pz]);
    return { start: (index % 5) * .13, speed: 5.2 + (index % 4) * .43, path: [[x, z], ...path] };
  });

  // Säilytä torin lähikorttelit ja jatka katuverkkoa niiden ympäri.
  const outerBlocks = [];
  const columns = [-147, -121, -95, -69, -43, -17, 17, 43, 69, 95, 121, 147];
  const rows = [-151, -124, -97, -70, -43, -16, 11, 38, 65, 92, 119, 146];
  for (const [row, z] of rows.entries()) {
    for (const [column, x] of columns.entries()) {
      if (Math.abs(x) < 85 && z > -90 && z < 88) continue;
      const variant = row * 5 + column * 7;
      outerBlocks.push([x, z, 17 + variant % 6, 16 + (row * 3 + column) % 7, 7 + (row * 4 + column * 3) % 7]);
    }
  }

  window.MinabLevel = {
    scene: 'town',
    location: 'Minab',
    bounds: { minX: -164, maxX: 164, minZ: -168, maxZ: 164, ceiling: 34 },
    launch: { x: 0, z: 111, clearance: 3.8, yaw: 0, pitch: 0 },
    roofline: 7,
    alertDelay: 1.2,
    market: { x: 0, z: -6, y: 0, minX: -27, maxX: 27, minZ: -36, maxZ: 25 },
    buildings: [
      [-39, 20, 20, 17, 8], [-40, -18, 19, 20, 10], [-42, -39, 20, 15, 8],
      [40, 20, 20, 18, 11], [40, -17, 20, 19, 9], [42, -39, 20, 15, 12],
      [-17, -47, 21, 12, 9], [19, -48, 23, 12, 10],
      [-19, 38, 21, 15, 8], [19, 38, 20, 15, 9],
      [-66, -22, 19, 24, 11], [66, -18, 19, 22, 10], [-64, 21, 17, 20, 7], [65, 27, 24, 23, 11],
      [-21, -71, 23, 15, 12], [23, -73, 21, 15, 13], [-20, 65, 26, 16, 8], [24, 66, 23, 18, 8],
      ...outerBlocks
    ],
    stalls: [[-22, -27], [-22, -16], [-22, 16], [22, -27], [22, -15], [21, 15]],
    crowd,
    commander: { start: .45, speed: 3.0, path: [[9, -12], [12, -18], [9, -24]] }
  };
})();
