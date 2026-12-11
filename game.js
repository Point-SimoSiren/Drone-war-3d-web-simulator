// Pelisilmukka, ohjaus, yksiköiden toiminta, HUD ja äänet.
// Yksittäisen lennon tila pysyy muistissa tämän tiedoston sisällä.
(() => {
  'use strict';

  const { Renderer, TAU, clamp, dot, flightBounds, surfaceHeight, cameraAxes, tankModel, warshipGunModel,
    warshipGunPose } = window.Flight3D;
  const mission = window.FlightMission;
  const stages = [mission, mission.followUp, mission.recon, mission.naval, mission.minab];
  const strait = window.StraitLevel;
  const minab = window.MinabLevel;
  const missionSavePrefix = 'dronewar3d.abadan.mission.';
  const savedMission = readSavedMission();
  let assignment = mission;
  const { positionGround, nearPath, clearArmor, reconAndStrike, openStrait, findCommander } = window.MissionRules;
  const { base, reconArea } = window.FlightLevel;
  const reconSites = (reconArea?.sites ?? []).map(site => ({ ...site, y: surfaceHeight(site.x, site.z), destroyedAt: null }));
  const depot = reconSites.find(site => site.id === 'depot');
  const command = reconSites.find(site => site.id === 'command');
  const searchArea = reconArea && { ...reconArea.search, y: surfaceHeight(reconArea.search.x, reconArea.search.z) };
  const stations = mission.ground.filter(order => order.station).map(order => order.station)
    .concat(mission.followUp?.reinforcements ?? [], mission.recon?.guards ?? []);
  const routes = mission.ground.filter(order => order.path).map(order => order.path);
  const keepRouteClear = (x, z, radius) => routes.some(path => nearPath(path, x, z, radius)) ||
    stations.some(([sx, sz]) => Math.hypot(sx - x, sz - z) <= radius) ||
    reconSites.some(site => Math.hypot(site.x - x, site.z - z) <= radius + 14);
  // HUD on HTML-kerros 3D-näkymän päällä. Tunnisteet vastaavat index.html:ää.
  const byId = id => document.getElementById(id);
  const viewport = byId('viewport');
  const canvas = byId('scene');
  const start = byId('start');
  const startLabel = start.querySelector('span');
  const restartCampaign = byId('restart-campaign');
  const overlayTitle = byId('overlay-title');
  const overlayDetail = byId('overlay-detail');
  const flightState = byId('flight-state').lastElementChild;
  const reticle = byId('reticle');
  const targetLock = byId('target-lock');
  const hullLabel = byId('hull');
  const eventLabel = byId('flight-event');
  const waypoint = byId('waypoint');
  const waypointDistance = byId('waypoint-distance');
  const touchFire = byId('touch-fire');
  const maxAllies = mission.maxAllies;
  const markerTemplate = byId('ally-marker-template');
  const allyMarkers = Array.from({ length: maxAllies }, () => {
    const marker = markerTemplate.content.firstElementChild.cloneNode(true);
    viewport.append(marker);
    return marker;
  });
  const radar = byId('radar').getContext('2d');
  // Syötetapahtumat päivittävät tilan. moveCamera lukee sen kerran simulaatioaskelta kohti.
  const drag = { id: null, x: 0, y: 0 };
  const touch = { x: 0, y: 0, up: false, down: false };
  const keys = new Set();
  const coarsePointer = window.matchMedia('(pointer: coarse)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pad = (value, digits = 2) => String(value).padStart(digits, '0');
  const random = (low, high) => low + Math.random() * (high - low);
  // Etäisyydet ovat pelimetrejä ja ajastukset simulaation sekunteja.
  const baseSafeRadius = 32;
  const arrivalDistance = 36;
  const respawnDelay = 2.7;
  const maxHull = 3;
  const hitRecovery = 1.05;
  const droneRadii = [1.32, .48, 1.06];
  const crewRadii = [.54, 1.03, .55];
  const crewImpactRadius = 3;
  const wreckTurretRadii = [1.54, .69, 1.56];
  const looseTrackRadii = [.34, .58, tankModel.trackHalfLength];
  const turretTurnRate = 1.8;
  const barrelPitchRate = 1.2;
  const shotgun = { range: 24, size: 1.15, cooldown: .82, color: [1, .77, .39] };
  // Laukausasetukset ovat yhteiset käyttäytymiselle ja näkyville luotiviivoille.
  // rounds ja interval määrittävät sarjan. cooldown alkaa viimeisen laukauksen jälkeen.
  const weapons = {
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
      range: 148, cooldown: 1.1, speed: 74, size: .98, lift: 0, muzzle: warshipGunModel.length, spread: .024,
      rounds: 8, interval: .12, tracer: 5.0, color: [1, .67, .30], source: 'Sotalaivan tulitus'
    },
    commander: {
      range: 25, cooldown: 1.45, speed: 37, size: .35, lift: 1.42, muzzle: .66, spread: .075,
      tracer: 1.12, color: [1, .81, .46], source: 'Komentajan tulitus'
    }
  };
  // Infinity ajastimessa tarkoittaa, ettei kyseistä tapahtumaa ole vielä ajastettu.
  // Tankin destroyedAt === null merkitsee, että tankki on yhä toiminnassa.
  let renderer;
  let naval = null;
  let town = null;
  let camera, tanks, allies, hostiles, particles, shots, time, nextAlly, respawnAt, hitUntil, eventUntil, playerHits, objective;
  let hull, damageUntil, nextEnemyShot;
  let phase = 'ready';
  let lastCrewHit = -Infinity;
  let pointerWasLocked = false;
  let previousFrame = performance.now();
  let redraw = true;
  let nextHud = 0;
  let audio;
  let rotorTone;
  let rotorVolume;
  let shipShotNoise;
  let soundEnabled = false;

  // Vältä DOM-kirjoitusta, kun esimerkiksi HUDin sekuntilukema on ennallaan.
  function setText(element, value) {
    if (element.textContent !== value) element.textContent = value;
  }

  // Asteikko jatkuu kumpaankin suuntaan yli 0°/360°-kohdan, jotta ikkunan reunat pysyvät täynnä.
  const compass = byId('compass-scale');
  for (let heading = -60; heading <= 420; heading += 5) {
    const tick = document.createElement('span');
    const wrapped = (heading + 360) % 360;
    const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[wrapped];
    tick.className = 'compass-tick' + (heading % 15 === 0 ? ' major' : '');
    tick.style.left = heading * 2.3 + 'px';
    if (heading % 15 === 0) tick.textContent = label || pad(wrapped, 3);
    compass.append(tick);
  }

  function positionHostile(actor) {
    if (actor.order) {
      positionGround(actor, time, surfaceHeight);
      actor.pitch = 1;
      return;
    }
    const [centerX, centerZ, radiusX, radiusZ, clearance, rate] = actor.route;
    const angle = actor.origin + time * rate;
    actor.x = centerX + radiusX * Math.cos(angle);
    actor.z = centerZ + radiusZ * Math.sin(angle);
    actor.y = surfaceHeight(actor.x, actor.z) + clearance;
    actor.y += 1.5 * Math.sin(angle * 2);
    actor.yaw = Math.atan2(-radiusX * Math.sin(angle), -radiusZ * Math.cos(angle));
    actor.pitch = 0;
  }

  function readSavedMission() {
    try {
      const storage = window.localStorage;
      for (let number = stages.length; number >= 2; number--) {
        if (stages[number - 1] && storage.getItem(missionSavePrefix + number) === String(number)) return number;
      }
    } catch {
      return 1;
    }
    return 1;
  }

  function nextMissionNumber() {
    if (assignment === mission && objective.outcome === 'won' && mission.followUp) return 2;
    if (assignment === mission.followUp && objective.outcome === 'withdrawal' && mission.recon) return 3;
    if (assignment === mission.recon && objective.outcome === 'won' && mission.naval) return 4;
    if (assignment === mission.naval && objective.outcome === 'won' && mission.minab) return 5;
    return 0;
  }

  function saveMission(number) {
    if (number < 2) return;
    try {
      // Tehtäväkohtaiset merkinnät säilyttävät etenemisen myös eri välilehdillä.
      window.localStorage.setItem(missionSavePrefix + number, String(number));
    } catch {
      // Estetty tai täynnä oleva tallennustila ei estä pelaamista.
    }
  }

  // Uusi lento aloittaa operaation alusta. Droonin korvaaminen kesken tehtävän
  // käyttää spawnDronea ja säilyttää kentän, vihollistappiot sekä lentoajan.
  function resetFlight() {
    lastCrewHit = -Infinity;
    assignment = mission;
    naval = null;
    town = null;
    renderer.setSeaLevel(null);
    renderer.setTownLevel(null);
    time = 0;
    nextAlly = Infinity;
    nextEnemyShot = 0;
    nextHud = 0;
    hitUntil = 0;
    eventUntil = 0;
    playerHits = 0;
    for (const site of reconSites) site.destroyedAt = null;
    setText(byId('location'), mission.location);
    setText(byId('operation'), '- ' + mission.operation);
    allies = [];
    particles = [];
    spawnDrone();
    tanks = mission.ground.filter(order => order.kind === 'tank').map(createTank);
    const soldiers = mission.ground.filter(order => order.kind === 'crew').map(order => ({ kind: 'crew', order }));
    const drones = mission.dronePatrols.map(route => ({ kind: 'drone', route }));
    hostiles = [...soldiers, ...drones].map(createHostile);
    objective = mission.createObjective([...tanks, ...hostiles.filter(actor => actor.order)]);
    updateCount();
    eventLabel.hidden = true;
    setPhase('ready');
    updateHud();
  }

  function createTank(order, index) {
    const tank = {
      order, index, destroyedAt: null, detachedTracks: 0, debris: [], turretPitch: 0,
      nextDust: time + index * .026, nextSmoke: 0, nextShot: time + 1.4 + (index % 4) * .5
    };
    positionGround(tank, time, surfaceHeight);
    tank.turret = tank.yaw;
    return tank;
  }

  function createHostile(unit, index) {
    const actor = { ...unit, index, origin: .58 + index * 1.84, destroyedAt: null,
      nextShot: time + 1 + (index % 4) * .45, roundsLeft: 0 };
    positionHostile(actor);
    return actor;
  }

  function prepareFollowUp() {
    assignment = mission.followUp;
    setText(byId('operation'), '– Tehtävä 2 · ' + assignment.title);
    const missing = Math.max(0, assignment.quota - tanks.filter(tank => tank.destroyedAt === null).length);
    for (const station of assignment.reinforcements.slice(0, missing)) {
      tanks.push(createTank({ kind: 'tank', station, yaw: Math.atan2(base.x - station[0], station[1] - base.z) }, tanks.length));
    }
    objective = clearArmor(tanks, playerHits, assignment.quota);
    objective.update(playerHits);
    allies = [];
    nextAlly = Infinity;
    spawnDrone();
    eventLabel.hidden = true;
    updateCount();
    setPhase('ready');
    updateHud();
  }

  function prepareRecon() {
    assignment = mission.recon;
    objective = reconAndStrike(reconSites);
    for (const station of assignment.guards ?? []) {
      const [x, z] = station;
      const order = { station, yaw: Math.atan2(base.x - x, z - base.z) };
      hostiles.push(createHostile({ kind: 'crew', order, guard: true }, hostiles.length));
    }
    setText(byId('operation'), '– Tehtävä 3 · ' + assignment.title);
    allies = [];
    spawnDrone();
    eventLabel.hidden = true;
    updateCount();
    setPhase('ready');
    updateHud();
  }

  function prepareNaval() {
    assignment = mission.naval;
    renderer.setSeaLevel(strait);
    time = 0;
    nextEnemyShot = 0;
    nextHud = 0;
    hitUntil = 0;
    tanks = [];
    hostiles = [];
    particles = [];
    const warship = { ...strait.warship, y: 0, pitch: 0 };
    const gun = { yaw: Math.PI, pitch: 0, nextShot: 0, roundsLeft: 0, nextBarrel: -1 };
    const [x, y, z] = warshipGunPose(warship, gun).barrels.position;
    Object.assign(gun, { x, y, z });
    naval = {
      warship, gun,
      tankers: strait.tankers.map(({ z, offset }) => ({ ...strait.channelPoint(z, offset), y: 0, pitch: 0, tanker: true })),
      crew: strait.crew.map(([x, z], index) => ({
        x, y: renderer.surfaceHeight(x, z), z, yaw: .65 + index * .85, kind: 'crew', index, origin: 0
      })),
      nextEffectAt: 0, waypointIndex: 0
    };
    objective = openStrait(strait.formation.length);
    setText(byId('location'), strait.location);
    setText(byId('operation'), '– Tehtävä 4 · ' + assignment.title);
    spawnDrone();
    eventLabel.hidden = true;
    updateCount();
    setPhase('ready');
    updateHud();
  }

  function prepareMinab() {
    assignment = mission.minab;
    naval = null;
    renderer.setSeaLevel(null);
    renderer.setTownLevel(minab);
    time = 0;
    nextEnemyShot = 0;
    nextHud = 0;
    hitUntil = 0;
    tanks = [];
    allies = [];
    hostiles = [];
    particles = [];
    const person = (order, index, commander = false) => {
      const [[x, z]] = order.path;
      return { x, y: 0, z, order, index, commander, yaw: commander ? Math.PI : index * 1.13,
        downAt: null, nextShot: 0, roundsLeft: 0 };
    };
    const civilians = minab.crowd.map((order, index) => person(order, index));
    const commander = person(minab.commander, civilians.length, true);
    town = { civilians, commander, people: [...civilians, commander], firedAt: -Infinity, nextShot: 0, fireQueued: false };
    objective = findCommander(minab.alertDelay);
    setText(byId('location'), minab.location);
    setText(byId('operation'), '– Tehtävä 5 · ' + assignment.title);
    spawnDrone();
    eventLabel.hidden = true;
    updateCount();
    setPhase('ready');
    updateHud();
  }

  // Tyhjennä ilmassa olevat laukaukset ja palauta runko, kun pelaaja saa uuden droonin.
  function spawnDrone() {
    const launch = town ? minab.launch : naval ? strait.launch : base;
    const { x, z, clearance = 5.3 } = launch;
    const firstWaypoint = naval && strait.waypoints[0];
    const yaw = firstWaypoint ? Math.atan2(firstWaypoint.x - x, z - firstWaypoint.z) : launch.yaw ?? 0;
    const pitch = naval ? 0 : launch.pitch ?? -.060;
    camera = { x, z, y: renderer.surfaceHeight(x, z) + clearance, yaw, pitch, vx: 0, vy: 0, vz: 0 };
    if (town) town.nextShot = time;
    if (naval) {
      naval.waypointIndex = 0;
      allies = strait.formation.map(([dx, dy, dz]) => ({
        x: x + dx, y: Math.max(camera.y + dy, renderer.surfaceHeight(x + dx, z + dz) + 2.2),
        z: z + dz, yaw, pitch: 0
      }));
    }
    respawnAt = Infinity;
    shots = [];
    damageUntil = 0;
    setHull(maxHull);
  }

  function setHull(value) {
    hull = value;
    viewport.dataset.hull = String(value);
    setText(hullLabel, String(value));
  }

  // Sama tilamuutos ohjaa HTML-kerrosta, kosketusohjainten näkyvyyttä ja ääntä.
  function setPhase(next) {
    phase = next;
    viewport.dataset.state = next;
    const resultLabel = { lost: 'MENETETTY', won: 'SUORITETTU', withdrawal: 'KESKEYTETTY' };
    setText(flightState, { ready: 'VALMIINA', resume: 'VALMIINA', playing: 'LENNOSSA', paused: 'TAUOLLA', finished: resultLabel[objective?.outcome], error: 'EI YHTEYTTÄ' }[next]);
    overlayTitle.hidden = next === 'playing';
    const withdrawal = next === 'finished' && objective.outcome === 'withdrawal';
    const operationComplete = next === 'finished' && objective.outcome === 'won' &&
      (assignment === mission.recon || assignment === mission.naval || assignment === mission.minab);
    byId('briefing-objective').hidden = next !== 'ready' && !withdrawal && !operationComplete;
    overlayDetail.hidden = next === 'playing';
    start.hidden = next === 'error';
    touchFire.hidden = !town;
    byId('fire-key-hint').hidden = !town;
    restartCampaign.hidden = next !== 'resume';
    const advances = next === 'finished' && nextMissionNumber() > 0;
    for (const marker of allyMarkers) marker.hidden = true;
    if (next === 'resume') {
      const savedAssignment = stages[savedMission - 1];
      setText(overlayTitle, 'Jatka operaatiota');
      setText(overlayDetail, savedAssignment.title);
      setText(startLabel, 'Jatka tehtävästä ' + savedMission);
    } else if (next === 'paused') {
      setText(overlayTitle, 'Lento tauolla');
      setText(overlayDetail, 'Jatka samasta kohdasta.');
      setText(startLabel, 'Jatka lentoa');
    } else if (next === 'finished' && town && objective.outcome === 'lost') {
      setText(overlayTitle, assignment.spottedTitle);
      setText(overlayDetail, assignment.spottedDetail);
      setText(startLabel, 'Yritä Minabia uudelleen');
      eventLabel.hidden = true;
    } else if (withdrawal || operationComplete) {
      setText(overlayTitle, withdrawal ? assignment.interrupted : assignment.victory);
      const reminder = withdrawal && lastCrewHit === time ? ' ' + assignment.crewReminder : '';
      setText(overlayDetail, assignment.dispatch + reminder);
      setText(byId('briefing-objective'), assignment.closing);
      setText(startLabel, advances ? 'Seuraava tehtävänanto' : 'Aloita peli alusta');
      eventLabel.hidden = true;
    } else if (next === 'finished') {
      const won = objective.outcome === 'won';
      setText(overlayTitle, won ? mission.victory : mission.defeat);
      setText(overlayDetail, (won ? mission.victoryDetail : mission.defeatDetail) + ' Omat tankkiosumat ' + playerHits + '.');
      setText(startLabel, advances ? 'Seuraava tehtävänanto' : 'Palaa tehtävänantoon');
      eventLabel.hidden = true;
    } else if (next === 'ready') {
      setText(overlayTitle, assignment.title);
      setText(overlayDetail, assignment.briefing);
      setText(byId('briefing-objective'), assignment.objectiveText);
      setText(startLabel, assignment.startLabel);
    }
    if (next !== 'playing') {
      clearInput();
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    }
    updateAudio();
    redraw = true;
  }

  // Keskeytys tai törmäys voi katkaista ohjauksen ennen näppäimen vapautustapahtumaa.
  function clearInput() {
    keys.clear();
    if (town) town.fireQueued = false;
    drag.id = null;
    Object.assign(touch, { x: 0, y: 0, up: false, down: false });
    byId('touch-stick').firstElementChild.style.transform = '';
  }

  function notice(message, duration = 2.6) {
    setText(eventLabel, message);
    eventLabel.hidden = false;
    eventUntil = time + duration;
  }

  // Hiiren lukitus pyydetään käyttäjän aloitus- tai jatkamisklikkauksesta.
  // Vetäminen ja nuolinäppäimet toimivat myös silloin, kun lukitusta ei saada.
  function requestMouse() {
    if (coarsePointer.matches || !canvas.requestPointerLock) return;
    try {
      canvas.requestPointerLock()?.catch(() => pointerFallback());
    } catch {
      pointerFallback();
    }
  }

  function pointerFallback() {
    if (phase === 'playing' && time >= eventUntil) notice('Katso vetämällä hiirellä tai nuolinäppäimillä', 4);
  }

  function startFlight() {
    if (phase === 'resume' || phase === 'finished') {
      const fromSave = phase === 'resume';
      const retryMinab = phase === 'finished' && town && objective.outcome === 'lost';
      const number = fromSave ? savedMission : retryMinab ? 5 : nextMissionNumber();
      if (fromSave && number < 4) {
        // Tallennus sisältää vain tehtävän numeron. Aloita vastaavasta reservistä.
        const cleared = number === 3 ? mission.followUp.quota : 0;
        tanks = tanks.filter(tank => !tank.order.path).slice(cleared);
        hostiles = hostiles.filter(actor => !actor.order?.path);
      }
      if (number === 2) prepareFollowUp();
      else if (number === 3) prepareRecon();
      else if (number === 4) prepareNaval();
      else if (number === 5) prepareMinab();
      else resetFlight();
      return;
    }
    if (phase !== 'ready' && phase !== 'paused') return;
    if (soundEnabled) audio?.resume().catch(() => {});
    start.blur();
    setPhase('playing');
    requestMouse();
  }

  function pause() {
    if (phase === 'playing') setPhase('paused');
  }

  function updateCount() {
    if (town) {
      setText(byId('status-label'), 'Kohde');
      setText(byId('base-strength'), 'Komentaja');
      setText(byId('remaining-label'), 'Vaihe');
      const status = objective.exposedAt === null ? 'Etsintä' : 'Havaitaan';
      setText(byId('remaining'), objective.outcome === 'lost' ? 'Paljastunut' : objective.hitAt === null ? status : 'Osuma');
      setText(byId('waypoint-label'), 'TORI');
      touchFire.disabled = respawnAt !== Infinity || time < town.nextShot || objective.hitAt !== null || objective.outcome !== null;
      return;
    }
    if (naval) {
      setText(byId('status-label'), 'Parven osumat');
      setText(byId('base-strength'), objective.hits + ' / ' + objective.total);
      setText(byId('remaining-label'), 'Vaihe');
      const underway = objective.passageAt !== null && time >= objective.passageAt;
      const status = objective.fireAt !== null ? 'Uppoaa' : objective.playerHitAt === null ? 'Lento' : 'Parvi iskee';
      setText(byId('remaining'), underway ? 'Salmi vapaa' : status);
      setText(byId('waypoint-label'), naval.waypointIndex < strait.waypoints.length ? 'SALMEN REITTI' : 'SOTALAIVA');
      return;
    }
    if (assignment === mission.recon) {
      setText(byId('status-label'), 'Tunnistettu');
      setText(byId('base-strength'), objective.located.size + ' / ' + reconSites.length);
      setText(byId('remaining-label'), 'Vaihe');
      const impact = depot.destroyedAt !== null;
      setText(byId('remaining'), impact ? 'Osuma' : objective.launchAt === null ? 'Etsintä' : 'Ohjus matkalla');
      setText(byId('waypoint-label'), objective.launchAt === null ? 'ETSINTÄALUE' : 'ISKUKOHDE');
      return;
    }
    const clearing = assignment === mission.followUp;
    setText(byId('status-label'), clearing ? 'Omat tankkituhoamiset' : 'Tukikohta');
    setText(byId('remaining-label'), clearing ? 'Tankkeja' : 'Hyökkääjiä');
    setText(byId('waypoint-label'), clearing ? 'TANKKI' : 'HYÖKKÄÄJÄ');
    setText(byId('remaining'), String(objective.remaining));
    setText(byId('base-strength'), clearing ? objective.personalKills + ' / ' + assignment.quota : objective.strength + ' / ' + mission.strength);
  }

  function distanceToUnit(unit) {
    return Math.hypot(unit.x - camera.x, unit.z - camera.z);
  }

  function nearestAttacker() {
    let nearest = null;
    let distance = Infinity;
    for (const unit of objective.targets) {
      if (unit.destroyedAt !== null) continue;
      const current = distanceToUnit(unit);
      if (current >= distance) continue;
      nearest = unit;
      distance = current;
    }
    return nearest;
  }

  function waypointTarget() {
    if (town) return objective.enteredAt === null ? minab.market : null;
    if (naval) return objective.playerHitAt === null ? strait.waypoints[naval.waypointIndex] ?? naval.warship : null;
    if (assignment !== mission.recon) return nearestAttacker();
    return objective.launchAt === null ? searchArea : depot;
  }

  // Tutka näyttää vaakasuoran etäisyyden pelaajaan ja kääntyy katsesuunnan mukana.
  function radarDraw() {
    const size = 256;
    const center = 128;
    const radius = 111;
    const range = 146;
    radar.clearRect(0, 0, size, size);
    radar.save();
    radar.beginPath();
    radar.arc(center, center, radius, 0, TAU);
    radar.clip();
    radar.fillStyle = '#17221acd';
    radar.fillRect(0, 0, size, size);
    radar.strokeStyle = '#bcd0a459';
    radar.lineWidth = 2;
    radar.beginPath();
    radar.moveTo(center, center - radius);
    radar.lineTo(center, center + radius);
    radar.moveTo(center - radius, center);
    radar.lineTo(center + radius, center);
    radar.stroke();
    for (const ring of [37, 74, radius - 1]) {
      radar.beginPath();
      radar.arc(center, center, ring, 0, TAU);
      radar.stroke();
    }
    const sweep = -Math.PI / 2 + time * .95;
    radar.fillStyle = '#c9f09825';
    radar.beginPath();
    radar.moveTo(center, center);
    radar.arc(center, center, radius, sweep - .49, sweep);
    radar.closePath();
    radar.fill();
    radar.strokeStyle = '#c9f0988c';
    radar.beginPath();
    radar.moveTo(center, center);
    radar.lineTo(center + Math.cos(sweep) * radius, center + Math.sin(sweep) * radius);
    radar.stroke();
    const sine = Math.sin(camera.yaw);
    const cosine = Math.cos(camera.yaw);
    const mark = (object, color, shape) => {
      const x = object.x - camera.x;
      const z = object.z - camera.z;
      const distance = Math.hypot(x, z);
      if (shape !== 'arrow' && distance > range) return;
      const u = x * cosine + z * sine;
      const v = -x * sine + z * cosine;
      radar.fillStyle = color;
      // Kaukaisen tankin suunta näkyy reunalla. Vain lähialueen kohteet saavat paikkamerkin.
      if (shape === 'arrow') {
        const dx = u / distance;
        const dy = v / distance;
        const edge = radius - 7;
        radar.beginPath();
        radar.moveTo(center + dx * edge, center + dy * edge);
        radar.lineTo(center + dx * (edge - 10) - dy * 6, center + dy * (edge - 10) + dx * 6);
        radar.lineTo(center + dx * (edge - 10) + dy * 6, center + dy * (edge - 10) - dx * 6);
        radar.closePath();
        radar.fill();
        return;
      }
      const px = center + u * radius / range;
      const py = center + v * radius / range;
      if (shape === 'square') {
        radar.fillRect(px - 4, py - 4, 8, 8);
      } else if (shape === 'diamond') {
        radar.beginPath();
        radar.moveTo(px, py - 6);
        radar.lineTo(px + 5, py);
        radar.lineTo(px, py + 6);
        radar.lineTo(px - 5, py);
        radar.closePath();
        radar.fill();
      } else {
        radar.beginPath();
        radar.arc(px, py, shape === 'dot' ? 3 : 5, 0, TAU);
        radar.fill();
      }
    };
    for (const tank of tanks) {
      if (tank.destroyedAt === null) mark(tank, assignment === mission.followUp || tank.order.path ? '#f4c38e' : '#93968a', 'square');
    }
    const target = waypointTarget();
    if (town) {
      if (target) mark(target, '#a3e6ee', distanceToUnit(target) > range ? 'arrow' : 'circle');
    } else if (naval) {
      if (target) {
        const ship = target === naval.warship;
        const shape = distanceToUnit(target) > range ? 'arrow' : ship ? 'square' : 'circle';
        mark(target, ship ? '#f4c38e' : '#d6f69c', shape);
      }
      for (const ship of naval.tankers) mark(ship, '#a3e6ee', 'square');
    } else if (assignment === mission.recon) {
      mark(target, '#a3e6ee', distanceToUnit(target) > range ? 'arrow' : 'circle');
      for (const site of objective.located) mark(site, '#a3e6ee', 'square');
    } else if (target && distanceToUnit(target) > range) {
      mark(target, '#f4c38e', 'arrow');
    }
    for (const actor of hostiles) {
      const reserve = actor.order && !actor.order.path && !actor.guard;
      mark(actor, reserve ? '#93968a' : '#ff8975', actor.kind === 'drone' ? 'diamond' : 'dot');
    }
    for (const ally of allies) if (!ally.hidden) mark(ally, '#d6f69c', 'circle');
    radar.fillStyle = '#eef2c8';
    radar.beginPath();
    radar.moveTo(center, center - 10);
    radar.lineTo(center + 7, center + 7);
    radar.lineTo(center, center + 3);
    radar.lineTo(center - 7, center + 7);
    radar.closePath();
    radar.fill();
    radar.restore();
  }

  // Käännä säde yksikön koordinaatistoon ja skaalaa ellipsoidi yksikköpalloksi.
  // Pienempi juuri on ensimmäinen osuma. Osumaetäisyys on 0, jos säde alkaa pallon sisältä.
  function actorImpact(actor, lift, radii, origin, direction, limit) {
    const [radiusX, radiusY, radiusZ] = radii;
    const sine = Math.sin(actor.yaw);
    const cosine = Math.cos(actor.yaw);
    const x = origin[0] - actor.x;
    const z = origin[2] - actor.z;
    const offset = [(x * cosine + z * sine) / radiusX, (origin[1] - actor.y - lift) / radiusY, (z * cosine - x * sine) / radiusZ];
    const ray = [(direction[0] * cosine + direction[2] * sine) / radiusX, direction[1] / radiusY, (direction[2] * cosine - direction[0] * sine) / radiusZ];
    const a = dot(ray, ray);
    const b = dot(offset, ray);
    const c = dot(offset, offset) - 1;
    const discriminant = b * b - a * c;
    if (discriminant < 0) return Infinity;
    const distance = c <= 0 ? 0 : (-b - Math.sqrt(discriminant)) / a;
    return distance >= 0 && distance <= limit ? distance : Infinity;
  }

  // Hylky jää osumakohteeksi. HUDin tähtäys käyttää laajentamatonta osuma-aluetta.
  function firstTankImpact(origin, direction, limit, padding = 0) {
    let nearest = null;
    for (const tank of tanks) {
      const wreck = tank.destroyedAt !== null;
      const lift = wreck ? .79 : 1.22;
      const width = tank.detachedTracks === 3 ? 1.43 : 1.82;
      const radii = [width + padding, lift + .11 + padding, 3.32 + padding];
      const distance = actorImpact(tank, lift, radii, origin, direction, limit);
      if (distance === Infinity) continue;
      nearest = { tank, distance };
      limit = distance;
    }
    return nearest;
  }

  function aimedTank(origin, aim, range, padding = 0) {
    if (respawnAt !== Infinity) return null;
    const target = firstTankImpact(origin, aim, range, padding);
    if (!target || target.tank.destroyedAt !== null || renderer.worldImpact(origin, aim, target.distance) !== Infinity) return null;
    return target.tank;
  }

  function updateHud() {
    const heading = ((camera.yaw * 180 / Math.PI % 360) + 360) % 360;
    const seconds = Math.floor(time);
    setText(byId('bearing'), pad(Math.round(heading) % 360, 3) + '°');
    compass.style.transform = 'translateX(' + (-heading * 2.3) + 'px)';
    setText(byId('flight-time'), pad(Math.floor(seconds / 60)) + ':' + pad(seconds % 60));
    setText(byId('speed'), pad(Math.round(Math.hypot(camera.vx, camera.vy, camera.vz) * 3.6)));
    // Mittaa korkeus alapuoliseen osumapintaan. Sillan alla lukema tulee esimerkiksi vedestä.
    const altitude = town ? camera.y : renderer.worldImpact([camera.x, camera.y, camera.z], [0, -1, 0], activeBounds().ceiling + 10);
    setText(byId('altitude'), pad(Math.round(altitude === Infinity ? 0 : altitude)));
    radarDraw();
  }

  function placeMarker(element, point) {
    element.hidden = !point;
    if (point) {
      element.style.left = point[0] * 100 + '%';
      element.style.top = point[1] * 100 + '%';
    }
  }

  // Tähtäimen lukitus tarkistaa näkölinjan. Reittimerkki antaa suunnan tavoitealueelle
  // myös silloin, kun itse tankkia ei näe maaston takaa.
  function updateMarkers() {
    const recon = assignment === mission.recon;
    const scanning = recon && objective.scanning !== null;
    const origin = [camera.x, camera.y, camera.z];
    const forward = cameraAxes(camera).forward;
    reticle.hidden = (recon && objective.launchAt !== null) || (!!naval && objective.playerHitAt !== null);
    let locked = scanning;
    if (!recon && !naval && !town) locked = aimedTank(origin, forward, 170) !== null;
    if (naval && !reticle.hidden && respawnAt === Infinity) {
      const impact = renderer.vesselImpact(naval.warship, origin, forward, 175, naval.gun);
      locked = impact !== Infinity && flightObstruction(origin, forward, impact) === Infinity;
    }
    reticle.classList.toggle('locked', locked);
    reticle.classList.toggle('hit', !recon && time < hitUntil);
    reticle.classList.toggle('market-aim', !!town && phase === 'playing' && respawnAt === Infinity && objective.hitAt === null);
    viewport.classList.toggle('taking-fire', time + hitRecovery - .24 < damageUntil);
    viewport.classList.toggle('height-alert', !!town && phase === 'playing' && objective.exposedAt !== null);
    const feedback = town ? time < town.nextShot ? 'LADATAAN' : 'HAULIKKO VALMIS' : 'KOHDE';
    setText(targetLock, scanning ? 'TUNNISTUS ' + Math.floor(objective.scanProgress * 100) + ' %' : time < hitUntil ? 'OSUMA' : feedback);
    const nearest = waypointTarget();
    const distance = nearest && distanceToUnit(nearest);
    const showWaypoint = respawnAt === Infinity && phase === 'playing' &&
      (recon ? objective.launchAt === null && distance > 33 : distance > 8);
    const zonePoint = showWaypoint && renderer.project([nearest.x, nearest.y + 6, nearest.z], camera);
    placeMarker(waypoint, zonePoint);
    if (zonePoint) setText(waypointDistance, Math.round(distance) + ' m');
    allyMarkers.forEach((marker, index) => {
      const ally = allies[index];
      placeMarker(marker, !naval && ally && phase === 'playing' && renderer.project([ally.x, ally.y + .78, ally.z], camera));
    });
  }

  // Hiukkaset ovat visuaalisia. kind 0 on savu tai pöly ja kind 1 on kipinä tai välähdys.
  function particle(x, y, z, vx, vy, vz, color, size, life, kind, growth, alpha, gravity = 0) {
    particles.push({ x, y, z, vx, vy, vz, color, size, life, kind, growth, alpha, gravity, age: 0 });
  }

  // Sama ehto estää uuden tulituksen ja pelaajan saamat osumat tukikohdassa sekä paluuviiveen aikana.
  function playerExposed() {
    if (respawnAt !== Infinity) return false;
    if (town) return objective.hitAt === null;
    if (naval) return objective.playerHitAt === null;
    return Math.hypot(camera.x - base.x, camera.z - base.z) > baseSafeRadius;
  }

  function flightObstruction(origin, direction, length) {
    let impact = renderer.worldImpact(origin, direction, length);
    if (naval) {
      for (const ship of naval.tankers) impact = Math.min(impact, renderer.vesselImpact(ship, origin, direction, length));
    }
    if (town) {
      for (const person of town.civilians) {
        if (!person.hidden) impact = Math.min(impact, actorImpact(person, .95, crewRadii, origin, direction, Math.min(length, impact)));
      }
    }
    return impact;
  }

  function turnTankTurret(tank, yaw, pitch, dt) {
    // Kierrä lyhintä reittiä myös silloin, kun kulma ylittää ±π:n rajan.
    const yawDelta = yaw - tank.turret;
    const turn = Math.atan2(Math.sin(yawDelta), Math.cos(yawDelta));
    const tilt = pitch - tank.turretPitch;
    const yawStep = turretTurnRate * dt;
    const pitchStep = barrelPitchRate * dt;
    const yawAligned = Math.abs(turn) <= yawStep;
    tank.turret = yawAligned ? yaw : tank.turret + Math.sign(turn) * yawStep;
    tank.turretPitch += clamp(tilt, -pitchStep, pitchStep);
    return yawAligned && Math.abs(tilt) <= pitchStep;
  }

  function turnWarshipGun(gun, yaw, pitch, dt) {
    const targetYaw = yaw - naval.warship.yaw;
    const delta = targetYaw - gun.yaw;
    const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
    const tilt = pitch - gun.pitch;
    const yawStep = 3.1 * dt, pitchStep = 2.2 * dt;
    const aligned = Math.abs(turn) <= yawStep;
    gun.yaw = aligned ? targetYaw : gun.yaw + Math.sign(turn) * yawStep;
    gun.pitch += clamp(tilt, -pitchStep, pitchStep);
    return aligned && Math.abs(tilt) <= pitchStep;
  }

  function engage(actor, kind, dt) {
    const weapon = weapons[kind];
    const shipGun = kind === 'warship';
    const dx = camera.x - actor.x, dz = camera.z - actor.z;
    const yaw = Math.atan2(dx, -dz);
    // Lähtöpiste on tankilla tykin sarana. Näin suuliekki ja luotiviiva
    // alkavat samasta kohdasta kuin piipun kärki myös putken noustessa.
    const origin = [actor.x, actor.y + weapon.lift, actor.z];
    let horizontal = Math.hypot(dx, dz);
    if (kind === 'tank') {
      origin[0] += Math.sin(yaw) * tankModel.barrelPivotForward;
      origin[2] -= Math.cos(yaw) * tankModel.barrelPivotForward;
      horizontal -= tankModel.barrelPivotForward;
    }
    const height = camera.y - origin[1];
    const distance = Math.hypot(horizontal, height);
    if (distance > weapon.range || distance < weapon.muzzle + .5) {
      actor.roundsLeft = 0;
      if (kind === 'tank') turnTankTurret(actor, actor.yaw, 0, dt);
      return;
    }
    const pitch = Math.atan2(height, horizontal);
    if (kind === 'tank') {
      // Laukaus lähtee piipun kärjestä vasta, kun torni ja piippu ovat kääntyneet kohteeseen.
      if (!turnTankTurret(actor, yaw, pitch, dt)) return;
    } else if (shipGun) {
      if (!turnWarshipGun(actor, yaw, pitch, dt)) return;
    } else {
      actor.yaw = yaw;
      if (kind === 'drone') actor.pitch = pitch;
    }

    // Yhteinen tauko porrastaa sarjojen aloitukset. Sarjan sisällä vain yksikön oma laukaisuväli määrää tahdin.
    const continuing = actor.roundsLeft > 0;
    if (time < actor.nextShot || (!continuing && time < nextEnemyShot)) return;
    const { forward, right, up } = cameraAxes({ yaw, pitch });
    if (flightObstruction(origin, forward, distance) !== Infinity) {
      actor.roundsLeft = 0;
      return;
    }
    const side = shipGun ? actor.nextBarrel * warshipGunModel.spacing : 0;
    const position = origin.map((value, axis) => value + forward[axis] * weapon.muzzle + right[axis] * side);
    if (shipGun && renderer.vesselImpact(naval.warship, position, forward, distance - weapon.muzzle) !== Infinity) {
      actor.roundsLeft = 0;
      return;
    }
    // Lisää arcade-hajonta tähtäyksen sivu- ja pystysuunnassa. Normalisoi uusi suunta,
    // jotta hajonta ei muuta luodin nopeutta eikä kantamaa.
    const across = random(-weapon.spread, weapon.spread);
    const vertical = random(-weapon.spread * .7, weapon.spread * .7);
    const aim = forward.map((value, axis) => value + right[axis] * across + up[axis] * vertical);
    const length = Math.hypot(...aim);
    const direction = aim.map(value => value / length);
    shots.push({ position, direction, weapon, remaining: weapon.range + 5, traveled: 0 });
    if (shipGun) actor.nextBarrel = -actor.nextBarrel;
    if (!continuing) nextEnemyShot = time + .72;
    const rounds = continuing ? actor.roundsLeft : weapon.rounds ?? 1;
    actor.roundsLeft = rounds - 1;
    actor.nextShot = time + (actor.roundsLeft > 0 ? weapon.interval : weapon.cooldown + random(0, .6));
    particle(...position, 0, 0, 0, weapon.color, weapon.size * 2.8, .15, 1, .75, .95);
    playShot(distance, weapon);
  }

  // Testaa luodin liike suhteessa pelaajan samanaikaiseen liikkeeseen.
  // fraction lyhentää pelaajan askelta, jos luodin kantama loppuu kesken päivityksen.
  function projectileHit(shot, length, fraction, player) {
    const movement = [camera.x - player.x, camera.y - player.y, camera.z - player.z];
    const relative = shot.direction.map((value, axis) => value * length - movement[axis] * fraction);
    const relativeLength = Math.hypot(...relative);
    const direction = relativeLength > 0 ? relative.map(value => value / relativeLength) : shot.direction;
    const radius = .64 + shot.weapon.size * .26;
    const distance = actorImpact(player, 0, [radius, radius, radius], shot.position, direction, relativeLength);
    if (distance === Infinity || relativeLength === 0) return distance;
    return distance * length / relativeLength;
  }

  // Lyhyt suoja-aika estää vierekkäisiä osumia kuluttamasta koko runkoa samalla hetkellä.
  function damageDrone(source) {
    if (time < damageUntil) return;
    setHull(hull - 1);
    damageUntil = time + hitRecovery;
    if (hull === 0) {
      showImpact([camera.x, camera.y, camera.z], null, source + ' tuhosi droonin');
    } else {
      notice(source + ' · Runko ' + hull + '/' + maxHull, 1.4);
    }
  }

  function moveShots(dt, player) {
    shots = shots.filter(shot => {
      const { position, direction, weapon } = shot;
      const step = weapon.speed * dt;
      const length = Math.min(shot.remaining, step);
      const sceneryHit = flightObstruction(position, direction, length);
      const playerHit = playerExposed() ? projectileHit(shot, length, length / step, player) : Infinity;
      // Vain ensimmäinen osuma vaikuttaa. Samalla etäisyydellä este suojaa pelaajaa.
      const impact = Math.min(sceneryHit, playerHit);
      const hit = impact !== Infinity;
      const distance = hit ? Math.max(0, impact - .04) : length;
      shot.position = position.map((value, axis) => value + direction[axis] * distance);
      shot.remaining -= length;
      shot.traveled += distance;
      if (hit) particle(...shot.position, 0, 0, 0, weapon.color, weapon.size * 2, .19, 1, .30, .95);
      if (playerHit < sceneryHit) damageDrone(weapon.source);
      return !hit && shot.remaining > 0;
    });
  }

  function launchWreckPart(tank, bearing, side = 0) {
    // Nolla tarkoittaa tornia. Telaketjun merkki kertoo, kummalta puolelta se irtosi.
    const track = side !== 0;
    const x = tank.x + side * tankModel.trackX * Math.cos(tank.yaw);
    const z = tank.z + side * tankModel.trackX * Math.sin(tank.yaw);
    const y = tank.y + (track ? tankModel.trackY : tankModel.turretBaseY);
    const yaw = track ? tank.yaw : tank.turret;
    const barrelPitch = track ? 0 : tank.turretPitch;
    const clearance = track ? tankModel.trackY - .045 : .015;
    const range = track ? random(3.3, 5.2) : random(5.5, 8.0);
    let landing;
    let bestScore = Infinity;

    // Suosi hylyn korkuista pintaa. Sillalla vaihtoehtoinen heittosuunta voi
    // jättää kappaleen kannelle, vaikka ensimmäinen suunta veisi veteen.
    for (const turn of [0, .45, -.45, .90, -.90, 1.57, -1.57, Math.PI]) {
      const heading = bearing + turn;
      const landX = x + Math.sin(heading) * range;
      const landZ = z - Math.cos(heading) * range;
      const ground = surfaceHeight(landX, landZ);
      const heightDifference = Math.abs(ground - tank.y);
      const crowded = tank.debris.some(part => Math.hypot(part.landing.x - landX, part.landing.z - landZ) < 3.8);
      const score = heightDifference + (crowded ? 4 : 0) + Math.abs(turn) * .15;
      if (score < bestScore) {
        landing = { x: landX, y: ground + clearance, z: landZ };
        bestScore = score;
      }
      if (!crowded && heightDifference < 1.3) break;
    }

    return {
      side, x, y, z, yaw, pitch: 0, barrelPitch, clearance,
      start: { x, y, z, yaw, barrelPitch }, landing,
      duration: track ? random(.92, 1.28) : random(1.40, 1.85),
      lift: track ? random(1.35, 2.30) : random(3.65, 5.0),
      spin: random(-2.8, 2.8), tilt: random(.78, 1.25) * (Math.random() < .5 ? -1 : 1),
      settled: false
    };
  }

  function moveWreckParts(tank) {
    for (const part of tank.debris) {
      if (part.settled) continue;
      const { start, landing } = part;
      const progress = clamp((time - tank.destroyedAt) / part.duration, 0, 1);
      if (progress === 1) {
        Object.assign(part, landing, { pitch: 0, barrelPitch: 0, yaw: start.yaw + part.spin, settled: true });
        continue;
      }

      // Kaari ja kierto etenevät simulaatioajan mukaan, joten ruudunpäivitys ei muuta laskeutumispaikkaa.
      part.x = start.x + (landing.x - start.x) * progress;
      part.z = start.z + (landing.z - start.z) * progress;
      part.yaw = start.yaw + part.spin * progress;
      part.pitch = Math.sin(Math.PI * progress) * part.tilt;
      part.barrelPitch = start.barrelPitch * (1 - progress);
      const arc = 4 * part.lift * progress * (1 - progress);
      const ground = surfaceHeight(part.x, part.z);
      const sine = Math.sin(part.pitch), cosine = Math.cos(part.pitch);
      const tiltedClearance = part.side ? Math.abs(sine) * tankModel.trackHalfLength + part.clearance * cosine :
        Math.max(1.46 * sine, -tankModel.barrelLength * Math.sin(part.pitch + part.barrelPitch)
          - tankModel.barrelPivotY * cosine - tankModel.barrelPivotForward * sine);
      part.y = Math.max(start.y + (landing.y - start.y) * progress + arc, ground + Math.max(part.clearance, tiltedClearance));
    }
  }

  // Yhteinen tankin tuhoutumisreitti synnyttää hylyn osat sekä pelaajan että liittolaisen osumista.
  function blast(tank, byPlayer) {
    if (tank.destroyedAt !== null) return;
    tank.destroyedAt = time;
    tank.nextSmoke = time;
    const viewBearing = Math.atan2(tank.x - camera.x, camera.z - tank.z);
    const toss = random(1.05, 1.80) * (Math.random() < .5 ? -1 : 1);
    tank.debris.push(launchWreckPart(tank, viewBearing + toss));
    for (const side of [-1, 1]) {
      if (Math.random() >= .30) continue;
      tank.detachedTracks |= side < 0 ? 1 : 2;
      tank.debris.push(launchWreckPart(tank, tank.yaw + side * Math.PI / 2 + random(-.42, .42), side));
    }
    if (byPlayer) {
      playerHits++;
      hitUntil = time + .38;
    } else if (respawnAt === Infinity) {
      notice('Liittolaisdroonin osuma tankkiin');
    }
    explosion(tank.x, tank.y + 1.8, tank.z);
  }

  // Rakennetaan samaan kohtaan välähdys, kipinät ja pöly. Liikeasetusta
  // kunnioitetaan himmentämällä kirkkaita efektejä.
  function explosion(x, y, z, scale = 1) {
    playBlast(Math.hypot(x - camera.x, z - camera.z));
    const lighter = reducedMotion.matches ? .63 : 1;
    particle(x, y, z, 0, 3.5 * scale, 0, [1, .57, .13], 8.4 * scale, .44, 1, 1.3, .92 * lighter);
    for (let i = 0; i < 23; i++) {
      const angle = random(0, TAU);
      const speed = random(1.7, 9) * scale;
      particle(x + random(-2, 2) * scale, y + random(-1.2, .8) * scale, z + random(-2, 2) * scale,
        Math.sin(angle) * speed, random(1.8, 7.7) * scale, Math.cos(angle) * speed,
        [1, random(.25, .65), .09], random(2, 4.7) * scale, random(.42, 1.19), 1, 1.2, .88 * lighter, 5);
    }
    for (let i = 0; i < 43; i++) {
      const angle = random(0, TAU);
      const speed = random(3, 17) * scale;
      particle(x, y - .2 * scale, z, Math.sin(angle) * speed, random(1.9, 14) * scale, Math.cos(angle) * speed,
        [1, random(.40, .80), .18], random(.16, .55) * scale, random(.5, 1.35), 1, .2, .94 * lighter, 12);
    }
    for (let i = 0; i < 14; i++) {
      const angle = random(0, TAU);
      const dx = Math.sin(angle);
      const dz = Math.cos(angle);
      particle(x + dx * 1.6 * scale, y - 1.15 * scale, z + dz * 1.6 * scale,
        dx * random(1.4, 4.5) * scale, random(.15, .87) * scale, dz * random(1.4, 4.5) * scale,
        [.48, .42, .30], random(3, 5.3) * scale, random(1.6, 3.4), 0, 1.45, .55);
    }
  }

  function reconTarget() {
    if (respawnAt !== Infinity) return null;
    const origin = [camera.x, camera.y, camera.z];
    const forward = cameraAxes(camera).forward;
    let bestAlignment = .985;
    let target = null;
    for (const site of reconSites) {
      if (objective.located.has(site)) continue;
      const offset = [site.x - camera.x, site.y + 3.5 - camera.y, site.z - camera.z];
      const distance = Math.hypot(...offset);
      if (distance < 1 || distance > 105) continue;
      const direction = offset.map(value => value / distance);
      const alignment = dot(direction, forward);
      if (alignment <= bestAlignment || renderer.worldImpact(origin, direction, distance, site) !== Infinity) continue;
      bestAlignment = alignment;
      target = site;
    }
    return target;
  }

  function startStrikeView() {
    const { x, y, z } = reconArea.view;
    const dx = (command.x + depot.x) / 2 - x;
    const dz = (command.z + depot.z) / 2 - z;
    const dy = (command.y + depot.y) / 2 + 11 - y;
    camera = { x, y, z, yaw: Math.atan2(dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), vx: 0, vy: 0, vz: 0 };
    shots = [];
    damageUntil = 0;
    clearInput();
    notice('Kohteet tunnistettu · Omien joukkojen ohjus matkalla', 2.8);
  }

  function destroyReconSite(site, scale) {
    site.destroyedAt = time;
    explosion(site.x, site.y + 3, site.z, scale);
    const flash = reducedMotion.matches ? .4 : .82;
    particle(site.x, site.y + 5, site.z, 0, 7, 0, [1, .77, .39], 8 * scale, .67, 1, 1.65, flash);
    for (let i = 0; i < 14; i++) {
      const angle = random(0, TAU);
      const speed = random(.7, 4.2);
      particle(site.x + 5 * Math.sin(angle), site.y + 2, site.z + 5 * Math.cos(angle),
        Math.sin(angle) * speed, random(3, 10), Math.cos(angle) * speed,
        [.30, .27, .23], random(8, 15), random(3.9, 6), 0, 1.7, .82);
    }
  }

  function updateRecon(dt) {
    const target = objective.launchAt === null ? reconTarget() : null;
    const located = objective.located.size;
    objective.update(time, dt, target);
    if (objective.located.size > located) {
      if (objective.launchAt !== null) startStrikeView();
      else notice(target.name + ' tunnistettu · Etsi toinen rakennus', 3.4);
    }
    if (objective.launchAt === null) return;
    if (time < objective.impactAt) {
      // Ohjus on ennalta animoitu tehoste. Se katoaa varaston mallin kohdalla.
      const remaining = (objective.impactAt - time) / (objective.impactAt - objective.launchAt);
      const x = depot.x - 20 * remaining;
      const y = depot.y + 4 + 86 * remaining;
      const z = depot.z + 35 * remaining;
      particle(x, y, z, 0, 0, 0, [1, .82, .42], 2.8, .14, 1, .18, .95);
      particle(x - .4, y + 1.6, z + .6, 0, 1.8, 0, [.69, .66, .56], 2.2, 1.25, 0, 2.3, .64);
    } else if (depot.destroyedAt === null) {
      destroyReconSite(depot, 4.1);
      notice('Osuma ammusvarastoon', 1.3);
    }
    if (time >= objective.impactAt + .62 && command.destroyedAt === null) {
      destroyReconSite(command, 3.2);
      notice('Ketjuräjähdys · Komentokeskus ja ammusvarasto tuhottu', 4.2);
    }
  }

  function lookAt(view, x, y, z) {
    const dx = x - view.x, dz = z - view.z;
    return { ...view, yaw: Math.atan2(dx, -dz), pitch: Math.atan2(y - view.y, Math.hypot(dx, dz)), vx: 0, vy: 0, vz: 0 };
  }

  function startNavalImpact(point) {
    objective.registerImpact(time);
    shots = [];
    const { warship } = naval;
    camera = lookAt(strait.strikeView, warship.x, 6, warship.z);
    allies.forEach((ally, index) => {
      // Loppukohtauksen paikat ja osumat ovat ennalta animoituja.
      ally.start = [warship.x - 19 + 8.5 * index, 12 + index * 1.7, warship.z + 44 + 4 * index];
      ally.end = [warship.x + (index % 2 ? 3.9 : -3.9), 4.3, warship.z + 19 - 8.4 * index];
      [ally.x, ally.y, ally.z] = ally.start;
    });
    setHull(0);
    clearInput();
    updateAudio();
    explosion(...point, .55);
    notice('Osuma · Parvi iskee sotalaivaan', 2.5);
  }

  function moveSwarm(dt) {
    const blend = 1 - Math.exp(-dt * 4.2);
    const { warship } = naval;
    const sine = Math.sin(camera.yaw), cosine = Math.cos(camera.yaw);
    allies.forEach((ally, index) => {
      const [dx, dy, dz] = strait.formation[index];
      const x = camera.x + dx * cosine - dz * sine;
      const z = camera.z + dx * sine + dz * cosine;
      const overShip = Math.abs(x - warship.x) < 11 && Math.abs(z - warship.z) < 34;
      const y = Math.max(camera.y + dy + .24 * Math.sin(time * 2.4 + index),
        renderer.surfaceHeight(x, z) + 2.2, overShip ? 15.5 : 0);
      ally.x += (x - ally.x) * blend;
      ally.y += (y - ally.y) * blend;
      ally.z += (z - ally.z) * blend;
      ally.yaw = camera.yaw;
      ally.pitch = camera.pitch * .48;
    });
  }

  function moveStrikeSwarm() {
    allies.forEach((ally, index) => {
      if (ally.hidden) return;
      const endAt = objective.impactAt(index);
      const progress = clamp((time - objective.playerHitAt) / (endAt - objective.playerHitAt), 0, 1);
      if (progress === 1) {
        ally.hidden = true;
        explosion(...ally.end, .45);
        return;
      }
      const [dx, dy, dz] = ally.end.map((value, axis) => value - ally.start[axis]);
      ally.x = ally.start[0] + dx * progress;
      ally.y = ally.start[1] + dy * progress + 3 * Math.sin(Math.PI * progress);
      ally.z = ally.start[2] + dz * progress;
      ally.yaw = Math.atan2(dx, -dz);
      ally.pitch = Math.atan2(dy + 3 * Math.PI * Math.cos(Math.PI * progress), Math.hypot(dx, dz));
    });
  }

  function updateNaval(dt) {
    if (objective.playerHitAt === null) {
      const player = { x: camera.x, y: camera.y, z: camera.z, yaw: 0 };
      moveCamera(dt);
      if (objective.playerHitAt !== null) return;
      moveShots(dt, player);
      if (playerExposed()) {
        while (naval.waypointIndex < strait.waypoints.length && camera.z <= strait.waypoints[naval.waypointIndex].z + 15) {
          naval.waypointIndex++;
        }
        moveSwarm(dt);
        engage(naval.gun, 'warship', dt);
      } else {
        naval.gun.roundsLeft = 0;
      }
      return;
    }
    const wasBurning = objective.fireAt !== null;
    objective.update(time);
    moveStrikeSwarm();
    if (objective.fireAt === null) return;
    const { warship, tankers } = naval;
    if (!wasBurning) {
      explosion(warship.x, 6, warship.z, 3.0);
      notice('Koko parvi osui · Sotalaiva palaa ja uppoaa', 6.8);
    }
    if (time < objective.passageAt) {
      const sink = (time - objective.fireAt) / (objective.passageAt - objective.fireAt);
      warship.y = -29 * sink * sink;
      warship.pitch = -.36 * sink;
      if (time >= naval.nextEffectAt && sink < .72) {
        naval.nextEffectAt = time + .115;
        const x = warship.x + random(-3.8, 3.8);
        const z = warship.z + random(-12, 14);
        const y = Math.max(1.7, warship.y + random(5, 9));
        particle(x, y, z, .1, 4.6, .3, [1, .49, .15], random(3, 5), .55, 1, .74, .78);
        particle(x, y + 3.1, z, -.35, 5.2, .8, [.22, .24, .24], random(6, 11), 4.2, 0, 1.9, .78);
      }
      return;
    }

    if (!warship.hidden) {
      warship.hidden = true;
      notice('Salmi vapaa · Öljytankkerit jatkavat matkaa', 5);
    }
    const elapsed = time - objective.passageAt;
    const distance = 21 * (elapsed - .85 * (1 - Math.exp(-elapsed / .85)));
    const foam = time >= naval.nextEffectAt;
    tankers.forEach((ship, index) => {
      const { z, offset } = strait.tankers[index];
      Object.assign(ship, strait.channelPoint(z - distance, offset));
      if (foam) {
        const sine = Math.sin(ship.yaw), cosine = Math.cos(ship.yaw);
        for (const side of [-1, 1]) {
          particle(ship.x + side * 4.2 * cosine - 27 * sine, .32, ship.z + side * 4.2 * sine + 27 * cosine,
            side * 1.4, .024, 1.0, [.73, .89, .91], 3.6, 1.6, 0, 1.35, .46);
        }
      }
    });
    if (foam) naval.nextEffectAt = time + .12;
    const midpoint = (tankers[0].z + tankers[1].z) / 2;
    const view = strait.channelPoint(midpoint + 129);
    camera = lookAt({ x: view.x, y: 91, z: view.z }, (tankers[0].x + tankers[1].x) / 2, 5, midpoint);
  }

  function queueTownShot() {
    if (town && phase === 'playing' && playerExposed() && time >= town.nextShot) town.fireQueued = true;
  }

  function fireTownShot() {
    town.fireQueued = false;
    town.firedAt = time;
    town.nextShot = time + shotgun.cooldown;
    const origin = [camera.x, camera.y, camera.z];
    const { forward, right, up } = cameraAxes(camera);
    const blocked = flightObstruction(origin, forward, shotgun.range);
    const hit = objective.enteredAt === null ? Infinity : actorImpact(town.commander, .94, crewRadii, origin, forward,
      Math.min(shotgun.range, blocked));
    const distance = Math.min(shotgun.range, blocked, hit);
    const muzzle = origin.map((value, i) => value + forward[i] * 1.53 + right[i] * .22 - up[i] * .25);
    particle(...muzzle, 0, 0, 0, shotgun.color, .37, .105, 1, .40, reducedMotion.matches ? .52 : .88);
    for (let step = 2; step < distance; step += 2.5) {
      const point = origin.map((value, i) => value + forward[i] * step);
      particle(...point, 0, 0, 0, shotgun.color, .12, .09, 1, .12, .60);
    }
    playShot(0, shotgun);
    if (hit === Infinity || hit >= blocked) return;
    objective.confirmHit(time);
    town.commander.downAt = time;
    town.commander.aiming = false;
    shots = [];
    clearInput();
    updateAudio();
    hitUntil = time + .38;
    notice('Komentaja eliminoitu', 1.65);
  }

  function updateTown(dt) {
    if (objective.hitAt !== null) {
      objective.update(time);
      return;
    }
    const player = { x: camera.x, y: camera.y, z: camera.z, yaw: 0 };
    moveCamera(dt);
    const wasExposed = objective.exposedAt !== null;
    objective.observeHeight(time, respawnAt === Infinity && camera.y >= minab.roofline);
    if (objective.outcome === 'lost') {
      town.commander.hidden = true;
      shots = [];
      return;
    }
    const warning = 'Liian korkealla · Laskeudu alle ' + minab.roofline + ' m';
    if (!wasExposed && objective.exposedAt !== null) notice(warning, minab.alertDelay);
    if (wasExposed && objective.exposedAt === null && eventLabel.textContent === warning) eventLabel.hidden = true;
    const market = minab.market;
    if (respawnAt === Infinity && objective.enteredAt === null && camera.y < 29 &&
        camera.x >= market.minX && camera.x <= market.maxX && camera.z >= market.minZ && camera.z <= market.maxZ) {
      objective.enter(time);
      if (objective.exposedAt === null) notice('Tori · Etsi valkoinen kaapu, huivi ja pistooli', 3.2);
    }
    const { commander } = town;
    if (objective.enteredAt !== null) {
      const elapsed = time - objective.enteredAt;
      for (const person of town.people) {
        if (person.hidden) continue;
        positionGround(person, elapsed, () => 0);
        if (!person.commander && person.arrived) person.hidden = true;
      }
    }
    moveShots(dt, player);
    if (!playerExposed()) {
      commander.aiming = false;
      return;
    }
    if (town.fireQueued) fireTownShot();
    if (objective.hitAt !== null) return;
    commander.aiming = objective.enteredAt !== null &&
      Math.hypot(commander.x - camera.x, commander.y + weapons.commander.lift - camera.y, commander.z - camera.z) <= weapons.commander.range;
    if (commander.aiming) engage(commander, 'commander', dt);
  }

  // Suosi näkyvää hyökkääjää ja jätä pelaajan tähtäämä tankki vapaaksi.
  // Pieni satunnaisosa estää liittolaista valitsemasta aina samaa tasatilanteessa.
  function sendAllies(origin, forward, playerTarget) {
    const candidates = [];
    // Säilytä riittävästi vapaita tankkeja henkilökohtaista tavoitetta varten.
    let available = tanks.filter(tank => tank.destroyedAt === null && !allies.some(ally => ally.target === tank)).length;
    if (assignment === mission.followUp) available -= assignment.quota - objective.personalKills;
    for (const tank of tanks) {
      if (tank === playerTarget || tank.destroyedAt !== null || allies.some(ally => ally.target === tank)) continue;
      const offset = [tank.x - camera.x, tank.y + 2 - camera.y, tank.z - camera.z];
      const distance = Math.hypot(...offset);
      if (distance > 110 || distance === 0) continue;
      const ahead = dot(offset, forward) / (distance || 1);
      const score = (tank.order.path ? 10 : 0) + (ahead > .72 ? 4 : 0) - Math.abs(distance - 38) / 63 + ahead + random(0, .28);
      candidates.push({ tank, offset, distance, score });
    }
    // Tarkista näkölinjat suosituimmasta kohteesta alkaen. Kukin drooni saa oman tankin.
    candidates.sort((a, b) => b.score - a.score);
    const startAngle = random(0, TAU);
    let launched = 0;
    for (const { tank, offset, distance } of candidates) {
      if (launched >= available) break;
      if (renderer.worldImpact(origin, offset.map(value => value / distance), distance) !== Infinity) continue;
      const angle = startAngle + launched * TAU / maxAllies;
      const x = tank.x + Math.cos(angle) * 31, z = tank.z + Math.sin(angle) * 31;
      allies.push({ x, y: Math.max(tank.y, surfaceHeight(x, z)) + 15, z, yaw: 0, pitch: 0, target: tank, nextTrail: time });
      launched++;
      if (allies.length === maxAllies) break;
    }
    nextAlly = time + (launched ? random(13, 21) : 2);
  }

  // Ensimmäiset liittolaiset aktivoituvat hyökkääjän ja pelaajan etäisyyden perusteella.
  // Korkeusraja pitää liittolaisen maaston yläpuolella sen seuratessa kohdetta.
  function moveAllies(dt) {
    if (nextAlly === Infinity) {
      const nearest = nearestAttacker();
      if (nearest && distanceToUnit(nearest) <= arrivalDistance) nextAlly = time + 4.2;
    }
    const canLaunch = allies.length < maxAllies && time >= nextAlly;
    if (!canLaunch && allies.length === 0) return;
    const origin = [camera.x, camera.y, camera.z];
    const forward = cameraAxes(camera).forward;
    // Pieni tähtäysvara antaa pelaajalle tilaa korjata lentolinjaa lähestyessään tankkia.
    const playerTarget = aimedTank(origin, forward, 55) ?? aimedTank(origin, forward, 55, 1.5);
    if (canLaunch) sendAllies(origin, forward, playerTarget);
    allies = allies.filter(ally => moveAlly(ally, dt, playerTarget));
  }

  function moveAlly(ally, dt, playerTarget) {
    const { target } = ally;
    if (target.destroyedAt !== null) return false;
    const dx = target.x - ally.x;
    const dy = target.y + 1.65 - ally.y;
    const dz = target.z - ally.z;
    const distance = Math.hypot(dx, dy, dz);
    // Jätä pelaajalle tilaa viimeiseen lähestymiseen myös, jos drooni on jo matkalla samaan kohteeseen.
    const step = target === playerTarget ? Math.min(dt * 13.5, Math.max(0, distance - 10)) : dt * 13.5;
    if (step === 0) return true;
    if (distance <= step + 1.2) {
      blast(target, false);
      return false;
    }
    const x = ally.x + dx / distance * step;
    const z = ally.z + dz / distance * step;
    const y = Math.max(ally.y + dy / distance * step, surfaceHeight(x, z) + 1.05);
    if (respawnAt === Infinity) {
      // Liittolainen voi osua paikallaan olevaan pelaajaan. Käännä tässä liike
      // pelaajan näkökulmaan, jotta myös tämä puolisko päivityksestä tulee testattua.
      const backwards = [ally.x - x, ally.y - y, ally.z - z];
      const length = Math.hypot(...backwards);
      const player = [camera.x, camera.y, camera.z];
      if (length > 0 && actorImpact(ally, 0, droneRadii, player, backwards.map(value => value / length), length) !== Infinity) {
        collideAt(player);
      }
    }
    Object.assign(ally, { x, y, z });
    ally.yaw = Math.atan2(dx, -dz);
    ally.pitch = Math.atan2(dy, Math.hypot(dx, dz));
    if (time >= ally.nextTrail) {
      ally.nextTrail = time + .045;
      particle(ally.x, ally.y, ally.z, 0, .12, 0, [.76, .93, .53], .38, .52, 1, .32, .59);
    }
    return true;
  }

  // Hylky savuaa vain rajallisen ajan. Liikkuvan tankin pölyä luodaan vain lähellä kameraa.
  function tankEffects(tank) {
    if (tank.destroyedAt !== null) {
      if (time >= tank.nextSmoke && time - tank.destroyedAt < 15) {
        tank.nextSmoke = time + .17;
        const shade = random(.16, .29);
        particle(tank.x + random(-1, 1), tank.y + 1.6, tank.z + random(-.9, .9),
          random(-.8, -.2), random(1.2, 2.5), random(.1, .75), [shade, shade * .91, shade * .75],
          random(2, 3.7), random(3.2, 5), 0, 2.2, .62);
      }
      return;
    }
    if (tank.moving && time >= tank.nextDust && Math.hypot(tank.x - camera.x, tank.z - camera.z) < 105) {
      tank.nextDust = time + .15;
      const side = Math.random() < .5 ? -1.6 : 1.6;
      const s = Math.sin(tank.yaw);
      const c = Math.cos(tank.yaw);
      particle(tank.x - s * 2.4 + c * side, tank.y + .33, tank.z + c * 2.4 + s * side,
        -s * .5, random(.19, .45), c * .5, [.62, .53, .34], random(1.1, 2), random(.8, 1.5), 0, 1.9, .39);
    }
  }

  function look(dx, dy) {
    if (respawnAt !== Infinity || (assignment === mission.recon && objective.launchAt !== null) ||
        (naval && objective.playerHitAt !== null) || (town && objective.hitAt !== null)) return;
    camera.yaw = (camera.yaw + dx + TAU) % TAU;
    camera.pitch = clamp(camera.pitch - dy, -1.22, 1.22);
  }

  // Vain pelaajan törmäys aiheuttaa lähiosuman. Mittaa etäisyys osumapisteestä
  // sotilaan jalkojen ja pään väliseen janaan, jotta myös korkeusero vaikuttaa.
  function collideAt(point, tank = null, directHit = null) {
    if (assignment === mission.recon) {
      showImpact(point, null);
      return;
    }
    const [x, y, z] = point;
    let crewHits = 0;
    hostiles = hostiles.filter(actor => {
      if (actor.kind === 'crew') {
        const nearestY = clamp(y, actor.y, actor.y + 1 + crewRadii[1]);
        if (actor !== directHit && Math.hypot(x - actor.x, y - nearestY, z - actor.z) > crewImpactRadius) return true;
        crewHits++;
      } else if (actor !== directHit) {
        return true;
      }
      actor.destroyedAt = time;
      return false;
    });

    const messages = [];
    if (tank) messages.push('Osuma tankkiin');
    if (directHit?.kind === 'drone') messages.push('Vihollisdrooni tuhoutui');
    if (crewHits) {
      lastCrewHit = time;
      messages.push(assignment.crewReminder || (crewHits === 1 ? 'Sotilas kukistettu' : crewHits + ' sotilasta kukistettu'));
    }
    if (directHit || crewHits) hitUntil = time + .38;
    showImpact(point, tank, messages.join(' · ') || 'Drooni tuhoutui');
  }

  // Siirrä kamera irti osumapisteestä ja pysäytä ohjaus paluuviiveen ajaksi.
  // Ympäristöosumassa käytä alkuperäistä kamerapaikkaa, jos uusi kuvakulma jää esteen taakse.
  function showImpact(point, tank, reason = 'Drooni tuhoutui') {
    const [impactX, impactY, impactZ] = point;
    const dx = impactX - camera.x;
    const dz = impactZ - camera.z;
    const bearing = Math.hypot(dx, dz) > .001 ? Math.atan2(dx, -dz) : camera.yaw;
    const distance = tank ? 12.5 : 6;
    let x = impactX - Math.sin(bearing) * distance;
    let z = impactZ + Math.cos(bearing) * distance;
    let y = Math.max(impactY - (tank ? 1.9 : 0), renderer.surfaceHeight(x, z)) + (tank ? 5.2 : 3.2);
    if (!tank) {
      const sight = [impactX - x, impactY - y, impactZ - z];
      const length = Math.hypot(...sight);
      if (renderer.worldImpact([x, y, z], sight.map(value => value / length), length) !== Infinity) {
        ({ x, y, z } = camera);
      }
    }
    const horizontal = Math.hypot(impactX - x, impactZ - z);
    const yaw = horizontal > .001 ? Math.atan2(impactX - x, z - impactZ) : camera.yaw;
    const pitch = horizontal > .001 || Math.abs(impactY - y) > .001 ? Math.atan2(impactY - y, horizontal) : camera.pitch;
    camera = { x, y, z, yaw, pitch, vx: 0, vy: 0, vz: 0 };
    respawnAt = time + respawnDelay;
    setHull(0);
    clearInput();
    updateAudio();
    if (tank) {
      blast(tank, true);
    } else if (assignment === mission.recon || town) {
      particle(...point, 0, 2, 0, [.62, .60, .51], 1.2, .75, 0, 1.6, .75);
    } else {
      explosion(impactX, impactY, impactZ, .55);
    }
    notice(reason + (town ? ' · Paluu lähtökadulle' : naval ? ' · Paluu rannalle' : ' · Paluu tukikohtaan'), respawnDelay);
  }

  function activeBounds() {
    return town ? minab.bounds : naval ? strait.bounds : flightBounds;
  }

  function moveCamera(dt) {
    if (respawnAt !== Infinity) {
      if (time >= respawnAt) {
        spawnDrone();
        updateAudio();
        notice(town ? 'Uusi drooni lähtökadulla' : naval ? 'Uusi drooni rannalla' : 'Uusi drooni tukikohdassa');
      }
      return;
    }
    const held = code => Number(keys.has(code));
    look((held('ArrowRight') - held('ArrowLeft')) * dt * 1.22, (held('ArrowDown') - held('ArrowUp')) * dt * .99);
    const forward = held('KeyW') - held('KeyS') - touch.y;
    const strafe = held('KeyD') - held('KeyA') + touch.x;
    const vertical = Math.min(1, held('Space') + Number(touch.up)) -
      Number(keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.down);
    // Rajaa vaakasyötteiden yhteispituus ja lähesty tavoitenopeutta ajasta riippuvalla pehmennyksellä.
    const magnitude = Math.max(1, Math.hypot(forward, strafe));
    const speed = 19 / magnitude;
    const blend = 1 - Math.exp(-dt * 5.1);
    const axes = cameraAxes(camera);
    camera.vx += ((forward * axes.forward[0] + strafe * axes.right[0]) * speed - camera.vx) * blend;
    camera.vz += ((forward * axes.forward[2] + strafe * axes.right[2]) * speed - camera.vz) * blend;
    camera.vy += (forward * axes.forward[1] * speed + vertical * 8.2 - camera.vy) * blend;

    const bounds = activeBounds();
    const nextX = clamp(camera.x + camera.vx * dt, bounds.minX, bounds.maxX);
    const nextZ = clamp(camera.z + camera.vz * dt, bounds.minZ, bounds.maxZ);
    const nextY = Math.min(camera.y + camera.vy * dt, bounds.ceiling);
    // Testaa koko aiotun liikeaskeleen jana. Pelkkä loppupisteen tarkistus
    // päästäisi droonin esimerkiksi ohuen kaiteen läpi hitaalla ruudunpäivityksellä.
    const origin = [camera.x, camera.y, camera.z];
    const delta = [nextX - camera.x, nextY - camera.y, nextZ - camera.z];
    const length = Math.hypot(...delta);
    const direction = length > 0 ? delta.map(value => value / length) : axes.forward;
    const obstruction = flightObstruction(origin, direction, length);
    const collided = town ? collideInTown(origin, direction, length, obstruction) :
      naval ? collideAtSea(origin, direction, length, obstruction) : collideOnLand(origin, direction, length, obstruction);
    if (collided) return;
    camera.vx = (nextX - camera.x) / dt;
    camera.vy = (nextY - camera.y) / dt;
    camera.vz = (nextZ - camera.z) / dt;
    camera.x = nextX;
    camera.y = nextY;
    camera.z = nextZ;
  }

  function collideAtSea(origin, direction, length, obstruction) {
    const hit = renderer.vesselImpact(naval.warship, origin, direction, Math.min(length, obstruction), naval.gun);
    const distance = Math.min(hit, obstruction);
    if (distance === Infinity) return false;
    const point = origin.map((value, axis) => value + direction[axis] * distance);
    if (hit < obstruction) startNavalImpact(point);
    else showImpact(point, null);
    return true;
  }

  function collideInTown(origin, direction, length, obstruction) {
    const body = actorImpact(town.commander, .95, crewRadii, origin, direction, Math.min(length, obstruction));
    const impact = Math.min(obstruction, body);
    if (impact === Infinity) return false;
    showImpact(origin.map((value, axis) => value + direction[axis] * impact), null);
    return true;
  }

  function collideOnLand(origin, direction, length, obstruction) {
    for (const ally of allies) obstruction = Math.min(obstruction, actorImpact(ally, 0, droneRadii, origin, direction, length));
    for (const tank of tanks) {
      for (const part of tank.debris) {
        const hit = actorImpact(part, part.side ? 0 : .58, part.side ? looseTrackRadii : wreckTurretRadii, origin, direction, length);
        obstruction = Math.min(obstruction, hit);
      }
    }
    let struckHostile = null;
    for (const actor of hostiles) {
      const flying = actor.kind === 'drone';
      const hit = actorImpact(actor, flying ? 0 : 1, flying ? droneRadii : crewRadii, origin, direction, length);
      if (hit >= obstruction) continue;
      obstruction = hit;
      struckHostile = actor;
    }
    const tankHit = firstTankImpact(origin, direction, Math.min(length, obstruction), .24);
    // Tankin tai muun vihollisen saa osumalla vain, jos este tai toinen yksikkö ei ole lähempänä.
    const impact = Math.min(obstruction, tankHit ? tankHit.distance : Infinity);
    if (impact !== Infinity) {
      const point = origin.map((value, axis) => value + direction[axis] * impact);
      const tank = tankHit && tankHit.distance < obstruction && tankHit.tank.destroyedAt === null ? tankHit.tank : null;
      collideAt(point, tank, obstruction < (tankHit?.distance ?? Infinity) ? struckHostile : null);
      return true;
    }
    return false;
  }

  function updateFlight(dt) {
    const player = { x: camera.x, y: camera.y, z: camera.z, yaw: 0 };
    moveCamera(dt);
    if (assignment !== mission.recon) moveAllies(dt);
    moveShots(dt, player);
    const exposed = playerExposed();
    if (exposed) {
      for (const actor of hostiles) engage(actor, actor.kind, dt);
    } else {
      for (const actor of hostiles) actor.roundsLeft = 0;
    }
    for (const tank of tanks) {
      if (tank.destroyedAt !== null) continue;
      if (exposed) engage(tank, 'tank', dt);
      else turnTankTurret(tank, tank.yaw, 0, dt);
    }
  }

  // Uudet laukaukset syntyvät liikkeen päivityksen jälkeen ja liikkuvat seuraavalla askeleella.
  function update(dt) {
    time += dt;
    for (const tank of tanks) {
      if (tank.destroyedAt === null) positionGround(tank, time, surfaceHeight);
      else moveWreckParts(tank);
      tankEffects(tank);
    }
    for (const actor of hostiles) positionHostile(actor);
    const previousStrength = objective.strength;
    if (town) {
      updateTown(dt);
    } else if (naval) {
      updateNaval(dt);
    } else if (assignment === mission.recon) {
      if (objective.launchAt === null) updateFlight(dt);
      updateRecon(dt);
    } else {
      updateFlight(dt);
      objective.update(playerHits);
    }
    particles = particles.filter(item => {
      item.age += dt;
      if (item.age >= item.life) return false;
      item.vy -= item.gravity * dt;
      item.x += item.vx * dt;
      item.y += item.vy * dt;
      item.z += item.vz * dt;
      return true;
    });
    if (time >= eventUntil) eventLabel.hidden = true;
    updateCount();
    if (objective.outcome) {
      saveMission(nextMissionNumber());
      setPhase('finished');
    } else if (objective.strength < previousStrength) {
      notice('Portti murrettu · Tukikohta ' + objective.strength + ' / ' + mission.strength);
    }
    // Raskaammat HUD-päivitykset ja tutka noin 19 kertaa sekunnissa.
    // Maailmaan sidotut HTML-merkinnät päivittyvät renderöinnin tahdissa.
    if (time >= nextHud) {
      updateHud();
      nextHud = time + .053;
    }
  }

  function updateAudio() {
    if (!audio || !rotorVolume) return;
    const ending = naval ? objective.playerHitAt !== null : town && objective.hitAt !== null;
    const airborne = respawnAt === Infinity && !ending;
    const gain = soundEnabled && phase === 'playing' && airborne ? .031 : 0;
    rotorVolume.gain.setTargetAtTime(gain, audio.currentTime, .1);
  }

  // Luo Web Audio -yhteys ensimmäisestä käyttäjän klikkauksesta.
  // Sama oskillaattori jatkaa roottoriääntä myöhemmin, vaikka voimakkuus käy nollassa.
  function toggleSound() {
    if (!audio) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      audio = new AudioContext();
      rotorTone = audio.createOscillator();
      const filter = audio.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 230;
      rotorVolume = audio.createGain();
      rotorVolume.gain.value = 0;
      rotorTone.type = 'triangle';
      rotorTone.frequency.value = 84;
      rotorTone.connect(filter).connect(rotorVolume).connect(audio.destination);
      rotorTone.start();
    }
    soundEnabled = !soundEnabled;
    if (soundEnabled) audio.resume().catch(() => {});
    byId('sound').setAttribute('aria-pressed', String(soundEnabled));
    byId('sound').title = soundEnabled ? 'Kytke peliäänet pois' : 'Kytke peliäänet päälle';
    setText(byId('sound-label'), soundEnabled ? 'Ääni päällä' : 'Ääni pois');
    updateAudio();
  }

  function playShot(distance, weapon) {
    if (!audio || !soundEnabled) return;
    const heavy = weapon === weapons.warship;
    const duration = heavy ? .25 : .13;
    const level = heavy ? .14 / (1 + distance / 39) : .046 / (1 + distance / 23);
    const now = audio.currentTime;
    const sound = audio.createOscillator();
    const volume = audio.createGain();
    sound.type = 'triangle';
    sound.frequency.setValueAtTime(heavy ? 112 : 290 / weapon.size, now);
    sound.frequency.exponentialRampToValueAtTime(heavy ? 42 : 85 / weapon.size, now + duration);
    volume.gain.setValueAtTime(level, now);
    volume.gain.exponentialRampToValueAtTime(.001, now + duration);
    sound.connect(volume).connect(audio.destination);
    sound.onended = () => {
      sound.disconnect();
      volume.disconnect();
    };
    sound.start(now);
    sound.stop(now + duration + .01);
    if (heavy) playShipShotNoise(now, level);
  }

  function playShipShotNoise(now, level) {
    if (!shipShotNoise) {
      const rate = audio.sampleRate;
      shipShotNoise = audio.createBuffer(1, Math.ceil(rate * .21), rate);
      const samples = shipShotNoise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = random(-1, 1);
    }
    const noise = audio.createBufferSource();
    noise.buffer = shipShotNoise;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(730, now);
    filter.frequency.exponentialRampToValueAtTime(95, now + .20);
    const volume = audio.createGain();
    volume.gain.setValueAtTime(level * 1.3, now);
    volume.gain.exponentialRampToValueAtTime(.001, now + .20);
    noise.connect(filter).connect(volume).connect(audio.destination);
    noise.onended = () => {
      noise.disconnect();
      filter.disconnect();
      volume.disconnect();
    };
    noise.start(now);
  }

  // Räjähdys syntyy suodatetusta kohinasta. Äänen vaimennus riippuu etäisyydestä kameraan.
  function playBlast(distance) {
    if (!audio || !soundEnabled) return;
    const now = audio.currentTime;
    const gain = audio.createGain();
    gain.connect(audio.destination);
    const rate = audio.sampleRate;
    const length = Math.floor(rate * .85);
    const buffer = audio.createBuffer(1, length, rate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
    const noise = audio.createBufferSource();
    noise.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(64, now + .71);
    gain.gain.setValueAtTime(.36 / (1 + distance / 49), now);
    gain.gain.exponentialRampToValueAtTime(.001, now + .84);
    noise.connect(filter).connect(gain);
    noise.start(now);
    noise.onended = () => gain.disconnect();
  }

  // Kukin kosketusohjain varaa yhden osoittimen. Sauva ja katselu voivat toimia
  // yhtä aikaa, ja lostpointercapture vapauttaa syötteen myös keskeytyksessä.
  function bindTouchDrag(element, onMove, onRelease = () => {}) {
    let active = null;
    element.addEventListener('pointerdown', event => {
      if (event.pointerType === 'mouse' || active !== null) return;
      active = event.pointerId;
      element.setPointerCapture(active);
      onMove(event, true);
    });
    element.addEventListener('pointermove', event => {
      if (event.pointerId === active) onMove(event, false);
    });
    element.addEventListener('lostpointercapture', event => {
      if (event.pointerId !== active) return;
      active = null;
      onRelease();
    });
  }

  function attachControls() {
    start.addEventListener('click', startFlight);
    restartCampaign.addEventListener('click', resetFlight);
    byId('sound').addEventListener('click', toggleSound);
    byId('reset').addEventListener('click', resetFlight);
    byId('touch-pause').addEventListener('click', pause);
    touchFire.addEventListener('click', queueTownShot);
    const flightKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight',
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    document.addEventListener('keydown', event => {
      if ((event.code === 'Escape' || event.code === 'KeyP') && !event.repeat && phase === 'playing') {
        pause();
        return;
      }
      if (event.code === 'KeyF' && town && phase === 'playing' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        if (!event.repeat) queueTownShot();
        return;
      }
      if (phase !== 'playing' || !flightKeys.has(event.code) || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof HTMLButtonElement && event.code === 'Space') return;
      event.preventDefault();
      keys.add(event.code);
    });
    document.addEventListener('keyup', event => keys.delete(event.code));
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === canvas;
      if (pointerWasLocked && !locked) pause();
      pointerWasLocked = locked;
    });
    document.addEventListener('pointerlockerror', pointerFallback);
    document.addEventListener('mousemove', event => {
      if (phase === 'playing' && document.pointerLockElement === canvas) look(event.movementX * .0026, event.movementY * .0026);
    });
    // Pysäytä lento, kun käyttäjä vaihtaa välilehteä tai ikkunan kohdistus katoaa.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pause();
    });
    window.addEventListener('blur', pause);
    window.addEventListener('resize', () => { redraw = true; });
    canvas.addEventListener('pointerdown', event => {
      if (phase !== 'playing' || event.button !== 0 || event.pointerType !== 'mouse') return;
      if (document.pointerLockElement === canvas) {
        queueTownShot();
        return;
      }
      Object.assign(drag, { id: event.pointerId, x: event.clientX, y: event.clientY });
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
      if (phase !== 'playing' || drag.id !== event.pointerId) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      Object.assign(drag, { x: event.clientX, y: event.clientY });
      look(dx * .0031, dy * .0031);
    });
    canvas.addEventListener('lostpointercapture', () => { drag.id = null; });

    const stick = byId('touch-stick');
    bindTouchDrag(stick, event => {
      const bounds = stick.getBoundingClientRect();
      const dx = event.clientX - bounds.left - bounds.width / 2;
      const dy = event.clientY - bounds.top - bounds.height / 2;
      const length = Math.max(29, Math.hypot(dx, dy));
      touch.x = dx / length;
      touch.y = dy / length;
      stick.firstElementChild.style.transform = 'translate(' + touch.x * 26 + 'px,' + touch.y * 26 + 'px)';
    }, () => {
      touch.x = 0;
      touch.y = 0;
      stick.firstElementChild.style.transform = '';
    });
    let lookX = 0;
    let lookY = 0;
    bindTouchDrag(byId('touch-look'), (event, first) => {
      if (!first) look((event.clientX - lookX) * .0049, (event.clientY - lookY) * .0049);
      lookX = event.clientX;
      lookY = event.clientY;
    });
    for (const name of ['up', 'down']) {
      bindTouchDrag(byId('touch-' + name), () => { touch[name] = true; }, () => { touch[name] = false; });
    }
  }

  // Suuri väli renderöintien välillä ei muutu pitkäksi simulaatioaskeleeksi.
  // Tauolla piirretään uudelleen vain tilamuutoksen tai ikkunan koon muutoksen jälkeen.
  function frame(now) {
    const dt = clamp((now - previousFrame) / 1000, .001, .075);
    previousFrame = now;
    if (phase === 'playing') {
      update(dt);
      if (soundEnabled && rotorTone) rotorTone.frequency.setTargetAtTime(84 + Math.hypot(camera.vx, camera.vy, camera.vz) * 2.2, audio.currentTime, .1);
      redraw = true;
    }
    if (redraw) {
      if (town) town.showWeapon = phase === 'playing' && respawnAt === Infinity && objective.hitAt === null;
      renderer.render(camera, tanks, allies, naval ? naval.crew : hostiles, particles, time, shots, naval, town);
      updateMarkers();
      redraw = false;
    }
    requestAnimationFrame(frame);
  }

  function renderError(error) {
    console.error(error);
    setPhase('error');
    setText(overlayTitle, '3D-näkymä ei käynnistynyt');
    setText(overlayDetail, 'Avaa sivu WebGL:ää tukevassa selaimessa ja lataa se uudelleen.');
  }

  try {
    renderer = new Renderer(canvas, keepRouteClear, reconSites);
    resetFlight();
    if (savedMission > 1) setPhase('resume');
    attachControls();
    let phaseBeforeLoss;
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      phaseBeforeLoss = phase;
      setPhase('error');
      setText(overlayTitle, '3D-yhteys katkesi');
      setText(overlayDetail, 'Peli jatkuu, kun selain palauttaa 3D-yhteyden.');
    });
    // WebGL-puskurit ovat palautuksen jälkeen kelvottomia. Rakenna renderöijä
    // uudelleen säilyttäen pelitila ja anna käyttäjän jatkaa tauolta.
    canvas.addEventListener('webglcontextrestored', () => {
      try {
        renderer = new Renderer(canvas, keepRouteClear, reconSites);
        if (naval) renderer.setSeaLevel(strait);
        if (town) renderer.setTownLevel(minab);
        setPhase(phaseBeforeLoss === 'playing' ? 'paused' : phaseBeforeLoss);
      } catch (error) {
        renderError(error);
      }
    });
    requestAnimationFrame(frame);
  } catch (error) {
    renderError(error);
  }
})();
