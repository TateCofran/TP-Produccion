import * as THREE from 'three';
import {
  buildTileAntiHeal,
  buildTileBasicCorner,
  buildTileBasicStraight,
  buildTileCore,
  buildTileDps,
  buildTileGrass,
  buildTileHybridSlowDps,
  buildTilePortal,
  buildTileSlow,
  buildTileStun,
} from './models/tilesVoxel.js';
import {
  buildBasicTurret,
  buildFireTurret,
  buildSniperTurret,
} from './models/turretsCore.js';
import {
  buildPurifierTurret,
  buildReaperTurret,
  buildWardenTurret,
} from './models/turretsSpecial.js';
import {
  buildBossGoblin,
  buildGoblinMinion,
  buildGoblinSprint,
} from './models/enemiesZone1.js';
import {
  buildCaballeroNegro,
  buildMagoEsqueleto,
} from './models/enemiesZone2.js';
import { buildVampiro } from './models/enemiesZone3.js';

const TILE_SIZE = 2.0;
const SURFACE_Y = 0.375;

// Camino serpenteante 7x5 (gx: -3..3, gz: -2..2) donde cada conexión encaja exacto!
const PATH_SPEC = [
  { gx: -3, gz: -2, rotY: 0, build: buildTilePortal },
  { gx: -3, gz: -1, rotY: 0, build: buildTileBasicStraight },
  { gx: -3, gz: 0, rotY: 0, build: buildTileSlow },
  { gx: -3, gz: 1, rotY: 0, build: buildTileBasicCorner },
  { gx: -2, gz: 1, rotY: Math.PI / 2, build: buildTileDps },
  { gx: -1, gz: 1, rotY: 0, build: buildTileAntiHeal },
  { gx: -1, gz: 0, rotY: 0, build: buildTileStun },
  { gx: -1, gz: -1, rotY: -Math.PI / 2, build: buildTileBasicCorner },
  { gx: 0, gz: -1, rotY: Math.PI / 2, build: buildTileHybridSlowDps },
  { gx: 1, gz: -1, rotY: Math.PI, build: buildTileBasicCorner },
  { gx: 1, gz: 0, rotY: 0, build: buildTileBasicStraight },
  { gx: 1, gz: 1, rotY: 0, build: buildTileBasicCorner },
  { gx: 2, gz: 1, rotY: Math.PI / 2, build: buildTileDps },
  { gx: 3, gz: 1, rotY: Math.PI / 2, build: buildTileBasicCorner },
  { gx: 3, gz: 0, rotY: 0, build: buildTileCore },
];

const TURRET_SPECS = [
  {
    id: 'BasicTurret',
    name: 'Basic Turret',
    gx: -2,
    gz: 0,
    rotY: -Math.PI / 2,
    affinity: 'normal',
    level: 3,
    dupes: 2,
    maxDupes: 3,
    dmg: 42,
    rng: 4.5,
    rate: 1.6,
    targeting: 'Primero',
    role: 'Artillería balanceada',
    build: buildBasicTurret,
  },
  {
    id: 'FireTurret',
    name: 'Fire Turret',
    gx: -2,
    gz: -1,
    rotY: -Math.PI / 2,
    affinity: 'other',
    level: 2,
    dupes: 1,
    maxDupes: 2,
    dmg: 28,
    rng: 3.6,
    rate: 2.2,
    targeting: 'Más Cercano',
    role: 'Daño en área + Quemadura',
    build: buildFireTurret,
  },
  {
    id: 'SniperTurret',
    name: 'Sniper Turret',
    gx: 0,
    gz: 0,
    rotY: 0,
    affinity: 'normal',
    level: 4,
    dupes: 3,
    maxDupes: 4,
    dmg: 185,
    rng: 6.4,
    rate: 0.65,
    targeting: 'Más Fuerte',
    role: 'Largo alcance crítico',
    build: buildSniperTurret,
  },
  {
    id: 'PurifierTurret',
    name: 'Purifier',
    gx: 0,
    gz: 1,
    rotY: Math.PI,
    affinity: 'normal',
    level: 2,
    dupes: 1,
    maxDupes: 2,
    dmg: 56,
    rng: 4.2,
    rate: 1.1,
    targeting: 'Más Fuerte',
    role: 'Anti-Curación sagrada',
    build: buildPurifierTurret,
  },
  {
    id: 'ReaperTurret',
    name: 'Reaper',
    gx: 2,
    gz: 0,
    rotY: Math.PI / 2,
    affinity: 'other',
    level: 3,
    dupes: 2,
    maxDupes: 3,
    dmg: 94,
    rng: 3.4,
    rate: 1.35,
    targeting: 'Más Cercano',
    role: 'Ejecución <25% HP',
    build: buildReaperTurret,
  },
  {
    id: 'WardenTurret',
    name: 'Warden',
    gx: 2,
    gz: -1,
    rotY: Math.PI,
    affinity: 'other',
    level: 2,
    dupes: 1,
    maxDupes: 2,
    dmg: 24,
    rng: 4.0,
    rate: 1.0,
    targeting: 'Primero',
    role: 'Aura Slow 45% + Barrera',
    build: buildWardenTurret,
  },
];

