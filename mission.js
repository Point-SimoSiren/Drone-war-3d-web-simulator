// Tehtävien yhteiset säännöt toimivat peliajalla ilman DOM- tai WebGL-riippuvuutta.
(() => {
  'use strict';

  // Kentän somistus jättää käsin laaditun kulkureitin levyisen käytävän vapaaksi.
  function nearPath(path, x, z, radius) {
    return path.slice(1).some(([bx, bz], i) => {
      const [ax, az] = path[i];
      const dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(x - ax - t * dx, z - az - t * dz) <= radius;
    });
  }

  // Reitti luetaan alkupisteestä peliajan perusteella. Tauko ja ruudunpäivitysnopeus
  // eivät muuta kuljettua matkaa. Reservillä on pelkkä asemapiste ja katsesuunta.
  function positionGround(unit, time, surfaceHeight) {
    const order = unit.order;
    unit.moving = false;
    if (!order.path) {
      [unit.x, unit.z] = order.station;
      unit.yaw = order.yaw;
    } else {
      let distance = Math.max(0, time - order.start) * order.speed;
      for (let i = 1; i < order.path.length; i++) {
        const [ax, az] = order.path[i - 1], [bx, bz] = order.path[i];
        const dx = bx - ax, dz = bz - az;
        const length = Math.hypot(dx, dz);
        if (distance < length || i === order.path.length - 1) {
          const fraction = Math.min(1, distance / length);
          unit.x = ax + fraction * dx;
          unit.z = az + fraction * dz;
          unit.yaw = Math.atan2(dx, -dz);
          unit.arrived = fraction === 1;
          unit.moving = time >= order.start && !unit.arrived;
          break;
        }
        distance -= length;
      }
    }
    unit.y = surfaceHeight(unit.x, unit.z);
  }

  // Kohteet ovat samoja olioita kuin pelisilmukassa. Tuhottu miehistö poistuu
  // näkymästä, mutta sen tuhoutumisaika säilyy tehtävän kirjanpidossa.
  function defendBase(units, strength, yard) {
    const targets = units.filter(unit => unit.order.path);
    return {
      targets, strength, remaining: targets.length, outcome: null,
      update() {
        if (this.outcome) return;
        this.remaining = 0;
        for (const unit of targets) {
          if (unit.destroyedAt !== null) continue;
          this.remaining++;
          if (!unit.breached && unit.z >= yard.minZ && unit.z <= yard.maxZ &&
              unit.x >= yard.minX && unit.x <= yard.maxX) {
            unit.breached = true;
            this.strength = Math.max(0, this.strength - 1);
          }
        }
        if (this.strength === 0) this.outcome = 'lost';
        else if (this.remaining === 0) this.outcome = 'won';
      }
    };
  }

  // Tankkiosumien kokonaismäärä kasvaa vain blast()-kutsussa pelaajan omasta
  // tuhosta. Lähtölukema sitoo laskurin tehtävän vaihtumiseen, ei droonin vaihtoon.
  function clearArmor(tanks, initialPlayerHits, quota) {
    return {
      targets: tanks.filter(tank => tank.destroyedAt === null),
      personalKills: 0, remaining: 0, outcome: null,
      update(playerHits) {
        this.remaining = this.targets.filter(tank => tank.destroyedAt === null).length;
        this.personalKills = playerHits - initialPlayerHits;
        if (this.personalKills >= quota) this.outcome = 'withdrawal';
      }
    };
  }

  function reconAndStrike(sites) {
    const scanSeconds = 1.15;
    return {
      located: new Set(), scanning: null, scanProgress: 0, launchAt: null, impactAt: null, outcome: null,
      update(time, dt, target) {
        if (this.launchAt !== null) {
          if (time >= this.impactAt + 4.8) this.outcome = 'won';
          return;
        }
        if (target !== this.scanning) {
          this.scanning = target;
          this.scanProgress = 0;
        }
        if (!target || !sites.includes(target) || this.located.has(target)) return;
        this.scanProgress = Math.min(1, this.scanProgress + dt / scanSeconds);
        if (this.scanProgress < 1) return;
        this.located.add(target);
        this.scanning = null;
        this.scanProgress = 0;
        if (this.located.size === sites.length) {
          this.launchAt = time;
          this.impactAt = time + 2.8;
        }
      }
    };
  }

  function openStrait(companions) {
    return {
      total: companions + 1, hits: 0, playerHitAt: null, fireAt: null, passageAt: null, outcome: null,
      registerImpact(time) {
        if (this.playerHitAt !== null) return;
        this.playerHitAt = time;
        this.hits = 1;
      },
      impactAt(index) {
        return this.playerHitAt + .78 + index * .34;
      },
      update(time) {
        if (this.playerHitAt === null) return;
        while (this.hits < this.total && time >= this.impactAt(this.hits - 1)) this.hits++;
        if (this.hits < this.total) return;
        if (this.fireAt === null) {
          this.fireAt = this.total === 1 ? this.playerHitAt : this.impactAt(this.total - 2);
          this.passageAt = this.fireAt + 7.6;
        }
        if (time >= this.passageAt + 12) this.outcome = 'won';
      }
    };
  }

  function findCommander(alertDelay) {
    return {
      enteredAt: null, hitAt: null, exposedAt: null, outcome: null,
      enter(time) {
        this.enteredAt ??= time;
      },
      confirmHit(time) {
        if (this.enteredAt !== null && !this.outcome) this.hitAt ??= time;
      },
      observeHeight(time, exposed) {
        if (this.hitAt !== null || this.outcome) return;
        if (!exposed) {
          this.exposedAt = null;
          return;
        }
        this.exposedAt ??= time;
        if (time >= this.exposedAt + alertDelay) this.outcome = 'lost';
      },
      update(time) {
        if (this.hitAt !== null && time >= this.hitAt + 1.65) this.outcome = 'won';
      }
    };
  }

  window.MissionRules = { nearPath, positionGround, defendBase, clearArmor, reconAndStrike, openStrait, findCommander };
})();
