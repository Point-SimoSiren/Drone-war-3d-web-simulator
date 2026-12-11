// 3D-vektorit, kameran ja mallien muunnokset sekä proseduraalisen verkon rakenne.
(() => {
  'use strict';

  const TAU = Math.PI * 2;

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

  window.FlightGeometry = { TAU, clamp, dot, cross, subtract, unit, tint, randomFrom, cameraAxes, viewMatrix, modelMatrix, poseMatrix, Mesh };
})();
