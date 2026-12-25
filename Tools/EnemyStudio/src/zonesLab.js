// Vista "Zonas + Santuarios": el mismo tablero en las cinco zonas y la arena final. Al caer el jefe, la zona nueva avanza como una onda.
import * as THREE from 'three';
import { TURRETS } from './gameData.js';
import { MODELS } from './models/registry.js';
import { realmGround, setZoneGround, zoneGround } from './models/realmGround.js';
import { buildEffectCell, flowTime } from './models/tileSynergy.js';
import { hash } from './enemies/voxelDetail.js';
import { LAIR, SHRINES, ZONES } from './zones.js';
import { POWERS, powerClip } from './powers.js';
import { createCast } from './powerCast.js';

const COLS = 25;
const ROWS = 17;
const CELL = 2;
const GROUND = 0.375;
const WAVE_SPEED = 15; // metros por segundo
const WAVE_END = 46;
const BOSS_ROW = 5.2;
const MOTES = 110;

const SPOTS = [[3, 4], [21, 4], [3, 13], [21, 13]]; // centro de cada santuario, en el orden de SHRINES
const LAIR_AT = [12, 1];
const CORE_AT = [12, 9];
/** Caminos por los que entran los enemigos: puntos de quiebre en celdas. El último toca el núcleo. */
const ROUTES = [
  [[6, 0], [6, 9], [9.6, 9]], [[6, 16], [6, 9], [9.6, 9]],
  [[18, 0], [18, 9], [14.4, 9]], [[18, 16], [18, 9], [14.4, 9]],
  [[15, 16], [15, 13], [12, 13], [12, 11.4]],
];
const BOSS_ROUTE = [[12, 2], [12, 6.4]];
const EFFECTS = { dps: [[6, 2], [6, 3], [6, 4]], slow: [[18, 2], [18, 3], [18, 4]], antiHeal: [[6, 12], [6, 13], [6, 14]], stun: [[18, 12], [18, 13], [18, 14]] };
const TURRET_SPOTS = [[7, 4, 'BasicTurret'], [5, 7, 'FireTurret'], [19, 6, 'SniperTurret'], [17, 4, 'TeslaTurret'], [5, 11, 'ReaperTurret'], [7, 13, 'BasicTurret'], [17, 13, 'MortarTurret'], [19, 11, 'BallistaTurret'], [8, 7, 'WarBannerTurret'], [16, 11, 'RiftCannonTurret'], [10, 13, 'FireTurret'], [13, 15, 'TeslaTurret']];

const build = (id) => MODELS.find((m) => m.id === id).build();
const key = (x, z) => `${x},${z}`;
const worldOf = (x, z, y = GROUND) => new THREE.Vector3((x - (COLS - 1) / 2) * CELL, y, (z - (ROWS - 1) / 2) * CELL);
const lerpHex = (out, a, b, t) => out.set(a).lerp(new THREE.Color(b), t);

