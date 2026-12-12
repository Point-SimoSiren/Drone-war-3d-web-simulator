// Minabin korttelit, varastohalli, toriväki ja kattovartija.
(() => {
  'use strict';

  const { Mesh, randomFrom, tint } = window.FlightGeometry;
  const { crewShape } = window.CrewModels;

  function buildWarehouse(mesh, warehouse) {
    const { x, z, width, depth, height, doorWidth, doorHeight } = warehouse;
    const front = warehouse.entrance.z, wing = (width - doorWidth) / 2;
    const steel = [.22, .39, .42], ribs = [.33, .50, .51], trim = [.85, .58, .22];
    mesh.box(x, height / 2, z - depth / 2, width, height, .5, steel);
    for (const side of [-1, 1]) {
      mesh.box(x + side * width / 2, height / 2, z, .5, height, depth, steel);
      mesh.box(x + side * (doorWidth + wing) / 2, height / 2, front, wing, height, .5, steel);
      mesh.box(x + side * (doorWidth / 2 + .12), doorHeight / 2, front + .26, .24, doorHeight, .25, trim);
    }
    mesh.box(x, (height + doorHeight) / 2, front, doorWidth, height - doorHeight, .5, steel);
    mesh.box(x, doorHeight + .24, front + .4, doorWidth + .8, .48, .8, trim, .09);
    mesh.box(x, height, z, width + .9, .55, depth + 1, [.30, .32, .32]);
    mesh.face([[x-width/2,.025,front], [x+width/2,.025,front],
      [x+width/2,.025,front-depth], [x-width/2,.025,front-depth]], [.51, .51, .46]);
    for (let dx = -width / 2 + 1; dx < width / 2; dx += 1.5) {
      const base = Math.abs(dx) < doorWidth / 2 + .3 ? doorHeight + .5 : 0;
      mesh.box(x + dx, (height + base) / 2, front + .25, .10, height - base, .12, ribs);
    }
    for (const dx of [-8, -4, 0, 4, 8]) {
      mesh.box(x + dx, 12, front + .37, 3.2, 1.65, .12, [.56, .71, .72], .07);
      mesh.box(x + dx, 12, front + .46, .10, 1.7, .07, ribs);
    }
    // Lastausoven valo ja sisäkaton valaisimet erottavat sisäänkäynnin kujasta.
    mesh.box(x, doorHeight + .02, front + .5, doorWidth * .78, .12, .17, [1, .87, .55]);
    for (const dz of [-5, 2, 7]) {
      mesh.box(x, height - .65, z + dz, width, .7, .38, ribs);
      mesh.box(x, height - 1.1, z + dz, 5, .15, .55, [1, .92, .74]);
    }
    for (const [dx, dz, w, h] of [[5, 0, 6, 3.7], [-8, -4, 4, 2.4], [-8, 3, 4, 4.5], [8, -7, 3, 2]]) {
      mesh.box(x + dx, h / 2, z + dz, w, h, 2.4, [.55, .40, .25], .06);
      for (const strap of [-.3, .3]) mesh.box(x + dx + w * strap, h / 2, z + dz, .13, h + .05, 2.45, [.32, .32, .25]);
      mesh.box(x + dx - w * .18, h * .72, z + dz + 1.21, .5, .28, .035, [.77, .70, .52]);
    }
    // Takaseinän tavarahylly ja varastohallin sisäpuoliset tukipilarit.
    const rackZ = z - depth / 2 + 1.6;
    for (const dx of [-8, -4, 0, 4]) {
      mesh.box(x + dx, 3.1, rackZ + .65, .16, 6.2, .18, trim);
    }
    for (const shelf of [.4, 2.65, 4.9]) {
      mesh.box(x - 2, shelf, rackZ, 12.4, .18, 1.7, ribs);
      for (const dx of [-6.9, -5.3, -2.6, .7, 2.2]) {
        mesh.box(x + dx, shelf + .64, rackZ, 1.3, 1.1, 1.2, [.66, .53, .36], .04);
        mesh.box(x + dx, shelf + .65, rackZ + .61, .14, 1.1, .025, [.78, .65, .43]);
      }
    }
    for (const side of [-1, 1]) {
      for (const dz of [-7, 0, 7]) mesh.box(x + side * (width / 2 - .35), height / 2, z + dz, .34, height, .5, ribs);
    }
  }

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
    buildWarehouse(mesh, level.warehouse);
    return { mesh, paving };
  }

  function marketPerson(variant, pose = 'civilian') {
    const guard = pose === 'guard' || pose === 'calling';
    const colors = [[.46, .22, .30], [.32, .47, .39], [.66, .42, .21], [.25, .34, .48],
      [.56, .32, .26], [.44, .34, .55], [.32, .42, .29], [.25, .47, .49], [.58, .41, .32]];
    const mesh = new Mesh();
    const robe = colors[variant];
    const scarf = tint(colors[(variant + 3) % colors.length], .86);
    const skin = [.60, .40, .28], dark = [.17, .14, .12];
    const ring = (rx, rz) => [[0, rx, rz], [1, rx, rz]];
    const tunic = guard || variant % 3 === 1;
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
      const phone = pose === 'calling' && side === 1;
      const hand = phone ? [.18, 1.69, -.08] : [side * .35, .91, .011];
      crewShape(mesh, [side * .235, 1.42, 0], hand, [[0, .089, .096], [.64, .076, .071], [1, .06, .058]], robe, 9);
      mesh.box(...hand, .115, .13, .119, skin, .022);
      if (phone) mesh.box(.153, 1.73, -.085, .04, .18, .09, dark, .015);
      crewShape(mesh, [side * .115, .13, 0], [side * .115, tunic ? .79 : .44, .005], ring(.071, .071), tint(robe, .63), 8);
    }
    if (!tunic) mesh.box(.09, 1.48, .168, .18, .24, .072, scarf, .028);
    return mesh;
  }

  window.MinabWorld = { minabMarket, marketPerson };
})();
