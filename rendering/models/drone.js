// Liittolais- ja vihollisdroonien 3D-malli.
(() => {
  'use strict';

  const { Mesh } = window.FlightGeometry;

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

  window.droneMesh = drone;
})();
