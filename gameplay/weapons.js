// Vihollistulituksen asetukset.
(() => {
  'use strict';

  const { tankModel } = window.TankModels;
  const { warshipGunModel } = window.StraitWorld;

  // Laukausasetukset ovat yhteiset käyttäytymiselle ja näkyville luotiviivoille.
  // rounds ja interval määrittävät sarjan. cooldown alkaa viimeisen laukauksen jälkeen.
  window.FlightWeapons = {
    crew: {
      range: 37, cooldown: 3.2, speed: 40, size: .31, lift: 1.20, muzzle: .85, spread: .14,
      rounds: 7, interval: .13, tracer: 1.05, color: [1, .86, .32], source: 'Miehistön tulitus'
    },
    tank: {
      range: 62, cooldown: 4.4, speed: 50, size: .80, lift: tankModel.turretBaseY + tankModel.barrelPivotY,
      muzzle: tankModel.barrelLength, spread: .11,
      tracer: 1.5, color: [1, .73, .26], source: 'Tankin tulitus'
    },
    drone: {
      range: 50, cooldown: 2.9, speed: 28, size: .42, lift: 0, muzzle: .76, spread: .13,
      tracer: 1.25, color: [1, .92, .48], source: 'Vihollisdroonin tulitus'
    },
    warship: {
      range: 260, cooldown: 1.50, speed: 180, size: .75, lift: 0, muzzle: warshipGunModel.length, spread: .030,
      rounds: 50, interval: .02, tracer: 5.0, color: [1, .67, .30], source: 'Sotalaivan tulitus'
    },
    commander: {
      range: 25, cooldown: 1.45, speed: 37, size: .35, lift: 1.42, muzzle: .66, spread: .075,
      tracer: 1.12, color: [1, .81, .46], source: 'Komentajan tulitus'
    }
  };
})();
