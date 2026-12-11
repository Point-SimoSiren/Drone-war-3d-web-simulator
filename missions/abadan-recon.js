// Tehtäväkortti ja sen tavoitteen etenemissäännöt.
(() => {
  'use strict';

  function reconAndStrike(sites) {
    const scanSeconds = 1.15;
    return {
      located: new Set(), scanning: null, scanProgress: 0, launchAt: null, impactAt: null, outcome: null,
      update(time, dt, target) {
        if (this.launchAt !== null) {
          if (time >= this.impactAt + 4.8) this.outcome = 'won';
          return;
        }
        if (target !== this.scanning) {
          this.scanning = target;
          this.scanProgress = 0;
        }
        if (!target || !sites.includes(target) || this.located.has(target)) return;
        this.scanProgress = Math.min(1, this.scanProgress + dt / scanSeconds);
        if (this.scanProgress < 1) return;
        this.located.add(target);
        this.scanning = null;
        this.scanProgress = 0;
        if (this.located.size === sites.length) {
          this.launchAt = time;
          this.impactAt = time + 2.8;
        }
      }
    };
  }

  window.FlightMissions.recon = {
    id: 'abadan-recon', level: window.FlightLevel,
    continueLevel: true, resumeClearedTanks: window.FlightMissions.armor.quota,
    title: 'Tiedustelu vuorten takana',
    briefing: 'Esikunta droonitiimille. Pohjoisen vuorijonon takana on vuorten välinen laakso. Siellä on ammusvarasto ja vahvasti vartioitu komentokeskus. Lennätte tällä kertaa aseettomalla tiedusteludroonilla.',
    objectiveText: 'Seuraa tutkaa viimeisen harjanteen yli laaksoon. Pidä kumpikin rakennus vuorollaan tähtäimen keskellä, kunnes tunnistus valmistuu. Omat joukot hoitavat iskun.',
    startLabel: 'Aloita tiedustelulento',
    guards: [[-37, -727], [-21, -724], [-3, -728], [-37, -741], [-35, -755], [-18, -754], [-2, -747], [1, -762]],
    victory: 'Abadanin operaatio päättynyt',
    dispatch: 'Esikunta droonitiimille. Osuma ammusvarastoon vahvistettu. Ketjuräjähdys tuhosi myös komentokeskuksen. Kaikki tehtävät Abadanissa on suoritettu.',
    closing: 'Esikunta siirtää droonitiimin rannikolle. Rahtiliikenne odottaa salmen avautumista.',
    createObjective: reconAndStrike
  };
})();
