// Tehdasalueen maasto, rakennukset ja maahanlaskun lavasteet.
(() => {
  'use strict';
  const { Mesh, TAU, randomFrom, tint, modelMatrix } = window.FlightGeometry;
  const brick = [.43, .30, .24], concrete = [.45, .43, .39], steel = [.24, .24, .22];
  const mud = [.225, .185, .156], grass = [.30, .30, .216];
  const cloth = [.43, .47, .32], olive = [.31, .34, .25];

  function beam(mesh, a, b, radius, color) {
    const delta = b.map((v, i) => v - a[i]);
    mesh.cylinder(...a.map((v, i) => v + delta[i] / 2), radius, Math.hypot(...delta), color, delta, 6);
  }

  function ground(level, colliders) {
    const mesh = new Mesh(colliders);
    const columns = [-1200];
    for (let x = -120; x <= 120; x += level.spacing) columns.push(x);
    for (const x of level.connections) columns.push(x - 4, x - 2, x + 2, x + 4);
    columns.push(1200);
    columns.sort((a, b) => a - b);
    const random = randomFrom(23);
    for (let i = 1; i < columns.length; i++) {
      const left = columns[i - 1], right = columns[i];
      const a = level.groundProfile(left), b = level.groundProfile(right);
      for (let j = 1; j < a.length; j++) {
        const start = mesh.data.length;
        const color = a[j][1] < 0 && a[j - 1][1] < 0 ? tint(mud, .8) : mud;
        mesh.face([[left, a[j - 1][1], a[j - 1][0]], [left, a[j][1], a[j][0]],
          [right, b[j][1], b[j][0]], [right, b[j - 1][1], b[j - 1][0]]], tint(color, .97 + .05 * random()));
        mesh.addCollider(start);
      }
    }
    return mesh;
  }

  function ruin(mesh, x, z, bays, factory, random) {
    const height = factory ? 9 : 5, half = factory ? 9 : 5, bay = 5;
    for (const side of [-1, 1]) {
      const at = z + side * half;
      for (let i = 0; i <= bays; i++) {
        const cx = x + (i - bays / 2) * bay;
        const tall = i % 4 !== (side === -1 ? 2 : 1);
        const h = tall ? height : height * .37;
        mesh.box(cx, h / 2, at, .76, h, .8, concrete);
        if (i === bays) continue;
        const low = 1.4 + random() * 1.2;
        mesh.box(cx + 2.5, low / 2, at, 4.4, low, .6, brick);
        if (tall && i % 3 !== 2) {
          mesh.box(cx + 2.3, height - 1, at, 4.4, 1.8, .55, brick);
          mesh.box(cx + 2.5, (low + height - 2) / 2, at, .15, height - 2 - low, .2, steel);
        }
        if (factory && tall && side === -1 && i % 3 !== 1) {
          beam(mesh, [cx, height, z - half], [cx, height + 3, z], .14, steel);
          beam(mesh, [cx, height + 3, z], [cx, height, z + half], .14, steel);
          beam(mesh, [cx, height, z - half], [cx, height, z + half], .13, steel);
        }
      }
    }
    for (let i = 0; i < bays * 3; i++) {
      mesh.rock(x + (random() - .5) * bays * bay, 0, z + (random() - .5) * half * 2,
        .6 + random(), .4 + random(), 1.1, i % 2 ? brick : concrete, random);
    }
  }

  function scenery(level, colliders) {
    const mesh = new Mesh(colliders), random = randomFrom(379);
    ruin(mesh, -5, 65, 9, true, random);
    ruin(mesh, -62, level.rows[2] - 20, 4, false, random);
    ruin(mesh, 56, level.rows[1] - 26, 5, false, random);
    mesh.cylinder(-31, 8, 64, 1.45, 16, brick, 'y', 12);
    for (const y of [5, 10, 15]) mesh.cylinder(-31, y, 64, 1.49, .24, steel, 'y', 12);
    // Jaa kivet ja puut koko pidennetylle reitille ja jätä hautojen penkat vapaiksi.
    const north = level.rows[1] + 15, south = 44;
    for (let i = 0; i < Math.ceil((south - north) / 3); i++) {
      const x = (random() - .5) * 241, z = north + random() * (south - north);
      if (Math.abs(z - level.trenchZ(x, 0)) < 12) continue;
      if (i % 3) {
        mesh.rock(x, 0, z, .6 + random() * 1.8, .45 + random() * 1.5, 1 + random(), concrete, random);
      } else {
        const h = 2 + random() * 4;
        beam(mesh, [x, 0, z], [x + .42, h, z], .32, [.25, .215, .18]);
        beam(mesh, [x + .25, h * .58, z], [x - 1.4, h * .88, z + .4], .13, [.28, .24, .20]);
        beam(mesh, [x + 1, .2, z - .4], [x + 3 + random() * 3, .3, z + 1.8], .25, [.30, .25, .21]);
      }
    }
    for (const side of [-1, 1]) {
      for (let z = level.bounds.minZ - 130; z <= level.bounds.maxZ + 150; z += 32) {
        mesh.rock(side * (195 + random() * 105), -2, z,
          18 + random() * 20, 7 + random() * 10, 35, grass, random);
      }
    }
    for (let i = 0; i < 6; i++) {
      mesh.box(29 + (i % 3) * 1.7, .55, 96 + Math.floor(i / 3) * 2, 1.5, 1.1, 1.6, olive, .1);
    }
    // Siniset vastaanottoliinat tunnistaa myös maanpinnasta.
    for (const site of level.sites) {
      mesh.box(site.x - 2, .75, site.z + 4.7, .09, 1.6, .09, steel);
      mesh.box(site.x - 1.45, 1.36, site.z + 4.7, 1.1, .52, .035, [.19, .60, .77]);
    }
    return mesh;
  }

  function helicopter() {
    const mesh = new Mesh(), glass = [.16, .27, .29], rubber = [.14, .14, .13];
    mesh.box(0, 0, 0, 3.8, 3.1, 12.8, olive, .77, .88);
    mesh.box(0, -.2, -6.4, 3.5, 2.6, 3.8, olive, .85, .75);
    for (const side of [-1, 1]) {
      mesh.box(side * .75, .53, -7.94, 1.35, 1, .2, glass, .09);
      for (let z = -5; z < 5; z += 1.9) mesh.cylinder(side * 1.78, .35, z, .33, .18, glass, 'x');
      for (const z of [-4.6, 4.9]) mesh.cylinder(side * 1.7, -1.66, z, .54, .38, rubber, 'x', 12);
      mesh.cylinder(side * 1.5, 1.4, 4.1, .65, 3.7, steel, 'z', 12);
    }
    mesh.box(0, -.52, 6.42, 2.9, 1.85, .18, rubber);
    mesh.box(0, -1.49, 7.24, 2.9, .18, 2.1, steel);
    mesh.box(0, 1.7, -5.3, 1.3, 1.35, 2.3, olive, .31);
    mesh.box(0, 2.4, 5.3, 1.9, 2.35, 2.6, olive, .42, .65);
    return mesh;
  }

  function rotor() {
    const mesh = new Mesh();
    mesh.cylinder(0, 0, 0, .35, .50, steel);
    for (let i = 0; i < 3; i++) {
      const a = i * TAU / 3;
      const blade = (r, w) => [Math.cos(a) * r - Math.sin(a) * w, .15, Math.sin(a) * r + Math.cos(a) * w];
      mesh.face([blade(.2, -.12), blade(.2, .12), blade(7.4, .45), blade(7.6, -.08)], [.17, .18, .16]);
      mesh.face([blade(7.3, -.08), blade(7.3, .44), blade(7.65, .42), blade(7.65, -.08)], [.77, .65, .36]);
    }
    return mesh;
  }

  function parachute() {
    const mesh = new Mesh();
    for (let i = 0; i < 16; i++) {
      const rim = (n, r, y) => [Math.cos(n * TAU / 16) * r, y, Math.sin(n * TAU / 16) * r];
      const color = tint(cloth, i % 2 ? 1 : .86);
      const a = rim(i, 2.8, 5.1), b = rim(i + 1, 2.8, 5.1);
      const c = rim(i, 2.1, 6.25), d = rim(i + 1, 2.1, 6.25);
      mesh.face([a, b, d, c], color);
      mesh.face([c, d, [0, 6.85, 0]], color);
      if (i % 2 === 0) beam(mesh, a, [a[0] * .06, 1.35, a[2] * .06], .027, [.46, .43, .34]);
    }
    return mesh;
  }

  function build(renderer, level) {
    const colliders = [];
    const cargo = new Mesh();
    cargo.box(0, 0, 0, .92, .63, .85, [.68, .54, .33], .06);
    for (const x of [-.26, .26]) cargo.box(x, 0, 0, .10, .65, .87, cloth);
    return { colliders, level,
      ground: renderer.upload(ground(level, colliders)), scenery: renderer.upload(scenery(level, colliders)),
      cargo: renderer.upload(cargo), helicopter: renderer.upload(helicopter()),
      rotor: renderer.upload(rotor()), chute: renderer.upload(parachute())
    };
  }

  function draw(renderer, field, time, inView) {
    const world = renderer.factory;
    renderer.draw(world.ground, renderer.identity, 9);
    renderer.draw(world.scenery, renderer.identity);
    const heli = field.helicopter;
    if (heli) {
      renderer.draw(world.helicopter, modelMatrix(heli.x, heli.y, heli.z, Math.PI / 2, 1, 1, 1, 0));
      for (const side of [-1, 1]) renderer.draw(world.rotor,
        modelMatrix(heli.x - side * 5.3, heli.y + (side < 0 ? 2.65 : 3.75), heli.z, side * time * 18, 1, 1, 1, 0));
    }
    for (const actor of field.people) {
      if (actor.hidden || !inView(actor.x, actor.y + 2, actor.z, 7)) continue;
      if (actor.chute) {
        const scale = actor.canopyScale;
        renderer.draw(world.chute, modelMatrix(actor.x, actor.y + (1 - scale) * 1.4, actor.z, actor.yaw, scale, scale, scale, 0));
      }
      renderer.drawCrew(actor, time);
    }
    renderer.drawTracers(field.tracers);
    for (const drop of field.drops) renderer.draw(world.cargo, modelMatrix(drop.x, drop.y + .32, drop.z, 0, 1, 1, 1, 0));
    for (const point of field.receipts) renderer.draw(world.cargo, modelMatrix(point.x, point.y + .32, point.z, 0, 1, 1, 1, 0));
  }

  window.FactoryWorld = { build, draw };
})();
