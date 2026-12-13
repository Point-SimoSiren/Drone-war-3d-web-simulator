// Vuoristosalmen meri, lähtöpaikka, alukset ja kääntyvä tykki.
(() => {
  'use strict';

  const { Mesh, cameraAxes, cross } = window.FlightGeometry;

  const { groundHeight } = window.FlightHeightfield;

  const warshipGunModel = { mountY: 6.2, mountZ: 17.5, pivotY: 1.04, length: 4.65, spacing: .61 };

  function warshipGunPose(ship, gun) {
    const deck = cameraAxes(ship);
    const { mountY, mountZ, pivotY } = warshipGunModel;
    const mount = [ship.x, ship.y, ship.z].map((value, axis) =>
      value + deck.up[axis] * mountY - deck.forward[axis] * mountZ);
    const pivot = mount.map((value, axis) => value + deck.up[axis] * pivotY);
    const sine = Math.sin(gun.yaw), cosine = Math.cos(gun.yaw);
    const right = deck.right.map((value, axis) => value * cosine - deck.forward[axis] * sine);
    const forward = deck.forward.map((value, axis) => value * cosine + deck.right[axis] * sine);
    const pitchSine = Math.sin(gun.pitch), pitchCosine = Math.cos(gun.pitch);
    const lifted = forward.map((value, axis) => value * pitchCosine + deck.up[axis] * pitchSine);
    return {
      mount: { position: mount, forward, right, up: deck.up },
      barrels: { position: pivot, forward: lifted, right, up: cross(right, lifted) }
    };
  }

  const seaColor = [.12, .36, .44];

  function seaWater() {
    const mesh = new Mesh();
    mesh.face([[-1800, 0, -2650], [-1800, 0, 1600], [1800, 0, 1600], [1800, 0, -2650]], seaColor);
    return mesh;
  }

  function submarine() {
    const mesh = new Mesh();
    const hull = [.12, .17, .18], upper = [.19, .23, .23];
    mesh.cylinder(0, 0, 0, 4.2, 35, hull, 'z', 24);
    mesh.box(0, 1.0, -16.8, 7.8, 4.5, 6, hull, 2.4);
    mesh.box(0, 1, 17, 7.2, 4, 5, hull, 1.7);
    mesh.box(0, 4, -1.5, 3.4, 4.3, 7, upper, .6);
    mesh.cylinder(.5, 7, -2, .14, 3, hull, 'y', 10);
    for (const side of [-1, 1]) mesh.box(side * 4.2, 0, 13, 3.5, .42, 3.6, hull, .2);
    return mesh;
  }

  function submarineShadow() {
    const mesh = new Mesh();
    mesh.face([[0, .04, -22], [-3.6, .04, -17], [-4.3, .04, -10], [-4.3, .04, 13],
      [-3, .04, 18], [0, .04, 21], [3, .04, 18], [4.3, .04, 13],
      [4.3, .04, -10], [3.6, .04, -17]], seaColor);
    return mesh;
  }

  function shoreCamp(level, samples, colliders) {
    const mesh = new Mesh(colliders);
    const { x, z } = level.truck;
    const y = groundHeight(x, z, samples);
    const olive = [.31, .38, .25], canvas = [.46, .46, .32], glass = [.13, .24, .26];
    mesh.box(x, y + 1.12, z, 2.7, .54, 7.3, [.20, .22, .16], .26);
    mesh.box(x, y + 2.08, z - 2.18, 2.8, 1.9, 2.5, olive, .23, .89);
    mesh.box(x, y + 2.52, z - 3.37, 2.2, .70, .12, glass, .09);
    mesh.box(x, y + 2.32, z + 1.08, 2.82, 2.05, 4.55, canvas, .35, .89);
    mesh.box(x, y + 1.07, z - 3.58, 2.7, .31, .24, [.20, .22, .16]);
    for (const side of [-1, 1]) {
      mesh.box(x + side * .99, y + 1.47, z - 3.62, .32, .25, .12, [.78, .77, .57], .04);
      mesh.box(x + side * 1.33, y + 2.52, z - 2.35, .09, .61, 1.16, glass, .035);
      for (const axle of [-2.32, 1.64, 2.75]) {
        mesh.cylinder(x + side * 1.33, y + .63, z + axle, .62, .46, [.13, .15, .12], 'x', 12);
        mesh.cylinder(x + side * 1.59, y + .63, z + axle, .27, .05, olive, 'x', 10);
      }
    }
    level.crates.forEach(([cx, cz], index) => {
      const cy = groundHeight(cx, cz, samples);
      const height = index % 2 ? .56 : .83;
      mesh.box(cx, cy + height / 2, cz, 1.21, height, .81, [.56, .47, .30], .06);
      for (const strap of [-.38, .38]) {
        mesh.box(cx + strap, cy + height + .014, cz, .095, .03, .84, olive);
      }
    });
    return mesh;
  }

  function seaVessel(tanker, colliders) {
    const mesh = new Mesh(colliders);
    const beam = tanker ? 8.6 : 6.7;
    const bow = tanker ? -28 : -32;
    const stern = tanker ? 27 : 29;
    const deck = tanker ? 4.5 : 4.2;
    const hull = tanker ? [.51, .20, .15] : [.32, .38, .40];
    const deckPaint = tanker ? [.27, .43, .35] : [.41, .47, .47];
    const superstructure = tanker ? [.77, .76, .64] : [.44, .51, .52];
    const glass = [.10, .22, .26];
    const outline = [[0, bow], [beam * .81, bow + 9], [beam, bow + 17], [beam, stern - 4],
      [beam * .76, stern], [-beam * .76, stern], [-beam, stern - 4], [-beam, bow + 17], [-beam * .81, bow + 9]];
    const ring = (y, width, length) => outline.map(([x, z]) => [x * width, y, z * length]);
    const bottom = ring(-3, .73, .90);
    const waterline = ring(.25, .92, .97);
    const top = ring(deck, 1, 1);
    const start = mesh.data.length;
    for (let i = 0; i < top.length; i++) {
      const next = (i + 1) % top.length;
      mesh.face([bottom[i], waterline[i], waterline[next], bottom[next]], [.28, .18, .16], [0, -1, 0]);
      mesh.face([waterline[i], top[i], top[next], waterline[next]], hull, [0, 2, 0]);
    }
    mesh.face(top, deckPaint, [0, 1, 0]);
    mesh.face(bottom, [.23, .19, .16], [0, -1, 0]);
    mesh.addCollider(start);

    const bridgeZ = tanker ? 18 : -1;
    mesh.box(0, deck + 2.03, bridgeZ, beam * 1.55, 4.06, 10.1, superstructure, .62, .92);
    mesh.box(0, deck + 4.64, bridgeZ - 1.2, beam * 1.22, 1.32, 5.2, glass, .45, .97);
    mesh.box(0, deck + 5.44, bridgeZ - 1.2, beam * 1.32, .36, 5.45, superstructure, .30);
    mesh.cylinder(0, deck + 7.52, bridgeZ + .2, .16, 4, hull, 'y', 8);
    mesh.box(0, deck + 8.68, bridgeZ + .2, 4, .18, .31, superstructure);
    mesh.box(0, deck + 9.55, bridgeZ + .2, .47, .38, .48, [.83, .55, .28], .12);

    if (tanker) {
      for (const x of [-3.6, 3.6]) {
        mesh.cylinder(x, deck + .42, -7, .19, 30, [.79, .64, .37], 'z', 8);
        for (const z of [-18, -10, -2, 6]) {
          mesh.box(x, deck + .3, z, 2.6, .6, 2.7, deckPaint, .21);
          mesh.cylinder(x, deck + .74, z, .53, .28, hull, 'y', 10);
        }
      }
      mesh.box(0, deck + 5.12, 21.9, 2.6, 3, 2.2, [.52, .31, .23], .33);
    } else {
      mesh.box(0, deck + 1.25, -19, 5.1, 2.5, 5.2, superstructure, .55, .82);
      mesh.box(0, deck + 1, 16, 7.9, 2, 9.0, hull, .45);
      mesh.box(0, deck + 2.8, 8.5, 3.8, 5.6, 3.3, hull, .40, .74);
      for (const x of [-4.3, 4.3]) {
        mesh.box(x, deck + .62, 18.3, .16, .08, 8.2, [.68, .68, .54]);
      }
      mesh.box(0, deck + .024, 21.6, 8.55, .045, .18, [.69, .69, .56]);
    }
    return mesh;
  }

  function warshipGunMount(colliders) {
    const mesh = new Mesh(colliders);
    mesh.cylinder(0, .13, 0, 1.47, .26, [.20, .24, .24], 'y', 16);
    mesh.box(0, .78, .19, 2.85, 1.22, 2.5, [.26, .30, .30], .32, .91);
    mesh.box(0, .96, -1.02, 2.2, .61, .38, [.12, .15, .16], .10);
    return mesh;
  }

  function warshipGunBarrels(colliders) {
    const mesh = new Mesh(colliders);
    const { length, spacing } = warshipGunModel;
    const black = [.045, .050, .055];
    const sleeve = [.075, .085, .092];
    for (const x of [-spacing, spacing]) {
      mesh.cylinder(x, 0, -length / 2, .20, length, black, 'z', 12);
      mesh.cylinder(x, 0, -.74, .31, 1.48, sleeve, 'z', 12);
      mesh.cylinder(x, 0, -length + .28, .27, .56, sleeve, 'z', 12);
      mesh.cylinder(x, 0, -length - .009, .155, .018, [.013, .016, .017], 'z', 12);
    }
    return mesh;
  }

  function warshipShell() {
    const mesh = new Mesh();
    mesh.box(0, 0, .21, .29, .29, .78, [1, .77, .44], .09, .76);
    return mesh;
  }

  window.StraitWorld = { seaWater, shoreCamp, seaVessel, submarine, submarineShadow, warshipGunMount, warshipGunBarrels, warshipShell, warshipGunModel, warshipGunPose };
})();
