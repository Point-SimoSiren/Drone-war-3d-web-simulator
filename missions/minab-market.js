// Tehtäväkortti ja sen tavoitteen etenemissäännöt.
(() => {
  'use strict';

  const fallDuration = 1.8;

  function findCommander(alertDelay) {
    return {
      stage: 'market', enteredAt: null, woundedAt: null, hitAt: null, exposedAt: null, outcome: null,
      enter(time) {
        this.enteredAt ??= time;
      },
      confirmHit(time, insideWarehouse) {
        if (this.enteredAt === null || this.outcome) return;
        if (this.stage === 'market') {
          this.woundedAt = time;
          this.exposedAt = null;
          this.stage = 'escape';
        } else if (this.stage === 'warehouse' && insideWarehouse) {
          this.hitAt ??= time;
        }
      },
      finishEscape() {
        if (this.stage === 'escape') this.stage = 'warehouse';
      },
      observeHeight(time, exposed) {
        if (this.stage === 'escape' || this.hitAt !== null || this.outcome) return;
        if (!exposed) {
          this.exposedAt = null;
          return;
        }
        this.exposedAt ??= time;
        if (time >= this.exposedAt + alertDelay) this.outcome = 'lost';
      },
      update(time) {
        if (this.hitAt !== null && time >= this.hitAt + fallDuration + .55) this.outcome = 'won';
      }
    };
  }

  window.FlightMissions.town = {
    id: 'minab-market', level: window.MinabLevel, fallDuration,
    retryOnLost: true, retryLabel: 'Yritä Minabia uudelleen',
    title: 'Minabin tori',
    briefing: 'Esikunta droonitiimille. Tiedustelun mukaan vihollisjoukkojen komentaja on Minabin torilla siviilien joukossa. Komentajalla on valkoinen kaapu ja valkoinen huivi sekä pistooli kädessään.',
    objectiveText: 'Lennä katuja pitkin torille. Jos ylität seitsemän metrin korkeusrajan, sinulla on viisi sekuntia aikaa laskeutua ennen vartijan puhelua. Hauliparvi kantaa vain lähelle. Laukaise F-näppäimellä tai AMMU-painikkeella.',
    startLabel: 'Aloita Minabin tehtävä',
    victory: 'Minabin tehtävä suoritettu',
    dispatch: 'Esikunta droonitiimille. Varastoon paennut komentaja on eliminoitu. Minabin tehtävä on päättynyt.',
    spottedTitle: 'Drooni paljastui',
    spottedDetail: '”Vihollinen uhkaa komentajaa!” Kattovartijan puhelu meni perille. Tehtävä keskeytetty.',
    closing: 'Hyvää työtä. Pysykää valmiudessa uusia komennuksia varten.',
    createObjective: findCommander
  };
})();
