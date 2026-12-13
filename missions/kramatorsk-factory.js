// Kahdeksannen tehtävän kenttä ja maahanlasku.
(() => {
  'use strict';
  window.FlightMissions.factory = {
    id: 'kramatorsk-factory', level: window.FactoryLevel,
    title: 'Tehtaan takana',
    briefing: 'Yhdeksän vapaaehtoista irtautuu droonijoukkueesta ja lähtee Ukrainaan. Chinook tuo ryhmän Kramatorskin ulkopuolelle raunioituneen tehtaan taakse. Tehtaan toisella puolella kansainvälinen divisioona pitää asemiaan. Venäläisten juoksuhaudat näkyvät aukion takana.',
    objectiveText: 'Vie tarvikepaketti vuorollaan kolmeen sinisellä viirillä merkittyyn juoksuhaudan pisteeseen. Pudota F-näppäimellä tai PUDOTA-painikkeella. Hae uusi paketti palaamalla tehtaan lastauspisteelle alle seitsemän metrin korkeuteen.',
    startLabel: 'Aloita maahanlasku',
    fireLabel: 'PUDOTA', fireDescription: 'Pudota tarvikepaketti',
    victory: 'Tarvikkeet perillä',
    dispatch: 'Kansainvälisen divisioonan kaikki kolme vastaanottopistettä kuittaavat paketit saapuneiksi.',
    closing: 'Vapaaehtoiset jäävät tehtaan taakse odottamaan seuraavaa vuoroaan.'
  };
})();
