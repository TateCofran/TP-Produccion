import * as THREE from 'three';
import {
  buildTileAntiHeal,
  buildTileBasicCorner,
  buildTileBasicCross,
  buildTileBasicFork,
  buildTileBasicStraight,
  buildTileCore,
  buildTileDps,
  buildTileGrass,
  buildTileHybridSlowDps,
  buildTilePortal,
  buildTileSlow,
  buildTileStun,
} from './models/tilesVoxel.js';
import { setCoreState } from './models/coreVoxel.js';
import { realmGround } from './models/realmGround.js';
import { MODELS } from './models/registry.js';
import {
  AFFINITY_BONUS, BAR_PASSIVE, BAR_SPEED, CHOICES, CHARGE_PER_ESSENCE, CORE_MAX_HP, EFFECTS, ENEMIES, LANE_BONUS,
  LEGENDARY_WAVES, MODIFIER_HERO, MODIFIERS, MODIFIER_INTERVAL, OFFWORLD_PENALTY, REALMS, SWITCH_COOLDOWN, TARGETING, TILES, opensLane,
  TOTAL_WAVES, TURRETS, ZONE_1, addCopy, chanceOf, levelMultiplier, loadAccount, newProgress, tileCellCount,
} from './gameData.js';
import { FOG_REWARDS, createFogOfWar } from './fogOfWar.js';
import { effectIcon, fillIcons, fillThumbs, icon, modIcon, thumb, tileArt } from './uiKit.js';
import { createPortal, createRealmEdge } from './voxelUi.js';
import { createWorldOverlay } from './worldOverlay.js';
import { createGameMenus, options } from './gameMenus.js';

const TILE_SIZE = 2.0; // El tablero está compactado: 1 unidad = 1 celda para rangos y velocidades
const SURFACE_Y = 0.375;

// Camino serpenteante 7x5 (gx: -3..3, gz: -2..2) donde cada conexión encaja exacto!
// effect: lo que hace el tile en la simulación. id: tile de gameData (copias y nivel)
const PATH_SPEC = [
  { gx: -3, gz: -2, rotY: 0, build: buildTilePortal },
  { gx: -3, gz: -1, rotY: 0, build: buildTileBasicStraight, id: 'Up' },
  { gx: -3, gz: 0, rotY: 0, build: buildTileSlow, id: 'UpSlow' },
  { gx: -3, gz: 1, rotY: 0, build: buildTileBasicCorner, id: 'Left' },
  { gx: -2, gz: 1, rotY: Math.PI / 2, build: buildTileDps, id: 'UpDPS' },
  { gx: -1, gz: 1, rotY: Math.PI / 2, build: buildTileBasicCorner, id: 'Left' },
  { gx: -1, gz: 0, rotY: 0, build: buildTileStun, id: 'UpStun' },
  { gx: -1, gz: -1, rotY: -Math.PI / 2, build: buildTileBasicCorner, id: 'Left' },
  { gx: 0, gz: -1, rotY: Math.PI / 2, build: buildTileSlow, id: 'UpSlow' },
  { gx: 1, gz: -1, rotY: Math.PI, build: buildTileBasicCorner, id: 'Left' },
  { gx: 1, gz: 0, rotY: 0, build: buildTileBasicStraight, id: 'Up' },
  { gx: 1, gz: 1, rotY: 0, build: buildTileBasicCorner, id: 'Left' },
  { gx: 2, gz: 1, rotY: Math.PI / 2, build: buildTileDps, id: 'UpDPS' },
  { gx: 3, gz: 1, rotY: Math.PI / 2, build: buildTileBasicCorner, id: 'Left' },
  { gx: 3, gz: 0, rotY: 0, build: buildTileBasicStraight, id: 'Up' },
];
// El núcleo ocupa 3x3 lugares, detrás del final del camino
const CORE = { gx: 3, gz: -2, half: 1, scale: 0.6 };
const inCore = (gx, gz) => Math.abs(gx - CORE.gx) <= CORE.half && Math.abs(gz - CORE.gz) <= CORE.half;

const TURRET_SPECS = [
  { id: 'BasicTurret', gx: -2, gz: 0 },
  { id: 'FireTurret', gx: -2, gz: -1 },
  { id: 'SniperTurret', gx: 0, gz: 0 },
  { id: 'MortarTurret', gx: 0, gz: 1 },
  { id: 'TeslaTurret', gx: 2, gz: 0 },
  { id: 'BasicTurret', gx: 1, gz: -2 },
];

// Niebla: rodea el tablero 7x5. Los tiles nuevos se pueden poner hasta FOG_REACH, así siempre queda niebla detrás
const FOG_HALF = { x: 10, z: 9 };
const FOG_REACH = { x: 7, z: 6 };
const FIRST_ZONES = [{ gx: 5, gz: 0, type: 'freeCopy' }, { gx: -1, gz: -4, type: 'barSurge' }, { gx: -5, gz: 0, type: 'modifier', cursed: true }];
const ZONE_WEIGHTS = { freeCopy: 50, barSurge: 30, modifier: 20 }; // RewardTable.asset
const MAX_ZONES = 3;
const ZONE_WAVES = 5; // cada cuántas oleadas aparece otra zona
const CURSED_EVERY = 3;
const CURSED_PACK = 6;
const DROP_TIME = 0.55;
const EFFECT_BUILDERS = { dps: buildTileDps, slow: buildTileSlow, stun: buildTileStun, antiHeal: buildTileAntiHeal };

/** Modelo 3D que mejor representa a un tile de gameData. */
function tileBuilder(id) {
  const t = TILES[id];
  if (opensLane(t)) return id === 'Cross' ? buildTileBasicCross : t.effect === 'basic' || t.alt ? buildTileBasicFork : EFFECT_BUILDERS[t.effect];
  if (t.alt === 'slow') return buildTileHybridSlowDps;
  if (t.effect !== 'basic') return EFFECT_BUILDERS[t.effect];
  if (id === 'Left' || id === 'Serpent') return buildTileBasicCorner;
  return buildTileBasicStraight;
}

const ENEMY_SCALE = 0.62;
const SPAWN_GAP = 0.9; // segundos entre enemigos
const WAVE_BREAK = 6;
const modelBuilder = (id) => MODELS.find((m) => m.id === id).build;
const $ = (id) => document.getElementById(id);
const fmt = (n, d = 1) => String(Number(n.toFixed(d)));
const yawTo = (dx, dz) => Math.atan2(dx, dz);
const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };

function computePathWaypoints() {
  const end = new THREE.Vector3(CORE.gx * TILE_SIZE, SURFACE_Y, (CORE.gz + CORE.half + 0.5) * TILE_SIZE - 1); // al pie de los escalones
  return [...PATH_SPEC.map((p) => new THREE.Vector3(p.gx * TILE_SIZE, SURFACE_Y, p.gz * TILE_SIZE)), end];
}

