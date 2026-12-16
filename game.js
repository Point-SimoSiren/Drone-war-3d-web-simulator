// Yhteinen pelisilmukka, lennon tila ja tehtävien kytkentä käyttöliittymään.
(() => {
  'use strict';

  const Renderer = window.FlightRenderer;
  const { text } = window.FlightLanguage;
  const { TAU, clamp, dot, cameraAxes } = window.FlightGeometry;
  const { tankModel } = window.TankModels;
  const { surfaceHeight } = window.AbadanWorld;
  const { defense: mission, armor, recon: reconMission } = window.FlightMissions;
  const { stages, readSavedMission, nextMissionNumber, saveMission } = window.FlightCampaign;
  const { positionGround, nearPath } = window.GroundPaths;
  let savedMission = readSavedMission();
  let phaseBeforeMissionChoice = 'ready';
  const { base, reconArea } = window.FlightLevel;
  const reconSites = (reconArea?.sites ?? []).map(site => ({ ...site, y: surfaceHeight(site.x, site.z), destroyedAt: null }));
  const depot = reconSites.find(site => site.id === 'depot');
  const command = reconSites.find(site => site.id === 'command');
  const searchArea = reconArea && { ...reconArea.search, y: surfaceHeight(reconArea.search.x, reconArea.search.z) };
  const stations = mission.ground.filter(order => order.station).map(order => order.station)
    .concat(armor?.reinforcements ?? [], reconMission?.guards ?? []);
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
  const missionChoice = byId('mission-choice');
  const missionSelect = byId('mission-select');
  const cancelMission = byId('cancel-mission');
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
  const wreckTurretRadii = [1.54, .69, 1.56];
  const looseTrackRadii = [.34, .58, tankModel.trackHalfLength];
  const weapons = window.FlightWeapons;
  // Infinity ajastimessa tarkoittaa, ettei kyseistä tapahtumaa ole vielä ajastettu.
  // Tankin destroyedAt === null merkitsee, että tankki on yhä toiminnassa.
  const session = { assignment: mission, naval: null, town: null, phase: 'ready' };
  const { positionHostile, createTank, createHostile } = window.createAbadanActors(session);
  const { engage, moveShots, turnTankTurret } = window.createProjectileSystem(session, {
    actorImpact, maxHull, hitRecovery, playerExposed, flightObstruction, showImpact,
    random, particle, setHull, notice, playShot
  });
  const services = {
    createTank, createHostile, updateFlight, moveCamera, moveShots, playerExposed, engage, setHull,
    clearInput, updateAudio, explosion, notice, random, particle, showImpact, flightObstruction,
    actorImpact, crewRadii, reducedMotion, playShot, eventLabel, weapons, reconSites, depot, command, searchArea
  };
  let previousFrame = performance.now();
  let redraw = true;
  const flightAudio = window.createFlightAudio();
  const { playBlast } = flightAudio;

  // Vältä DOM-kirjoitusta, kun esimerkiksi HUDin sekuntilukema on ennallaan.
  function setText(element, value) {
    const translated = text(value);
    if (element.textContent !== translated) element.textContent = translated;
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

  function resetFlight() {
    prepareMission(1);
  }

  function populateMissionChoice(selected) {
    savedMission = Math.max(savedMission, readSavedMission());
    missionSelect.replaceChildren();
    stages.slice(0, savedMission).forEach((stage, index) => {
      const option = document.createElement('option');
      option.value = String(index + 1);
      option.textContent = (index + 1) + '. ' + text(stage.title);
      missionSelect.append(option);
    });
    missionSelect.value = String(selected);
  }

  function selectMission() {
    const number = Number(missionSelect.value);
    if (!Number.isInteger(number) || number < 1 || number > savedMission) return;
    // Rakenna Abadanin reservi uudelleen, jotta jatkotehtävän lähtö vastaa tallennettua alkutilaa.
    prepareMission(1);
    if (number > 1) prepareMission(number, true);
  }

  function applyScene() {
    session.renderer.setLevel(session.assignment.level);
  }

  function prepareMission(number, fromSave = false) {
    const stage = stages[number - 1];
    const previous = session.assignment;
    const keepWorld = stage.continueLevel && previous.level === stage.level && previous !== stage;
    session.assignment = stage;
    if (!keepWorld) {
      Object.assign(session, {
        naval: null, town: null, field: null, time: 0, nextAlly: Infinity, nextEnemyShot: 0, nextHud: 0,
        hitUntil: 0, eventUntil: 0, playerHits: 0, lastCrewHit: -Infinity,
        tanks: [], hostiles: [], fallenCrew: [], allies: [], particles: []
      });
      if (stage === mission) for (const site of reconSites) site.destroyedAt = null;
    }
    if (fromSave && stage.resumeClearedTanks !== undefined) {
      // Tallennuksessa on tehtävän numero. Abadanin jatkotehtävät aloitetaan reservistä.
      session.tanks = session.tanks.filter(tank => !tank.order.path).slice(stage.resumeClearedTanks);
      session.hostiles = session.hostiles.filter(actor => !actor.order?.path);
    }
    applyScene();
    session.mode = window.FlightModes[stage.id](session, services);
    session.mode.setup();
    setText(byId('location'), stage.level.location ?? mission.location);
    setText(byId('operation'), number === 1 ? '- ' + text(stage.operation) : '– ' + text('Tehtävä') + ' ' + number + ' · ' + text(stage.title));
    spawnDrone();
    eventLabel.hidden = true;
    updateCount();
    setPhase('ready');
    updateHud();
  }

  // Tyhjennä ilmassa olevat laukaukset ja palauta runko, kun pelaaja saa uuden droonin.
  function spawnDrone() {
    const level = session.assignment.level;
    const launch = level.launch ?? level.base;
    const { x, z, clearance = 5.3, pitch = -.060 } = launch;
    const yaw = session.mode.startYaw?.(launch) ?? launch.yaw ?? 0;
    session.camera = { x, z, y: session.renderer.surfaceHeight(x, z) + clearance, yaw, pitch, vx: 0, vy: 0, vz: 0 };
    session.mode.afterSpawn?.();
    session.respawnAt = Infinity;
    session.shots = [];
    session.damageUntil = 0;
    setHull(maxHull);
  }

  function setHull(value) {
    session.hull = value;
    viewport.dataset.hull = String(value);
    setText(hullLabel, String(value));
  }

  // Sama tilamuutos ohjaa HTML-kerrosta, kosketusohjainten näkyvyyttä ja ääntä.
  function setPhase(next) {
    session.phase = next;
    viewport.dataset.state = next;
    const resultLabel = { lost: 'MENETETTY', won: 'SUORITETTU', withdrawal: 'KESKEYTETTY' };
    setText(flightState, { ready: 'VALMIINA', resume: 'VALMIINA', select: 'TAUOLLA', playing: 'LENNOSSA', paused: 'TAUOLLA', finished: resultLabel[session.objective?.outcome], error: 'EI YHTEYTTÄ' }[next]);
    overlayTitle.hidden = next === 'playing';
    const withdrawal = next === 'finished' && session.objective.outcome === 'withdrawal';
    const won = next === 'finished' && session.objective.outcome === 'won';
    const operationComplete = won && session.assignment.closing !== undefined;
    byId('briefing-objective').hidden = next !== 'ready' && !withdrawal && !operationComplete;
    byId('support-note').hidden = !(won && session.assignment.showSupportNote);
    overlayDetail.hidden = next === 'playing';
    start.hidden = next === 'error';
    touchFire.hidden = !session.mode?.queueShot;
    byId('fire-key-hint').hidden = !session.mode?.queueShot;
    setText(touchFire, session.assignment.fireLabel ?? 'AMMU');
    touchFire.setAttribute('aria-label', text(session.assignment.fireDescription ?? 'Laukaise haulikko'));
    setText(byId('fire-key-hint').lastElementChild, session.assignment.fireDescription ?? 'Haulikko');
    restartCampaign.hidden = next !== 'resume';
    missionChoice.hidden = next !== 'resume' && next !== 'select';
    cancelMission.hidden = next !== 'select';
    const advances = next === 'finished' && nextMissionNumber(session.assignment, session.objective.outcome) > 0;
    for (const marker of allyMarkers) marker.hidden = true;
    if (next === 'resume') {
      populateMissionChoice(savedMission);
      setText(overlayTitle, 'Jatka operaatiota');
      setText(overlayDetail, 'Valitse tehtävä, jonka haluat aloittaa alusta.');
      setText(startLabel, 'Valitse tehtävä');
    } else if (next === 'select') {
      populateMissionChoice(stages.indexOf(session.assignment) + 1);
      setText(overlayTitle, 'Valitse tehtävä');
      setText(overlayDetail, 'Valitse avattu tehtävä aloitettavaksi alusta.');
      setText(startLabel, 'Valitse tehtävä');
    } else if (next === 'paused') {
      setText(overlayTitle, 'Lento tauolla');
      setText(overlayDetail, 'Jatka samasta kohdasta.');
      setText(startLabel, 'Jatka lentoa');
    } else if (next === 'finished' && session.assignment.retryOnLost && session.objective.outcome === 'lost') {
      setText(overlayTitle, session.assignment.spottedTitle);
      setText(overlayDetail, session.assignment.spottedDetail);
      setText(startLabel, session.assignment.retryLabel);
      eventLabel.hidden = true;
    } else if (withdrawal || operationComplete) {
      setText(overlayTitle, withdrawal ? session.assignment.interrupted : session.assignment.victory);
      const reminder = withdrawal && session.lastCrewHit === session.time ? ' ' + text(session.assignment.crewReminder) : '';
      setText(overlayDetail, text(session.assignment.dispatch) + reminder);
      setText(byId('briefing-objective'), session.assignment.closing);
      setText(startLabel, advances ? 'Seuraava tehtävänanto' : 'Aloita peli alusta');
      eventLabel.hidden = true;
    } else if (next === 'finished') {
      setText(overlayTitle, won ? mission.victory : mission.defeat);
      setText(overlayDetail, text(won ? mission.victoryDetail : mission.defeatDetail) + ' ' + text('Omat tankkiosumat') + ' ' + session.playerHits + '.');
      setText(startLabel, advances ? 'Seuraava tehtävänanto' : 'Palaa tehtävänantoon');
      eventLabel.hidden = true;
    } else if (next === 'ready') {
      setText(overlayTitle, session.assignment.title);
      setText(overlayDetail, session.assignment.briefing);
      setText(byId('briefing-objective'), session.assignment.objectiveText);
      setText(startLabel, session.assignment.startLabel);
    }
    if (next !== 'playing') {
      clearInput();
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    }
    updateAudio();
    redraw = true;
  }

  function clearInput() {
    controls.clear();
    session.mode?.clearInput?.();
  }

  function notice(message, duration = 2.6) {
    session.lastNotice = message;
    setText(eventLabel, message);
    eventLabel.hidden = false;
    session.eventUntil = session.time + duration;
  }

  function pointerFallback() {
    if (session.phase === 'playing' && session.time >= session.eventUntil) notice('Katso vetämällä hiirellä tai nuolinäppäimillä', 4);
  }

  function startFlight() {
    if (session.phase === 'resume' || session.phase === 'select') {
      selectMission();
      return;
    }
    if (session.phase === 'finished') {
      const retry = session.assignment.retryOnLost && session.objective.outcome === 'lost';
      const number = retry ? stages.indexOf(session.assignment) + 1 :
        nextMissionNumber(session.assignment, session.objective.outcome);
      prepareMission(number || 1);
      return;
    }
    if (session.phase !== 'ready' && session.phase !== 'paused') return;
    flightAudio.resume();
    start.blur();
    setPhase('playing');
    controls.requestMouse();
  }

  function queuePlayerShot() {
    session.mode.queueShot?.();
  }

  function pause() {
    if (session.phase === 'playing') setPhase('paused');
  }

  function updateCount() {
    const { statusLabel, status, remainingLabel, remaining, waypointLabel, canFire } = session.mode.hud();
    setText(byId('status-label'), statusLabel);
    setText(byId('base-strength'), status);
    setText(byId('remaining-label'), remainingLabel);
    setText(byId('remaining'), remaining);
    setText(byId('waypoint-label'), waypointLabel);
    touchFire.disabled = !canFire;
  }

  function distanceToUnit(unit) {
    return Math.hypot(unit.x - session.camera.x, unit.z - session.camera.z);
  }

  function nearestAttacker() {
    let nearest = null;
    let distance = Infinity;
    for (const unit of session.objective.targets) {
      if (unit.destroyedAt !== null) continue;
      const current = distanceToUnit(unit);
      if (current >= distance) continue;
      nearest = unit;
      distance = current;
    }
    return nearest;
  }

  function waypointTarget() {
    return session.mode.waypoint ? session.mode.waypoint() : nearestAttacker();
  }

  function drawRadarMarkers(mark, range) {
    for (const tank of session.tanks) {
      if (tank.destroyedAt === null) mark(tank, session.assignment === armor || tank.order.path ? '#f4c38e' : '#93968a', 'square');
    }
    const target = waypointTarget();
    if (session.town || session.field) {
      if (target?.kind === 'drone') {
        if (distanceToUnit(target) > range) mark(target, '#ff8975', 'arrow');
      } else if (target) mark(target, '#a3e6ee', distanceToUnit(target) > range ? 'arrow' : 'circle');
    } else if (session.naval) {
      if (target) {
        const ship = target === session.naval.warship || target === session.naval.submarine;
        const shape = distanceToUnit(target) > range ? 'arrow' : ship ? 'square' : 'circle';
        mark(target, ship ? '#f4c38e' : '#d6f69c', shape);
      }
      for (const ship of session.naval.tankers) mark(ship, '#a3e6ee', 'square');
      for (const actor of session.naval.crew) {
        if (actor.kind === 'drone') mark(actor, '#ff8975', 'diamond');
      }
    } else if (session.assignment === reconMission) {
      mark(target, '#a3e6ee', distanceToUnit(target) > range ? 'arrow' : 'circle');
      for (const site of session.objective.located) mark(site, '#a3e6ee', 'square');
    } else if (target && distanceToUnit(target) > range) {
      mark(target, '#f4c38e', 'arrow');
    }
    for (const actor of session.hostiles) {
      const reserve = actor.order && !actor.order.path && !actor.guard;
      mark(actor, reserve ? '#93968a' : '#ff8975', actor.kind === 'drone' ? 'diamond' : 'dot');
    }
    for (const ally of session.allies) if (!ally.hidden) mark(ally, '#d6f69c', 'circle');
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
    for (const tank of session.tanks) {
      const wreck = tank.destroyedAt !== null;
      const lift = wreck ? .79 : 1.22;
      const width = tank.detachedTracks === 3 ? 1.43 : tankModel.hullHalfWidth;
      const radii = [width + padding, lift + .11 + padding, tankModel.hullHalfLength + padding];
      const distance = actorImpact(tank, lift, radii, origin, direction, limit);
      if (distance === Infinity) continue;
      nearest = { tank, distance };
      limit = distance;
    }
    return nearest;
  }

  function aimedTank(origin, aim, range, padding = 0) {
    if (session.respawnAt !== Infinity) return null;
    const target = firstTankImpact(origin, aim, range, padding);
    if (!target || target.tank.destroyedAt !== null || session.renderer.worldImpact(origin, aim, target.distance) !== Infinity) return null;
    return target.tank;
  }

  function updateHud() {
    const heading = ((session.camera.yaw * 180 / Math.PI % 360) + 360) % 360;
    const seconds = Math.floor(session.time);
    setText(byId('bearing'), pad(Math.round(heading) % 360, 3) + '°');
    compass.style.transform = 'translateX(' + (-heading * 2.3) + 'px)';
    setText(byId('flight-time'), pad(Math.floor(seconds / 60)) + ':' + pad(seconds % 60));
    setText(byId('speed'), pad(Math.round(Math.hypot(session.camera.vx, session.camera.vy, session.camera.vz) * 3.6)));
    // Mittaa korkeus alapuoliseen osumapintaan. Sillan alla lukema tulee esimerkiksi vedestä.
    const altitude = session.town ? session.camera.y : session.renderer.worldImpact([session.camera.x, session.camera.y, session.camera.z], [0, -1, 0], activeBounds().ceiling + 10);
    setText(byId('altitude'), pad(Math.round(altitude === Infinity ? 0 : altitude)));
    window.drawFlightRadar(radar, session.camera, session.time, drawRadarMarkers);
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
    const recon = session.assignment === reconMission;
    const scanning = recon && session.objective.scanning !== null;
    const origin = [session.camera.x, session.camera.y, session.camera.z];
    const forward = cameraAxes(session.camera).forward;
    const cutscene = cameraLocked();
    viewport.classList.toggle('cutscene', !!cutscene);
    reticle.hidden = cutscene || (recon && session.objective.launchAt !== null) || (!!session.naval && session.objective.playerHitAt !== null);
    let locked = scanning;
    if (!recon && !session.naval && !session.town) locked = aimedTank(origin, forward, 170) !== null;
    if (session.naval?.gun && !reticle.hidden && session.respawnAt === Infinity) {
      const impact = session.renderer.vesselImpact(session.naval.warship, origin, forward, 175, session.naval.gun);
      locked = impact !== Infinity && flightObstruction(origin, forward, impact) === Infinity;
    }
    reticle.classList.toggle('locked', locked);
    reticle.classList.toggle('hit', !recon && session.time < session.hitUntil);
    const weaponView = session.town ?? session.field;
    reticle.classList.toggle('shotgun-aim', !!weaponView?.showWeapon);
    viewport.classList.toggle('taking-fire', session.time + hitRecovery - .24 < session.damageUntil);
    viewport.classList.toggle('height-alert', !!session.town && session.phase === 'playing' && session.objective.exposedAt !== null);
    const feedback = weaponView?.showWeapon ? session.time < weaponView.nextShot ? 'LADATAAN' : 'HAULIKKO VALMIS' : 'KOHDE';
    setText(targetLock, scanning ? 'TUNNISTUS ' + Math.floor(session.objective.scanProgress * 100) + ' %' : session.time < session.hitUntil ? 'OSUMA' : feedback);
    const nearest = waypointTarget();
    const distance = nearest && distanceToUnit(nearest);
    const showWaypoint = session.respawnAt === Infinity && session.phase === 'playing' &&
      (recon ? session.objective.launchAt === null && distance > 33 : distance > 8);
    const zonePoint = showWaypoint && session.renderer.project([nearest.x, nearest.y + (nearest.kind === 'drone' ? 1.8 : 6), nearest.z], session.camera);
    placeMarker(waypoint, zonePoint);
    if (zonePoint) setText(waypointDistance, Math.round(distance) + ' m');
    allyMarkers.forEach((marker, index) => {
      const ally = session.allies[index];
      placeMarker(marker, !session.naval && ally && session.phase === 'playing' && session.renderer.project([ally.x, ally.y + .78, ally.z], session.camera));
    });
  }

  // Hiukkaset ovat visuaalisia. kind 0 on savu tai pöly ja kind 1 on kipinä tai välähdys.
  function particle(x, y, z, vx, vy, vz, color, size, life, kind, growth, alpha, gravity = 0) {
    session.particles.push({ x, y, z, vx, vy, vz, color, size, life, kind, growth, alpha, gravity, age: 0 });
  }

  // Sama ehto estää uuden tulituksen ja pelaajan saamat osumat tukikohdassa sekä paluuviiveen aikana.
  function cameraLocked() {
    return session.field?.intro || (session.town && (session.objective.stage === 'escape' || session.objective.hitAt !== null));
  }

  function playerExposed() {
    if (session.respawnAt !== Infinity) return false;
    if (session.town || session.field) return !cameraLocked();
    if (session.naval) return session.objective.playerHitAt === null;
    return Math.hypot(session.camera.x - base.x, session.camera.z - base.z) > baseSafeRadius;
  }

  function flightObstruction(origin, direction, length) {
    const impact = session.renderer.worldImpact(origin, direction, length);
    return session.mode.obstruction?.(origin, direction, length, impact) ?? impact;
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
      const progress = clamp((session.time - tank.destroyedAt) / part.duration, 0, 1);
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
    if (tank.destroyedAt !== null) return 0;
    tank.destroyedAt = session.time;
    tank.nextSmoke = session.time;
    const viewBearing = Math.atan2(tank.x - session.camera.x, session.camera.z - tank.z);
    const toss = random(1.05, 1.80) * (Math.random() < .5 ? -1 : 1);
    tank.debris.push(launchWreckPart(tank, viewBearing + toss));
    for (const side of [-1, 1]) {
      if (Math.random() >= .30) continue;
      tank.detachedTracks |= side < 0 ? 1 : 2;
      tank.debris.push(launchWreckPart(tank, tank.yaw + side * Math.PI / 2 + random(-.42, .42), side));
    }
    if (byPlayer) {
      session.playerHits++;
      session.hitUntil = session.time + .38;
    } else if (session.respawnAt === Infinity) {
      notice('Liittolaisdroonin osuma tankkiin');
    }
    explosion(tank.x, tank.y + 1.8, tank.z);
    const radius = session.assignment.tankBlastRadius;
    return radius ? hitHostiles([tank.x, tank.y + 1, tank.z], radius) : 0;
  }

  // Rakennetaan samaan kohtaan välähdys, kipinät ja pöly. Liikeasetusta
  // kunnioitetaan himmentämällä kirkkaita efektejä.
  function explosion(x, y, z, scale = 1) {
    playBlast(Math.hypot(x - session.camera.x, z - session.camera.z));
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

  // Suosi näkyvää hyökkääjää ja jätä pelaajan tähtäämä tankki vapaaksi.
  // Pieni satunnaisosa estää liittolaista valitsemasta aina samaa tasatilanteessa.
  function sendAllies(origin, forward, playerTarget) {
    const candidates = [];
    // Säilytä riittävästi vapaita tankkeja henkilökohtaista tavoitetta varten.
    let available = session.tanks.filter(tank => tank.destroyedAt === null && !session.allies.some(ally => ally.target === tank)).length;
    if (session.assignment === armor) available -= session.assignment.quota - session.objective.personalKills;
    for (const tank of session.tanks) {
      if (tank === playerTarget || tank.destroyedAt !== null || session.allies.some(ally => ally.target === tank)) continue;
      const offset = [tank.x - session.camera.x, tank.y + 2 - session.camera.y, tank.z - session.camera.z];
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
      if (session.renderer.worldImpact(origin, offset.map(value => value / distance), distance) !== Infinity) continue;
      const angle = startAngle + launched * TAU / maxAllies;
      const x = tank.x + Math.cos(angle) * 31, z = tank.z + Math.sin(angle) * 31;
      session.allies.push({ x, y: Math.max(tank.y, surfaceHeight(x, z)) + 15, z, yaw: 0, pitch: 0, target: tank, nextTrail: session.time });
      launched++;
      if (session.allies.length === maxAllies) break;
    }
    session.nextAlly = session.time + (launched ? random(13, 21) : 2);
  }

  // Ensimmäiset liittolaiset aktivoituvat hyökkääjän ja pelaajan etäisyyden perusteella.
  // Korkeusraja pitää liittolaisen maaston yläpuolella sen seuratessa kohdetta.
  function moveAllies(dt) {
    if (session.nextAlly === Infinity) {
      const nearest = nearestAttacker();
      if (nearest && distanceToUnit(nearest) <= arrivalDistance) session.nextAlly = session.time + 4.2;
    }
    const canLaunch = session.allies.length < maxAllies && session.time >= session.nextAlly;
    if (!canLaunch && session.allies.length === 0) return;
    const origin = [session.camera.x, session.camera.y, session.camera.z];
    const forward = cameraAxes(session.camera).forward;
    // Pieni tähtäysvara antaa pelaajalle tilaa korjata lentolinjaa lähestyessään tankkia.
    const playerTarget = aimedTank(origin, forward, 55) ?? aimedTank(origin, forward, 55, 1.5);
    if (canLaunch) sendAllies(origin, forward, playerTarget);
    session.allies = session.allies.filter(ally => moveAlly(ally, dt, playerTarget));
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
    if (session.respawnAt === Infinity) {
      // Liittolainen voi osua paikallaan olevaan pelaajaan. Käännä tässä liike
      // pelaajan näkökulmaan, jotta myös tämä puolisko päivityksestä tulee testattua.
      const backwards = [ally.x - x, ally.y - y, ally.z - z];
      const length = Math.hypot(...backwards);
      const player = [session.camera.x, session.camera.y, session.camera.z];
      if (length > 0 && actorImpact(ally, 0, droneRadii, player, backwards.map(value => value / length), length) !== Infinity) {
        collideAt(player);
      }
    }
    Object.assign(ally, { x, y, z });
    ally.yaw = Math.atan2(dx, -dz);
    ally.pitch = Math.atan2(dy, Math.hypot(dx, dz));
    if (session.time >= ally.nextTrail) {
      ally.nextTrail = session.time + .045;
      particle(ally.x, ally.y, ally.z, 0, .12, 0, [.76, .93, .53], .38, .52, 1, .32, .59);
    }
    return true;
  }

  // Hylky savuaa vain rajallisen ajan. Liikkuvan tankin pölyä luodaan vain lähellä kameraa.
  function tankEffects(tank) {
    if (tank.destroyedAt !== null) {
      if (session.time >= tank.nextSmoke && session.time - tank.destroyedAt < 15) {
        tank.nextSmoke = session.time + .17;
        const shade = random(.16, .29);
        particle(tank.x + random(-1, 1), tank.y + 1.6, tank.z + random(-.9, .9),
          random(-.8, -.2), random(1.2, 2.5), random(.1, .75), [shade, shade * .91, shade * .75],
          random(2, 3.7), random(3.2, 5), 0, 2.2, .62);
      }
      return;
    }
    if (tank.moving && session.time >= tank.nextDust && Math.hypot(tank.x - session.camera.x, tank.z - session.camera.z) < 105) {
      tank.nextDust = session.time + .15;
      const side = Math.random() < .5 ? -1.6 : 1.6;
      const s = Math.sin(tank.yaw);
      const c = Math.cos(tank.yaw);
      particle(tank.x - s * 2.4 + c * side, tank.y + .33, tank.z + c * 2.4 + s * side,
        -s * .5, random(.19, .45), c * .5, [.62, .53, .34], random(1.1, 2), random(.8, 1.5), 0, 1.9, .39);
    }
  }

  function look(dx, dy) {
    if (session.respawnAt !== Infinity || (session.assignment === reconMission && session.objective.launchAt !== null) ||
        (session.naval && session.objective.playerHitAt !== null) || cameraLocked()) return;
    session.camera.yaw = (session.camera.yaw + dx + TAU) % TAU;
    session.camera.pitch = clamp(session.camera.pitch - dy, -1.22, 1.22);
  }

  // Etäisyys jalkojen ja pään väliseen janaan huomioi myös korkeuseron.
  function hitHostiles([x, y, z], radius, directHit = null) {
    let crewHits = 0;
    session.hostiles = session.hostiles.filter(actor => {
      if (actor.kind === 'crew') {
        const nearestY = clamp(y, actor.y, actor.y + 1 + crewRadii[1]);
        if (actor !== directHit && Math.hypot(x - actor.x, y - nearestY, z - actor.z) > radius) return true;
        crewHits++;
        if (session.assignment === mission) session.fallenCrew.push(actor);
      } else if (actor !== directHit) {
        return true;
      }
      actor.destroyedAt = session.time;
      return false;
    });
    return crewHits;
  }

  // Mittaa etäisyys kääntyneen rungon reunasta varsinaiseen törmäyspisteeseen.
  function nearbyTanks([x, y, z], margin) {
    const { hullHalfWidth, hullHalfLength, turretBaseY } = tankModel;
    return session.tanks.filter(tank => {
      if (tank.destroyedAt !== null) return false;
      const dx = x - tank.x, dz = z - tank.z;
      const c = Math.cos(tank.yaw), s = Math.sin(tank.yaw);
      const across = Math.abs(dx * c + dz * s) - hullHalfWidth;
      const along = Math.abs(dz * c - dx * s) - hullHalfLength;
      const above = Math.max(tank.y - y, y - tank.y - turretBaseY);
      return Math.hypot(Math.max(0, across), Math.max(0, along), Math.max(0, above)) <= margin;
    });
  }

  function collideAt(point, tank = null, directHit = null) {
    if (session.assignment === reconMission) {
      showImpact(point, null);
      return;
    }
    let crewHits = hitHostiles(point, session.assignment.crewImpactRadius ?? 3, directHit);
    const margin = session.assignment.tankImpactMargin;
    const tanks = margin === undefined ? [] : nearbyTanks(point, margin);
    if (tank && !tanks.includes(tank)) tanks.push(tank);
    for (const target of tanks) crewHits += blast(target, true);
    const messages = [];
    if (tanks.length) messages.push(tanks.length === 1 ? 'Osuma tankkiin' : tanks.length + ' tankkia tuhottu');
    if (directHit?.kind === 'drone') messages.push('Vihollisdrooni tuhoutui');
    if (crewHits) {
      session.lastCrewHit = session.time;
      messages.push(session.assignment.crewReminder || (crewHits === 1 ? 'Sotilas kukistettu' : crewHits + ' sotilasta kukistettu'));
    }
    if (directHit || crewHits) session.hitUntil = session.time + .38;
    showImpact(point, tank ?? tanks[0], messages.join(' · ') || 'Drooni tuhoutui');
  }

  // Siirrä kamera irti osumapisteestä ja pysäytä ohjaus paluuviiveen ajaksi.
  // Ympäristöosumassa käytä alkuperäistä kamerapaikkaa, jos uusi kuvakulma jää esteen taakse.
  function showImpact(point, tank, reason = 'Drooni tuhoutui') {
    const [impactX, impactY, impactZ] = point;
    const dx = impactX - session.camera.x;
    const dz = impactZ - session.camera.z;
    const bearing = Math.hypot(dx, dz) > .001 ? Math.atan2(dx, -dz) : session.camera.yaw;
    const distance = tank ? 12.5 : 6;
    let x = impactX - Math.sin(bearing) * distance;
    let z = impactZ + Math.cos(bearing) * distance;
    let y = Math.max(impactY - (tank ? 1.9 : 0), session.renderer.surfaceHeight(x, z)) + (tank ? 5.2 : 3.2);
    if (!tank) {
      const sight = [impactX - x, impactY - y, impactZ - z];
      const length = Math.hypot(...sight);
      if (session.renderer.worldImpact([x, y, z], sight.map(value => value / length), length) !== Infinity) {
        ({ x, y, z } = session.camera);
      }
    }
    const horizontal = Math.hypot(impactX - x, impactZ - z);
    const yaw = horizontal > .001 ? Math.atan2(impactX - x, z - impactZ) : session.camera.yaw;
    const pitch = horizontal > .001 || Math.abs(impactY - y) > .001 ? Math.atan2(impactY - y, horizontal) : session.camera.pitch;
    session.camera = { x, y, z, yaw, pitch, vx: 0, vy: 0, vz: 0 };
    session.respawnAt = session.time + respawnDelay;
    setHull(0);
    clearInput();
    updateAudio();
    if (session.assignment === reconMission || session.town || session.field) {
      particle(...point, 0, 2, 0, [.62, .60, .51], 1.2, .75, 0, 1.6, .75);
    } else if (!tank) {
      explosion(impactX, impactY, impactZ, .55);
    }
    notice(reason + (session.field ? ' · Paluu tehtaalle' : session.town ? ' · Paluu lähtökadulle' : session.naval ? ' · Paluu rannalle' : ' · Paluu tukikohtaan'), respawnDelay);
  }

  function activeBounds() {
    const level = session.assignment.level;
    return level.bounds ?? level.flightBounds;
  }

  function moveCamera(dt) {
    if (session.respawnAt !== Infinity) {
      if (session.time >= session.respawnAt) {
        spawnDrone();
        updateAudio();
        notice(session.field ? 'Uusi drooni tehtaalla' : session.town ? 'Uusi drooni lähtökadulla' : session.naval ? 'Uusi drooni rannalla' : 'Uusi drooni tukikohdassa');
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
    const axes = cameraAxes(session.camera);
    session.camera.vx += ((forward * axes.forward[0] + strafe * axes.right[0]) * speed - session.camera.vx) * blend;
    session.camera.vz += ((forward * axes.forward[2] + strafe * axes.right[2]) * speed - session.camera.vz) * blend;
    session.camera.vy += (forward * axes.forward[1] * speed + vertical * 8.2 - session.camera.vy) * blend;

    const bounds = activeBounds();
    const nextX = clamp(session.camera.x + session.camera.vx * dt, bounds.minX, bounds.maxX);
    const nextZ = clamp(session.camera.z + session.camera.vz * dt, bounds.minZ, bounds.maxZ);
    const nextY = Math.min(session.camera.y + session.camera.vy * dt, bounds.ceiling);
    // Testaa koko aiotun liikeaskeleen jana. Pelkkä loppupisteen tarkistus
    // päästäisi droonin esimerkiksi ohuen kaiteen läpi hitaalla ruudunpäivityksellä.
    const origin = [session.camera.x, session.camera.y, session.camera.z];
    const delta = [nextX - session.camera.x, nextY - session.camera.y, nextZ - session.camera.z];
    const length = Math.hypot(...delta);
    const direction = length > 0 ? delta.map(value => value / length) : axes.forward;
    const obstruction = flightObstruction(origin, direction, length);
    const collide = session.mode.collide ?? collideOnLand;
    const collided = collide(origin, direction, length, obstruction);
    if (collided) return;
    session.camera.vx = (nextX - session.camera.x) / dt;
    session.camera.vy = (nextY - session.camera.y) / dt;
    session.camera.vz = (nextZ - session.camera.z) / dt;
    session.camera.x = nextX;
    session.camera.y = nextY;
    session.camera.z = nextZ;
  }

  function collideOnLand(origin, direction, length, obstruction) {
    for (const ally of session.allies) obstruction = Math.min(obstruction, actorImpact(ally, 0, droneRadii, origin, direction, length));
    for (const tank of session.tanks) {
      for (const part of tank.debris) {
        const hit = actorImpact(part, part.side ? 0 : .58, part.side ? looseTrackRadii : wreckTurretRadii, origin, direction, length);
        obstruction = Math.min(obstruction, hit);
      }
    }
    let struckHostile = null;
    for (const actor of session.hostiles) {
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
    const player = { x: session.camera.x, y: session.camera.y, z: session.camera.z, yaw: 0 };
    moveCamera(dt);
    if (session.assignment !== reconMission) moveAllies(dt);
    moveShots(dt, player);
    const exposed = playerExposed();
    if (exposed) {
      for (const actor of session.hostiles) engage(actor, actor.kind, dt);
    } else {
      for (const actor of session.hostiles) actor.roundsLeft = 0;
    }
    for (const tank of session.tanks) {
      if (tank.destroyedAt !== null) continue;
      if (exposed) engage(tank, 'tank', dt);
      else turnTankTurret(tank, tank.yaw, 0, dt);
    }
  }

  // Uudet laukaukset syntyvät liikkeen päivityksen jälkeen ja liikkuvat seuraavalla askeleella.
  function update(dt) {
    session.time += dt;
    for (const tank of session.tanks) {
      if (tank.destroyedAt === null) positionGround(tank, session.time, surfaceHeight);
      else moveWreckParts(tank);
      tankEffects(tank);
    }
    for (const actor of session.hostiles) positionHostile(actor);
    const previousStrength = session.objective.strength;
    session.mode.update(dt);
    session.particles = session.particles.filter(item => {
      item.age += dt;
      if (item.age >= item.life) return false;
      item.vy -= item.gravity * dt;
      item.x += item.vx * dt;
      item.y += item.vy * dt;
      item.z += item.vz * dt;
      return true;
    });
    if (session.time >= session.eventUntil) eventLabel.hidden = true;
    updateCount();
    if (session.objective.outcome) {
      const next = nextMissionNumber(session.assignment, session.objective.outcome);
      savedMission = Math.max(savedMission, next);
      saveMission(next);
      setPhase('finished');
    } else if (session.objective.strength < previousStrength) {
      notice('Portti murrettu · Tukikohta ' + session.objective.strength + ' / ' + mission.strength);
    }
    // Raskaammat HUD-päivitykset ja tutka noin 19 kertaa sekunnissa.
    // Maailmaan sidotut HTML-merkinnät päivittyvät renderöinnin tahdissa.
    if (session.time >= session.nextHud) {
      updateHud();
      session.nextHud = session.time + .053;
    }
  }

  function updateAudio() {
    const ending = session.naval ? session.objective.playerHitAt !== null : cameraLocked();
    flightAudio.setFlying(session.phase === 'playing' && session.respawnAt === Infinity && !ending);
  }

  function toggleSound() {
    const soundEnabled = flightAudio.toggleSound();
    if (soundEnabled === undefined) return;
    showSoundSetting(soundEnabled);
    updateAudio();
  }

  function showSoundSetting(soundEnabled) {
    byId('sound').setAttribute('aria-pressed', String(soundEnabled));
    byId('sound').title = text(soundEnabled ? 'Kytke peliäänet pois' : 'Kytke peliäänet päälle');
    setText(byId('sound-label'), soundEnabled ? 'Ääni päällä' : 'Ääni pois');
  }

  function playShot(distance, weapon) {
    flightAudio.playShot(distance, weapon, weapon === weapons.warship);
  }

  const controls = window.createFlightControls({
    byId, canvas, isPlaying: () => session.phase === 'playing', canFire: () => !!session.mode?.queueShot,
    look, fire: queuePlayerShot, pause, resize: () => { redraw = true; }, pointerFallback
  });
  const { keys, touch } = controls;

  function attachControls() {
    start.addEventListener('click', startFlight);
    restartCampaign.addEventListener('click', resetFlight);
    byId('choose-mission').addEventListener('click', () => {
      if (session.phase === 'error' || session.phase === 'select') return;
      phaseBeforeMissionChoice = session.phase === 'playing' ? 'paused' : session.phase;
      setPhase('select');
    });
    cancelMission.addEventListener('click', () => setPhase(phaseBeforeMissionChoice));
    byId('sound').addEventListener('click', toggleSound);
    byId('reset').addEventListener('click', resetFlight);
    byId('touch-pause').addEventListener('click', pause);
    touchFire.addEventListener('click', queuePlayerShot);
    controls.attach();
  }

  // Suuri väli renderöintien välillä ei muutu pitkäksi simulaatioaskeleeksi.
  // Tauolla piirretään uudelleen vain tilamuutoksen tai ikkunan koon muutoksen jälkeen.
  function frame(now) {
    const dt = clamp((now - previousFrame) / 1000, .001, .075);
    previousFrame = now;
    if (session.phase === 'playing') {
      update(dt);
      flightAudio.setSpeed(Math.hypot(session.camera.vx, session.camera.vy, session.camera.vz));
      redraw = true;
    }
    if (redraw) {
      const weaponView = session.town ?? session.field;
      if (weaponView) weaponView.showWeapon = weaponView.firedAt !== undefined && session.phase === 'playing' && playerExposed();
      session.renderer.render(session.camera, session.tanks, session.allies, session.naval ? session.naval.crew : session.hostiles, session.particles, session.time, session.shots, session.naval, session.town, session.fallenCrew, session.field);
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

  const createRenderer = () => new Renderer(canvas, keepRouteClear, reconSites);

  function startGame(openingRenderer) {
    try {
      session.renderer = openingRenderer && !openingRenderer.gl.isContextLost() ? openingRenderer : createRenderer();
      resetFlight();
      if (savedMission > 1) setPhase('resume');
      attachControls();
      let phaseBeforeLoss;
      canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        phaseBeforeLoss = session.phase;
        setPhase('error');
        setText(overlayTitle, '3D-yhteys katkesi');
        setText(overlayDetail, 'Peli jatkuu, kun selain palauttaa 3D-yhteyden.');
      });
      // WebGL-puskurit ovat palautuksen jälkeen kelvottomia. Rakenna renderöijä
      // uudelleen säilyttäen pelitila ja anna käyttäjän jatkaa tauolta.
      canvas.addEventListener('webglcontextrestored', () => {
        try {
          session.renderer = createRenderer();
          applyScene();
          setPhase(phaseBeforeLoss === 'playing' ? 'paused' : phaseBeforeLoss);
        } catch (error) {
          renderError(error);
        }
      });
      previousFrame = performance.now();
      requestAnimationFrame(frame);
    } catch (error) {
      renderError(error);
    }
    overlayTitle.focus();
  }

  window.showOpeningFilm({
    canvas, createRenderer, audio: flightAudio,
    onDone(renderer, soundEnabled) {
      window.FlightLanguage.choose(() => {
        showSoundSetting(soundEnabled);
        window.showCommanderIntro(() => startGame(renderer));
      });
    }
  });
})();
