// Miehistön pintamallit ja jalkojen osat.
(() => {
  'use strict';

  const { Mesh, TAU, tint, subtract, unit, cross } = window.FlightGeometry;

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

  window.CrewModels = { crewShape, crewBody, crewThigh, crewShin, crewBoot, crewLimbLength };
})();
