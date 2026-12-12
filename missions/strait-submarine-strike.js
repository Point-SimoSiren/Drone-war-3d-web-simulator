// Pintaan nousseen sukellusveneen pysäyttäminen.
(() => {
  'use strict';

  function strikeSubmarine() {
    return {
      playerHitAt: null, outcome: null,
      registerImpact(time) { this.playerHitAt ??= time; },
      update(time) {
        if (this.playerHitAt !== null && time >= this.playerHitAt + 9) this.outcome = 'won';
      }
    };
  }

  window.FlightMissions.submarineStrike = {
    id: 'strait-submarine-strike', level: window.StraitLevel,
    title: 'Sukellusveneen takaa-ajo',
    briefing: 'Esikunta droonitiimille. Syvyyspommin jälkeen pintaan noussut sukellusvene yrittää paeta salmea pitkin.',
    objectiveText: 'Seuraa tutkaa ja iske sukellusveneeseen räjähtävällä droonilla.',
    startLabel: 'Aloita takaa-ajo',
    victory: 'Sukellusvene tuhottu',
    dispatch: 'Esikunta droonitiimille. Osuma räjäytti sukellusveneen torpedot ja vene upposi.',
    closing: 'Hyvää työtä. Pysykää valmiudessa seuraavaan komennukseen.',
    createObjective: strikeSubmarine
  };
})();
