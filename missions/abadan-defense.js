// Abadanin tehtäväkortti. Ajat ovat sekunteja lennon alusta ja pisteet kartan [x, z] -pareja.
(() => {
  'use strict';
  const { base } = window.FlightLevel;
  const strength = 3;
  const ground = [];
  const lanes = {
    west: [[-27, 24], [-3, 37]],
    east: [[29, 24], [3, 37]],
    bridge: [[0, -149], [0, -76], [0, 27], [0, 39]]
  };

  // Ensimmäinen porras liikkuu heti. Myöhemmät odottavat näkyvissä lähtöalueillaan.
  // Viimeinen piste on portin sisäpuolella, hangaarin ja tornin välissä.
  function advance(kind, x, z, start, lane, endX, endZ) {
    ground.push({ kind, start, speed: kind === 'tank' ? 2.45 : 1.65,
      path: [[x, z], ...lanes[lane], [endX, endZ]] });
  }
  advance('tank', -29, -17, 0, 'west', -3, 55);
  advance('tank', 36, -22, 6, 'east', 3, 54);
  advance('tank', -54, -36, 16, 'west', -3, 64);
  advance('tank', 61, -31, 24, 'east', 3, 65);
  advance('tank', -82, -45, 37, 'west', -2, 60);
  advance('tank', 94, -43, 45, 'east', 2, 60);
  advance('tank', -109, -38, 58, 'west', -3, 68);
  advance('tank', 122, -37, 66, 'east', 3, 69);
  advance('tank', -2, -157, 2, 'bridge', 0, 53);
  advance('tank', 3, -173, 15, 'bridge', 0, 57);
  advance('tank', -9, -188, 31, 'bridge', 0, 62);
  advance('tank', 8, -203, 48, 'bridge', 0, 66);
  advance('crew', -16, 5, 0, 'west', -2, 50);
  advance('crew', 21, -1, 13, 'east', 2, 50);
  advance('crew', -42, -16, 31, 'west', -2, 58);
  advance('crew', 47, -18, 54, 'east', 2, 58);

  // Reservi pitää asemansa. Se näkyy maastossa ja voi edelleen reagoida pelaajaan.
  function reserve(kind, positions) {
    for (const [x, z] of positions) {
      ground.push({ kind, station: [x, z], yaw: Math.atan2(base.x - x, z - base.z) });
    }
  }
  reserve('tank', [[-140, -36], [143, -12], [-196, -6], [203, -8], [-189, -65], [134, -47],
    [-70, -191], [-145, -177], [-217, -172], [126, -184], [210, -162], [73, -305],
    [-151, -407], [13, -374], [177, -414], [81, -486], [-210, -378], [-95, -378],
    [-53, -429], [89, -388], [230, -374], [-166, -470], [-14, -497], [182, -487]]);
  reserve('crew', [[69, -213], [-137, -394], [42, -399], [195, -438]]);

  window.FlightMission = {
    location: 'Abadan, Iran', operation: 'Halukkaiden koalition operaatio',
    title: 'Tukikohdan puolustus',
    briefing: 'Droonitiiminne on komennettu Halukkaiden koalition tukikohtaan Abadaniin. Vartiotorni ilmoittaa panssarivaunuista ja jalkaväestä portin edustalla. Joen takana odottaa lisää joukkoja.',
    objectiveText: 'Torju hyökkääjät ennen kuin kolme yksikköä läpäisee portin. Tutkan harmaat merkit ovat reserviä, jonka voit jättää asemiinsa.',
    victory: 'Hyökkäys torjuttu', victoryDetail: 'Vartiotorni ilmoittaa portin olevan jälleen hallinnassa. Tukikohta piti.',
    defeat: 'Tukikohta menetetty', defeatDetail: 'Kolmas vihollisyksikkö läpäisi portin. Droonitiimi on määrätty vetäytymään.',
    startLabel: 'Aloita puolustus',
    followUp: {
      title: 'Alueelle jääneet tankit',
      briefing: 'Portti on hallinnassa. Vartiotorni on havainnut vihollisen panssarivaunuja yhä alueella. Droonitiimille on uusi komennus.',
      objectiveText: 'Tuhoa alueelle jääneet vihollistankit. Tutkan oranssit neliöt näyttävät vaunujen sijainnit.',
      startLabel: 'Aloita toinen tehtävä',
      quota: 5,
      crewReminder: 'Tehtäväsi on tuhota vain tankkeja.',
      // Jos reservi on jo kärsinyt poikkeuksellisen suuret tappiot, täydennys
      // saapuu uusista asemista. Aiemman taistelun hylyt jäävät paikoilleen.
      reinforcements: [[-90, -34], [77, -39], [-118, -15], [112, -5], [56, -27]],
      interrupted: 'Tehtävä keskeytetty',
      dispatch: 'Esikunta droonitiimille. Vihollinen on aloittanut vetäytymisen. Loppujen vihollisjoukkojen eliminointitehtävä on keskeytetty.',
      closing: 'Peliin seuraa jatkoa pian. Pysy valmiudessa uusia komennuksia varten.'
    },
    ground, strength, maxAllies: 3,
    createObjective: units => window.MissionRules.defendBase(units, strength,
      { minX: -5.3, maxX: 5.3, minZ: 46, maxZ: 76 }),
    dronePatrols: [[18, -35, 18, 13, 16, .43], [41, -148, 21, 17, 18, .38],
      [75, -277, 11, 20, 19, .45], [-32, -416, 27, 21, 22, .35]]
  };
})();
