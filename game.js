(() => {
  'use strict';

  const { Renderer, TAU, bankRoadCenter, bridge, clamp, dot, flightBounds, surfaceHeight, terrainBlocks, cameraAxes } = window.Flight3D;
  const byId = id => document.getElementById(id);
  const viewport = byId('viewport');
  const canvas = byId('scene');
  const start = byId('start');
  const startLabel = start.querySelector('span');
  const overlayTitle = byId('overlay-title');
  const overlayDetail = byId('overlay-detail');
  const flightState = byId('flight-state').lastElementChild;
  const reticle = byId('reticle');
  const targetLock = byId('target-lock');
  const eventLabel = byId('flight-event');
  const waypoint = byId('waypoint');
  const waypointDistance = byId('waypoint-distance');
  const allyMarker = byId('ally-marker');
  const radar = byId('radar').getContext('2d');
  const drag = { id: null, x: 0, y: 0 };
  const touch = { x: 0, y: 0, up: false, down: false };
  const keys = new Set();
  const coarsePointer = window.matchMedia('(pointer: coarse)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pad = (value, digits = 2) => String(value).padStart(digits, '0');
  const random = (low, high) => low + Math.random() * (high - low);
  const base = { x: 0, z: 77 };
  const arrivalDistance = 36;
  const respawnDelay = 2.7;
  const routes = [
    [0, -9, 6.2, 8.8, .33, Math.PI],
    [18, -18, 8.6, 14, .30, .71],
    [-25, -19, 9.1, 13, .27, 1.34],
    [2, -48, 16, 11, .26, 2.2],
    [bridge.x, bridge.z + .5, 2.7, 46.5, .10, 1.10],
    [-88, 0, 37, 2.3, .11, 2.55, bankRoadCenter],
    [52, -153, 11, 9, .19, .39],
    [72, -221, 9, 19, .17, 5.42],
    [-151, -407, 25, 16, .15, 3.48],
    [13, -374, 28, 19, .14, 2.83],
    [177, -414, 26, 19, .16, .62],
    [81, -486, 31, 24, .12, 4.65]
  ];

  let renderer;
  let camera, tanks, ally, particles, time, nextAlly, respawnAt, hitUntil, eventUntil, playerHits, finishAt;
  let phase = 'ready';
  let pointerWasLocked = false;
  let previousFrame = performance.now();
  let redraw = true;
  let nextHud = 0;
  let audio;
  let rotorTone;
  let rotorVolume;
  let soundEnabled = false;

  function setText(element, value) {
    if (element.textContent !== value) element.textContent = value;
  }

  const compass = byId('compass-scale');
  for (let heading = -60; heading <= 420; heading += 5) {
    const tick = document.createElement('span');
    const wrapped = (heading + 360) % 360;
    const label = { 0: 'P', 90: 'I', 180: 'E', 270: 'L' }[wrapped];
    tick.className = 'compass-tick' + (heading % 15 === 0 ? ' major' : '');
    tick.style.left = heading * 2.3 + 'px';
    if (heading % 15 === 0) tick.textContent = label || pad(wrapped, 3);
    compass.append(tick);
  }

  function positionTank(tank) {
    const [centerX, centerZ, radiusX, radiusZ, rate, origin, roadCenter] = tank.route;
    const angle = origin + time * rate;
    tank.x = centerX + radiusX * Math.cos(angle);
    tank.z = (roadCenter ? roadCenter(tank.x) : centerZ) + radiusZ * Math.sin(angle);
    tank.y = surfaceHeight(tank.x, tank.z);
    const dx = -radiusX * Math.sin(angle);
    const roadSlope = roadCenter ? (roadCenter(tank.x + 1) - roadCenter(tank.x - 1)) / 2 : 0;
    const dz = radiusZ * Math.cos(angle) + roadSlope * dx;
    tank.yaw = Math.atan2(dx, -dz);
    tank.turret = tank.yaw + .47 * Math.sin(.73 * angle + tank.index * 1.9);
  }

  function resetFlight() {
    time = 0;
    nextAlly = Infinity;
    nextHud = 0;
    hitUntil = 0;
    eventUntil = 0;
    playerHits = 0;
    finishAt = Infinity;
    ally = null;
    particles = [];
    spawnDrone();
    tanks = routes.map((route, index) => {
      const tank = { route, index, destroyedAt: null, nextDust: index * .026, nextSmoke: 0 };
      positionTank(tank);
      return tank;
    });
    updateCount();
    eventLabel.hidden = true;
    setPhase('ready');
    updateHud();
  }

  function spawnDrone() {
    camera = { ...base, y: surfaceHeight(base.x, base.z) + 5.3, yaw: 0, pitch: -.060, vx: 0, vy: 0, vz: 0 };
    respawnAt = Infinity;
  }

  function setPhase(next) {
    phase = next;
    viewport.dataset.state = next;
    setText(flightState, { ready: 'VALMIINA', playing: 'LENNOSSA', paused: 'TAUOLLA', finished: 'SUORITETTU', error: 'EI YHTEYTTÄ' }[next]);
    overlayTitle.hidden = next === 'ready' || next === 'playing';
    overlayDetail.hidden = next === 'playing';
    start.hidden = next === 'error';
    allyMarker.hidden = true;
    if (next === 'paused') {
      setText(overlayTitle, 'Lento tauolla');
      setText(overlayDetail, 'Jatka samasta kohdasta.');
      setText(startLabel, 'Jatka lentoa');
    } else if (next === 'finished') {
      setText(overlayTitle, 'Harjoitus valmis');
      const hits = playerHits === 1 ? 'yhteen tankkiin' : playerHits + ' tankkiin';
      setText(overlayDetail, playerHits ? 'Osuit ' + hits + '.' : 'Liittolaisdroonit tuhosivat tankit.');
      setText(startLabel, 'Lennä uudelleen');
      eventLabel.hidden = true;
    } else {
      setText(startLabel, 'Aloita lento');
      setText(overlayDetail, 'Lennä suoraan tankkia päin.');
    }
    if (next !== 'playing') {
      clearInput();
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    }
    updateAudio();
    redraw = true;
  }

  function clearInput() {
    keys.clear();
    drag.id = null;
    Object.assign(touch, { x: 0, y: 0, up: false, down: false });
    byId('touch-stick').firstElementChild.style.transform = '';
  }

  function notice(message, duration = 2.6) {
    setText(eventLabel, message);
    eventLabel.hidden = false;
    eventUntil = time + duration;
  }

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
    if (phase === 'finished') resetFlight();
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
    const living = tanks.filter(tank => tank.destroyedAt === null).length;
    setText(byId('remaining'), pad(living) + ' / ' + pad(tanks.length));
    if (!living && finishAt === Infinity) finishAt = time + 3.1;
  }

  function distanceToTank(tank) {
    return Math.hypot(tank.x - camera.x, tank.z - camera.z);
  }

  function nearestTank() {
    let nearest = null;
    let distance = Infinity;
    for (const tank of tanks) {
      if (tank.destroyedAt !== null) continue;
      const current = distanceToTank(tank);
      if (current >= distance) continue;
      nearest = tank;
      distance = current;
    }
    return nearest;
  }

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
      } else {
        radar.beginPath();
        radar.arc(px, py, 5, 0, TAU);
        radar.fill();
      }
    };
    for (const tank of tanks) {
      if (tank.destroyedAt === null) mark(tank, '#f4c38e', 'square');
    }
    const nearest = nearestTank();
    if (nearest && distanceToTank(nearest) > range) mark(nearest, '#f4c38e', 'arrow');
    if (ally) mark(ally, '#d6f69c', 'circle');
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

  function firstTarget(origin, direction, limit, padding = 0) {
    let nearest = null;
    const radiusX = 2.25 + padding;
    const radiusY = 1.42 + padding;
    const radiusZ = 2.82 + padding;
    for (const tank of tanks) {
      if (tank.destroyedAt !== null) continue;
      const sine = Math.sin(tank.yaw);
      const cosine = Math.cos(tank.yaw);
      const x = origin[0] - tank.x;
      const z = origin[2] - tank.z;
      const offset = [(x * cosine + z * sine) / radiusX, (origin[1] - tank.y - 1.31) / radiusY, (z * cosine - x * sine) / radiusZ];
      const ray = [(direction[0] * cosine + direction[2] * sine) / radiusX, direction[1] / radiusY, (direction[2] * cosine - direction[0] * sine) / radiusZ];
      const a = dot(ray, ray);
      const b = dot(offset, ray);
      const c = dot(offset, offset) - 1;
      const discriminant = b * b - a * c;
      if (discriminant < 0) continue;
      const distance = c <= 0 ? 0 : (-b - Math.sqrt(discriminant)) / a;
      if (distance < 0 || distance > limit) continue;
      nearest = tank;
      limit = distance;
    }
    return nearest && !terrainBlocks(origin, direction, limit) ? nearest : null;
  }

  function updateHud() {
    const heading = ((camera.yaw * 180 / Math.PI % 360) + 360) % 360;
    const seconds = Math.floor(time);
    setText(byId('bearing'), pad(Math.round(heading) % 360, 3) + '°');
    compass.style.transform = 'translateX(' + (-heading * 2.3) + 'px)';
    setText(byId('flight-time'), pad(Math.floor(seconds / 60)) + ':' + pad(seconds % 60));
    setText(byId('speed'), pad(Math.round(Math.hypot(camera.vx, camera.vy, camera.vz) * 3.6)));
    setText(byId('altitude'), pad(Math.round(camera.y - surfaceHeight(camera.x, camera.z))));
    radarDraw();
  }

  function placeMarker(element, point) {
    element.hidden = !point;
    if (point) {
      element.style.left = point[0] * 100 + '%';
      element.style.top = point[1] * 100 + '%';
    }
  }

  function updateMarkers() {
    const aim = cameraAxes(camera).forward;
    const target = firstTarget([camera.x, camera.y, camera.z], aim, 170);
    reticle.classList.toggle('locked', target !== null);
    reticle.classList.toggle('hit', time < hitUntil);
    setText(targetLock, time < hitUntil ? 'OSUMA' : 'KOHDE');
    const nearest = nearestTank();
    const distance = nearest && distanceToTank(nearest);
    const showWaypoint = distance > arrivalDistance && (phase === 'ready' || phase === 'playing');
    const zonePoint = showWaypoint && renderer.project([nearest.x, nearest.y + 6, nearest.z], camera);
    placeMarker(waypoint, zonePoint);
    if (zonePoint) setText(waypointDistance, Math.round(distance) + ' m');
    placeMarker(allyMarker, ally && phase === 'playing' && renderer.project([ally.x, ally.y + .78, ally.z], camera));
  }

  function particle(x, y, z, vx, vy, vz, color, size, life, kind, growth, alpha, gravity = 0) {
    particles.push({ x, y, z, vx, vy, vz, color, size, life, kind, growth, alpha, gravity, age: 0 });
  }

  function blast(tank, byPlayer) {
    tank.destroyedAt = time;
    tank.nextSmoke = time;
    if (byPlayer) {
      playerHits++;
      hitUntil = time + .38;
    }
    updateCount();
    if (byPlayer) {
      notice(finishAt === Infinity ? 'Osuma tankkiin · Paluu tukikohtaan' : 'Osuma tankkiin', respawnDelay);
    } else if (respawnAt === Infinity) {
      notice('Liittolaisdroonin osuma tankkiin');
    }
    playBlast(Math.hypot(tank.x - camera.x, tank.z - camera.z));
    const { x, y, z } = tank;
    const lighter = reducedMotion.matches ? .63 : 1;
    particle(x, y + 1.8, z, 0, 3.5, 0, [1, .57, .13], 8.4, .44, 1, 1.3, .92 * lighter);
    for (let i = 0; i < 23; i++) {
      const angle = random(0, TAU);
      const speed = random(1.7, 9);
      particle(x + random(-2, 2), y + random(.6, 2.6), z + random(-2, 2),
        Math.sin(angle) * speed, random(1.8, 7.7), Math.cos(angle) * speed,
        [1, random(.25, .65), .09], random(2, 4.7), random(.42, 1.19), 1, 1.2, .88 * lighter, 5);
    }
    for (let i = 0; i < 43; i++) {
      const angle = random(0, TAU);
      const speed = random(3, 17);
      particle(x, y + 1.6, z, Math.sin(angle) * speed, random(1.9, 14), Math.cos(angle) * speed,
        [1, random(.40, .80), .18], random(.16, .55), random(.5, 1.35), 1, .2, .94 * lighter, 12);
    }
    for (let i = 0; i < 14; i++) {
      const angle = random(0, TAU);
      const dx = Math.sin(angle);
      const dz = Math.cos(angle);
      particle(x + dx * 1.6, y + .65, z + dz * 1.6, dx * random(1.4, 4.5), random(.15, .87), dz * random(1.4, 4.5),
        [.48, .42, .30], random(3, 5.3), random(1.6, 3.4), 0, 1.45, .55);
    }
  }

  function selectAllyTarget() {
    const forward = cameraAxes(camera).forward;
    const origin = [camera.x, camera.y, camera.z];
    let best = -Infinity;
    let selected = null;
    for (const tank of tanks) {
      if (tank.destroyedAt !== null) continue;
      const offset = [tank.x - camera.x, tank.y + 2 - camera.y, tank.z - camera.z];
      const distance = Math.hypot(...offset);
      if (distance > 110 || distance === 0 || terrainBlocks(origin, offset.map(value => value / distance), distance)) continue;
      const ahead = dot(offset, forward) / (distance || 1);
      const score = (ahead > .72 ? 4 : 0) - Math.abs(distance - 38) / 63 + ahead + random(0, .28);
      if (score <= best) continue;
      best = score;
      selected = tank;
    }
    return selected;
  }

  function sendAlly() {
    const target = selectAllyTarget();
    if (!target) {
      nextAlly = time + 2;
      return;
    }
    nextAlly = time + random(13, 21);
    const { right, forward } = cameraAxes(camera);
    const side = Math.random() < .5 ? -1 : 1;
    const x = target.x + right[0] * 29 * side - forward[0] * 12;
    const z = target.z + right[2] * 29 * side - forward[2] * 12;
    ally = { x, y: Math.max(target.y, surfaceHeight(x, z)) + 15, z, yaw: 0, pitch: 0, target, nextTrail: time };
  }

  function moveAlly(dt) {
    if (nextAlly === Infinity) {
      const nearest = nearestTank();
      if (nearest && distanceToTank(nearest) <= arrivalDistance) nextAlly = time + 4.2;
    }
    if (!ally && time >= nextAlly) sendAlly();
    if (!ally) return;
    const { target } = ally;
    if (target.destroyedAt !== null) {
      ally = null;
      nextAlly = time + 5.5;
      return;
    }
    const dx = target.x - ally.x;
    const dy = target.y + 1.65 - ally.y;
    const dz = target.z - ally.z;
    const distance = Math.hypot(dx, dy, dz);
    const step = dt * 13.5;
    if (distance <= step + 1.2) {
      blast(target, false);
      ally = null;
      return;
    }
    ally.x += dx / distance * step;
    ally.z += dz / distance * step;
    ally.y = Math.max(ally.y + dy / distance * step, surfaceHeight(ally.x, ally.z) + 1.05);
    ally.yaw = Math.atan2(dx, -dz);
    ally.pitch = Math.atan2(dy, Math.hypot(dx, dz));
    if (time >= ally.nextTrail) {
      ally.nextTrail = time + .045;
      particle(ally.x, ally.y, ally.z, 0, .12, 0, [.76, .93, .53], .38, .52, 1, .32, .59);
    }
  }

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
    if (time >= tank.nextDust && Math.hypot(tank.x - camera.x, tank.z - camera.z) < 105) {
      tank.nextDust = time + .15;
      const side = Math.random() < .5 ? -1.6 : 1.6;
      const s = Math.sin(tank.yaw);
      const c = Math.cos(tank.yaw);
      particle(tank.x - s * 2.4 + c * side, tank.y + .33, tank.z + c * 2.4 + s * side,
        -s * .5, random(.19, .45), c * .5, [.62, .53, .34], random(1.1, 2), random(.8, 1.5), 0, 1.9, .39);
    }
  }

  function look(dx, dy) {
    if (respawnAt !== Infinity) return;
    camera.yaw = (camera.yaw + dx + TAU) % TAU;
    camera.pitch = clamp(camera.pitch - dy, -1.22, 1.22);
  }

  function showImpact(tank) {
    const yaw = Math.atan2(tank.x - camera.x, camera.z - tank.z);
    const distance = 12.5;
    const x = tank.x - Math.sin(yaw) * distance;
    const z = tank.z + Math.cos(yaw) * distance;
    const y = Math.max(tank.y, surfaceHeight(x, z)) + 5.2;
    const pitch = Math.atan2(tank.y + 1.9 - y, distance);
    camera = { x, y, z, yaw, pitch, vx: 0, vy: 0, vz: 0 };
    respawnAt = time + respawnDelay;
    clearInput();
    updateAudio();
    blast(tank, true);
  }

  function moveCamera(dt) {
    if (respawnAt !== Infinity) {
      if (time >= respawnAt && finishAt === Infinity) {
        spawnDrone();
        updateAudio();
        notice('Uusi drooni tukikohdassa');
      }
      return;
    }
    const held = code => Number(keys.has(code));
    look((held('ArrowRight') - held('ArrowLeft')) * dt * 1.22, (held('ArrowDown') - held('ArrowUp')) * dt * .99);
    const forward = held('KeyW') - held('KeyS') - touch.y;
    const strafe = held('KeyD') - held('KeyA') + touch.x;
    const vertical = Math.min(1, held('Space') + Number(touch.up)) -
      Number(keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.down);
    const magnitude = Math.max(1, Math.hypot(forward, strafe));
    const speed = 19 / magnitude;
    const blend = 1 - Math.exp(-dt * 5.1);
    const axes = cameraAxes(camera);
    camera.vx += ((forward * axes.forward[0] + strafe * axes.right[0]) * speed - camera.vx) * blend;
    camera.vz += ((forward * axes.forward[2] + strafe * axes.right[2]) * speed - camera.vz) * blend;
    camera.vy += (forward * axes.forward[1] * speed + vertical * 8.2 - camera.vy) * blend;

    const nextX = clamp(camera.x + camera.vx * dt, flightBounds.minX, flightBounds.maxX);
    const nextZ = clamp(camera.z + camera.vz * dt, flightBounds.minZ, flightBounds.maxZ);
    const nextY = clamp(camera.y + camera.vy * dt, surfaceHeight(nextX, nextZ) + .87, flightBounds.ceiling);
    const delta = [nextX - camera.x, nextY - camera.y, nextZ - camera.z];
    const length = Math.hypot(...delta);
    const direction = length > 0 ? delta.map(value => value / length) : axes.forward;
    const impact = firstTarget([camera.x, camera.y, camera.z], direction, length, .24);
    if (impact) {
      showImpact(impact);
      return;
    }
    camera.vx = (nextX - camera.x) / dt;
    camera.vy = (nextY - camera.y) / dt;
    camera.vz = (nextZ - camera.z) / dt;
    camera.x = nextX;
    camera.y = nextY;
    camera.z = nextZ;
  }

  function update(dt) {
    time += dt;
    for (const tank of tanks) {
      if (tank.destroyedAt === null) positionTank(tank);
      tankEffects(tank);
    }
    moveCamera(dt);
    moveAlly(dt);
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
    if (time >= finishAt) setPhase('finished');
    if (time >= nextHud) {
      updateHud();
      nextHud = time + .053;
    }
  }

  function updateAudio() {
    if (!audio || !rotorVolume) return;
    const gain = soundEnabled && phase === 'playing' && respawnAt === Infinity ? .031 : 0;
    rotorVolume.gain.setTargetAtTime(gain, audio.currentTime, .1);
  }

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
    byId('sound').addEventListener('click', toggleSound);
    byId('reset').addEventListener('click', resetFlight);
    byId('touch-pause').addEventListener('click', pause);
    const flightKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight',
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    document.addEventListener('keydown', event => {
      if ((event.code === 'Escape' || event.code === 'KeyP') && !event.repeat && phase === 'playing') {
        pause();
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
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pause();
    });
    window.addEventListener('blur', pause);
    window.addEventListener('resize', () => { redraw = true; });
    canvas.addEventListener('pointerdown', event => {
      if (phase !== 'playing' || event.button !== 0 || event.pointerType !== 'mouse') return;
      if (document.pointerLockElement === canvas) return;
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

  function frame(now) {
    const dt = clamp((now - previousFrame) / 1000, .001, .075);
    previousFrame = now;
    if (phase === 'playing') {
      update(dt);
      if (soundEnabled && rotorTone) rotorTone.frequency.setTargetAtTime(84 + Math.hypot(camera.vx, camera.vy, camera.vz) * 2.2, audio.currentTime, .1);
      redraw = true;
    }
    if (redraw) {
      renderer.render(camera, tanks, ally, particles, time);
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
    renderer = new Renderer(canvas);
    resetFlight();
    attachControls();
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      setPhase('error');
      setText(overlayTitle, '3D-yhteys katkesi');
      setText(overlayDetail, 'Peli jatkuu, kun selain palauttaa 3D-yhteyden.');
    });
    canvas.addEventListener('webglcontextrestored', () => {
      try {
        renderer = new Renderer(canvas);
        setPhase('paused');
      } catch (error) {
        renderError(error);
      }
    });
    requestAnimationFrame(frame);
  } catch (error) {
    renderError(error);
  }
})();
