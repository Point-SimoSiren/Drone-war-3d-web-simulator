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
    title: 'Sukellusvene salmessa',
    briefing: 'Esikunta droonitiimille. Vuoristosalmesta on havaittu sukellusvene aiempaa sotalaivaa kauempana. Vihollisdroonit vartioivat salmea. Etsikää veneen tumma siluetti veden alta.',
    objectiveText: 'Lennä salmea pitkin kohteelle ja pudota syvyyspommi vedenalaiseen siluettiin F-näppäimellä tai PUDOTA-painikkeella. Ohi pudonneen pommin jälkeen saat uuden.',
    startLabel: 'Aloita sukellusvenetehtävä',
    fireLabel: 'PUDOTA', fireDescription: 'Pudota syvyyspommi',
    victory: 'Sukellusvene paikannettu',
    dispatch: 'Esikunta droonitiimille. Syvyyspommi osui ja sukellusvene nousi pintaan.',
    closing: 'Sukellusvene pyrkii pakoon. Valmistautukaa jatkotehtävään.',
    createObjective: locateSubmarine
  };
})();
