// Pelaajan näkymässä näkyvä puutukkinen rinnakkaispiippuinen haulikko.
(() => {
  'use strict';
  const { Mesh } = window.FlightGeometry;
  const { crewShape } = window.CrewModels;

  window.buildPlayerShotgun = () => {
    const mesh = new Mesh();
    const walnut = [.44, .215, .105], steel = [.17, .20, .21], dark = [.074, .084, .088];
    crewShape(mesh, [0,-.105,.83], [0,.013,.18],
      [[0,.105,.145],[.17,.108,.142],[.65,.083,.086],[.84,.066,.059],[1,.094,.084]], walnut, 16);
    mesh.box(0,-.10,.83,.21,.272,.052,dark,.034);
    mesh.box(0,.028,.11,.235,.19,.32,[.40,.42,.40],.036);
    for (const side of [-1, 1]) {
      mesh.cylinder(side*.052,.086,-.59,.05,1.13,steel,'z',20);
      mesh.cylinder(side*.052,.086,-1.157,.034,.007,dark,'z',18);
      mesh.box(side*.114,.049,.12,.012,.025,.17,[.67,.53,.31],.004);
    }
    mesh.box(0,.131,-.61,.034,.02,1.05,steel,.006);
    mesh.box(0,.15,-1.11,.023,.027,.039,[.88,.62,.31],.006);
    crewShape(mesh,[0,-.022,-.65],[0,-.033,-.055],
      [[0,.068,.048],[.15,.098,.067],[.76,.108,.078],[1,.083,.062]], walnut,16);
    for (let i = 0; i < 6; i++) {
      mesh.box(0,-.069,-.46+i*.051,.185,.021,.014,[.30,.155,.084],.004);
    }
    return mesh;
  };
})();
