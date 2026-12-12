// Tehtäväkortti ja sen tavoitteen etenemissäännöt.
(() => {
  'use strict';

  function findCommander(alertDelay) {
    return {
      enteredAt: null, hitAt: null, exposedAt: null, outcome: null,
      enter(time) {
        this.enteredAt ??= time;
      },
      confirmHit(time) {
        if (this.enteredAt !== null && !this.outcome) this.hitAt ??= time;
      },
      observeHeight(time, exposed) {
        if (this.hitAt !== null || this.outcome) return;
        if (!exposed) {
          this.exposedAt = null;
          return;
        }
        this.exposedAt ??= time;
        if (time >= this.exposedAt + alertDelay) this.outcome = 'lost';
      },
      update(time) {
        if (this.hitAt !== null && time >= this.hitAt + 1.65) this.outcome = 'won';
      }
    };
  }

  window.FlightMissions.town = {
    id: 'minab-market', level: window.MinabLevel,
    retryOnLost: true, retryLabel: 'Yritä Minabia uudelleen',
    title: 'Minabin tori',
    briefing: 'Esikunta droonitiimille. Tiedustelun mukaan vihollisjoukkojen komentaja on Minabin torilla siviilien joukossa. Komentajalla on valkoinen kaapu ja valkoinen huivi sekä pistooli kädessään.',
    objectiveText: 'Lennä katuja pitkin torille. Jos ylität seitsemän metrin korkeusrajan, sinulla on viisi sekuntia aikaa laskeutua ennen vartijan puhelua. Hauliparvi kantaa vain lähelle. Laukaise F-näppäimellä tai AMMU-painikkeella.',
    startLabel: 'Aloita Minabin tehtävä',
    victory: 'Minabin tehtävä suoritettu',
    dispatch: 'Esikunta droonitiimille. Komentaja on eliminoitu. Minabin tehtävä on päättynyt.',
    spottedTitle: 'Drooni paljastui',
    spottedDetail: '”Vihollinen uhkaa komentajaa!” Kattovartijan puhelu meni perille. Tehtävä keskeytetty.',
    closing: 'Hyvää työtä. Pysykää valmiudessa uusia komennuksia varten.',
    createObjective: findCommander
  };
})();
