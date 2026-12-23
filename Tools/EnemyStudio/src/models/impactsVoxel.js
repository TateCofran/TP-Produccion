import * as THREE from 'three';
import {
  V,
  VC,
  VoxelGrid,
  addReleaseNode,
  finalizeVfx,
  flashScaleTrack,
  getVfxGlow,
  getVfxPaletteMat,
  loopRiseTracks,
  positionTrack,
  ringExpandTracks,
  rotationTrack,
  scaleTrack,
  shardArcTracks,
} from './vfxHelpers.js';
import { addCube, makeVoxelBox, makeVoxelCross, makeVoxelRing, makeZigzagBolt } from './impactShapes.js';

function makePaletteMesh(name, grid, pivot = [0.5, 0.5, 0.5]) {
  const { material, colorCount } = getVfxPaletteMat();
  return grid.buildMesh(name, material, V, pivot, colorCount);
}

// ============================================================================
// 1. BASIC IMPACT (~0.45 s): chispazo azul (#45b8ff) + cruz 5V + 8 esquirlas -Z + onda 8V + 2 chispas amarillas
// ============================================================================
export function buildBasicImpact() {
  const root = new THREE.Group();
  root.name = 'BasicImpact_Root';
  const dur = 0.45;
  const tracks = [addReleaseNode(root, 0.04, dur)];

  const flashMat = getVfxGlow('Mat_BasicFlash', 0xd8f4ff, 0x80d8ff, 2.8);
  const coreMat = getVfxGlow('Mat_BasicCore', 0x45b8ff, 0x1888ff, 2.3);
  const sparkYMat = getVfxGlow('Mat_BasicSparkY', 0xffe65c, 0xffb800, 2.4);
  const steelMat = getVfxGlow('Mat_BasicSteel', 0x9aa6b8, 0x455870, 0.4);

  // Capa 1: Flash de contacto (0 -> 0.06s)
  const flash = makeVoxelBox('Flash', 3.4, 3.4, 3.4, flashMat);
  root.add(flash);
  tracks.push(flashScaleTrack('Flash', 0.025, 0.075, dur, 1.3));

  // Capa 2: Núcleo cruz 3D de 5 voxels #45b8ff (0 -> 0.16s)
  const core = makeVoxelCross('CoreCross', 5, 1.2, coreMat, '3d');
  root.add(core);
  tracks.push(
    scaleTrack('CoreCross', [0, 0.04, 0.11, 0.17, dur], [0.25, 1.25, 1.45, 0.001, 0.001]),
    rotationTrack('CoreCross', [0, 0.17, dur], [[0, 0, 0], [35, 55, 25], [35, 55, 25]])
  );

  // Capa 3: 8 esquirlas azules y acero en cono hacia -Z con gravedad
  const shardDirs = [
    [-0.9, 1.4, -2.2], [0.95, 1.3, -2.1], [-1.3, 0.6, -1.9], [1.25, 0.8, -2.0],
    [-0.6, 1.8, -1.6], [0.55, 1.7, -1.8], [-1.0, 0.2, -2.4], [1.05, 0.3, -2.3],
  ];
  shardDirs.forEach((vel, i) => {
    const name = `Shard_${i}`;
    const mat = i % 2 === 0 ? coreMat : steelMat;
    const sh = makeVoxelBox(name, 0.9, 0.9, 1.1, mat);
    root.add(sh);
    tracks.push(...shardArcTracks(name, {
      startT: 0.03,
      endT: 0.36 + (i % 3) * 0.035,
      duration: dur,
      vel,
      gravity: -7.5,
      spinDeg: [220 * (i % 2 ? 1 : -1), 280, 160],
      peakScale: 1.0,
    }));
  });

  // 2 chispas amarillas tipo MuzzleFlash
  for (let i = 0; i < 2; i++) {
    const name = `MuzzleSpark_${i}`;
    const sp = makeVoxelBox(name, 0.75, 0.75, 1.6, sparkYMat);
    root.add(sp);
    tracks.push(...shardArcTracks(name, {
      startT: 0.01,
      endT: 0.22,
      duration: dur,
      vel: [i === 0 ? -1.6 : 1.6, 1.1, -1.4],
      gravity: -3.0,
      spinDeg: [90, 120, 45],
      peakScale: 1.1,
    }));
  }

  // Capa 4: Onda chica de 8 voxels en XZ
  const wave = makeVoxelRing('WaveRing', 8, 6.5 * V, 1.0, coreMat, 'xz', 0.55);
  wave.position.y = -2.0 * V;
  root.add(wave);
  tracks.push(...ringExpandTracks('WaveRing', 0.04, 0.32, dur, 0.18, 1.15));

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

// ============================================================================
// 2 & 3. SNIPER IMPACT (~0.40s) y SNIPER CRIT IMPACT (~0.48s)
// ============================================================================
function buildSniperImpactInternal(isCrit) {
  const root = new THREE.Group();
  root.name = isCrit ? 'SniperCritImpact_Root' : 'SniperImpact_Root';
  const dur = isCrit ? 0.48 : 0.40;
  const tracks = [addReleaseNode(root, 0.03, dur)];

  const flashMat = getVfxGlow('Mat_SniperFlash', 0xe8fbff, 0x8ef0ff, 3.0);
  const cyanMat = getVfxGlow('Mat_SniperCyan', 0x45d4ff, 0x00a8e8, 2.4);
  const critGoldMat = getVfxGlow('Mat_SniperCritGold', 0xffe45c, 0xffa800, 2.6);

  // Flash fino y alargado en Z (perforación!)
  const flash = makeVoxelBox('PierceFlash', isCrit ? 2.2 : 1.5, isCrit ? 2.2 : 1.5, isCrit ? 12 : 9, flashMat);
  root.add(flash);
  tracks.push(
    scaleTrack('PierceFlash', [0, 0.025, 0.08, dur], [[1.2, 1.2, 0.4], [1.4, 1.4, 1.35], [0.001, 0.001, 0.001], [0.001, 0.001, 0.001]])
  );

  // Anillo vertical en el plano XY (#45d4ff) en el punto de entrada
  const ring1 = makeVoxelRing('EntryRing_1', 12, (isCrit ? 8.5 : 6.8) * V, 0.9, cyanMat, 'xy', 0.9);
  root.add(ring1);
  tracks.push(
    scaleTrack('EntryRing_1', [0, 0.03, 0.22, 0.34, dur], [0.001, 0.22, 1.05, 0.001, 0.001]),
    rotationTrack('EntryRing_1', [0, 0.34, dur], [[0, 0, 0], [0, 0, 65], [0, 0, 65]])
  );

  // Doble anillo vertical en variante crítica!
  if (isCrit) {
    const ring2 = makeVoxelRing('EntryRing_2', 14, 11.5 * V, 1.0, critGoldMat, 'xy', 1.0);
    ring2.position.z = 1.6 * V;
    root.add(ring2);
    tracks.push(
      scaleTrack('EntryRing_2', [0, 0.06, 0.30, 0.44, dur], [0.001, 0.18, 1.15, 0.001, 0.001]),
      rotationTrack('EntryRing_2', [0, 0.44, dur], [[0, 0, 0], [0, 0, -90], [0, 0, -90]])
    );
  }

  // Esquirlas rápidas alargadas saliendo hacia +Z (la bala atraviesa!)
  const count = isCrit ? 10 : 6;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + 0.3;
    const spread = isCrit ? 1.55 : 1.15;
    const name = `PierceShard_${i}`;
    const mat = isCrit && i % 3 === 0 ? critGoldMat : (i % 2 === 0 ? cyanMat : flashMat);
    const sh = makeVoxelBox(name, 0.65, 0.65, 2.4, mat);
    root.add(sh);
    tracks.push(...shardArcTracks(name, {
      startT: 0.02,
      endT: (isCrit ? 0.38 : 0.30) + (i % 3) * 0.03,
      duration: dur,
      startPos: [0, 0, 1.5 * V],
      vel: [Math.cos(ang) * spread, Math.sin(ang) * spread + 0.4, 4.2 + (i % 3) * 0.8],
      gravity: -2.5,
      spinDeg: [25, 35, 180],
      peakScale: isCrit ? 1.1 : 0.95,
    }));
  }

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

export function buildSniperImpact() { return buildSniperImpactInternal(false); }
export function buildSniperCritImpact() { return buildSniperImpactInternal(true); }

// ============================================================================
// 4. FIRE IMPACT (~0.60 s): núcleo 3 capas + 12 brasas en arco + 4 cubos humo gris
// ============================================================================
export function buildFireImpact() {
  const root = new THREE.Group();
  root.name = 'FireImpact_Root';
  const dur = 0.60;
  const tracks = [addReleaseNode(root, 0.05, dur)];

  const yellowMat = getVfxGlow('Mat_FireY', 0xffd23f, 0xffaa00, 2.7);
  const orangeMat = getVfxGlow('Mat_FireO', 0xff6a1a, 0xe83b00, 2.3);
  const redMat = getVfxGlow('Mat_FireR', 0xd92418, 0xa80c08, 1.9);
  const smokeMat = getVfxGlow('Mat_FireSmoke', 0x383c46, 0x16181e, 0.2);

  // Núcleo de 3 capas (amarillo interior, naranja medio, rojo exterior)
  const coreY = makeVoxelBox('CoreYellow', 3.0, 3.0, 3.0, yellowMat);
  const coreO = makeVoxelBox('CoreOrange', 4.6, 4.6, 4.6, orangeMat);
  const coreR = makeVoxelBox('CoreRed', 6.0, 6.0, 6.0, redMat);
  root.add(coreY, coreO, coreR);

  tracks.push(
    scaleTrack('CoreYellow', [0, 0.04, 0.14, 0.22, dur], [0.4, 1.35, 0.9, 0.001, 0.001]),
    scaleTrack('CoreOrange', [0, 0.06, 0.18, 0.30, dur], [0.25, 1.25, 1.35, 0.001, 0.001]),
    rotationTrack('CoreOrange', [0, 0.30, dur], [[0, 0, 0], [30, 55, 20], [30, 55, 20]]),
    scaleTrack('CoreRed', [0, 0.08, 0.24, 0.38, dur], [0.15, 1.05, 1.25, 0.001, 0.001]),
    rotationTrack('CoreRed', [0, 0.38, dur], [[0, 0, 0], [-25, -45, 35], [-25, -45, 35]])
  );

  // 11 brasas que suben en arco y caen con gravedad (principalmente hacia -Z y costados)
  for (let i = 0; i < 11; i++) {
    const ang = (i / 11) * Math.PI * 2;
    const name = `Ember_${i}`;
    const mat = i % 3 === 0 ? yellowMat : (i % 3 === 1 ? orangeMat : redMat);
    const em = makeVoxelBox(name, 0.95, 0.95, 0.95, mat);
    root.add(em);
    tracks.push(...shardArcTracks(name, {
      startT: 0.03 + (i % 3) * 0.02,
      endT: 0.45 + (i % 4) * 0.035,
      duration: dur,
      vel: [Math.cos(ang) * 1.45, 2.2 + (i % 3) * 0.45, Math.sin(ang) * 1.25 - 0.65],
      gravity: -7.8,
      spinDeg: [240, 180, 300],
      peakScale: 1.05,
    }));
  }

  // 4 cubos de humo gris oscuro subiendo al final
  const smokeOffsets = [[-1.6, 0.6], [1.8, -1.0], [-0.4, -1.8], [0.8, 1.4]];
  smokeOffsets.forEach(([ox, oz], i) => {
    const name = `Smoke_${i}`;
    const sm = makeVoxelBox(name, 2.2, 2.2, 2.2, smokeMat);
    root.add(sm);
    const t0 = 0.16 + i * 0.04;
    tracks.push(
      positionTrack(name, [0, t0, dur], [[ox * V, 0, oz * V], [ox * V, 1.5 * V, oz * V], [ox * 1.6 * V, 12.5 * V, oz * 1.4 * V]]),
      scaleTrack(name, [0, t0, t0 + 0.12, dur - 0.05, dur], [0.001, 0.001, 1.15, 0.65, 0.001]),
      rotationTrack(name, [0, t0, dur], [[0, 0, 0], [0, 0, 0], [45, 70, 30]])
    );
  });

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

// ============================================================================
// 5. FIRE BURN (Loop ~0.90 s, huella ~8x8 V, liviano para pegar a enemigos!)
// ============================================================================
export function buildFireBurn() {
  const root = new THREE.Group();
  root.name = 'FireBurn_Root';
  const dur = 0.90;
  const tracks = [];

  const yMat = getVfxGlow('Mat_BurnY', 0xffd23f, 0xffaa00, 2.4);
  const oMat = getVfxGlow('Mat_BurnO', 0xff6a1a, 0xe83b00, 2.2);
  const rMat = getVfxGlow('Mat_BurnR', 0xd92418, 0x990c08, 1.9);

  // 5 llamitas voxel en huella 8x8 V con fases distintas (no laten juntas!)
  const flames = [
    { pos: [-2.6, 0,  2.2], phase: 0.00, mat: oMat, sz: [1.5, 2.4, 1.5], rise: 10 },
    { pos: [ 2.8, 0,  1.6], phase: 0.22, mat: yMat, sz: [1.3, 2.0, 1.3], rise: 9 },
    { pos: [ 0.0, 0, -2.8], phase: 0.44, mat: rMat, sz: [1.6, 2.5, 1.6], rise: 11 },
    { pos: [-2.2, 0, -2.0], phase: 0.66, mat: yMat, sz: [1.2, 1.9, 1.2], rise: 9.5 },
    { pos: [ 2.4, 0, -1.8], phase: 0.84, mat: oMat, sz: [1.4, 2.2, 1.4], rise: 10.5 },
  ];
  flames.forEach((f, i) => {
    const name = `Flame_${i}`;
    root.add(makeVoxelBox(name, f.sz[0], f.sz[1], f.sz[2], f.mat));
    tracks.push(...loopRiseTracks(name, {
      duration: dur,
      phase: f.phase,
      basePos: [f.pos[0] * V, f.pos[1] * V, f.pos[2] * V],
      riseY: f.rise * V,
      driftX: (i % 2 === 0 ? 0.7 : -0.7) * V,
      driftZ: (i % 3 === 0 ? 0.5 : -0.5) * V,
      peakScale: 1.0,
    }));
  });

  // 2 brasas escapando hacia arriba
  for (let i = 0; i < 2; i++) {
    const name = `BurnEmber_${i}`;
    root.add(makeVoxelBox(name, 0.75, 0.75, 0.75, yMat));
    tracks.push(...loopRiseTracks(name, {
      duration: dur,
      phase: i * 0.5 + 0.12,
      basePos: [(i === 0 ? -1.4 : 1.6) * V, 3 * V, (i === 0 ? 1.2 : -1.4) * V],
      riseY: 14 * V,
      driftX: (i === 0 ? -2.2 : 2.2) * V,
      driftZ: (i === 0 ? 1.6 : -1.6) * V,
      peakScale: 0.95,
    }));
  }

  return finalizeVfx(root, [new THREE.AnimationClip('Loop', dur, tracks)]);
}

// ============================================================================
// 6 & 7. TESLA IMPACT (~0.35 s) y TESLA SHOCK (Loop ~0.80 s)
// ============================================================================
export function buildTeslaImpact() {
  const root = new THREE.Group();
  root.name = 'TeslaImpact_Root';
  const dur = 0.35;
  const tracks = [addReleaseNode(root, 0.03, dur)];

  const cyanMat = getVfxGlow('Mat_TeslaCyan', 0x55f0ff, 0x00c8ff, 2.7);
  const whiteMat = getVfxGlow('Mat_TeslaWhite', 0xffffff, 0xb8f4ff, 3.0);

  // Flash cian rápido
  root.add(makeVoxelBox('Flash', 3.6, 3.6, 3.6, whiteMat));
  tracks.push(flashScaleTrack('Flash', 0.025, 0.07, dur, 1.3));

  // 4 mini rayos en zigzag (4-6 V) en direcciones aleatorias parpadeando 1 -> 0 -> 1 -> 0!
  const boltRots = [
    [-25, 145, 15], [30, -135, -20], [-15, 75, 35], [20, -70, -30],
  ];
  boltRots.forEach((rot, i) => {
    const name = `MiniBolt_${i}`;
    const b = makeZigzagBolt(name, 4, 1.35, 0.75, i % 2 === 0 ? cyanMat : whiteMat, i + 1);
    b.rotation.set(
      THREE.MathUtils.degToRad(rot[0]),
      THREE.MathUtils.degToRad(rot[1]),
      THREE.MathUtils.degToRad(rot[2])
    );
    root.add(b);
    const off = i * 0.02;
    tracks.push(scaleTrack(
      name,
      [0, 0.03 + off, 0.09 + off, 0.15 + off, 0.21 + off, 0.28 + off, dur],
      [0.001, 1.15, 0.001, 1.05, 0.001, 0.85, 0.001]
    ));
  });

  // 6 chispas blancas
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const name = `Spark_${i}`;
    root.add(makeVoxelBox(name, 0.7, 0.7, 0.7, whiteMat));
    tracks.push(...shardArcTracks(name, {
      startT: 0.02,
      endT: 0.28 + (i % 2) * 0.04,
      duration: dur,
      vel: [Math.cos(ang) * 2.1, 1.3 + (i % 3) * 0.5, Math.sin(ang) * 1.8 - 0.5],
      gravity: -4.0,
      spinDeg: [180, 260, 120],
      peakScale: 1.0,
    }));
  }

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

export function buildTeslaShock() {
  const root = new THREE.Group();
  root.name = 'TeslaShock_Root';
  const dur = 0.80;
  const tracks = [];

  const cyanMat = getVfxGlow('Mat_ShockCyan', 0x55f0ff, 0x00ccff, 2.6);
  const whiteMat = getVfxGlow('Mat_ShockWhite', 0xffffff, 0xa8f0ff, 2.8);

  // 2 arcos zigzag livianos recorriendo al enemigo (parpadeo alternado, cierre exacto en t=0 y t=dur!)
  for (let i = 0; i < 2; i++) {
    const name = `ShockArc_${i}`;
    const arc = makeZigzagBolt(name, 5, 1.4, 0.65, i === 0 ? cyanMat : whiteMat, i + 4);
    arc.position.set((i === 0 ? -3.4 : 3.4) * V, (4 + i * 3) * V, -3.5 * V);
    arc.rotation.y = i === 0 ? 0.25 : -0.25;
    root.add(arc);
    tracks.push(
      scaleTrack(
        name,
        [0, 0.1, 0.2, 0.4, 0.5, 0.6, dur],
        i === 0
          ? [1.0, 0.001, 1.1, 0.001, 1.0, 0.001, 1.0]
          : [0.001, 1.1, 0.001, 1.0, 0.001, 1.1, 0.001]
      ),
      rotationTrack(name, [0, 0.4, dur], [[0, i === 0 ? 15 : -15, 0], [0, i === 0 ? 195 : -195, 0], [0, i === 0 ? 375 : -375, 0]])
    );
  }

  // 4 chispas orbitando el cuerpo
  const orb = new THREE.Group();
  orb.name = 'ShockSparks';
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.75 * V, 0.75 * V, 0.75 * V), whiteMat);
    m.position.set(Math.cos(a) * 4.6 * V, (3 + i * 2) * V, Math.sin(a) * 4.6 * V);
    orb.add(m);
  }
  root.add(orb);
  tracks.push(rotationTrack('ShockSparks', [0, 0.4, dur], [[0, 0, 0], [0, 180, 0], [0, 360, 0]]));

  return finalizeVfx(root, [new THREE.AnimationClip('Loop', dur, tracks)]);
}

