// Tehtäväjärjestys sekä selaimeen tallennettu eteneminen.
(() => {
  'use strict';

  const { defense, armor, recon, naval, town, submarine, submarineStrike, factory, airDefense } = window.FlightMissions;
  const stages = [defense, armor, recon, naval, town, submarine, submarineStrike, factory, airDefense];
  const savePrefix = 'dronewar3d.abadan.mission.';

  function readSavedMission() {
    try {
      const storage = window.localStorage;
      for (let number = stages.length; number >= 2; number--) {
        if (storage.getItem(savePrefix + number) === String(number)) return number;
      }
    } catch {
      return 1;
    }
    return 1;
  }

  function nextMissionNumber(stage, outcome) {
    const index = stages.indexOf(stage);
    if (index < 0 || !stages[index + 1] || outcome !== (stage.advanceOn ?? 'won')) return 0;
    return index + 2;
  }

  function saveMission(number) {
    if (number < 2) return;
    try {
      // Tehtäväkohtaiset merkinnät säilyttävät etenemisen myös eri välilehdillä.
      window.localStorage.setItem(savePrefix + number, String(number));
    } catch {
      // Estetty tai täynnä oleva tallennustila ei estä pelaamista.
    }
  }

  window.FlightCampaign = { stages, readSavedMission, nextMissionNumber, saveMission };
})();
