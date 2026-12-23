import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { enableShadows, makeGlowMaterial, positionTrack, rotationTrack, scaleTrack } from '../enemies/animHelpers.js';
import { VoxelGrid, createVoxelPaletteMaterial } from '../enemies/voxelBuilder.js';

// Mismo tamaño de voxel que las torretas y enemigos para escalas relativas exactas en Unity!
export const V = 0.062;

// Paleta unificada para impactos y habilidades (manteniendo familias de color claras!)
export const VFX_PALETTE = [
  '#ffffff', // 0: Blanco puro (flash / velocidad)
  '#d4f2ff', // 1: Azul-blanco flash
  '#45b8ff', // 2: Basic azul
  '#45d4ff', // 3: Sniper / Escudo cian
  '#1b6ec2', // 4: Azul oscuro escudo / fragmento
  '#ffd23f', // 5: Fuego amarillo / velocidad / oro
  '#ff6a1a', // 6: Fuego naranja / Mortar
  '#d92418', // 7: Fuego rojo / sangre
  '#7a1218', // 8: Rojo oscuro guillotine
  '#ff3b48', // 9: Guillotine tajo rojo vivo
  '#32d882', // 10: Reaper / curación verde vivo
  '#157a44', // 11: Verde oscuro
  '#e048ff', // 12: Rift / invocación violeta
  '#7b1ec4', // 13: Violeta oscuro
  '#ffe842', // 14: EMP / Stun amarillo eléctrico
  '#9aa6b8', // 15: Acero claro (STEEL_L)
  '#4d5668', // 16: Acero oscuro / escombros
  '#2c303a', // 17: Humo / cráter gris oscuro
  '#5d6472', // 18: Humo gris medio
  '#b8763e', // 19: Madera clara (WOOD_L)
  '#6e4222', // 20: Madera oscura (WOOD_D)
  '#ffe678', // 21: Purifier dorado claro
  '#d49a2a', // 22: Dorado oscuro
  '#8c7356', // 23: Polvo marrón Ballista
];

export const VC = {
  WHITE: 0, BLUE_W: 1, BASIC: 2, CYAN: 3, BLUE_D: 4,
  FIRE_Y: 5, FIRE_O: 6, FIRE_R: 7, BLOOD_D: 8, GUILL: 9,
  GREEN: 10, GREEN_D: 11, VIOLET: 12, VIOLET_D: 13, EMP: 14,
  STEEL_L: 15, STEEL_D: 16, SMOKE_D: 17, SMOKE_M: 18,
  WOOD_L: 19, WOOD_D: 20, GOLD_L: 21, GOLD_D: 22, DUST: 23,
};

let sharedVfxMat = null;
export function getVfxPaletteMat() {
  if (!sharedVfxMat) {
    sharedVfxMat = createVoxelPaletteMaterial('Mat_ShadowRealmsVfxVoxel', VFX_PALETTE, {
      roughness: 0.72,
      metalness: 0.12,
    });
    sharedVfxMat.material.userData.shared = true;
  }
  return sharedVfxMat;
}

const glowCache = new Map();
export function getVfxGlow(name, colorHex, emissiveHex = colorHex, intensity = 2.0, extra = {}) {
  const key = `${name}_${colorHex}_${emissiveHex}_${intensity}_${extra.opacity ?? 1}`;
  if (!glowCache.has(key)) {
    const m = makeGlowMaterial(name, colorHex, emissiveHex, intensity);
    if (extra.opacity !== undefined && extra.opacity < 1) {
      m.transparent = true;
      m.opacity = extra.opacity;
      m.depthWrite = false;
    }
    m.userData.shared = true;
    glowCache.set(key, m);
  }
  return glowCache.get(key);
}

/**
 * Crea el nodo vacío 'Release' exigido para sincronizar daño/curación/desactivar torretas en Unity.
 * Pasa de escala 0 -> 1 exactamente en releaseTime (y vuelve a 0.001 al final del clip).
 */
export function addReleaseNode(root, releaseTime, duration) {
  const rel = new THREE.Group();
  rel.name = 'Release';
  rel.scale.setScalar(0.001);
  root.add(rel);

  const tPre = Math.max(0.005, releaseTime - 0.015);
  const tHit = Math.max(tPre + 0.01, releaseTime);
  const tHold = Math.min(duration - 0.02, tHit + 0.05);
  const times = [0, tPre, tHit, tHold, duration];
  const scales = [0.001, 0.001, 1.0, 1.0, 0.001];
  return scaleTrack('Release', times, scales);
}

/**
 * Crea un cubo voxel individual centrado en su propio grupo articulado.
 */
