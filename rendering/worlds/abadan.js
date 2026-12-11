// Abadanin maasto, joki, silta, tukikohta ja tiedustelukohteet.
(() => {
  'use strict';

  const { flightBounds, waterLevel: WATER_LEVEL, roadOffset, roadHalfWidth, bridge, northRoad, hills, hangar, tower } = window.FlightLevel;

  const { clamp, Mesh, randomFrom, tint } = window.FlightGeometry;

  const { GRID_X, GRID_STEP, GRID_COLUMNS, sampleHeights, groundHeight: heightAt } = window.FlightHeightfield;

  // worldFragment laskee samat jokiuoman ja tien linjat. Päivitä sen kaavat samalla,
  // jos muutat uoman muotoa tai sillan pohjoispuolisen tien kaarretta.
  const riverCenter = x => bridge.z + 31 * Math.sin(x * .009) + 10 * Math.sin(x * .022);
  const riverHalfWidth = x => 22 + 4 * Math.sin(x * .014);
  const bankRoadCenter = x => riverCenter(x) + roadOffset;
  const smooth = (start, end, value) => {
    const t = clamp((value - start) / (end - start), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const approachCenter = z => bridge.x + (northRoad.passX - bridge.x) *
    (1 - smooth(northRoad.bendEnd, northRoad.bendStart, z));

  // Muotoile ensin kallioinen perusmaasto, leikkaa sitten uoma ja tasaa tiepohjat.
  function terrainHeight(x, z) {
    let mounds = 0;
    for (const [cx, cz, width, length, height] of hills) {
      const falloff = Math.max(0, 1 - Math.hypot((x - cx) / width, (z - cz) / length));
      mounds += height * falloff ** 1.2;
    }
    const ridges = 1 + .21 * Math.sin(x * .094 + z * .15) + .11 * Math.sin(z * .26 - x * .2);
    const rugged = .57 * mounds * ridges + .32 * Math.sin(x * .081 + z * .033) +
      .28 * Math.cos(z * .073) + .12 * Math.sin(x * .31 + z * .16);
    const offset = z - riverCenter(x);
    const bank = smooth(-6, 17, Math.abs(offset) - riverHalfWidth(x));
    const channel = -5.3 + (rugged + 5.3) * bank;
    const road = 1 - smooth(roadHalfWidth + 3, 17, Math.abs(offset - roadOffset));
    const roadGrade = 1.45 + .85 * Math.sin(x * .027);
    const valley = channel + (roadGrade - channel) * road;
    // Nousu kannelle tehdään penkereellä sillan päissä. Sillan keskellä uoma jää avoimeksi.
    const approach = (1 - smooth(bridge.halfWidth + 3, 20, Math.abs(x - approachCenter(z)))) *
      smooth(northRoad.end - 9, northRoad.end - 3, z) * (1 - smooth(bridge.z + roadOffset, bridge.z + roadOffset + 9, z));
    const approachGrade = 1.45 + (bridge.deck - 1.45) *
      (1 - smooth(bridge.halfLength, bridge.halfLength + 13, Math.abs(z - bridge.z)));
    const outsideDeck = smooth(bridge.halfLength - GRID_STEP, bridge.halfLength, Math.abs(z - bridge.z));
    return valley + (approachGrade - valley) * approach * outsideDeck;
  }

  const heights = sampleHeights(terrainHeight);
  const groundHeight = (x, z) => heightAt(x, z, heights);

  // Tankit ja partioivat yksiköt tarvitsevat tukipinnan korkeuden.
  // Varsinaiset törmäykset käyttävät worldImpact()-kyselyä, joka tunnistaa myös sillan alapuolen.
  function surfaceHeight(x, z) {
    const ground = groundHeight(x, z);
    if (Math.abs(x - bridge.x) <= bridge.halfWidth && Math.abs(z - bridge.z) <= bridge.halfLength) {
      return Math.max(ground, bridge.deck);
    }
    return Math.max(ground, WATER_LEVEL);
  }

  // Vesikaistale jatkuu rantojen alle. Syvyystesti peittää maan sisään jäävän osuuden.
  function river() {
    const mesh = new Mesh();
    const border = x => {
      const z = riverCenter(x);
      const width = riverHalfWidth(x) + 18;
      return [[x, WATER_LEVEL, z - width], [x, WATER_LEVEL, z + width]];
    };
    let [north, south] = border(GRID_X);
    for (let col = 1; col < GRID_COLUMNS; col++) {
      const [nextNorth, nextSouth] = border(GRID_X + col * GRID_STEP);
      mesh.face([north, south, nextSouth, nextNorth], [.20, .43, .47]);
      north = nextNorth;
      south = nextSouth;
    }
    return mesh;
  }

  // Kansi piirretään omana asfalttipintanaan hieman betonirungon yläpuolelle.
  // Kaiteet, kansi ja tuet rekisteröityvät erikseen, joten sillan avoimet välit jäävät vapaiksi.
  function crossing(colliders) {
    const mesh = new Mesh(colliders);
    const pavement = new Mesh(colliders);
    const { x, z, halfWidth, halfLength, deck } = bridge;
    const concrete = [.54, .53, .47];
    const rail = [.43, .48, .47];
    mesh.box(x, deck - .57, z, halfWidth * 2, .99, halfLength * 2, concrete);
    pavement.face([
      [x - halfWidth, deck, z - halfLength], [x - halfWidth, deck, z + halfLength],
      [x + halfWidth, deck, z + halfLength], [x + halfWidth, deck, z - halfLength]
    ], [.32, .34, .33]);
    pavement.addCollider(0);
    for (const end of [-1, 1]) {
      mesh.box(x, -.12, z + end * (halfLength - 1.5), 14, 4.7, 3.2, concrete);
      const edgeX = x + end * (halfWidth - .28);
      mesh.box(edgeX, deck + .18, z, .45, .36, halfLength * 2, concrete);
      mesh.box(edgeX, deck + 1.19, z, .17, .15, halfLength * 2, rail);
      mesh.box(edgeX, deck + .76, z, .12, .10, halfLength * 2, rail);
      for (let offset = -30; offset <= 30; offset += 5) {
        mesh.box(edgeX, deck + .66, z + offset, .22, 1.15, .22, rail);
      }
    }
    for (const offset of [-16, 16]) {
      mesh.box(x, -.95, z + offset, 11.6, 5.2, 1.9, concrete, .33);
      mesh.box(x, 1.46, z + offset, 12, .57, 2.8, concrete, .25);
    }
    return { structure: mesh, pavement };
  }

  // Sijoita kasvillisuus ja kivet deterministisesti uoman, ajoratojen ja lähtöalueen ulkopuolelle.
  function decorate(colliders, keepRouteClear) {
    const mesh = new Mesh(colliders);
    const random = randomFrom(481);
    const scatter = (x, z, size, kind) => {
      const y = groundHeight(x, z);
      const offset = z - riverCenter(x);
      if (keepRouteClear(x, z, size * 2 + 2.2) ||
          Math.abs(offset) < riverHalfWidth(x) + size + 8 ||
          Math.abs(offset - roadOffset) < roadHalfWidth + size + 2 ||
          (Math.abs(x - approachCenter(z)) < bridge.halfWidth + size + 2 && z > northRoad.end && offset < roadOffset)) return;
      const stone = kind < .54;
      const color = stone ? [.48, .42, .32] : [.36, .38, .23];
      mesh.rock(x, y, z, size, size * (stone ? .75 : .46), size * .85, color, random);
      if (!stone) {
        mesh.rock(x + size * .6, y, z + size * .4, size * .46, size * .29, size * .56, tint(color, 1.15), random);
      }
    };
    for (let count = 0; count < 450; count++) {
      const x = (random() - .5) * 295;
      const z = 94 - random() * 283;
      const size = .24 + random() ** 2.4 * 3.1;
      const kind = random();
      if (Math.abs(x) > 24 || z < 40 || z > 86) scatter(x, z, size, kind);
    }
    for (let count = 0; count < 780; count++) {
      const x = (random() - .5) * 950;
      const z = 234 - random() * 1000;
      if (Math.abs(x) < 150 && z > -189 && z < 94) continue;
      scatter(x, z, .35 + random() ** 2.6 * 5.2, random());
    }
    for (const [x, z, size] of [[-13, 16, 1.8], [12, 9, 1.1], [6, 18, .8], [-7, 18, .7], [15, -12, 1.1], [-19, -10, 1.7], [-42, -31, 4.5], [44, -29, 3.7], [47, -38, 5.1], [-52, -62, 7.4], [53, -67, 6.2]]) {
      scatter(x, z, size, .2);
    }
    return mesh;
  }

  // Tukikohdan fyysiset rakennukset pidetään erillään shaderin piirtämistä tiemerkinnöistä.
  function outpost(colliders) {
    const mesh = new Mesh(colliders);
    const concrete = [.51, .49, .40];
    const metal = [.36, .44, .40];
    const roof = [.26, .33, .29];
    const window = [.17, .27, .29];
    const paint = [.79, .84, .54];
    const wall = [.42, .48, .43];
    const { x: hangarX, z: hangarZ } = hangar;
    const hangarY = groundHeight(hangarX, hangarZ);
    mesh.box(hangarX, hangarY + .15, hangarZ, 12.6, .38, 13.4, concrete, .55);
    mesh.box(hangarX, hangarY + 2.25, hangarZ, 11.4, 4.5, 12.2, wall, .35);
    mesh.box(hangarX, hangarY + 4.92, hangarZ, 12, 1.15, 12.8, roof, .48, .86);
    mesh.box(hangarX, hangarY + 1.73, hangarZ + 6.14, 7.55, 3.2, .14, roof, .13);
    for (let slat = 1; slat < 6; slat++) {
      mesh.box(hangarX, hangarY + .42 + slat * .45, hangarZ + 6.23, 7.4, .041, .04, concrete);
    }
    for (const side of [-1, 1]) {
      mesh.box(hangarX + side * 4.25, hangarY + 2.73, hangarZ + 6.14, .21, 1.2, .15, paint);
    }
    for (const z of [hangarZ - 3.5, hangarZ, hangarZ + 3.5]) {
      mesh.box(hangarX + 5.72, hangarY + 2.87, z, .11, .84, 2.41, window, .052);
    }

    const { x: towerX, z: towerZ } = tower;
    const towerY = groundHeight(towerX, towerZ);
    mesh.box(towerX, towerY + .13, towerZ, 8.6, .36, 8.9, concrete, .48);
    mesh.box(towerX, towerY + 2.1, towerZ, 4.7, 4.5, 5.0, metal, .27);
    mesh.box(towerX, towerY + 4.48, towerZ, 7.18, .40, 6.38, concrete, .34);
    mesh.box(towerX, towerY + 5.58, towerZ, 6.35, 2.05, 5.73, roof, .31, .97);
    mesh.box(towerX, towerY + 6.69, towerZ, 7.0, .35, 6.28, metal, .38);
    for (const side of [-1, 1]) {
      mesh.box(towerX, towerY + 5.61, towerZ + side * 2.82, 5.28, 1.07, .12, window, .058);
      mesh.box(towerX + side * 3.12, towerY + 5.61, towerZ, .12, 1.07, 4.68, window, .058);
    }
    mesh.cylinder(towerX + 1.3, towerY + 7.63, towerZ - .9, .06, 1.55, roof, 'y', 7);
    mesh.cylinder(towerX + 1.3, towerY + 8.41, towerZ - .9, .12, .17, paint, 'y', 7);

    for (const side of [-1, 1]) {
      for (const z of [47, 53, 65, 72]) {
        const x = side * 6.4;
        const y = groundHeight(x, z);
        mesh.box(x, y + .33, z, .27, .68, .27, roof, .043);
        mesh.box(x, y + .64, z, .3, .15, .3, paint, .05);
      }
      const x = side * 10.1;
      const y = groundHeight(x, 46.3);
      mesh.box(x, y + .31, 46.3, 5.1, .77, 1.06, metal, .21, .8);
      mesh.box(x, y + .68, 46.3, 4.2, .1, .69, paint, .10);
    }
    return mesh;
  }

  function reconStructure(site, ruined, colliders) {
    const mesh = new Mesh(colliders);
    const { x, y, z } = site;
    const command = site.id === 'command';
    const concrete = [.54, .49, .39];
    const steel = [.28, .34, .30];
    const glass = [.13, .22, .24];
    const width = command ? 15 : 19;
    const length = command ? 13 : 16;
    mesh.box(x, y - .42, z, width + 1.4, 1.7, length + 1.4, ruined ? [.26, .23, .20] : concrete, .6);
    if (ruined) {
      const random = randomFrom(command ? 41 : 117);
      for (let i = 0; i < 10; i++) {
        const dx = (random() - .5) * width;
        const dz = (random() - .5) * length;
        mesh.rock(x + dx, Math.max(y + .36, groundHeight(x + dx, z + dz)), z + dz,
          1.8 + random() * 2.4, .55 + random() * 2.7, 1.6 + random() * 2, [.32, .27, .23], random);
      }
      return mesh;
    }

    if (command) {
      mesh.box(x, y + 3.35, z, width, 6, length, steel, .42);
      mesh.box(x, y + 6.56, z, width + .5, .65, length + .5, concrete, .55);
      mesh.box(x + 2, y + 7.38, z - 1.9, 6.2, 1.1, 4.1, steel, .21);
      mesh.box(x, y + 1.66, z + 6.53, 2.5, 2.5, .22, concrete, .16);
      for (const dx of [-5, -2.5, 0, 2.5, 5]) {
        mesh.box(x + dx, y + 4.22, z + 6.53, 2.04, 1, .17, glass, .09);
      }
      mesh.cylinder(x + 2, y + 10.1, z - 1.9, .16, 4.5, steel, 'y', 8);
      mesh.box(x + 2, y + 11.6, z - 1.9, 4.5, .16, .21, steel);
      mesh.box(x + 2, y + 12.35, z - 1.9, .26, .24, .26, [.82, .37, .19]);
    } else {
      mesh.box(x, y + 2.48, z, width, 4.3, length, concrete, .42);
      mesh.box(x, y + 5.08, z, width + .55, 1.2, length + .6, steel, .66, .84);
      mesh.box(x, y + 2.09, z + 8.04, 8.2, 3.45, .2, [.25, .26, .23], .12);
      for (const side of [-1, 1]) {
        mesh.box(x + side * 4.55, y + 2.12, z + 8.14, .33, 3.31, .12, [.78, .54, .26]);
        mesh.box(x + side * 7.5, y + 3.45, z + 8.08, 1.05, .32, .16, steel);
      }
      for (let i = 1; i < 7; i++) {
        mesh.box(x, y + .44 + i * .45, z + 8.16, 8.05, .058, .07, steel);
      }
    }
    return mesh;
  }

  window.AbadanWorld = { flightBounds, WATER_LEVEL, heights, surfaceHeight, bankRoadCenter, riverCenter, riverHalfWidth,
    river, crossing, decorate, outpost, reconStructure };
})();
