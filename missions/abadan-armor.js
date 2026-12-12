// Tehtäväkortti ja sen tavoitteen etenemissäännöt.
(() => {
  'use strict';

  function clearArmor(tanks, initialPlayerHits, quota) {
    return {
      targets: tanks.filter(tank => tank.destroyedAt === null),
      personalKills: 0, remaining: 0, outcome: null,
      update(playerHits) {
        this.remaining = this.targets.filter(tank => tank.destroyedAt === null).length;
        this.personalKills = playerHits - initialPlayerHits;
        if (this.personalKills >= quota) this.outcome = 'withdrawal';
      }
    };
  }

  window.FlightMissions.armor = {
    id: 'abadan-armor', level: window.FlightLevel,
    advanceOn: 'withdrawal', continueLevel: true, resumeClearedTanks: 0,
    title: 'Alueelle jääneet tankit',
    briefing: 'Hyökkäys on torjuttu. Tiedusteludroonit ovat havainneet vihollisen panssarivaunuja yhä alueella. Droonitiimille on uusi komennus.',
    objectiveText: 'Tuhoa alueelle jääneet vihollistankit. Voit hyödyntää tutkaa niiden löytämisessä',
    startLabel: 'Aloita toinen tehtävä',
    quota: 4, tankImpactMargin: 2,
    crewReminder: 'Tehtävänäsi on nyt tuhota vain tankkeja!',
    // Jos reservi on jo kärsinyt suuret tappiot, täydennys
    // saapuu uusista asemista. Aiemman taistelun hylyt jäävät paikoilleen.
    reinforcements: [[-90, -34], [77, -39], [-118, -15], [112, -5]],
    interrupted: 'Tehtävä keskeytetty',
    dispatch: 'Esikunta droonitiimille. Vihollinen on aloittanut vetäytymisen. Loppujen vihollisjoukkojen eliminointitehtävä on keskeytetty.',
    closing: 'Pysy valmiudessa. Esikunta valmistelee tiedustelulentoa kauimmaiseen laaksoon.',
    createObjective: clearArmor
  };
})();