export function createZonesLab({ scene, camera, controls, canvas, lights }) {
  const stage = new THREE.Group();
  stage.visible = false;
  scene.add(stage);
  const tags = document.createElement('div');
  tags.id = 'zones-tags';
  tags.className = 'hidden';
  const banner = document.createElement('div');
  banner.id = 'zones-banner';
  banner.setAttribute('role', 'status');
  document.body.append(tags, banner);

  let ready = false;
  let saved = null; // luz del visor, para devolverla al salir
  let time = 0;
  let zone = 0;
  let next = null; // zona que está llegando
  let radius = 0;
  let shadow = false;
  let showTurrets = true;
  let aim = null; // santuario bajo el mouse
  let boss = null;
  let bannerTimer = 0;
  const center = new THREE.Vector3();
  const shrines = []; // { def, group, mixer, flames, clips, on, phase, left }
  const turrets = [];
  const effects = [];
  const walkers = [];
  const props = []; // { holder, kind, now, old, t, zone }
  let labels = [];

  // --- Tablero --------------------------------------------------------------
  const road = new Set();
  for (const route of [...ROUTES, BOSS_ROUTE]) {
    for (let i = 1; i < route.length; i++) {
      const [a, b] = [route[i - 1], route[i]];
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2);
      for (let j = 0; j <= n; j++) road.add(key(Math.round(a[0] + ((b[0] - a[0]) * j) / n), Math.round(a[1] + ((b[1] - a[1]) * j) / n)));
    }
  }
  const near = ([cx, cz], x, z, r) => Math.abs(x - cx) <= r && Math.abs(z - cz) <= r;
  const inCore = (x, z) => near(CORE_AT, x, z, 2);
  const inShrine = (x, z) => SPOTS.some((s) => near(s, x, z, 1)) || near(LAIR_AT, x, z, 1);

  /** Una malla instanciada por cada tipo de celda: son más de 300. */
  function paveCells() {
    const groups = new Map();
    const grass = ['CellGrass_Full', 'CellGrass_Full', 'CellGrass_Tall', 'CellGrass_Clover', 'CellGrass_Rocks', 'CellGrass_Dirt', 'CellGrass_Flowers'];
    const effectAt = new Set(Object.values(EFFECTS).flat().map(([x, z]) => key(x, z)));
    for (let z = 0; z < ROWS; z++) for (let x = 0; x < COLS; x++) {
      if (inCore(x, z) || effectAt.has(key(x, z))) continue;
      const id = road.has(key(x, z)) && !inShrine(x, z) ? 'CellPathBasic_Full' : grass[Math.floor(hash(x, 21, z) * grass.length)];
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(worldOf(x, z, 0));
    }
    for (const [id, list] of groups) {
      const { group } = build(id);
      group.updateMatrixWorld(true);
      group.traverse((o) => {
        if (!o.isMesh) return;
        const mesh = new THREE.InstancedMesh(o.geometry, o.material, list.length);
        list.forEach((p, i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p).multiply(o.matrixWorld)));
        mesh.receiveShadow = true; // el piso recibe sombra pero no proyecta
        mesh.frustumCulled = false;
        stage.add(mesh);
      });
    }
    for (const [effect, list] of Object.entries(EFFECTS)) {
      const has = (x, z) => list.some(([a, b]) => a === x && b === z);
      for (const [x, z] of list) {
        const group = buildEffectCell(effect, { N: has(x, z - 1), S: has(x, z + 1), E: false, W: false }, 1);
        group.position.copy(worldOf(x, z, 0));
        stage.add(group);
        effects.push(group.userData.motes);
      }
    }
  }

  const player = (built, name) => {
    const mixer = new THREE.AnimationMixer(built.group);
    const clip = built.animations.find((c) => c.name === name) ?? built.animations[0];
    if (clip) mixer.clipAction(clip).play();
    return mixer;
  };
  /** fade: segundos de mezcla con la animación anterior. */
  function play(actor, name, once, fade = 0) {
    const clip = actor.clips.find((c) => c.name === name);
    if (!clip) return 0;
    const action = actor.mixer.clipAction(clip);
    if (fade && actor.action && actor.action !== action) actor.action.fadeOut(fade);
    else actor.mixer.stopAllAction();
    action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = true;
    action.reset().play();
    if (fade && actor.action && actor.action !== action) action.fadeIn(fade);
    actor.action = action;
    return clip.duration;
  }

  // --- Decorado -------------------------------------------------------------
  const molds = new Map();
  /** Cada modelo se arma una sola vez y se copia: comparten geometría, así que las copias no se liberan. */
  function copyOf(id) {
    if (!molds.has(id)) molds.set(id, build(id));
    const mold = molds.get(id);
    return { group: mold.group.clone(true), animations: mold.animations };
  }
  function propOf(id) {
    const mold = copyOf(id);
    const { group } = mold;
    const mixer = new THREE.AnimationMixer(group);
    const clip = mold.animations[0];
    if (clip?.duration > 1) mixer.clipAction(clip).play().time = Math.random() * clip.duration;
    const tall = new THREE.Box3().setFromObject(group).max.y + 0.3; // cuánto se hunde para no verse
    return { group, tall, mixer: clip?.duration > 1 ? mixer : null };
  }
  /**
   * El decorado acompaña a los santuarios: cinco piezas por santuario y dos junto a la guarida.
   * Lugar en celdas desde el centro, del lado de afuera del tablero hacia el de adentro.
   */
  const AROUND = [[-2, 0.55, 1.15], [-0.75, 1.95, 1.1], [1.35, 1.75, 1.05], [-1.5, -1.75, 1.15], [1.35, -1.8, 1.05]];
  function placeProps() {
    const add = (cx, cz, dx, dz, scale, kind) => {
      const holder = new THREE.Group();
      holder.position.copy(worldOf(cx + dx, cz + dz));
      // Miran hacia afuera del santuario, pero nunca le dan la espalda a la cámara
      holder.rotation.y = Math.max(-0.7, Math.min(0.7, Math.atan2(dx, Math.abs(dz) + 1.5)));
      holder.scale.setScalar(scale);
      stage.add(holder);
      props.push({ holder, kind, now: null, old: null, t: 1, zone: -1 });
    };
    SPOTS.forEach(([cx, cz], i) => AROUND.forEach(([dx, dz, scale], j) => add(cx, cz, cx < COLS / 2 ? dx : -dx, dz, scale, (i + j) % 3)));
    for (const s of [-1, 1]) add(...LAIR_AT, s * 2.3, 0.7, 1, s > 0 ? 2 : 0);
  }
  function dressProp(p, z, instant) {
    if (p.zone === z) return;
    p.zone = z;
    if (p.old) p.holder.remove(p.old.group);
    p.old = p.now;
    p.now = propOf(ZONES[z].props[p.kind]);
    p.holder.add(p.now.group);
    p.t = instant ? 1 : 0;
    if (instant && p.old) {
      p.holder.remove(p.old.group);
      p.old = null;
    }
    p.now.group.position.y = instant ? 0 : -p.now.tall;
  }

  // --- Aire: partículas de la zona --------------------------------------------
  const moteMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85 });
  const motes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), moteMat, MOTES);
  motes.frustumCulled = false;
  stage.add(motes);
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const vec = new THREE.Vector3();
  const size = new THREE.Vector3();
  const spin = new THREE.Euler();
  function moveMotes(z, strength) {
    const m = z.motes;
    moteMat.color.set(m.color);
    for (let i = 0; i < MOTES; i++) {
      const [a, b, c] = [hash(i, 1), hash(i, 2), hash(i, 3)];
      const life = (((b + (time * m.rise * (0.6 + c)) / 9) % 1) + 1) % 1;
      vec.set((a - 0.5) * COLS * CELL + Math.sin(time * 0.6 + i) * m.drift, 0.5 + life * 9, (c - 0.5) * ROWS * CELL + Math.cos(time * 0.5 + i * 2) * m.drift);
      quat.setFromEuler(spin.set(time + i, time * 0.7 + i, 0));
      motes.setMatrixAt(i, mat4.compose(vec, quat, size.setScalar(Math.max(0.0001, m.size * (0.7 + a * 0.9) * Math.sin(life * Math.PI) ** 0.5 * strength))));
    }
    motes.instanceMatrix.needsUpdate = true;
  }

  // --- Radio de los santuarios ---------------------------------------------------
  const square = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector2(a * 0.96, b * 0.96)));
  square.holes.push(new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([a, b]) => new THREE.Vector2(a * 0.84, b * 0.84))));
  const marks = new THREE.InstancedMesh(new THREE.ShapeGeometry(square).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false }), COLS * ROWS);
  marks.frustumCulled = false;
  marks.count = 0;
  stage.add(marks);
  const reaches = (i, x, z) => Math.hypot(x - SPOTS[i][0], z - SPOTS[i][1]) <= SHRINES[i].reach;
  const active = (i) => shrines[i]?.on;

  function refresh() {
    marks.count = 0;
    const list = [];
    const color = new THREE.Color();
    SHRINES.forEach((def, i) => {
      if (!active(i) && aim !== i) return;
      for (let z = 0; z < ROWS; z++) for (let x = 0; x < COLS; x++) {
        if (inShrine(x, z) || inCore(x, z) || !reaches(i, x, z)) continue;
        marks.setMatrixAt(marks.count, mat4.makeTranslation(worldOf(x, z, GROUND + 0.05)));
        marks.setColorAt(marks.count++, color.set(def.accent));
      }
      list.push({ at: worldOf(...SPOTS[i], 5.6), text: def.name, kind: 'zone' });
      if (def.here) list.push({ at: worldOf(SPOTS[i][0], SPOTS[i][1] + 2, 1.4), text: def.here, kind: active(i) ? 'gain' : 'dim' });
      if (def.turret && showTurrets) for (const t of turrets) if (reaches(i, t.x, t.z)) list.push({ at: worldOf(t.x, t.z, 2.9), text: def.turret, kind: active(i) ? 'gain' : 'dim' });
    });
    if (boss && !boss.dying) list.push({ at: () => boss.group.position.clone().setY(GROUND + boss.height + 0.35), text: (boss.cast?.busy ? boss.cast.power.name : ZONES[zone].bossName) + (shrines[4]?.on ? ` ${LAIR.boss}` : ''), kind: shrines[4]?.on ? 'gain' : 'zone' });
    for (const { cast, actor } of casts) if (cast.busy && actor !== boss) list.push({ at: () => actor.group.position.clone().setY(GROUND + 2.7), text: cast.power.name, kind: 'zone' });
    if (aim === 4) list.push({ at: worldOf(...LAIR_AT, 5.6), text: LAIR.name, kind: 'zone' });
    marks.instanceMatrix.needsUpdate = true;
    if (marks.instanceColor) marks.instanceColor.needsUpdate = true;
    tags.replaceChildren();
    labels = list.map(({ at, text, kind }) => {
      const el = document.createElement('span');
      el.className = kind;
      el.textContent = text;
      tags.appendChild(el);
      return { el, at, w: el.offsetWidth, h: el.offsetHeight };
    });
  }
  function moveTags() {
    const box = canvas.getBoundingClientRect();
    const taken = [];
    for (const { el, at, w, h } of labels) {
      vec.copy(typeof at === 'function' ? at() : at).project(camera);
      const left = Math.round(box.left + (vec.x + 1) * 0.5 * box.width - w / 2);
      let top = Math.round(box.top + (1 - vec.y) * 0.5 * box.height - h);
      for (let tries = 0; tries < taken.length; tries++) {
        const other = taken.find((o) => left < o.left + o.w && o.left < left + w && top < o.top + h && o.top < top + h);
        if (!other) break;
        top = other.top - h - 2;
      }
      taken.push({ left, top, w, h });
      el.style.transform = `translate(${left}px, ${top}px)`;
    }
  }

  /** Se derrumba. Solo los que nadie usó: los activos se quedan. */
  function ruinShrine(s) {
    if (s.on || s.phase !== 'idle') return;
    s.fresh = false;
    s.phase = 'ruin';
    s.left = play(s, 'Destroy', true) + 0.3;
    refreshPanel();
  }
  function toggleShrine(i, on = !shrines[i].on) {
    const s = shrines[i];
    if (s.on === on || s.phase === 'ruin') return;
    s.on = on;
    refresh();
    refreshPanel();
  }
  /**
   * Idle → Activate → Active → (termina lo que está haciendo) → Deactivate → Idle.
   * Apagar no corta nada por la mitad: la luz baja enseguida y la cuadrilla apura el paso hasta la pose en la que empieza Deactivate.
   */
  function moveShrine(s, dt) {
    const go = (phase, clip, once, fade) => { s.phase = phase; s.left = play(s, clip, once, fade); };
    if (s.phase === 'ruin') {
      s.mixer.update(dt);
      if ((s.left -= dt) > 0) return;
      // Los escombros se hunden; cuando la zona nueva ya llegó, sale del suelo uno sano
      if (!s.fresh) {
        s.group.position.y -= dt * 3;
        if (s.group.position.y > -5 || next !== null) return;
        s.fresh = true;
        play(s, 'Idle');
      }
      s.mixer.update(dt);
      s.flames?.update(dt);
      s.group.position.y = Math.min(0, s.group.position.y + dt * 3);
      if (s.group.position.y === 0) { s.phase = 'idle'; refreshPanel(); }
      return;
    }
    const rush = s.phase === 'active' && !s.on;
    if (s.phase === 'idle' && s.on) go('waking', 'Activate', true, 0.4);
    const step = dt * (rush ? 2 : 1);
    const { beat } = s.group;
    const before = s.action.time;
    s.mixer.update(step);
    s.flames?.update(dt);
    if (s.phase === 'waking' && (s.left -= dt) <= 0) s.on ? go('active', 'Active') : go('closing', 'Deactivate', true);
    else if (rush && Math.floor((before + step) / beat + 1e-6) > Math.floor(before / beat + 1e-6)) go('closing', 'Deactivate', true);
    else if (s.phase === 'closing' && (s.left -= dt) <= 0) go('idle', 'Idle');
    const light = rush || s.phase === 'closing' ? 0 : 1;
    s.group.dim += Math.max(-dt / 1.2, Math.min(dt / 0.6, light - s.group.dim));
  }
  /** Las llamas son cuadros que se prenden y se apagan: van en una animación aparte, siempre andando, para que ninguna transición las achique. */
  const FLAME = /_Frame\d+\./;
  function splitFlames(built) {
    const idle = built.animations.find((c) => c.name === 'Idle');
    const tracks = idle.tracks.filter((t) => FLAME.test(t.name));
    const clips = built.animations.map((c) => new THREE.AnimationClip(c.name, c.duration, c.tracks.filter((t) => !FLAME.test(t.name))));
    if (!tracks.length) return { clips };
    const flames = new THREE.AnimationMixer(built.group);
    flames.clipAction(new THREE.AnimationClip('Flames', idle.duration, tracks)).play();
    return { clips, flames };
  }

  // --- Enemigos ---------------------------------------------------------------
  const remove = (actor) => stage.remove(actor.group);
  /** Posición y rumbo a `dist` metros del comienzo. null al llegar al final. */
  function along(route, dist) {
    for (let i = 1; i < route.length; i++) {
      const a = worldOf(...route[i - 1]);
      const b = worldOf(...route[i]);
      const len = a.distanceTo(b);
      if (dist <= len) return { p: a.lerp(b, dist / len), yaw: Math.atan2(b.x - worldOf(...route[i - 1]).x, b.z - worldOf(...route[i - 1]).z) };
      dist -= len;
    }
    return null;
  }
  function spawn(routeIndex, head = 0, only = null, extra = {}) {
    const ids = ZONES[zone].enemies;
    if (!ids.length) return null;
    const id = only ?? ids[(routeIndex + Math.floor(time)) % ids.length];
    const built = copyOf(id);
    const actor = { id, wait: 3 + hash(routeIndex, Math.floor(time * 10)) * 9, group: built.group, clips: built.animations, mixer: new THREE.AnimationMixer(built.group), route: ROUTES[routeIndex], lane: routeIndex, dist: head, speed: built.animations.some((c) => c.name === 'Run') ? 2.6 : 1.5, dying: 0, ...extra };
    stride(actor);
    stage.add(actor.group);
    walkers.push(actor);
    return actor;
  }
  const stride = (actor, fade) => play(actor, actor.clips.some((c) => c.name === 'Run') ? 'Run' : 'Walk', false, fade);
  const turnTo = (group, yaw, f) => { group.rotation.y += Math.atan2(Math.sin(yaw - group.rotation.y), Math.cos(yaw - group.rotation.y)) * Math.min(1, f); };

  // --- Habilidades --------------------------------------------------------------
  const casts = []; // { cast, actor }
  const states = []; // { group, mixer, left, on, drop }: efectos que quedan puestos en una torreta o en un enemigo
  /** Deja un efecto sobre algo durante unos segundos. until: se corta antes si devuelve true. */
  function put(id, on, seconds, { once = false, drop, y = 0 } = {}) {
    const fx = copyOf(id);
    const mixer = new THREE.AnimationMixer(fx.group);
    const action = mixer.clipAction(fx.animations[0]);
    if (once) action.setLoop(THREE.LoopOnce).clampWhenFinished = true;
    action.play();
    fx.group.position.copy(on.position).y += y;
    stage.add(fx.group);
    states.push({ group: fx.group, mixer, left: once ? fx.animations[0].duration : seconds, on: once ? null : on, y, drop });
  }
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const standing = () => turrets.filter((t) => t.x >= 0 && !t.wreck);
  const nearest = (p) => standing().sort((a, b) => flat(a.group.position, p) - flat(b.group.position, p))[0];
  /** Lo que la habilidad le hace al tablero. */
  function impact(actor, i, radius) {
    const { id } = actor;
    const p = actor.group.position;
    const allies = () => walkers.filter((w) => w !== actor && !w.dying && flat(w.group.position, p) <= radius);
    if (id === 'SabuesoBrasas') for (const w of [actor, ...allies()]) {
      w.haste = 4;
      put('SpeedBuff', w.group, 4);
    } else if (id === 'MedusaVacio') for (const w of allies()) put('HealReceived', w.group, 0, { once: true });
    else if (id === 'ReyForjador') for (const t of standing()) {
      if (flat(t.group.position, p) > radius || t.off) continue;
      t.off = true;
      put('TurretDisabled', t.group, 5, { y: 0.6, drop: () => { t.off = false; } });
    } else if (id === 'Devorador') for (const t of standing()) {
      const d = t.group.position.clone().sub(p);
      const side = Math.atan2(d.x, d.z) - actor.group.rotation.y;
      if (d.length() > radius || t.drained || Math.abs(Math.atan2(Math.sin(side), Math.cos(side))) > (POWERS[id].cone * Math.PI) / 180) continue;
      t.drained = true;
      put('RangeDrained', t.group, 4.8, { drop: () => { t.drained = false; } });
    } else if (id === 'VerdugoHierro' && actor.prey) actor.prey.fuse = Math.max(0.01, (flat(actor.prey.group.position, p) - 0.9) / 10); // lo que tarda el tajo en llegar
    else if (id === 'HeraldoGrieta') {
      const w = spawn(actor.lane, actor.dist + radius, 'Acechante', { extra: true, wait: 99, rising: 0.8 });
      if (w && !along(w.route, w.dist)) { walkers.splice(walkers.indexOf(w), 1); remove(w); }
    }
  }
  /** Los saltos y portales piden camino recto por delante. */
  function clear(w) {
    const { travel, hits } = POWERS[w.id];
    const need = travel?.dist ?? (w.id === 'HeraldoGrieta' ? hits[hits.length - 1][1] : 0);
    const [a, b] = [along(w.route, w.dist), along(w.route, w.dist + need + 0.5)];
    return a && b && Math.abs(a.yaw - b.yaw) < 0.01 && (w.ready || Math.abs(Math.sin(a.yaw - w.group.rotation.y)) < 0.1);
  }
  function use(actor) {
    const power = POWERS[actor.id];
    const cast = createCast({ id: actor.id, actor, fx: copyOf(power.fx), parent: stage, onHit: (i, r) => impact(actor, i, r) });
    actor.cast = cast;
    actor.from = actor.dist;
    actor.used = true;
    casts.push({ cast, actor });
    refresh();
  }
  /** Antes de usarla se da vuelta hacia la torreta. Devuelve true cuando ya está de frente. */
  function aimAt(actor, dt) {
    if (!POWERS[actor.id].face) return true;
    actor.prey ??= nearest(actor.group.position);
    if (!actor.prey) return true;
    const d = actor.prey.group.position.clone().sub(actor.group.position);
    const yaw = Math.atan2(d.x, d.z);
    turnTo(actor.group, yaw, dt * 5);
    return Math.abs(Math.sin((yaw - actor.group.rotation.y) / 2)) < 0.03;
  }
  function moveCasts(dt) {
    quiet -= dt;
    for (const c of [...casts]) {
      c.cast.update(dt);
      c.actor.group.visible = !c.cast.hidden;
      if (c.cast.done) casts.splice(casts.indexOf(c), 1);
    }
    for (const s of [...states]) {
      s.mixer.update(dt);
      if (s.on) s.group.position.copy(s.on.position).y += s.y;
      if ((s.left -= dt) > 0 && s.on?.parent !== null) continue;
      stage.remove(s.group);
      s.drop?.();
      states.splice(states.indexOf(s), 1);
    }
    for (const t of turrets) {
      if (t.fuse > 0 && (t.fuse -= dt) <= 0) {
        t.wreck = 6;
        put('TurretDestroyed', t.group, 0, { once: true });
        refresh();
      }
      if (!t.wreck) continue;
      // Se desploma en el piso y al rato la vuelven a levantar
      t.wreck -= dt;
      const down = Math.min(1, (6 - t.wreck) / 0.35);
      const up = Math.min(1, Math.max(0, 1 - t.wreck / 0.9));
      t.group.position.y = GROUND - 3 * (up > 0 ? 1 - up * up * (3 - 2 * up) : down * down);
      if (t.wreck <= 0) { t.wreck = 0; t.group.position.y = GROUND; refresh(); }
    }
  }
  function clearCasts() {
    casts.splice(0).forEach(({ cast }) => cast.stop());
    states.splice(0).forEach((s) => { stage.remove(s.group); s.drop?.(); });
  }
  /** Botón del panel: pone al enemigo en un tramo recto cerca de una torreta y la usa enseguida. */
  let quiet = 0; // segundos en los que solo actúa el del botón
  function demo(id) {
    quiet = 7;
    if (id === ZONES[zone].boss) {
      if (!boss || boss.dying) return;
      look('power', worldOf(LAIR_AT[0], BOSS_ROW), POWERS[id].hits.reduce((m, h) => Math.max(m, h[1]), 0));
      if (boss.cast?.busy) return;
      boss.at = Math.max(boss.at, BOSS_ROW);
      boss.group.position.copy(worldOf(LAIR_AT[0], boss.at));
      boss.want = true;
      return;
    }
    for (const w of [...walkers]) if (w.show) { walkers.splice(walkers.indexOf(w), 1); w.cast?.stop(); remove(w); }
    const spot = 9.5 - (POWERS[id].travel?.dist ?? 0); // por el camino de la izquierda, a la altura de las torretas
    for (const w of [...walkers]) if (w.lane === 0) { walkers.splice(walkers.indexOf(w), 1); w.cast?.stop(); remove(w); }
    const extra = { show: true, extra: true };
    const actor = spawn(0, spot, id, { ...extra, wait: 0.7 });
    const pals = ZONES[zone].enemies.filter((e) => e !== id);
    for (let i = 0; i < (POWERS[id].escort ?? 0); i++) spawn(0, spot + (i ? -4 : 2.4), pals[i], { ...extra, wait: 99 });
    spawn(0, 0);
    look('power', along(actor.route, spot + 1.5 + (POWERS[id].travel?.dist ?? 0) / 2).p, 4);
  }

  function kill(actor) {
    if (actor.cast?.busy) { actor.cast.stop(); actor.group.visible = true; }
    if (!actor.dying) actor.dying = play(actor, 'Death', true) + 1;
  }
  function moveWalkers(dt) {
    for (const w of [...walkers]) {
      w.mixer.update(w.cast?.busy ? 0 : dt * (w.haste > 0 ? 1.6 : 1));
      if (w.haste > 0) w.haste -= dt;
      if (w.rising > 0) { // sale del pozo del portal
        w.rising = Math.max(0, w.rising - dt);
        w.group.position.copy(along(w.route, w.dist).p).y -= (w.rising / 0.8) * 2.4;
        w.group.rotation.y = along(w.route, w.dist).yaw;
        w.started = true;
        continue;
      }
      if (w.cast && !w.cast.busy) {
        w.cast = null;
        w.prey = null;
        w.wait = 9 + Math.random() * 8;
        stride(w, 0.2);
        refresh();
      }
      if (w.cast && !w.dying) {
        w.dist = w.from + w.cast.moved;
        const spot = along(w.route, w.dist);
        if (spot) w.group.position.copy(spot.p);
        continue;
      }
      if (!w.dying && POWERS[w.id] && w.started && (w.ready || (w.show && !w.used) || quiet <= 0) && (w.wait -= dt) <= 0 && clear(w)) {
        if (!w.ready && POWERS[w.id].face) { w.ready = true; play(w, 'Idle', false, 0.2); }
        if (aimAt(w, dt)) { w.ready = false; use(w); }
        continue;
      }
      if (w.dying) {
        w.dying -= dt;
        if (w.dying < 0.7) w.group.position.y -= dt * 2.2; // el camino se lo traga, sin achicarse
      } else {
        w.dist += w.speed * dt * (w.haste > 0 ? 1.6 : 1);
        const spot = along(w.route, w.dist);
        if (!spot) kill(w);
        else {
          w.group.position.copy(spot.p);
          const turn = Math.atan2(Math.sin(spot.yaw - w.group.rotation.y), Math.cos(spot.yaw - w.group.rotation.y));
          w.group.rotation.y += w.started ? turn * Math.min(1, dt * 7) : turn;
          w.started = true;
        }
      }
      if (w.dying < 0) {
        walkers.splice(walkers.indexOf(w), 1);
        remove(w);
        if (!w.swept && !w.extra) spawn(w.lane);
      }
    }
  }
  function callBoss(walkIn) {
    if (boss) remove(boss);
    const built = copyOf(ZONES[zone].boss);
    const height = new THREE.Box3().setFromObject(built.group).max.y;
    boss = { id: ZONES[zone].boss, group: built.group, clips: built.animations, mixer: new THREE.AnimationMixer(built.group), height, dying: 0, at: walkIn ? 1.4 : BOSS_ROW, idle: 0 };
    boss.group.position.copy(worldOf(LAIR_AT[0], boss.at));
    play(boss, walkIn ? 'Walk' : 'Idle');
    stage.add(boss.group);
  }
  const TRICKS = ['Attack', 'Ability', 'Split'];
  function moveBoss(dt) {
    if (!boss) return;
    boss.mixer.update(boss.cast?.busy ? 0 : dt);
    if (boss.dying) {
      boss.dying -= dt;
      if (next === null && boss.dying < boss.half) startWave();
      if (boss.dying <= 0) {
        remove(boss);
        boss = null;
      }
      return;
    }
    if (boss.at < BOSS_ROW) {
      boss.at += dt * 0.85;
      boss.group.position.copy(worldOf(LAIR_AT[0], Math.min(BOSS_ROW, boss.at)));
      if (boss.at >= BOSS_ROW) play(boss, 'Idle');
      return;
    }
    if (boss.cast) {
      if (boss.cast.busy) return;
      boss.cast = null;
      boss.prey = null;
      boss.idle = 0;
      play(boss, 'Idle', false, 0.2);
      refresh();
    }
    if (boss.want) {
      if (boss.back) { boss.back = false; play(boss, 'Idle', false, 0.2); }
      if (aimAt(boss, dt * 0.7)) { boss.want = false; use(boss); }
      return;
    }
    turnTo(boss.group, 0, dt * 2);
    if (quiet > 0 && !boss.back) return;
    // De a ratos muestra sus ataques
    boss.idle += dt;
    if (boss.idle > 3.5) {
      const list = TRICKS.filter((n) => boss.clips.some((c) => c.name === n));
      boss.trick = ((boss.trick ?? -1) + 1) % list.length;
      if (POWERS[boss.id] && powerClip(POWERS[boss.id]) === list[boss.trick]) { boss.want = true; return; }
      boss.idle = -play(boss, list[boss.trick], true);
      boss.back = true;
    } else if (boss.back && boss.idle >= 0) {
      boss.back = false;
      play(boss, 'Idle');
    }
  }

  // --- Cambio de zona -----------------------------------------------------------
  const fog = new THREE.Fog(0x000000, 55, 130);
  const background = new THREE.Color();
  function light(from, to, t) {
    const [a, b] = [ZONES[from], ZONES[to]];
    const mix = (x, y) => x + (y - x) * t;
    const dim = shadow ? 0.72 : 1;
    lerpHex(background, a.sky, b.sky, t);
    if (shadow) background.multiplyScalar(0.6);
    fog.color.copy(background);
    lerpHex(lights.hemiLight.color, a.hemi[0], b.hemi[0], t);
    lerpHex(lights.hemiLight.groundColor, a.hemi[1], b.hemi[1], t);
    lights.hemiLight.intensity = mix(a.hemi[2], b.hemi[2]) * dim;
    lerpHex(lights.sunLight.color, a.sun[0], b.sun[0], t);
    if (shadow) lights.sunLight.color.lerp(new THREE.Color(0xb79cff), 0.35);
    lights.sunLight.intensity = mix(a.sun[1], b.sun[1]) * dim;
    lerpHex(lights.rimLight.color, a.rim, b.rim, t);
    lights.rimLight.intensity = 0.9;
  }
  function announce(z) {
    banner.style.setProperty('--zone', ZONES[z].accent);
    banner.replaceChildren(ZONES[z].name);
    const small = document.createElement('small');
    small.textContent = ZONES[z].split ? 'Final battle' : `Zone ${z + 1}  Waves ${ZONES[z].waves}`;
    banner.append(small);
    banner.classList.add('on');
    bannerTimer = 2.8;
  }
  function settle(z) {
    zone = z;
    next = null;
    radius = 0;
    setZoneGround(0, ZONES[z]);
    setZoneGround(1, ZONES[z]);
    zoneGround.uWave.value.set(0, 0, 0);
    zoneGround.uWaveGlow.value.setRGB(0, 0, 0);
    light(z, z, 0);
  }
  /** Cambio directo, sin jefe ni onda. */
  function jump(z) {
    settle(z);
    clearCasts();
    props.forEach((p) => dressProp(p, z, true));
    walkers.splice(0).forEach(remove);
    ROUTES.forEach((_, i) => spawn(i, 4 + i * 3));
    toggleShrine(4, false);
    callBoss(false);
    refresh();
    refreshPanel();
  }
  function defeat() {
    if (!boss || boss.dying || next !== null) return;
    boss.cast?.stop();
    boss.cast = null;
    boss.want = false;
    boss.dying = play(boss, 'Death', true) + 0.1;
    boss.half = boss.dying * 0.35;
    refresh();
    refreshPanel();
  }
  function startWave() {
    next = (zone + 1) % ZONES.length;
    radius = 0.01;
    center.copy(boss.group.position);
    setZoneGround(1, ZONES[next]);
    zoneGround.uWaveGlow.value.set(ZONES[next].accent).multiplyScalar(1.6);
    announce(next);
    refreshPanel();
  }
  function moveWave(dt) {
    if (next === null) return;
    radius += dt * WAVE_SPEED * Math.min(1, 0.25 + radius / 10); // arranca lenta y toma velocidad
    zoneGround.uWave.value.set(center.x, center.z, radius);
    light(zone, next, Math.min(1, radius / (WAVE_END * 0.75)));
    for (const p of props) if (p.holder.position.distanceTo(center) < radius) dressProp(p, next);
    for (const s of shrines) if (radius < WAVE_END && Math.hypot(s.group.position.x - center.x, s.group.position.z - center.z) < radius) ruinShrine(s);
    for (const w of walkers) if (w.group.position.distanceTo(center) < radius) {
      w.swept = true; // no vuelve a salir: la zona nueva trae los suyos
      kill(w);
    }
    if (radius > WAVE_END && !boss) {
      settle(next);
      toggleShrine(4, false); // la guarida se vuelve a ocupar
      ROUTES.forEach((_, i) => spawn(i));
      callBoss(true);
      refresh();
      refreshPanel();
    }
  }

  // --- Panel ------------------------------------------------------------------
  const panel = document.createElement('aside');
  panel.id = 'zones-lab';
  panel.className = 'hidden';
  const button = (attrs, text) => `<button type="button" ${attrs}>${text}</button>`;
  panel.innerHTML = `
    <h2>Zonas</h2>
    <div class="sl-list">${ZONES.map((z, i) => button(`data-zone="${i}"`, `<i style="background:${z.accent}"></i>${z.label}<small>${z.waves}</small>`)).join('')}</div>
    <p class="zl-note"></p>
    ${button('class="zl-big" data-act="defeat"', '')}
    <div class="zl-powers"><h3>Habilidades</h3>
    <div class="sl-list"></div>
    <p></p></div>
    <h3>Santuarios</h3>
    <div class="sl-list">${[...SHRINES, LAIR].map((s, i) => button(`data-shrine="${i}" title="${s.text}"`, `<i style="background:${s.accent}"></i>${s.label}<small></small>`)).join('')}</div>
    <p class="zl-shrine"></p>
    <h3>Reino</h3>
    <div class="sl-two">${button('data-realm="0"', 'Mortal')}${button('data-realm="1"', 'Shadow')}</div>
    <h3>Cámara</h3>
    <div class="sl-two">${button('data-cam="all"', 'Tablero')}${button('data-cam="game"', 'Como en la partida')}${button('data-cam="boss"', 'Jefe')}${button('data-cam="shrine"', 'Santuario')}</div>
    <h3>Ver</h3>
    <div class="sl-two">${button('data-act="turrets"', 'Torretas')}${button('data-act="all"', 'Activar todos')}${button('data-act="ruin"', 'Destruir los dormidos')}</div>
    <p class="sl-help">Clic en un santuario o en la guarida para activarlo. Arrastrar gira la cámara y H oculta los paneles.</p>`;
  document.body.appendChild(panel);
  const note = panel.querySelector('.zl-note');
  const shrineNote = panel.querySelector('.zl-shrine');
  const nameOf = (id) => MODELS.find((m) => m.id === id).label.replace(/ \(.*/, '');
  function refreshPanel() {
    const mark = (sel, on) => panel.querySelectorAll(sel).forEach((b) => {
      b.classList.toggle('active', Boolean(on(b)));
      b.setAttribute('aria-pressed', Boolean(on(b)));
    });
    mark('[data-zone]', (b) => +b.dataset.zone === (next ?? zone));
    mark('[data-realm]', (b) => (b.dataset.realm === '1') === shadow);
    mark('[data-shrine]', (b) => shrines[b.dataset.shrine]?.on);
    mark('[data-act="turrets"]', () => showTurrets);
    panel.querySelectorAll('[data-shrine] small').forEach((el, i) => { el.textContent = i === 4 ? (shrines[4]?.on ? 'conquistada' : 'ocupada') : shrines[i]?.on ? 'activo' : 'dormido'; });
    const all = SHRINES.every((_, i) => active(i));
    panel.querySelector('[data-act="all"]').textContent = all ? 'Apagar todos' : 'Activar todos';
    refreshPowers();
    powers.querySelectorAll('button').forEach((b) => { b.disabled = next !== null || Boolean(boss?.dying); });
    const z = ZONES[next ?? zone];
    note.textContent = z.enemies.length ? `Enemigos: ${z.enemies.map(nameOf).join(', ')}. Jefe: ${nameOf(z.boss)}.` : `Solo el jefe final: ${nameOf(z.boss)}. Medio tablero en cada reino.`;
    const go = panel.querySelector('[data-act="defeat"]');
    go.disabled = !boss || Boolean(boss.dying) || next !== null;
    go.textContent = next !== null || boss?.dying ? 'Cambiando de zona…' : `Derrotar a ${nameOf(ZONES[zone].boss)}`;
  }
  const powers = panel.querySelector('.zl-powers');
  let powersOf = null;
  function refreshPowers() {
    const z = next ?? zone;
    if (powersOf === z) return;
    powersOf = z;
    const ids = [...ZONES[z].enemies, ZONES[z].boss].filter((id) => POWERS[id]);
    powers.classList.toggle('hidden', !ids.length);
    powers.querySelector('.sl-list').innerHTML = ids.map((id) => button(`data-power="${id}" title="${POWERS[id].text}"`, `<i style="background:${MODELS.find((m) => m.id === id).accent}"></i>${nameOf(id)}<small>${POWERS[id].name}</small>`)).join('');
    powers.querySelector('p').textContent = 'Clic para ver la habilidad.';
  }
  let lastShrine = 0;
  let glide = null;
  function look(kind, p, radius = 4) {
    const far = Math.max(1, 1.7 / camera.aspect);
    const views = {
      all: [[-4 * far, 0, 1.5], [-4 * far, 36 * far, 31 * far]],
      game: [[0, 0, 2], [0, 19, 15]],
      boss: [[0, 2, -7.5], [6.5, 4.5, 0.5]],
    };
    if (kind === 'power') views.power = [[p.x, 0.8, p.z], [p.x + 3 + radius * 0.6, 3 + radius * 0.85, p.z + 4 + radius * 0.9]];
    if (kind === 'shrine') {
      const p = worldOf(...(lastShrine === 4 ? LAIR_AT : SPOTS[lastShrine]), 2.6);
      const side = p.x > 0 ? -1 : 1;
      views.shrine = [[p.x, p.y, p.z], [p.x + side * 5, 8.5, p.z + 12]];
      lastShrine = (lastShrine + 1) % 5;
    }
    const [to, from] = views[kind];
    glide = { t: 0, fromT: controls.target.clone(), fromC: camera.position.clone(), toT: new THREE.Vector3(...to), toC: new THREE.Vector3(...from) };
  }
  panel.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.zone) {
      jump(+d.zone);
      announce(zone);
    } else if (d.power) {
      powers.querySelector('p').textContent = POWERS[d.power].text;
      demo(d.power);
    } else if (d.shrine) {
      lastShrine = +d.shrine;
      toggleShrine(+d.shrine);
    } else if (d.realm) {
      shadow = d.realm === '1';
      realmGround.uShadow.value = shadow ? 1 : 0;
      light(zone, next ?? zone, next === null ? 0 : Math.min(1, radius / (WAVE_END * 0.75)));
    } else if (d.cam) look(d.cam);
    else if (d.act === 'defeat') defeat();
    else if (d.act === 'turrets') {
      showTurrets = !showTurrets;
      turrets.forEach((t) => { if (t.x >= 0) t.group.visible = showTurrets; }); // el núcleo no se apaga
      refresh();
    } else if (d.act === 'ruin') shrines.forEach(ruinShrine);
    else if (d.act === 'all') {
      const on = !SHRINES.every((_, i) => active(i));
      SHRINES.forEach((_, i) => toggleShrine(i, on));
    }
    refreshPanel();
  });
  panel.addEventListener('pointerover', (ev) => {
    const b = ev.target.closest('[data-shrine]');
    const now = b ? +b.dataset.shrine : null;
    if (now === aim) return;
    aim = now;
    shrineNote.textContent = b?.title ?? '';
    refresh();
  });
  panel.addEventListener('pointerleave', () => {
    aim = null;
    shrineNote.textContent = '';
    if (ready) refresh();
  });

  const hitboxes = [];
  function setup() {
    ready = true;
    paveCells();
    const core = build('TileCore');
    core.group.position.copy(worldOf(...CORE_AT, 0));
    stage.add(core.group);
    const coreMixer = player(core, 'Idle');
    [...SHRINES, LAIR].forEach((def, i) => {
      const built = build(def.id);
      const at = i === 4 ? LAIR_AT : SPOTS[i];
      built.group.position.copy(worldOf(...at));
      stage.add(built.group);
      const s = { def, group: built.group, ...splitFlames(built), mixer: new THREE.AnimationMixer(built.group), on: false, phase: 'idle', left: 0 };
      s.group.dim = 1;
      play(s, 'Idle');
      shrines.push(s);
      const box = new THREE.Mesh(new THREE.BoxGeometry(5.6, 6, 5.6), new THREE.MeshBasicMaterial({ visible: false }));
      box.position.copy(worldOf(...at, 3));
      box.userData.shrine = i;
      stage.add(box);
      hitboxes.push(box);
    });
    for (const [x, z, id] of TURRET_SPOTS) {
      if (!TURRETS[id]) continue;
      const built = build(id);
      built.group.position.copy(worldOf(x, z));
      stage.add(built.group);
      turrets.push({ x, z, group: built.group, mixer: player(built, 'Idle') });
    }
    turrets.push({ x: -99, z: -99, group: core.group, mixer: coreMixer }); // el núcleo solo se anima
    placeProps();
    stage.updateMatrixWorld(true);
    jump(0);
  }
  const shrineUnder = (raycaster) => raycaster.intersectObjects(hitboxes, false)[0]?.object.userData.shrine ?? null;

  return {
    enter() {
      if (saved) return; // ya está abierta
      const { hemiLight, sunLight, rimLight } = lights;
      const cam = sunLight.shadow.camera;
      saved = {
        hemi: [hemiLight.color.clone(), hemiLight.groundColor.clone(), hemiLight.intensity], sun: [sunLight.color.clone(), sunLight.intensity], rim: [rimLight.color.clone(), rimLight.intensity],
        background: scene.background, fog: scene.fog, span: cam.right,
      };
      // El tablero es más ancho que el área de sombra del visor
      [cam.left, cam.right, cam.top, cam.bottom] = [-32, 32, 32, -32];
      cam.updateProjectionMatrix();
      scene.background = background;
      scene.fog = fog;
      realmGround.uShadow.value = shadow ? 1 : 0;
      realmGround.uOrigin.value.set(0, 0);
      stage.visible = true;
      panel.classList.remove('hidden');
      tags.classList.remove('hidden');
      if (!ready) setup();
      else settle(next ?? zone);
      props.forEach((p) => dressProp(p, zone, true));
      if (!boss || boss.dying) callBoss(false);
      look('all');
      glide.t = 1;
      refresh();
      refreshPanel();
    },
    exit() {
      stage.visible = false;
      panel.classList.add('hidden');
      tags.classList.add('hidden');
      banner.classList.remove('on');
      setZoneGround(0, null);
      setZoneGround(1, null);
      zoneGround.uWave.value.set(0, 0, 0);
      zoneGround.uWaveGlow.value.setRGB(0, 0, 0);
      const { hemiLight, sunLight, rimLight } = lights;
      hemiLight.color.copy(saved.hemi[0]);
      hemiLight.groundColor.copy(saved.hemi[1]);
      hemiLight.intensity = saved.hemi[2];
      sunLight.color.copy(saved.sun[0]);
      sunLight.intensity = saved.sun[1];
      rimLight.color.copy(saved.rim[0]);
      rimLight.intensity = saved.rim[1];
      const cam = sunLight.shadow.camera;
      [cam.left, cam.right, cam.top, cam.bottom] = [-saved.span, saved.span, saved.span, -saved.span];
      cam.updateProjectionMatrix();
      scene.background = saved.background;
      scene.fog = saved.fog;
      saved = null;
    },
    update(dt) {
      time += dt;
      flowTime.value = time;
      if (glide) {
        glide.t = Math.min(1, glide.t + dt / 0.9);
        const e = glide.t * glide.t * (3 - 2 * glide.t);
        controls.target.lerpVectors(glide.fromT, glide.toT, e);
        camera.position.lerpVectors(glide.fromC, glide.toC, e);
        if (glide.t >= 1) glide = null;
      }
      for (const s of shrines) moveShrine(s, dt);
      turrets.forEach((t) => { if (!t.off && !t.wreck) t.mixer.update(dt); });
      effects.forEach((tick) => tick?.(time));
      for (const p of props) {
        p.now?.mixer?.update(dt);
        if (p.t >= 1) continue;
        p.t = Math.min(1, p.t + dt / 1.1);
        // El viejo se hunde en el piso y el nuevo asoma, siempre a su tamaño
        const ease = (f) => { const c = Math.min(1, Math.max(0, f)); return c * c * (3 - 2 * c); };
        if (p.old) p.old.group.position.y = -p.old.tall * ease(p.t / 0.45);
        p.now.group.position.y = -p.now.tall * (1 - ease((p.t - 0.4) / 0.6));
        if (p.t >= 1 && p.old) {
          p.holder.remove(p.old.group);
          p.old = null;
        }
      }
      moveWalkers(dt);
      moveBoss(dt);
      moveCasts(dt);
      moveWave(dt);
      const passed = next === null ? 0 : radius / WAVE_END;
      moveMotes(ZONES[passed > 0.35 ? next : zone], next === null ? 1 : Math.min(1, Math.abs(passed - 0.35) * 4));
      marks.material.opacity = 0.5 + Math.sin(time * 3) * 0.15;
      if (bannerTimer > 0 && (bannerTimer -= dt) <= 0) banner.classList.remove('on');
      moveTags();
    },
    handlePointerMove(raycaster) {
      const now = shrineUnder(raycaster);
      canvas.style.cursor = now === null ? 'default' : 'pointer';
      if (now === aim) return;
      aim = now;
      refresh();
    },
    handleClick(raycaster) {
      const i = shrineUnder(raycaster);
      if (i === null) return;
      lastShrine = i;
      toggleShrine(i);
    },
    /** Para probar desde la consola. */
    get state() {
      return { zone, next, radius, boss: boss && { dying: boss.dying, at: boss.at }, walkers: walkers.length, casts: casts.map((c) => c.actor.id), states: states.length, wrecks: turrets.filter((t) => t.wreck).length, props: props.length, shrines: shrines.map((s) => s.on), phases: shrines.map((s) => s.phase) };
    },
  };
}
