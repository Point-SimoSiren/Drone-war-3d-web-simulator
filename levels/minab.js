// Kuvitteellisen Minabin torikentän kulkureitit ja rakennusten paikat.
(() => {
  'use strict';

  const crowd = [];
  function addPedestrian(path) {
    const index = crowd.length;
    crowd.push({ start: (index % 5) * .10, speed: 4.7 + (index % 4) * .43, path });
  }
  // Poikittainen keskikäytävä ja torin pohjois- ja eteläpäät jäävät kulkuteiksi.
  for (const x of [-31, -21, -8, 8, 21, 31]) {
    for (const z of [-23, -7, 7, 18]) {
      const lane = (crowd.length % 4) * .9;
      addPedestrian([[x, z], [x, lane], [Math.sign(x) * 78, lane]]);
    }
  }
  for (const z of [-35, -20, -4, 19, 27]) {
    for (const x of [-17, -10, 10, 17]) {
      const lane = (crowd.length % 4 - 1.5) * 1.4;
      addPedestrian([[x, z], [lane, z], [lane, Math.sign(z) * 77]]);
    }
  }

  const streetRoutes = [
    [[134, 139], [134, 105], [110, 105]], [[115, 132], [82, 132], [82, 111]],
    [[85, 105], [55, 105], [55, 82]], [[55.6, 91], [55.6, 78.5], [26, 78.5]],
    [[24, 78.4], [1, 78.4], [1, 54]], [[3, 50], [3, 76], [-13, 79]],
    [[-54, 53], [-80, 53], [-80, 73]], [[-108, 12], [-108, -2], [-131, -2]],
    [[80, -34], [80, -55], [107, -55]], [[1, -64], [1, -84], [-25, -84]]
  ];
  for (const route of streetRoutes) {
    for (const offset of [-1, 1]) {
      addPedestrian(route.map(([x, z]) => [x + offset, z + offset]));
    }
  }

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

  const guardBuilding = [46, 20, 20, 18, 11];
  const warehouse = {
    x: 19, z: -52, width: 24, depth: 20, height: 17, doorWidth: 8, doorHeight: 6.5,
    contains({ x, y, z }) {
      return Math.abs(x - this.x) < this.width / 2 - .45 && Math.abs(z - this.z) < this.depth / 2 - .45 &&
        y >= 0 && y < this.height - .3;
    }
  };
  warehouse.entrance = { x: warehouse.x, y: 0, z: warehouse.z + warehouse.depth / 2 };
  window.MinabLevel = {
    scene: 'town',
    location: 'Minab',
    bounds: { minX: -164, maxX: 164, minZ: -168, maxZ: 164, ceiling: 34 },
    launch: { x: 134, z: 159, clearance: 3.8, yaw: 0, pitch: 0 },
    roofline: 7,
    alertDelay: 5,
    scareRadius: 16,
    market: { x: 0, z: -6, y: 0, minX: -33, maxX: 33, minZ: -40, maxZ: 29 },
    buildings: [
      [-45, 20, 20, 17, 8], [-46, -18, 19, 20, 10], [-46, -39, 20, 15, 8],
      guardBuilding, [46, -17, 20, 19, 9], [46, -39, 20, 15, 12],
      [-17, -51, 21, 12, 9],
      [-19, 43, 21, 15, 8], [19, 43, 20, 15, 9],
      [-66, -22, 19, 24, 11], [66, -18, 19, 22, 10], [-64, 21, 17, 20, 7], [65, 27, 24, 23, 11],
      [-21, -71, 23, 15, 12], [23, -73, 21, 15, 13], [-20, 65, 26, 16, 8], [24, 66, 23, 18, 8],
      ...outerBlocks
    ],
    stalls: [[-26, -29], [-15, -29], [15, -29], [26, -29], [-26, -13], [26, -13],
      [-26, 12], [-15, 12], [15, 12], [26, 12]],
    tables: [[-15, -12], [15, -12], [-26, 23], [26, 23]],
    // Pysäköityjen autojen pitkä sivu seuraa katua.
    cars: [[132, 151, 'z'], [121, 135, 'x'], [82, 86, 'z'], [69, 102, 'x'],
      [41, 74, 'x'], [-4.7, 66, 'z'], [-36, 55, 'x'], [-109, -16, 'z'], [69, -56, 'x']],
    roofGuard: { x: guardBuilding[0] - 3, y: guardBuilding[4] + .66, z: guardBuilding[1] + 6, yaw: Math.PI },
    warehouse,
    crowd,
    commander: { start: 0, speed: 4.1, path: [[9, -12], [9, -22], [-7, -22], [-7, 4], [9, 4], [9, -12]] }
  };
})();
