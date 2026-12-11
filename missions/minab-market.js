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
    objectiveText: 'Lennä talojen välissä alle seitsemän metrin korkeudella, jotta komentajaa ei ehditä varoittaa. Tunnista hänet näköhavainnosta ja laukaise haulikko näppäimellä F tai AMMU-painikkeella, kun tähtäyslinja on vapaa.',
    startLabel: 'Aloita Minabin tehtävä',
    victory: 'Minabin tehtävä suoritettu',
    dispatch: 'Esikunta droonitiimille. Komentaja on eliminoitu. Minabin tehtävä on päättynyt.',
    spottedTitle: 'Drooni paljastui',
    spottedDetail: 'Viholliset havaitsivat droonin kattojen yllä ja varoittivat komentajaa. Komentaja pakeni torilta.',
    closing: 'Hyvää työtä. Pysykää valmiudessa uusia komennuksia varten.',
    createObjective: findCommander
  };
})();
