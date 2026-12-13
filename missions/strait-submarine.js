// Salmen sukellusvenetehtävän tavoite.
(() => {
  'use strict';

  function locateSubmarine() {
    return {
      playerHitAt: null, outcome: null,
      registerImpact(time) { this.playerHitAt ??= time; },
      update(time) {
        if (this.playerHitAt !== null && time >= this.playerHitAt + 11) this.outcome = 'won';
      }
    };
  }

  window.FlightMissions.submarine = {
    id: 'strait-submarine', level: window.StraitLevel,
    title: 'Sukellusvene avomerellä',
    briefing: 'Esikunta droonitiimille. Sukellusveneestä on saatu havainto Vuoristosalmen ulkopuolella. Lentäkää vartioidun salmen läpi avomerelle. Tarkka sijainti on tuntematon.',
    objectiveText: 'Etsi aalloista sukellusveneen himmeä siluetti. Pudota syvyyspommi F-näppäimellä tai PUDOTA-painikkeella. Ohilaukauksen jälkeen saat uuden pommin.',
    startLabel: 'Aloita sukellusvenetehtävä',
    fireLabel: 'PUDOTA', fireDescription: 'Pudota syvyyspommi',
    victory: 'Sukellusvene paikannettu',
    dispatch: 'Esikunta droonitiimille. Syvyyspommi osui ja sukellusvene nousi pintaan.',
    closing: 'Sukellusvene pyrkii pakoon. Valmistautukaa jatkotehtävään.',
    createObjective: locateSubmarine
  };
})();
