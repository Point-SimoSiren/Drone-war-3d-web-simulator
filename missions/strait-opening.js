// Tehtäväkortti ja sen tavoitteen etenemissäännöt.
(() => {
  'use strict';

  function openStrait(companions) {
    return {
      total: companions + 1, hits: 0, playerHitAt: null, fireAt: null, passageAt: null, outcome: null,
      registerImpact(time) {
        if (this.playerHitAt !== null) return;
        this.playerHitAt = time;
        this.hits = 1;
      },
      impactAt(index) {
        return this.playerHitAt + .78 + index * .34;
      },
      update(time) {
        if (this.playerHitAt === null) return;
        while (this.hits < this.total && time >= this.impactAt(this.hits - 1)) this.hits++;
        if (this.hits < this.total) return;
        if (this.fireAt === null) {
          this.fireAt = this.total === 1 ? this.playerHitAt : this.impactAt(this.total - 2);
          this.passageAt = this.fireAt + 7.6;
        }
        if (time >= this.passageAt + 12) this.outcome = 'won';
      }
    };
  }

  window.FlightMissions.naval = {
    id: 'strait-opening', level: window.StraitLevel,
    title: 'Salmen avaus',
    briefing: 'Esikunta droonitiimille. Öljytankkerit odottavat vuorten ympäröimässä merisalmessa. Sotalaiva tukkii väylän. Nousette rannalta kuorma-auton vierestä osana drooniparvea.',
    objectiveText: 'Seuraa tutkan reittimerkkejä salmen mutkan ympäri. Sotalaiva tulittaa lähestyvää parvea. Osu laivaan, jotta tankkerit pääsevät jatkamaan matkaa.',
    startLabel: 'Aloita meritehtävä',
    victory: 'Salmi avattu',
    dispatch: 'Esikunta droonitiimille. Sotalaiva on uponnut. Öljytankkerit ovat päässeet jatkamaan matkaa salmen läpi.',
    closing: 'Esikunta on saanut uuden tiedustelutiedon Minabista.',
    showSupportNote: true,
    createObjective: openStrait
  };
})();
