// Finnish is the source language in the mission cards, HUD and HTML.
(() => {
  'use strict';
  const english = {
    'FPV-LENTOSIMULAATTORI': 'FPV FLIGHT SIMULATOR',
    'Tervehdys,': 'Greetings, pilot.',
    'Tervetuloa mukaan erikoisjoukkojen droonijaostoon. Istu alas ja käy läpi tehtävänanto ennen lentoonlähtöä. Nähdään ilmassa, pilotti.':
      'Welcome to the special forces drone unit. Take a seat and read your briefing before takeoff. See you in the air, pilot.',
    'Droonivalvomon tyhjä työpiste ja valvontanäytöt': 'An empty workstation and monitors in the drone control room',
    'Jatka': 'Continue', 'Näytä koko viesti': 'Show full message',
    'Ääni pois': 'Sound off', 'Ääni päällä': 'Sound on',
    'Kytke peliäänet päälle': 'Turn game audio on', 'Kytke peliäänet pois': 'Turn game audio off',
    'Valitse tehtävä': 'Select mission', 'Aloita lento alusta': 'Restart flight', 'Uusi lento': 'New flight',
    'FPV-lentonäkymä': 'FPV flight view', 'Kolmiulotteinen lentokenttä': '3D flight scene',
    'Lentoaika': 'Flight time', 'Tutka näyttää havaitut yksiköt ja tehtävän reittimerkit.': 'Radar showing detected units and mission waypoints.',
    'TUTKA': 'RADAR', 'NOPEUS': 'SPEED', 'KORKEUS': 'ALTITUDE', 'RUNKO': 'HULL', 'LIITTOLAINEN': 'ALLY',
    'KOHDE': 'TARGET', 'LADATAAN': 'RELOADING', 'HAULIKKO VALMIS': 'SHOTGUN READY', 'OSUMA': 'HIT',
    'TEHTÄVÄNANTO': 'MISSION BRIEFING', 'Valitse avattu tehtävä': 'Choose an unlocked mission',
    'Aloita lento': 'Start flight', 'Aloita peli alusta': 'Start a new game', 'Takaisin': 'Back',
    'Tue pelin kehitystä': 'Support game development',
    'Vapaaehtoinen tukimaksu auttaa kehittämään peliä ja tekemään laadukkaampaa jatkosisältöä.':
      'Voluntary contributions support game development and help fund future content.',
    'Lentosauva': 'Flight stick', 'Käännä katsesuuntaa pyyhkäisemällä': 'Swipe to look around',
    'AMMU': 'FIRE', 'Laukaise haulikko': 'Fire shotgun', 'Nouse': 'Ascend', 'Laskeudu': 'Descend',
    'Tauko': 'Pause', 'Pelin ohjaimet': 'Game controls', 'OHJAIMET': 'CONTROLS',
    'Lennä': 'Fly', 'Hiiri': 'Mouse', 'Katso': 'Look', 'Välilyönti': 'Space', 'Korkeus': 'Altitude', 'Haulikko': 'Shotgun',
    'Lennä sauvalla ja käänny pyyhkäisemällä oikealla.': 'Fly with the stick. Swipe on the right to turn.',
    'Tehtävä': 'Mission', 'MENETETTY': 'LOST', 'SUORITETTU': 'COMPLETE', 'KESKEYTETTY': 'ABORTED',
    'VALMIINA': 'READY', 'TAUOLLA': 'PAUSED', 'LENNOSSA': 'IN FLIGHT', 'EI YHTEYTTÄ': 'OFFLINE',
    'Jatka operaatiota': 'Resume campaign', 'Valitse tehtävä, jonka haluat aloittaa alusta.': 'Choose a mission to play from the beginning.',
    'Valitse avattu tehtävä aloitettavaksi alusta.': 'Choose an unlocked mission to restart.',
    'Lento tauolla': 'Flight paused', 'Jatka samasta kohdasta.': 'Resume where you left off.', 'Jatka lentoa': 'Resume flight',
    'Seuraava tehtävänanto': 'Next briefing', 'Palaa tehtävänantoon': 'Return to briefing', 'Omat tankkiosumat': 'Your tank hits',
    'Katso vetämällä hiirellä tai nuolinäppäimillä': 'Drag the mouse or use the arrow keys to look around',
    '3D-näkymä ei käynnistynyt': 'Could not start the 3D view',
    'Avaa sivu WebGL:ää tukevassa selaimessa ja lataa se uudelleen.': 'Open this page in a browser with WebGL support and reload it.',
    '3D-yhteys katkesi': '3D connection lost', 'Peli jatkuu, kun selain palauttaa 3D-yhteyden.': 'The game will resume when the browser restores the 3D connection.',
    'Vuoristosalmi': 'Mountain Strait', 'Kramatorsk, Ukraina': 'Kramatorsk, Ukraine',
    'Tukikohta': 'Base', 'Hyökkääjiä': 'Attackers', 'HYÖKKÄÄJÄ': 'ATTACKER',
    'Tankkeja': 'Tanks', 'TANKKI': 'TANK', 'Omat tankkituhoamiset': 'Your tank kills',
    'Tunnistettu': 'Identified', 'Vaihe': 'Phase', 'Osuma': 'Hit', 'Etsintä': 'Searching',
    'Ohjus matkalla': 'Missile inbound', 'ETSINTÄALUE': 'SEARCH AREA', 'ISKUKOHDE': 'STRIKE TARGET',
    'Vihollisia ilmassa': 'Airborne enemies', 'Pudotuksia': 'Takedowns',
    'PALUU · ALLE 3 M': 'RETURN · BELOW 3 M', 'VIHOLLISDROONI': 'ENEMY DRONE',
    'Kuorma': 'Cargo', 'Maahanlasku': 'Airdrop', 'Kyydissä': 'Loaded', 'Tyhjä': 'Empty', 'Toimitettu': 'Delivered',
    'TOIMITUSPAIKKA': 'DROP ZONE', 'LASTAUS · ALLE 7 M': 'PICKUP · BELOW 7 M',
    'Pakenee': 'Fleeing', 'Etsi varastosta': 'Search the warehouse', 'Kohde': 'Target', 'Komentaja': 'Commander',
    'Paljastunut': 'Spotted', 'VARASTO': 'WAREHOUSE', 'TORI': 'MARKET',
    'Uppoaa': 'Sinking', 'Lento': 'In flight', 'Parvi iskee': 'Swarm attacking', 'Parven osumat': 'Swarm hits',
    'Salmi vapaa': 'Strait clear', 'SALMEN REITTI': 'STRAIT ROUTE', 'SOTALAIVA': 'WARSHIP',
    'Sukellusvene': 'Submarine', 'Takaa-ajo': 'In pursuit', 'Torpedot räjähtävät': 'Torpedoes detonating',
    'SUKELLUSVENE': 'SUBMARINE', 'Nousee pintaan': 'Surfacing',
    'Liittolaisdroonin osuma tankkiin': 'Allied drone hit a tank', 'Osuma tankkiin': 'Tank hit',
    'Vihollisdrooni tuhoutui': 'Enemy drone destroyed', 'Sotilas kukistettu': 'Soldier down', 'Drooni tuhoutui': 'Drone destroyed',
    'Paluu tehtaalle': 'Returning to factory', 'Paluu lähtökadulle': 'Returning to launch street',
    'Paluu rannalle': 'Returning to shore', 'Paluu tukikohtaan': 'Returning to base',
    'Uusi drooni tehtaalla': 'New drone at the factory', 'Uusi drooni lähtökadulla': 'New drone on the launch street',
    'Uusi drooni rannalla': 'New drone on the shore', 'Uusi drooni tukikohdassa': 'New drone at base',
    'Portti murrettu': 'Gate breached', 'Drooni menetettiin ristitulessa': 'Drone lost in crossfire',
    'Osuma ristitulessa': 'Hit by crossfire', 'Miehistön tulitus': 'Infantry fire', 'Tankin tulitus': 'Tank fire',
    'Vihollisdroonin tulitus': 'Enemy drone fire', 'Sotalaivan tulitus': 'Warship fire', 'Komentajan tulitus': 'Commander’s fire',
    'Kohteet tunnistettu': 'Targets identified', 'Omien joukkojen ohjus matkalla': 'Friendly missile inbound',
    'Ammusvarasto tunnistettu': 'Ammunition depot identified', 'Komentokeskus tunnistettu': 'Command center identified',
    'Etsi toinen rakennus': 'Find the other building', 'Osuma ammusvarastoon': 'Ammunition depot hit',
    'Ketjuräjähdys': 'Secondary explosion', 'Komentokeskus ja ammusvarasto tuhottu': 'Command center and ammunition depot destroyed',
    'Vartiovuoro täynnä': 'Patrol quota reached', 'Jatka tai laskeudu tehtaalle': 'Keep patrolling or land at the factory',
    'Ryhmä maassa': 'Team on the ground', 'Drooni valmis': 'Drone ready', 'Kuorma irti': 'Cargo released',
    'Kuorma perillä': 'Cargo delivered', 'Kuorma sivussa': 'Cargo missed the drop zone', 'Hae uusi tehtaalta': 'Collect another package at the factory',
    'Uusi kuorma kyydissä': 'New package on board', 'Komentaja haavoittui': 'Commander wounded',
    'Komentaja eliminoitu': 'Commander eliminated', 'Etsi komentaja varaston sisältä': 'Find the commander inside the warehouse',
    'Komentaja pakeni varastoon': 'Commander fled into the warehouse', 'Lennä sisään ja etsi hänet': 'Fly inside and find him',
    'Liian korkealla': 'Too high', 'Tori': 'Market', 'Etsi valkoinen kaapu, huivi ja pistooli': 'Look for a white robe, scarf and pistol',
    'Parvi iskee sotalaivaan': 'Swarm striking the warship', 'Koko parvi osui': 'All drones hit',
    'Sotalaiva palaa ja uppoaa': 'Warship burning and sinking', 'Öljytankkerit jatkavat matkaa': 'Oil tankers underway',
    'Syvyyspommi pudotettu': 'Depth charge released', 'Sukellusvene nousee pintaan': 'Submarine surfacing',
    'Ohi': 'Miss', 'Uusi syvyyspommi käytettävissä': 'Another depth charge is ready'
  };
  for (const [mission, fields] of Object.entries(window.EnglishMissions)) {
    for (const [field, translation] of Object.entries(fields)) {
      english[window.FlightMissions[mission][field]] = translation;
    }
  }
  const formats = [
    [/^TUNNISTUS (\d+ %)$/, 'SCANNING $1'], [/^Varoitus (\d+ s)$/, 'Warning $1'],
    [/^Korkeusraja (\d+ m)$/, 'Altitude limit $1'], [/^Pudotuksia (\d+)$/, 'Takedowns $1'],
    [/^Tukikohta (\d+ \/ \d+)$/, 'Base $1'], [/^Runko (\d+\s*\/\s*\d+)$/, 'Hull $1'],
    [/^(\d+) tankkia tuhottu$/, '$1 tanks destroyed'], [/^(\d+) sotilasta kukistettu$/, '$1 soldiers down'],
    [/^(.+) tuhosi droonin$/, (_, source) => text(source) + ' destroyed your drone']
  ];
  let language = 'fi';
  function text(value) {
    if (language === 'fi' || typeof value !== 'string') return value;
    if (Object.hasOwn(english, value)) return english[value];
    if (value.includes(' · ')) return value.split(' · ').map(text).join(' · ');
    if (!/[a-zäö]/i.test(value)) return value;
    for (const [pattern, translation] of formats) {
      if (pattern.test(value)) return value.replace(pattern, translation);
    }
    return value;
  }

  function translateScreen(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const original = node.data.trim(), translated = text(original);
      if (original !== translated) node.data = node.data.replace(original, () => translated);
    }
    for (const element of [root, ...root.querySelectorAll('[title], [aria-label], [alt]')]) {
      for (const attr of ['title', 'aria-label', 'alt']) {
        if (element.hasAttribute(attr)) element.setAttribute(attr, text(element.getAttribute(attr)));
      }
    }
  }

  function choose(onChosen) {
    const panel = document.getElementById('language-choice');
    function select(event) {
      const button = event.target.closest('button[data-language]');
      if (!button) return;
      panel.removeEventListener('click', select);
      language = button.dataset.language;
      document.documentElement.lang = language;
      if (language === 'en') {
        document.querySelectorAll('.topbar, #commander-intro, #flight-screen').forEach(translateScreen);
      }
      panel.hidden = true;
      onChosen();
    }
    panel.hidden = false;
    panel.addEventListener('click', select);
    panel.querySelector('button').focus({ preventScroll: true });
  }
  window.FlightLanguage = { text, choose };
})();