const ENEMY_SPECS = [
  { name: 'Goblin Minion', speed: 1.35, progress: 0.08, scale: 0.68, build: buildGoblinMinion },
  { name: 'Goblin Sprint', speed: 1.85, progress: 0.24, scale: 0.68, build: buildGoblinSprint },
  { name: 'Mago Esqueleto', speed: 1.15, progress: 0.43, scale: 0.66, build: buildMagoEsqueleto },
  { name: 'Caballero Negro', speed: 1.05, progress: 0.62, scale: 0.66, build: buildCaballeroNegro },
  { name: 'Vampiro', speed: 1.45, progress: 0.78, scale: 0.66, build: buildVampiro },
  { name: 'Rey Orco', speed: 0.92, progress: 0.33, scale: 0.62, isBoss: true, build: buildBossGoblin },
];

const TILE_MODAL_CARDS = [
  {
    title: 'Tile DPS (Lava)',
    rarity: 'Raro',
    accent: '#d93333',
    icon: '🔥',
    desc: 'Quema a los enemigos que cruzan infligiendo 18 DPS continuo y activa sinergia con Fire Turret.',
    stats: ['+18 Daño/s', 'Zona Volcánica', 'Mundo Normal'],
  },
  {
    title: 'Tile Slow (Hielo)',
    rarity: 'Común',
    accent: '#73ccff',
    icon: '❄️',
    desc: 'Ralentiza la velocidad de movimiento un 35% durante 2.5 s al pisar el camino congelado.',
    stats: ['-35% Velocidad', 'Duración 2.5s', 'Mundo Normal'],
  },
  {
    title: 'Tile Híbrido (Ice + DPS)',
    rarity: 'Épico',
    accent: '#ff7b4a',
    icon: '⚡',
    desc: 'Combina escarcha y magma: ralentiza 25% mientras aplica quemadura constante en la misma celda.',
    stats: ['-25% Vel.', '+14 Daño/s', 'Doble Efecto'],
  },
];

const TURRET_MODAL_CARDS = [
  {
    id: 'SniperTurret',
    title: 'Sniper Turret',
    rarity: 'Épico',
    accent: '#45d4ff',
    icon: '🎯',
    affinity: 'normal',
    desc: 'Disparo perforante de largo alcance con daño crítico garantizado contra Mini-Bosses y Jefes.',
    stats: ['DMG 185', 'RNG 6.4m', 'Dupe +1'],
  },
  {
    id: 'ReaperTurret',
    title: 'Reaper',
    rarity: 'Raro',
    accent: '#42ff96',
    icon: '💀',
    affinity: 'other',
    desc: 'Guadaña espectral que gira sobre la base y ejecuta instantáneamente enemigos con poca vida.',
    stats: ['DMG 94', 'Ejecuta <25%', 'Dupe +1'],
  },
  {
    id: 'PurifierTurret',
    title: 'Purifier',
    rarity: 'Raro',
    accent: '#ffe678',
    icon: '✝️',
    affinity: 'normal',
    desc: 'Santuario sagrado que purga escudos y aplica Anti-Heal contra Vampiros y Nigromantes.',
    stats: ['DMG 56', 'Anti-Heal 80%', 'Dupe +1'],
  },
];

const MODIFIER_MODAL_CARDS = [
  {
    badge: '🔥 +20% DMG',
    title: 'Furia del Núcleo',
    rarity: 'Reliquia',
    accent: '#ff6a33',
    icon: '⚔️',
    desc: 'Todas las torretas ganan +20% de daño en su Mundo Afín, pero las oleadas tienen +10% enemigos.',
    stats: ['+20% Daño Afín', '+10% Horda'],
  },
  {
    badge: '❄️ +25% Slow',
    title: 'Escarcha Eterna',
    rarity: 'Reliquia',
    accent: '#55d8ff',
    icon: '🧊',
    desc: 'Los Tiles Slow y Warden potencian su ralentización un 25% adicional durante toda la partida.',
    stats: ['+25% Slow', 'Sinergia Tiles'],
  },
  {
    badge: '⏱️ -1.5s Shift',
    title: 'Pulso Dimensional',
    rarity: 'Épico',
    accent: '#c855ff',
    icon: '🌀',
    desc: 'Reduce el enfriamiento de Shift entre Mundo Normal y Otro Mundo de 5s a 3.5s.',
    stats: ['-1.5s Cooldown', '+10% Esencias'],
  },
];

