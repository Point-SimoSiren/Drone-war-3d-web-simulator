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
  const GRID_Z = -900;
  const GRID_COLUMNS = 181;
  const GRID_ROWS = 194;
  // Korkeusverkko jatkuu lentorajojen ulkopuolelle, jotta näkymä ei pääty pelialueen laitaan.
  const flightBounds = { minX: -392, maxX: 392, minZ: -686, maxZ: 196, ceiling: 195 };
  const WATER_LEVEL = -1.4;
  const roadOffset = 42;
  const roadHalfWidth = 5.4;
  const bridge = { x: 0, z: -112.5, halfWidth: 6.4, halfLength: 31.5, deck: 2.6 };
  const northRoad = { bendStart: -147, bendEnd: -222, passX: 72, end: -348 };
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

  // Kukkulan tiedot ovat [keskipiste X, keskipiste Z, säde X, säde Z, korkeuskerroin].
  // Vierekkäisten kukkuloiden muodot summautuvat vuorijonoiksi ja niitä erottaviksi soliksi.
  const hills = [
    [-84, -89, 49, 56, 23], [-121, -116, 72, 46, 31], [-68, -137, 42, 44, 26],
    [82, -102, 52, 60, 22], [124, -146, 73, 60, 33], [170, -106, 75, 96, 25],
    [-313, -280, 125, 97, 122], [-226, -251, 138, 106, 178], [-158, -277, 112, 101, 182],
    [-84, -238, 98, 91, 166], [-17, -264, 90, 98, 141],
    [153, -246, 85, 100, 131], [218, -281, 107, 108, 199], [298, -237, 135, 125, 154],
    [-333, -405, 102, 135, 162], [-268, -487, 108, 135, 127], [335, -430, 116, 151, 129],
    [-200, -590, 134, 98, 128], [-91, -640, 118, 102, 171], [21, -613, 141, 103, 146],
    [137, -655, 143, 111, 208], [256, -587, 139, 105, 149],
    [175, 53, 90, 91, 35], [-145, 66, 91, 122, 39], [19, 179, 130, 77, 41],
    [-310, 49, 128, 113, 70], [323, 65, 123, 131, 81]
  ];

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
  const heights = Array.from({ length: GRID_ROWS }, (_, row) =>
    Float32Array.from({ length: GRID_COLUMNS }, (_, column) =>
      terrainHeight(GRID_X + column * GRID_STEP, GRID_Z + row * GRID_STEP)));

  function groundHeight(x, z) {
    const gx = clamp((x - GRID_X) / GRID_STEP, 0, GRID_COLUMNS - 1);
    const gz = clamp((z - GRID_Z) / GRID_STEP, 0, GRID_ROWS - 1);
    const column = Math.min(Math.floor(gx), GRID_COLUMNS - 2);
    const row = Math.min(Math.floor(gz), GRID_ROWS - 2);
    const dx = gx - column;
    const dz = gz - row;
    const a = heights[row][column];
    const b = heights[row + 1][column];
    const c = heights[row][column + 1];
    const d = heights[row + 1][column + 1];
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
  function terrainImpact(origin, direction, limit, low, high) {
    const gridIndex = (value, start, size) => clamp(Math.floor((value - start) / GRID_STEP), 0, size - 2);
    const firstColumn = gridIndex(low[0], GRID_X, GRID_COLUMNS);
    const lastColumn = gridIndex(high[0], GRID_X, GRID_COLUMNS);
    const firstRow = gridIndex(low[2], GRID_Z, GRID_ROWS);
    const lastRow = gridIndex(high[2], GRID_Z, GRID_ROWS);
    let impact = Infinity;
    for (let row = firstRow; row <= lastRow; row++) {
      for (let col = firstColumn; col <= lastColumn; col++) {
        const a = heights[row][col];
        const b = heights[row + 1][col];
        const c = heights[row][col + 1];
        const d = heights[row + 1][col + 1];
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
      const getRing = end => Array.from({ length: segments }, (_, index) => {
        const angle = index * TAU / segments;
        const a = Math.cos(angle) * radius;
        const b = Math.sin(angle) * radius;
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
  function terrain() {
    const mesh = new Mesh();
    const rows = heights.map((row, rz) => Array.from(row, (height, cx) =>
      [GRID_X + cx * GRID_STEP, height, GRID_Z + rz * GRID_STEP]));
    const random = randomFrom(23);
    for (let row = 1; row < rows.length; row++) {
      for (let col = 1; col < rows[row].length; col++) {
        const a = rows[row - 1][col - 1];
        const b = rows[row][col - 1];
        const c = rows[row - 1][col];
        const d = rows[row][col];
        const color = tint([.56, .48, .33], .97 + random() * .06);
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
  function decorate(colliders) {
    const mesh = new Mesh(colliders);
    const random = randomFrom(481);
    const scatter = (x, z, size, kind) => {
      const y = groundHeight(x, z);
      const offset = z - riverCenter(x);
      if (Math.abs(offset) < riverHalfWidth(x) + size + 8 ||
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
    const hangarX = -15;
    const hangarZ = 57;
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

    const towerX = 15.7;
    const towerZ = 53.6;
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

  function tankPaint(wreck) {
    return {
      tracks: wreck ? [.12, .12, .10] : [.22, .23, .18],
      wheels: wreck ? [.20, .17, .14] : [.37, .39, .29],
      hull: wreck ? [.25, .21, .16] : [.42, .45, .29],
      trim: wreck ? [.21, .17, .14] : [.57, .56, .37]
    };
  }

  // Sama telamalli toimii kiinnitettynä runkoon ja irrallaan maastossa.
  function tankTrack(mesh, { tracks, wheels, hull, trim }, side, x, y) {
    mesh.box(x, y + .64, .02, .94, 1.12, 5.62, tracks, .23, .98);
    mesh.box(x, y + 1.22, -.04, 1.03, .23, 5.61, trim, .16);
    mesh.box(x, y + .97, .68, .99, .28, 3.17, tint(hull, .88), .07);
    for (const z of [-2.27, -1.40, -.49, .43, 1.34, 2.26]) {
      mesh.cylinder(x + side * .41, y + .59, z, .37, .18, wheels, 'x');
      mesh.cylinder(x + side * .52, y + .59, z, .16, .08, tracks, 'x', 8);
    }
  }

  // Hylyn telamaskin bitit 1 ja 2 jättävät vasemman tai oikean telan mallista pois.
  function tank(wreck, detachedTracks = 0) {
    const mesh = new Mesh();
    const paint = tankPaint(wreck);
    const { tracks, hull, trim } = paint;
    for (const side of [-1, 1]) {
      if (!(detachedTracks & (side < 0 ? 1 : 2))) tankTrack(mesh, paint, side, side * 1.62, 0);
    }
    mesh.box(0, 1.26, 0, 3.66, 1.19, 5.29, hull, .51, .84);
    mesh.box(0, 1.84, 1.45, 2.53, .15, 1.30, trim, .17);
    mesh.box(0, 1.55, -2.52, 2.82, .22, .37, tint(hull, .72), .12);
    for (const x of [-.79, 0, .79]) mesh.box(x, 1.96, 1.55, .54, .08, .74, tint(tracks, .94), .04);
    for (const x of [-1.12, 1.12]) {
      mesh.box(x, 1.55, -2.60, .24, .14, .10, wreck ? tracks : [.79, .70, .44], .03);
      mesh.box(x, 1.42, 2.60, .22, .13, .08, wreck ? tracks : [.57, .29, .15], .03);
    }
    if (wreck) {
      mesh.cylinder(0, 1.93, 0, 1.23, .16, trim, 'y', 12);
      mesh.cylinder(0, 2.01, 0, .94, .035, [.075, .069, .055], 'y', 12);
    }
    return mesh;
  }

  function looseTrack() {
    const mesh = new Mesh();
    tankTrack(mesh, tankPaint(true), 1, 0, -.64);
    return mesh;
  }

  function scorched(mesh) {
    for (let vertex = 0; vertex < mesh.data.length; vertex += 9) {
      mesh.data[vertex + 6] *= .64;
      mesh.data[vertex + 7] *= .61;
      mesh.data[vertex + 8] *= .55;
    }
    return mesh;
  }

  function turret() {
    const mesh = new Mesh();
    const olive = [.43, .47, .31];
    mesh.cylinder(0, .10, 0, 1.27, .23, [.28, .32, .22], 'y', 12);
    mesh.box(0, .48, -.10, 2.67, .86, 2.82, olive, .56, .76);
    mesh.box(0, .52, -1.32, .93, .57, .74, [.34, .37, .24], .11);
    mesh.cylinder(.59, .93, .43, .37, .17, [.33, .38, .26], 'y', 10);
    mesh.box(-.55, .91, .26, .55, .19, .61, [.52, .55, .35], .12);
    mesh.box(-.71, 1.12, .77, .05, .49, .05, [.23, .25, .19]);
    return mesh;
  }

  // Piipun erillinen malli saa game.js:n antaman korotuskulman ilman tornin kallistamista.
  function barrel() {
    const mesh = new Mesh();
    mesh.cylinder(0, 0, -2.54, .135, 2.35, [.38, .41, .26], 'z', 8);
    mesh.cylinder(0, 0, -3.70, .19, .43, [.30, .32, .22], 'z', 8);
    mesh.cylinder(0, 0, -3.93, .123, .04, [.12, .15, .12], 'z', 8);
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
    uniform float uType, uAlpha, uTime;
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
      if (uType == 4.0) {
        vec2 point = vWorld.xz;
        float flow = point.x - uTime * 2.8;
        float wave = sin(flow * .42 + point.y * .53) + .56 * sin(flow * .16 - point.y * .88);
        float ripples = noise(vec2(flow * .22, point.y * .66) + vec2(0.0, uTime * .10));
        float shore = riverWidth(point.x) - abs(point.y - riverCenter(point.x));
        base = mix(vec3(.30, .49, .43), base, smoothstep(-1.0, 9.0, shore));
        vec3 view = normalize(uEye - vWorld);
        float reflection = pow(1.0 - abs(view.y), 3.0);
        base = mix(base, vec3(.45, .63, .66), .56 * reflection);
        base += vec3(.17, .24, .24) * (smoothstep(.42, .94, ripples) * .34 + wave * .048);
        normal = normalize(vec3(.06 * wave, 1.0, .13 * (ripples - .5)));
      }
      if (uType == 5.0) {
        base = asphalt(abs(vWorld.x - ${bridge.x.toFixed(1)}), vWorld.z, ${bridge.halfWidth}, 1.0, noise(vWorld.xz * 1.38));
      }
      float lambert = max(0.0, dot(normal, normalize(vec3(.66, .34, -.66))));
      vec3 light = vec3(.65, .68, .69) + vec3(.58, .49, .37) * lambert + max(normal.y, 0.0) * .11;
      vec3 color = base * light;
      float distance = length(vWorld - uEye);
      float fog = 1.0 - exp(-distance * .0028);
      vec3 haze = mix(vec3(.66, .63, .52), vec3(.80, .72, .56), smoothstep(12.0, 100.0, vWorld.y));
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
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl', { alpha: false, antialias: true, depth: true });
      if (!gl) throw new Error('WebGL ei ole käytettävissä.');
      this.gl = gl;
      this.sky = program(gl, skyVertex, skyFragment, ['aPoint'], ['uForward', 'uRight', 'uUp', 'uLens']);
      this.world = program(gl, worldVertex, worldFragment,
        ['aPosition', 'aNormal', 'aColor'], ['uModel', 'uView', 'uProjection', 'uEye', 'uType', 'uAlpha', 'uTime']);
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
        terrain: terrain(), water: river(), bridge: structure, bridgeRoad: pavement, scenery: decorate(this.colliders),
        base: outpost(this.colliders), hull: tank(false), turret: turret(), barrel: barrel(),
        wreckTurret: scorched(turret()), wreckBarrel: scorched(barrel()), looseTrack: looseTrack(),
        drone: drone(), hostileDrone: drone(true), crewThigh: crewThigh(), crewShin: crewShin(), crewBoot: crewBoot(), shadow
      };
      const upload = mesh => {
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.data), gl.STATIC_DRAW);
        return { buffer, count: mesh.data.length / 9 };
      };
      for (const [name, mesh] of Object.entries(meshes)) this[name] = upload(mesh);
      this.crewBodies = [0, 1, 2].map(variant => upload(crewBody(variant)));
      this.wreckHulls = [0, 1, 2, 3].map(mask => upload(tank(true, mask)));
      this.identity = modelMatrix(0, 0, 0, 0, 1, 1, 1, 0);
      this.resize();
    }

    // Palauta lähimmän staattisen pinnan etäisyys normalisoitua suuntaa pitkin.
    // Infinity merkitsee vapaata väliä. game.js vertaa tulosta yksiköiden osumaetäisyyksiin.
    worldImpact(origin, direction, length) {
      if (length <= 0) return Infinity;
      const end = origin.map((value, axis) => value + direction[axis] * length);
      const low = origin.map((value, axis) => Math.min(value, end[axis]));
      const high = origin.map((value, axis) => Math.max(value, end[axis]));
      let nearest = terrainImpact(origin, direction, length, low, high);
      if (direction[1] !== 0) {
        const distance = (WATER_LEVEL - origin[1]) / direction[1];
        if (distance >= 0 && distance <= length && distance < nearest) {
          const x = origin[0] + direction[0] * distance;
          const z = origin[2] + direction[2] * distance;
          if (Math.abs(z - riverCenter(x)) <= riverHalfWidth(x) + 18) nearest = distance;
        }
      }
      // Vertaa rajauslaatikoita ennen kalliimpia kolmiotestejä.
      for (const collider of this.colliders) {
        const { low: min, high: max, points } = collider;
        if (high[0] < min[0] || low[0] > max[0] || high[2] < min[2] || low[2] > max[2] ||
            high[1] < min[1] || low[1] > max[1]) continue;
        for (let i = 0; i < points.length; i += 3) {
          const distance = triangleImpact(origin, direction, Math.min(length, nearest), points[i], points[i + 1], points[i + 2]);
          nearest = Math.min(nearest, distance);
        }
      }
      return nearest;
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
      const model = modelMatrix(x, surfaceHeight(x, z) + .025, z, 0, rx, 1, rz, 0);
      model[1] = (surfaceHeight(x + rx, z) - surfaceHeight(x - rx, z)) * .5;
      model[9] = (surfaceHeight(x, z + rz) - surfaceHeight(x, z - rz)) * .5;
      this.draw(this.shadow, model, 2, .53);
    }

    drawCrew(actor, time) {
      const { x, y, z, yaw } = actor;
      const sinYaw = Math.sin(yaw), cosYaw = Math.cos(yaw);
      const phase = time * 6 + actor.origin;
      let hipY = y + .91 + .014 * Math.cos(phase) ** 2;
      // Valitse ensin kummankin kengän paikka maastosta. Laske lantiota alamäessä
      // tarvittaessa sen verran, että molemmat jalat yltävät askelensa päätepisteeseen.
      const feet = [-1, 1].map(side => {
        const hipX = x + side * .116 * cosYaw, hipZ = z + side * .116 * sinYaw;
        const stride = side * .23 * Math.sin(phase);
        const footX = hipX + stride * sinYaw, footZ = hipZ - stride * cosYaw;
        const lift = .115 * Math.max(0, side * Math.cos(phase)) ** 2;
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

    drawWreck(tank) {
      this.draw(this.wreckHulls[tank.detachedTracks], modelMatrix(tank.x, tank.y, tank.z, tank.yaw, 1, 1, 1, .08));
      for (const part of tank.debris) {
        const { x, y, z, yaw, pitch, side } = part;
        const model = modelMatrix(x, y, z, yaw, side || 1, 1, 1, pitch);
        if (side) {
          this.draw(this.looseTrack, model);
        } else {
          this.draw(this.wreckTurret, model);
          // Siirrä piipun tyveä tornin paikallista Y-akselia pitkin myös tornin kallistuessa.
          const barrelModel = modelMatrix(x + model[4] * .51, y + model[5] * .51, z + model[6] * .51,
            yaw, 1, 1, 1, pitch + part.barrelPitch);
          this.draw(this.wreckBarrel, barrelModel);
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

    render(camera, tanks, ally, hostiles, particles, time, shots) {
      this.resize();
      const { gl, sky, world } = this;
      const axes = cameraAxes(camera);
      const eye = [camera.x, camera.y, camera.z];
      const view = viewMatrix(eye, axes);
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
      this.draw(this.terrain, this.identity, 1);
      this.draw(this.water, this.identity, 4);
      this.draw(this.bridge, this.identity);
      this.draw(this.bridgeRoad, this.identity, 5);
      this.draw(this.scenery, this.identity);
      this.draw(this.base, this.identity);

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
      gl.disable(gl.BLEND);
      gl.depthMask(true);

      for (const tank of tanks) {
        if (tank.destroyedAt !== null) {
          this.drawWreck(tank);
        } else {
          this.draw(this.hull, modelMatrix(tank.x, tank.y, tank.z, tank.yaw, 1, 1, 1, 0));
          this.draw(this.turret, modelMatrix(tank.x, tank.y + 1.79, tank.z, tank.turret, 1, 1, 1, 0));
          this.draw(this.barrel, modelMatrix(tank.x, tank.y + 2.30, tank.z, tank.turret, 1, 1, 1, tank.turretPitch));
        }
      }
      if (ally) {
        this.draw(this.drone, modelMatrix(ally.x, ally.y, ally.z, ally.yaw, 1, 1, 1, ally.pitch));
      }
      for (const actor of hostiles) {
        const { x, y, z, yaw } = actor;
        if (actor.kind === 'drone') {
          this.draw(this.hostileDrone, modelMatrix(x, y, z, yaw, 1, 1, 1, actor.pitch));
        } else {
          // Ohita yksityiskohtaisen hahmon osat vasta, kun koko hahmo on kuvan ulkopuolella.
          const offset = [x - eye[0], y + .95 - eye[1], z - eye[2]];
          const farEdge = dot(offset, axes.forward) + 1.3;
          if (farEdge >= NEAR && Math.abs(dot(offset, axes.right)) <= farEdge * FOV * this.aspect + 1.3 &&
              Math.abs(dot(offset, axes.up)) <= farEdge * FOV + 1.3) this.drawCrew(actor, time);
        }
      }
      this.drawTracers(shots);
      for (const attribute of ['aPosition', 'aNormal', 'aColor']) gl.disableVertexAttribArray(world[attribute]);

      gl.enable(gl.BLEND);
      gl.depthMask(false);
      this.drawEffects(particles, view, eye);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  }

  // game.js käyttää tätä rajapintaa. Ruudukko, osumapinnat ja shaderit pysyvät yksityisinä.
  window.Flight3D = { Renderer, TAU, bankRoadCenter, bridge, clamp, dot, flightBounds, surfaceHeight, cameraAxes };
})();
