// WebGL-näkymä, pelimaailman geometria ja staattisen ympäristön osumatestit.
// index.html lataa tämän tiedoston ennen pelin tilaa ja ohjausta käsittelevää game.js:ää.
(() => {
  'use strict';

  // X ja Z muodostavat karttatason, Y on korkeus ja kulmat ovat radiaaneja.
  // FOV sisältää pystysuuntaisen puolikkaan näkökenttäkulman tangentin projektiota varten.
  const TAU = Math.PI * 2;
  const FOV = Math.tan(24 * Math.PI / 180);
  const NEAR = 0.18;
  const FAR = 950;
  const GRID_STEP = 7;
  const GRID_X = -630;
  const GRID_Z = -998;
  const GRID_COLUMNS = 181;
  const GRID_ROWS = 208;
  const { flightBounds, waterLevel: WATER_LEVEL, roadOffset, roadHalfWidth, bridge, northRoad, hills, hangar, tower } = window.FlightLevel;
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const subtract = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const unit = vector => {
    const length = Math.hypot(...vector) || 1;
    return vector.map(value => value / length);
  };
  const tint = (color, amount) => color.map(channel => clamp(channel * amount, 0, 1));

  // Kiinteä siemen pitää kivet ja maaston värit samoina myös WebGL-yhteyden palautuessa.
  function randomFrom(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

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

  // Laske ruudukko kerran. Piirto, pintakorkeuden kyselyt ja maasto-osumat lukevat samoja näytteitä.
  const sampleHeights = height => Array.from({ length: GRID_ROWS }, (_, row) =>
    Float32Array.from({ length: GRID_COLUMNS }, (_, column) =>
      height(GRID_X + column * GRID_STEP, GRID_Z + row * GRID_STEP)));
  const heights = sampleHeights(terrainHeight);

  function groundHeight(x, z, samples = heights) {
    const gx = clamp((x - GRID_X) / GRID_STEP, 0, GRID_COLUMNS - 1);
    const gz = clamp((z - GRID_Z) / GRID_STEP, 0, GRID_ROWS - 1);
    const column = Math.min(Math.floor(gx), GRID_COLUMNS - 2);
    const row = Math.min(Math.floor(gz), GRID_ROWS - 2);
    const dx = gx - column;
    const dz = gz - row;
    const a = samples[row][column];
    const b = samples[row + 1][column];
    const c = samples[row][column + 1];
    const d = samples[row + 1][column + 1];
    // Jaa ruutu samalta lävistäjältä kuin terrain() ja terrainImpact().
    // Kolmion sisällä lineaarinen interpolointi vastaa piirretyn pinnan korkeutta.
    if (dx + dz <= 1) return a + (c - a) * dx + (b - a) * dz;
    return d + (b - d) * (1 - dx) + (c - d) * (1 - dz);
  }

  // Tankit ja partioivat yksiköt tarvitsevat tukipinnan korkeuden.
  // Varsinaiset törmäykset käyttävät worldImpact()-kyselyä, joka tunnistaa myös sillan alapuolen.
  function surfaceHeight(x, z) {
    const ground = groundHeight(x, z);
    if (Math.abs(x - bridge.x) <= bridge.halfWidth && Math.abs(z - bridge.z) <= bridge.halfLength) {
      return Math.max(ground, bridge.deck);
    }
    return Math.max(ground, WATER_LEVEL);
  }

  // Säteen ja kolmion leikkaus barysentrisillä koordinaateilla.
  // Testaa molemmat puolet, jotta esimerkiksi sillan alapintaan voi törmätä.
  function triangleImpact(origin, direction, limit, a, b, c) {
    const ab = subtract(b, a);
    const ac = subtract(c, a);
    const perpendicular = cross(direction, ac);
    const determinant = dot(ab, perpendicular);
    if (Math.abs(determinant) < 1e-8) return Infinity;
    const offset = subtract(origin, a);
    const u = dot(offset, perpendicular) / determinant;
    if (u < 0 || u > 1) return Infinity;
    const side = cross(offset, ab);
    const v = dot(direction, side) / determinant;
    if (v < 0 || u + v > 1) return Infinity;
    const distance = dot(ac, side) / determinant;
    return distance >= 0 && distance <= limit ? distance : Infinity;
  }

  // Hae vain liikeradan rajauslaatikon kattamat ruudut. Korkeusraja karsii ruuduista
  // ne, joita säde ei voi leikata.
  function terrainImpact(origin, direction, limit, low, high, samples) {
    const gridIndex = (value, start, size) => clamp(Math.floor((value - start) / GRID_STEP), 0, size - 2);
    const firstColumn = gridIndex(low[0], GRID_X, GRID_COLUMNS);
    const lastColumn = gridIndex(high[0], GRID_X, GRID_COLUMNS);
    const firstRow = gridIndex(low[2], GRID_Z, GRID_ROWS);
    const lastRow = gridIndex(high[2], GRID_Z, GRID_ROWS);
    let impact = Infinity;
    for (let row = firstRow; row <= lastRow; row++) {
      for (let col = firstColumn; col <= lastColumn; col++) {
        const a = samples[row][col];
        const b = samples[row + 1][col];
        const c = samples[row][col + 1];
        const d = samples[row + 1][col + 1];
        if (low[1] > Math.max(a, b, c, d) || high[1] < Math.min(a, b, c, d)) continue;
        const x = GRID_X + col * GRID_STEP;
        const z = GRID_Z + row * GRID_STEP;
        const cornerA = [x, a, z];
        const cornerB = [x, b, z + GRID_STEP];
        const cornerC = [x + GRID_STEP, c, z];
        const cornerD = [x + GRID_STEP, d, z + GRID_STEP];
        impact = Math.min(impact, triangleImpact(origin, direction, limit, cornerA, cornerB, cornerC),
          triangleImpact(origin, direction, limit, cornerC, cornerB, cornerD));
      }
    }
    return impact;
  }

  function colliderImpact(origin, direction, length, low, high, colliders, ignoreSite) {
    let nearest = Infinity;
    for (const { low: min, high: max, points, site, ruined } of colliders) {
      if (site && (site === ignoreSite || ruined !== (site.destroyedAt !== null))) continue;
      if (high[0] < min[0] || low[0] > max[0] || high[2] < min[2] || low[2] > max[2] ||
          high[1] < min[1] || low[1] > max[1]) continue;
      for (let i = 0; i < points.length; i += 3) {
        nearest = Math.min(nearest, triangleImpact(origin, direction, Math.min(length, nearest), points[i], points[i + 1], points[i + 2]));
      }
    }
    return nearest;
  }

  // Nollakulma katsoo kohti negatiivista Z-akselia. Oikea vektori pysyy vaakatasossa,
  // jotta sivulento ja tutkan kääntö toimivat myös ylös tai alas katsottaessa.
  function cameraAxes(camera) {
    const sine = Math.sin(camera.yaw);
    const cosine = Math.cos(camera.yaw);
    const level = Math.cos(camera.pitch);
    const forward = [sine * level, Math.sin(camera.pitch), -cosine * level];
    const right = [cosine, 0, sine];
    return { forward, right, up: cross(right, forward) };
  }

  // WebGL lukee matriisit sarakkeittain. Katselumatriisin syvyysakseli on -forward.
  function viewMatrix(eye, { forward, right, up }) {
    return new Float32Array([
      right[0], up[0], -forward[0], 0,
      right[1], up[1], -forward[1], 0,
      right[2], up[2], -forward[2], 0,
      -dot(right, eye), -dot(up, eye), dot(forward, eye), 1
    ]);
  }

  // Mallit osoittavat paikallisessa koordinaatistossa kohti negatiivista Z-akselia.
  function modelMatrix(x, y, z, yaw, sx, sy, sz, pitch) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    return new Float32Array([
      c * sx, 0, s * sx, 0,
      -s * sp * sy, cp * sy, c * sp * sy, 0,
      -s * cp * sz, -sp * sz, c * cp * sz, 0,
      x, y, z, 1
    ]);
  }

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

  function poseMatrix({ position, right, up, forward }) {
    return new Float32Array([...right, 0, ...up, 0, -forward[0], -forward[1], -forward[2], 0, ...position, 1]);
  }

  // Kullakin verteksillä on yhdeksän float-arvoa [x, y, z, nx, ny, nz, r, g, b].
  // Sama asettelu on käytössä draw()-metodin attribuuttiosoitteissa.
  class Mesh {
    constructor(colliders) {
      this.data = [];
      this.colliders = colliders;
    }

    // Valinnaiset törmäyskolmiot poimitaan vasta luodusta geometriasta.
    // Näin esimerkiksi kaiteiden ja kivien osumapinnat seuraavat näkyvää mallia.
    addCollider(start) {
      if (!this.colliders) return;
      const points = [];
      const low = [Infinity, Infinity, Infinity];
      const high = [-Infinity, -Infinity, -Infinity];
      for (let vertex = start; vertex < this.data.length; vertex += 9) {
        const point = this.data.slice(vertex, vertex + 3);
        for (let axis = 0; axis < 3; axis++) {
          low[axis] = Math.min(low[axis], point[axis]);
          high[axis] = Math.max(high[axis], point[axis]);
        }
        points.push(point);
      }
      this.colliders.push({ low, high, points });
    }

    // Pilko pinta kolmioviuhkaksi. Kiinteän kappaleen keskipiste auttaa
    // suuntaamaan pinnan normaalin ulospäin valaistusta varten.
    face(points, color, center) {
      let normal = unit(cross(subtract(points[1], points[0]), subtract(points[2], points[0])));
      if (center && dot(normal, subtract(points[0], center)) < 0) normal = normal.map(value => -value);
      for (let index = 1; index < points.length - 1; index++) {
        for (const vertex of [points[0], points[index], points[index + 1]]) {
          this.data.push(...vertex, ...normal, ...color);
        }
      }
    }

    box(x, y, z, width, height, length, color, bevel = 0, taper = 1) {
      const start = this.data.length;
      const halfWidth = width / 2;
      const halfLength = length / 2;
      const outline = bevel ? [
        [-halfWidth + bevel, -halfLength], [halfWidth - bevel, -halfLength], [halfWidth, -halfLength + bevel],
        [halfWidth, halfLength - bevel], [halfWidth - bevel, halfLength], [-halfWidth + bevel, halfLength],
        [-halfWidth, halfLength - bevel], [-halfWidth, -halfLength + bevel]
      ] : [[-halfWidth, -halfLength], [halfWidth, -halfLength], [halfWidth, halfLength], [-halfWidth, halfLength]];
      const base = outline.map(([dx, dz]) => [x + dx, y - height / 2, z + dz]);
      const top = outline.map(([dx, dz]) => [x + dx * taper, y + height / 2, z + dz * taper]);
      this.face(top, tint(color, 1.12), [x, y, z]);
      this.face(base, tint(color, .75), [x, y, z]);
      for (let i = 0; i < base.length; i++) {
        const next = (i + 1) % base.length;
        this.face([base[i], top[i], top[next], base[next]], tint(color, i % 2 ? .93 : 1), [x, y, z]);
      }
      this.addCollider(start);
    }

    cylinder(x, y, z, radius, length, color, axis = 'y', segments = 10) {
      const start = this.data.length;
      const center = [x, y, z];
      // Vinot putket käyttävät akselivektoria. Koordinaattiakselien tavalliset
      // tapaukset säilyttävät oman poikkileikkauksensa asennon.
      const direction = Array.isArray(axis) ? unit(axis) : null;
      const across = direction && unit(cross(direction, Math.abs(direction[1]) < .9 ? [0, 1, 0] : [1, 0, 0]));
      const up = direction && cross(direction, across);
      const getRing = end => Array.from({ length: segments }, (_, index) => {
        const angle = index * TAU / segments;
        const a = Math.cos(angle) * radius;
        const b = Math.sin(angle) * radius;
        if (direction) return center.map((v, i) => v + direction[i] * end + across[i] * a + up[i] * b);
        if (axis === 'x') return [x + end, y + a, z + b];
        if (axis === 'z') return [x + a, y + b, z + end];
        return [x + a, y + end, z + b];
      });
      const first = getRing(-length / 2);
      const last = getRing(length / 2);
      this.face(first, tint(color, .92), center);
      this.face(last, tint(color, 1.09), center);
      for (let index = 0; index < segments; index++) {
        const next = (index + 1) % segments;
        this.face([first[index], last[index], last[next], first[next]], color, center);
      }
      this.addCollider(start);
    }

    rock(x, y, z, width, height, length, color, random) {
      const start = this.data.length;
      const base = [];
      const peak = [];
      const turn = random() * TAU;
      const count = 6;
      for (let index = 0; index < count; index++) {
        const angle = turn + index * TAU / count;
        const radius = .72 + random() * .28;
        const dx = Math.cos(angle) * radius * width;
        const dz = Math.sin(angle) * radius * length;
        base.push([x + dx, y - .12 * height, z + dz]);
        peak.push([x + dx * (.38 + random() * .32) + .13 * width, y + height * (.55 + random() * .43), z + dz * .56]);
      }
      const center = [x, y + height * .32, z];
      for (let index = 0; index < count; index++) {
        const next = (index + 1) % count;
        this.face([base[index], peak[index], peak[next]], tint(color, .8 + .26 * random()), center);
        this.face([base[index], peak[next], base[next]], tint(color, .85 + .21 * random()), center);
      }
      for (let index = 1; index < count - 1; index++) {
        this.face([peak[0], peak[index], peak[index + 1]], tint(color, 1.04 + random() * .1), center);
      }
      this.addCollider(start);
    }
  }

  // Maasto piirretään kahtena kolmiona ruutua kohti samoista näytteistä kuin maasto-osumat.
  function terrain(samples = heights, coastal = false) {
    const mesh = new Mesh();
    const rows = samples.map((row, rz) => Array.from(row, (height, cx) =>
      [GRID_X + cx * GRID_STEP, height, GRID_Z + rz * GRID_STEP]));
    const random = randomFrom(23);
    for (let row = 1; row < rows.length; row++) {
      for (let col = 1; col < rows[row].length; col++) {
        const a = rows[row - 1][col - 1];
        const b = rows[row][col - 1];
        const c = rows[row - 1][col];
        const d = rows[row][col];
        const elevation = (a[1] + b[1] + c[1] + d[1]) * .25;
        const base = !coastal ? [.56, .48, .33] : elevation < 4 ? [.63, .56, .40] : [.46, .52, .43];
        const color = tint(base, .97 + random() * .06);
        mesh.face([a, b, c], color);
        mesh.face([c, b, d], tint(color, .97 + random() * .06));
      }
    }
    return mesh;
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

  function seaWater() {
    const mesh = new Mesh();
    mesh.face([[-650, 0, -1030], [-650, 0, 450], [650, 0, 450], [650, 0, -1030]], [.12, .36, .44]);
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

  // Pelimallin kiinnityspisteet. Myös game.js käyttää näitä irtoavien osien ja suuliekin paikoitukseen.
  const tankModel = {
    trackX: 1.42, trackY: .61, trackHalfLength: 3.14,
    turretBaseY: 1.46, barrelPivotY: .47, barrelPivotForward: 1.10, barrelLength: 4.30
  };

  function tankPaint(wreck) {
    return {
      tracks: wreck ? [.15, .14, .12] : [.25, .22, .17],
      rubber: wreck ? [.12, .115, .10] : [.21, .215, .185],
      wheels: wreck ? [.25, .20, .15] : [.38, .405, .275],
      hull: wreck ? [.25, .21, .16] : [.37, .405, .265],
      trim: wreck ? [.30, .255, .18] : [.47, .485, .325]
    };
  }

  // Sivuprofiilin ulko- ja sisäreunan väli on telan teräsvyö. Avoimen keskiosan läpi
  // näkyy pyörien välistä myös irrallisessa telassa. Yksi profiili palvelee molempia kylkiä.
  function tankTrack(mesh, { tracks, wheels, rubber, trim }, side, x, y) {
    const end = tankModel.trackHalfLength;
    const path = [[-end, .89], [-3.04, 1.10], [-2.82, 1.16], [2.77, 1.16], [3.04, 1.07],
      [end, .86], [3.04, .63], [2.55, .16], [2.21, .045], [-2.16, .045], [-2.48, .13], [-3.02, .63]];
    const center = [x, y + tankModel.trackY, 0];
    const inner = path.map(([z, h]) => [z * .967, tankModel.trackY + (h - tankModel.trackY) * .79]);
    const edge = ([z, h], offset) => [x + offset, y + h, z];
    for (let i = 0; i < path.length; i++) {
      const next = (i + 1) % path.length;
      const [z, h] = path[i], dz = path[next][0] - z, dh = path[next][1] - h;
      const links = Math.max(1, Math.round(Math.hypot(dz, dh) / .245));
      for (let link = 0; link < links; link++) {
        const point = t => [z + dz * t / links, h + dh * t / links];
        const a = point(link), seam = point(link + .83), b = point(link + 1);
        mesh.face([edge(a, -.32), edge(a, .32), edge(seam, .32), edge(seam, -.32)], tracks, center);
        mesh.face([edge(seam, -.32), edge(seam, .32), edge(b, .32), edge(b, -.32)], tint(tracks, .68), center);
      }
      for (const offset of [-.32, .32]) {
        mesh.face([edge(path[i], offset), edge(path[next], offset), edge(inner[next], offset), edge(inner[i], offset)], tracks, center);
      }
      mesh.face([edge(inner[i], -.32), edge(inner[i], .32), edge(inner[next], .32), edge(inner[next], -.32)], rubber);
    }

    for (const z of [-2.12, -1.27, -.425, .425, 1.27, 2.12]) {
      const hubY = y + .535;
      mesh.cylinder(x, hubY, z, .425, .49, rubber, 'x', 16);
      mesh.cylinder(x + side * .24, hubY, z, .344, .067, wheels, 'x', 16);
      mesh.cylinder(x + side * .286, hubY, z, .121, .067, trim, 'x', 10);
      // Matalat syvennykset näkyvät ulkopinnan väripintoina myös pienellä ruudulla.
      for (let hole = 0; hole < 6; hole++) {
        const angle = hole * TAU / 6;
        const cy = hubY + .229 * Math.cos(angle), cz = z + .229 * Math.sin(angle);
        const outline = Array.from({ length: 6 }, (_, j) => [x + side * .275,
          cy + .052 * Math.cos(j * TAU / 6), cz + .052 * Math.sin(j * TAU / 6)]);
        mesh.face(outline, tint(wheels, .48), [x, cy, cz]);
      }
    }
    for (const z of [-2.80, 2.79]) {
      mesh.cylinder(x, y + .81, z, .27, .45, wheels, 'x', 12);
      mesh.cylinder(x + side * .228, y + .81, z, .14, .055, tracks, 'x', 10);
    }
  }

  // Poikkileikkaukset etenevät keulasta perään. Matala ensimmäinen leikkaus ja
  // taaempana alkava tasainen kansi muodostavat vaunulle ominaisen pitkän viistokeulan.
  function tank(wreck, detachedTracks = 0) {
    const mesh = new Mesh();
    const paint = tankPaint(wreck);
    const { tracks, rubber, hull, trim } = paint;
    const sections = [
      [-3.19, .84, 1.17, .91, 1.27, .94, 1.25],
      [-2.50, .41, 1.06, .94, 1.32, 1.15, 1.30],
      [-1.46, .40, 1.08, 1.03, 1.42, 1.46, 1.35],
      [2.67, .40, 1.08, 1.03, 1.42, 1.46, 1.35],
      [3.02, .60, 1.09, 1.02, 1.36, 1.39, 1.32]
    ].map(([z, bottom, bw, waist, ww, top, tw]) =>
      [[-bw, bottom, z], [bw, bottom, z], [ww, waist, z], [tw, top, z], [-tw, top, z], [-ww, waist, z]]);
    const center = [0, .98, 0];
    mesh.face(sections[0], hull, center);
    mesh.face(sections[sections.length - 1], hull, center);
    for (let i = 1; i < sections.length; i++) {
      for (let edge = 0; edge < 6; edge++) {
        const next = (edge + 1) % 6;
        mesh.face([sections[i - 1][edge], sections[i - 1][next], sections[i][next], sections[i][edge]], hull, center);
      }
    }
    // Hylyn maski poistaa irronneen telan sekä sen puoleiset helmapellit.
    for (const side of [-1, 1]) {
      if (!(detachedTracks & (side < 0 ? 1 : 2))) {
        tankTrack(mesh, paint, side, side * tankModel.trackX, 0);
        mesh.box(side * 1.48, 1.27, -.025, .67, .105, 6.26, hull, .09);
        for (let panel = 0; panel < 5; panel++) {
          const z = -2.37 + panel * 1.18;
          mesh.box(side * 1.765, 1.078, z, .066, .40, 1.155, tint(rubber, 1 + .035 * (panel % 2)), .023);
          mesh.box(side * 1.55, 1.36, z, .44, .12, 1.12, hull, .035);
        }
      }
      mesh.cylinder(side * 1.17, 1.276, -2.49, .125, .17, hull, 'z', 12);
      mesh.cylinder(side * 1.17, 1.276, -2.58, .094, .018, wreck ? rubber : [.71, .67, .47], 'z', 12);
      // Ajovalon suojakaari ja hinaussilmukka piirtyvät tummina viivoina keulaa vasten.
      for (const dx of [-.145, .145]) mesh.cylinder(side * 1.17 + dx, 1.29, -2.50, .018, .32, trim, 'y', 6);
      mesh.cylinder(side * 1.17, 1.445, -2.50, .018, .31, trim, 'x', 6);
      for (const dx of [-.075, .075]) mesh.box(side * 1.04 + dx, .895, -3.19, .038, .074, .17, hull);
      mesh.cylinder(side * 1.04, .895, -3.267, .034, .18, tracks, 'x', 8);
      // Vaakasuorat perätynnyrit ja niiden pannat erottuvat erityisesti ilmasta.
      const x = side * .77;
      mesh.box(x, 1.03, 2.99, .62, .14, .65, tracks, .052);
      mesh.cylinder(x, 1.12, 3.18, .29, 1.24, hull, 'x', 14);
      for (const dx of [-.4, .4]) mesh.cylinder(x + dx, 1.12, 3.18, .30, .062, trim, 'x', 14);
    }
    // Keulan roiskelevyn kärki osoittaa eteen. Sen alareuna seuraa kannen kaltevuutta.
    for (const side of [-1, 1]) {
      const a = [0, 1.054, -2.82], b = [side * 1.03, 1.211, -2.30];
      const lip = p => [p[0], p[1] + .083, p[2] + .042];
      const back = p => [p[0], p[1] + .017, p[2] + .080];
      mesh.face([a, b, lip(b), lip(a)], trim, [0, 1, -2.25]);
      mesh.face([lip(a), lip(b), back(b), back(a)], hull, [0, 1, -2.55]);
    }
    mesh.cylinder(0, 1.437, -1.64, .32, .075, hull, 'y', 12);
    mesh.box(0, 1.497, -1.71, .26, .060, .11, rubber, .025);
    for (const x of [-.64, .64]) {
      mesh.box(x, 1.476, 2.025, 1.10, .032, 1.08, tracks, .048);
      for (let slat = 0; slat < 8; slat++) mesh.box(x, 1.506, 1.57 + slat * .13, 1.02, .031, .061, hull);
    }
    if (wreck) {
      mesh.cylinder(0, tankModel.turretBaseY + .025, 0, 1.18, .08, trim, 'y', 20);
      mesh.cylinder(0, tankModel.turretBaseY + .071, 0, 1.035, .018, [.075, .069, .055], 'y', 20);
    }
    return mesh;
  }

  function looseTrack() {
    const mesh = new Mesh();
    tankTrack(mesh, tankPaint(true), 1, 0, -tankModel.trackY);
    return mesh;
  }

  function scorched(mesh) {
    for (let vertex = 0; vertex < mesh.data.length; vertex += 9) {
      const shade = .40 * mesh.data[vertex + 6] + .45 * mesh.data[vertex + 7] + .15 * mesh.data[vertex + 8];
      mesh.data[vertex + 6] = shade * .65;
      mesh.data[vertex + 7] = shade * .55;
      mesh.data[vertex + 8] = shade * .42;
    }
    return mesh;
  }

  function turret() {
    const mesh = new Mesh();
    const { hull, trim, rubber } = tankPaint(false);
    mesh.cylinder(0, .055, 0, 1.16, .11, rubber, 'y', 20);
    // Päällekkäiset ellipsit kaartuvat leveistä etuposkista kapeaksi, lähes tasaiseksi laeksi.
    // Renkaiden keskipiste siirtyy taaksepäin ylemmäs noustessa.
    const segments = 24;
    const rings = [
      [.09, 1.20, 1.19, -.04], [.19, 1.47, 1.39, -.08], [.34, 1.52, 1.41, -.09],
      [.52, 1.44, 1.32, -.05], [.68, 1.21, 1.13, .01], [.79, .93, .89, .09], [.835, .72, .68, .12]
    ].map(([y, width, length, z]) => Array.from({ length: segments }, (_, i) => {
      const angle = TAU * i / segments, nose = Math.cos(angle);
      return [width * Math.sin(angle) * (1 + .105 * Math.max(0, nose)), y, z - length * nose];
    }));
    const center = [0, .38, 0];
    mesh.face(rings[0], hull, center);
    for (let row = 1; row < rings.length; row++) {
      for (let i = 0; i < segments; i++) {
        const next = (i + 1) % segments;
        mesh.face([rings[row - 1][i], rings[row - 1][next], rings[row][next], rings[row][i]], hull, center);
      }
    }
    mesh.face(rings[rings.length - 1], hull, center);

    // Kaksi erilaista kattoluukkua, komentajan kupu ja sen vieressä oleva kevyt kattolavetti.
    mesh.cylinder(-.54, .817, .17, .345, .077, rubber, 'y', 16);
    mesh.cylinder(-.54, .855, .17, .317, .062, hull, 'y', 16);
    mesh.cylinder(.51, .836, .22, .39, .15, trim, 'y', 16);
    mesh.cylinder(.51, .927, .22, .34, .070, hull, 'y', 16);
    for (const x of [-.54, .51]) {
      const y = x < 0 ? .914 : .99;
      mesh.box(x, y, .21, .19, .024, .031, rubber);
      for (const dx of [-.08, .08]) mesh.box(x + dx, y - .025, .21, .031, .056, .031, rubber);
    }
    mesh.box(.58, 1.019, -.048, .11, .26, .13, rubber, .02);
    mesh.box(.58, 1.15, -.095, .115, .12, .40, rubber, .017);
    mesh.cylinder(.58, 1.16, -.56, .029, .63, rubber, 'z', 8);
    mesh.box(.462, 1.13, -.09, .135, .148, .195, hull, .018);
    mesh.box(-.59, .775, -.60, .46, .22, .32, hull, .058, .88);
    mesh.box(-.59, .789, -.760, .31, .092, .021, [.18, .24, .225], .008);
    // Tykin vierustan pyöreä valonheitin ja sen syvennykseen jäävä lasi.
    mesh.box(.81, .465, -1.057, .18, .25, .31, rubber, .035);
    mesh.cylinder(.81, .626, -1.10, .208, .272, hull, 'z', 16);
    mesh.cylinder(.81, .626, -1.24, .175, .022, rubber, 'z', 16);
    mesh.cylinder(.81, .626, -1.254, .144, .010, [.36, .34, .275], 'z', 16);
    for (const side of [-1, 1]) {
      // Tornin poskia myötäilevät savunheittimien viuhkat ovat osa staattista pintamallia.
      for (let i = 0; i < 3; i++) {
        const x = side * (.91 + .178 * i), y = .477, z = -1.063 + .177 * i;
        const axis = unit([side * (.46 + i * .24), .73, -.85 + .15 * i]);
        mesh.cylinder(x, y, z, .089, .43, trim, axis, 10);
        mesh.cylinder(x + .215 * axis[0], y + .215 * axis[1], z + .215 * axis[2], .072, .014, rubber, axis, 10);
      }
      mesh.box(side * 1.38, .388, .27, .25, .32, .86, hull, .095, .91);
      mesh.box(side * 1.38, .554, .27, .26, .055, .87, trim, .09);
      mesh.cylinder(side * 1.54, .49, .27, .018, .72, rubber, 'z', 6);
      for (const z of [-.075, .615]) mesh.cylinder(side * 1.50, .49, z, .018, .09, rubber, 'x', 6);
    }
    mesh.cylinder(0, .418, 1.32, .134, 1.94, trim, 'x', 12);
    for (const x of [-.65, .65]) mesh.cylinder(x, .418, 1.32, .145, .083, rubber, 'x', 12);
    mesh.cylinder(-.82, .72, .77, .092, .16, hull, 'y', 8);
    mesh.cylinder(-.82, 1.13, .77, .018, .75, rubber, 'y', 6);
    return mesh;
  }

  // Paikallinen origo on tykin saranassa. Kangassuojus kallistuu piipun mukana
  // ja limittää tornin etureunan myös silloin, kun irronnut torni pyörii ilmassa.
  function barrel() {
    const mesh = new Mesh();
    const { hull, trim, rubber } = tankPaint(false);
    mesh.box(0, 0, -.09, .58, .48, .59, [.355, .329, .232], .12, .87);
    mesh.cylinder(0, 0, -.31, .205, .28, rubber, 'z', 12);
    mesh.cylinder(0, 0, -1.19, .118, 1.61, hull, 'z', 14);
    mesh.cylinder(0, 0, -2.18, .152, .48, hull, 'z', 14);
    const tip = tankModel.barrelLength;
    mesh.cylinder(0, 0, -(2.39 + tip) / 2, .084, tip - 2.39, hull, 'z', 14);
    for (const z of [-.56, -1.33, -1.98, -2.39, -3.22]) {
      const radius = z < -3 ? .093 : z < -1.9 ? .155 : .125;
      mesh.cylinder(0, 0, z, radius, .048, trim, 'z', 14);
    }
    mesh.cylinder(0, 0, -tip + .06, .096, .12, hull, 'z', 14);
    mesh.cylinder(0, 0, -tip, .066, .008, [.10, .11, .09], 'z', 14);
    return mesh;
  }

  const crewCloth = [.48, .44, .32];
  const crewOlive = [.33, .35, .25];
  const crewWebbing = [.37, .32, .22];
  const crewLeather = [.30, .245, .175];
  const crewRubber = [.18, .17, .14];
  const crewLimbLength = .43; // Lonkasta polveen ja polvesta nilkkaan pelimetreinä.
  const crewCamoBand = [[.38, .42], [.28, .63], [.50, .79], [.64, .68]];

  // Poikkileikkausten arvot ovat [osuus akselin pituudesta, leveyssäde, syvyyssäde].
  // Renkaat ovat kohtisuorassa osan omaa akselia vasten, myös viistossa hihassa.
  function crewShape(mesh, start, end, profile, color, sides = 10, camouflage = false) {
    const axis = subtract(end, start);
    const depth = unit(cross([1, 0, 0], axis));
    const width = unit(cross(axis, depth));
    const center = start.map((v, i) => v + .5 * axis[i]);
    const along = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
    const rings = profile.map(([t, rx, rz]) => Array.from({ length: sides }, (_, side) => {
      const angle = TAU * side / sides;
      return start.map((v, i) => v + t * axis[i] + rx * Math.cos(angle) * width[i] + rz * Math.sin(angle) * depth[i]);
    }));
    mesh.face(rings[0], color, center);
    mesh.face(rings[rings.length - 1], color, center);
    for (let row = 1; row < rings.length; row++) {
      for (let side = 0; side < sides; side++) {
        const next = (side + 1) % sides;
        const a = rings[row - 1][side], b = rings[row - 1][next];
        const c = rings[row][next], d = rings[row][side];
        // Maastokuvion laikku kapenee kolmen vierekkäisen pinnan yli. Kaikki värit
        // leivotaan samaan puskuriin, joten kuvio seuraa kangasta myös jalan liikkuessa.
        const panel = (side + row * 3) % sides;
        if (camouflage && panel % 6 < 3) {
          const [low, high] = crewCamoBand[panel % 6], [nextLow, nextHigh] = crewCamoBand[panel % 6 + 1];
          const leftLow = along(a, d, low), leftHigh = along(a, d, high);
          const rightLow = along(b, c, nextLow), rightHigh = along(b, c, nextHigh);
          mesh.face([a, b, rightLow, leftLow], color, center);
          mesh.face([leftLow, rightLow, rightHigh, leftHigh], panel < 6 ? crewOlive : tint(color, 1.15), center);
          mesh.face([leftHigh, rightHigh, c, d], color, center);
        } else {
          mesh.face([a, b, c, d], color, center);
        }
      }
    }
  }

  function crewBody(variant) {
    const mesh = new Mesh();
    const skin = [[.68, .49, .36], [.54, .37, .265], [.60, .435, .33]][variant];
    const vest = variant === 1 ? [.395, .39, .285] : [.49, .405, .275];
    const metal = [.19, .205, .19];
    // Hartiat, vyötärö ja kaulus muodostavat siluetin myös kaukaa yläviistosta.
    crewShape(mesh, [0, .82, .02], [0, 1.54, -.065],
      [[0, .17, .13], [.15, .21, .155], [.37, .18, .14], [.83, .25, .165], [.96, .24, .13], [1, .125, .10]], crewCloth);
    crewShape(mesh, [0, .99, 0], [0, 1.48, -.052],
      [[0, .185, .156], [.17, .212, .18], [.72, .24, .187], [1, .18, .135]], vest);
    mesh.box(0, 1.00, -.005, .42, .063, .345, crewWebbing, .074);
    mesh.box(0, 1.00, -.181, .065, .043, .023, metal, .009);
    for (const x of [-.128, 0, .128]) {
      mesh.box(x, 1.19, -.207, .115, .165, .093, crewWebbing, .018);
      mesh.box(x, 1.25, -.214, .12, .048, .098, vest, .014);
    }
    for (const side of [-1, 1]) {
      mesh.box(side * .143, 1.448, -.135, .063, .13, .075, crewWebbing, .012);
    }
    // Reppu ja sivutaskut erottuvat myös takaa. Keskimmäisellä asuvariantilla on pienempi reppu.
    const packHeight = variant === 1 ? .29 : .385;
    mesh.box(0, 1.30, .172, .337, packHeight, .215, crewOlive, .052, .90);
    mesh.box(0, 1.29 + packHeight * .33, .185, .325, .084, .224, vest, .041);
    mesh.box(0, 1.245, .285, .235, .15, .078, crewWebbing, .026);
    for (const x of [-.092, .092]) mesh.box(x, 1.265, .323, .029, .15, .012, vest);

    // Leuka, posket ja nenä jäävät näkyviin kypärän reunan ja suojalasien alta.
    crewShape(mesh, [0, 1.48, -.060], [0, 1.62, -.069], [[0, .091, .082], [1, .085, .080]], skin);
    crewShape(mesh, [0, 1.51, -.062], [0, 1.563, -.066], [[0, .125, .106], [1, .105, .094]], crewOlive);
    crewShape(mesh, [0, 1.566, -.091], [0, 1.805, -.076],
      [[0, .062, .068], [.17, .094, .106], [.52, .116, .121], [.83, .116, .123], [1, .091, .10]], skin, 12);
    crewShape(mesh, [0, 1.651, -.211], [0, 1.702, -.197],
      [[0, .018, .016], [.27, .022, .022], [1, .011, .012]], skin, 8);
    mesh.box(0, 1.624, -.195, .054, .005, .012, tint(skin, .68), .004);
    // Osalla partiosta suojalasit ovat kypärällä. Kulmat ja silmät näkyvät silloin lipan alta.
    const raised = variant === 0;
    const glassesY = raised ? 1.777 : 1.706, glassesZ = raised ? -.219 : -.196;
    for (const side of [-1, 1]) {
      crewShape(mesh, [side * .111, 1.637, -.064], [side * .116, 1.697, -.065],
        [[0, .010, .014], [.48, .020, .025], [1, .012, .017]], skin, 8);
      crewShape(mesh, [side * .084, 1.595, -.124], [side * .133, 1.751, -.108],
        [[0, .008, .012], [1, .009, .013]], crewWebbing, 6);
      if (raised) {
        mesh.box(side * .047, 1.704, -.189, .058, .012, .018, tint(skin, .55), .005);
        mesh.box(side * .046, 1.686, -.192, .032, .008, .013, [.24, .20, .17], .004);
      }
      mesh.box(side * .056, glassesY, glassesZ, .103, .048, .037, crewRubber, .014);
      mesh.box(side * .056, glassesY + .001, glassesZ - .018, .086, .032, .019, [.265, .325, .32], .009);
    }
    mesh.box(0, glassesY + .006, glassesZ - .012, .042, .018, .020, crewRubber);
    crewShape(mesh, [0, 1.734, -.072], [0, 1.885, -.061],
      [[0, .144, .159], [.17, .153, .166], [.53, .14, .151], [.82, .107, .117], [1, .053, .061]], crewCloth, 12, true);
    crewShape(mesh, [0, 1.729, -.073], [0, 1.755, -.071], [[0, .148, .162], [1, .154, .169]], crewWebbing, 12);

    // Molemmat kädet kiertyvät saman aseen ympärille, oikea käsi lähellä perää.
    for (const side of [-1, 1]) {
      const shoulder = [side * .205, 1.455, -.052];
      const elbow = side > 0 ? [.294, 1.185, .005] : [-.26, 1.205, -.193];
      const hand = side > 0 ? [.121, 1.222, -.24] : [.083, 1.248, -.435];
      crewShape(mesh, shoulder, elbow,
        [[0, .085, .09], [.18, .104, .105], [.72, .082, .087], [1, .076, .075]], crewCloth, 8, true);
      crewShape(mesh, elbow, hand, [[0, .076, .078], [.28, .08, .08], [.81, .058, .055], [1, .049, .051]], crewCloth, 8);
      mesh.box(...hand, .103, .099, .116, crewLeather, .028);
    }
    mesh.box(.294, 1.395, -.039, .026, .057, .082, [.76, .35, .20], .007);
    mesh.box(.139, 1.276, -.127, .073, .109, .236, crewRubber, .017);
    mesh.box(.132, 1.285, -.338, .073, .086, .245, metal, .014);
    mesh.box(.130, 1.202, -.319, .052, .132, .073, metal, .012, .89);
    mesh.box(.13, 1.291, -.505, .062, .065, .166, crewWebbing, .011);
    mesh.cylinder(.13, 1.295, -.692, .017, .236, metal, 'z', 8);
    return mesh;
  }

  function crewThigh() {
    const mesh = new Mesh();
    crewShape(mesh, [0, .04, 0], [0, -crewLimbLength, 0],
      [[0, .115, .13], [.21, .126, .135], [.61, .10, .112], [.88, .085, .094], [1, .082, .087]], crewCloth, 10, true);
    // Tasku on ulkosyrjällä. Peilaa malli vasempaan jalkaan piirrettäessä.
    mesh.box(.095, -.172, .003, .064, .14, .132, crewWebbing, .019);
    mesh.box(.104, -.122, .003, .062, .045, .139, crewCloth, .014);
    return mesh;
  }

  function crewShin() {
    const mesh = new Mesh();
    crewShape(mesh, [0, .035, 0], [0, -crewLimbLength, 0],
      [[0, .076, .083], [.20, .09, .10], [.44, .088, .102], [.78, .063, .07], [.84, .075, .081], [1, .063, .068]], crewCloth);
    mesh.box(0, -.040, -.075, .138, .137, .061, crewOlive, .025, .86);
    return mesh;
  }

  function crewBoot() {
    const mesh = new Mesh();
    mesh.box(0, -.079, -.037, .15, .042, .279, crewRubber, .029);
    mesh.box(0, -.039, -.045, .146, .074, .254, crewLeather, .031, .91);
    mesh.box(0, .038, .009, .137, .164, .148, crewLeather, .028, .92);
    for (const y of [.019, .049, .079]) mesh.box(0, y, -.062, .084, .008, .015, crewWebbing);
    return mesh;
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
    return { mesh, paving };
  }

  function marketPerson(variant, commander = false, aiming = false) {
    const colors = [[.46, .22, .30], [.32, .47, .39], [.66, .42, .21], [.25, .34, .48],
      [.56, .32, .26], [.44, .34, .55], [.32, .42, .29], [.25, .47, .49], [.58, .41, .32]];
    const mesh = new Mesh();
    const robe = commander ? [.92, .91, .86] : colors[variant];
    const scarf = commander ? [.99, .98, .93] : tint(colors[(variant + 3) % colors.length], .86);
    const skin = [.60, .40, .28], dark = [.17, .14, .12];
    const ring = (rx, rz) => [[0, rx, rz], [1, rx, rz]];
    const tunic = !commander && variant % 3 === 1;
    crewShape(mesh, [0, tunic ? .72 : .33, .02], [0, 1.50, 0],
      [[0, .28, .21], [.45, .23, .17], [.78, .24, .18], [.94, .29, .16], [1, .17, .13]], robe, 12);
    crewShape(mesh, [0, 1.45, -.015], [0, 1.88, -.045],
      [[0, .09, .09], [.31, .115, .108], [.67, .127, .116], [1, .097, .088]], skin, 12);
    crewShape(mesh, [0, 1.67, .008], [0, 1.94, -.009],
      [[0, .155, .14], [.62, .154, .138], [1, .10, .083]], scarf, 12);
    for (const side of [-1, 1]) {
      if (!tunic) mesh.box(side * .13, 1.61, .016, .072, .28, .22, scarf, .028);
      mesh.box(side * .048, 1.71, -.156, .035, .019, .025, dark, .005);
      const raised = commander && side === 1;
      const hand = raised ? [.31, aiming ? 1.39 : .99, aiming ? -.55 : -.27] : [side * .35, .91, .011];
      crewShape(mesh, [side * .235, 1.42, 0], hand, [[0, .089, .096], [.64, .076, .071], [1, .06, .058]], robe, 9);
      mesh.box(...hand, .115, .13, .119, skin, .022);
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

  function drone(hostile = false) {
    const mesh = new Mesh();
    const frame = hostile ? [.31, .20, .19] : [.19, .26, .19];
    const accent = hostile ? [.99, .33, .21] : [.76, .93, .44];
    const rotor = hostile ? [.72, .42, .32] : [.56, .66, .40];
    mesh.box(0, 0, 0, .76, .31, 1.05, frame, .14, .83);
    mesh.box(0, .17, -.03, .48, .10, .50, accent, .07);
    if (hostile) mesh.box(0, .008, -.53, .41, .15, .08, accent, .036);
    for (const z of [-.54, .57]) {
      mesh.box(0, .03, z, 1.8, .12, .14, frame, .04);
      for (const x of [-.81, .81]) {
        mesh.cylinder(x, .09, z, .19, .18, frame, 'y', 8);
        mesh.cylinder(x, .19, z, .37, .035, rotor, 'y', 10);
        mesh.box(x, -.06, z, .17, .11, .26, accent, .03);
      }
    }
    return mesh;
  }

  // Shaderit jakavat proseduraalisen kohinan. NOISE-merkintä korvataan sitä tarvitsevissa ohjelmissa.
  const noise = `
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }
  `;

  // Taivas piirretään koko ruudun suorakulmioon ja sen väri lasketaan kameran katselusäteestä.
  const skyVertex = `
    attribute vec2 aPoint;
    varying vec2 vPoint;
    void main() {
      vPoint = aPoint;
      gl_Position = vec4(aPoint, 0.0, 1.0);
    }
  `;
  const skyFragment = `
    precision highp float;
    varying vec2 vPoint;
    uniform vec3 uForward, uRight, uUp;
    uniform vec2 uLens;
    uniform float uSea;
    /* NOISE */
    void main() {
      vec3 ray = normalize(uForward + vPoint.x * uLens.x * uRight + vPoint.y * uLens.y * uUp);
      float height = max(ray.y, 0.0);
      vec3 sky = mix(vec3(.82, .79, .66), vec3(.33, .54, .58), smoothstep(-.05, .43, height));
      float light = max(dot(ray, normalize(vec3(.60, .17, -.78))), 0.0);
      sky += vec3(.24, .16, .08) * pow(light, 10.0);
      sky += vec3(.28, .22, .15) * pow(light, 40.0);
      sky = mix(sky, vec3(1.0, .94, .72), smoothstep(.99945, .99972, light));
      vec2 cloudUV = vec2(ray.x * 4.6, ray.y * 12.5) / max(.48, -ray.z + .23);
      float billow = noise(cloudUV) * .65 + noise(cloudUV * 2.5 + 6.0) * .25 + noise(cloudUV * 6.4) * .10;
      float clouds = smoothstep(.55, .74, billow) * smoothstep(.04, .23, height) * (1.0 - smoothstep(.54, .9, height));
      sky = mix(sky, vec3(.88, .82, .66), clouds * .42);
      vec3 coastal = mix(vec3(.69, .80, .83), vec3(.24, .47, .62), smoothstep(0.0, .66, height));
      coastal += vec3(.21, .19, .14) * pow(light, 20.0) + vec3(.16) * clouds;
      sky = mix(sky, coastal, uSea);
      gl_FragColor = vec4(sky, 1.0);
    }
  `.replace('/* NOISE */', noise);

  const worldVertex = `
    attribute vec3 aPosition, aNormal, aColor;
    uniform mat4 uModel, uView, uProjection;
    varying vec3 vWorld, vNormal, vColor, vLocal;
    void main() {
      vec4 world = uModel * vec4(aPosition, 1.0);
      vWorld = world.xyz;
      vNormal = normalize(mat3(uModel) * aNormal);
      vColor = aColor;
      vLocal = aPosition;
      gl_Position = uProjection * uView * world;
    }
  `;
  // draw() välittää materiaalin uType-arvona. 0 on valaistu malli, 1 maasto, 2 varjo,
  // 3 valaiseva luotiviiva, 4 vesi ja 5 sillan asfaltti.
  const worldFragment = `
    precision highp float;
    varying vec3 vWorld, vNormal, vColor, vLocal;
    uniform vec3 uEye;
    uniform float uType, uAlpha, uTime, uSea;
    /* NOISE */
    float riverCenter(float x) {
      return ${bridge.z.toFixed(1)} + 31.0 * sin(x * .009) + 10.0 * sin(x * .022);
    }
    float riverWidth(float x) {
      return 22.0 + 4.0 * sin(x * .014);
    }
    vec3 asphalt(float across, float along, float width, float markings, float grain) {
      float dash = smoothstep(.34, .40, fract(along / 8.0));
      float line = 1.0 - smoothstep(.10, .22, across);
      float edge = 1.0 - smoothstep(.06, .20, abs(across - (width - .56)));
      vec3 road = vec3(.32, .34, .33) * (.90 + .19 * grain);
      return mix(road, vec3(.79, .75, .53), max(line * dash * .85, edge * .66) * markings);
    }
    void main() {
      if (uType == 2.0) {
        float shade = 1.0 - smoothstep(.24, 1.0, length(vLocal.xz));
        gl_FragColor = vec4(.12, .105, .07, shade * uAlpha);
        return;
      }
      vec3 normal = normalize(vNormal);
      vec3 base = vColor;
      if (uType == 1.0) {
        float broad = noise(vWorld.xz * .039) * .57 + noise(vWorld.xz * .12) * .28 + noise(vWorld.xz * .43) * .15;
        float grain = noise(vWorld.xz * 1.38);
        base = mix(base * vec3(.84, .91, .89), base * vec3(1.29, 1.21, 1.1), broad);
        base *= .93 + grain * .14;
        float slope = smoothstep(.08, .35, 1.0 - normal.y);
        base = mix(base, vec3(.49, .43, .37) * (.83 + broad * .40), slope * .72);

        float center = -9.0 + sin(vWorld.z * .036) * 10.0 + vWorld.z * .14;
        float track1 = abs(vWorld.x - center);
        float track2 = abs(vWorld.z + 27.0 + sin(vWorld.x * .045) * 11.0);
        float track = min(track1, track2);
        float rut = 1.0 - smoothstep(.23, .72, abs(track - 1.5));
        float path = 1.0 - smoothstep(1.2, 3.5 + grain * 1.4, track);
        base = mix(base, vec3(.63, .53, .37) * (.89 + .2 * broad), path * .58 * (1.0 - slope));
        base *= 1.0 - rut * .16 * (1.0 - slope);

        vec2 yard = abs(vWorld.xz - vec2(0.0, 64.0));
        float paved = (1.0 - smoothstep(22.0, 22.4, yard.x)) * (1.0 - smoothstep(20.0, 20.4, yard.y));
        vec3 pavement = vec3(.45, .46, .40) * (.88 + grain * .18);
        float lane = (1.0 - smoothstep(.10, .23, abs(vWorld.x))) * smoothstep(.25, .31, fract(vWorld.z * .19));
        float edge = 1.0 - smoothstep(.06, .18, abs(abs(vWorld.x) - 5.30));
        float threshold = (1.0 - smoothstep(.12, .28, abs(vWorld.z - 46.0))) * (1.0 - smoothstep(5.2, 5.4, abs(vWorld.x)));
        float padRing = 1.0 - smoothstep(.09, .19, abs(length(vWorld.xz - vec2(0.0, 73.0)) - 3.22));
        pavement = mix(pavement, vec3(.76, .77, .53), max(max(lane * .65, edge * .75), max(threshold, padRing)));
        base = mix(base, pavement, paved);

        float riverOffset = vWorld.z - riverCenter(vWorld.x);
        float shore = abs(riverOffset) - riverWidth(vWorld.x);
        float riverbank = 1.0 - smoothstep(4.0, 16.0, shore + broad * 9.0);
        vec3 silt = mix(vec3(.44, .48, .29), vec3(.53, .45, .32), grain * .62);
        base = mix(base, silt * (.85 + broad * .24), riverbank * .87);
        float rock = smoothstep(12.0, 76.0, vWorld.y) * (.50 + slope * .5);
        base = mix(base, mix(vec3(.32, .34, .34), vec3(.55, .50, .43), broad), rock);

        float alongBank = abs(riverOffset - ${roadOffset.toFixed(1)});
        float approachX = mix(${northRoad.passX.toFixed(1)}, ${bridge.x.toFixed(1)},
          smoothstep(${northRoad.bendEnd.toFixed(1)}, ${northRoad.bendStart.toFixed(1)}, vWorld.z));
        float acrossBridge = abs(vWorld.x - approachX);
        float approach = smoothstep(${northRoad.end.toFixed(1)} - 2.0, ${northRoad.end.toFixed(1)} + 1.0, vWorld.z) *
          (1.0 - smoothstep(${roadOffset.toFixed(1)} - .8, ${roadOffset.toFixed(1)} + .8, riverOffset));
        float highway = 1.0 - smoothstep(${roadHalfWidth}, ${roadHalfWidth} + .38, alongBank);
        float sideRoad = (1.0 - smoothstep(${bridge.halfWidth}, ${bridge.halfWidth} + .38, acrossBridge)) * approach;
        float junction = 1.0 - approach * (1.0 - smoothstep(${bridge.halfWidth}, ${bridge.halfWidth} + 1.4, acrossBridge));
        vec3 shoulder = vec3(.48, .44, .34) * (.88 + grain * .20);
        base = mix(base, shoulder, max(1.0 - smoothstep(${roadHalfWidth} + .8, ${roadHalfWidth} + 2.1, alongBank),
          (1.0 - smoothstep(${bridge.halfWidth} + .7, ${bridge.halfWidth} + 1.9, acrossBridge)) * approach));
        base = mix(base, asphalt(alongBank, vWorld.x, ${roadHalfWidth}, junction, grain), highway);
        base = mix(base, asphalt(acrossBridge, vWorld.z, ${bridge.halfWidth}, 1.0 - highway, grain), sideRoad);
      }
      if (uType == 4.0 || uType == 6.0) {
        vec2 point = vWorld.xz;
        float flow = point.x - uTime * 2.8;
        float wave = sin(flow * .42 + point.y * .53) + .56 * sin(flow * .16 - point.y * .88);
        float ripples = noise(vec2(flow * .22, point.y * .66) + vec2(0.0, uTime * .10));
        float shore = riverWidth(point.x) - abs(point.y - riverCenter(point.x));
        if (uType == 4.0) base = mix(vec3(.30, .49, .43), base, smoothstep(-1.0, 9.0, shore));
        vec3 view = normalize(uEye - vWorld);
        float reflection = pow(1.0 - abs(view.y), 3.0);
        base = mix(base, vec3(.45, .63, .66), .56 * reflection);
        base += vec3(.17, .24, .24) * (smoothstep(.42, .94, ripples) * .34 + wave * .048);
        normal = normalize(vec3(.06 * wave, 1.0, .13 * (ripples - .5)));
      }
      if (uType == 5.0) {
        base = asphalt(abs(vWorld.x - ${bridge.x.toFixed(1)}), vWorld.z, ${bridge.halfWidth}, 1.0, noise(vWorld.xz * 1.38));
      }
      if (uType == 7.0) {
        float rock = smoothstep(.10, .52, 1.0 - normal.y);
        float grain = noise(vWorld.xz * .18) * .72 + noise(vWorld.xz * .83) * .28;
        base = mix(base, vec3(.46, .49, .47), rock * .65) * (.79 + grain * .38);
      }
      float lambert = max(0.0, dot(normal, normalize(vec3(.66, .34, -.66))));
      vec3 light = vec3(.65, .68, .69) + vec3(.58, .49, .37) * lambert + max(normal.y, 0.0) * .11;
      vec3 color = base * light;
      float distance = length(vWorld - uEye);
      float fog = 1.0 - exp(-distance * .0028);
      vec3 haze = mix(vec3(.66, .63, .52), vec3(.80, .72, .56), smoothstep(12.0, 100.0, vWorld.y));
      haze = mix(haze, vec3(.62, .73, .76), uSea);
      color = mix(color, haze, fog * .92);
      if (uType == 3.0) color = mix(base, haze, fog * .24);
      gl_FragColor = vec4(color, uAlpha);
    }
  `.replace('/* NOISE */', noise);

  // Hiukkasella on maailmankoko, joka pienenee kuvassa etäisyyden kasvaessa.
  // Fragmenttiohjelma pehmentää WebGL:n neliönmuotoisen pisteen reunat.
  const effectVertex = `
    attribute vec3 aPosition, aColor;
    attribute vec2 aEffect;
    attribute float aAlpha;
    uniform mat4 uView, uProjection;
    uniform vec2 uPointScale;
    varying vec3 vColor;
    varying float vAlpha, vKind;
    void main() {
      vec4 view = uView * vec4(aPosition, 1.0);
      gl_Position = uProjection * view;
      gl_PointSize = clamp(aEffect.x * uPointScale.x / max(1.0, -view.z), 1.0, uPointScale.y);
      vColor = aColor;
      vAlpha = aAlpha;
      vKind = aEffect.y;
    }
  `;
  const effectFragment = `
    precision mediump float;
    varying vec3 vColor;
    varying float vAlpha, vKind;
    void main() {
      vec2 uv = gl_PointCoord * 2.0 - 1.0;
      float radius = length(uv);
      float fade = 1.0 - smoothstep(.10, 1.0, radius);
      if (vKind < .5) {
        float turbulence = sin(uv.x * 18.0 + uv.y * 12.0) * cos(uv.y * 16.0 - uv.x * 8.0);
        fade *= .84 + turbulence * .16;
      }
      vec3 color = mix(vColor, vec3(1.0, .98, .73), max(0.0, 1.0 - radius * 2.0) * vKind * .64);
      gl_FragColor = vec4(color, vAlpha * fade);
    }
  `;

  // Käännä ja linkitä shaderit heti, jotta virhe näkyy käynnistyksessä. Välimuistita
  // attribuutit ja uniformien sijainnit, ettei niitä tarvitse hakea piirron aikana.
  function program(gl, vertexSource, fragmentSource, attributes, uniforms) {
    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    };
    const vertex = compile(gl.VERTEX_SHADER, vertexSource);
    const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
    const result = gl.createProgram();
    gl.attachShader(result, vertex);
    gl.attachShader(result, fragment);
    gl.linkProgram(result);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(result, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(result));
    for (const name of attributes) result[name] = gl.getAttribLocation(result, name);
    for (const name of uniforms) result[name] = gl.getUniformLocation(result, name);
    return result;
  }

  class Renderer {
    constructor(canvas, keepRouteClear = () => false, reconSites = []) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl', { alpha: false, antialias: true, depth: true });
      if (!gl) throw new Error('WebGL ei ole käytettävissä.');
      this.gl = gl;
      this.sky = program(gl, skyVertex, skyFragment, ['aPoint'], ['uForward', 'uRight', 'uUp', 'uLens', 'uSea']);
      this.world = program(gl, worldVertex, worldFragment,
        ['aPosition', 'aNormal', 'aColor'], ['uModel', 'uView', 'uProjection', 'uEye', 'uType', 'uAlpha', 'uTime', 'uSea']);
      this.effects = program(gl, effectVertex, effectFragment,
        ['aPosition', 'aColor', 'aEffect', 'aAlpha'], ['uView', 'uProjection', 'uPointScale']);
      this.quad = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      this.effectBuffer = gl.createBuffer();
      this.tracerBuffer = gl.createBuffer();
      this.pointLimit = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1];

      const shadow = new Mesh();
      for (let i = 0; i < 24; i++) {
        const circle = angle => [Math.cos(angle), 0, Math.sin(angle)];
        shadow.face([[0, 0, 0], circle((i + 1) * TAU / 24), circle(i * TAU / 24)], [0, 0, 0]);
      }
      // Mallien verteksipuskurit ovat staattisia. Alueen esteiden osumadata jää CPU:lle.
      this.colliders = [];
      const { structure, pavement } = crossing(this.colliders);
      const meshes = {
        terrain: terrain(), water: river(), bridge: structure, bridgeRoad: pavement, scenery: decorate(this.colliders, keepRouteClear),
        base: outpost(this.colliders), hull: tank(false), turret: turret(), barrel: barrel(),
        wreckTurret: scorched(turret()), wreckBarrel: scorched(barrel()), looseTrack: looseTrack(),
        drone: drone(), hostileDrone: drone(true), crewThigh: crewThigh(), crewShin: crewShin(), crewBoot: crewBoot(), shadow
      };
      for (const [name, mesh] of Object.entries(meshes)) this[name] = this.upload(mesh);
      this.reconStructures = reconSites.map(site => {
        const build = ruined => {
          const colliders = [];
          const model = this.upload(reconStructure(site, ruined, colliders));
          for (const collider of colliders) this.colliders.push({ ...collider, site, ruined });
          return model;
        };
        return { site, intact: build(false), ruins: build(true) };
      });
      this.crewBodies = [0, 1, 2].map(variant => this.upload(crewBody(variant)));
      this.wreckHulls = [0, 1, 2, 3].map(mask => this.upload(tank(true, mask)));
      this.identity = modelMatrix(0, 0, 0, 0, 1, 1, 1, 0);
      this.resize();
    }

    upload(mesh) {
      const { gl } = this;
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.data), gl.STATIC_DRAW);
      return { buffer, count: mesh.data.length / 9 };
    }

    setSeaLevel(level) {
      this.atSea = !!level;
      if (!level || this.sea) return;
      const samples = sampleHeights(level.terrainHeight);
      const colliders = [], hullColliders = [], tankerColliders = [];
      const mountColliders = [], barrelColliders = [];
      this.sea = {
        samples, colliders, hullColliders, tankerColliders, mountColliders, barrelColliders,
        ground: this.upload(terrain(samples, true)), water: this.upload(seaWater()),
        camp: this.upload(shoreCamp(level, samples, colliders)),
        warship: this.upload(seaVessel(false, hullColliders)), tanker: this.upload(seaVessel(true, tankerColliders)),
        gunMount: this.upload(warshipGunMount(mountColliders)), gunBarrels: this.upload(warshipGunBarrels(barrelColliders)),
        shell: this.upload(warshipShell())
      };
    }

    setTownLevel(level) {
      this.inTown = !!level;
      if (!level || this.town) return;
      const colliders = [];
      const { mesh, paving } = minabMarket(level, colliders);
      this.town = {
        colliders, buildings: this.upload(mesh), paving: this.upload(paving),
        civilians: Array.from({ length: 9 }, (_, index) => this.upload(marketPerson(index))),
        commander: this.upload(marketPerson(0, true)), aiming: this.upload(marketPerson(0, true, true)),
        shotgun: this.upload(playerShotgun())
      };
    }

    surfaceHeight(x, z) {
      if (this.inTown) return 0;
      return this.atSea ? Math.max(0, groundHeight(x, z, this.sea.samples)) : surfaceHeight(x, z);
    }

    vesselImpact(ship, origin, direction, length, gun) {
      if (length <= 0) return Infinity;
      const impact = ({ position, right, up, forward }, colliders, limit) => {
        const toLocal = vector => [dot(vector, right), dot(vector, up), -dot(vector, forward)];
        const local = toLocal(subtract(origin, position));
        const ray = toLocal(direction);
        const end = local.map((value, axis) => value + ray[axis] * limit);
        const low = local.map((value, axis) => Math.min(value, end[axis]));
        const high = local.map((value, axis) => Math.max(value, end[axis]));
        return colliderImpact(local, ray, limit, low, high, colliders);
      };
      const { hullColliders, tankerColliders, mountColliders, barrelColliders } = this.sea;
      const hull = impact({ position: [ship.x, ship.y, ship.z], ...cameraAxes(ship) }, ship.tanker ? tankerColliders : hullColliders, length);
      if (!gun) return hull;
      const { mount, barrels } = warshipGunPose(ship, gun);
      const limit = Math.min(length, hull);
      return Math.min(hull, impact(mount, mountColliders, limit), impact(barrels, barrelColliders, limit));
    }

    // Palauta lähimmän staattisen pinnan etäisyys normalisoitua suuntaa pitkin.
    // Infinity merkitsee vapaata väliä. game.js vertaa tulosta yksiköiden osumaetäisyyksiin.
    worldImpact(origin, direction, length, ignoreSite) {
      if (length <= 0) return Infinity;
      const end = origin.map((value, axis) => value + direction[axis] * length);
      const low = origin.map((value, axis) => Math.min(value, end[axis]));
      const high = origin.map((value, axis) => Math.max(value, end[axis]));
      const sea = this.atSea && this.sea;
      const town = this.inTown && this.town;
      let nearest = town ? Infinity : terrainImpact(origin, direction, length, low, high, sea ? sea.samples : heights);
      if (direction[1] !== 0) {
        const distance = ((sea || town ? 0 : WATER_LEVEL) - origin[1]) / direction[1];
        if (distance >= 0 && distance <= length && distance < nearest) {
          const x = origin[0] + direction[0] * distance;
          const z = origin[2] + direction[2] * distance;
          if (sea || town || Math.abs(z - riverCenter(x)) <= riverHalfWidth(x) + 18) nearest = distance;
        }
      }
      // Vertaa rajauslaatikoita ennen kalliimpia kolmiotestejä.
      return Math.min(nearest, colliderImpact(origin, direction, Math.min(length, nearest), low, high,
        town ? town.colliders : sea ? sea.colliders : this.colliders, ignoreSite));
    }

    // HUD skaalautuu CSS:llä. Rajaa 3D-puskurin pikselitiheys ja leveys,
    // jotta korkean DPI:n näyttö ei kasvata renderöintikuormaa kohtuuttomasti.
    resize() {
      const { canvas, gl } = this;
      const scale = Math.min(window.devicePixelRatio || 1, 1.65, 2000 / Math.max(1, canvas.clientWidth));
      const width = Math.max(1, Math.round(canvas.clientWidth * scale));
      const height = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (this.width === width && this.height === height) return;
      canvas.width = width;
      canvas.height = height;
      this.width = width;
      this.height = height;
      this.aspect = width / height;
      this.projection = new Float32Array([
        1 / (FOV * this.aspect), 0, 0, 0,
        0, 1 / FOV, 0, 0,
        0, 0, (FAR + NEAR) / (NEAR - FAR), -1,
        0, 0, 2 * FAR * NEAR / (NEAR - FAR), 0
      ]);
      gl.viewport(0, 0, width, height);
    }

    // Muunna maailmapiste HUDin 0–1-koordinaateiksi. Jätä reunoille varaa HTML-merkinnöille.
    project(point, camera) {
      const axes = cameraAxes(camera);
      const relative = subtract(point, [camera.x, camera.y, camera.z]);
      const depth = dot(relative, axes.forward);
      if (depth <= NEAR) return null;
      const x = dot(relative, axes.right) / (depth * FOV * this.aspect);
      const y = dot(relative, axes.up) / (depth * FOV);
      if (Math.abs(x) > .96 || Math.abs(y) > .92) return null;
      return [(x + 1) / 2, (1 - y) / 2];
    }

    draw(mesh, model, type = 0, alpha = 1, mode = this.gl.TRIANGLES) {
      const { gl, world } = this;
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
      gl.vertexAttribPointer(world.aPosition, 3, gl.FLOAT, false, 36, 0);
      gl.vertexAttribPointer(world.aNormal, 3, gl.FLOAT, false, 36, 12);
      gl.vertexAttribPointer(world.aColor, 3, gl.FLOAT, false, 36, 24);
      gl.uniformMatrix4fv(world.uModel, false, model);
      gl.uniform1f(world.uType, type);
      gl.uniform1f(world.uAlpha, alpha);
      gl.drawArrays(mode, 0, mesh.count);
    }

    // Piirrä lyhyt jana luodin nykyisestä kärjestä aiemmin kuljettuun suuntaan.
    // Kuljetun matkan rajoitus estää janan ulottumisen laukaisukohdan taakse.
    drawTracers(shots) {
      const vertices = [];
      for (const { position, direction, weapon, traveled } of shots) {
        if (traveled <= 0) continue;
        const length = Math.min(weapon.tracer, traveled);
        const tail = position.map((value, axis) => value - direction[axis] * length);
        vertices.push(...tail, 0, 1, 0, ...tint(weapon.color, .8), ...position, 0, 1, 0, ...weapon.color);
      }
      if (!vertices.length) return;
      const { gl, tracerBuffer } = this;
      gl.bindBuffer(gl.ARRAY_BUFFER, tracerBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.DYNAMIC_DRAW);
      this.draw({ buffer: tracerBuffer, count: vertices.length / 9 }, this.identity, 3, 1, gl.LINES);
    }

    drawCrewShadow(actor) {
      // Sovita pehmeä varjo kaltevaan maahan mittaamalla korko sen reunoilta.
      const x = actor.x - .16, z = actor.z + .12;
      const rx = .53, rz = .61;
      const model = modelMatrix(x, this.surfaceHeight(x, z) + .025, z, 0, rx, 1, rz, 0);
      model[1] = (this.surfaceHeight(x + rx, z) - this.surfaceHeight(x - rx, z)) * .5;
      model[9] = (this.surfaceHeight(x, z + rz) - this.surfaceHeight(x, z - rz)) * .5;
      this.draw(this.shadow, model, 2, .53);
    }

    drawCrew(actor, time) {
      const { x, y, z, yaw } = actor;
      const sinYaw = Math.sin(yaw), cosYaw = Math.cos(yaw);
      const phase = time * 6 + actor.origin;
      let hipY = y + .91 + (actor.moving ? .014 * Math.cos(phase) ** 2 : 0);
      // Valitse ensin kummankin kengän paikka maastosta. Laske lantiota alamäessä
      // tarvittaessa sen verran, että molemmat jalat yltävät askelensa päätepisteeseen.
      const feet = [-1, 1].map(side => {
        const hipX = x + side * .116 * cosYaw, hipZ = z + side * .116 * sinYaw;
        const stride = actor.moving ? side * .23 * Math.sin(phase) : .08 * side;
        const footX = hipX + stride * sinYaw, footZ = hipZ - stride * cosYaw;
        const lift = actor.moving ? .115 * Math.max(0, side * Math.cos(phase)) ** 2 : 0;
        const ankleY = surfaceHeight(footX, footZ) + .10 + lift;
        hipY = Math.min(hipY, ankleY + Math.sqrt((2 * crewLimbLength) ** 2 - stride ** 2));
        return { side, hipX, hipZ, footX, footZ, ankleY, stride };
      });
      this.draw(this.crewBodies[actor.index % this.crewBodies.length], modelMatrix(x, hipY - .91, z, yaw, 1, 1, 1, 0));
      for (const { side, hipX, hipZ, footX, footZ, ankleY, stride } of feet) {
        // Samanpituiset reisi ja sääri muodostavat tasakylkisen kolmion. Sen puolikas
        // antaa polven taivutuksen, kun lonkan ja nilkan välinen etäisyys tunnetaan.
        const drop = hipY - ankleY;
        const legAngle = Math.atan2(stride, drop);
        const bend = Math.acos(clamp(Math.hypot(stride, drop) / (2 * crewLimbLength), 0, 1));
        const thighPitch = legAngle + bend;
        const kneeForward = crewLimbLength * Math.sin(thighPitch);
        this.draw(this.crewThigh, modelMatrix(hipX, hipY, hipZ, yaw, side, 1, 1, thighPitch));
        this.draw(this.crewShin, modelMatrix(hipX + sinYaw * kneeForward, hipY - crewLimbLength * Math.cos(thighPitch),
          hipZ - cosYaw * kneeForward, yaw, 1, 1, 1, legAngle - bend));
        this.draw(this.crewBoot, modelMatrix(footX, ankleY, footZ, yaw, 1, 1, 1, 0));
      }
    }

    drawTankTurret(x, y, z, yaw, pitch, barrelPitch, wreck) {
      const mount = modelMatrix(x, y, z, yaw, 1, 1, 1, pitch);
      this.draw(wreck ? this.wreckTurret : this.turret, mount);
      // Saranan korkeus ja etäisyys tornikehästä kiertyvät tornin mukana.
      // Piippu saa lisäksi oman korotuskulmansa tämän pisteen ympäri.
      const h = tankModel.barrelPivotY, f = tankModel.barrelPivotForward;
      this.draw(wreck ? this.wreckBarrel : this.barrel, modelMatrix(
        x + mount[4] * h - mount[8] * f, y + mount[5] * h - mount[9] * f, z + mount[6] * h - mount[10] * f,
        yaw, 1, 1, 1, pitch + barrelPitch));
    }

    drawMarketPerson(person, time) {
      const { x, y, z, yaw } = person;
      const model = person.commander ? (person.aiming ? this.town.aiming : this.town.commander) :
        this.town.civilians[person.index % this.town.civilians.length];
      if (person.downAt !== null) {
        const progress = clamp((time - person.downAt) / .55, 0, 1);
        this.draw(model, modelMatrix(x, y + .14 * progress, z, yaw, 1, 1, 1, 1.53 * progress));
        return;
      }
      const stride = person.moving ? Math.sin(time * 16 + person.index * 1.78) : 0;
      this.draw(model, modelMatrix(x, y + .055 * Math.abs(stride), z, yaw, 1, 1, 1, person.moving ? -.1 : 0));
      const sine = Math.sin(yaw), cosine = Math.cos(yaw);
      for (const side of [-1, 1]) {
        const swing = side * stride;
        this.draw(this.crewBoot, modelMatrix(x + side * .115 * cosine + .26 * swing * sine,
          y + .10 + .21 * Math.max(0, swing), z + side * .115 * sine - .26 * swing * cosine, yaw, 1, 1, 1, .24 * swing));
      }
    }

    drawPlayerShotgun(camera, axes, town, time) {
      const recoil = Math.max(0, 1 - (time - town.firedAt) / .19);
      const position = [camera.x, camera.y, camera.z].map((value, axis) =>
        value + .22 * axes.right[axis] - .27 * axes.up[axis] + (1.10 - .11 * recoil) * axes.forward[axis]);
      this.gl.disable(this.gl.DEPTH_TEST);
      this.draw(this.town.shotgun, modelMatrix(...position, camera.yaw, .63, .63, .63, camera.pitch + recoil * .12));
      this.gl.enable(this.gl.DEPTH_TEST);
    }

    drawWreck(tank, inView) {
      if (inView(tank.x, tank.y + 1, tank.z, 4.1)) {
        this.draw(this.wreckHulls[tank.detachedTracks], modelMatrix(tank.x, tank.y, tank.z, tank.yaw, 1, 1, 1, .08));
      }
      for (const part of tank.debris) {
        const { x, y, z, yaw, pitch, side } = part;
        if (!inView(x, y, z, side ? 3.4 : 5.8)) continue;
        if (side) {
          this.draw(this.looseTrack, modelMatrix(x, y, z, yaw, side, 1, 1, pitch));
        } else {
          this.drawTankTurret(x, y, z, yaw, pitch, part.barrelPitch, true);
        }
      }
    }

    // Läpinäkyvät savu- ja kipinähiukkaset sekoittuvat takaa eteen.
    // Yksi dynaaminen puskuri ja piirto riittävät kaikille näkyville hiukkasille.
    drawEffects(particles, view, eye) {
      if (!particles.length) return;
      const { gl, effects } = this;
      const samples = particles.map(particle => {
        const age = particle.age / particle.life;
        const distance = (particle.x - eye[0]) ** 2 + (particle.y - eye[1]) ** 2 + (particle.z - eye[2]) ** 2;
        return { particle, age, distance };
      });
      samples.sort((a, b) => b.distance - a.distance);
      const vertices = new Float32Array(samples.length * 9);
      samples.forEach(({ particle, age }, index) => {
        const alpha = particle.kind === 0 ? Math.min(1, age * 10 + .24) * (1 - age) ** 1.5 : (1 - age);
        vertices.set([
          particle.x, particle.y, particle.z, ...particle.color,
          particle.size * (1 + particle.growth * age), particle.kind, alpha * particle.alpha
        ], index * 9);
      });
      gl.useProgram(effects);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.effectBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
      for (const [attribute, size, offset] of [['aPosition', 3, 0], ['aColor', 3, 12], ['aEffect', 2, 24], ['aAlpha', 1, 32]]) {
        gl.enableVertexAttribArray(effects[attribute]);
        gl.vertexAttribPointer(effects[attribute], size, gl.FLOAT, false, 36, offset);
      }
      gl.uniformMatrix4fv(effects.uView, false, view);
      gl.uniformMatrix4fv(effects.uProjection, false, this.projection);
      gl.uniform2f(effects.uPointScale, this.height / (2 * FOV), this.pointLimit);
      gl.drawArrays(gl.POINTS, 0, samples.length);
      for (const attribute of ['aPosition', 'aColor', 'aEffect', 'aAlpha']) gl.disableVertexAttribArray(effects[attribute]);
    }

    render(camera, tanks, allies, hostiles, particles, time, shots, naval, town) {
      this.resize();
      const { gl, sky, world } = this;
      const axes = cameraAxes(camera);
      const eye = [camera.x, camera.y, camera.z];
      const view = viewMatrix(eye, axes);
      // Pallon täytyy olla kokonaan näkymän ulkopuolella ennen kuin yksityiskohtainen
      // malli voidaan ohittaa. Irronneet osat testataan erikseen hylyn rungosta.
      const inView = (x, y, z, radius) => {
        const offset = [x - eye[0], y - eye[1], z - eye[2]];
        const farEdge = dot(offset, axes.forward) + radius;
        return farEdge >= NEAR && Math.abs(dot(offset, axes.right)) <= farEdge * FOV * this.aspect + radius &&
          Math.abs(dot(offset, axes.up)) <= farEdge * FOV + radius;
      };
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(sky);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.enableVertexAttribArray(sky.aPoint);
      gl.vertexAttribPointer(sky.aPoint, 2, gl.FLOAT, false, 0, 0);
      gl.uniform3fv(sky.uForward, axes.forward);
      gl.uniform3fv(sky.uRight, axes.right);
      gl.uniform3fv(sky.uUp, axes.up);
      gl.uniform2f(sky.uLens, FOV * this.aspect, FOV);
      gl.uniform1f(sky.uSea, naval ? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disableVertexAttribArray(sky.aPoint);

      // Taivaan jälkeen läpinäkymätön maailma ja hahmot käyttävät syvyyspuskuria.
      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(world);
      for (const attribute of ['aPosition', 'aNormal', 'aColor']) gl.enableVertexAttribArray(world[attribute]);
      gl.uniformMatrix4fv(world.uView, false, view);
      gl.uniformMatrix4fv(world.uProjection, false, this.projection);
      gl.uniform3fv(world.uEye, eye);
      gl.uniform1f(world.uTime, time);
      gl.uniform1f(world.uSea, naval ? 1 : 0);
      if (town) {
        this.draw(this.town.paving, this.identity);
        this.draw(this.town.buildings, this.identity);
      } else if (naval) {
        this.draw(this.sea.ground, this.identity, 7);
        this.draw(this.sea.water, this.identity, 6);
        this.draw(this.sea.camp, this.identity);
        for (const ship of [naval.warship, ...naval.tankers]) {
          if (!ship.hidden && inView(ship.x, ship.y + 4, ship.z, 34)) {
            this.draw(ship.tanker ? this.sea.tanker : this.sea.warship, modelMatrix(ship.x, ship.y, ship.z, ship.yaw, 1, 1, 1, ship.pitch));
            if (!ship.tanker) {
              const { mount, barrels } = warshipGunPose(ship, naval.gun);
              this.draw(this.sea.gunMount, poseMatrix(mount));
              this.draw(this.sea.gunBarrels, poseMatrix(barrels));
            }
          }
        }
        for (const { position, direction, weapon } of shots) {
          const [dx, dy, dz] = direction;
          this.draw(this.sea.shell, modelMatrix(...position, Math.atan2(dx, -dz), weapon.size, weapon.size, weapon.size,
            Math.atan2(dy, Math.hypot(dx, dz))), 3);
        }
      } else {
        this.draw(this.terrain, this.identity, 1);
        this.draw(this.water, this.identity, 4);
        this.draw(this.bridge, this.identity);
        this.draw(this.bridgeRoad, this.identity, 5);
        this.draw(this.scenery, this.identity);
        this.draw(this.base, this.identity);
        for (const { site, intact, ruins } of this.reconStructures) {
          if (inView(site.x, site.y + 4, site.z, 17)) this.draw(site.destroyedAt === null ? intact : ruins, this.identity);
        }
      }

      // Varjot ja hiukkaset lukevat syvyyttä kirjoittamatta sitä. Muuten läpinäkyvä
      // varjo voisi peittää myöhemmin piirrettävän mallin tai hiukkasen.
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      for (const tank of tanks) {
        this.draw(this.shadow, modelMatrix(tank.x - 1.1, tank.y + .15, tank.z + .85, tank.yaw, 3.1, 1, 4.3, 0), 2, .54);
      }
      for (const actor of hostiles) {
        if (actor.kind === 'crew') this.drawCrewShadow(actor);
      }
      if (town) {
        for (const person of town.people) {
          if (!person.hidden && inView(person.x, person.y + .95, person.z, 1.4)) this.drawCrewShadow(person);
        }
      }
      gl.disable(gl.BLEND);
      gl.depthMask(true);

      for (const tank of tanks) {
        if (tank.destroyedAt !== null) {
          this.drawWreck(tank, inView);
        } else if (inView(tank.x, tank.y + 1.2, tank.z, 5.9)) {
          this.draw(this.hull, modelMatrix(tank.x, tank.y, tank.z, tank.yaw, 1, 1, 1, 0));
          this.drawTankTurret(tank.x, tank.y + tankModel.turretBaseY, tank.z, tank.turret, 0, tank.turretPitch, false);
        }
      }
      for (const ally of allies) {
        if (ally.hidden) continue;
        this.draw(this.drone, modelMatrix(ally.x, ally.y, ally.z, ally.yaw, 1, 1, 1, ally.pitch));
      }
      for (const actor of hostiles) {
        const { x, y, z, yaw } = actor;
        if (actor.kind === 'drone') {
          this.draw(this.hostileDrone, modelMatrix(x, y, z, yaw, 1, 1, 1, actor.pitch));
        } else if (inView(x, y + .95, z, 1.3)) {
          this.drawCrew(actor, time);
        }
      }
      if (town) {
        for (const person of town.people) {
          if (!person.hidden && inView(person.x, person.y + .95, person.z, 2.2)) this.drawMarketPerson(person, time);
        }
      }
      this.drawTracers(shots);
      if (town?.showWeapon) this.drawPlayerShotgun(camera, axes, town, time);
      for (const attribute of ['aPosition', 'aNormal', 'aColor']) gl.disableVertexAttribArray(world[attribute]);

      gl.enable(gl.BLEND);
      gl.depthMask(false);
      this.drawEffects(particles, view, eye);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  }

  // game.js käyttää tätä rajapintaa. Ruudukko, osumapinnat ja shaderit pysyvät yksityisinä.
  window.Flight3D = { Renderer, TAU, bankRoadCenter, bridge, clamp, dot, flightBounds, surfaceHeight, cameraAxes, tankModel,
    warshipGunModel, warshipGunPose };
})();
