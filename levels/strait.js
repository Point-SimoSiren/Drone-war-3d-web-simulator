// Merikentän koordinaatit. Vedenpinta on korkeudella 0.
(() => {
  'use strict';

  const mountains = [
    [-145, 30, 104, 151, 110], [-152, -125, 111, 158, 148], [-176, -273, 134, 168, 179],
    [-135, -419, 97, 158, 133], [-185, -564, 140, 180, 193], [-177, -733, 136, 182, 152],
    [158, 38, 116, 158, 122], [163, -111, 118, 148, 157], [99, -129, 83, 88, 125], [143, -257, 99, 164, 151],
    [174, -410, 132, 179, 185], [152, -572, 116, 165, 162], [185, -730, 143, 180, 189]
  ];
  const smooth = (start, end, value) => {
    const t = Math.min(1, Math.max(0, (value - start) / (end - start)));
    return t * t * (3 - 2 * t);
  };
  const channelCenter = z => -19 * smooth(55, 134, -z) + 112 * smooth(132, 304, -z);

  function channelPoint(z, offset = 0) {
    const yaw = Math.atan2(channelCenter(z - 4) - channelCenter(z + 4), 8);
    return { x: channelCenter(z) + offset, z, yaw };
  }

  function terrainHeight(x, z) {
    x -= channelCenter(z);
    let ridge = 0;
    for (const [cx, cz, width, length, height] of mountains) {
      const falloff = Math.max(0, 1 - Math.hypot((x - cx) / width, (z - cz) / length));
      ridge += height * falloff ** 1.35;
    }
    const texture = .91 + .14 * Math.sin(x * .075 + z * .093) + .09 * Math.cos(z * .142 - x * .088);
    const beach = 16 * smooth(68, 109, z) * (1 - smooth(-15, 47, x));
    return -12 + ridge * texture + beach + .35 * Math.sin(x * .117 + z * .104);
  }

  window.StraitLevel = {
    scene: 'sea',
    location: 'Vuoristosalmi',
    bounds: { minX: -230, maxX: 320, minZ: -1280, maxZ: 162, ceiling: 195 },
    terrainHeight, channelPoint,
    launch: { x: -11, z: 131, clearance: 3.25, pitch: 0 },
    truck: { x: -14, z: 113 },
    crates: [[-7, 112], [-5.4, 111.8], [-6.6, 109.7], [-8.2, 110]],
    crew: [[-7.5, 116], [-6, 112.3], [-8.5, 107]],
    waypoints: [-66, -130, -188, -240, -282].map(z => ({ ...channelPoint(z), y: 0 })),
    warship: channelPoint(-331),
    submarine: { x: 154, z: -1040, yaw: 0 },
    tankers: [{ offset: -20, z: -225 }, { offset: 20, z: -172 }],
    formation: [[-2, .15, -11.3], [2.5, .95, -13.6], [-4.3, 2.75, -24.5], [3.6, 2.8, -23.7], [-.2, 3.3, -20.2]],
    strikeView: { x: 52, y: 43, z: -231 }
  };
})();
