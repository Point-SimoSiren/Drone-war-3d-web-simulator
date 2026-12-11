// Vihollistulitus, laukauksien liike ja osumat pelaajaan.
(() => {
  'use strict';

  const { tankModel } = window.TankModels;
  const { warshipGunModel } = window.StraitWorld;
  const { clamp, cameraAxes } = window.FlightGeometry;
  const weapons = window.FlightWeapons;
  const turretTurnRate = 1.8;
  const barrelPitchRate = 1.2;

  window.createProjectileSystem = (session, services) => {
    const { actorImpact, maxHull, hitRecovery, playerExposed, flightObstruction, showImpact,
      random, particle, setHull, notice, playShot } = services;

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
      const targetYaw = yaw - session.naval.warship.yaw;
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
      const dx = session.camera.x - actor.x, dz = session.camera.z - actor.z;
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
      const height = session.camera.y - origin[1];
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
      if (session.time < actor.nextShot || (!continuing && session.time < session.nextEnemyShot)) return;
      const { forward, right, up } = cameraAxes({ yaw, pitch });
      if (flightObstruction(origin, forward, distance) !== Infinity) {
        actor.roundsLeft = 0;
        return;
      }
      const side = shipGun ? actor.nextBarrel * warshipGunModel.spacing : 0;
      const position = origin.map((value, axis) => value + forward[axis] * weapon.muzzle + right[axis] * side);
      if (shipGun && session.renderer.vesselImpact(session.naval.warship, position, forward, distance - weapon.muzzle) !== Infinity) {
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
      session.shots.push({ position, direction, weapon, remaining: weapon.range + 5, traveled: 0 });
      if (shipGun) actor.nextBarrel = -actor.nextBarrel;
      if (!continuing) session.nextEnemyShot = session.time + .72;
      const rounds = continuing ? actor.roundsLeft : weapon.rounds ?? 1;
      actor.roundsLeft = rounds - 1;
      actor.nextShot = session.time + (actor.roundsLeft > 0 ? weapon.interval : weapon.cooldown + random(0, .6));
      particle(...position, 0, 0, 0, weapon.color, weapon.size * 2.8, .15, 1, .75, .95);
      playShot(distance, weapon);
    }

    // Testaa luodin liike suhteessa pelaajan samanaikaiseen liikkeeseen.
    // fraction lyhentää pelaajan askelta, jos luodin kantama loppuu kesken päivityksen.
    function projectileHit(shot, length, fraction, player) {
      const movement = [session.camera.x - player.x, session.camera.y - player.y, session.camera.z - player.z];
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
      if (session.time < session.damageUntil) return;
      setHull(session.hull - 1);
      session.damageUntil = session.time + hitRecovery;
      if (session.hull === 0) {
        showImpact([session.camera.x, session.camera.y, session.camera.z], null, source + ' tuhosi droonin');
      } else {
        notice(source + ' · Runko ' + session.hull + '/' + maxHull, 1.4);
      }
    }

    function moveShots(dt, player) {
      session.shots = session.shots.filter(shot => {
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

    return { engage, moveShots, turnTankTurret };
  };
})();
