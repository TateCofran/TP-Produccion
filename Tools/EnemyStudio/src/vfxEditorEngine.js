import * as THREE from 'three';
import {
  V,
  addReleaseNode,
  finalizeVfx,
  flashScaleTrack,
  getVfxGlow,
  loopRiseTracks,
  makeVoxelBox,
  makeVoxelCross,
  makeVoxelRing,
  makeZigzagBolt,
  positionTrack,
  ringExpandTracks,
  rotationTrack,
  scaleTrack,
  shardArcTracks,
} from './models/vfxHelpers.js';

/**
 * Generador pseudo-aleatorio determinístico (Mulberry32) para que cada Seed
 * produzca exactamente el mismo patrón en preview y al exportar GLB.
 */
function createRng(seed = 1) {
  let s = (Math.floor(seed) || 1) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function parseHexInt(hexStr, fallback = 0x45b8ff) {
  if (typeof hexStr === 'number') return hexStr;
  if (typeof hexStr === 'string') {
    const clean = hexStr.trim().replace(/^#/, '');
    const parsed = parseInt(clean, 16);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return fallback;
}

function getMat(hexStr, intensity = 1.6, opacity = 1.0) {
  const hex = parseHexInt(hexStr, 0xffffff);
  const key = `VfxEd_${hex.toString(16)}`;
  return getVfxGlow(key, hex, hex, intensity, opacity < 0.999 ? { opacity } : {});
}

/**
 * Definición de tipos de capas soportados por el Editor Visual de VFX.
 */
export const LAYER_TYPES = {
  flash: {
    label: 'Flash',
    icon: '⚡',
    create: (id) => ({
      id,
      type: 'flash',
      name: 'Flash de contacto',
      enabled: true,
      color: '#e8f8ff',
      intensity: 2.8,
      sizeV: 2.8,
      stretchZ: 1.0,
      offsetY: 0.45,
      peakScale: 1.4,
      startT: 0.0,
      peakT: 0.03,
      endT: 0.09,
    }),
  },
  core: {
    label: 'Núcleo',
    icon: '💥',
    create: (id) => ({
      id,
      type: 'core',
      name: 'Núcleo Voxel',
      enabled: true,
      shape: 'cross3d', // 'cube' | 'cross3d' | 'fireball3' | 'implosion' | 'slash'
      color: '#45b8ff',
      color2: '#ff6a1a',
      color3: '#d92418',
      intensity: 2.0,
      sizeV: 2.6,
      offsetY: 0.45,
      peakScale: 1.5,
      spinDeg: 180,
      startT: 0.0,
      peakT: 0.09,
      endT: 0.24,
    }),
  },
  shards: {
    label: 'Esquirlas',
    icon: '✦',
    create: (id) => ({
      id,
      type: 'shards',
      name: 'Esquirlas',
      enabled: true,
      count: 10,
      color: '#45b8ff',
      color2: '#9aa6b8',
      intensity: 1.4,
      voxelSize: 1.15,
      stretchZ: 1.4,
      direction: 'reboundZ', // 'reboundZ' | 'pierceZ' | 'radial' | 'upward'
      speed: 1.4,
      spread: 0.9,
      gravity: -7.5, // negativo cae, positivo flota (anti-gravedad)
      offsetY: 0.45,
      startT: 0.03,
      endT: 0.45,
      seed: 17,
    }),
  },
  ring: {
    label: 'Onda / Anillo',
    icon: '◎',
    create: (id) => ({
      id,
      type: 'ring',
      name: 'Onda expansiva',
      enabled: true,
      plane: 'XZ', // 'XZ' | 'XY'
      color: '#45b8ff',
      intensity: 1.8,
      radius: 0.75,
      count: 12,
      voxelSize: 1.3,
      offsetY: 0.05,
      startScale: 0.16,
      endScale: 1.0,
      startT: 0.04,
      endT: 0.36,
      pulse: false,
      spinDeg: 0,
    }),
  },
  smoke: {
    label: 'Humo / Cráter',
    icon: '☁',
    create: (id) => ({
      id,
      type: 'smoke',
      name: 'Humo residual',
      enabled: true,
      mode: 'rising', // 'rising' | 'crater'
      color: '#4c5362',
      intensity: 0.25,
      count: 5,
      voxelSize: 2.2,
      radius: 0.35,
      riseY: 0.85,
      offsetY: 0.12,
      startT: 0.14,
      endT: 0.6,
      seed: 31,
    }),
  },
  lightning: {
    label: 'Rayos Zigzag',
    icon: '⚡',
    create: (id) => ({
      id,
      type: 'lightning',
      name: 'Rayos Zigzag',
      enabled: true,
      mode: 'radial', // 'radial' | 'beamZ'
      color: '#55f0ff',
      intensity: 2.4,
      count: 4,
      lengthV: 7,
      offsetY: 0.45,
      flicker: true,
      startT: 0.0,
      endT: 0.34,
      seed: 9,
    }),
  },
  loopParticles: {
    label: 'Partículas Loop',
    icon: '🔁',
    create: (id) => ({
      id,
      type: 'loopParticles',
      name: 'Partículas Loop',
      enabled: true,
      shape: 'flame', // 'flame' | 'cross' | 'arrow' | 'spark' | 'spiral' | 'beamZ'
      color: '#ff6a1a',
      color2: '#ffd23f',
      intensity: 2.0,
      count: 6,
      footprintV: 7.0,
      riseY: 0.65,
      voxelSize: 1.3,
      offsetY: 0.08,
      seed: 23,
    }),
  },
  dome: {
    label: 'Cúpula / Escudo',
    icon: '🛡',
    create: (id) => ({
      id,
      type: 'dome',
      name: 'Cúpula Voxel',
      enabled: true,
      mode: 'loop', // 'loop' | 'buildUp' | 'break' | 'pulseOut'
      color: '#45d4ff',
      intensity: 1.6,
      radius: 0.72,
      height: 1.15,
      rings: 3,
      segments: 8,
      opacity: 0.78,
      startT: 0.0,
      endT: 0.75,
    }),
  },
};

export function createDefaultLayer(type, id = null) {
  const def = LAYER_TYPES[type] || LAYER_TYPES.flash;
  const uid = id || `${type}_${Math.random().toString(36).slice(2, 7)}`;
  return def.create(uid);
}

export function cloneSpec(spec) {
  return JSON.parse(JSON.stringify(spec));
}

/**
 * Compila un objeto spec JSON del Editor Visual en un modelo Three.js + AnimationClips
 * 100% compatible con GLTFExporter y con el sistema de Unity (V = 0.062, Release node, Play/Loop).
 */
export function buildVfxFromSpec(spec) {
  const root = new THREE.Group();
  root.name = (spec.name || 'CustomVfx').replace(/[^a-zA-Z0-9_\-]/g, '') || 'CustomVfx';

  const duration = clamp(Number(spec.duration) || 0.6, 0.15, 5.0);
  const clipType = spec.clipType === 'Loop' ? 'Loop' : 'Play';
  const isLoop = clipType === 'Loop';
  const tracks = [];

  if (spec.useRelease && !isLoop) {
    const relT = clamp(Number(spec.releaseTime) || 0.05, 0.005, duration - 0.02);
    tracks.push(addReleaseNode(root, relT, duration));
  }

  const layers = Array.isArray(spec.layers) ? spec.layers : [];
  layers.forEach((layer, idx) => {
    if (!layer || layer.enabled === false) return;
    const prefix = `L${idx}_${layer.type}`;
    const startT = clamp(Number(layer.startT ?? 0), 0, duration - 0.02);
    const endT = clamp(Number(layer.endT ?? duration), startT + 0.02, duration);
    const peakT = clamp(Number(layer.peakT ?? (startT + (endT - startT) * 0.35)), startT + 0.005, endT - 0.005);

    // ------------------------------------------------------------------
    // 1. FLASH DE CONTACTO
    // ------------------------------------------------------------------
    if (layer.type === 'flash') {
      const szV = clamp(Number(layer.sizeV) || 2.8, 0.4, 16);
      const stZ = clamp(Number(layer.stretchZ) || 1.0, 0.2, 10);
      const mat = getMat(layer.color, Number(layer.intensity) || 2.8);
      const g = new THREE.Group();
      g.name = `${prefix}_Flash`;
      g.position.set(0, Number(layer.offsetY) || 0, 0);
      g.add(makeVoxelBox(`${prefix}_Box`, szV, szV, szV * stZ, mat));
      const inner = makeVoxelBox(`${prefix}_Core`, szV * 0.62, szV * 0.62, szV * stZ * 0.62, getMat('#ffffff', 3.0));
      inner.rotation.set(Math.PI / 4, Math.PI / 4, 0);
      g.add(inner);
      root.add(g);

      if (isLoop) {
        const p = Number(layer.peakScale) || 1.25;
        tracks.push(scaleTrack(g.name, [0, duration * 0.5, duration], [0.75, p, 0.75]));
      } else if (startT <= 0.005) {
        tracks.push(flashScaleTrack(g.name, peakT, endT, duration, Number(layer.peakScale) || 1.4));
      } else {
        const tArr = [0, startT, peakT, endT];
        const vArr = [0.001, 0.001, Number(layer.peakScale) || 1.4, 0.001];
        if (endT < duration - 0.005) {
          tArr.push(duration);
          vArr.push(0.001);
        }
        tracks.push(scaleTrack(g.name, tArr, vArr));
      }
      return;
    }

    // ------------------------------------------------------------------
    // 2. NÚCLEO (cube | cross3d | fireball3 | implosion | slash)
    // ------------------------------------------------------------------
    if (layer.type === 'core') {
      const shape = layer.shape || 'cross3d';
      const szV = clamp(Number(layer.sizeV) || 2.6, 0.5, 16);
      const mat1 = getMat(layer.color, Number(layer.intensity) || 2.0);
      const mat2 = getMat(layer.color2 || '#ff6a1a', (Number(layer.intensity) || 2.0) * 0.9);
      const mat3 = getMat(layer.color3 || '#d92418', (Number(layer.intensity) || 2.0) * 0.8);
      const y0 = Number(layer.offsetY) || 0;
      const pk = Number(layer.peakScale) || 1.5;

      if (shape === 'slash') {
        const widthV = Math.max(4, szV * 4.2);
        const topHalf = new THREE.Group();
        topHalf.name = `${prefix}_SlashTop`;
        topHalf.position.set(0, y0, 0);
        topHalf.add(makeVoxelBox(`${prefix}_ST`, widthV, 0.9, 0.9, mat1));
        const botHalf = new THREE.Group();
        botHalf.name = `${prefix}_SlashBot`;
        botHalf.position.set(0, y0, 0);
        botHalf.add(makeVoxelBox(`${prefix}_SB`, widthV, 0.9, 0.9, mat2));
        root.add(topHalf, botHalf);

        const split = szV * 0.9 * V;
        const times = [0, startT > 0.005 ? startT : 0.005, peakT, endT];
        if (endT < duration - 0.005) times.push(duration);
        const makePos = (dir) => {
          const arr = [[0, y0, 0], [0, y0, 0], [0, y0 + dir * split * 0.45, 0], [0, y0 + dir * split, 0]];
          if (times.length > 4) arr.push([0, y0 + dir * split, 0]);
          return arr;
        };
        const scArr = [[0.001, 0.001, 0.001], [pk, 1.2, 1.2], [pk * 1.15, 0.7, 0.7], [0.001, 0.001, 0.001]];
        if (times.length > 4) scArr.push([0.001, 0.001, 0.001]);

        tracks.push(
          positionTrack(topHalf.name, times, makePos(1)),
          positionTrack(botHalf.name, times, makePos(-1)),
          scaleTrack(topHalf.name, times, scArr),
          scaleTrack(botHalf.name, times, scArr)
        );
        return;
      }

      if (shape === 'fireball3') {
        const layersFb = [
          { suf: 'Inner', s: szV * 0.95, mat: mat1, tOff: 0 },
          { suf: 'Mid', s: szV * 1.45, mat: mat2, tOff: 0.025 },
          { suf: 'Outer', s: szV * 1.95, mat: mat3, tOff: 0.05 },
        ];
        layersFb.forEach((fb, k) => {
          const g = new THREE.Group();
          g.name = `${prefix}_${fb.suf}`;
          g.position.set(0, y0, 0);
          g.add(makeVoxelCross(`${prefix}_C${k}`, fb.s, fb.s * 0.45, fb.mat, '3d'));
          root.add(g);
          const sT = clamp(startT + fb.tOff, 0, endT - 0.03);
          const pT = clamp(peakT + fb.tOff * 0.5, sT + 0.01, endT - 0.01);
          const tArr = sT > 0.005 ? [0, sT, pT, endT] : [0, pT, endT];
          const vArr = sT > 0.005 ? [0.001, 0.35, pk, 0.001] : [0.45, pk, 0.001];
          if (endT < duration - 0.005) {
            tArr.push(duration);
            vArr.push(0.001);
          }
          tracks.push(scaleTrack(g.name, tArr, vArr));
          const spin = Number(layer.spinDeg) || 0;
          if (spin !== 0) {
            tracks.push(rotationTrack(g.name, [0, duration], [[0, 0, 0], [spin * 0.3, spin * (k % 2 ? -1 : 1), 0]]));
          }
        });
        return;
      }

      const g = new THREE.Group();
      g.name = `${prefix}_Core`;
      g.position.set(0, y0, 0);
      if (shape === 'cube' || shape === 'implosion') {
        g.add(makeVoxelBox(`${prefix}_Cube`, szV, szV, szV, mat1));
      } else {
        g.add(makeVoxelCross(`${prefix}_Cross`, szV * 1.5, szV * 0.55, mat1, '3d'));
      }
      root.add(g);

      if (isLoop) {
        tracks.push(scaleTrack(g.name, [0, duration * 0.5, duration], [0.85, pk, 0.85]));
      } else if (shape === 'implosion') {
        const impT = clamp(startT + (endT - startT) * 0.38, startT + 0.01, endT - 0.02);
        const burstT = clamp(startT + (endT - startT) * 0.62, impT + 0.01, endT - 0.01);
        const tArr = [0, impT, burstT, endT];
        const vArr = [1.0, 0.25, pk * 1.35, 0.001];
        if (endT < duration - 0.005) {
          tArr.push(duration);
          vArr.push(0.001);
        }
        tracks.push(scaleTrack(g.name, tArr, vArr));
      } else {
        const tArr = startT > 0.005 ? [0, startT, peakT, endT] : [0, peakT, endT];
        const vArr = startT > 0.005 ? [0.001, 0.3, pk, 0.001] : [0.5, pk, 0.001];
        if (endT < duration - 0.005) {
          tArr.push(duration);
          vArr.push(0.001);
        }
        tracks.push(scaleTrack(g.name, tArr, vArr));
      }
      const spin = Number(layer.spinDeg) || 0;
      if (spin !== 0) {
        tracks.push(rotationTrack(g.name, [0, duration], [[0, 0, 0], [0, spin, spin * 0.5]]));
      }
      return;
    }

    // ------------------------------------------------------------------
    // 3. ESQUIRLAS / BRASAS / ESCOMBROS (con gravedad o anti-gravedad!)
    // ------------------------------------------------------------------
    if (layer.type === 'shards') {
      const count = clamp(Math.round(Number(layer.count) || 10), 1, 24);
      const rng = createRng(Number(layer.seed) || 17);
      const mat1 = getMat(layer.color, Number(layer.intensity) || 1.4);
      const mat2 = getMat(layer.color2 || '#9aa6b8', (Number(layer.intensity) || 1.4) * 0.55);
      const vsV = clamp(Number(layer.voxelSize) || 1.15, 0.35, 4.5);
      const stZ = clamp(Number(layer.stretchZ) || 1.2, 0.4, 5.0);
      const dirMode = layer.direction || 'reboundZ';
      const spd = clamp(Number(layer.speed) || 1.4, 0.1, 8.0);
      const spread = clamp(Number(layer.spread) || 0.9, 0.05, 3.0);
      const grav = clamp(Number(layer.gravity ?? -7.5), -20, 12);
      const y0 = Number(layer.offsetY) || 0;

      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.45;
        const mag = spd * (0.65 + rng() * 0.65);
        let vx = 0;
        let vy = 0;
        let vz = 0;

        if (dirMode === 'reboundZ') {
          vx = Math.cos(ang) * mag * spread * 0.8;
          vy = Math.abs(Math.sin(ang)) * mag * 0.85 + 0.35 * mag;
          vz = -mag * (0.65 + rng() * 0.55);
        } else if (dirMode === 'pierceZ') {
          vx = Math.cos(ang) * mag * spread * 0.45;
          vy = Math.sin(ang) * mag * spread * 0.45 + 0.15;
          vz = mag * (0.95 + rng() * 0.65);
        } else if (dirMode === 'upward') {
          vx = Math.cos(ang) * mag * spread * 0.55;
          vy = mag * (0.9 + rng() * 0.6);
          vz = Math.sin(ang) * mag * spread * 0.55;
        } else {
          // radial 360
          vx = Math.cos(ang) * mag * spread;
          vy = mag * (0.55 + rng() * 0.75);
          vz = Math.sin(ang) * mag * spread;
        }

        const shard = new THREE.Group();
        shard.name = `${prefix}_S${i}`;
        shard.position.set(0, y0, 0);
        const useMat = i % 3 === 2 ? mat2 : mat1;
        shard.add(makeVoxelBox(`${prefix}_SB${i}`, vsV, vsV, vsV * stZ, useMat));
        root.add(shard);

        const jitterStart = clamp(startT + rng() * 0.035, 0, endT - 0.04);
        tracks.push(
          ...shardArcTracks(shard.name, {
            startT: jitterStart,
            endT,
            duration,
            startPos: [(rng() - 0.5) * 0.08, y0 + (rng() - 0.5) * 0.08, (rng() - 0.5) * 0.08],
            vel: [vx, vy, vz],
            gravity: grav,
            floorY: grav < 0 ? 0.03 : -10,
            spinDeg: [(rng() - 0.5) * 720, (rng() - 0.5) * 720, (rng() - 0.5) * 540],
            peakScale: 0.75 + rng() * 0.5,
          })
        );
      }
      return;
    }

    // ------------------------------------------------------------------
    // 4. ONDA / ANILLO (XZ en piso o XY vertical)
    // ------------------------------------------------------------------
    if (layer.type === 'ring') {
      const r = clamp(Number(layer.radius) || 0.75, 0.15, 8.0);
      const cnt = clamp(Math.round(Number(layer.count) || 12), 4, 36);
      const vsV = clamp(Number(layer.voxelSize) || 1.3, 0.4, 5.0);
      const mat = getMat(layer.color, Number(layer.intensity) || 1.8);
      const plane = layer.plane === 'XY' ? 'xy' : 'xz';
      const ring = makeVoxelRing(`${prefix}_Ring`, cnt, r, vsV, mat, plane, plane === 'xz' ? Math.max(0.6, vsV * 0.55) : vsV);
      ring.position.set(0, Number(layer.offsetY) || 0, 0);
      root.add(ring);

      const s0 = clamp(Number(layer.startScale) || 0.16, 0.02, 2.0);
      const s1 = clamp(Number(layer.endScale) || 1.0, 0.05, 3.0);

      if (isLoop || layer.pulse) {
        tracks.push(scaleTrack(ring.name, [0, duration * 0.5, duration], [s0, s1, s0]));
      } else {
        tracks.push(...ringExpandTracks(ring.name, startT, endT, duration, s0, s1, plane === 'xz'));
      }
      const spin = Number(layer.spinDeg) || 0;
      if (spin !== 0) {
        const endRot = plane === 'xy' ? [0, 0, spin] : [0, spin, 0];
        tracks.push(rotationTrack(ring.name, [0, duration], [[0, 0, 0], endRot]));
      }
      return;
    }

    // ------------------------------------------------------------------
    // 5. HUMO / CRÁTER / RESIDUO
    // ------------------------------------------------------------------
    if (layer.type === 'smoke') {
      const mode = layer.mode === 'crater' ? 'crater' : 'rising';
      const mat = getMat(layer.color, Number(layer.intensity) || 0.25);
      const vsV = clamp(Number(layer.voxelSize) || 2.2, 0.5, 6.0);
      const rad = clamp(Number(layer.radius) || 0.35, 0.05, 4.0);
      const y0 = Number(layer.offsetY) || 0.04;

      if (mode === 'crater') {
        const crater = new THREE.Group();
        crater.name = `${prefix}_Crater`;
        crater.position.set(0, Math.max(0.01, y0), 0);
        const cnt = clamp(Math.round(Number(layer.count) || 8), 3, 20);
        const centerV = (rad * 1.15) / V;
        crater.add(makeVoxelBox(`${prefix}_Center`, centerV, 0.35, centerV, mat));
        for (let i = 0; i < cnt; i++) {
          const a = (i / cnt) * Math.PI * 2;
          const b = makeVoxelBox(`${prefix}_Rim${i}`, vsV, 0.45, vsV, mat);
          b.position.set(Math.cos(a) * rad * 0.78, 0.01, Math.sin(a) * rad * 0.78);
          crater.add(b);
        }
        root.add(crater);
        if (isLoop) {
          tracks.push(scaleTrack(crater.name, [0, duration * 0.5, duration], [0.95, 1.04, 0.95]));
        } else {
          const midT = startT + (endT - startT) * 0.72;
          const tArr = startT > 0.005 ? [0, startT, startT + 0.04, midT, endT] : [0, 0.04, midT, endT];
          const vArr = startT > 0.005 ? [0.001, 0.001, 1.0, 0.92, 0.001] : [0.001, 1.0, 0.92, 0.001];
          if (endT < duration - 0.005) {
            tArr.push(duration);
            vArr.push(0.001);
          }
          tracks.push(scaleTrack(crater.name, tArr, vArr));
        }
        return;
      }

      const cnt = clamp(Math.round(Number(layer.count) || 5), 1, 16);
      const riseY = clamp(Number(layer.riseY) || 0.85, 0.1, 4.0);
      const rng = createRng(Number(layer.seed) || 31);
      for (let i = 0; i < cnt; i++) {
        const a = (i / cnt) * Math.PI * 2 + rng() * 0.6;
        const d = rad * (0.2 + rng() * 0.8);
        const px = Math.cos(a) * d;
        const pz = Math.sin(a) * d;
        const puff = new THREE.Group();
        puff.name = `${prefix}_Smk${i}`;
        puff.position.set(px, y0, pz);
        const sV = vsV * (0.75 + rng() * 0.55);
        puff.add(makeVoxelBox(`${prefix}_SmkB${i}`, sV, sV, sV, mat));
        root.add(puff);

        if (isLoop) {
          tracks.push(
            ...loopRiseTracks(puff.name, {
              duration,
              phase: i / cnt,
              basePos: [px, y0, pz],
              riseY,
              driftX: (rng() - 0.5) * 0.25,
              driftZ: (rng() - 0.5) * 0.25,
              peakScale: 1.0,
            })
          );
        } else {
          const sT = clamp(startT + rng() * 0.08, 0, endT - 0.06);
          const mT = sT + (endT - sT) * 0.45;
          const tArr = sT > 0.005 ? [0, sT, mT, endT] : [0, mT, endT];
          const pArr = sT > 0.005
            ? [[px, y0, pz], [px, y0, pz], [px * 1.15, y0 + riseY * 0.55, pz * 1.15], [px * 1.3, y0 + riseY, pz * 1.3]]
            : [[px, y0, pz], [px * 1.15, y0 + riseY * 0.55, pz * 1.15], [px * 1.3, y0 + riseY, pz * 1.3]];
          const scArr = sT > 0.005 ? [0.001, 0.001, 1.15, 0.001] : [0.4, 1.15, 0.001];
          if (endT < duration - 0.005) {
            tArr.push(duration);
            pArr.push(pArr[pArr.length - 1]);
            scArr.push(0.001);
          }
          tracks.push(
            positionTrack(puff.name, tArr, pArr),
            rotationTrack(puff.name, [0, duration], [[0, 0, 0], [90, 140 * (i % 2 ? 1 : -1), 60]]),
            scaleTrack(puff.name, tArr, scArr)
          );
        }
      }
      return;
    }

    // ------------------------------------------------------------------
    // 6. RAYOS ZIGZAG (radial o beamZ 0 -> +1.0m)
    // ------------------------------------------------------------------
    if (layer.type === 'lightning') {
      const cnt = clamp(Math.round(Number(layer.count) || 4), 1, 8);
      const lenV = clamp(Math.round(Number(layer.lengthV) || 7), 3, 20);
      const mat = getMat(layer.color, Number(layer.intensity) || 2.4);
      const y0 = Number(layer.offsetY) || 0.45;
      const rng = createRng(Number(layer.seed) || 9);

      for (let i = 0; i < cnt; i++) {
        let dir;
        if (layer.mode === 'beamZ') {
          dir = new THREE.Vector3((rng() - 0.5) * 0.08, (rng() - 0.5) * 0.08, 1).normalize();
        } else {
          const a = (i / cnt) * Math.PI * 2 + (rng() - 0.5) * 0.5;
          dir = new THREE.Vector3(Math.cos(a), (rng() - 0.35) * 0.9, Math.sin(a)).normalize();
        }
        const segs = Math.max(4, Math.min(9, Math.round(lenV * 0.85)));
        const stepV = layer.mode === 'beamZ' ? (1.0 / (segs * V)) : (lenV / segs);
        const bolt = makeZigzagBolt(`${prefix}_Bolt${i}`, segs, stepV, 0.72, mat, i + (Number(layer.seed) || 1));
        bolt.position.set(0, y0, 0);
        bolt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
        root.add(bolt);

        if (isLoop) {
          const ph = i / cnt;
          const tArr = [];
          const vArr = [];
          for (let k = 0; k <= 8; k++) {
            const f = k / 8;
            tArr.push(f * duration);
            const p = ((f === 1 ? 0 : f) + ph) % 1;
            vArr.push(layer.flicker ? (p < 0.35 || (p > 0.55 && p < 0.78) ? 1.0 : 0.001) : 1.0);
          }
          tracks.push(scaleTrack(bolt.name, tArr, vArr));
        } else if (layer.flicker) {
          const span = endT - startT;
          const tArr = [
            0,
            Math.max(0.004, startT),
            startT + span * 0.22,
            startT + span * 0.38,
            startT + span * 0.62,
            startT + span * 0.78,
            endT,
          ];
          const vArr = [startT > 0.005 ? 0.001 : 1.0, 1.0, 1.0, 0.001, 1.0, 0.001, 0.001];
          if (endT < duration - 0.005) {
            tArr.push(duration);
            vArr.push(0.001);
          }
          tracks.push(scaleTrack(bolt.name, tArr, vArr));
        } else {
          const tArr = startT > 0.005 ? [0, startT, startT + 0.02, endT] : [0, endT - 0.02, endT];
          const vArr = startT > 0.005 ? [0.001, 0.001, 1.0, 0.001] : [1.0, 1.0, 0.001];
          if (endT < duration - 0.005) {
            tArr.push(duration);
            vArr.push(0.001);
          }
          tracks.push(scaleTrack(bolt.name, tArr, vArr));
        }
      }
      return;
    }

    // ------------------------------------------------------------------
    // 7. PARTÍCULAS LOOP (sin salto en t=0 y t=duration!)
    // ------------------------------------------------------------------
    if (layer.type === 'loopParticles') {
      const cnt = clamp(Math.round(Number(layer.count) || 6), 2, 14);
      const shape = layer.shape || 'flame';
      const fp = clamp(Number(layer.footprintV) || 7.0, 2, 18) * V * 0.5;
      const riseY = clamp(Number(layer.riseY) || 0.65, 0.15, 3.0);
      const vsV = clamp(Number(layer.voxelSize) || 1.3, 0.4, 3.5);
      const y0 = Number(layer.offsetY) || 0.08;
      const mat1 = getMat(layer.color, Number(layer.intensity) || 2.0);
      const mat2 = getMat(layer.color2 || '#ffd23f', (Number(layer.intensity) || 2.0) * 1.15);
      const rng = createRng(Number(layer.seed) || 23);

      for (let i = 0; i < cnt; i++) {
        const pGroup = new THREE.Group();
        pGroup.name = `${prefix}_LP${i}`;
        const a = (i / cnt) * Math.PI * 2 + rng() * 0.4;
        const rad = fp * (0.45 + rng() * 0.55);
        let basePos = [Math.cos(a) * rad, y0, Math.sin(a) * rad];
        const useMat = i % 2 === 0 ? mat1 : mat2;

        if (shape === 'cross') {
          pGroup.add(makeVoxelBox(`${prefix}_H${i}`, vsV * 2.1, vsV * 0.65, vsV * 0.65, useMat));
          pGroup.add(makeVoxelBox(`${prefix}_V${i}`, vsV * 0.65, vsV * 2.1, vsV * 0.65, useMat));
        } else if (shape === 'arrow') {
          const stem = makeVoxelBox(`${prefix}_ASt${i}`, vsV * 0.65, vsV * 1.5, vsV * 0.65, useMat);
          const tip = makeVoxelBox(`${prefix}_ATp${i}`, vsV * 1.65, vsV * 0.65, vsV * 0.65, mat2);
          tip.position.y = vsV * 0.85 * V;
          pGroup.add(stem, tip);
        } else if (shape === 'flame') {
          const base = makeVoxelBox(`${prefix}_FB${i}`, vsV, vsV * 1.45, vsV, mat1);
          const top = makeVoxelBox(`${prefix}_FT${i}`, vsV * 0.62, vsV * 0.9, vsV * 0.62, mat2);
          top.position.y = vsV * 0.95 * V;
          pGroup.add(base, top);
        } else if (shape === 'beamZ') {
          pGroup.add(makeVoxelBox(`${prefix}_BZ${i}`, vsV * 0.9, vsV * 0.9, vsV * 1.5, useMat));
          basePos = [(rng() - 0.5) * fp * 0.5, y0 + (rng() - 0.5) * fp * 0.5, 0];
        } else {
          pGroup.add(makeVoxelBox(`${prefix}_Sp${i}`, vsV, vsV, vsV, useMat));
        }
        root.add(pGroup);

        if (shape === 'beamZ') {
          // Viaja desde z=0 hasta z=+1.0 (estirable en Unity!)
          const samples = 8;
          const times = [];
          const pos = [];
          const sc = [];
          const phase = i / cnt;
          for (let k = 0; k <= samples; k++) {
            const f = k / samples;
            times.push(f * duration);
            const p = isLoop ? (((f === 1 ? 0 : f) + phase) % 1) : clamp((f - phase * 0.35) / 0.65, 0, 1);
            pos.push([basePos[0] * Math.sin(p * Math.PI), basePos[1] * Math.sin(p * Math.PI), p]);
            let sVal = 1.0;
            if (!isLoop && (f < phase * 0.35 || k === samples)) sVal = 0.001;
            else if (p < 0.14) sVal = THREE.MathUtils.lerp(0.001, 1, p / 0.14);
            else if (p > 0.82) sVal = THREE.MathUtils.lerp(1, 0.001, (p - 0.82) / 0.18);
            sc.push(Math.max(0.001, sVal));
          }
          tracks.push(positionTrack(pGroup.name, times, pos), scaleTrack(pGroup.name, times, sc));
        } else if (shape === 'spiral') {
          const samples = 10;
          const times = [];
          const pos = [];
          const sc = [];
          const phase = i / cnt;
          for (let k = 0; k <= samples; k++) {
            const f = k / samples;
            times.push(f * duration);
            const p = isLoop ? (((f === 1 ? 0 : f) + phase) % 1) : clamp((f - phase * 0.25) / 0.75, 0, 1);
            const angS = a + p * Math.PI * 2;
            pos.push([Math.cos(angS) * rad, y0 + riseY * p, Math.sin(angS) * rad]);
            let sVal = 1.0;
            if (!isLoop && (f < phase * 0.25 || k === samples)) sVal = 0.001;
            else if (p < 0.16) sVal = THREE.MathUtils.lerp(0.001, 1, p / 0.16);
            else if (p > 0.78) sVal = THREE.MathUtils.lerp(1, 0.001, (p - 0.78) / 0.22);
            sc.push(Math.max(0.001, sVal));
          }
          tracks.push(positionTrack(pGroup.name, times, pos), scaleTrack(pGroup.name, times, sc));
        } else if (!isLoop) {
          const sT = clamp(startT + (i / cnt) * (endT - startT) * 0.35, 0, endT - 0.08);
          const mT = sT + (endT - sT) * 0.55;
          const tArr = sT > 0.005 ? [0, sT, sT + 0.04, mT, endT] : [0, 0.04, mT, endT];
          const pArr = sT > 0.005
            ? [basePos, basePos, [basePos[0], basePos[1] + riseY * 0.1, basePos[2]], [basePos[0], basePos[1] + riseY * 0.65, basePos[2]], [basePos[0], basePos[1] + riseY, basePos[2]]]
            : [basePos, [basePos[0], basePos[1] + riseY * 0.1, basePos[2]], [basePos[0], basePos[1] + riseY * 0.65, basePos[2]], [basePos[0], basePos[1] + riseY, basePos[2]]];
          const scArr = sT > 0.005 ? [0.001, 0.001, 1.0, 0.9, 0.001] : [0.001, 1.0, 0.9, 0.001];
          if (endT < duration - 0.005) {
            tArr.push(duration);
            pArr.push(pArr[pArr.length - 1]);
            scArr.push(0.001);
          }
          tracks.push(positionTrack(pGroup.name, tArr, pArr), scaleTrack(pGroup.name, tArr, scArr));
        } else {
          tracks.push(
            ...loopRiseTracks(pGroup.name, {
              duration,
              phase: i / cnt,
              basePos,
              riseY,
              driftX: (rng() - 0.5) * 0.14,
              driftZ: (rng() - 0.5) * 0.14,
              peakScale: 1.0,
            })
          );
        }
      }
      return;
    }

    // ------------------------------------------------------------------
    // 8. CÚPULA / ESCUDO VOXEL (loop | buildUp | break | pulseOut)
    // ------------------------------------------------------------------
    if (layer.type === 'dome') {
      const r = clamp(Number(layer.radius) || 0.72, 0.2, 7.0);
      const h = clamp(Number(layer.height) || 1.15, 0.3, 6.0);
      const ringCount = clamp(Math.round(Number(layer.rings) || 3), 2, 5);
      const segs = clamp(Math.round(Number(layer.segments) || 8), 6, 16);
      const op = clamp(Number(layer.opacity ?? 0.78), 0.15, 1.0);
      const mat = getMat(layer.color, Number(layer.intensity) || 1.6, op);
      const mode = layer.mode || 'loop';

      const domeGroup = new THREE.Group();
      domeGroup.name = `${prefix}_Dome`;
      root.add(domeGroup);

      for (let ri = 0; ri < ringCount; ri++) {
        const frac = (ri + 0.35) / ringCount;
        const rr = r * Math.cos(frac * Math.PI * 0.44);
        const ry = frac * h;
        const ringNode = makeVoxelRing(`${prefix}_DR${ri}`, segs, Math.max(0.12, rr), 1.25, mat, 'xz', 1.25);
        ringNode.position.y = ry;
        ringNode.rotation.y = (ri % 2) * (Math.PI / segs);
        domeGroup.add(ringNode);

        if (mode === 'buildUp' && !isLoop) {
          const rStart = startT + (ri / ringCount) * (endT - startT) * 0.55;
          const rFull = Math.min(endT - 0.04, rStart + 0.12);
          const tArr = rStart > 0.005 ? [0, rStart, rFull, endT - 0.03, endT] : [0, rFull, endT - 0.03, endT];
          const vArr = rStart > 0.005 ? [0.001, 0.001, 1.0, 1.0, 0.001] : [0.001, 1.0, 1.0, 0.001];
          if (endT < duration - 0.005) {
            tArr.push(duration);
            vArr.push(0.001);
          }
          tracks.push(scaleTrack(ringNode.name, tArr, vArr));
        } else if (mode === 'break' && !isLoop) {
          const mid = startT + (endT - startT) * 0.5;
          const tArr = [0, startT > 0.005 ? startT : 0.005, mid, endT];
          const vArr = [1.0, 1.0, 1.55, 0.001];
          if (endT < duration - 0.005) {
            tArr.push(duration);
            vArr.push(0.001);
          }
          tracks.push(
            scaleTrack(ringNode.name, tArr, vArr),
            positionTrack(ringNode.name, [0, endT], [[0, ry, 0], [0, ry + 0.25 * (ri + 1), 0]])
          );
        }
      }

      if (mode === 'pulseOut' && !isLoop) {
        tracks.push(...ringExpandTracks(domeGroup.name, startT, endT, duration, 0.08, 1.0, false));
      } else if (mode === 'loop' || isLoop) {
        tracks.push(
          rotationTrack(domeGroup.name, [0, duration], [[0, 0, 0], [0, 360, 0]]),
          scaleTrack(domeGroup.name, [0, duration * 0.5, duration], [0.96, 1.04, 0.96])
        );
      }
    }
  });

  const clip = new THREE.AnimationClip(clipType, duration, tracks);
  return finalizeVfx(root, [clip]);
}

/**
 * Plantillas listas para clonar, editar o usar como base en el Editor Visual de VFX.
 */
export const BUILTIN_VFX_TEMPLATES = [
  {
    id: 'Blank',
    label: '✨ Nuevo Vacío',
    spec: {
      name: 'CustomImpact',
      category: 'Impacts',
      clipType: 'Play',
      duration: 0.55,
      useRelease: true,
      releaseTime: 0.05,
      layers: [],
    },
  },
  {
    id: 'BasicImpact',
    label: 'Basic — Chispazo Azul',
    spec: {
      name: 'BasicImpact',
      category: 'Impacts',
      clipType: 'Play',
      duration: 0.45,
      useRelease: true,
      releaseTime: 0.03,
      layers: [
        { id: 'f1', type: 'flash', name: 'Flash azul-blanco', enabled: true, color: '#d4f2ff', intensity: 2.8, sizeV: 2.6, stretchZ: 1.0, offsetY: 0.45, peakScale: 1.35, startT: 0, peakT: 0.025, endT: 0.07 },
        { id: 'c1', type: 'core', name: 'Cruz 3D #45b8ff', enabled: true, shape: 'cross3d', color: '#45b8ff', color2: '#d4f2ff', color3: '#1b6ec2', intensity: 2.2, sizeV: 2.2, offsetY: 0.45, peakScale: 1.45, spinDeg: 90, startT: 0, peakT: 0.06, endT: 0.16 },
        { id: 's1', type: 'shards', name: 'Esquirlas rebote -Z', enabled: true, count: 8, color: '#45b8ff', color2: '#9aa6b8', intensity: 1.5, voxelSize: 1.0, stretchZ: 1.3, direction: 'reboundZ', speed: 1.6, spread: 0.95, gravity: -8.5, offsetY: 0.45, startT: 0.02, endT: 0.42, seed: 11 },
        { id: 's2', type: 'shards', name: 'Chispas amarillas', enabled: true, count: 3, color: '#ffd23f', color2: '#ffffff', intensity: 2.3, voxelSize: 0.75, stretchZ: 1.6, direction: 'reboundZ', speed: 2.0, spread: 1.1, gravity: -6.0, offsetY: 0.45, startT: 0.01, endT: 0.3, seed: 42 },
        { id: 'r1', type: 'ring', name: 'Onda chica 8v', enabled: true, plane: 'XZ', color: '#45b8ff', intensity: 1.8, radius: 0.55, count: 8, voxelSize: 1.0, offsetY: 0.04, startScale: 0.18, endScale: 1.0, startT: 0.04, endT: 0.32, pulse: false, spinDeg: 0 },
      ],
    },
  },
  {
    id: 'SniperImpact',
    label: 'Sniper — Perforación +Z',
    spec: {
      name: 'SniperImpact',
      category: 'Impacts',
      clipType: 'Play',
      duration: 0.4,
      useRelease: true,
      releaseTime: 0.02,
      layers: [
        { id: 'f1', type: 'flash', name: 'Flash fino en Z', enabled: true, color: '#e6fbff', intensity: 3.0, sizeV: 1.5, stretchZ: 5.0, offsetY: 0.55, peakScale: 1.35, startT: 0, peakT: 0.025, endT: 0.08 },
        { id: 'r1', type: 'ring', name: 'Anillo vertical XY', enabled: true, plane: 'XY', color: '#45d4ff', intensity: 2.2, radius: 0.55, count: 12, voxelSize: 0.9, offsetY: 0.55, startScale: 0.15, endScale: 1.05, startT: 0.01, endT: 0.32, pulse: false, spinDeg: 45 },
        { id: 's1', type: 'shards', name: 'Esquirlas perforando +Z', enabled: true, count: 7, color: '#45d4ff', color2: '#ffffff', intensity: 1.9, voxelSize: 0.85, stretchZ: 3.2, direction: 'pierceZ', speed: 2.8, spread: 0.65, gravity: -4.0, offsetY: 0.55, startT: 0.02, endT: 0.38, seed: 7 },
      ],
    },
  },
  {
    id: 'FireImpact',
    label: 'Fire — Estallido de Brasas',
    spec: {
      name: 'FireImpact',
      category: 'Impacts',
      clipType: 'Play',
      duration: 0.6,
      useRelease: true,
      releaseTime: 0.04,
      layers: [
        { id: 'f1', type: 'flash', name: 'Flash amarillo', enabled: true, color: '#fff3a8', intensity: 2.8, sizeV: 2.8, stretchZ: 1.0, offsetY: 0.4, peakScale: 1.4, startT: 0, peakT: 0.03, endT: 0.08 },
        { id: 'c1', type: 'core', name: 'Bola de fuego 3 capas', enabled: true, shape: 'fireball3', color: '#ffd23f', color2: '#ff6a1a', color3: '#d92418', intensity: 2.2, sizeV: 2.4, offsetY: 0.4, peakScale: 1.45, spinDeg: 120, startT: 0, peakT: 0.12, endT: 0.3 },
        { id: 's1', type: 'shards', name: '12 Brasas en arco', enabled: true, count: 12, color: '#ff6a1a', color2: '#ffd23f', intensity: 2.0, voxelSize: 0.95, stretchZ: 1.0, direction: 'radial', speed: 1.65, spread: 1.0, gravity: -9.5, offsetY: 0.4, startT: 0.04, endT: 0.54, seed: 19 },
        { id: 'm1', type: 'smoke', name: 'Humo gris oscuro', enabled: true, mode: 'rising', color: '#383d48', intensity: 0.15, count: 4, voxelSize: 2.0, radius: 0.3, riseY: 0.85, offsetY: 0.25, startT: 0.16, endT: 0.6, seed: 5 },
      ],
    },
  },
  {
    id: 'FireBurn',
    label: 'FireBurn — Llamitas (Loop)',
    spec: {
      name: 'FireBurn',
      category: 'Impacts',
      clipType: 'Loop',
      duration: 0.9,
      useRelease: false,
      releaseTime: 0.0,
      layers: [
        { id: 'lp1', type: 'loopParticles', name: 'Llamitas desfasadas', enabled: true, shape: 'flame', color: '#ff6a1a', color2: '#ffd23f', intensity: 2.2, count: 6, footprintV: 7.5, riseY: 0.68, voxelSize: 1.25, offsetY: 0.05, seed: 14 },
        { id: 'lp2', type: 'loopParticles', name: 'Brasas escapando', enabled: true, shape: 'spark', color: '#ffd23f', color2: '#d92418', intensity: 2.4, count: 3, footprintV: 6.5, riseY: 1.05, voxelSize: 0.75, offsetY: 0.2, seed: 39 },
      ],
    },
  },
  {
    id: 'TeslaImpact',
    label: 'Tesla — Descarga Zigzag',
    spec: {
      name: 'TeslaImpact',
      category: 'Impacts',
      clipType: 'Play',
      duration: 0.36,
      useRelease: true,
      releaseTime: 0.02,
      layers: [
        { id: 'f1', type: 'flash', name: 'Flash cian', enabled: true, color: '#c8faff', intensity: 3.0, sizeV: 2.4, stretchZ: 1.0, offsetY: 0.5, peakScale: 1.3, startT: 0, peakT: 0.02, endT: 0.07 },
        { id: 'l1', type: 'lightning', name: '4 Mini rayos zigzag', enabled: true, mode: 'radial', color: '#55f0ff', intensity: 2.6, count: 4, lengthV: 6, offsetY: 0.5, flicker: true, startT: 0.0, endT: 0.34, seed: 13 },
        { id: 's1', type: 'shards', name: '6 Chispas blancas', enabled: true, count: 6, color: '#ffffff', color2: '#55f0ff', intensity: 2.4, voxelSize: 0.75, stretchZ: 1.6, direction: 'radial', speed: 1.9, spread: 1.0, gravity: -3.5, offsetY: 0.5, startT: 0.02, endT: 0.32, seed: 28 },
      ],
    },
  },
  {
    id: 'MortarImpact',
    label: 'Mortar — Explosión (r=1.5)',
    spec: {
      name: 'MortarImpact',
      category: 'Impacts',
      clipType: 'Play',
      duration: 1.2,
      useRelease: true,
      releaseTime: 0.06,
      layers: [
        { id: 'f1', type: 'flash', name: 'Flash naranja grande', enabled: true, color: '#ffe599', intensity: 3.0, sizeV: 6.5, stretchZ: 1.0, offsetY: 0.35, peakScale: 1.5, startT: 0, peakT: 0.04, endT: 0.12 },
        { id: 'c1', type: 'core', name: 'Bola de fuego 3 capas', enabled: true, shape: 'fireball3', color: '#ffd23f', color2: '#ff6a1a', color3: '#d92418', intensity: 2.2, sizeV: 4.5, offsetY: 0.45, peakScale: 1.75, spinDeg: 90, startT: 0.01, peakT: 0.18, endT: 0.52 },
        { id: 's1', type: 'shards', name: '16 Escombros piedra/hierro', enabled: true, count: 16, color: '#6b7485', color2: '#ff6a1a', intensity: 0.8, voxelSize: 1.4, stretchZ: 1.1, direction: 'radial', speed: 2.6, spread: 1.2, gravity: -11.0, offsetY: 0.25, startT: 0.04, endT: 0.95, seed: 25 },
        { id: 'r1', type: 'ring', name: 'Onda de choque (r=1.5)', enabled: true, plane: 'XZ', color: '#ff7b24', intensity: 2.0, radius: 1.5, count: 20, voxelSize: 1.5, offsetY: 0.05, startScale: 0.12, endScale: 1.0, startT: 0.04, endT: 0.6, pulse: false, spinDeg: 0 },
        { id: 'm1', type: 'smoke', name: 'Hongo de humo', enabled: true, mode: 'rising', color: '#454c59', intensity: 0.15, count: 7, voxelSize: 3.2, radius: 0.65, riseY: 1.65, offsetY: 0.2, startT: 0.2, endT: 1.18, seed: 8 },
        { id: 'm2', type: 'smoke', name: 'Cráter en el piso', enabled: true, mode: 'crater', color: '#242830', intensity: 0.1, count: 10, voxelSize: 2.0, radius: 1.15, riseY: 0, offsetY: 0.02, startT: 0.05, endT: 1.18, seed: 3 },
      ],
    },
  },
  {
    id: 'RiftCannonImpact',
    label: 'Rift — Implosión + Anti-Gravedad',
    spec: {
      name: 'RiftCannonImpact',
      category: 'Impacts',
      clipType: 'Play',
      duration: 0.65,
      useRelease: true,
      releaseTime: 0.16,
      layers: [
        { id: 'c1', type: 'core', name: 'Implosión violeta', enabled: true, shape: 'implosion', color: '#e048ff', color2: '#7b1ec4', color3: '#ffffff', intensity: 2.4, sizeV: 3.4, offsetY: 0.55, peakScale: 1.65, spinDeg: 240, startT: 0.0, peakT: 0.22, endT: 0.45 },
        { id: 'r1', type: 'ring', name: 'Aro octogonal', enabled: true, plane: 'XZ', color: '#e048ff', intensity: 2.1, radius: 0.95, count: 8, voxelSize: 1.3, offsetY: 0.55, startScale: 0.18, endScale: 1.1, startT: 0.14, endT: 0.58, pulse: false, spinDeg: 90 },
        { id: 's1', type: 'shards', name: '8 Fragmentos flotando', enabled: true, count: 8, color: '#e048ff', color2: '#7b1ec4', intensity: 1.9, voxelSize: 1.1, stretchZ: 1.0, direction: 'radial', speed: 1.1, spread: 1.1, gravity: 5.5, offsetY: 0.55, startT: 0.15, endT: 0.65, seed: 33 },
      ],
    },
  },
  {
    id: 'GuillotineImpact',
    label: 'Guillotine — Tajo Rojo',
    spec: {
      name: 'GuillotineImpact',
      category: 'Impacts',
      clipType: 'Play',
      duration: 0.6,
      useRelease: true,
      releaseTime: 0.05,
      layers: [
        { id: 'c1', type: 'core', name: 'Corte horizontal (cuello)', enabled: true, shape: 'slash', color: '#ff3b48', color2: '#a8121e', color3: '#ffffff', intensity: 2.4, sizeV: 3.0, offsetY: 0.52, peakScale: 1.25, spinDeg: 0, startT: 0.0, peakT: 0.12, endT: 0.45 },
        { id: 's1', type: 'shards', name: 'Gotas rojo oscuro', enabled: true, count: 8, color: '#a8121e', color2: '#ff3b48', intensity: 1.4, voxelSize: 1.0, stretchZ: 1.0, direction: 'radial', speed: 1.15, spread: 0.9, gravity: -11.5, offsetY: 0.52, startT: 0.05, endT: 0.58, seed: 44 },
      ],
    },
  },
  {
    id: 'EMPBlast',
    label: 'EMP Blast (r=20)',
    spec: {
      name: 'EMPBlast',
      category: 'Abilities',
      clipType: 'Play',
      duration: 0.95,
      useRelease: true,
      releaseTime: 0.15,
      layers: [
        { id: 'f1', type: 'flash', name: 'Destello eléctrico', enabled: true, color: '#fff8b8', intensity: 3.0, sizeV: 5.0, stretchZ: 1.0, offsetY: 0.7, peakScale: 1.8, startT: 0, peakT: 0.06, endT: 0.18 },
        { id: 'd1', type: 'dome', name: 'Cúpula EMP r=20', enabled: true, mode: 'pulseOut', color: '#ffe842', intensity: 2.0, radius: 20.0, height: 3.4, rings: 3, segments: 36, opacity: 0.65, startT: 0.05, endT: 0.92 },
        { id: 'r1', type: 'ring', name: 'Anillo piso r=20', enabled: true, plane: 'XZ', color: '#ffe842', intensity: 2.2, radius: 20.0, count: 72, voxelSize: 7.0, offsetY: 0.08, startScale: 0.08, endScale: 1.0, startT: 0.05, endT: 0.92, pulse: false, spinDeg: 30 },
        { id: 'l1', type: 'lightning', name: 'Rayos EMP', enabled: true, mode: 'radial', color: '#ffe842', intensity: 2.6, count: 6, lengthV: 60, offsetY: 0.7, flicker: true, startT: 0.05, endT: 0.75, seed: 51 },
      ],
    },
  },
  {
    id: 'HealAuraPulse',
    label: 'Heal Aura (r=5)',
    spec: {
      name: 'HealAuraPulse',
      category: 'Abilities',
      clipType: 'Play',
      duration: 0.9,
      useRelease: true,
      releaseTime: 0.18,
      layers: [
        { id: 'r1', type: 'ring', name: 'Anillo curación r=5', enabled: true, plane: 'XZ', color: '#32d882', intensity: 2.2, radius: 5.0, count: 24, voxelSize: 1.8, offsetY: 0.06, startScale: 0.08, endScale: 1.0, startT: 0.04, endT: 0.88, pulse: false, spinDeg: 45 },
        { id: 'lp1', type: 'loopParticles', name: 'Cruces verdes', enabled: true, shape: 'cross', color: '#32d882', color2: '#b8ffd6', intensity: 2.3, count: 6, footprintV: 12, riseY: 1.1, voxelSize: 1.35, offsetY: 0.15, seed: 61 },
      ],
    },
  },
  {
    id: 'ShieldActive',
    label: 'Shield Active (Loop)',
    spec: {
      name: 'ShieldActive',
      category: 'Abilities',
      clipType: 'Loop',
      duration: 1.4,
      useRelease: false,
      releaseTime: 0,
      layers: [
        { id: 'd1', type: 'dome', name: 'Cúpula hexagonal', enabled: true, mode: 'loop', color: '#45d4ff', intensity: 1.7, radius: 0.72, height: 1.15, rings: 3, segments: 6, opacity: 0.65, startT: 0, endT: 1.4 },
        { id: 'r1', type: 'ring', name: 'Base escudo', enabled: true, plane: 'XZ', color: '#45d4ff', intensity: 1.8, radius: 0.74, count: 6, voxelSize: 1.1, offsetY: 0.05, startScale: 0.95, endScale: 1.05, startT: 0, endT: 1.4, pulse: true, spinDeg: -180 },
      ],
    },
  },
  {
    id: 'SoulDrain',
    label: 'Soul Drain (Rayo 0→+Z)',
    spec: {
      name: 'SoulDrain',
      category: 'Abilities',
      clipType: 'Loop',
      duration: 0.85,
      useRelease: false,
      releaseTime: 0,
      layers: [
        { id: 'lp1', type: 'loopParticles', name: 'Flujo de almas 0→+Z', enabled: true, shape: 'beamZ', color: '#32d882', color2: '#a8ffcf', intensity: 2.3, count: 8, footprintV: 3.5, riseY: 0, voxelSize: 1.05, offsetY: 0.55, seed: 72 },
        { id: 'l1', type: 'lightning', name: 'Hilo de energía', enabled: true, mode: 'beamZ', color: '#32d882', intensity: 2.0, count: 2, lengthV: 12, offsetY: 0.55, flicker: true, startT: 0, endT: 0.85, seed: 18 },
      ],
    },
  },
  {
    id: 'SummonPortal',
    label: 'Summon Portal (Violeta)',
    spec: {
      name: 'SummonPortal',
      category: 'Abilities',
      clipType: 'Play',
      duration: 0.95,
      useRelease: true,
      releaseTime: 0.45,
      layers: [
        { id: 'r1', type: 'ring', name: 'Círculo portal', enabled: true, plane: 'XZ', color: '#e048ff', intensity: 2.3, radius: 0.72, count: 14, voxelSize: 1.3, offsetY: 0.04, startScale: 0.1, endScale: 1.05, startT: 0.0, endT: 0.94, pulse: false, spinDeg: 180 },
        { id: 'lp1', type: 'loopParticles', name: 'Espiral invocación', enabled: true, shape: 'spiral', color: '#e048ff', color2: '#ffffff', intensity: 2.2, count: 8, footprintV: 10, riseY: 1.35, voxelSize: 1.0, offsetY: 0.08, seed: 88 },
        { id: 'f1', type: 'flash', name: 'Destello Release', enabled: true, color: '#f5b8ff', intensity: 3.0, sizeV: 3.8, stretchZ: 1.0, offsetY: 0.55, peakScale: 1.6, startT: 0.4, peakT: 0.46, endT: 0.62 },
      ],
    },
  },
];
