// Minabin korttelit, toriväki ja droonin ensimmäisen persoonan asemalli.
(() => {
  'use strict';

  const { Mesh, randomFrom, tint } = window.FlightGeometry;
  const { crewShape } = window.CrewModels;

  function parkedCar(mesh, x, z, axis, paint) {
    const alongZ = axis === 'z';
    const box = (across, up, along, width, height, length, color, bevel) =>
      mesh.box(x + (alongZ ? across : along), up, z + (alongZ ? along : across),
        alongZ ? width : length, height, alongZ ? length : width, color, bevel);
    box(0, .66, 0, 1.86, .73, 4.05, paint, .18);
    box(0, 1.23, .14, 1.6, .60, 2.12, [.19, .29, .30], .18);
    box(0, 1.55, .14, 1.48, .10, 1.83, paint, .14);
    for (const side of [-1, 1]) {
      box(side * .63, .73, -2.02, .38, .18, .07, [.91, .86, .62], .03);
      box(side * .67, .72, 2.02, .30, .17, .07, [.72, .19, .12], .03);
      for (const end of [-1.25, 1.25]) {
        mesh.cylinder(x + (alongZ ? side * .88 : end), .38, z + (alongZ ? end : side * .88),
          .36, .20, [.13, .14, .14], alongZ ? 'x' : 'z', 10);
      }
    }
  }

  function minabMarket(level, colliders) {
    const mesh = new Mesh(colliders);
    const paving = new Mesh();
    paving.face([[-320, 0, -320], [-320, 0, 320], [320, 0, 320], [320, 0, -320]], [.65, .52, .35]);
    const random = randomFrom(375);
    const { minX, maxX, minZ, maxZ } = level.bounds;
    const t = 4, seam = .055, margin = 24;
    for (let z = minZ - margin; z < maxZ + margin; z += t) {
      for (let x = minX - margin; x < maxX + margin; x += t) {
        paving.face([[x, .01, z], [x, .01, z + t - seam], [x + t - seam, .01, z + t - seam], [x + t - seam, .01, z]],
          tint([.64, .58, .48], .93 + .14 * random()));
      }
    }
    const walls = [[.73, .58, .44], [.69, .50, .39], [.78, .68, .52], [.66, .55, .46]];
    const dark = [.24, .20, .17];
    level.buildings.forEach(([x, z, width, length, height], index) => {
      const wall = walls[index % walls.length];
      mesh.box(x, height / 2, z, width, height, length, wall, .38);
      mesh.box(x, height + .33, z, width + .28, .66, length + .28, tint(wall, .84), .42);
      // Torille näkyvillä julkisivuilla on ovia, säleikköjä ja värilliset katokset.
      const front = z < -8 ? 1 : -1;
      const faceZ = z + front * (length / 2 + .05);
      mesh.box(x + width * .19, 1.48, faceZ, 2.2, 2.96, .13, dark, .17);
      for (const column of [-.32, 0, .32]) {
        mesh.box(x + column * width, height * .64, faceZ, 1.48, 1.25, .16, [.31, .31, .26], .11);
        mesh.box(x + column * width, height * .64 - .69, faceZ + front * .14, 1.78, .13, .33, tint(wall, 1.13), .04);
      }
      if (index % 3 === 0) {
        mesh.box(x - width * .23, height + .61, z - .8, 2, .63, 2.3, [.44, .44, .39], .22);
      }
    });
    const shades = [[.20, .45, .45], [.68, .28, .18], [.72, .52, .22], [.37, .44, .33]];
    level.stalls.forEach(([x, z], index) => {
      const canopy = shades[index % shades.length];
      for (const dx of [-2.4, 2.4]) for (const dz of [-1.6, 1.6]) {
        mesh.box(x + dx, 1.50, z + dz, .16, 3, .16, [.34, .27, .19]);
      }
      mesh.box(x, 3.04, z, 5.3, .22, 3.9, canopy, .26, .93);
      for (const dx of [-1.65, 0, 1.65]) {
        mesh.box(x + dx, 3.15, z, .43, .04, 3.62, tint(canopy, 1.32));
      }
      mesh.box(x, .92, z, 4.65, .21, 1.55, [.44, .32, .20], .09);
      for (let i = 0; i < 3; i++) {
        const dx = (i - 1) * 1.27;
        mesh.box(x + dx, 1.14, z, .93, .26, .92, [.53, .42, .28], .08);
        paving.rock(x + dx, 1.25, z, .37, .28, .31, shades[(index + i + 1) % shades.length], random);
      }
    });
    level.tables.forEach(([x, z], index) => {
      const wood = [.46, .32, .21];
      mesh.box(x, .92, z, 3.8, .18, 1.5, wood, .05);
      for (const dx of [-1.52, 1.52]) {
        mesh.box(x + dx, .42, z, .15, .84, 1.12, wood);
      }
      for (let i = 0; i < 4; i++) {
        const px = x + (i - 1.5) * .83;
        if (index % 2) {
          mesh.cylinder(px, 1.22, z, .27, .42, shades[i], 'y', 9);
        } else {
          mesh.box(px, 1.11, z, .75, .2, .92, [.59, .43, .25]);
          for (const dz of [-.21, .19]) paving.rock(px, 1.25, z + dz, .25, .21, .20, shades[i], random);
        }
      }
    });
    level.cars.forEach(([x, z, axis], index) => parkedCar(mesh, x, z, axis, shades[index % shades.length]));
    return { mesh, paving };
  }

  function marketPerson(variant, pose = 'civilian') {
    const commander = pose === 'commander' || pose === 'aiming';
    const aiming = pose === 'aiming';
    const guard = pose === 'guard' || pose === 'calling';
    const colors = [[.46, .22, .30], [.32, .47, .39], [.66, .42, .21], [.25, .34, .48],
      [.56, .32, .26], [.44, .34, .55], [.32, .42, .29], [.25, .47, .49], [.58, .41, .32]];
    const mesh = new Mesh();
    const robe = commander ? [.92, .91, .86] : colors[variant];
    const scarf = commander ? [.99, .98, .93] : tint(colors[(variant + 3) % colors.length], .86);
    const skin = [.60, .40, .28], dark = [.17, .14, .12];
    const ring = (rx, rz) => [[0, rx, rz], [1, rx, rz]];
    const tunic = guard || (!commander && variant % 3 === 1);
    crewShape(mesh, [0, tunic ? .72 : .33, .02], [0, 1.50, 0],
      [[0, .28, .21], [.45, .23, .17], [.78, .24, .18], [.94, .29, .16], [1, .17, .13]], robe, 12);
    crewShape(mesh, [0, 1.45, -.015], [0, 1.88, -.045],
      [[0, .09, .09], [.31, .115, .108], [.67, .127, .116], [1, .097, .088]], skin, 12);
    if (guard) {
      mesh.box(0, 1.85, -.012, .29, .115, .26, dark, .035);
      mesh.box(0, 1.81, -.14, .26, .028, .16, dark, .025);
      mesh.box(0, .99, .01, .49, .08, .35, dark, .05);
    } else {
      crewShape(mesh, [0, 1.67, .008], [0, 1.94, -.009],
        [[0, .155, .14], [.62, .154, .138], [1, .10, .083]], scarf, 12);
    }
    for (const side of [-1, 1]) {
      if (!tunic) mesh.box(side * .13, 1.61, .016, .072, .28, .22, scarf, .028);
      mesh.box(side * .048, 1.71, -.156, .035, .019, .025, dark, .005);
      const raised = commander && side === 1;
      const phone = pose === 'calling' && side === 1;
      const hand = phone ? [.18, 1.69, -.08] :
        raised ? [.31, aiming ? 1.39 : .99, aiming ? -.55 : -.27] : [side * .35, .91, .011];
      crewShape(mesh, [side * .235, 1.42, 0], hand, [[0, .089, .096], [.64, .076, .071], [1, .06, .058]], robe, 9);
      mesh.box(...hand, .115, .13, .119, skin, .022);
      if (phone) mesh.box(.153, 1.73, -.085, .04, .18, .09, dark, .015);
      crewShape(mesh, [side * .115, .13, 0], [side * .115, tunic ? .79 : .44, .005], ring(.071, .071), tint(robe, .63), 8);
      if (raised) {
        mesh.box(hand[0], hand[1] + .065, hand[2] - .095, .115, .092, .30, [.078, .087, .083], .023);
        mesh.box(hand[0], hand[1], hand[2] + .01, .098, .165, .11, dark, .025);
      }
    }
    if (!tunic) mesh.box(.09, 1.48, .168, .18, .24, .072, scarf, .028);
    return mesh;
  }

  function playerShotgun() {
    const mesh = new Mesh();
    const dark = [.11, .13, .12];
    mesh.box(0, .04, .20, .24, .23, .44, [.30, .32, .27], .052);
    mesh.box(0, .15, .16, .37, .10, .28, dark, .039);
    mesh.cylinder(0, .023, -.38, .071, .90, dark, 'z', 10);
    mesh.box(0, -.048, -.26, .14, .12, .37, [.36, .27, .19], .023);
    return mesh;
  }

  window.MinabWorld = { minabMarket, marketPerson, playerShotgun };
})();
