// Kentän mitat ja maamerkit. Lataa valittu kenttä ennen flight.js:ää.
(() => {
  'use strict';
  // Korkeusverkko jatkuu lentorajojen ulkopuolelle, jotta näkymä ei pääty pelialueen laitaan.
  const flightBounds = { minX: -392, maxX: 392, minZ: -820, maxZ: 196, ceiling: 195 };
  const WATER_LEVEL = -1.4;
  const roadOffset = 42;
  const roadHalfWidth = 5.4;
  const bridge = { x: 0, z: -112.5, halfWidth: 6.4, halfLength: 31.5, deck: 2.6 };
  const northRoad = { bendStart: -147, bendEnd: -222, passX: 72, end: -348 };
  const reconArea = {
    search: { x: -4, z: -716 },
    view: { x: -2, y: 84, z: -666 },
    sites: [
      { id: 'command', name: 'Komentokeskus', x: -19, z: -742 },
      { id: 'depot', name: 'Ammusvarasto', x: 16, z: -757 }
    ]
  };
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
    [-145, -778, 105, 78, 118], [132, -797, 97, 94, 135], [-14, -866, 146, 70, 105],
    [175, 53, 90, 91, 35], [-145, 66, 91, 122, 39], [19, 179, 130, 77, 41],
    [-310, 49, 128, 113, 70], [323, 65, 123, 131, 81]
  ];

  window.FlightLevel = { flightBounds, waterLevel: WATER_LEVEL, roadOffset, roadHalfWidth, bridge, northRoad, hills, reconArea,
    base: { x: 0, z: 77 }, hangar: { x: -15, z: 57 }, tower: { x: 15.7, z: 53.6 } };
})();
