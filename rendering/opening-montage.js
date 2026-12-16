// Esittelyllä on oma aikajana. Kaikki paikat ja tehosteet johdetaan kohtauksen ajasta.
(() => {
  'use strict';
  const { clamp, randomFrom } = window.FlightGeometry;
  const mix = (a, b, t) => a + (b - a) * t;
  const point = (x, y, z) => ({ x, y, z });
  const between = (a, b, t) => point(mix(a.x, b.x, t), mix(a.y, b.y, t), mix(a.z, b.z, t));
  function looking(from, to) {
    const dx = to.x - from.x, dz = to.z - from.z;
    return { ...from, yaw: Math.atan2(dx, -dz), pitch: Math.atan2(to.y - from.y, Math.hypot(dx, dz)) };
  }

  const random = randomFrom(72);
  const sparks = Array.from({ length: 38 }, () => {
    const a = random() * Math.PI * 2, speed = 1 + random() * 6;
    return { dx: Math.cos(a) * speed, dz: Math.sin(a) * speed, dy: 2 + random() * 7,
      size: .6 + random() * 1.9, delay: random() * .28 };
  });
  function burst(scene, center, elapsed, scale) {
    if (elapsed < 0 || elapsed > 3) return;
    sparks.forEach((s, i) => {
      const age = elapsed - s.delay, smoke = i % 3 === 0;
      const life = smoke ? 2.8 : .75 + s.delay;
      if (age < 0 || age >= life) return;
      scene.particles.push({ x: center.x + s.dx * age * scale,
        y: center.y + (s.dy * age - (smoke ? 0 : 3.4 * age * age)) * scale, z: center.z + s.dz * age * scale,
        age, life, kind: smoke ? 0 : 1, color: smoke ? [.22, .21, .19] : [1, .53 + s.delay, .14],
        size: s.size * scale * (smoke ? 2.3 : 1.2), growth: smoke ? 1.4 : .4, alpha: .9 });
    });
  }

  function tracer(scene, from, to, phase, color) {
    if (phase < 0 || phase > 1) return;
    const p = between(from, to, phase);
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
    const distance = Math.hypot(dx, dy, dz);
    scene.shots.push({ position: [p.x, p.y, p.z], direction: [dx / distance, dy / distance, dz / distance],
      traveled: distance * phase, weapon: { color, tracer: 5, size: .3 } });
  }
  const amber = [1, .76, .35], red = [1, .40, .25];

  function tankShot(s, t) {
    const bridge = window.FlightLevel.bridge;
    const impact = 3.5;
    const target = point(bridge.x, bridge.deck + 1.4, bridge.z + 3);
    const craft = between(point(-9, 14, target.z + 70), target, Math.min(t / impact, 1));
    craft.x += 3 * Math.sin(Math.PI * Math.min(t / impact, 1));
    s.tanks.push({ ...target, y: bridge.deck, yaw: .1, turret: .3, turretPitch: .02,
      destroyedAt: t < impact ? null : impact, detachedTracks: 0, debris: [] });
    if (t >= impact) {
      const age = t - impact;
      s.tanks[0].debris.push({ x: target.x + 2 * age, y: bridge.deck + Math.max(.45, 1.5 + 6 * age - 4.8 * age * age),
        z: target.z - age, yaw: .3 + age, pitch: .6 * age, barrelPitch: 0 });
    }
    s.fpv = t >= 1.2 && t < 2.75;
    if (t < impact && !s.fpv) s.allies.push(looking(craft, target));
    if (s.fpv) s.camera = looking(craft, target);
    else if (t < 1.2) s.camera = looking(point(craft.x + 4, craft.y + 1.7, craft.z + 6), craft);
    else s.camera = looking(point(16 + t, bridge.deck + 9, target.z + 17 - t), target);
    burst(s, target, t - impact, 1.15);
  }

  function airBattle(s, t) {
    const enemy = point(2 + 5 * Math.sin(t * .95), 22 + Math.sin(t * 1.6), 14 - 7 * t);
    const wing = point(enemy.x - 6 - Math.sin(t), enemy.y - .9, enemy.z + 8);
    const lead = point(enemy.x + 2.2 * Math.cos(t), enemy.y + 1, enemy.z + 12);
    s.field = { people: [], drops: [], receipts: [], tracers: [], showWeapon: t >= 1.45 && t < 3.6,
      firedAt: t >= 3.35 ? 3.35 : -Infinity };
    s.fpv = s.field.showWeapon;
    if (!s.fpv) s.allies.push(looking(lead, enemy));
    s.allies.push(looking(wing, enemy));
    if (t < 3.55) s.hostiles.push({ ...looking(enemy, wing), kind: 'drone' });
    if (t < 2.9) {
      tracer(s, enemy, wing, (t * 2.3) % 1, red);
      tracer(s, wing, enemy, (t * 2 + .4) % 1, amber);
    }
    for (let i = 0; i < 7; i++) tracer(s, lead, point(enemy.x + Math.sin(i) * .85, enemy.y + Math.cos(i) * .55, enemy.z),
      (t - 3.35) * 5, amber);
    const hit = point(2 + 5 * Math.sin(3.55 * .95), 22 + Math.sin(3.55 * 1.6), 14 - 7 * 3.55);
    burst(s, hit, t - 3.55, .8);
    s.camera = s.fpv ? looking(lead, enemy) : t < 1.45
      ? looking(point(wing.x - 5, wing.y + 2.8, wing.z + 5), between(wing, enemy, .32))
      : looking(point(hit.x + 11 + t, hit.y + 4, hit.z + 12), hit);
  }

  function swarm(s, t) {
    const ship = window.StraitLevel.warship;
    s.naval = { warship: { ...ship, y: -Math.max(0, t - 4.7) * .4, pitch: -.018 * Math.max(0, t - 4.7) },
      gun: { yaw: .4, pitch: .15 }, tankers: [] };
    const deck = point(ship.x, 6, ship.z);
    let leader;
    for (let i = 0; i < 6; i++) {
      const hit = 3.55 + i * .23;
      const target = point(ship.x + (i % 2 ? 2 : -2), 5, ship.z + 12 - i * 5);
      const start = point(ship.x + (i - 2) * 4.3, 10 + i * 1.1, ship.z + 83 - i * 3);
      const craft = looking(between(start, target, Math.min(t / hit, 1)), target);
      if (i === 0) leader = craft;
      if (t < hit && !(i === 0 && t < 2.45)) s.allies.push(craft);
      burst(s, target, t - hit, i === 5 ? 2.6 : 1.1);
    }
    s.fpv = t < 2.45;
    s.camera = s.fpv ? looking(leader, deck) :
      looking(point(ship.x + 36 + t, 23 + .5 * t, ship.z + 45 - t * 2), point(ship.x, 6, ship.z + 4));
  }

  function supplyRun(s, t) {
    const site = window.FactoryLevel.sites[1];
    const end = point(site.x, site.y + 4, site.z);
    const lead = between(point(site.x + 4, 12, site.z + 56), end, Math.min(t / 4.7, 1));
    lead.y += Math.max(0, t - 4.7) * 3;
    lead.x -= Math.max(0, t - 4.7) * 3;
    const escort = point(lead.x - 4, lead.y + 1, lead.z + 2.5);
    s.field = { people: [], drops: [], receipts: [], tracers: [] };
    s.allies.push({ ...lead, yaw: -.12, pitch: -.08, loaded: t < 4.7 },
      { ...escort, yaw: -.12, pitch: -.05, loaded: true });
    s.field.people.push({ ...site, x: site.x + 1.8, index: 0, origin: 0, yaw: .4 });
    if (t >= 4.7) s.field.drops.push(point(end.x, Math.max(site.y, end.y - .8 - (t - 4.7) * 5), end.z));
    for (let i = 0; i < 8; i++) {
      const z = lead.z - 10 + i * 3.5, side = i % 2 ? 1 : -1;
      tracer(s, point(lead.x - 22 * side, 4 + i % 5, z), point(lead.x + 22 * side, 9 + i % 4, z - 7),
        (t * 1.8 + i * .37) % 1, i % 2 ? amber : red);
    }
    s.fpv = t >= 1.4 && t < 3.4;
    s.camera = s.fpv ? looking(point(lead.x + 4, lead.y + 1, lead.z + 5), escort) : t < 3.4
      ? looking(point(lead.x + 8, lead.y + 3, lead.z + 8), lead)
      : looking(point(end.x - 10, 5 + t * .2, end.z + 10), between(lead, end, .65));
  }

  const cuts = [
    { duration: 5.4, level: window.FlightLevel, shot: tankShot },
    { duration: 5.2, level: window.FactoryLevel, shot: airBattle },
    { duration: 6.4, level: window.StraitLevel, shot: swarm },
    { duration: 6.4, level: window.FactoryLevel, shot: supplyRun }
  ];
  function draw(renderer, time) {
    for (const cut of cuts) {
      if (time >= cut.duration) { time -= cut.duration; continue; }
      const s = { tanks: [], allies: [], hostiles: [], shots: [], particles: [], naval: null, field: null };
      cut.shot(s, time);
      renderer.setLevel(cut.level);
      renderer.render(s.camera, s.tanks, s.allies, s.hostiles, s.particles, time, s.shots, s.naval, null, [], s.field);
      return s.fpv;
    }
    return false;
  }
  window.OpeningMontage = { draw, duration: cuts.reduce((total, cut) => total + cut.duration, 0) };
})();