export function makeVoxelBox(name, sx, sy, sz, mat) {
  const g = new THREE.Group();
  g.name = name;
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx * V, sy * V, sz * V), mat);
  g.add(m);
  return g;
}

/**
 * Crea una cruz 3D voxel de tamaño armLen (ej. 5 voxels)
 */
export function makeVoxelCross(name, armLen, thickness, mat, plane = '3d') {
  const g = new THREE.Group();
  g.name = name;
  const gx = new THREE.Mesh(new THREE.BoxGeometry(armLen * V, thickness * V, thickness * V), mat);
  const gy = new THREE.Mesh(new THREE.BoxGeometry(thickness * V, armLen * V, thickness * V), mat);
  g.add(gx, gy);
  if (plane === '3d') {
    const gz = new THREE.Mesh(new THREE.BoxGeometry(thickness * V, thickness * V, armLen * V), mat);
    g.add(gz);
  }
  return g;
}

/**
 * Crea un anillo discreto de N cubos voxel en el plano XZ o XY (radio en metros reales!)
 */
export function makeVoxelRing(name, count, radiusMeters, voxelSizeV, mat, plane = 'xz', heightV = voxelSizeV) {
  const g = new THREE.Group();
  g.name = name;
  const geo = new THREE.BoxGeometry(voxelSizeV * V, heightV * V, voxelSizeV * V);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const m = new THREE.Mesh(geo, mat);
    if (plane === 'xy') {
      m.position.set(Math.cos(a) * radiusMeters, Math.sin(a) * radiusMeters, 0);
      m.rotation.z = a;
    } else {
      m.position.set(Math.cos(a) * radiusMeters, 0, Math.sin(a) * radiusMeters);
      m.rotation.y = -a;
    }
    g.add(m);
  }
  return g;
}

/**
 * Crea un mini rayo voxel en zigzag de N segmentos a lo largo de +Z (longitud total = segs * stepV * V)
 */
export function makeZigzagBolt(name, segs, stepV, thicknessV, mat, seed = 1) {
  const g = new THREE.Group();
  g.name = name;
  const geo = new THREE.BoxGeometry(thicknessV * V, thicknessV * V, (stepV + 0.35) * V);
  for (let i = 0; i < segs; i++) {
    const m = new THREE.Mesh(geo, mat);
    const jx = (i === 0 ? 0 : (((i * 7 + seed * 3) % 3) - 1) * 0.65 * V);
    const jy = (i === 0 ? 0 : (((i * 5 + seed * 11) % 3) - 1) * 0.55 * V);
    m.position.set(jx, jy, (i + 0.5) * stepV * V);
    g.add(m);
  }
  return g;
}

/**
 * Genera los 3 tracks (position, rotation, scale) para una esquirla que sale en arco con gravedad (o antigravedad!)
 * y termina estrictamente en escala 0.001 al final de duration.
 */
export function shardArcTracks(name, {
  startT = 0.03,
  endT = 0.45,
  duration = 0.5,
  startPos = [0, 0, 0],
  vel = [0, 1.5, -2.0],
  gravity = -6.5, // negativo = cae; positivo = flota hacia arriba!
  spinDeg = [180, 240, 120],
  peakScale = 1.0,
}) {
  const span = Math.max(0.05, endT - startT);
  const steps = 4;
  const pTimes = [0];
  const pVals = [startPos];
  const rTimes = [0];
  const rVals = [[0, 0, 0]];

  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const t = startT + f * span;
    if (i === 0 && startT > 0.001) {
      pTimes.push(t);
      pVals.push(startPos);
      rTimes.push(t);
      rVals.push([0, 0, 0]);
    } else if (i > 0) {
      const dt = f * span;
      pTimes.push(t);
      pVals.push([
        startPos[0] + vel[0] * dt,
        startPos[1] + vel[1] * dt + 0.5 * gravity * dt * dt,
        startPos[2] + vel[2] * dt,
      ]);
      rTimes.push(t);
      rVals.push([spinDeg[0] * f, spinDeg[1] * f, spinDeg[2] * f]);
    }
  }
  if (endT < duration - 0.005) {
    pTimes.push(duration);
    pVals.push(pVals[pVals.length - 1]);
    rTimes.push(duration);
    rVals.push(rVals[rVals.length - 1]);
  }

  const sTimes = startT > 0.005
    ? [0, startT, startT + span * 0.14, startT + span * 0.72, endT]
    : [0, span * 0.14, span * 0.72, endT];
  const sVals = startT > 0.005
    ? [0.001, 0.001, peakScale, peakScale * 0.65, 0.001]
    : [peakScale, peakScale, peakScale * 0.65, 0.001];
  if (endT < duration - 0.005) {
    sTimes.push(duration);
    sVals.push(0.001);
  }

  return [
    positionTrack(name, pTimes, pVals),
    rotationTrack(name, rTimes, rVals),
    scaleTrack(name, sTimes, sVals),
  ];
}

