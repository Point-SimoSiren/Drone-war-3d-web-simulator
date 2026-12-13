// WebGL-puskurit, maailman piirtojärjestys, projektio ja törmäyskyselyt.
(() => {
  'use strict';

  const FOV = Math.tan(24 * Math.PI / 180);
  const NEAR = 0.18;
  const FAR = 950;
  const { TAU, clamp, dot, subtract, tint, Mesh, cameraAxes, viewMatrix, modelMatrix, poseMatrix } = window.FlightGeometry;
  const { sampleHeights, groundHeight, terrainImpact, colliderImpact, terrain } = window.FlightHeightfield;
  const { WATER_LEVEL, heights, surfaceHeight, riverCenter, riverHalfWidth,
    river, crossing, decorate, outpost, reconStructure } = window.AbadanWorld;
  const { seaWater, shoreCamp, seaVessel, submarine, submarineShadow, warshipGunMount, warshipGunBarrels, warshipShell,
    warshipGunPose } = window.StraitWorld;
  const { minabMarket, marketPerson } = window.MinabWorld;
  const { tankModel, tank, turret, barrel, scorched, looseTrack } = window.TankModels;
  const { crewBody, crewThigh, crewShin, crewBoot, crewLimbLength } = window.CrewModels;
  const drone = window.droneMesh;
  const { skyVertex, skyFragment, worldVertex, worldFragment, effectVertex, effectFragment, program } = window.FlightShaders;

  class Renderer {
    constructor(canvas, keepRouteClear = () => false, reconSites = []) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl', { alpha: false, antialias: true, depth: true });
      if (!gl) throw new Error('WebGL ei ole käytettävissä.');
      this.gl = gl;
      this.sky = program(gl, skyVertex, skyFragment, ['aPoint'], ['uForward', 'uRight', 'uUp', 'uLens', 'uSea']);
      this.world = program(gl, worldVertex, worldFragment,
        ['aPosition', 'aNormal', 'aColor'], ['uModel', 'uView', 'uProjection', 'uEye', 'uType', 'uAlpha', 'uTime', 'uSea']);
      this.effects = program(gl, effectVertex, effectFragment,
        ['aPosition', 'aColor', 'aEffect', 'aAlpha'], ['uView', 'uProjection', 'uPointScale']);
      this.quad = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      this.effectBuffer = gl.createBuffer();
      this.tracerBuffer = gl.createBuffer();
      this.pointLimit = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1];

      const shadow = new Mesh();
      for (let i = 0; i < 24; i++) {
        const circle = angle => [Math.cos(angle), 0, Math.sin(angle)];
        shadow.face([[0, 0, 0], circle((i + 1) * TAU / 24), circle(i * TAU / 24)], [0, 0, 0]);
      }
      // Mallien verteksipuskurit ovat staattisia. Alueen esteiden osumadata jää CPU:lle.
      this.colliders = [];
      const { structure, pavement } = crossing(this.colliders);
      const meshes = {
        terrain: terrain(heights), water: river(), bridge: structure, bridgeRoad: pavement, scenery: decorate(this.colliders, keepRouteClear),
        base: outpost(this.colliders), hull: tank(false), turret: turret(), barrel: barrel(),
        wreckTurret: scorched(turret()), wreckBarrel: scorched(barrel()), looseTrack: looseTrack(),
        drone: drone(), hostileDrone: drone(true), crewThigh: crewThigh(), crewShin: crewShin(), crewBoot: crewBoot(), shadow
      };
      for (const [name, mesh] of Object.entries(meshes)) this[name] = this.upload(mesh);
      this.reconStructures = reconSites.map(site => {
        const build = ruined => {
          const colliders = [];
          const model = this.upload(reconStructure(site, ruined, colliders));
          for (const collider of colliders) this.colliders.push({ ...collider, site, ruined });
          return model;
        };
        return { site, intact: build(false), ruins: build(true) };
      });
      this.crewBodies = [0, 1, 2].map(variant => this.upload(crewBody(variant)));
      this.wreckHulls = [0, 1, 2, 3].map(mask => this.upload(tank(true, mask)));
      this.identity = modelMatrix(0, 0, 0, 0, 1, 1, 1, 0);
      this.resize();
    }

    upload(mesh) {
      const { gl } = this;
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.data), gl.STATIC_DRAW);
      return { buffer, count: mesh.data.length / 9 };
    }

    setLevel(level) {
      this.atSea = level.scene === 'sea';
      this.inTown = level.scene === 'town';
      this.atFactory = level.scene === 'factory';
      if (this.atSea) this.loadSea(level);
      if (this.inTown) this.loadTown(level);
      if (this.atFactory && this.factory?.level !== level) this.factory = window.FactoryWorld.build(this, level);
    }

    loadSea(level) {
      if (this.seaLevel === level) return;
      const samples = sampleHeights(level.terrainHeight);
      const colliders = [], hullColliders = [], tankerColliders = [];
      const mountColliders = [], barrelColliders = [];
      this.sea = {
        samples, colliders, hullColliders, tankerColliders, mountColliders, barrelColliders,
        ground: this.upload(terrain(samples, true)), water: this.upload(seaWater()),
        camp: this.upload(shoreCamp(level, samples, colliders)),
        warship: this.upload(seaVessel(false, hullColliders)), tanker: this.upload(seaVessel(true, tankerColliders)),
        gunMount: this.upload(warshipGunMount(mountColliders)), gunBarrels: this.upload(warshipGunBarrels(barrelColliders)),
        shell: this.upload(warshipShell()), submarine: this.upload(submarine()), submarineShadow: this.upload(submarineShadow())
      };
      this.seaLevel = level;
    }

    loadTown(level) {
      if (this.townLevel === level) return;
      const colliders = [];
      const { mesh, paving } = minabMarket(level, colliders);
      this.town = {
        colliders, buildings: this.upload(mesh), paving: this.upload(paving),
        civilians: Array.from({ length: 9 }, (_, index) => this.upload(marketPerson(index))),
        commander: this.upload(window.buildMinabCommander()), aiming: this.upload(window.buildMinabCommander('aiming')),
        wounded: this.upload(window.buildMinabCommander('wounded')),
        guard: this.upload(marketPerson(6, 'guard')), callingGuard: this.upload(marketPerson(6, 'calling')),
      };
      this.townLevel = level;
    }

    surfaceHeight(x, z) {
      if (this.atFactory) return this.factory.level.terrainHeight(x, z);
      if (this.inTown) return 0;
      return this.atSea ? Math.max(0, groundHeight(x, z, this.sea.samples)) : surfaceHeight(x, z);
    }

    vesselImpact(ship, origin, direction, length, gun) {
      if (length <= 0) return Infinity;
      const impact = ({ position, right, up, forward }, colliders, limit) => {
        const toLocal = vector => [dot(vector, right), dot(vector, up), -dot(vector, forward)];
        const local = toLocal(subtract(origin, position));
        const ray = toLocal(direction);
        const end = local.map((value, axis) => value + ray[axis] * limit);
        const low = local.map((value, axis) => Math.min(value, end[axis]));
        const high = local.map((value, axis) => Math.max(value, end[axis]));
        return colliderImpact(local, ray, limit, low, high, colliders);
      };
      const { hullColliders, tankerColliders, mountColliders, barrelColliders } = this.sea;
      const hull = impact({ position: [ship.x, ship.y, ship.z], ...cameraAxes(ship) }, ship.tanker ? tankerColliders : hullColliders, length);
      if (!gun) return hull;
      const { mount, barrels } = warshipGunPose(ship, gun);
      const limit = Math.min(length, hull);
      return Math.min(hull, impact(mount, mountColliders, limit), impact(barrels, barrelColliders, limit));
    }

    // Palauta lähimmän staattisen pinnan etäisyys normalisoitua suuntaa pitkin.
    // Infinity merkitsee vapaata väliä. game.js vertaa tulosta yksiköiden osumaetäisyyksiin.
    worldImpact(origin, direction, length, ignoreSite) {
      if (length <= 0) return Infinity;
      const end = origin.map((value, axis) => value + direction[axis] * length);
      const low = origin.map((value, axis) => Math.min(value, end[axis]));
      const high = origin.map((value, axis) => Math.max(value, end[axis]));
      if (this.atFactory) return colliderImpact(origin, direction, length, low, high, this.factory.colliders);
      const sea = this.atSea && this.sea;
      const town = this.inTown && this.town;
      let nearest = town ? Infinity : terrainImpact(origin, direction, length, low, high, sea ? sea.samples : heights);
      if (direction[1] !== 0) {
        const distance = ((sea || town ? 0 : WATER_LEVEL) - origin[1]) / direction[1];
        if (distance >= 0 && distance <= length && distance < nearest) {
          const x = origin[0] + direction[0] * distance;
          const z = origin[2] + direction[2] * distance;
          if (sea || town || Math.abs(z - riverCenter(x)) <= riverHalfWidth(x) + 18) nearest = distance;
        }
      }
      // Vertaa rajauslaatikoita ennen kalliimpia kolmiotestejä.
      return Math.min(nearest, colliderImpact(origin, direction, Math.min(length, nearest), low, high,
        town ? town.colliders : sea ? sea.colliders : this.colliders, ignoreSite));
    }

    // HUD skaalautuu CSS:llä. Rajaa 3D-puskurin pikselitiheys ja leveys,
    // jotta korkean DPI:n näyttö ei kasvata renderöintikuormaa kohtuuttomasti.
    resize() {
      const { canvas, gl } = this;
      const scale = Math.min(window.devicePixelRatio || 1, 1.65, 2000 / Math.max(1, canvas.clientWidth));
      const width = Math.max(1, Math.round(canvas.clientWidth * scale));
      const height = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (this.width === width && this.height === height) return;
      canvas.width = width;
      canvas.height = height;
      this.width = width;
      this.height = height;
      this.aspect = width / height;
      this.projection = new Float32Array([
        1 / (FOV * this.aspect), 0, 0, 0,
        0, 1 / FOV, 0, 0,
        0, 0, (FAR + NEAR) / (NEAR - FAR), -1,
        0, 0, 2 * FAR * NEAR / (NEAR - FAR), 0
      ]);
      gl.viewport(0, 0, width, height);
    }

    // Muunna maailmapiste HUDin 0–1-koordinaateiksi. Jätä reunoille varaa HTML-merkinnöille.
    project(point, camera) {
      const axes = cameraAxes(camera);
      const relative = subtract(point, [camera.x, camera.y, camera.z]);
      const depth = dot(relative, axes.forward);
      if (depth <= NEAR) return null;
      const x = dot(relative, axes.right) / (depth * FOV * this.aspect);
      const y = dot(relative, axes.up) / (depth * FOV);
      if (Math.abs(x) > .96 || Math.abs(y) > .92) return null;
      return [(x + 1) / 2, (1 - y) / 2];
    }

    draw(mesh, model, type = 0, alpha = 1, mode = this.gl.TRIANGLES) {
      const { gl, world } = this;
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
      gl.vertexAttribPointer(world.aPosition, 3, gl.FLOAT, false, 36, 0);
      gl.vertexAttribPointer(world.aNormal, 3, gl.FLOAT, false, 36, 12);
      gl.vertexAttribPointer(world.aColor, 3, gl.FLOAT, false, 36, 24);
      gl.uniformMatrix4fv(world.uModel, false, model);
      gl.uniform1f(world.uType, type);
      gl.uniform1f(world.uAlpha, alpha);
      gl.drawArrays(mode, 0, mesh.count);
    }

    // Piirrä lyhyt jana luodin nykyisestä kärjestä aiemmin kuljettuun suuntaan.
    // Kuljetun matkan rajoitus estää janan ulottumisen laukaisukohdan taakse.
    drawTracers(shots) {
      const vertices = [];
      for (const { position, direction, weapon, traveled } of shots) {
        if (traveled <= 0) continue;
        const length = Math.min(weapon.tracer, traveled);
        const tail = position.map((value, axis) => value - direction[axis] * length);
        vertices.push(...tail, 0, 1, 0, ...tint(weapon.color, .8), ...position, 0, 1, 0, ...weapon.color);
      }
      if (!vertices.length) return;
      const { gl, tracerBuffer } = this;
      gl.bindBuffer(gl.ARRAY_BUFFER, tracerBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.DYNAMIC_DRAW);
      this.draw({ buffer: tracerBuffer, count: vertices.length / 9 }, this.identity, 3, 1, gl.LINES);
    }

    drawCrewShadow(actor, rx = .53, rz = .61, yaw = 0) {
      // Sovita pehmeä varjo kaltevaan maahan mittaamalla korko sen reunoilta.
      const x = actor.x - .16, z = actor.z + .12;
      const y = this.inTown ? actor.y : this.surfaceHeight(x, z);
      const model = modelMatrix(x, y + .025, z, yaw, rx, 1, rz, 0);
      model[1] = (this.surfaceHeight(x + model[0], z + model[2]) - this.surfaceHeight(x - model[0], z - model[2])) * .5;
      model[9] = (this.surfaceHeight(x + model[8], z + model[10]) - this.surfaceHeight(x - model[8], z - model[10])) * .5;
      this.draw(this.shadow, model, 2, .53);
    }

    drawCrew(actor, time) {
      const { x, y, z, yaw } = actor;
      const sinYaw = Math.sin(yaw), cosYaw = Math.cos(yaw);
      const phase = time * 6 + actor.origin;
      let hipY = y + .91 + (actor.moving ? .014 * Math.cos(phase) ** 2 : 0);
      // Valitse ensin kummankin kengän paikka maastosta. Laske lantiota alamäessä
      // tarvittaessa sen verran, että molemmat jalat yltävät askelensa päätepisteeseen.
      const feet = [-1, 1].map(side => {
        const hipX = x + side * .116 * cosYaw, hipZ = z + side * .116 * sinYaw;
        const stride = actor.moving ? side * .23 * Math.sin(phase) : .08 * side;
        const footX = hipX + stride * sinYaw, footZ = hipZ - stride * cosYaw;
        const lift = actor.moving ? .115 * Math.max(0, side * Math.cos(phase)) ** 2 : 0;
        const ankleY = (actor.chute ? y : this.surfaceHeight(footX, footZ)) + .10 + lift;
        hipY = Math.min(hipY, ankleY + Math.sqrt((2 * crewLimbLength) ** 2 - stride ** 2));
        return { side, hipX, hipZ, footX, footZ, ankleY, stride };
      });
      this.draw(this.crewBodies[actor.index % this.crewBodies.length], modelMatrix(x, hipY - .91, z, yaw, 1, 1, 1, 0));
      for (const { side, hipX, hipZ, footX, footZ, ankleY, stride } of feet) {
        // Samanpituiset reisi ja sääri muodostavat tasakylkisen kolmion. Sen puolikas
        // antaa polven taivutuksen, kun lonkan ja nilkan välinen etäisyys tunnetaan.
        const drop = hipY - ankleY;
        const legAngle = Math.atan2(stride, drop);
        const bend = Math.acos(clamp(Math.hypot(stride, drop) / (2 * crewLimbLength), 0, 1));
        const thighPitch = legAngle + bend;
        const kneeForward = crewLimbLength * Math.sin(thighPitch);
        this.draw(this.crewThigh, modelMatrix(hipX, hipY, hipZ, yaw, side, 1, 1, thighPitch));
        this.draw(this.crewShin, modelMatrix(hipX + sinYaw * kneeForward, hipY - crewLimbLength * Math.cos(thighPitch),
          hipZ - cosYaw * kneeForward, yaw, 1, 1, 1, legAngle - bend));
        this.draw(this.crewBoot, modelMatrix(footX, ankleY, footZ, yaw, 1, 1, 1, 0));
      }
    }

    drawFallenCrew({ x, z, yaw, index }) {
      // Lantio jää kaatumispaikalle. Aseta vartalo rinteen suuntaiseksi myös sillalla.
      const s = Math.sin(yaw), c = Math.cos(yaw);
      const headY = this.surfaceHeight(x - s, z + c), footY = this.surfaceHeight(x + s, z - c);
      const pitch = Math.PI / 2 - Math.atan2(headY - footY, 2);
      const hipY = this.surfaceHeight(x, z) + .32;
      const up = [-s * Math.sin(pitch), Math.cos(pitch), c * Math.sin(pitch)];
      const body = modelMatrix(x - .91 * up[0], hipY - .91 * up[1], z - .91 * up[2], yaw, 1, 1, 1, pitch);
      this.draw(this.crewBodies[index % this.crewBodies.length], body);
      for (const side of [-1, 1]) {
        const legYaw = yaw + side * .17;
        const legX = Math.sin(legYaw), legZ = -Math.cos(legYaw);
        const hipX = x + side * .116 * c, hipZ = z + side * .116 * s;
        const thighPitch = pitch - .20, shinPitch = pitch - .12;
        const thigh = crewLimbLength * Math.sin(thighPitch), shin = crewLimbLength * Math.sin(shinPitch);
        const kneeX = hipX + legX * thigh, kneeY = hipY - crewLimbLength * Math.cos(thighPitch), kneeZ = hipZ + legZ * thigh;
        this.draw(this.crewThigh, modelMatrix(hipX, hipY, hipZ, legYaw, side, 1, 1, thighPitch));
        this.draw(this.crewShin, modelMatrix(kneeX, kneeY, kneeZ, legYaw, 1, 1, 1, shinPitch));
        this.draw(this.crewBoot, modelMatrix(kneeX + legX * shin, kneeY - crewLimbLength * Math.cos(shinPitch),
          kneeZ + legZ * shin, legYaw, 1, 1, 1, pitch));
      }
    }

    drawTankTurret(x, y, z, yaw, pitch, barrelPitch, wreck) {
      const mount = modelMatrix(x, y, z, yaw, 1, 1, 1, pitch);
      this.draw(wreck ? this.wreckTurret : this.turret, mount);
      // Saranan korkeus ja etäisyys tornikehästä kiertyvät tornin mukana.
      // Piippu saa lisäksi oman korotuskulmansa tämän pisteen ympäri.
      const h = tankModel.barrelPivotY, f = tankModel.barrelPivotForward;
      this.draw(wreck ? this.wreckBarrel : this.barrel, modelMatrix(
        x + mount[4] * h - mount[8] * f, y + mount[5] * h - mount[9] * f, z + mount[6] * h - mount[10] * f,
        yaw, 1, 1, 1, pitch + barrelPitch));
    }

    drawMarketPerson(person, time) {
      const { x, y, z, yaw } = person;
      let model = this.town.civilians[person.index % this.town.civilians.length];
      if (person.commander) model = person.aiming ? this.town.aiming : this.town.commander;
      if (person.wounded) model = this.town.wounded;
      if (person.isGuard) model = person.calling ? this.town.callingGuard : this.town.guard;
      if (person.fallPose) {
        const pose = person.fallPose;
        const body = modelMatrix(pose.x, pose.y, pose.z, pose.yaw, 1, pose.heightScale, 1, pose.pitch);
        this.draw(model, body);
        for (const side of [-.115, .115]) {
          this.draw(this.crewBoot, modelMatrix(
            pose.x + side * body[0] + .10 * body[4], pose.y + .10 * body[5],
            pose.z + side * body[2] + .10 * body[6], pose.yaw, 1, 1, 1, pose.pitch));
        }
        return;
      }
      const stride = person.moving ? Math.sin(time * (person.wounded ? 6.8 : 16) + person.index * 1.78) : 0;
      const dip = person.wounded ? -.09 * Math.max(0, stride) : .055 * Math.abs(stride);
      const lean = person.wounded ? -.17 - .05 * stride : person.moving ? -.1 : 0;
      this.draw(model, modelMatrix(x, y + dip, z, yaw, 1, 1, 1, lean));
      const sine = Math.sin(yaw), cosine = Math.cos(yaw);
      for (const side of [-1, 1]) {
        const swing = side * stride * (person.wounded && side === 1 ? .23 : 1);
        this.draw(this.crewBoot, modelMatrix(x + side * .115 * cosine + .26 * swing * sine,
          y + .10 + .21 * Math.max(0, swing), z + side * .115 * sine - .26 * swing * cosine, yaw, 1, 1, 1, .24 * swing));
      }
    }

    drawPlayerShotgun(camera, axes, firedAt, time) {
      this.playerShotgun ??= this.upload(window.buildPlayerShotgun());
      const recoil = Math.max(0, 1 - (time - firedAt) / .19);
      const position = [camera.x, camera.y, camera.z].map((value, axis) =>
        value + .22 * axes.right[axis] - .27 * axes.up[axis] + (1.10 - .11 * recoil) * axes.forward[axis]);
      // Etualan malli peittää maailman, mutta sen omat pinnat peittävät toisensa syvyyden mukaan.
      this.gl.depthRange(0, .01);
      this.draw(this.playerShotgun, modelMatrix(...position, camera.yaw - .12, .63, .63, .63, camera.pitch + .065 + recoil * .12));
      this.gl.depthRange(0, 1);
    }

    drawWreck(tank, inView) {
      if (inView(tank.x, tank.y + 1, tank.z, 4.1)) {
        this.draw(this.wreckHulls[tank.detachedTracks], modelMatrix(tank.x, tank.y, tank.z, tank.yaw, 1, 1, 1, .08));
      }
      for (const part of tank.debris) {
        const { x, y, z, yaw, pitch, side } = part;
        if (!inView(x, y, z, side ? 3.4 : 5.8)) continue;
        if (side) {
          this.draw(this.looseTrack, modelMatrix(x, y, z, yaw, side, 1, 1, pitch));
        } else {
          this.drawTankTurret(x, y, z, yaw, pitch, part.barrelPitch, true);
        }
      }
    }

    // Läpinäkyvät savu- ja kipinähiukkaset sekoittuvat takaa eteen.
    // Yksi dynaaminen puskuri ja piirto riittävät kaikille näkyville hiukkasille.
    drawEffects(particles, view, eye) {
      if (!particles.length) return;
      const { gl, effects } = this;
      const samples = particles.map(particle => {
        const age = particle.age / particle.life;
        const distance = (particle.x - eye[0]) ** 2 + (particle.y - eye[1]) ** 2 + (particle.z - eye[2]) ** 2;
        return { particle, age, distance };
      });
      samples.sort((a, b) => b.distance - a.distance);
      const vertices = new Float32Array(samples.length * 9);
      samples.forEach(({ particle, age }, index) => {
        const alpha = particle.kind === 0 ? Math.min(1, age * 10 + .24) * (1 - age) ** 1.5 : (1 - age);
        vertices.set([
          particle.x, particle.y, particle.z, ...particle.color,
          particle.size * (1 + particle.growth * age), particle.kind, alpha * particle.alpha
        ], index * 9);
      });
      gl.useProgram(effects);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.effectBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
      for (const [attribute, size, offset] of [['aPosition', 3, 0], ['aColor', 3, 12], ['aEffect', 2, 24], ['aAlpha', 1, 32]]) {
        gl.enableVertexAttribArray(effects[attribute]);
        gl.vertexAttribPointer(effects[attribute], size, gl.FLOAT, false, 36, offset);
      }
      gl.uniformMatrix4fv(effects.uView, false, view);
      gl.uniformMatrix4fv(effects.uProjection, false, this.projection);
      gl.uniform2f(effects.uPointScale, this.height / (2 * FOV), this.pointLimit);
      gl.drawArrays(gl.POINTS, 0, samples.length);
      for (const attribute of ['aPosition', 'aColor', 'aEffect', 'aAlpha']) gl.disableVertexAttribArray(effects[attribute]);
    }

    render(camera, tanks, allies, hostiles, particles, time, shots, naval, town, fallenCrew, field) {
      this.resize();
      const { gl, sky, world } = this;
      const axes = cameraAxes(camera);
      const eye = [camera.x, camera.y, camera.z];
      const view = viewMatrix(eye, axes);
      // Pallon täytyy olla kokonaan näkymän ulkopuolella ennen kuin yksityiskohtainen
      // malli voidaan ohittaa. Irronneet osat testataan erikseen hylyn rungosta.
      const inView = (x, y, z, radius) => {
        const offset = [x - eye[0], y - eye[1], z - eye[2]];
        const farEdge = dot(offset, axes.forward) + radius;
        return farEdge >= NEAR && Math.abs(dot(offset, axes.right)) <= farEdge * FOV * this.aspect + radius &&
          Math.abs(dot(offset, axes.up)) <= farEdge * FOV + radius;
      };
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(sky);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.enableVertexAttribArray(sky.aPoint);
      gl.vertexAttribPointer(sky.aPoint, 2, gl.FLOAT, false, 0, 0);
      gl.uniform3fv(sky.uForward, axes.forward);
      gl.uniform3fv(sky.uRight, axes.right);
      gl.uniform3fv(sky.uUp, axes.up);
      gl.uniform2f(sky.uLens, FOV * this.aspect, FOV);
      gl.uniform1f(sky.uSea, naval ? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disableVertexAttribArray(sky.aPoint);

      // Taivaan jälkeen läpinäkymätön maailma ja hahmot käyttävät syvyyspuskuria.
      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(world);
      for (const attribute of ['aPosition', 'aNormal', 'aColor']) gl.enableVertexAttribArray(world[attribute]);
      gl.uniformMatrix4fv(world.uView, false, view);
      gl.uniformMatrix4fv(world.uProjection, false, this.projection);
      gl.uniform3fv(world.uEye, eye);
      gl.uniform1f(world.uTime, time);
      gl.uniform1f(world.uSea, naval ? 1 : 0);
      if (field) {
        window.FactoryWorld.draw(this, field, time, inView);
      } else if (town) {
        this.draw(this.town.paving, this.identity);
        this.draw(this.town.buildings, this.identity);
      } else if (naval) {
        this.draw(this.sea.ground, this.identity, 7);
        this.draw(this.sea.water, this.identity, 6);
        this.draw(this.sea.camp, this.identity);
        if (naval.submarine && !naval.submarine.hidden) {
          const sub = naval.submarine;
          if (sub.y < -3.8 && !sub.sinking) this.draw(this.sea.submarineShadow, modelMatrix(sub.x, 0, sub.z, sub.yaw, 1, 1, 1, 0), 8);
          else this.draw(this.sea.submarine, modelMatrix(sub.x, sub.y, sub.z, sub.yaw, 1, 1, 1, sub.pitch ?? 0));
        }
        if (naval.bomb) {
          const bomb = naval.bomb;
          this.draw(this.sea.shell, modelMatrix(bomb.x, bomb.y, bomb.z, 0, .8, .8, .8, -Math.PI / 2));
        }
        for (const ship of [naval.warship, ...naval.tankers].filter(Boolean)) {
          if (!ship.hidden && inView(ship.x, ship.y + 4, ship.z, 34)) {
            this.draw(ship.tanker ? this.sea.tanker : this.sea.warship, modelMatrix(ship.x, ship.y, ship.z, ship.yaw, 1, 1, 1, ship.pitch));
            if (!ship.tanker) {
              const { mount, barrels } = warshipGunPose(ship, naval.gun);
              this.draw(this.sea.gunMount, poseMatrix(mount));
              this.draw(this.sea.gunBarrels, poseMatrix(barrels));
            }
          }
        }
        for (const { position, direction, weapon } of shots) {
          const [dx, dy, dz] = direction;
          this.draw(this.sea.shell, modelMatrix(...position, Math.atan2(dx, -dz), weapon.size, weapon.size, weapon.size,
            Math.atan2(dy, Math.hypot(dx, dz))), 3);
        }
      } else {
        this.draw(this.terrain, this.identity, 1);
        this.draw(this.water, this.identity, 4);
        this.draw(this.bridge, this.identity);
        this.draw(this.bridgeRoad, this.identity, 5);
        this.draw(this.scenery, this.identity);
        this.draw(this.base, this.identity);
        for (const { site, intact, ruins } of this.reconStructures) {
          if (inView(site.x, site.y + 4, site.z, 17)) this.draw(site.destroyedAt === null ? intact : ruins, this.identity);
        }
      }

      // Varjot ja hiukkaset lukevat syvyyttä kirjoittamatta sitä. Muuten läpinäkyvä
      // varjo voisi peittää myöhemmin piirrettävän mallin tai hiukkasen.
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      for (const tank of tanks) {
        this.draw(this.shadow, modelMatrix(tank.x - 1.1, tank.y + .15, tank.z + .85, tank.yaw, 3.1, 1, 4.3, 0), 2, .54);
      }
      for (const actor of hostiles) {
        if (actor.kind === 'crew') this.drawCrewShadow(actor);
      }
      for (const actor of fallenCrew) {
        if (inView(actor.x, actor.y + .32, actor.z, 1.4)) this.drawCrewShadow(actor, .46, 1.05, actor.yaw);
      }
      if (town) {
        for (const person of town.people) {
          if (!person.hidden && inView(person.x, person.y + .95, person.z, 1.4)) this.drawCrewShadow(person);
        }
      }
      gl.disable(gl.BLEND);
      gl.depthMask(true);

      for (const tank of tanks) {
        if (tank.destroyedAt !== null) {
          this.drawWreck(tank, inView);
        } else if (inView(tank.x, tank.y + 1.2, tank.z, 5.9)) {
          this.draw(this.hull, modelMatrix(tank.x, tank.y, tank.z, tank.yaw, 1, 1, 1, 0));
          this.drawTankTurret(tank.x, tank.y + tankModel.turretBaseY, tank.z, tank.turret, 0, tank.turretPitch, false);
        }
      }
      for (const ally of allies) {
        if (ally.hidden) continue;
        this.draw(this.drone, modelMatrix(ally.x, ally.y, ally.z, ally.yaw, 1, 1, 1, ally.pitch));
        if (field && ally.loaded) this.draw(this.factory.cargo, modelMatrix(ally.x, ally.y - .59, ally.z, ally.yaw, 1, 1, 1, 0));
      }
      for (const actor of hostiles) {
        const { x, y, z, yaw } = actor;
        if (actor.kind === 'drone') {
          this.draw(this.hostileDrone, modelMatrix(x, y, z, yaw, 1, 1, 1, actor.pitch));
        } else if (inView(x, y + .95, z, 1.3)) {
          this.drawCrew(actor, time);
        }
      }
      for (const actor of fallenCrew) {
        if (inView(actor.x, actor.y + .32, actor.z, 1.4)) this.drawFallenCrew(actor);
      }
      if (town) {
        for (const person of town.people) {
          if (!person.hidden && inView(person.x, person.y + .95, person.z, 2.2)) this.drawMarketPerson(person, time);
        }
      }
      this.drawTracers(shots);
      const weaponView = town ?? field;
      if (weaponView?.showWeapon) this.drawPlayerShotgun(camera, axes, weaponView.firedAt, time);
      for (const attribute of ['aPosition', 'aNormal', 'aColor']) gl.disableVertexAttribArray(world[attribute]);

      gl.enable(gl.BLEND);
      gl.depthMask(false);
      this.drawEffects(particles, view, eye);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  }

  window.FlightRenderer = Renderer;
})();
