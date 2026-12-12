// Komentajan kerroksittainen kaapu, kasvonpiirteet ja kolme käsien asentoa.
(() => {
  'use strict';
  const { Mesh, TAU, tint } = window.FlightGeometry;
  const { crewShape } = window.CrewModels;

  window.buildMinabCommander = (pose = 'idle') => {
    const mesh = new Mesh();
    const linen = [.93, .90, .82], scarf = [.99, .97, .90];
    const skin = [.64, .44, .32], hair = [.19, .16, .14], braid = [.64, .49, .27];
    const profile = [[.22, .34, .27], [.36, .34, .26], [.75, .27, .20],
      [1.01, .215, .158], [1.21, .236, .17], [1.43, .29, .176], [1.50, .14, .12]];
    const rings = profile.map(([y, w, d]) => Array.from({ length: 48 }, (_, i) => {
      const a = i * TAU / 48;
      const fold = 1 + .055 * Math.cos(12 * a + y);
      return [w * fold * Math.cos(a), y, d * fold * Math.sin(a)];
    }));
    for (let j = 1; j < rings.length; j++) {
      for (let i = 0; i < 48; i++) {
        const n = (i + 1) % 48;
        const cloth = tint(linen, .96 + .04 * Math.cos(i * TAU / 4));
        mesh.face([rings[j-1][i], rings[j-1][n], rings[j][n], rings[j][i]], cloth, [0, 1, 0]);
      }
    }
    const band = (y, height, rx, rz, color) =>
      crewShape(mesh, [0,y,0], [0,y+height,0], [[0,rx,rz],[1,rx,rz]], color, 24);
    band(.987, .074, .233, .181, [.31, .26, .21]);
    mesh.box(.015, 1.025, -.184, .082, .049, .026, braid, .009);
    crewShape(mesh, [0,1.43,-.03], [0,1.86,-.04],
      [[0,.088,.09],[.29,.116,.107],[.53,.145,.135],[.8,.14,.12],[1,.105,.094]], skin, 18);
    crewShape(mesh, [0,1.52,-.092], [0,1.64,-.09],
      [[0,.063,.071],[.53,.113,.095],[1,.122,.082]], hair, 18);
    crewShape(mesh, [0, 1.644, -.183], [0, 1.732, -.156],
      [[0, .020, .014], [.25, .026, .024], [1, .011, .012]], skin, 10);
    mesh.box(0, 1.626, -.176, .072, .013, .016, tint(hair, .85), .004);
    mesh.box(0, 1.609, -.179, .046, .01, .012, tint(skin, .71), .003);
    for (const side of [-1, 1]) {
      mesh.box(side*.055, 1.727, -.154, .044, .017, .017, [.78, .68, .54], .005);
      mesh.box(side*.054, 1.727, -.163, .017, .016, .010, hair, .003);
      mesh.box(side*.057, 1.754, -.148, .063, .012, .023, hair, .005);
      crewShape(mesh, [side*.18,1.39,.06], [side*.113,1.86,.034],
        [[0,.079,.09],[.35,.082,.11],[.80,.061,.116],[1,.048,.095]], scarf, 14);
    }
    crewShape(mesh, [0,1.77,.003], [0,1.97,.012],
      [[0,.159,.155],[.45,.177,.155],[.84,.147,.128],[1,.092,.088]], scarf, 24);
    band(1.81,.035,.181,.159,hair);
    band(1.85,.022,.177,.157,hair);
    crewShape(mesh, [-.045,1.16,.19], [.03,1.8,.10],
      [[0,.13,.025],[.26,.17,.053],[.79,.154,.057],[1,.12,.064]], scarf, 16);
    for (const side of [-1, 1]) {
      crewShape(mesh, [side * .108, 1.47, -.11], [side * .028, 1.34, -.168],
        [[0, .027, .019], [1, .020, .015]], tint(linen, .86), 10);
    }
    for (const y of [1.32, 1.27, 1.22]) mesh.box(.008, y, -.171, .017, .017, .011, braid, .003);
    for (const side of [-1, 1]) {
      const raised = side === 1 && pose === 'aiming';
      const tucked = side === -1 && pose === 'wounded';
      const elbow = [side*.31, raised ? 1.34 : 1.13, raised ? -.24 : .038];
      const hand = tucked ? [.034,1.09,-.20] : [side*.31,raised ? 1.43 : .94,raised ? -.56 : -.16];
      crewShape(mesh, [side*.225,1.415,0], elbow, [[0,.118,.10],[.55,.10,.093],[1,.079,.084]], linen, 14);
      crewShape(mesh, elbow, hand, [[0,.081,.087],[.83,.078,.073],[1,.068,.064]], linen, 14);
      mesh.box(...hand,.10,.112,.12,skin,.021);
      if (side === 1) {
        mesh.box(hand[0],hand[1]+.049,hand[2]-.077,.088,.075,.255,[.15,.17,.17],.016);
        mesh.box(hand[0],hand[1]-.015,hand[2]+.01,.076,.148,.096,hair,.012);
      }
      crewShape(mesh,[side*.113,.085,0],[side*.115,.43,0],[[0,.064,.071],[1,.080,.081]], [.33,.30,.26],12);
    }
    return mesh;
  };
})();
