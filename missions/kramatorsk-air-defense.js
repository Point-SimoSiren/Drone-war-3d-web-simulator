// Huoltolentojen jälkeen avautuva ilmataistelu samalla tehdasalueella.
(() => {
  'use strict';
  const returnAfter = 8;
  window.FlightMissions.airDefense = {
    id: 'kramatorsk-air-defense', level: window.FactoryLevel, returnAfter,
    title: 'Tehtaan ilmavartio',
    briefing: 'Huoltodroonit jatkavat lentojaan. Tehtaan ja juoksuhaudan välille on ilmestynyt vihollisdrooneja. Ryhmälläsi on käytössä haulikolla varustettu drooni.',
    objectiveText: 'Torju tutkassa punaisella näkyviä drooneja. Ammu läheltä F-näppäimellä tai AMMU-painikkeella. Kahdeksan pudotuksen jälkeen voit jatkaa ilmavartiota tai päättää lennon laskeutumalla tehtaan lastauspisteelle alle kolmen metrin korkeuteen.',
    startLabel: 'Aloita ilmavartio', fireDescription: 'Laukaise haulikko',
    victory: 'Ilmavartio suoritettu',
    dispatch: 'Drooni on palannut tehtaalle. Huoltoryhmä kuittaa ilmatilan vartioinnin suoritetuksi.',
    closing: 'Vartiovuoro päättyi.'
  };
})();
