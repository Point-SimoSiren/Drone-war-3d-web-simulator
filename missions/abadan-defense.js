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
  advance('tank', -2, -157, 2, 'bridge', 0, 53);
  advance('tank', 3, -173, 15, 'bridge', 0, 57);
  advance('tank', -9, -188, 31, 'bridge', 0, 62);
  advance('tank', 8, -203, 48, 'bridge', 0, 66);
  advance('crew', -16, 5, 0, 'west', -2, 50);
  advance('crew', 21, -1, 13, 'east', 2, 50);
  advance('crew', -42, -16, 31, 'west', -2, 58);

  // Reservi pitää asemansa. Se näkyy maastossa ja voi edelleen reagoida pelaajaan.
  function reserve(kind, positions) {
    for (const [x, z] of positions) {
      ground.push({ kind, station: [x, z], yaw: Math.atan2(base.x - x, z - base.z) });
    }
  }
  reserve('tank', [[-109, -38], [122, -37], [-140, -36], [143, -12], [-196, -6], [203, -8], [-189, -65], [134, -47],
    [-70, -191], [-145, -177], [-217, -172], [126, -184], [210, -162], [73, -305],
    [-151, -407], [13, -374], [177, -414], [81, -486], [-210, -378], [-95, -378],
    [-53, -429], [89, -388], [230, -374], [-166, -470], [-14, -497], [182, -487]]);
  reserve('crew', [[47, -18], [69, -213], [-137, -394], [42, -399], [195, -438]]);

  window.FlightMission = {
    location: 'Abadan, Iran', operation: 'Halukkaiden koalition operaatio',
    title: 'Tukikohdan puolustus',
    briefing: 'Droonitiiminne on komennettu Halukkaiden koalition tukikohtaan Abadaniin. Vahtitorni ilmoittaa panssarivaunuista ja jalkaväestä portin edustalla. Tiedustelun mukaan joen takana odottaa lisää joukkoja.',
    objectiveText: 'Torju hyökkääjät ennen kuin kolme yksikköä läpäisee portin. Tutkan harmaat merkit ovat reserviä, jonka voit jättää asemiinsa.',
    victory: 'Hyökkäys torjuttu', victoryDetail: 'Hyökkäys on torjuttu. Hyvää työtä kaverit!',
    defeat: 'Tukikohta menetetty', defeatDetail: 'Vihollisyksikkö sai tukikohdan hallintaansa. Droonitiimi on määrätty vetäytymään.',
    startLabel: 'Aloita puolustus',
    followUp: {
      title: 'Alueelle jääneet tankit',
      briefing: 'Hyökkäys on torjuttu. Tiedusteludroonit ovat havainneet vihollisen panssarivaunuja yhä alueella. Droonitiimille on uusi komennus.',
      objectiveText: 'Tuhoa alueelle jääneet vihollistankit. Voit hyödyntää tutkaa niiden löytämisessä',
      startLabel: 'Aloita toinen tehtävä',
      quota: 4,
      crewReminder: 'Tehtävänäsi on nyt tuhota vain tankkeja!',
      // Jos reservi on jo kärsinyt suuret tappiot, täydennys
      // saapuu uusista asemista. Aiemman taistelun hylyt jäävät paikoilleen.
      reinforcements: [[-90, -34], [77, -39], [-118, -15], [112, -5]],
      interrupted: 'Tehtävä keskeytetty',
      dispatch: 'Esikunta droonitiimille. Vihollinen on aloittanut vetäytymisen. Loppujen vihollisjoukkojen eliminointitehtävä on keskeytetty.',
      closing: 'Pysy valmiudessa. Esikunta valmistelee tiedustelulentoa kauimmaiseen laaksoon.'
    },
    recon: {
      title: 'Tiedustelu vuorten takana',
      briefing: 'Esikunta droonitiimille. Pohjoisen vuorijonon takana on vuorten välinen laakso. Siellä on ammusvarasto ja vahvasti vartioitu komentokeskus. Lennätte tällä kertaa aseettomalla tiedusteludroonilla.',
      objectiveText: 'Seuraa tutkaa viimeisen harjanteen yli laaksoon. Pidä kumpikin rakennus vuorollaan tähtäimen keskellä, kunnes tunnistus valmistuu. Omat joukot hoitavat iskun.',
      startLabel: 'Aloita tiedustelulento',
      guards: [[-37, -727], [-21, -724], [-3, -728], [-37, -741], [-35, -755], [-18, -754], [-2, -747], [1, -762]],
      victory: 'Abadanin operaatio päättynyt',
      dispatch: 'Esikunta droonitiimille. Osuma ammusvarastoon vahvistettu. Ketjuräjähdys tuhosi myös komentokeskuksen. Kaikki tehtävät Abadanissa on suoritettu.',
      closing: 'Esikunta siirtää droonitiimin rannikolle. Rahtiliikenne odottaa salmen avautumista.'
    },
    naval: {
      title: 'Salmen avaus',
      briefing: 'Esikunta droonitiimille. Öljytankkerit odottavat vuorten ympäröimässä merisalmessa. Sotalaiva tukkii väylän. Nousette rannalta kuorma-auton vierestä osana drooniparvea.',
      objectiveText: 'Seuraa tutkan reittimerkkejä salmen mutkan ympäri. Sotalaiva tulittaa lähestyvää parvea. Osu laivaan, jotta tankkerit pääsevät jatkamaan matkaa.',
      startLabel: 'Aloita meritehtävä',
      victory: 'Salmi avattu',
      dispatch: 'Esikunta droonitiimille. Sotalaiva on uponnut. Öljytankkerit ovat päässeet jatkamaan matkaa salmen läpi.',
      closing: 'Esikunta on saanut uuden tiedustelutiedon Minabista.'
    },
    minab: {
      title: 'Minabin tori',
      briefing: 'Esikunta droonitiimille. Tiedustelun mukaan vihollisjoukkojen komentaja on Minabin torilla siviilien joukossa. Komentajalla on valkoinen kaapu ja valkoinen huivi sekä pistooli kädessään.',
      objectiveText: 'Lennä talojen välissä alle seitsemän metrin korkeudella, jotta komentajaa ei ehditä varoittaa. Tunnista hänet näköhavainnosta ja laukaise haulikko näppäimellä F tai AMMU-painikkeella, kun tähtäyslinja on vapaa.',
      startLabel: 'Aloita Minabin tehtävä',
      victory: 'Minabin tehtävä suoritettu',
      dispatch: 'Esikunta droonitiimille. Komentaja on eliminoitu. Minabin tehtävä on päättynyt.',
      spottedTitle: 'Drooni paljastui',
      spottedDetail: 'Viholliset havaitsivat droonin kattojen yllä ja varoittivat komentajaa. Komentaja pakeni torilta.',
      closing: 'Hyvää työtä. Pysykää valmiudessa uusia komennuksia varten.'
    },
    ground, strength, maxAllies: 1,
    createObjective: units => window.MissionRules.defendBase(units, strength,
      { minX: -5.3, maxX: 5.3, minZ: 46, maxZ: 76 }),
    dronePatrols: [[18, -35, 18, 13, 16, .43], [41, -148, 21, 17, 18, .38],
      [75, -277, 11, 20, 19, .45], [-32, -416, 27, 21, 22, .35]]
  };
})();