function computePathWaypoints() {
  return PATH_SPEC.map((p) => new THREE.Vector3(p.gx * TILE_SIZE, SURFACE_Y, p.gz * TILE_SIZE));
}

export function createGameUISimulator({ scene, camera, controls, lights, showToast }) {
  const gameStage = new THREE.Group();
  gameStage.name = 'ShadowRealms_GameStage';
  gameStage.visible = false;
  scene.add(gameStage);

  const overlay = document.getElementById('game-ui-overlay');
  const modalBackdrop = document.getElementById('game-modal-backdrop');
  const modalTitle = document.getElementById('game-modal-title');
  const modalSub = document.getElementById('game-modal-sub');
  const modalCards = document.getElementById('game-modal-cards');
  const modalClose = document.getElementById('game-modal-close');

  // HUD refs
  const btnPause = document.getElementById('gu-btn-pause');
  const speedBtns = Array.from(document.querySelectorAll('.gu-speed-btn'));
  const btnPreviewTile = document.getElementById('gu-btn-tile-modal');
  const btnPreviewTurret = document.getElementById('gu-btn-turret-modal');
  const btnPreviewMod = document.getElementById('gu-btn-mod-modal');
  const btnToggleBoss = document.getElementById('gu-btn-boss-toggle');

  const bossBanner = document.getElementById('gu-boss-banner');
  const bossFill = document.getElementById('gu-boss-hp-fill');
  const bossHpText = document.getElementById('gu-boss-hp-text');
  const btnBossHit = document.getElementById('gu-boss-hit');
  const modStrip = document.getElementById('gu-mod-strip');

  const waveVal = document.getElementById('gu-wave-val');
  const zoneTag = document.getElementById('gu-zone-tag');
  const enemiesVal = document.getElementById('gu-enemies-val');
  const coreCard = document.getElementById('gu-core-card');
  const coreVal = document.getElementById('gu-core-val');
  const btnCoreHit = document.getElementById('gu-core-hit');
  const normalEssVal = document.getElementById('gu-ess-normal');
  const otherEssVal = document.getElementById('gu-ess-other');
  const modCountdown = document.getElementById('gu-mod-countdown');
  const btnNextWave = document.getElementById('gu-btn-next-wave');

  const turretPanel = document.getElementById('gu-turret-panel');
  const turretName = document.getElementById('gu-turret-name');
  const turretLvl = document.getElementById('gu-turret-lvl');
  const turretRole = document.getElementById('gu-turret-role');
  const turretAffinity = document.getElementById('gu-turret-affinity');
  const turretDupeFill = document.getElementById('gu-dupe-fill');
  const turretDupeText = document.getElementById('gu-dupe-text');
  const statDmg = document.getElementById('gu-stat-dmg');
  const statRng = document.getElementById('gu-stat-rng');
  const statRate = document.getElementById('gu-stat-rate');
  const targetBtns = Array.from(document.querySelectorAll('.gu-target-btn'));
  const btnRemoveTurret = document.getElementById('gu-btn-remove-turret');

  const shiftOrb = document.getElementById('gu-shift-orb');
  const shiftWorldName = document.getElementById('gu-shift-world-name');
  const shiftCooldownRing = document.getElementById('gu-cd-ring');
  const shiftCdText = document.getElementById('gu-cd-text');
  const normalFill = document.getElementById('gu-normal-fill');
  const otherFill = document.getElementById('gu-other-fill');
  const normalBarBtn = document.getElementById('gu-normal-bar-btn');
  const otherBarBtn = document.getElementById('gu-other-bar-btn');
  const lanesText = document.getElementById('gu-lanes-text');

  // Estado de la simulación
  const sim = {
    built: false,
    active: false,
    paused: false,
    speed: 1,
    world: 'normal', // 'normal' (azul / Tiles) | 'other' (carmesí / Turrets)
    shiftCooldown: 0,
    shiftMaxCooldown: 5.0,
    normalProgress: 0.72,
    otherProgress: 0.48,
    wave: 15,
    maxWaves: 45,
    enemiesRemaining: 14,
    enemiesTotal: 22,
    coreHp: 18,
    coreMaxHp: 20,
    normalEssence: 240,
    otherEssence: 185,
    waveTimer: 12.0,
    showBoss: true,
    bossHp: 1840,
    bossMaxHp: 2500,
    activeModifiers: ['🔥 +15% Daño Afín', '❄️ +20% Slow'],
    selectedTurretIdx: 2, // Sniper Turret por defecto
  };

  let savedStudioEnv = null;
  let waypoints = [];
  let segmentLengths = [];
  let totalPathLength = 1;
  const tileMixers = [];
  const turretActors = []; // { spec, group, mixer, hitbox, removed }
  const enemyActors = []; // { spec, group, mixer, progress }
  let selectionRing = null;
  let rangeRing = null;
  let backdropMesh = null;

  // Construye el tablero 3D Voxel una sola vez (lazy al entrar al modo)
  function ensureBuilt() {
    if (sim.built) return;
    sim.built = true;

    waypoints = computePathWaypoints();
    segmentLengths = [];
    totalPathLength = 0;
    for (let i = 0; i < waypoints.length - 1; i++) {
      const len = waypoints[i].distanceTo(waypoints[i + 1]);
      segmentLengths.push(len);
      totalPathLength += len;
    }

    // Plano oscuro profundo debajo del tablero flotante
    backdropMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 70),
      new THREE.MeshStandardMaterial({ color: 0x0c111b, roughness: 0.96, metalness: 0.05 })
    );
    backdropMesh.rotation.x = -Math.PI / 2;
    backdropMesh.position.y = -0.18;
    backdropMesh.receiveShadow = true;
    gameStage.add(backdropMesh);

    // Marco biselado de piedra bajo el tablero 7x5 (14m x 10m)
    const boardRim = new THREE.Mesh(
      new THREE.BoxGeometry(14.5, 0.24, 10.5),
      new THREE.MeshStandardMaterial({ color: 0x1e2533, roughness: 0.9, metalness: 0.1 })
    );
    boardRim.position.set(0, -0.12, 0);
    boardRim.receiveShadow = true;
    gameStage.add(boardRim);

    // Mapa de celdas ocupadas por el camino
    const pathSet = new Set(PATH_SPEC.map((p) => `${p.gx},${p.gz}`));

    // 1) Colocar los 15 tiles de camino + Portal + Core
    for (const p of PATH_SPEC) {
      const built = p.build();
      built.group.position.set(p.gx * TILE_SIZE, 0, p.gz * TILE_SIZE);
      built.group.rotation.y = p.rotY;
      gameStage.add(built.group);

      if (built.animations && built.animations.length > 0) {
        const m = new THREE.AnimationMixer(built.group);
        m.clipAction(built.animations[0]).play();
        tileMixers.push(m);
      }
    }

    // 2) Rellenar todas las demás celdas del 7x5 con TileGrass
    for (let gx = -3; gx <= 3; gx++) {
      for (let gz = -2; gz <= 2; gz++) {
        if (pathSet.has(`${gx},${gz}`)) continue;
        const built = buildTileGrass();
        built.group.position.set(gx * TILE_SIZE, 0, gz * TILE_SIZE);
        gameStage.add(built.group);
      }
    }

    // 3) Colocar las 6 torretas Voxel activas sobre TileGrass
    TURRET_SPECS.forEach((spec, idx) => {
      const built = spec.build();
      const g = built.group;
      g.position.set(spec.gx * TILE_SIZE, SURFACE_Y, spec.gz * TILE_SIZE);
      g.rotation.y = spec.rotY;
      g.scale.setScalar(0.76);
      gameStage.add(g);

      const m = new THREE.AnimationMixer(g);
      const fireClip = built.animations.find((c) => c.name === 'Fire') || built.animations[0];
      if (fireClip) {
        const act = m.clipAction(fireClip);
        act.time = (idx * 0.42) % fireClip.duration;
        act.play();
      }

      // Hitbox invisible para hacer clic en la torreta desde el tablero 3D
      const hitbox = new THREE.Mesh(
        new THREE.BoxGeometry(1.85, 2.2, 1.85),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitbox.position.set(spec.gx * TILE_SIZE, SURFACE_Y + 1.0, spec.gz * TILE_SIZE);
      hitbox.userData.turretIndex = idx;
      gameStage.add(hitbox);

      turretActors.push({ spec: { ...spec }, group: g, mixer: m, hitbox, removed: false });
    });

    // Aro de selección y círculo de rango para la torreta elegida
    selectionRing = new THREE.Mesh(
      new THREE.RingGeometry(0.78, 0.94, 32),
      new THREE.MeshBasicMaterial({ color: 0x55d8ff, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    selectionRing.rotation.x = -Math.PI / 2;
    gameStage.add(selectionRing);

    rangeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.96, 1.0, 48),
      new THREE.MeshBasicMaterial({ color: 0x55d8ff, side: THREE.DoubleSide, transparent: true, opacity: 0.35 })
    );
    rangeRing.rotation.x = -Math.PI / 2;
    gameStage.add(rangeRing);

    // 4) Colocar los 6 enemigos Voxel marchando por el camino
    ENEMY_SPECS.forEach((spec, idx) => {
      const built = spec.build();
      const g = built.group;
      g.scale.setScalar(spec.scale);
      gameStage.add(g);

      const m = new THREE.AnimationMixer(g);
      const moveClip =
        built.animations.find((c) => c.name === 'Walk' || c.name === 'Run') || built.animations[0];
      if (moveClip) {
        const act = m.clipAction(moveClip);
        act.time = (idx * 0.25) % moveClip.duration;
        act.play();
      }

      enemyActors.push({ spec, group: g, mixer: m, progress: spec.progress });
    });

    positionEnemies();
    syncTurretSelectionVisuals();
  }

  function samplePath(t) {
    const dist = THREE.MathUtils.clamp(t, 0, 0.9999) * totalPathLength;
    let acc = 0;
    for (let i = 0; i < segmentLengths.length; i++) {
      const segLen = segmentLengths[i];
      if (acc + segLen >= dist || i === segmentLengths.length - 1) {
        const localT = segLen > 0 ? (dist - acc) / segLen : 0;
        const a = waypoints[i];
        const b = waypoints[i + 1];
        const pos = new THREE.Vector3().lerpVectors(a, b, THREE.MathUtils.clamp(localT, 0, 1));
        const dir = new THREE.Vector3().subVectors(b, a).normalize();
        return { pos, yaw: Math.atan2(dir.x, dir.z) };
      }
      acc += segLen;
    }
    return { pos: waypoints[0].clone(), yaw: 0 };
  }

  function positionEnemies() {
    for (const actor of enemyActors) {
      const { pos, yaw } = samplePath(actor.progress);
      actor.group.position.copy(pos);
      actor.group.rotation.y = yaw;
    }
  }

  function syncTurretSelectionVisuals() {
    const actor = turretActors[sim.selectedTurretIdx];
    if (!actor || actor.removed) {
      if (selectionRing) selectionRing.visible = false;
      if (rangeRing) rangeRing.visible = false;
      return;
    }
    const tx = actor.spec.gx * TILE_SIZE;
    const tz = actor.spec.gz * TILE_SIZE;
    const colorHex = actor.spec.affinity === 'normal' ? 0x55b8ff : 0xff4d6d;

    selectionRing.visible = true;
    selectionRing.position.set(tx, SURFACE_Y + 0.03, tz);
    selectionRing.material.color.setHex(colorHex);

    rangeRing.visible = true;
    rangeRing.position.set(tx, SURFACE_Y + 0.025, tz);
    rangeRing.scale.setScalar(actor.spec.rng);
    rangeRing.material.color.setHex(colorHex);
  }

  function applyWorldTheme() {
    if (!sim.active) return;
    const isNormal = sim.world === 'normal';
    overlay.classList.toggle('world-normal', isNormal);
    overlay.classList.toggle('world-other', !isNormal);

    if (isNormal) {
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
  }

  function triggerCoreDamage(amount = 1) {
    sim.coreHp = sim.coreHp - amount <= 0 ? sim.coreMaxHp : sim.coreHp - amount;
    coreCard.classList.remove('pulse-damage');
    void coreCard.offsetWidth;
    coreCard.classList.add('pulse-damage');
    renderHUD();
  }

  function renderModStrip() {
    modStrip.innerHTML = sim.activeModifiers
      .map((m) => `<span class="gu-mod-chip">${m}</span>`)
      .join('');
  }

  function renderTurretPanel() {
    const actor = turretActors[sim.selectedTurretIdx];
    if (!actor) return;
    const t = actor.spec;
    const affinityMatch = t.affinity === sim.world;
    const effectiveDmg = affinityMatch ? Math.round(t.dmg * 1.3) : t.dmg;

    turretName.textContent = t.name;
    turretLvl.textContent = `Nv. ${t.level}`;
    turretRole.textContent = actor.removed ? 'Torreta desmantelada (clic para reconstruir)' : t.role;

    turretAffinity.textContent =
      t.affinity === 'normal' ? '🔵 Mundo Normal (+30%)' : '🔴 Otro Mundo (+30%)';
    turretAffinity.className = `gu-affinity-tag ${t.affinity} ${affinityMatch ? 'buffed' : ''}`;

    const dupePct = Math.min(100, Math.round((t.dupes / t.maxDupes) * 100));
    turretDupeFill.style.width = `${dupePct}%`;
    turretDupeText.textContent = `Dupes ${t.dupes} / ${t.maxDupes}`;

    statDmg.textContent = affinityMatch ? `${effectiveDmg} (+30%)` : String(effectiveDmg);
    statDmg.classList.toggle('buffed', affinityMatch);
    statRng.textContent = `${t.rng.toFixed(1)}m`;
    statRate.textContent = `${t.rate.toFixed(2)}/s`;

    targetBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.target === t.targeting);
    });

    btnRemoveTurret.textContent = actor.removed ? '↺ Reconstruir Torreta' : '✕ Quitar Torreta';
    turretPanel.classList.toggle('is-removed', actor.removed);
  }

  function renderHUD() {
    const zoneNum = sim.wave <= 15 ? 1 : sim.wave <= 30 ? 2 : 3;
    const zoneNames = {
      1: 'Zona 1 · Horda Goblin',
      2: 'Zona 2 · Legión No-Muerta',
      3: 'Zona 3 · Vampiros & Pesadillas',
    };
    waveVal.textContent = `${sim.wave} / ${sim.maxWaves}`;
    zoneTag.textContent = zoneNames[zoneNum];
    enemiesVal.textContent = `${sim.enemiesRemaining} / ${sim.enemiesTotal}`;
    coreVal.textContent = `${sim.coreHp} / ${sim.coreMaxHp}`;
    normalEssVal.textContent = String(sim.normalEssence);
    otherEssVal.textContent = String(sim.otherEssence);

    const wavesUntilMod = 3 - (sim.wave % 3);
    modCountdown.textContent = `Modificador en ${wavesUntilMod} ${wavesUntilMod === 1 ? 'oleada' : 'oleadas'}`;
    btnNextWave.textContent = `▶ Siguiente Oleada (${Math.ceil(sim.waveTimer)}s)`;

    // Boss bar
    bossBanner.classList.toggle('hidden', !sim.showBoss);
    btnToggleBoss.classList.toggle('active', sim.showBoss);
    const bossPct = Math.max(0, Math.round((sim.bossHp / sim.bossMaxHp) * 100));
    bossFill.style.width = `${bossPct}%`;
    bossHpText.textContent = `${sim.bossHp.toLocaleString('es-AR')} / ${sim.bossMaxHp.toLocaleString('es-AR')} HP (${bossPct}%)`;

    // Bottom Shift HUD
    shiftWorldName.textContent = sim.world === 'normal' ? 'MUNDO NORMAL' : 'OTRO MUNDO';
    lanesText.textContent = `Caminos: 2 (+15% vel. construcción)`;

    normalFill.style.width = `${Math.round(sim.normalProgress * 100)}%`;
    otherFill.style.width = `${Math.round(sim.otherProgress * 100)}%`;
    normalBarBtn.classList.toggle('ready', sim.normalProgress >= 0.99);
    otherBarBtn.classList.toggle('ready', sim.otherProgress >= 0.99);

    // Cooldown ring SVG (circumference r=28 -> 175.93)
    const circ = 175.93;
    const cdFrac = sim.shiftCooldown / sim.shiftMaxCooldown;
    shiftCooldownRing.style.strokeDashoffset = String(circ * (1 - cdFrac));
    if (sim.shiftCooldown > 0.05) {
      shiftCdText.textContent = `${sim.shiftCooldown.toFixed(1)}s`;
      shiftOrb.classList.add('on-cooldown');
    } else {
      shiftCdText.textContent = 'SHIFT';
      shiftOrb.classList.remove('on-cooldown');
    }

    // Pause / Speed
    btnPause.textContent = sim.paused ? '▶ Reanudar' : '⏸ Pausa';
    btnPause.classList.toggle('active', sim.paused);
    speedBtns.forEach((b) => b.classList.toggle('active', Number(b.dataset.speed) === sim.speed));

    renderModStrip();
    renderTurretPanel();
  }

  function shiftWorld() {
    if (!sim.active) return;
    if (sim.shiftCooldown > 0.05) {
      showToast(`Cambio de mundo en cooldown (${sim.shiftCooldown.toFixed(1)}s)`, 'error', 1500);
      return;
    }
    sim.world = sim.world === 'normal' ? 'other' : 'normal';
    sim.shiftCooldown = sim.shiftMaxCooldown;
    applyWorldTheme();
    renderHUD();
    showToast(
      sim.world === 'normal'
        ? '🔵 Mundo Normal — Construí Tiles (+30% a torretas Normales)'
        : '🔴 Otro Mundo — Colocá Torretas (+30% a torretas del Otro Mundo)',
      'ok',
      2200
    );
  }

  function openModal(kind) {
    let cards = [];
    if (kind === 'tile') {
      modalTitle.textContent = 'SELECCIÓN DE TILE — MUNDO NORMAL';
      modalSub.textContent = 'Elegí 1 de 3 tiles voxel para extender el recorrido hacia el Portal';
      cards = TILE_MODAL_CARDS;
    } else if (kind === 'turret') {
      modalTitle.textContent = 'SELECCIÓN DE TORRETA — OTRO MUNDO';
      modalSub.textContent = 'Elegí 1 de 3 torretas (las repetidas suman Dupe y suben de nivel)';
      cards = TURRET_MODAL_CARDS;
    } else {
      modalTitle.textContent = 'EVENTO DE MODIFICADOR (CADA 3 OLEADAS)';
      modalSub.textContent = 'Elegí 1 bendición dimensional permanente para el resto de la partida';
      cards = MODIFIER_MODAL_CARDS;
    }

    modalCards.innerHTML = cards
      .map(
        (c, i) => `
      <button class="gu-card" data-idx="${i}" style="--card-accent:${c.accent}">
        <div class="gu-card-top">
          <span class="gu-card-icon">${c.icon}</span>
          <span class="gu-card-rarity">${c.rarity}</span>
        </div>
        <h3 class="gu-card-title">${c.title}</h3>
        <p class="gu-card-desc">${c.desc}</p>
        <div class="gu-card-stats">
          ${c.stats.map((s) => `<span>${s}</span>`).join('')}
        </div>
        <div class="gu-card-cta">Elegir Carta</div>
      </button>
    `
      )
      .join('');

    modalCards.querySelectorAll('.gu-card').forEach((cardEl) => {
      cardEl.addEventListener('click', () => {
        const picked = cards[Number(cardEl.dataset.idx)];
        if (kind === 'tile') {
          sim.normalProgress = 0.15;
          sim.normalEssence += 35;
          showToast(`🧱 Tile elegido: ${picked.title} (+35 Esencia Normal)`, 'ok', 2500);
        } else if (kind === 'turret') {
          sim.otherProgress = 0.15;
          sim.otherEssence += 35;
          const actorIdx = turretActors.findIndex((a) => a.spec.id === picked.id);
          if (actorIdx >= 0) {
            const t = turretActors[actorIdx].spec;
            t.dupes++;
            if (t.dupes >= t.maxDupes) {
              t.level++;
              t.dupes = 0;
              t.maxDupes++;
              t.dmg = Math.round(t.dmg * 1.25);
              showToast(`⬆️ ¡${t.name} subió a Nivel ${t.level}!`, 'ok', 2800);
            } else {
              showToast(`🗼 ${t.name}: Dupe ${t.dupes}/${t.maxDupes}`, 'ok', 2500);
            }
            sim.selectedTurretIdx = actorIdx;
            syncTurretSelectionVisuals();
          }
        } else {
          if (!sim.activeModifiers.includes(picked.badge)) {
            sim.activeModifiers.push(picked.badge);
          }
          if (picked.title === 'Pulso Dimensional') {
            sim.shiftMaxCooldown = 3.5;
          }
          showToast(`⚡ Modificador activo: ${picked.title}`, 'ok', 2600);
        }
        closeModal();
        renderHUD();
      });
    });

    modalBackdrop.classList.remove('hidden');
  }

  function closeModal() {
    modalBackdrop.classList.add('hidden');
  }

  // --- Eventos DOM del overlay ---
  btnPause.addEventListener('click', () => {
    sim.paused = !sim.paused;
    renderHUD();
  });

  speedBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      sim.speed = Number(btn.dataset.speed);
      sim.paused = false;
      renderHUD();
    });
  });

  btnPreviewTile.addEventListener('click', () => openModal('tile'));
  btnPreviewTurret.addEventListener('click', () => openModal('turret'));
  btnPreviewMod.addEventListener('click', () => openModal('modifier'));
  btnToggleBoss.addEventListener('click', () => {
    sim.showBoss = !sim.showBoss;
    renderHUD();
  });

  btnBossHit.addEventListener('click', () => {
    sim.bossHp -= 375;
    if (sim.bossHp <= 0) {
      sim.bossHp = sim.bossMaxHp;
      sim.normalEssence += 80;
      sim.otherEssence += 80;
      showToast('👑 ¡Rey Orco derrotado! +80 Esencias (Boss reiniciado para demo)', 'ok', 2600);
    }
    renderHUD();
  });

  btnCoreHit.addEventListener('click', () => triggerCoreDamage(1));

  btnNextWave.addEventListener('click', () => {
    sim.wave = sim.wave >= sim.maxWaves ? 1 : sim.wave + 1;
    sim.waveTimer = 15.0;
    sim.enemiesTotal = 18 + (sim.wave % 10) * 2;
    sim.enemiesRemaining = sim.enemiesTotal;
    sim.normalEssence += 45;
    sim.otherEssence += 45;
    renderHUD();
    if (sim.wave % 3 === 0) {
      openModal('modifier');
    } else {
      showToast(`🌊 ¡Oleada ${sim.wave} iniciada! (+45 Esencias)`, 'ok', 2000);
    }
  });

  shiftOrb.addEventListener('click', shiftWorld);
  normalBarBtn.addEventListener('click', () => openModal('tile'));
  otherBarBtn.addEventListener('click', () => openModal('turret'));

  targetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const actor = turretActors[sim.selectedTurretIdx];
      if (!actor) return;
      actor.spec.targeting = btn.dataset.target;
      renderTurretPanel();
    });
  });

  btnRemoveTurret.addEventListener('click', () => {
    const actor = turretActors[sim.selectedTurretIdx];
    if (!actor) return;
    actor.removed = !actor.removed;
    actor.group.visible = !actor.removed;
    syncTurretSelectionVisuals();
    renderTurretPanel();
    showToast(
      actor.removed
        ? `Torreta ${actor.spec.name} retirada (+30 Esencia)`
        : `Torreta ${actor.spec.name} reconstruida`,
      'ok',
      2000
    );
  });

  modalClose.addEventListener('click', closeModal);
  modalBackdrop.addEventListener('click', (ev) => {
    if (ev.target === modalBackdrop) closeModal();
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
    camera.position.set(0.8, 12.2, 13.6);
    controls.update();

    applyWorldTheme();
    renderHUD();
  }

  function exit() {
    if (!sim.active) return;
    sim.active = false;
    gameStage.visible = false;
    overlay.classList.add('hidden');
    closeModal();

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
    if (!sim.active || !modalBackdrop.classList.contains('hidden')) return;
    const hits = raycaster.intersectObjects(
      turretActors.map((a) => a.hitbox),
      false
    );
    if (hits.length > 0) {
      const idx = hits[0].object.userData.turretIndex;
      sim.selectedTurretIdx = idx;
      syncTurretSelectionVisuals();
      renderTurretPanel();
    }
  }

  function handleKeyDown(ev) {
    if (!sim.active) return;
    if (ev.key === 'Shift') {
      shiftWorld();
    } else if (ev.key === 'Escape') {
      closeModal();
    } else if (ev.key === ' ') {
      ev.preventDefault();
      sim.paused = !sim.paused;
      renderHUD();
    }
  }

  let hudThrottle = 0;
  function update(dt) {
    if (!sim.active) return;

    // Cooldown siempre corre (o con speed si no pausado)
    if (sim.shiftCooldown > 0) {
      sim.shiftCooldown = Math.max(0, sim.shiftCooldown - dt);
    }

    if (!sim.paused) {
      const sdt = dt * sim.speed;

      // Animar tiles (lava, escarcha, rayo, cristal del Core, portal)
      for (const m of tileMixers) m.update(sdt);

      // Animar torretas activas
      for (const a of turretActors) {
        if (!a.removed) a.mixer.update(sdt);
      }

      // Avanzar enemigos por el camino serpenteante
      for (const e of enemyActors) {
        e.mixer.update(sdt);
        e.progress += (e.spec.speed * sdt) / totalPathLength;
        if (e.progress >= 1.0) {
          e.progress = 0.0;
          triggerCoreDamage(e.spec.isBoss ? 3 : 1);
        }
      }
      positionEnemies();

      // Llenar progresivamente la barra del mundo activo
      if (sim.world === 'normal') {
        sim.normalProgress = Math.min(1.0, sim.normalProgress + sdt * 0.055);
      } else {
        sim.otherProgress = Math.min(1.0, sim.otherProgress + sdt * 0.055);
      }

      sim.waveTimer -= sdt;
      if (sim.waveTimer <= 0) {
        sim.waveTimer = 15.0;
      }
    }

    // Actualizar barras y contadores del HUD ~10 veces por segundo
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
    handleKeyDown,
    get isActive() {
      return sim.active;
    },
  };
}