/**
 * Genera track de escala para un flash rápido (0 -> peak -> 0.001)
 */
export function flashScaleTrack(name, peakT, endT, duration, peakScale = 1.35) {
  const times = [0, peakT, endT];
  const vals = [peakScale * 0.7, peakScale, 0.001];
  if (endT < duration - 0.005) {
    times.push(duration);
    vals.push(0.001);
  }
  return scaleTrack(name, times, vals);
}

/**
 * Genera tracks de expansión de anillo (crece de startS a endS y se achica a 0.001 al final!)
 */
export function ringExpandTracks(name, startT, endT, duration, startScale = 0.15, endScale = 1.0, fadeY = true) {
  const midT = startT + (endT - startT) * 0.72;
  const preEndT = Math.max(midT + 0.01, endT - 0.02);
  const times = startT > 0.005 ? [0, startT, midT, preEndT, endT] : [0, midT, preEndT, endT];
  const s0 = startT > 0.005 ? [0.001, 0.001, 0.001] : [startScale, 1, startScale];
  const sStart = [startScale, 1, startScale];
  const sMid = [endScale * 0.92, fadeY ? 0.85 : 1, endScale * 0.92];
  const sPreEnd = [endScale, 0.02, endScale];
  const sEnd = [0.001, 0.001, 0.001];
  const vals = startT > 0.005 ? [s0, sStart, sMid, sPreEnd, sEnd] : [sStart, sMid, sPreEnd, sEnd];
  if (endT < duration - 0.005) {
    times.push(duration);
    vals.push([0.001, 0.001, 0.001]);
  }
  return [scaleTrack(name, times, vals)];
}

/**
 * Genera tracks de loop suave sin salto (mismo valor en t=0 y t=duration!)
 * para partículas que suben cíclicamente con fase distinta!
 */
export function loopRiseTracks(name, {
  duration = 0.9,
  phase = 0, // 0..1
  basePos = [0, 0, 0],
  riseY = 0.6,
  driftX = 0,
  driftZ = 0,
  peakScale = 1.0,
}) {
  const samples = 8;
  const times = [];
  const pos = [];
  const scales = [];
  for (let i = 0; i <= samples; i++) {
    const f = i / samples;
    const t = f * duration;
    // En i=samples (f=1), p es idéntico a i=0 (f=0) -> cierre 100% sin salto!
    const p = ((f === 1 ? 0 : f) + phase) % 1.0;
    times.push(t);
    pos.push([
      basePos[0] + driftX * p,
      basePos[1] + riseY * p,
      basePos[2] + driftZ * p,
    ]);
    // Nace suave (0..0.18), se mantiene (0.18..0.72), muere suave (0.72..0.95)
    let sc = peakScale;
    if (p < 0.16) sc = THREE.MathUtils.lerp(0.001, peakScale, p / 0.16);
    else if (p > 0.72) sc = THREE.MathUtils.lerp(peakScale, 0.001, Math.min(1, (p - 0.72) / 0.24));
    scales.push(Math.max(0.001, sc));
  }
  return [positionTrack(name, times, pos), scaleTrack(name, times, scales)];
}

export function finalizeVfx(root, clips) {
  mergeStaticVoxels(root);
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
    }
  });
  return { group: root, animations: clips, joints: [] };
}

/** Une los cubos sin nombre de cada grupo (no los anima ningún track) en una malla por material: menos draw calls en Unity. */
function mergeStaticVoxels(root) {
  const groups = [];
  root.traverse((o) => groups.push(o));
  for (const parent of groups) {
    const byMat = new Map();
    for (const c of parent.children) {
      if (!c.isMesh || c.name || c.children.length) continue;
      if (!byMat.has(c.material)) byMat.set(c.material, []);
      byMat.get(c.material).push(c);
    }
    for (const [mat, list] of byMat) {
      if (list.length < 2) continue;
      const geo = mergeGeometries(list.map((m) => {
        m.updateMatrix();
        return m.geometry.clone().applyMatrix4(m.matrix);
      }));
      parent.remove(...list);
      parent.add(new THREE.Mesh(geo, mat));
    }
  }
}

export { VoxelGrid, positionTrack, rotationTrack, scaleTrack };