// ============================================================================
// 8. BALLISTA IMPACT (~0.50 s): golpe físico — 6 astillas madera + 2 acero + polvo marrón
// ============================================================================
export function buildBallistaImpact() {
  const root = new THREE.Group();
  root.name = 'BallistaImpact_Root';
  const dur = 0.50;
  const tracks = [addReleaseNode(root, 0.03, dur)];

  const { material, colorCount } = getVfxPaletteMat();
  const makeColorBox = (name, sx, sy, sz, colorIdx) => {
    const g = new THREE.Group();
    g.name = name;
    const vg = new VoxelGrid();
    vg.set(0, 0, 0, colorIdx);
    const m = vg.buildMesh(`${name}_Mesh`, material, V, [0.5, 0.5, 0.5], colorCount, {
      // Astilla: una punta partida y la otra en cuña
      relief: (d) => d.clear(1, 1, 1).clear(0, 0, 0).set(0, 1, 2, colorIdx).set(1, 0, -1, colorIdx),
    });
    m.scale.set(sx, sy, sz);
    g.add(m);
    return g;
  };

  // 6 astillas de madera (WOOD_L y WOOD_D) + 2 de acero saliendo en rebote hacia -Z y costados
  for (let i = 0; i < 8; i++) {
    const isSteel = i >= 6;
    const name = isSteel ? `SteelChip_${i - 6}` : `WoodSplinter_${i}`;
    const cIdx = isSteel ? VC.STEEL_L : (i % 2 === 0 ? VC.WOOD_L : VC.WOOD_D);
    root.add(makeColorBox(name, isSteel ? 0.9 : 0.7, isSteel ? 0.9 : 0.65, isSteel ? 1.1 : 2.3, cIdx));
    const spreadAng = ((i / 8) - 0.5) * Math.PI * 1.4;
    tracks.push(...shardArcTracks(name, {
      startT: 0.02,
      endT: 0.40 + (i % 3) * 0.03,
      duration: dur,
      vel: [Math.sin(spreadAng) * 2.2, 1.5 + (i % 3) * 0.45, -Math.cos(spreadAng) * 1.9 - 0.4],
      gravity: -8.5,
      spinDeg: [280, 320 * (i % 2 ? 1 : -1), 190],
      peakScale: 1.0,
    }));
  }

  // Polvo marrón en el piso (sin flash fuerte)
  const dust = makeVoxelRing('DustRing', 8, 5.8 * V, 1.4, getVfxGlow('Mat_BallistaDust', 0x8c7356, 0x3b2e22, 0.2), 'xz', 0.55);
  dust.position.y = -2.2 * V;
  root.add(dust);
  tracks.push(...ringExpandTracks('DustRing', 0.04, 0.42, dur, 0.25, 1.15));

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

// ============================================================================
// 9 & 10. MORTAR IMPACT (~1.20 s, radio exacto 1.5u!) y MORTAR MARKER (Loop ~0.90 s, radio 1.5u)
// ============================================================================
export function buildMortarImpact() {
  const root = new THREE.Group();
  root.name = 'MortarImpact_Root';
  const dur = 1.20;
  const R = 1.5; // Radio exacto de 1.5 unidades de Unity!
  const tracks = [addReleaseNode(root, 0.06, dur)];

  const flashMat = getVfxGlow('Mat_MortarFlash', 0xffe888, 0xff941a, 2.9);
  const fireO = getVfxGlow('Mat_MortarFireO', 0xff6a1a, 0xe83800, 2.4);
  const fireR = getVfxGlow('Mat_MortarFireR', 0xd92418, 0x990c06, 2.0);
  const smokeMat = getVfxGlow('Mat_MortarSmoke', 0x454a56, 0x1a1c22, 0.15);
  const craterMat = getVfxGlow('Mat_MortarCrater', 0x262226, 0x0d0b0d, 0.1);
  const debrisMat = getVfxGlow('Mat_MortarDebris', 0x6c7586, 0x282c34, 0.2);

  // 1) Flash naranja grande
  root.add(makeVoxelBox('Flash', 8.0, 8.0, 8.0, flashMat));
  tracks.push(flashScaleTrack('Flash', 0.04, 0.14, dur, 1.5));

  // 2) Bola de fuego de 3 capas que crece y se desarma
  root.add(
    makeVoxelBox('FireBall_Y', 6.5, 6.5, 6.5, flashMat),
    makeVoxelBox('FireBall_O', 9.5, 9.5, 9.5, fireO),
    makeVoxelBox('FireBall_R', 12.0, 11.0, 12.0, fireR)
  );
  tracks.push(
    scaleTrack('FireBall_Y', [0, 0.06, 0.24, 0.42, dur], [0.25, 1.3, 1.0, 0.001, 0.001]),
    scaleTrack('FireBall_O', [0, 0.09, 0.34, 0.56, dur], [0.2, 1.15, 1.35, 0.001, 0.001]),
    rotationTrack('FireBall_O', [0, 0.56, dur], [[0, 0, 0], [35, 65, 25], [35, 65, 25]]),
    scaleTrack('FireBall_R', [0, 0.12, 0.42, 0.70, dur], [0.15, 1.0, 1.3, 0.001, 0.001]),
    rotationTrack('FireBall_R', [0, 0.70, dur], [[0, 0, 0], [-25, -50, 30], [-25, -50, 30]])
  );

  // 3) 16 escombros de piedra y hierro en arcos altos
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + (i % 2) * 0.14;
    const spd = 1.15 + (i % 4) * 0.42;
    const name = `Debris_${i}`;
    root.add(makeVoxelBox(name, 1.35, 1.25, 1.35, i % 4 === 0 ? fireO : debrisMat));
    tracks.push(...shardArcTracks(name, {
      startT: 0.04,
      endT: 0.85 + (i % 3) * 0.1,
      duration: dur,
      startPos: [0, 0.15, 0],
      vel: [Math.cos(ang) * spd, 3.6 + (i % 3) * 0.9, Math.sin(ang) * spd],
      gravity: -9.8,
      spinDeg: [340, 260, 210],
      peakScale: 1.05,
    }));
  }

  // 4) Onda de choque en el piso expandiéndose exactamente hasta el borde del radio R = 1.5!
  const shock = makeVoxelRing('ShockwaveRing', 20, R, 1.8, fireO, 'xz', 0.85);
  shock.position.y = 0.04;
  root.add(shock);
  tracks.push(...ringExpandTracks('ShockwaveRing', 0.05, 0.55, dur, 0.14, 1.0));

  // 5) Hongo de humo de 7 cubos grises que suben
  for (let i = 0; i < 7; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const rad = i === 0 ? 0 : 0.42;
    const name = `MushroomSmoke_${i}`;
    root.add(makeVoxelBox(name, i === 0 ? 5.2 : 3.8, i === 0 ? 4.8 : 3.5, i === 0 ? 5.2 : 3.8, smokeMat));
    const t0 = 0.18 + (i % 3) * 0.06;
    tracks.push(
      positionTrack(name, [0, t0, dur], [
        [Math.cos(ang) * rad * 0.5, 0.1, Math.sin(ang) * rad * 0.5],
        [Math.cos(ang) * rad * 0.5, 0.2, Math.sin(ang) * rad * 0.5],
        [Math.cos(ang) * rad * 1.4, i === 0 ? 1.85 : 1.35 + (i % 2) * 0.25, Math.sin(ang) * rad * 1.4],
      ]),
      scaleTrack(name, [0, t0, t0 + 0.22, dur - 0.12, dur], [0.001, 0.001, 1.2, 0.75, 0.001]),
      rotationTrack(name, [0, t0, dur], [[0, 0, 0], [0, 0, 0], [25, 50, 15]])
    );
  }

  // 6) Cráter oscuro en el piso que se desvanece suavemente al final
  const crater = makeVoxelRing('CraterMark', 14, R * 0.58, 2.2, craterMat, 'xz', 0.35);
  crater.position.y = 0.02;
  root.add(crater);
  tracks.push(scaleTrack('CraterMark', [0, 0.06, 0.85, dur], [[0.001, 0.001, 0.001], [1.0, 1.0, 1.0], [1.0, 1.0, 1.0], [0.001, 0.001, 0.001]]));

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

export function buildMortarMarker() {
  const root = new THREE.Group();
  root.name = 'MortarMarker_Root';
  const dur = 0.90;
  const R = 1.5; // Radio exacto de 1.5 unidades!
  const orangeMat = getVfxGlow('Mat_MarkerOrange', 0xff7b24, 0xe84800, 2.2);
  const yMat = getVfxGlow('Mat_MarkerYellow', 0xffd23f, 0xff9800, 2.4);

  const outer = makeVoxelRing('MarkerRing', 20, R, 1.4, orangeMat, 'xz', 0.55);
  outer.position.y = 0.03;
  const cross = makeVoxelCross('MarkerCross', 7, 1.0, yMat, '2d');
  cross.rotation.x = -Math.PI / 2;
  cross.position.y = 0.04;
  root.add(outer, cross);

  const tracks = [
    scaleTrack('MarkerRing', [0, 0.45, dur], [[0.96, 1, 0.96], [1.04, 1.35, 1.04], [0.96, 1, 0.96]]),
    rotationTrack('MarkerRing', [0, 0.45, dur], [[0, 0, 0], [0, 9, 0], [0, 18, 0]]),
    scaleTrack('MarkerCross', [0, 0.45, dur], [0.8, 1.25, 0.8]),
  ];

  return finalizeVfx(root, [new THREE.AnimationClip('Loop', dur, tracks)]);
}

// ============================================================================
// 11, 12, 13. RIFT CANNON IMPACT 1 / 2 / 3 (~0.55..0.68 s): implosión -> estallido + antigravedad (+Y)!
// ============================================================================
function buildRiftCannonImpactTier(tier) {
  const root = new THREE.Group();
  root.name = `RiftCannonImpact_${tier}_Root`;
  const dur = tier === 1 ? 0.55 : tier === 2 ? 0.60 : 0.68;
  const releaseT = 0.14; // Momento exacto en que termina la implosión y estalla!
  const tracks = [addReleaseNode(root, releaseT, dur)];

  const violetMat = getVfxGlow('Mat_RiftViolet', 0xe048ff, 0xa818e8, 2.4);
  const brightMat = getVfxGlow('Mat_RiftBright', 0xf6c8ff, 0xe066ff, 2.8);
  const darkMat = getVfxGlow('Mat_RiftDark', 0x5c1496, 0x320858, 1.2);

  // Núcleo violeta que primero IMPLOSIONA (se achica) y luego ESTALLA!
  const sMult = tier === 1 ? 0.85 : tier === 2 ? 1.05 : 1.3;
  root.add(makeVoxelBox('ImplodeCore', 4.5 * sMult, 4.5 * sMult, 4.5 * sMult, violetMat));
  tracks.push(
    scaleTrack('ImplodeCore', [0, 0.09, releaseT, releaseT + 0.09, releaseT + 0.22, dur], [1.0, 0.28, 1.55, 1.2, 0.001, 0.001]),
    rotationTrack('ImplodeCore', [0, releaseT, dur], [[0, 0, 0], [45, 90, 45], [90, 220, 90]])
  );

  // Aro octogonal (8 lados como el proyectil) expandiéndose
  const octo = makeVoxelRing('OctoRing', 8, 8.5 * sMult * V, 1.25, violetMat, 'xz', 0.9);
  root.add(octo);
  tracks.push(
    ...ringExpandTracks('OctoRing', releaseT, dur - 0.06, dur, 0.18, 1.2),
    rotationTrack('OctoRing', [0, releaseT, dur], [[0, 0, 0], [0, 0, 0], [0, 90, 0]])
  );

  if (tier === 3) {
    const octo2 = makeVoxelRing('OctoRing_2', 8, 11.5 * V, 1.1, brightMat, 'xy', 1.1);
    root.add(octo2);
    tracks.push(
      scaleTrack('OctoRing_2', [0, releaseT, releaseT + 0.24, dur - 0.04, dur], [0.001, 0.15, 1.2, 0.001, 0.001]),
      rotationTrack('OctoRing_2', [0, releaseT, dur], [[0, 0, 0], [0, 0, 0], [0, 0, -120]])
    );
  }

  // Fragmentos que FLOTAN HACIA ARRIBA (+Y antigravedad = otra física!)
  const fragCount = tier === 1 ? 6 : tier === 2 ? 8 : 12;
  for (let i = 0; i < fragCount; i++) {
    const ang = (i / fragCount) * Math.PI * 2;
    const name = `AntiGravFrag_${i}`;
    const mat = i % 3 === 0 ? brightMat : (i % 3 === 1 ? violetMat : darkMat);
    root.add(makeVoxelBox(name, 1.0, 1.0, 1.0, mat));
    tracks.push(...shardArcTracks(name, {
      startT: releaseT,
      endT: dur - 0.03,
      duration: dur,
      vel: [Math.cos(ang) * (1.2 + tier * 0.25), 0.75 + (i % 3) * 0.35, Math.sin(ang) * (1.2 + tier * 0.25) - 0.3],
      gravity: +4.8, // ¡GRAVEDAD POSITIVA = FLOTAN Y ACELERAN HACIA ARRIBA!
      spinDeg: [180, -240, 160],
      peakScale: 0.9 + tier * 0.12,
    }));
  }

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

export function buildRiftCannonImpact1() { return buildRiftCannonImpactTier(1); }
export function buildRiftCannonImpact2() { return buildRiftCannonImpactTier(2); }
export function buildRiftCannonImpact3() { return buildRiftCannonImpactTier(3); }

// ============================================================================
// 14, 15, 16. PURIFIER IMPACT (~0.25s), PURIFIER HIT (Loop), PURIFIER SHIELD BREAK (~0.45s)
// ============================================================================
export function buildPurifierImpact() {
  const root = new THREE.Group();
  root.name = 'PurifierImpact_Root';
  const dur = 0.25;
  const tracks = [addReleaseNode(root, 0.02, dur)];

  const warmWhite = getVfxGlow('Mat_PurifWhite', 0xfff8dc, 0xffe498, 2.7);
  const goldMat = getVfxGlow('Mat_PurifGold', 0xffe678, 0xe8a820, 2.3);

  root.add(makeVoxelBox('MiniFlash', 2.4, 2.4, 2.4, warmWhite));
  tracks.push(flashScaleTrack('MiniFlash', 0.02, 0.06, dur, 1.2));

  // 4 chispas doradas livianas (5 veces por segundo sin saturar)
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + 0.4;
    const name = `HolySpark_${i}`;
    root.add(makeVoxelBox(name, 0.75, 0.75, 0.75, goldMat));
    tracks.push(...shardArcTracks(name, {
      startT: 0.01,
      endT: 0.22,
      duration: dur,
      vel: [Math.cos(ang) * 1.4, 1.3, Math.sin(ang) * 1.1 - 0.6],
      gravity: -2.0,
      spinDeg: [120, 180, 90],
      peakScale: 0.95,
    }));
  }

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

export function buildPurifierHit() {
  const root = new THREE.Group();
  root.name = 'PurifierHit_Root';
  const dur = 0.80;
  const tracks = [];

  const goldMat = getVfxGlow('Mat_PurifHitGold', 0xffe678, 0xe8a820, 2.3);
  const whiteMat = getVfxGlow('Mat_PurifHitW', 0xfff8dc, 0xffd870, 2.5);

  // Pequeño anillo dorado que gira
  const ring = makeVoxelRing('HolyRing', 8, 4.2 * V, 0.8, goldMat, 'xz', 0.6);
  root.add(ring);
  tracks.push(
    rotationTrack('HolyRing', [0, 0.4, dur], [[0, 0, 0], [0, 180, 0], [0, 360, 0]]),
    scaleTrack('HolyRing', [0, 0.4, dur], [0.92, 1.08, 0.92])
  );

  // 3 mini cruces doradas que suben cíclicamente
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2;
    const name = `MiniCross_${i}`;
    root.add(makeVoxelCross(name, 2.4, 0.65, i === 0 ? whiteMat : goldMat, '2d'));
    tracks.push(...loopRiseTracks(name, {
      duration: dur,
      phase: i / 3,
      basePos: [Math.cos(ang) * 2.8 * V, 0, Math.sin(ang) * 2.8 * V],
      riseY: 9.5 * V,
      peakScale: 0.95,
    }));
  }

  return finalizeVfx(root, [new THREE.AnimationClip('Loop', dur, tracks)]);
}

export function buildPurifierShieldBreak() {
  const root = new THREE.Group();
  root.name = 'PurifierShieldBreak_Root';
  const dur = 0.45;
  const tracks = [addReleaseNode(root, 0.04, dur)];

  const goldMat = getVfxGlow('Mat_PurifBreakGold', 0xffe678, 0xffb820, 2.6);
  const shieldMat = getVfxGlow('Mat_PurifBreakCyan', 0x55d8ff, 0x1888e8, 2.1, { opacity: 0.85 });

  root.add(makeVoxelBox('HolyFlash', 4.0, 4.0, 4.0, goldMat));
  tracks.push(flashScaleTrack('HolyFlash', 0.03, 0.10, dur, 1.35));

  // 10 placas de escudo cian agrietándose y estallando hacia afuera
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const elev = (i % 2 === 0 ? 1 : -0.4);
    const name = `ShieldShard_${i}`;
    root.add(makeVoxelBox(name, 1.8, 1.5, 0.45, i % 3 === 0 ? goldMat : shieldMat));
    tracks.push(...shardArcTracks(name, {
      startT: 0.03,
      endT: 0.40,
      duration: dur,
      startPos: [Math.cos(ang) * 4 * V, elev * 2 * V, Math.sin(ang) * 4 * V],
      vel: [Math.cos(ang) * 2.6, 1.4 + elev * 0.9, Math.sin(ang) * 2.6],
      gravity: -7.0,
      spinDeg: [260, 200, 300],
      peakScale: 1.0,
    }));
  }

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

// ============================================================================
// 17 & 18. GUILLOTINE IMPACT (~0.60 s) y GUILLOTINE HEAVY IMPACT (~0.72 s)
// ============================================================================
function buildGuillotineInternal(isHeavy) {
  const root = new THREE.Group();
  root.name = isHeavy ? 'GuillotineHeavyImpact_Root' : 'GuillotineImpact_Root';
  const dur = isHeavy ? 0.72 : 0.60;
  const neckY = 8 * V; // A la altura del cuello!
  const tracks = [addReleaseNode(root, 0.04, dur)];

  const slashRed = getVfxGlow('Mat_GuillSlash', 0xff3b48, 0xd80c1c, 2.6);
  const brightEdge = getVfxGlow('Mat_GuillEdge', 0xffe4e8, 0xff4858, 2.9);
  const darkDrop = getVfxGlow('Mat_GuillDrop', 0x7a1018, 0x3b0408, 0.9);

  const w = isHeavy ? 16 : 12;
  // Línea horizontal roja que aparece de golpe y se abre en DOS MITADES (arriba y abajo)!
  const topHalf = makeVoxelBox('SlashTop', w, 0.9, 1.1, isHeavy ? brightEdge : slashRed);
  topHalf.position.set(0, neckY, 0);
  const botHalf = makeVoxelBox('SlashBot', w, 0.9, 1.1, slashRed);
  botHalf.position.set(0, neckY, 0);
  root.add(topHalf, botHalf);

  tracks.push(
    positionTrack('SlashTop', [0, 0.05, 0.24, 0.42, dur], [[0, neckY, 0], [0, neckY + 0.5 * V, 0], [0, neckY + 4.8 * V, 0], [0, neckY + 6.5 * V, 0], [0, neckY + 6.5 * V, 0]]),
    scaleTrack('SlashTop', [0, 0.04, 0.22, 0.42, dur], [[0.2, 1.2, 1], [1.15, 1.0, 1], [1.0, 0.55, 1], [0.001, 0.001, 0.001], [0.001, 0.001, 0.001]]),
    positionTrack('SlashBot', [0, 0.05, 0.24, 0.42, dur], [[0, neckY, 0], [0, neckY - 0.5 * V, 0], [0, neckY - 4.8 * V, 0], [0, neckY - 6.5 * V, 0], [0, neckY - 6.5 * V, 0]]),
    scaleTrack('SlashBot', [0, 0.04, 0.22, 0.42, dur], [[0.2, 1.2, 1], [1.15, 1.0, 1], [1.0, 0.55, 1], [0.001, 0.001, 0.001], [0.001, 0.001, 0.001]])
  );

  if (isHeavy) {
    const ring = makeVoxelRing('ExecRing', 12, 10 * V, 1.2, slashRed, 'xz', 0.7);
    ring.position.y = neckY;
    root.add(ring);
    tracks.push(...ringExpandTracks('ExecRing', 0.04, 0.52, dur, 0.2, 1.2));
  }

  // 6 (o 10 en Heavy) gotas/esquirlas rojo oscuro cayendo desde el corte
  const count = isHeavy ? 10 : 6;
  for (let i = 0; i < count; i++) {
    const frac = (i / (count - 1)) * 2 - 1;
    const name = `Drop_${i}`;
    root.add(makeVoxelBox(name, 0.9, 1.2, 0.9, i % 3 === 0 ? slashRed : darkDrop));
    tracks.push(...shardArcTracks(name, {
      startT: 0.04,
      endT: dur - 0.04,
      duration: dur,
      startPos: [frac * (w * 0.42) * V, neckY, 0],
      vel: [frac * 1.4, 0.9 + (i % 3) * 0.35, -1.2 - (i % 2) * 0.5],
      gravity: -9.0,
      spinDeg: [200, 150, 240],
      peakScale: isHeavy ? 1.15 : 1.0,
    }));
  }

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

export function buildGuillotineImpact() { return buildGuillotineInternal(false); }
export function buildGuillotineHeavyImpact() { return buildGuillotineInternal(true); }

// ============================================================================
// 19 & 20. REAPER IMPACT (~0.60 s) y REAPER KILL (~1.00 s: alma calavera 3x3 + anillo verde!)
// ============================================================================
export function buildReaperImpact() {
  const root = new THREE.Group();
  root.name = 'ReaperImpact_Root';
  const dur = 0.60;
  const tracks = [addReleaseNode(root, 0.05, dur)];

  const greenMat = getVfxGlow('Mat_ReaperGreen', 0x32d882, 0x0ea856, 2.5);
  const brightMat = getVfxGlow('Mat_ReaperBright', 0xa8ffd2, 0x32e888, 2.8);

  // Medialuna verde #32d882 hecha de voxels que atraviesa en arco
  const crescent = new THREE.Group();
  crescent.name = 'SoulCrescent';
  // Se afina hacia las puntas; el filo de adelante es más claro
  for (let i = -6; i <= 6; i++) {
    const t = Math.abs(i) / 6;
    const z = 3.6 - 3.2 * t * t;
    const depth = 1.9 * (1 - t) + 0.45;
    addCube(crescent, greenMat, 1.05, 0.75 * (1 - t * 0.5), depth, i, 0, z - depth / 2);
    addCube(crescent, brightMat, 1.05, 0.4, 0.5, i, 0, z + 0.2);
    if (i % 3 === 0) addCube(crescent, greenMat, 0.4, 0.35, 1.1, i, 0, z - depth - 0.5);
  }
  root.add(crescent);
  tracks.push(
    positionTrack('SoulCrescent', [0, 0.22, dur], [[0, 0, -4 * V], [0, 0, 7 * V], [0, 0, 7 * V]]),
    rotationTrack('SoulCrescent', [0, 0.22, dur], [[0, -35, 18], [0, 40, -18], [0, 40, -18]]),
    scaleTrack('SoulCrescent', [0, 0.06, 0.20, 0.30, dur], [0.2, 1.2, 1.0, 0.001, 0.001])
  );

  // 8 voxels verdes subiendo como esencia segada
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const name = `SoulMote_${i}`;
    root.add(makeVoxelBox(name, 0.95, 0.95, 0.95, i % 2 === 0 ? greenMat : brightMat));
    tracks.push(...shardArcTracks(name, {
      startT: 0.06,
      endT: 0.55,
      duration: dur,
      vel: [Math.cos(ang) * 1.1, 1.4 + (i % 3) * 0.4, Math.sin(ang) * 1.0 - 0.4],
      gravity: +2.6, // Suben hacia el cielo!
      spinDeg: [140, 260, 120],
      peakScale: 1.0,
    }));
  }

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

export function buildReaperKill() {
  const root = new THREE.Group();
  root.name = 'ReaperKill_Root';
  const dur = 1.00;
  const tracks = [addReleaseNode(root, 0.08, dur)];

  const greenMat = getVfxGlow('Mat_KillGreen', 0x32d882, 0x0ea856, 2.6);
  const brightMat = getVfxGlow('Mat_KillBright', 0xc8ffe4, 0x45ff9a, 2.9);
  const eyeMat = getVfxGlow('Mat_KillEye', 0x0a2216, 0x04120a, 0.2);

  // Alma voxel: CALAVERA 3x3 + estela que sale del enemigo y sube!
  const soul = new THREE.Group();
  soul.name = 'SoulSkull';
  // Cráneo con sienes y pómulos, cuencas hundidas, dientes y una estela que se afina
  addCube(soul, brightMat, 3.2, 1.5, 2.8, 0, 1.15, 0);
  addCube(soul, brightMat, 2.4, 0.5, 2.2, 0, 1.9, -0.1);
  addCube(soul, brightMat, 3.6, 1.1, 1.8, 0, 0.7, -0.3);
  addCube(soul, brightMat, 0.6, 1.4, 2.8, 0, -0.5, 0);
  for (const s of [-1, 1]) {
    addCube(soul, brightMat, 0.6, 1.2, 2.8, s * 1.3, -0.4, 0);
    addCube(soul, eyeMat, 0.85, 0.95, 0.5, s * 0.75, -0.1, 1);
    addCube(soul, eyeMat, 0.3, 0.45, 0.3, s * 0.2, -0.85, 1.35);
    addCube(soul, greenMat, 0.55, 1.6, 0.5, s * 1.1, -3.1, -0.8);
  }
  addCube(soul, brightMat, 2.4, 0.6, 2.3, 0, -1.3, 0);
  for (const x of [-0.8, -0.27, 0.27, 0.8]) addCube(soul, brightMat, 0.38, 0.6, 0.45, x, -1.8, 0.9);
  addCube(soul, greenMat, 2, 0.6, 2, 0, -2.3, 0);
  [[1.6, 1.4, -3.2, 0.1], [1.2, 1.4, -4.5, -0.4], [0.8, 1.4, -5.8, 0.1], [0.45, 1.2, -7, -0.3]]
    .forEach(([w, h, y, z]) => addCube(soul, greenMat, w, h, w, 0, y, z));
  root.add(soul);

  tracks.push(
    positionTrack('SoulSkull', [0, 0.12, 0.55, 0.88, dur], [[0, 2 * V, 0], [0, 6 * V, 0], [0, 18 * V, 0], [0, 26 * V, 0], [0, 28 * V, 0]]),
    rotationTrack('SoulSkull', [0, 0.5, dur], [[0, 0, 0], [0, 180, 0], [0, 360, 0]]),
    scaleTrack('SoulSkull', [0, 0.1, 0.72, dur], [0.001, 1.25, 1.05, 0.001])
  );

  // Anillo verde brillante en el piso
  const ring = makeVoxelRing('KillRing', 14, 11 * V, 1.2, greenMat, 'xz', 0.7);
  ring.position.y = 0.04;
  root.add(ring);
  tracks.push(...ringExpandTracks('KillRing', 0.04, 0.72, dur, 0.16, 1.15));

  // 8 esquirlas de esencia girando hacia arriba
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const name = `Essence_${i}`;
    root.add(makeVoxelBox(name, 0.95, 0.95, 0.95, i % 2 === 0 ? brightMat : greenMat));
    tracks.push(...shardArcTracks(name, {
      startT: 0.05,
      endT: 0.92,
      duration: dur,
      vel: [Math.cos(a) * 1.15, 1.8 + (i % 3) * 0.4, Math.sin(a) * 1.15],
      gravity: +1.8,
      spinDeg: [180, 300, 140],
      peakScale: 1.0,
    }));
  }

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

// ============================================================================
// 21, 22, 23. ENERGY PULSE, WAR BANNER PULSE, WARDEN PULSE
// ============================================================================
export function buildEnergyPulse() {
  const root = new THREE.Group();
  root.name = 'EnergyPulse_Root';
  const dur = 0.70;
  const tracks = [addReleaseNode(root, 0.12, dur)];

  const goldMat = getVfxGlow('Mat_EnergyGold', 0xffd54a, 0xffa800, 2.5);
  const cyanMat = getVfxGlow('Mat_EnergyCyan', 0x62f0ff, 0x00b4ff, 2.4);

  // Paquete/orbe de energía que nace y asciende
  const packet = makeVoxelCross('EnergyPacket', 3.4, 1.4, goldMat, '3d');
  root.add(packet);
  tracks.push(
    positionTrack('EnergyPacket', [0, 0.2, 0.6, dur], [[0, 4 * V, 0], [0, 10 * V, 0], [0, 20 * V, 0], [0, 22 * V, 0]]),
    rotationTrack('EnergyPacket', [0, 0.35, dur], [[0, 0, 0], [45, 180, 0], [90, 360, 0]]),
    scaleTrack('EnergyPacket', [0, 0.12, 0.52, dur], [0.001, 1.2, 0.9, 0.001])
  );

  const ring = makeVoxelRing('EnergyRing', 12, 10 * V, 1.0, cyanMat, 'xz', 0.6);
  ring.position.y = 4 * V;
  root.add(ring);
  tracks.push(...ringExpandTracks('EnergyRing', 0.08, 0.62, dur, 0.2, 1.2));

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

export function buildWarBannerPulse() {
  const root = new THREE.Group();
  root.name = 'WarBannerPulse_Root';
  const dur = 0.80;
  const tracks = [addReleaseNode(root, 0.10, dur)];

  // Ámbar como AuraVisual en el juego. El rojo queda reservado para amenazas (EffectPalette)
  const R = 2.5; // Radio real del aura de War Banner, en celdas de 1 unidad
  const amberMat = getVfxGlow('Mat_BannerAmber', 0xffbf40, 0xe88a10, 2.3);
  const goldMat = getVfxGlow('Mat_BannerGold', 0xfff0c0, 0xffc040, 2.5);

  const ring = makeVoxelRing('BannerAuraRing', 28, R, 2.0, amberMat, 'xz', 0.8);
  ring.position.y = 0.05;
  const inner = makeVoxelRing('BannerInnerRing', 16, R * 0.62, 1.4, goldMat, 'xz', 0.6);
  inner.position.y = 0.08;
  root.add(ring, inner);

  tracks.push(
    ...ringExpandTracks('BannerAuraRing', 0.04, 0.74, dur, 0.12, 1.0),
    ...ringExpandTracks('BannerInnerRing', 0.08, 0.62, dur, 0.12, 1.0)
  );

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const name = `ValorSpark_${i}`;
    root.add(makeVoxelBox(name, 0.9, 1.8, 0.9, goldMat));
    tracks.push(...shardArcTracks(name, {
      startT: 0.06,
      endT: 0.74,
      duration: dur,
      startPos: [Math.cos(a) * 0.45, 0.1, Math.sin(a) * 0.45],
      vel: [Math.cos(a) * 0.65, 1.6, Math.sin(a) * 0.65],
      gravity: +0.5,
      spinDeg: [0, 180, 0],
      peakScale: 1.0,
    }));
  }

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

export function buildWardenPulse() {
  const root = new THREE.Group();
  root.name = 'WardenPulse_Root';
  const dur = 0.80;
  const tracks = [addReleaseNode(root, 0.10, dur)];

  const iceMat = getVfxGlow('Mat_WardenIce', 0x55e0ff, 0x1098e8, 2.3);
  const whiteMat = getVfxGlow('Mat_WardenWhite', 0xdcf6ff, 0x78dcff, 2.5);

  // Anillo hexagonal protector expandiéndose
  const R = 2.5; // Radio real de protección de Warden
  const hex = makeVoxelRing('WardenHexRing', 24, R, 2.0, iceMat, 'xz', 0.9);
  hex.position.y = 0.06;
  const nodes = makeVoxelRing('WardenHexNodes', 6, R, 2.6, whiteMat, 'xz', 2.6);
  nodes.position.y = 0.16;
  root.add(hex, nodes);

  tracks.push(
    ...ringExpandTracks('WardenHexRing', 0.04, 0.75, dur, 0.12, 1.0),
    ...ringExpandTracks('WardenHexNodes', 0.04, 0.75, dur, 0.12, 1.0),
    rotationTrack('WardenHexNodes', [0, 0.75, dur], [[0, 0, 0], [0, 60, 0], [0, 60, 0]])
  );

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}
