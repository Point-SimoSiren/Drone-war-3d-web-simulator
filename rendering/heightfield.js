// Maastoruudukon näytteet, kolmiopinnat ja osumatestit.
(() => {
  'use strict';

  const { Mesh, clamp, subtract, cross, dot, tint, randomFrom } = window.FlightGeometry;

  const GRID_STEP = 7;
  const GRID_X = -630;
  const GRID_Z = -998;
  const GRID_COLUMNS = 181;
  const GRID_ROWS = 208;

  // Laske ruudukko kerran. Piirto, pintakorkeuden kyselyt ja maasto-osumat lukevat samoja näytteitä.
  const sampleHeights = height => Array.from({ length: GRID_ROWS }, (_, row) =>
    Float32Array.from({ length: GRID_COLUMNS }, (_, column) =>
      height(GRID_X + column * GRID_STEP, GRID_Z + row * GRID_STEP)));

  function groundHeight(x, z, samples) {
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

  // Maasto piirretään kahtena kolmiona ruutua kohti samoista näytteistä kuin maasto-osumat.
  function terrain(samples, coastal = false) {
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

  window.FlightHeightfield = { GRID_X, GRID_STEP, GRID_COLUMNS, sampleHeights, groundHeight, terrainImpact, colliderImpact, terrain };
})();