export function createGameUISimulator({ scene, camera, controls, lights, showToast, onExitToMenu }) {
  const gameStage = new THREE.Group();
  gameStage.name = 'ShadowRealms_GameStage';
  gameStage.visible = false;
  scene.add(gameStage);

  const overlay = $('game-ui-overlay');
  const modal = $('gu-modal');
  const modalCards = $('gu-modal-cards');
  const speedBtns = [...overlay.querySelectorAll('[data-speed]')];

  const tray = $('gu-tray');
  const trayCards = $('gu-tray-cards');
  const menus = createGameMenus();
  const edge = createRealmEdge($('gu-edge'));
  const drawPortal = createPortal($('gu-portal'));
  const world = createWorldOverlay($('gu-world'), camera);
  fillIcons(overlay);
  $('gu-targeting').innerHTML = TARGETING.map((t) => `<button type="button" data-target="${t}">${t[0]}${t.slice(1).toLowerCase()}</button>`).join('');

  function newStats() {
    return { time: 0, kills: 0, waves: 0, essence: { mortal: 0, shadow: 0 } };
  }
  const sim = {
    built: false,
    active: false,
    paused: false,
    speed: 1,
    world: 'mortal',
    cooldown: 0,
    bars: { tile: 40, turret: 25 },
    wave: 5, // la primera con mini boss y con elección de modificador al terminar
    breakTime: 0, // > 0: descanso entre oleadas
    spawnQueue: [],
    spawnTimer: 0,
    coreHp: CORE_MAX_HP,
    essence: { mortal: 46, shadow: 29 },
    modifiers: ['O03'],
    selected: -1, // nada elegido: el tablero queda libre
    lanes: 1,
    modalKind: null, // modificador: frena la partida
    trayKind: null, // tile o torreta: la partida sigue
    offers: {}, // lo que salió sorteado se mantiene hasta elegir
    stats: newStats(),
    zoneDealt: { mortal: {}, shadow: {} }, // daño por reino y torreta en la zona actual
  };
  // Las copias y el nivel son por tipo de torreta o de tile, no por pieza colocada
  const levels = {
    BasicTurret: newProgress(3, 1), FireTurret: newProgress(2, 1), TeslaTurret: newProgress(2, 2),
    SniperTurret: newProgress(2, 0), MortarTurret: newProgress(1, 1), UpDPS: newProgress(2, 0), UpSlow: newProgress(1, 1),
  };
  const progressOf = (id) => (levels[id] ||= newProgress());

  let savedStudioEnv = null;
  let waypoints = [];
  let segmentLengths = [];
  let totalPathLength = 1;
  const tileMixers = [];
  const turrets = []; // { id, group, mixer, idle, fire, hitbox, removed, cooldown, targeting, synergy }
  const enemies = []; // { id, data, group, mixer, dist, hp, maxHp, stun, tile }
  const pool = {}; // modelos de enemigos ya construidos, por tipo
  let coreTile = null;
  let coreShake = 0; // 1 al recibir el golpe, baja a 0
  let selectionRing = null;
  let rangeRing = null;
  let fog = null;
  let zonesMade = 0;
  let pickAfterClaim = 0; // elecciones de modificador ganadas en zonas
  const placed = []; // tiles puestos sobre la niebla: { group, mixer, age }
  let placing = null; // { id, ghost, rot, manual, cell }

  // --- Reglas ---
  /** Suma de un efecto entre los modificadores activos. */
  const fx = (key) => sim.modifiers.reduce((sum, id) => sum + (MODIFIERS[id].fx?.[key] || 0), 0);
  const coreMax = () => CORE_MAX_HP + fx('coreMax');
  const switchCooldown = () => SWITCH_COOLDOWN * (1 + fx('cooldown'));

  function realmState(data, realm = sim.world) {
    if (!data.affinity) return { state: 'neutral', mult: 1 };
    if (data.affinity === realm || fx('worldless')) return { state: 'bonus', mult: 1 + AFFINITY_BONUS };
    return { state: 'penalty', mult: 1 - OFFWORLD_PENALTY };
  }

  function statsOf(turret, realm = sim.world) {
    const d = TURRETS[turret.id];
    const lv = levelMultiplier(progressOf(turret.id).level);
    return {
      damage: d.damage * lv * (1 + fx('damage')) * realmState(d, realm).mult,
      range: d.range * lv * (1 + fx('range')),
      rate: d.rate * lv * (1 + fx('rate')),
    };
  }

  // --- Escena 3D ---
  function ensureBuilt() {
    if (sim.built) return;
    sim.built = true;

    waypoints = computePathWaypoints();
    totalPathLength = 0;
    for (let i = 0; i < waypoints.length - 1; i++) {
      const len = waypoints[i].distanceTo(waypoints[i + 1]);
      segmentLengths.push(len);
      totalPathLength += len;
    }

    const backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 70),
      new THREE.MeshStandardMaterial({ color: 0x0c111b, roughness: 0.96, metalness: 0.05 })
    );
    backdrop.rotation.x = -Math.PI / 2;
    backdrop.position.y = -0.24;
    backdrop.receiveShadow = true;
    gameStage.add(backdrop);

    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(14.5, 0.22, 10.5),
      new THREE.MeshStandardMaterial({ color: 0x1e2533, roughness: 0.9, metalness: 0.1 })
    );
    rim.position.set(0, -0.12, 0);
    rim.receiveShadow = true;
    gameStage.add(rim);

    const pathSet = new Set(PATH_SPEC.map((p) => `${p.gx},${p.gz}`));
    for (const p of [...PATH_SPEC, { ...CORE, rotY: 0, build: buildTileCore }]) {
      const built = p.build();
      built.group.position.set(p.gx * TILE_SIZE, 0, p.gz * TILE_SIZE);
      built.group.rotation.y = p.rotY;
      built.group.scale.setScalar(p.scale || 1);
      gameStage.add(built.group);
      if (p.build === buildTileCore) coreTile = built.group;
      if (built.animations?.length) {
        const m = new THREE.AnimationMixer(built.group);
        m.clipAction(built.animations[0]).play();
        tileMixers.push(m);
      }
    }
    for (let gx = -3; gx <= 3; gx++) {
      for (let gz = -2; gz <= 2; gz++) {
        if (pathSet.has(`${gx},${gz}`) || inCore(gx, gz)) continue;
        const g = buildTileGrass().group;
        g.position.set(gx * TILE_SIZE, 0, gz * TILE_SIZE);
        gameStage.add(g);
      }
    }

    TURRET_SPECS.forEach((spec, idx) => {
      const { group, animations } = modelBuilder(spec.id)();
      group.position.set(spec.gx * TILE_SIZE, SURFACE_Y, spec.gz * TILE_SIZE);
      group.scale.setScalar(0.76);
      // Mira hacia el tramo de camino más cercano
      const near = waypoints.reduce((a, b) => (b.distanceTo(group.position) < a.distanceTo(group.position) ? b : a));
      group.rotation.y = yawTo(near.x - group.position.x, near.z - group.position.z);
      gameStage.add(group);

      const mixer = new THREE.AnimationMixer(group);
      const clip = (name) => animations.find((c) => c.name === name);
      const idle = mixer.clipAction(clip('Idle') || animations[0]);
      idle.time = (idx * 0.42) % idle.getClip().duration;
      idle.play();
      const fire = clip('Fire') ? mixer.clipAction(clip('Fire')) : null;
      if (fire) fire.setLoop(THREE.LoopOnce);
      mixer.addEventListener('finished', () => {
        fire.stop();
        idle.play();
      });

      const hitbox = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.2, 1.85), new THREE.MeshBasicMaterial({ visible: false }));
      hitbox.position.set(spec.gx * TILE_SIZE, SURFACE_Y + 1.0, spec.gz * TILE_SIZE);
      hitbox.userData.turretIndex = idx;
      gameStage.add(hitbox);

      // Sinergia: hay un tile vecino con el efecto que pide la torreta
      const wanted = TURRETS[spec.id].synergy.tile;
      const synergy = PATH_SPEC.some(
        (p) => p.id && wanted.includes(TILES[p.id].effect) && Math.abs(p.gx - spec.gx) + Math.abs(p.gz - spec.gz) === 1
      );
      turrets.push({ ...spec, group, mixer, idle, fire, hitbox, removed: false, cooldown: idx * 0.2, targeting: TARGETING[0], synergy, dealt: { mortal: 0, shadow: 0 } });
    });

    const ring = (inner, opacity) => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(inner, 1, 64),
        new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity, depthWrite: false })
      );
      m.rotation.x = -Math.PI / 2;
      gameStage.add(m);
      return m;
    };
    selectionRing = ring(0.83, 0.92);
    rangeRing = ring(0.975, 0.5);
    rangeRing.material.depthTest = false; // el alcance pasa por encima de la niebla
    rangeRing.renderOrder = 5;

    fog = createFogOfWar({
      parent: gameStage,
      cellSize: TILE_SIZE,
      halfX: FOG_HALF.x,
      halfZ: FOG_HALF.z,
      cleared: [
        ...Array.from({ length: 35 }, (_, i) => [(i % 7) - 3, Math.floor(i / 7) - 2]),
        ...Array.from({ length: 9 }, (_, i) => [CORE.gx - 1 + (i % 3), CORE.gz - 1 + Math.floor(i / 3)]).filter(([x, z]) => x > 3 || z < -2),
      ],
    });
    firstZones();

    startWave(sim.wave);
    for (let i = 0; i < 260; i++) tick(0.05); // Arranca con la oleada en marcha, no con el tablero vacío
    sim.essence = { mortal: 46, shadow: 29 };
    sim.stats = newStats();
    resetZoneDamage();
    world.clear();
    sim.bars = { tile: 72, turret: 48 };
  }

  function samplePath(dist) {
    let acc = 0;
    for (let i = 0; i < segmentLengths.length; i++) {
      if (acc + segmentLengths[i] >= dist || i === segmentLengths.length - 1) {
        const a = waypoints[i];
        const b = waypoints[i + 1];
        const k = THREE.MathUtils.clamp((dist - acc) / segmentLengths[i], 0, 1);
        return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw: yawTo(b.x - a.x, b.z - a.z) };
      }
      acc += segmentLengths[i];
    }
    return { x: waypoints[0].x, z: waypoints[0].z, yaw: 0 };
  }

  // --- Niebla, zonas de recompensa y tiles nuevos ---
  function firstZones() {
    zonesMade = FIRST_ZONES.length;
    for (const z of FIRST_ZONES) fog.addReward(z.gx, z.gz, z.type, z.cursed);
  }

  const NEAR = [[0, 1], [0, -1], [1, 0], [-1, 0]];
  const isOpen = (gx, gz) => {
    const c = fog.cells.get(`${gx},${gz}`);
    return Boolean(c) && !fog.isFogged(gx, gz);
  };
  /** Un tile nuevo tiene que tocar lo ya despejado. */
  const canPlace = (gx, gz) =>
    fog.isFogged(gx, gz) && Math.abs(gx) <= FOG_REACH.x && Math.abs(gz) <= FOG_REACH.z && NEAR.some(([x, z]) => isOpen(gx + x, gz + z));

  function spawnZone(cursed = null) {
    const spots = [...fog.cells.values()].filter(
      (c) =>
        fog.isFogged(c.gx, c.gz) && !c.reward && Math.abs(c.gx) <= FOG_REACH.x && Math.abs(c.gz) <= FOG_REACH.z - 1 &&
        !NEAR.some(([x, z]) => fog.rewardAt(c.gx + x, c.gz + z))
    );
    if (!spots.length) return false;
    // Las más cercanas al tablero primero, para poder llegar
    const gap = (c) => Math.max(0, Math.abs(c.gx) - 3) + Math.max(0, Math.abs(c.gz) - 2);
    const near = spots.sort((a, b) => gap(a) - gap(b)).slice(0, 24);
    const spot = near[Math.floor(Math.random() * near.length)];
    let roll = Math.random() * 100;
    const type = Object.keys(ZONE_WEIGHTS).find((k) => (roll -= ZONE_WEIGHTS[k]) < 0) || 'freeCopy';
    zonesMade++;
    return fog.addReward(spot.gx, spot.gz, type, cursed ?? zonesMade % CURSED_EVERY === 0);
  }

  function grant(type) {
    if (type === 'barSurge') {
      sim.bars = { tile: 100, turret: 100 };
      return 'Bar surge: both bars filled';
    }
    if (type === 'modifier') {
      pickAfterClaim++;
      return 'Extra modifier pick';
    }
    const owned = turrets.filter((t) => !t.removed);
    if (!owned.length) return grant('barSurge');
    const t = owned[Math.floor(Math.random() * owned.length)];
    giveCopy(t.id);
    return `Free copy: ${TURRETS[t.id].name}`;
  }

  /** Suma la copia y, si sube de nivel, lo festejan todas las torretas de ese tipo. */
  function giveCopy(id) {
    const up = addCopy(progressOf(id));
    panelKey = '';
    if (!up) return;
    for (const t of turrets) if (t.id === id && !t.removed) world.burst(t.group.position, '#ffc733');
    note(`${(TURRETS[id] || TILES[id]).name} is now Lv ${progressOf(id).level}`);
  }

  function banner(title, sub = '', danger = false) {
    if (!sim.active) return;
    const el = $('gu-banner');
    el.children[0].textContent = title;
    el.children[1].textContent = sub;
    el.className = `ui-panel gu-banner ${danger ? 'danger' : ''}`;
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
  }
  $('gu-banner').addEventListener('animationend', (ev) => ev.target.classList.add('hidden'));

  let noteTimer = 0;
  function note(text, cursed = false) {
    const el = $('gu-note');
    el.textContent = text;
    el.className = `gu-note ${cursed ? 'cursed' : ''}`;
    noteTimer = 2.6;
  }

  function claim(reward) {
    let text = grant(reward.type);
    if (reward.cursed) {
      // Maldita: dos premios, y entra un grupo extra de enemigos
      const others = Object.keys(ZONE_WEIGHTS).filter((k) => k !== reward.type);
      text += `. ${grant(others[Math.floor(Math.random() * others.length)])}`;
      sim.breakTime = 0;
      sim.spawnQueue.unshift(...Array(CURSED_PACK).fill('BigGoblin'));
      text = `Cursed zone claimed: elite pack incoming. ${text}`;
    }
    note(text, reward.cursed);
  }

  /** Rotación con la que el camino (N-S) apunta hacia lo ya despejado. */
  function facing(gx, gz) {
    const [x] = NEAR.find(([dx, dz]) => isOpen(gx + dx, gz + dz)) || [0];
    return x ? Math.PI / 2 : 0;
  }

  function placeTile(id, gx, gz, rot = facing(gx, gz)) {
    if (!canPlace(gx, gz)) return false;
    const built = tileBuilder(id)();
    built.group.position.set(gx * TILE_SIZE, 0, gz * TILE_SIZE);
    built.group.rotation.y = rot;
    built.group.visible = false;
    gameStage.add(built.group);
    let mixer = null;
    if (built.animations?.length) {
      mixer = new THREE.AnimationMixer(built.group);
      mixer.clipAction(built.animations[0]).play();
    }
    placed.push({ group: built.group, mixer, age: -0.22 }); // la niebla se empieza a abrir antes de que caiga el tile
    const reward = fog.reveal(gx, gz);
    if (reward) claim(reward);
    if (fx('fogEssence')) gainEssence('mortal', fx('fogEssence'));
    return true;
  }

  function startPlacing(id) {
    stopPlacing();
    const ghost = tileBuilder(id)().group;
    ghost.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = false;
      o.material = [].concat(o.material)[0].clone();
      Object.assign(o.material, { transparent: true, opacity: 0.72 });
    });
    ghost.visible = false;
    gameStage.add(ghost);
    placing = { id, ghost, rot: 0, manual: false, cell: null };
    $('gu-place').classList.remove('hidden');
    setText($('gu-place-name'), `Place ${TILES[id].name}`);
  }

  function stopPlacing() {
    if (!placing) return;
    gameStage.remove(placing.ghost);
    placing.ghost.traverse((o) => o.isMesh && (o.geometry.dispose(), o.material.dispose()));
    placing = null;
    fog.setHover(null);
    $('gu-place').classList.add('hidden');
    $('gu-zone-label').classList.add('hidden');
  }

  function cancelPlacing() {
    if (!placing) return;
    sim.bars.tile = 100; // no se pierde la elección
    stopPlacing();
    renderHUD();
  }

  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.4);
  const hit = new THREE.Vector3();
  function cellUnder(raycaster) {
    if (!raycaster.ray.intersectPlane(ground, hit)) return null;
    const gx = Math.round(hit.x / TILE_SIZE);
    const gz = Math.round(hit.z / TILE_SIZE);
    return canPlace(gx, gz) ? { gx, gz } : null;
  }

  function aim(cell) {
    const changed = cell?.gx !== placing.cell?.gx || cell?.gz !== placing.cell?.gz;
    placing.cell = cell;
    fog.setHover(cell);
    placing.ghost.visible = Boolean(cell);
    if (!cell) return;
    if (changed && !placing.manual) placing.rot = facing(cell.gx, cell.gz);
    placing.ghost.position.set(cell.gx * TILE_SIZE, 0.35, cell.gz * TILE_SIZE);
    placing.ghost.rotation.y = placing.rot;
  }

  function resetFog() {
    stopPlacing();
    for (const p of placed.splice(0)) {
      gameStage.remove(p.group);
      p.group.traverse((o) => o.geometry?.dispose());
    }
    fog.reset();
    firstZones();
  }

  /** Va siempre en tiempo real: elegir o pausar no congela la niebla a mitad de camino. */
  function updateFog(dt) {
    fog.update(dt);
    for (const p of placed) {
      p.mixer?.update(dt);
      if (p.age >= DROP_TIME) continue;
      p.age = Math.min(DROP_TIME, p.age + dt);
      if (p.age < 0) continue;
      const k = p.age / DROP_TIME;
      p.group.visible = true;
      // Cae, se aplasta apenas contra el piso y vuelve
      const fall = Math.min(1, k / 0.6);
      const squash = k > 0.6 ? Math.sin(((k - 0.6) / 0.4) * Math.PI) * 0.16 : 0;
      p.group.position.y = 2.4 * (1 - fall * fall);
      p.group.scale.set(1, 1 - squash, 1);
    }
    if (noteTimer > 0 && (noteTimer -= dt) <= 0) $('gu-note').classList.add('hidden');

    const reward = placing?.cell && fog.rewardAt(placing.cell.gx, placing.cell.gz);
    const label = $('gu-zone-label');
    label.classList.toggle('hidden', !reward);
    if (reward) {
      hit.set(placing.cell.gx * TILE_SIZE, 2.5, placing.cell.gz * TILE_SIZE).project(camera);
      label.style.left = `${(hit.x * 0.5 + 0.5) * 100}%`;
      label.style.top = `${(-hit.y * 0.5 + 0.5) * 100}%`;
      label.classList.toggle('cursed', reward.cursed);
      setText(label, reward.cursed ? `Cursed: ${FOG_REWARDS[reward.type].name} +1` : FOG_REWARDS[reward.type].name);
    }
    if (pickAfterClaim && !sim.modalKind && !sim.trayKind && !menus.isOpen && !placing && noteTimer < 1.4) {
      pickAfterClaim--;
      openModal();
    }
  }

  // --- Oleadas y combate (versión reducida de las reglas del juego, para que el HUD muestre estados reales) ---
  function startWave(n) {
    if (n === 1) resetZoneDamage(); // zona nueva
    sim.wave = n;
    sim.breakTime = 0;
    enemies.splice(0).forEach(release);
    // Mezcla pareja de tipos; el jefe entra último
    const groups = Object.entries(ZONE_1.waves[n - 1]);
    const order = [];
    for (const [id, count] of groups) {
      for (let i = 0; i < count; i++) order.push({ id, at: ENEMIES[id].boss ? 1 : (i + 0.5) / count });
    }
    sim.spawnQueue = order.sort((a, b) => a.at - b.at).map((o) => o.id);
    sim.spawnTimer = 0;
    renderWavePreview();
    const kinds = groups.map(([id]) => ENEMIES[id]);
    const boss = kinds.find((k) => k.boss === 'boss') || kinds.find((k) => k.boss);
    banner(`Wave ${n}`, boss ? `${boss.name} is coming` : `${groups.reduce((a, [, c]) => a + c, 0)} enemies`, Boolean(boss));
  }

  function spawn(id) {
    let actor = (pool[id] ||= []).pop();
    if (!actor) {
      const { group, animations } = modelBuilder(id)();
      group.scale.setScalar(ENEMY_SCALE);
      gameStage.add(group);
      const mixer = new THREE.AnimationMixer(group);
      mixer.clipAction(animations.find((c) => c.name === 'Walk' || c.name === 'Run') || animations[0]).play();
      actor = { id, data: ENEMIES[id], group, mixer };
    }
    Object.assign(actor, { dist: 0, hp: actor.data.hp, maxHp: actor.data.hp, stun: 0, tile: -1 });
    actor.group.visible = true;
    enemies.push(actor);
  }

  function release(actor) {
    actor.group.visible = false;
    pool[actor.id].push(actor);
  }

  function gainEssence(realm, base) {
    const amount = base * (realm === 'shadow' ? 1 + fx('shadowEssence') : 1);
    sim.essence[realm] += amount;
    sim.stats.essence[realm] += amount;
    charge(realm === 'mortal' ? 'tile' : 'turret', amount * CHARGE_PER_ESSENCE);
  }

  function charge(bar, amount) {
    sim.bars[bar] = Math.min(100, sim.bars[bar] + amount);
  }

  function damageCore(amount) {
    const before = sim.coreHp;
    sim.coreHp = Math.max(0, sim.coreHp - amount);
    renderCore(before);
    if (sim.active) {
      const el = $('gu-core').parentElement;
      el.classList.remove('hit');
      void el.offsetWidth;
      el.classList.add('hit');
      world.coreHit(coreTile.position, amount);
      edge.hurt(options.calm ? 0.35 : Math.min(1, 0.65 + amount * 0.12));
      coreShake = 1;
      if (sim.coreHp > 0 && sim.coreHp <= CORE_LOW && before > CORE_LOW) note('The core is about to break');
    }
    if (sim.coreHp > 0) return;
    if (sim.active) finish(false);
    else restart();
  }

  /** El tablero tiembla y el santuario se hunde y rebota. */
  function shakeCore(dt) {
    if (coreShake <= 0) return;
    coreShake = Math.max(0, coreShake - dt / 0.5);
    const k = options.calm ? 0 : coreShake * 0.13;
    const step = Math.floor(performance.now() / 40);
    gameStage.position.set(Math.sin(step * 2.4) * k, 0, Math.cos(step * 3.1) * k);
    coreTile.scale.set(1 + coreShake * 0.12, 1 - coreShake * 0.3, 1 + coreShake * 0.12).multiplyScalar(CORE.scale);
    if (coreShake > 0) return;
    gameStage.position.set(0, 0, 0);
    coreTile.scale.setScalar(CORE.scale);
  }

  function resetZoneDamage() {
    sim.zoneDealt = { mortal: {}, shadow: {} };
    for (const t of turrets) t.dealt = { mortal: 0, shadow: 0 };
  }
  function countDamage(turret, amount) {
    const table = sim.zoneDealt[sim.world];
    table[turret.id] = (table[turret.id] || 0) + amount;
    turret.dealt[sim.world] += amount;
  }
  const ranking = (table) => Object.entries(table).sort((a, b) => b[1] - a[1]);

  function restart() {
    sim.coreHp = coreMax();
    sim.stats = newStats();
    resetZoneDamage();
    startWave(sim.wave);
    renderHUD();
  }

  function finish(win) {
    closeChoices();
    const s = sim.stats;
    menus.openResult({
      win,
      stats: { ...s, wave: win ? TOTAL_WAVES : sim.wave, total: TOTAL_WAVES },
      onRetry: restart,
      onExit: () => {
        restart();
        onExitToMenu();
      },
    });
  }

  function hurt(enemy, amount) {
    let dmg = amount;
    if (enemy.data.boss) dmg *= 1 + fx('boss');
    if (enemy.hp < enemy.maxHp * 0.25) dmg *= 1 + fx('execute');
    enemy.hp -= dmg;
    return dmg;
  }

  function pickTarget(turret, range) {
    const p = turret.group.position;
    const inRange = enemies.filter((e) => e.hp > 0 && Math.hypot(e.group.position.x - p.x, e.group.position.z - p.z) <= range);
    const near = (e) => Math.hypot(e.group.position.x - p.x, e.group.position.z - p.z);
    const score = { 'Close Enemy': (e) => near(e), 'Far Enemy': (e) => -near(e), 'More health': (e) => -e.hp, 'Less Health': (e) => e.hp }[turret.targeting];
    return inRange.reduce((best, e) => (!best || score(e) < score(best) ? e : best), null);
  }

  function tick(dt) {
    sim.stats.time += dt;
    for (const m of tileMixers) m.update(dt);

    // Enemigos
    for (const e of enemies) {
      const idx = Math.min(PATH_SPEC.length - 1, Math.round(e.dist / TILE_SIZE));
      const id = PATH_SPEC[idx].id;
      const effect = id ? TILES[id].effect : null;
      const lv = id ? levelMultiplier(progressOf(id).level) : 1;
      if (idx !== e.tile) {
        e.tile = idx;
        if (effect === 'stun') e.stun = 0.5 * lv + fx('tileStun');
      }
      let speed = e.data.speed * (1 + fx('enemySpeed'));
      if (effect === 'slow') speed *= 1 - Math.min(0.9, 0.35 * lv * (1 + fx('tileSlow')));
      if (effect === 'dps') hurt(e, 5 * lv * (1 + fx('tileDps')) * dt);
      if (e.stun > 0) {
        e.stun -= dt;
        speed = 0;
      } else e.mixer.update(dt * Math.min(1.4, speed));
      e.dist += speed * dt;
      const p = samplePath(e.dist);
      e.group.position.set(p.x, SURFACE_Y, p.z);
      e.group.rotation.y = p.yaw;
    }

    // Torretas
    for (const t of turrets) {
      if (t.removed) continue;
      t.mixer.update(dt);
      t.cooldown -= dt;
      if (t.cooldown > 0) continue;
      const s = statsOf(t);
      const target = pickTarget(t, s.range);
      if (!target) continue;
      countDamage(t, hurt(target, s.damage));
      t.cooldown = 1 / s.rate;
      if (t.fire) {
        t.idle.stop();
        t.fire.reset().play();
        t.fire.timeScale = Math.max(1, t.fire.getClip().duration * s.rate); // entra completa entre dos disparos
      }
    }

    // Bajas y fugas
    let leaked = 0;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const escaped = e.dist >= totalPathLength;
      if (e.hp > 0 && !escaped) continue;
      enemies.splice(i, 1);
      release(e);
      if (escaped && e.hp > 0) leaked += e.data.core;
      else {
        sim.stats.kills++;
        gainEssence(sim.world, e.data.essence);
        const counter = $(`gu-ess-${sim.world}`);
        if (sim.active) {
          world.fly(e.group.position, sim.world, counter, () => {
            counter.classList.remove('pop');
            void counter.offsetWidth;
            counter.classList.add('pop');
          });
        }
      }
    }

    // Barras: el mundo activo carga completo y el otro al 25 %
    const lanes = 1 + LANE_BONUS * (sim.lanes - 1);
    const active = sim.world === 'mortal' ? 'tile' : 'turret';
    for (const bar of ['tile', 'turret']) {
      charge(bar, BAR_SPEED * dt * (bar === active ? lanes : BAR_PASSIVE) * (1 + fx(`${bar}Bar`)));
    }

    // Aparición y fin de oleada
    if (sim.breakTime > 0) {
      sim.breakTime -= dt;
      if (sim.breakTime <= 0) startWave(sim.wave >= ZONE_1.waves.length ? 1 : sim.wave + 1);
    } else if (sim.spawnQueue.length) {
      sim.spawnTimer -= dt;
      if (sim.spawnTimer <= 0) {
        spawn(sim.spawnQueue.shift());
        sim.spawnTimer = SPAWN_GAP;
      }
    } else if (!enemies.length && !leaked) {
      sim.breakTime = WAVE_BREAK;
      sim.stats.waves++;
      if (sim.wave % ZONE_WAVES === 0 && [...fog.cells.values()].filter((c) => c.reward).length < MAX_ZONES) spawnZone();
      renderWavePreview();
      if (sim.active && sim.wave % MODIFIER_INTERVAL === 0) openModal();
    }
    if (leaked) damageCore(leaked);
  }

  // --- HUD ---
  const nextWaveNumber = () => (sim.wave >= ZONE_1.waves.length ? 1 : sim.wave + 1);

  function renderWavePreview() {
    const n = nextWaveNumber();
    // Tras el jefe se pasa de zona; en el estudio solo está cargada la 1 y la muestra vuelve a empezar
    $('gu-next').classList.toggle('hidden', n === 1);
    const el = $('gu-next-list');
    el.innerHTML = Object.entries(ZONE_1.waves[n - 1])
      .map(([id, count]) => `<li class="${ENEMIES[id].boss || ''}" title="${ENEMIES[id].name}: ${ENEMIES[id].hp} HP">${thumb(id, ENEMIES[id].name)}<b>${count}</b></li>`)
      .join('');
    fillThumbs(el);
  }

  // --- Cintas: las torretas de cada reino, con el daño que hicieron en el reino activo ---
  /** Las activadas y las del tablero. Van al lado del reino donde pegan más; las neutrales, al lado más vacío. */
  function rosterSides() {
    const ids = [...new Set([...loadAccount().turrets, ...turrets.filter((t) => !t.removed).map((t) => t.id)])];
    const sides = { mortal: [], shadow: [] };
    for (const id of ids) if (TURRETS[id].affinity) sides[TURRETS[id].affinity].push(id);
    for (const id of ids) if (!TURRETS[id].affinity) (sides.mortal.length <= sides.shadow.length ? sides.mortal : sides.shadow).push(id);
    return sides;
  }
  let rosterKey = '';
  function renderRoster() {
    const sides = rosterSides();
    const count = (id) => turrets.filter((t) => t.id === id && !t.removed).length;
    const chosen = turrets[sim.selected]?.id;
    const all = [...sides.mortal, ...sides.shadow];
    const key = all.map((id) => `${id}${progressOf(id).level}${count(id)}`).join() + chosen;
    if (key !== rosterKey) {
      rosterKey = key;
      for (const realm of ['mortal', 'shadow']) {
        const el = $(`gu-belt-${realm}`);
        el.innerHTML = sides[realm]
          .map((id) => `<button type="button" class="${count(id) ? '' : 'none'}" data-roster="${id}" aria-pressed="${id === chosen}">
            ${thumb(id, TURRETS[id].name)}<span class="gu-meter"><i></i></span>${all.indexOf(id) < 9 ? `<kbd>${all.indexOf(id) + 1}</kbd>` : ''}</button>`)
          .join('');
        fillThumbs(el);
      }
    }
    // El medidor cambia todo el tiempo: solo se tocan alturas
    const rank = ranking(sim.zoneDealt[sim.world]);
    const max = rank[0]?.[1] || 1;
    overlay.querySelectorAll('[data-roster]').forEach((b) => {
      const id = b.dataset.roster;
      const v = sim.zoneDealt[sim.world][id] || 0;
      b.style.setProperty('--v', (v / max) * 100);
      b.classList.toggle('best', v > 0 && id === rank[0][0]);
      const title = `${TURRETS[id].name}, Lv ${progressOf(id).level}: ${Math.round(v)} damage in the ${REALMS[sim.world].name}`;
      if (b.title !== title) b.title = title;
    });
  }
  /** Elige la torreta de ese tipo; si hay varias, cada toque pasa a la siguiente. */
  function selectType(id) {
    const all = turrets.flatMap((t, i) => (t.id === id && !t.removed ? [i] : []));
    if (!all.length) return note(`${TURRETS[id].name} is not on the board`);
    select(all[(all.indexOf(sim.selected) + 1) % all.length]);
  }
  function select(idx) {
    sim.selected = idx;
    if (idx >= 0) showDamage(false); // ocupan el mismo lugar
    renderTurretPanel();
    renderRoster();
  }

  /** Daño de la zona, un reino a cada lado. */
  let damageKey = '';
  function showDamage(open) {
    $('gu-damage').classList.toggle('hidden', !open);
    $('gu-stats-toggle').setAttribute('aria-expanded', open);
    damageKey = '';
    renderDamage();
  }
  function renderDamage() {
    const el = $('gu-damage');
    if (el.classList.contains('hidden')) return;
    const both = ['mortal', 'shadow'].map((realm) => [realm, ranking(sim.zoneDealt[realm])]);
    const key = sim.world + both.map(([, rows]) => rows.map(([id, v]) => id + Math.round(v)).join()).join('|');
    if (key === damageKey) return;
    damageKey = key;
    const max = Math.max(1, ...both.flatMap(([, rows]) => rows.map(([, v]) => v)));
    el.innerHTML = `<h2>Damage in ${ZONE_1.name}</h2><div class="gu-damage-cols">${both
      .map(([realm, rows]) => `<section class="${realm} ${realm === sim.world ? 'now' : ''}"><h3>${REALMS[realm].name}</h3>${rows
        .map(([id, v], i) => `<div class="gu-damage-row ${i ? '' : 'best'}">${i ? `<em>${i + 1}</em>` : icon('crown')}<span>${TURRETS[id].name}</span><b>${Math.round(v)}</b><div class="ui-bar"><i style="--v:${(v / max) * 100}"></i></div></div>`)
        .join('') || '<p>No damage yet</p>'}</section>`)
      .join('')}</div>`;
  }

  /** El número primero, después qué mejora y qué cuesta. Lo usan la carta y el detalle de la runa. */
  function modHero(id) {
    const { hero: [big, label], con, more } = MODIFIER_HERO[id];
    return `${big ? `<b class="gu-hero-num">${big}</b>` : ''}<span class="gu-hero-label ${big ? '' : 'solo'}">${label}</span>${more ? `<span class="gu-hero-more">${more}</span>` : ''}${con ? `<span class="gu-hero-con">${con}</span>` : ''}`;
  }

  /** Qué piezas del jugador mejoran: torretas puestas o tiles del loadout. */
  function modTargets(id) {
    const { on } = MODIFIER_HERO[id];
    if (!on) return '';
    let art = [];
    if (on === 'best') art = bestTurret() ? [thumb(bestTurret(), TURRETS[bestTurret()].name)] : [];
    else if (REALMS[on]) art = loadAccount().turrets.filter((t) => TURRETS[t].affinity === on).map((t) => thumb(t, TURRETS[t].name));
    else if (on === 'fork') art = loadAccount().tiles.filter((t) => opensLane(TILES[t])).map((t) => tileArt(TILES[t]));
    else if (EFFECTS[on]) art = loadAccount().tiles.filter((t) => TILES[t].effect === on).map((t) => tileArt(TILES[t]));
    else art = [...new Set(turrets.filter((t) => !t.removed && (on === 'turrets' || t.id === on)).map((t) => t.id))].map((t) => thumb(t, TURRETS[t].name));
    if (!art.length) return `<span class="gu-stone-on none">You have none yet</span>`;
    const extra = art.length > 4 ? `<em>+${art.length - 4}</em>` : '';
    return `<span class="gu-stone-on" title="Improves these">${art.slice(0, 4).map((a) => `<i>${a}</i>`).join('')}${extra}</span>`;
  }

  // --- Sorteo de cartas ---
  const optionCount = (kind) => Math.max(1, CHOICES + fx(`${kind}Options`));
  /** La torreta puesta de mayor nivel; si empatan, la que tiene más copias. Solo entre las activadas. */
  function bestTurret() {
    const on = loadAccount().turrets;
    const ids = [...new Set(turrets.filter((t) => !t.removed && on.includes(t.id)).map((t) => t.id))];
    const rank = (id) => progressOf(id).level * 1000 + progressOf(id).copies;
    return ids.sort((a, b) => rank(b) - rank(a))[0] || null;
  }
  // Qué piezas favorece cada modificador de probabilidad
  const ODDS = {
    oddsDps: ['tile', (id) => [TILES[id].effect, TILES[id].alt].includes('dps')],
    oddsSlow: ['tile', (id) => [TILES[id].effect, TILES[id].alt].includes('slow')],
    oddsStun: ['tile', (id) => [TILES[id].effect, TILES[id].alt].includes('stun')],
    oddsFork: ['tile', (id) => opensLane(TILES[id])],
    oddsBest: ['turret', (id) => id === bestTurret()],
    oddsMortal: ['turret', (id) => TURRETS[id].affinity === 'mortal'],
    oddsShadow: ['turret', (id) => TURRETS[id].affinity === 'shadow'],
  };
  const weightOf = (kind, id) =>
    Object.entries(ODDS).reduce((w, [key, [k, match]]) => w + (k === kind && fx(key) && match(id) ? fx(key) : 0), 1);

  /** fixed: las que salen siempre (Signature). El resto se sortea de pool. */
  function drawRules(kind) {
    const all = loadAccount()[`${kind}s`];
    const best = kind === 'turret' && fx('signature') ? bestTurret()
      : kind === 'tile' && fx('alwaysFork') ? sample(all.filter((id) => opensLane(TILES[id])), 1)[0] ?? null : null;
    const pool = all.filter((id) => id !== best);
    return { fixed: best ? [best] : [], pool, count: optionCount(kind) - (best ? 1 : 0) };
  }

  function drawOffer(kind) {
    const { fixed, pool, count } = drawRules(kind);
    return [...fixed, ...sample(pool, count, (id) => weightOf(kind, id))];
  }

  const oddsKey = (id) => Object.keys(MODIFIERS[id].fx || {}).find((key) => ODDS[key]);
  /** Sin nada para favorecer, o si favorece a todas, el modificador no sirve y no se ofrece. */
  function isUseful(id) {
    if (MODIFIERS[id].fx.signature) return Boolean(bestTurret());
    const key = oddsKey(id);
    if (!key) return true;
    const [kind, match] = ODDS[key];
    const { fixed, pool, count } = drawRules(kind);
    const hits = pool.filter(match).length;
    return !fixed.some(match) && hits > 0 && hits < pool.length && pool.length > count;
  }

  /** Cuántas veces de cada cien aparece hoy lo que favorece, y cuántas con la runa. */
  function modOdds(id) {
    const key = oddsKey(id);
    if (!key) return '';
    const [kind, match] = ODDS[key];
    const { pool, count } = drawRules(kind);
    const chance = (extra) =>
      Math.round(100 * chanceOf(pool.map((p) => ({ w: weightOf(kind, p) + (match(p) ? extra : 0), hit: match(p) })), count));
    return `<span class="gu-stone-total">In your choices: ${chance(0)}% → <b>${chance(MODIFIERS[id].fx[key])}%</b></span>`;
  }

  /** Si ya hay otra runa con el mismo efecto, cuánto suman juntas. */
  function modTotal(id) {
    for (const [key, value] of Object.entries(MODIFIERS[id].fx || {})) {
      const had = fx(key);
      if (!had || Math.abs(value) >= 1) continue;
      const total = Math.round((had + value) * 100);
      return `<span class="gu-stone-total">With your runes: <b>${total > 0 ? '+' : ''}${total}%</b></span>`;
    }
    return '';
  }

  function renderModifiers() {
    // Cada runa va del lado del reino que mejora
    for (const realm of ['mortal', 'shadow']) {
      $(`gu-runes-${realm}`).innerHTML = sim.modifiers
        .filter((id) => MODIFIERS[id].realm === realm)
        .map((id) => {
          const m = MODIFIERS[id];
          return `<li tabindex="0" class="${m.legendary ? 'legendary' : ''}"><span class="gu-rune">${modIcon(id)}</span><div class="gu-rune-tip" role="tooltip">${modHero(id)}<strong>${m.name}</strong></div></li>`;
        })
        .join('');
    }
  }

  let panelKey = '';
  function renderTurretPanel() {
    const t = turrets[sim.selected];
    const panel = $('gu-turret');
    panel.classList.toggle('hidden', !t || t.removed);
    selectionRing.visible = rangeRing.visible = Boolean(t && !t.removed);
    if (!t || t.removed) return;

    const d = TURRETS[t.id];
    const p = progressOf(t.id);
    const s = statsOf(t);
    const color = d.affinity === 'shadow' ? 0xff4d6d : d.affinity === 'mortal' ? 0x4fa3ff : 0xf3efe2;
    for (const [mesh, size, y] of [[selectionRing, 0.98, 0.03], [rangeRing, s.range, 0.025]]) {
      mesh.position.set(t.group.position.x, SURFACE_Y + y, t.group.position.z);
      mesh.scale.setScalar(size);
      mesh.material.color.setHex(color);
    }

    // Solo toca el DOM cuando cambia algo
    const key = [sim.selected, p.level, p.copies, sim.world, sim.modifiers.length, t.targeting, Math.round(t.dealt.mortal), Math.round(t.dealt.shadow)].join();
    if (key === panelKey) return;
    panelKey = key;
    $('gu-t-art').innerHTML = thumb(t.id, d.name);
    $('gu-t-name').textContent = d.name;
    $('gu-t-level').textContent = `Lv ${p.level}`;
    $('gu-t-copies').textContent = `${p.copies} / ${p.needed} copies`;
    $('gu-t-copies-bar').innerHTML = Array.from({ length: p.needed }, (_, i) => `<i class="${i < p.copies ? 'on' : ''}"></i>`).join('');
    $('gu-t-realms').innerHTML = ['mortal', 'shadow']
      .map((realm) => `<div class="${realm} ${realm === sim.world ? 'now' : ''} ${realmState(d, realm).state}" title="Damage in the ${REALMS[realm].name}">
        <span>${icon('sword')}</span><span><small>${realm === 'mortal' ? 'Mortal' : 'Shadow'}</small><b>${d.damage ? fmt(statsOf(t, realm).damage) : 'Aura'}</b><small>${Math.round(t.dealt[realm])} dealt</small></span></div>`)
      .join('');
    $('gu-t-range').textContent = fmt(s.range);
    $('gu-t-rate').textContent = d.rate ? `${fmt(s.rate, 2)}/s` : 'Aura';
    const syn = $('gu-t-synergy');
    syn.classList.toggle('on', t.synergy);
    const names = d.synergy.tile.length > 3 ? 'any effect' : d.synergy.tile.map((e) => (e === 'dps' ? 'damage' : e === 'antiHeal' ? 'anti-heal' : e)).join(' or ');
    syn.innerHTML = `${icon(t.synergy ? 'check' : 'tile')}<span>${t.synergy ? `Tile synergy: ${d.synergy.text}` : `Next to ${names} tiles: ${d.synergy.text}`}</span>`;
    overlay.querySelectorAll('#gu-targeting button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.target === t.targeting));
    fillThumbs(panel);
  }

  const CORE_LOW = 3;
  function renderCore(before = sim.coreHp) {
    const max = coreMax();
    setText($('gu-core-text'), `${sim.coreHp}/${max}`);
    const pips = $('gu-core-pips');
    const key = `${sim.coreHp}/${max}`;
    if (pips.dataset.v === key) return;
    pips.dataset.v = key;
    if (coreTile) setCoreState(coreTile, { damage: max > 1 ? Math.min(1, (max - sim.coreHp) / (max - 1)) : 0 });
    pips.innerHTML = Array.from({ length: max }, (_, i) => `<i class="${i < sim.coreHp ? 'on' : i < before ? 'lost' : ''}" style="--a:${max > 1 ? -66 + (132 * i) / (max - 1) : 0}deg"></i>`).join('');
    $('gu-core').classList.toggle('low', sim.coreHp <= CORE_LOW);
  }

  function renderHUD() {
    setText($('gu-wave'), `Wave ${sim.wave}`);
    setText($('gu-wave-total'), `of ${TOTAL_WAVES}`);
    const secs = Math.floor(sim.stats.time);
    setText($('gu-clock'), `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`);
    setText($('gu-next-title'), sim.breakTime > 0 ? `Next wave in ${Math.ceil(sim.breakTime)}s` : 'Next wave');

    renderCore();
    if (coreTile) setCoreState(coreTile, { mortal: sim.bars.tile / 100, shadow: sim.bars.turret / 100 });
    setText($('gu-ess-mortal'), String(Math.floor(sim.essence.mortal)));
    setText($('gu-ess-shadow'), String(Math.floor(sim.essence.shadow)));

    // Jefe: solo mientras hay uno vivo en el tablero
    const boss = enemies.find((e) => e.data.boss === 'boss') || enemies.find((e) => e.data.boss);
    $('gu-boss').classList.toggle('hidden', !boss);
    if (boss) {
      setText($('gu-boss-name'), boss.data.name);
      setText($('gu-boss-hp'), `${Math.ceil(Math.max(0, boss.hp))} / ${boss.maxHp}`);
      $('gu-boss-fill').style.setProperty('--v', Math.max(0, (boss.hp / boss.maxHp) * 100));
    }

    for (const bar of ['tile', 'turret']) {
      const v = sim.bars[bar];
      const btn = $(`gu-bar-${bar}`);
      const ready = v >= 100;
      const active = (bar === 'tile') === (sim.world === 'mortal');
      btn.classList.toggle('ready', ready && active);
      btn.classList.toggle('active', active);
      btn.disabled = !(ready && active);
      btn.classList.toggle('open', sim.trayKind === bar);
      $(`gu-fill-${bar}`).style.setProperty('--v', v);
      setText($(`gu-state-${bar}`), !ready ? `${Math.floor(v)}%` : active ? (placing && bar === 'tile' ? 'Place it' : 'Choose') : 'Ready');
    }
    const cd = sim.cooldown > 0.05;
    const sw = $('gu-switch');
    sw.disabled = cd;
    setText($('gu-switch-realm'), REALMS[sim.world].name);
    setText($('gu-switch-hint'), cd ? `${sim.cooldown.toFixed(1)}s` : 'Shift');

    const pause = $('gu-pause');
    if (pause.dataset.icon !== (sim.paused ? 'play' : 'pause')) {
      pause.dataset.icon = sim.paused ? 'play' : 'pause';
      pause.innerHTML = icon(pause.dataset.icon);
      pause.setAttribute('aria-label', sim.paused ? 'Resume' : 'Pause');
    }
    speedBtns.forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.speed) === sim.speed));
    $('gu-paused').classList.toggle('hidden', !sim.paused || Boolean(sim.modalKind) || menus.isOpen);

    renderTurretPanel();
    renderRoster();
    renderDamage();
  }

  function applyWorldTheme(instant = false) {
    if (!sim.active) return;
    const isMortal = sim.world === 'mortal';
    fog.setWorld(!isMortal, instant);
    overlay.classList.toggle('realm-mortal', isMortal);
    overlay.classList.toggle('realm-shadow', !isMortal);

    if (isMortal) {
      scene.background.setHex(0x131d2e);
      lights.hemiLight.color.setHex(0xd8ecff);
      lights.hemiLight.groundColor.setHex(0x283548);
      lights.hemiLight.intensity = 1.05;
      lights.sunLight.color.setHex(0xfff4e0);
      lights.sunLight.intensity = 2.1;
      lights.rimLight.color.setHex(0x4f9eff);
      lights.rimLight.intensity = 0.75;
    } else {
      scene.background.setHex(0x1b0e19);
      lights.hemiLight.color.setHex(0xffb0c8);
      lights.hemiLight.groundColor.setHex(0x2b1224);
      lights.hemiLight.intensity = 0.9;
      lights.sunLight.color.setHex(0xffc0b0);
      lights.sunLight.intensity = 1.85;
      lights.rimLight.color.setHex(0xff3366);
      lights.rimLight.intensity = 1.15;
    }
    fog.setBackground(scene.background);
  }

  function switchRealm() {
    if (!sim.active || sim.modalKind || menus.isOpen || sim.cooldown > 0.05) return;
    sim.world = sim.world === 'mortal' ? 'shadow' : 'mortal';
    sim.cooldown = switchCooldown();
    if (sim.world === 'mortal') charge('tile', fx('shiftCharge'));
    if (sim.trayKind) closeTray();
    applyWorldTheme();
    const from = $('gu-switch').getBoundingClientRect();
    if (!options.calm) edge.sweep(from.left + from.width / 2, from.top + from.height / 2);
    world.showArrows(1.8);
    renderHUD();
  }

  // --- Elecciones: tile, torreta y modificador ---
  /** n distintas al azar. weight(x): cuántas veces entra en la bolsa. */
  const sample = (list, n, weight = () => 1) => {
    const src = list.map((x) => [x, weight(x)]);
    const out = [];
    while (src.length && out.length < n) {
      let roll = Math.random() * src.reduce((sum, [, w]) => sum + w, 0);
      const i = src.findIndex(([, w]) => (roll -= w) < 0);
      out.push(src.splice(Math.max(0, i), 1)[0][0]);
    }
    return out;
  };

  /** Copias tras elegir: marca la que se suma ahora y avisa si alcanza para subir de nivel. */
  function copiesRow(id) {
    const p = progressOf(id);
    const up = p.needed - p.copies === 1;
    const pips = Array.from({ length: p.needed }, (_, i) => `<i class="${i < p.copies ? 'on' : i === p.copies ? 'new' : ''}"></i>`).join('');
    return `<div class="gu-card-copies ${up ? 'up' : ''}"><span class="gu-pips">${pips}</span><span>${up ? `Level up to Lv ${p.level + 1}` : `${p.copies + 1} / ${p.needed} copies`}</span></div>`;
  }

  /** Marca en la carta: salió favorecida por una runa. */
  const favored = (kind, id) => (weightOf(kind, id) > 1 ? `<em class="ui-badge gu-fav" title="Favored by your runes">x${weightOf(kind, id)}</em>` : '');
  const keyBadge = (i) => `<kbd class="ui-badge gu-card-key">${i + 1}</kbd>`;

  function tileCard(id, i) {
    const t = TILES[id];
    return `<button class="gu-card" data-pick="${id}" style="--card:${EFFECTS[t.effect].color};--i:${i}">${keyBadge(i)}
      ${favored('tile', id)}<span class="gu-card-art">${tileArt(t)}</span>
      <span class="gu-card-head"><strong>${t.name}</strong>${t.effect === 'basic' ? '' : `<em class="ui-badge">Lv ${progressOf(id).level}</em>`}</span>
      <span class="gu-card-effect">${effectIcon(t.effect)}${EFFECTS[t.effect].label}</span>
      <span class="gu-card-note">${tileCellCount(t)} path cells</span>
      ${t.effect === 'basic' ? '' : copiesRow(id)}</button>`;
  }

  function turretCard(id, i) {
    const d = TURRETS[id];
    const lv = levelMultiplier(progressOf(id).level);
    const color = d.affinity ? `var(--${d.affinity})` : 'var(--neutral)';
    const stat = (glyph, name, value) => `<span title="${name}">${icon(glyph)}${value}</span>`;
    return `<button class="gu-card" data-pick="${id}" style="--card:${color};--i:${i}">${keyBadge(i)}
      ${favored('turret', id)}<span class="gu-card-art">${thumb(id, d.name)}</span>
      <span class="gu-card-head"><strong>${d.name}</strong><em class="ui-badge">Lv ${progressOf(id).level}</em></span>
      <span class="gu-card-effect">${icon(d.affinity ? 'up' : 'swap')}${d.affinity ? `+30% in ${d.affinity === 'mortal' ? 'Mortal' : 'Shadow'}` : 'Both realms'}</span>
      <span class="gu-card-stats">${stat('sword', 'Damage', fmt(d.damage * lv * (1 + fx('damage'))))}${stat('range', 'Range', fmt(d.range * lv * (1 + fx('range'))))}${stat('clock', 'Fire rate', d.rate ? `${fmt(d.rate * lv * (1 + fx('rate')), 2)}/s` : 'Aura')}</span>
      ${copiesRow(id)}</button>`;
  }

  function modifierCard(id, i) {
    const m = MODIFIERS[id];
    return `<button class="gu-card gu-stone ${m.realm} ${m.legendary ? 'legendary' : ''}" data-pick="${id}" style="--i:${i}" title="${m.text}">
      <span class="gu-stone-kind">${m.legendary ? 'Legendary' : m.realm === 'mortal' ? 'Mortal Realm' : 'Shadow Realm'}</span>
      <span class="gu-stone-rune">${modIcon(id)}</span>
      <strong>${m.name}</strong>
      <span class="gu-stone-hero">${modHero(id)}</span>
      <span class="gu-stone-foot">${modOdds(id)}${modTotal(id)}${modTargets(id)}</span>
      <kbd class="gu-stone-key">${i + 1}</kbd></button>`;
  }

  function openModal(legendary = LEGENDARY_WAVES.includes(sim.wave)) {
    const account = loadAccount();
    const offered = Object.keys(MODIFIERS).filter((id) => {
      const m = MODIFIERS[id];
      // En la muestra las legendarias salen siempre, aunque la cuenta todavía no las tenga
      return m.fx && isUseful(id) && !sim.modifiers.includes(id) && Boolean(m.legendary) === legendary && (legendary || m.unlock <= account.level);
    });
    const cards = sample(offered, 3).map(modifierCard);
    if (!cards.length) return;
    closeTray();
    sim.modalKind = 'modifier';
    $('gu-modal-title').textContent = legendary ? 'Choose a legendary modifier' : 'Choose a modifier';
    $('gu-modal-sub').textContent = 'It stays active for the rest of the run.';
    modalCards.innerHTML = cards.join('');
    fillThumbs(modalCards);
    setPeek(false);
    modal.classList.remove('hidden', 'closing');
    modalCards.querySelector('button').focus({ preventScroll: true });
    renderHUD();
  }

  /** Sube las runas para mirar el tablero. La partida sigue frenada. */
  function setPeek(on) {
    modal.classList.toggle('peek', on);
    modalCards.inert = on;
    $('gu-modal-peek').setAttribute('aria-pressed', on);
    $('gu-modal-peek-text').textContent = on ? 'Back to the runes' : 'See the board';
  }

  function openTray(kind) {
    const offer = (sim.offers[kind] ||= drawOffer(kind));
    sim.trayKind = kind;
    $('gu-tray-title').textContent = `Choose a ${kind}`;
    $('gu-tray-sub').textContent = kind === 'tile' ? 'Extends the path' : 'Copies level up every turret of that type';
    trayCards.innerHTML = offer.map(kind === 'tile' ? tileCard : turretCard).join('');
    trayCards.classList.toggle('many', offer.length > 3);
    tray.classList.remove('hidden');
    fillThumbs(trayCards);
    renderHUD();
  }

  function closeTray() {
    sim.trayKind = null;
    tray.classList.add('hidden');
  }

  function closeChoices() {
    closeTray();
    sim.modalKind = null;
    modal.classList.add('hidden');
  }

  const PICK_MS = 420;
  /** La runa elegida vuela de su piedra al lugar que ocupa en la máquina. */
  function flyRune(from, id) {
    const slots = $(`gu-runes-${MODIFIERS[id].realm}`).children;
    const to = slots[slots.length - 1]?.querySelector('.gu-rune');
    if (!from || !to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const b = to.getBoundingClientRect();
    const zoom = b.width / to.offsetWidth;
    const move = `translate(${(from.left + from.width / 2 - b.left - b.width / 2) / zoom}px, ${(from.top + from.height / 2 - b.top - b.height / 2) / zoom}px) scale(${from.width / b.width})`;
    to.animate([{ transform: move }, { transform: 'scale(1.5)', offset: 0.85 }, { transform: 'none' }], { duration: 520, easing: 'steps(16)' });
  }

  function chooseModifier(card) {
    if (modal.classList.contains('closing')) return;
    modal.classList.add('closing');
    card.classList.add('chosen');
    const id = card.dataset.pick;
    setTimeout(() => {
      const from = card.querySelector('.gu-stone-rune').getBoundingClientRect();
      pickModifier(id);
      flyRune(from, id);
    }, PICK_MS);
  }

  function pickModifier(id) {
    const before = coreMax();
    sim.modifiers.push(id);
    sim.coreHp = Math.min(sim.coreHp, Math.max(1, coreMax()));
    if (coreMax() !== before) $('gu-core-pips').dataset.v = '';
    renderModifiers();
    closeChoices();
    renderHUD();
  }

  function pickBuild(id) {
    const kind = sim.trayKind;
    sim.bars[kind] = 0;
    delete sim.offers[kind];
    closeTray();
    if (kind === 'tile') startPlacing(id);
    else {
      const idx = turrets.findIndex((t) => t.id === id && !t.removed);
      if (idx >= 0) select(idx);
    }
    if (kind === 'turret' || TILES[id].effect !== 'basic') giveCopy(id);
    renderHUD();
  }

  const openPause = () => menus.openPause({ onResume: renderHUD, onExit: onExitToMenu });

  // --- Eventos ---
  const togglePause = () => {
    sim.paused = !sim.paused;
    renderHUD();
  };
  $('gu-pause').addEventListener('click', togglePause);
  speedBtns.forEach((b) =>
    b.addEventListener('click', () => {
      sim.speed = Number(b.dataset.speed);
      sim.paused = false;
      renderHUD();
    })
  );
  $('gu-switch').addEventListener('click', switchRealm);
  for (const kind of ['tile', 'turret']) {
    $(`gu-bar-${kind}`).addEventListener('click', () => {
      if (kind === 'tile' && placing) return;
      if (sim.trayKind === kind) closeTray();
      else openTray(kind);
    });
  }
  $('gu-tray-close').addEventListener('click', closeTray);
  $('gu-t-close').addEventListener('click', () => select(-1));
  $('gu-menu').addEventListener('click', openPause);
  overlay.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-roster]');
    if (btn) selectType(btn.dataset.roster);
  });
  const toggleDamage = () => {
    const open = $('gu-damage').classList.contains('hidden');
    if (open) select(-1);
    showDamage(open);
  };
  $('gu-stats-toggle').addEventListener('click', toggleDamage);
  // Antes de cambiar de reino: qué torretas ganan y cuáles pierden
  let peek = false;
  $('gu-switch').addEventListener('pointerenter', () => (peek = true));
  $('gu-switch').addEventListener('pointerleave', () => (peek = false));
  $('gu-targeting').addEventListener('click', (ev) => {
    const mode = ev.target.dataset.target;
    if (!mode) return;
    ev.target.blur();
    turrets[sim.selected].targeting = mode;
    renderTurretPanel();
  });
  $('gu-t-remove').addEventListener('click', () => {
    const t = turrets[sim.selected];
    t.removed = true;
    t.group.visible = false;
    select(-1);
  });
  modalCards.addEventListener('click', (ev) => {
    const card = ev.target.closest('[data-pick]');
    if (card) chooseModifier(card);
  });
  $('gu-modal-peek').addEventListener('click', () => setPeek(!modal.classList.contains('peek')));
  trayCards.addEventListener('click', (ev) => {
    const card = ev.target.closest('[data-pick]');
    if (card) pickBuild(card.dataset.pick);
  });

  // Herramientas de prueba (no son parte de la UI del juego)
  $('gu-tools').addEventListener('click', (ev) => {
    const tool = ev.target.dataset.tool;
    if (!tool) return;
    ev.target.blur();
    if (tool === 'tile' || tool === 'turret') {
      closeChoices();
      // Se elige en el reino que construye eso
      if ((sim.world === 'mortal') !== (tool === 'tile')) {
        sim.cooldown = 0;
        switchRealm();
      }
      if (placing) stopPlacing();
      sim.bars[tool] = 100;
      delete sim.offers[tool];
      openTray(tool);
    }
    else if (tool === 'modifier' || tool === 'legendary') openModal(tool === 'legendary');
    else if (tool === 'win' || tool === 'lose') finish(tool === 'win');
    else if (tool === 'clean') document.body.classList.add('clean-ui');
    else if (tool === 'core') damageCore(1);
    else if (tool === 'lane') {
      sim.lanes = (sim.lanes % 3) + 1;
      note(`Lanes: ${sim.lanes} (+${Math.round(LANE_BONUS * (sim.lanes - 1) * 100)}% build speed)`);
    }
    else if (tool === 'boss') {
      startWave(ZONE_1.waves.length);
      sim.spawnQueue = ['BossGoblin', ...sim.spawnQueue.filter((id) => id !== 'BossGoblin')];
    }
    else if (tool === 'wave') startWave(nextWaveNumber());
    else if (tool === 'fog-tile') {
      const spots = [...fog.cells.values()].filter((c) => canPlace(c.gx, c.gz));
      const spot = spots.find((c) => c.reward) || spots[Math.floor(Math.random() * spots.length)];
      const ids = Object.keys(TILES);
      if (spot) placeTile(ids[Math.floor(Math.random() * ids.length)], spot.gx, spot.gz);
    }
    else if (tool === 'fog-reward' || tool === 'fog-cursed') spawnZone(tool === 'fog-cursed');
    else if (tool === 'fog-reset') resetFog();
    else if (tool === 'restore') {
      turrets.forEach((t) => {
        t.removed = false;
        t.group.visible = true;
      });
      panelKey = '';
    }
    renderHUD();
  });

  // --- API pública hacia main.js ---
  function enter() {
    ensureBuilt();
    if (!sim.active) {
      savedStudioEnv = {
        bgHex: scene.background.getHex(),
        hemiColor: lights.hemiLight.color.getHex(),
        hemiGround: lights.hemiLight.groundColor.getHex(),
        hemiIntensity: lights.hemiLight.intensity,
        sunColor: lights.sunLight.color.getHex(),
        sunIntensity: lights.sunLight.intensity,
        rimColor: lights.rimLight.color.getHex(),
        rimIntensity: lights.rimLight.intensity,
      };
    }
    sim.active = true;
    gameStage.visible = true;
    overlay.classList.remove('hidden');

    // Cámara isométrica 3/4 clásica de Shadow Realms
    controls.target.set(0, 0.4, 0.2);
    camera.position.set(0.8, 13.4, 14.6);
    controls.update();

    applyWorldTheme(true);
    renderModifiers();
    renderWavePreview();
    renderHUD();
  }

  function exit() {
    if (!sim.active) return;
    sim.active = false;
    realmGround.uShadow.value = 0;
    gameStage.visible = false;
    overlay.classList.add('hidden');
    stopPlacing();
    closeChoices();
    menus.close();
    world.clear();

    if (savedStudioEnv) {
      scene.background.setHex(savedStudioEnv.bgHex);
      lights.hemiLight.color.setHex(savedStudioEnv.hemiColor);
      lights.hemiLight.groundColor.setHex(savedStudioEnv.hemiGround);
      lights.hemiLight.intensity = savedStudioEnv.hemiIntensity;
      lights.sunLight.color.setHex(savedStudioEnv.sunColor);
      lights.sunLight.intensity = savedStudioEnv.sunIntensity;
      lights.rimLight.color.setHex(savedStudioEnv.rimColor);
      lights.rimLight.intensity = savedStudioEnv.rimIntensity;
    }
  }

  function handleClick(raycaster) {
    if (!sim.active || sim.modalKind) return;
    if (placing) {
      const cell = cellUnder(raycaster);
      if (!cell) return;
      if (!placing.manual && (cell.gx !== placing.cell?.gx || cell.gz !== placing.cell?.gz)) placing.rot = facing(cell.gx, cell.gz);
      const { id, rot } = placing;
      stopPlacing();
      placeTile(id, cell.gx, cell.gz, rot);
      renderHUD();
      return;
    }
    const hits = raycaster.intersectObjects(
      turrets.filter((t) => !t.removed).map((t) => t.hitbox),
      false
    );
    select(hits.length ? hits[0].object.userData.turretIndex : -1);
  }

  function handlePointerMove(raycaster) {
    if (sim.active && placing && !sim.modalKind) aim(cellUnder(raycaster));
  }

  function handleKeyDown(ev) {
    if (!sim.active || ev.repeat || menus.isOpen) return;
    if (sim.modalKind) {
      const n = Number(ev.key);
      const peeking = modal.classList.contains('peek');
      if (ev.key.toLowerCase() === 'v' || (peeking && ev.key === 'Escape')) setPeek(!peeking);
      else if (n >= 1 && !peeking) modalCards.children[n - 1]?.click();
      return;
    }
    if (sim.trayKind && Number(ev.key) >= 1) {
      trayCards.children[Number(ev.key) - 1]?.click();
      return;
    }
    if (placing && ev.key.toLowerCase() === 'r') {
      placing.rot += Math.PI / 2;
      placing.manual = true;
      placing.ghost.rotation.y = placing.rot;
    } else if (placing && ev.key === 'Escape') cancelPlacing();
    else if (ev.key === 'Escape') sim.trayKind ? closeTray() : sim.selected >= 0 ? select(-1) : openPause();
    else if (!placing && Number(ev.key) >= 1) overlay.querySelectorAll('[data-roster]')[Number(ev.key) - 1]?.click();
    else if (ev.key.toLowerCase() === 'd') toggleDamage();
    else if (ev.key === 'Shift') switchRealm();
    else if (ev.key === ' ') {
      ev.preventDefault();
      document.activeElement?.blur();
      togglePause();
    }
  }

  let hudThrottle = 0;
  function update(dt) {
    if (!sim.active) return;
    // Solo el modificador y los menús frenan la partida, igual que en el juego
    if (!sim.paused && !sim.modalKind && !menus.isOpen) {
      sim.cooldown = Math.max(0, sim.cooldown - dt);
      // Pasos cortos: a x3 un cuadro largo no se saltea tiles
      for (let left = dt * sim.speed; left > 0.0001; left -= 0.05) tick(Math.min(left, 0.05));
    }
    updateFog(dt);
    realmGround.uShadow.value = sim.world === 'shadow' ? 1 : 0;
    realmGround.uTime.value += dt;
    realmGround.uOrigin.value.set(0, 0);
    const other = sim.world === 'mortal' ? 'shadow' : 'mortal';
    const previewing = peek && sim.cooldown <= 0.05;
    edge.update(sim.world, dt);
    shakeCore(dt);
    drawPortal(sim.world, 1 - sim.cooldown / switchCooldown(), performance.now() / 1000);
    world.draw(dt, {
      enemies,
      turrets,
      hold: previewing,
      effectOf: (e) => {
        const id = PATH_SPEC[e.tile]?.id;
        const effect = id && TILES[id].effect;
        return effect === 'stun' ? e.stun > 0 && 'stun' : effect !== 'basic' && effect;
      },
      turretState: (t) => realmState(TURRETS[t.id], previewing ? other : sim.world).state,
    });
    hudThrottle += dt;
    if (hudThrottle >= 0.1) {
      hudThrottle = 0;
      renderHUD();
    }
  }

  return {
    enter,
    exit,
    update,
    handleClick,
    handlePointerMove,
    handleKeyDown,
    get isActive() {
      return sim.active;
    },
  };
}
