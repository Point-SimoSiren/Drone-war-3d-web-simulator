// Tankin runko, torni, piippu ja irtoavat hylynosat.
(() => {
  'use strict';

  const { Mesh, TAU, tint, unit } = window.FlightGeometry;

  // Pelimallin kiinnityspisteet. Myös game.js käyttää näitä irtoavien osien ja suuliekin paikoitukseen.
  const tankModel = {
    hullHalfWidth: 1.82, hullHalfLength: 3.32,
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

  window.TankModels = { tankModel, tank, turret, barrel, scorched, looseTrack };
})();
