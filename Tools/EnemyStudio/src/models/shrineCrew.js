// Constructores de los santuarios. Usan el mismo muñeco que el hub, pero su rutina se graba en clips: así viaja en el .glb.
// Las manos llegan al punto exacto (cinemática inversa) y lo que sostienen queda sujeto a la mano, no flotando cerca.
import * as THREE from 'three';
import { VoxelGrid } from '../enemies/voxelBuilder.js';
import { curve, steps } from '../enemies/enemyKit.js';
import { W, createVoxelBuilder, getWorkerMat } from './hubWorkers.js';

const DV = 0.062; // voxel del constructor
const RAD = Math.PI / 180;
const FPS = 20;
const ARM = 5.2; // del hombro a la palma, en voxels del constructor
// Canales de una pose. h*: destino de cada mano (en voxels del santuario) y su peso. l*: hacia dónde mira. tool*: inclinación de lo que sostiene.
const REST = {
  x: 0, y: 0, z: 0, yaw: 0, torso: 2, torsoY: 0, torsoZ: 0, head: 0, headY: 0, headZ: 0, armL: 4, armR: 4, armLZ: 0, armRZ: 0, crouch: 0, swing: 1,
  toolR: 0, toolRY: 0, toolL: 0, toolLY: 0, both: 0, bothAt: -2,
  hrx: 0, hry: 0, hrz: 0, hrw: 0, hlx: 0, hly: 0, hlz: 0, hlw: 0, lx: 0, ly: 0, lz: 0, lw: 0,
};
const CH = Object.keys(REST);
const smooth = (f) => f * f * (3 - 2 * f);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const quat = (x, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x * RAD, y * RAD, z * RAD));

/** Recorrido a pie: [x, z] uno tras otro, mirando hacia donde camina. Devuelve las claves entre t0 y t1. */
export function walk(t0, t1, pts, extra = {}) {
  const legs = pts.slice(1).map(([x, z], i) => [x - pts[i][0], z - pts[i][1]]);
  const len = legs.map(([x, z]) => Math.hypot(x, z));
  const all = len.reduce((a, b) => a + b, 0);
  let run = 0;
  return pts.slice(1).map(([x, z], i) => {
    run += len[i];
    const next = legs[i + 1] ?? legs[i];
    return { ...extra, t: t0 + (run / all) * (t1 - t0), x, z, yaw: Math.atan2(legs[i][0] / len[i] + next[0], legs[i][1] / len[i] + next[1]) / RAD };
  });
}

/** Convierte las poses escritas a mano en claves completas: lo que no se nombra sigue como estaba. */
function complete(home, poses, dur) {
  let last = { ...home, t: 0 };
  const keys = [];
  for (const { hr, hl, look, ...p } of poses) {
    const k = { ...last, lin: false, hit: false, ...p };
    for (const [target, w, names] of [[hr, 'hrw', ['hrx', 'hry', 'hrz']], [hl, 'hlw', ['hlx', 'hly', 'hlz']], [look, 'lw', ['lx', 'ly', 'lz']]]) {
      if (target === undefined) continue;
      k[w] = target ? 1 : 0;
      if (!target) continue;
      names.forEach((n, i) => { k[n] = target[i]; });
      // Venía suelta: apunta desde ya al mismo lugar, así entra derecho
      for (let j = keys.length - 1; j >= 0 && keys[j][w] === 0; j--) names.forEach((n, i) => { keys[j][n] = target[i]; });
    }
    keys.push(k);
    last = k;
  }
  if (keys[0].t > 0) keys.unshift({ ...home, t: 0 });
  if (keys[keys.length - 1].t < dur - 1e-6) keys.push({ ...keys[0], t: dur, lin: false, hit: false });
  for (let i = 1; i < keys.length; i++) keys[i].yaw = keys[i - 1].yaw + ((((keys[i].yaw - keys[i - 1].yaw) % 360) + 540) % 360) - 180;
  return keys;
}

/** Suma un constructor al modelo. Posiciones en voxels del santuario; ángulos en grados. */
export function addWorker(k, id, { at: [x, y, z], yaw = 0, ...look }) {
  const w = createVoxelBuilder({ name: id, ...look });
  w.root.traverse((o) => { if (o !== w.root) o.name = `${id}_${o.name}`; }); // los clips buscan por nombre
  w.root.position.set(x, y, z).multiplyScalar(k.V);
  w.root.rotation.y = yaw * RAD;
  k.root.add(w.root);
  const home = { ...REST, x, y, z, yaw };
  const s = DV / k.V; // voxels del santuario por voxel del constructor

  const frame = (p) => {
    const qBody = quat(0, p.yaw);
    const qTorso = quat(p.torso, p.torsoY, p.torsoZ);
    return { qBody, qTorso, base: new THREE.Vector3(p.x, p.y + (p.bob - p.crouch) * s, p.z) };
  };
  const shoulderOf = ({ qTorso }, side) => new THREE.Vector3(side * 4.2, 5.5, 0).applyQuaternion(qTorso).add(new THREE.Vector3(0, 5, 0));
  const toBody = (f, v) => v.clone().sub(f.base).applyQuaternion(f.qBody.clone().invert()).divideScalar(s);
  /** Ángulos del hombro para que la palma apunte a un lugar. */
  const aim = (f, side, target) => {
    const d = toBody(f, target).sub(shoulderOf(f, side)).applyQuaternion(f.qTorso.clone().invert()).normalize();
    return [Math.atan2(-d.z, -d.y) / RAD, Math.asin(clamp(d.x, -1, 1)) / RAD];
  };
  const armQ = (p, side) => (side > 0 ? quat(p.armR, 0, p.armRZ) : quat(p.armL, 0, p.armLZ));
  const palm = (p, f, side) => {
    const v = new THREE.Vector3(0, -ARM, 0).applyQuaternion(armQ(p, side)).applyQuaternion(f.qTorso).add(shoulderOf(f, side));
    return v.multiplyScalar(s).applyQuaternion(f.qBody).add(f.base);
  };
  const toolQ = (p, side) => quat(0, p.yaw).multiply(new THREE.Quaternion().setFromAxisAngle(Y, (side > 0 ? p.toolRY : p.toolLY) * RAD)).multiply(new THREE.Quaternion().setFromAxisAngle(X, (side > 0 ? p.toolR : p.toolL) * RAD));
  /** Camino corto entre dos ángulos cercanos a la vuelta completa. */
  const turn = (a, b, f) => a + ((((b - a) % 360) + 540) % 360 - 180) * f;

  /**
   * act(dur, poses, { hold }) => { at(t), grip(t), tracks() }. El final empalma solo con el comienzo.
   * hold(t) => { r, l }: puntos que se mueven y las manos siguen (una palanca, una barra). Peso 1.
   */
  const act = (dur, poses, { hold } = {}) => {
    const keys = complete(home, poses, dur);
    const curves = Object.fromEntries(CH.map((c) => [c, curve(keys, c)]));
    const blend = (t) => {
      let i = 0;
      while (i < keys.length - 2 && keys[i + 1].t < t) i++;
      const f = clamp((t - keys[i].t) / Math.max(0.001, keys[i + 1].t - keys[i].t));
      const out = {};
      for (const c of CH) out[c] = curves[c](i, f);
      return out;
    };
    // Los pasos salen de la distancia recorrida, y girar en el lugar también mueve los pies
    const N = Math.round(dur * 60);
    const walked = [0];
    let prev = blend(0);
    for (let i = 1; i <= N; i++) {
      const p = blend((i / N) * dur);
      walked.push(walked[i - 1] + Math.hypot(p.x - prev.x, p.z - prev.z) * k.V + Math.abs(p.yaw - prev.yaw) * 0.0028);
      prev = p;
    }
    // Pasos enteros por vuelta: el ciclo empalma sin cortar la zancada
    const stride = walked[N] > 0.2 ? walked[N] / Math.max(1, Math.round(walked[N] / 0.62)) : 0.62;
    const memo = new Map();
    const at = (t) => {
      const id0 = Math.round(t * 1000);
      if (memo.has(id0)) return memo.get(id0);
      const p = blend(t);
      const i = clamp(Math.round((t / dur) * N), 0, N);
      const [i0, i1] = [Math.max(0, i - 4), Math.min(N, i + 4)];
      const go = smooth(clamp((((walked[i1] - walked[i0]) * N) / dur / (i1 - i0)) / 0.55)) * clamp(Math.min(t, dur - t) * 8);
      const step = Math.sin((walked[i] / stride) * Math.PI * 2);
      const breath = Math.sin((t / dur) * Math.PI * 2 * Math.max(1, Math.round(dur / 2.6)));
      p.leg = step * 32 * go;
      p.bob = Math.abs(step) * 0.55 * go;
      p.torso += breath * 1.3 + go * 3;
      p.torsoZ += step * 2.5 * go;
      p.torsoY -= step * 5 * go * p.swing;
      p.armL += step * 24 * go * p.swing * (1 - p.hlw);
      p.armR -= step * 24 * go * p.swing * (1 - p.hrw);
      // La cabeza gira antes que el cuerpo
      const ahead = blend(Math.min(dur, t + 0.18)).yaw - p.yaw;
      p.headY += clamp(ahead * 0.8, -38, 38);
      p.head -= breath * 1.6 + go * 2;
      const grab = hold?.(t) ?? {};
      const goals = [];
      if (grab.r || p.hrw > 0.002) goals.push([1, grab.r ? new THREE.Vector3(...grab.r) : new THREE.Vector3(p.hrx, p.hry, p.hrz), grab.r ? grab.w ?? 1 : p.hrw]);
      if (grab.l || p.hlw > 0.002) goals.push([-1, grab.l ? new THREE.Vector3(...grab.l) : new THREE.Vector3(p.hlx, p.hly, p.hlz), grab.l ? grab.w ?? 1 : p.hlw]);
      // Lo que quedó lejos se suelta: no se estira hacia allá
      const f0 = frame(p);
      for (const g of goals) g[2] *= clamp(1 - (toBody(f0, g[1]).distanceTo(shoulderOf(f0, g[0])) - 8.5) / 4);
      if (goals.length) {
        // Se inclina lo justo para llegar
        const miss = (lean) => { const f = frame({ ...p, torso: lean }); return goals.reduce((sum, [side, g, wt]) => sum + wt * (toBody(f, g).distanceTo(shoulderOf(f, side)) - ARM) ** 2, 0) + 0.004 * (lean - p.torso) ** 2; };
        let [a, b] = [-16, 58];
        for (let j = 0; j < 16; j++) { const [c, d] = [a + (b - a) * 0.38, a + (b - a) * 0.62]; if (miss(c) < miss(d)) b = d; else a = c; }
        const wt = Math.max(...goals.map((g) => g[2]));
        p.torso += ((a + b) / 2 - p.torso) * wt;
        const f = frame(p);
        for (const [side, g, weight] of goals) {
          const [ax, az] = aim(f, side, g);
          const [nx, nz] = side > 0 ? ['armR', 'armRZ'] : ['armL', 'armLZ'];
          p[nx] = turn(p[nx], ax, weight);
          p[nz] += (az - p[nz]) * weight;
        }
      }
      if (p.both > 0.002) {
        // La izquierda acompaña sobre el mismo mango
        const f = frame(p);
        const g = new THREE.Vector3(0, 0, p.bothAt).applyQuaternion(toolQ(p, 1)).add(palm(p, f, 1));
        const [ax, az] = aim(f, -1, g);
        p.armL = turn(p.armL, ax, p.both);
        p.armLZ += (az - p.armLZ) * p.both;
      }
      if (p.lw > 0.002) {
        const f = frame(p);
        const d = toBody(f, new THREE.Vector3(p.lx, p.ly, p.lz)).sub(new THREE.Vector3(0, 9, 0).applyQuaternion(f.qTorso).add(new THREE.Vector3(0, 5, 0)));
        p.headY += (clamp(Math.atan2(d.x, d.z) / RAD - p.torsoY, -60, 60) - p.headY) * p.lw;
        p.head += (clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)) / RAD - p.torso, -38, 32) - p.head) * p.lw;
      }
      memo.set(id0, p);
      return p;
    };
    /** Lo que sostiene una mano: posición y giro. off corre el punto a lo largo de la herramienta. */
    const grip = (t, side = 1, off = [0, 0, 0]) => {
      const p = at(t);
      const q = toolQ(p, side);
      return { p: new THREE.Vector3(...off).applyQuaternion(q).add(palm(p, frame(p), side)).toArray(), q };
    };
    const tracks = () => [
      ['', (p) => ({ p: [p.x, p.y, p.z], r: [0, p.yaw, 0] })],
      ['_Body', (p) => ({ p: [0, (p.bob - p.crouch) * s, 0] })],
      // Al agacharse baja el cuerpo, no los pies
      ['_Leg_L', (p) => ({ p: [-2 * s, (5 + p.crouch) * s, 0], r: [p.leg, 0, 0] })], ['_Leg_R', (p) => ({ p: [2 * s, (5 + p.crouch) * s, 0], r: [-p.leg, 0, 0] })],
      ['_Torso', (p) => ({ r: [p.torso, p.torsoY, p.torsoZ] })], ['_Head', (p) => ({ r: [p.head, p.headY, p.headZ] })],
      ['_Arm_L', (p) => ({ r: [p.armL, 0, p.armLZ] })], ['_Arm_R', (p) => ({ r: [p.armR, 0, p.armRZ] })],
    ].flatMap(([n, f]) => k.bake(`${id}${n}`, dur, (t) => f(at(t)), FPS));
    return { at, grip, tracks };
  };
  const worker = { id, home, act };
  k.crew?.push(worker);
  return worker;
}

/** Herramienta suelta: se agarra, se apoya y se vuelve a agarrar. El origen es donde va la mano y apunta hacia +z. */
export function addTool(k, name, kind) {
  const { material, colorCount } = getWorkerMat();
  const n = new THREE.Group();
  n.name = name;
  const g = new VoxelGrid();
  const draw = {
    sledge: () => g.fillBox(0, 0, -2, 0, 0, 6, W.WOOD).fillBox(0, 0, -3, 0, 0, -3, W.GOLD).fillBox(-1, -2, 6, 1, 2, 8, W.STEEL).fillBox(-1, -3, 6, 1, -3, 8, W.DARK),
    hammer: () => g.fillBox(0, 0, -1, 0, 0, 3, W.WOOD).fillBox(-1, -1, 4, 1, 1, 5, W.STEEL),
    chisel: () => g.fillBox(0, 0, -1, 0, 0, 3, W.STEEL).set(0, 0, -2, W.GOLD),
    tongs: () => g.fillBox(-1, 0, -2, -1, 0, 1, W.DARK).fillBox(1, 0, -2, 1, 0, 1, W.DARK).set(0, 0, 2, W.GOLD).fillBox(-1, 0, 3, -1, 0, 6, W.STEEL).fillBox(1, 0, 3, 1, 0, 6, W.STEEL),
    shovel: () => g.fillBox(0, 0, -1, 0, 0, 6, W.WOOD).fillBox(-1, 0, -2, 1, 0, -2, W.WOOD_D).fillBox(-1, 0, 7, 1, 0, 10, W.STEEL).set(0, 0, 11, W.STEEL),
    quill: () => g.fillBox(0, 0, -3, 0, 0, 1, W.PAPER).set(0, 0, 2, W.DARK),
  };
  draw[kind]();
  n.add(g.buildMesh(`${name}Mesh`, material, DV, [0.5, 0.5, 0.5], colorCount));
  k.root.add(n);
  return n;
}

/**
 * Recorrido de un objeto que pasa por manos y lugares. stages: [[desde, (t) => ({ p, q | r })], ...]
 * Cada cambio se mezcla en `soft` segundos (0 si el objeto está escondido).
 */
export function carry(k, name, dur, stages, { soft = 0.22, extra } = {}) {
  const solve = (f, t) => { const o = f(t); return { p: o.p, q: o.q ?? quat(...(o.r ?? [0, 0, 0])) }; };
  return k.bake(name, dur, (t) => {
    let i = 0;
    while (i < stages.length - 1 && stages[i + 1][0] <= t + 1e-6) i++;
    const now = solve(stages[i][1], t);
    const mixTime = stages[i][2] ?? soft;
    const f = i && mixTime ? smooth(clamp((t - stages[i][0]) / mixTime)) : 1;
    if (f < 1) {
      const before = solve(stages[i - 1][1], stages[i][0]);
      now.p = before.p.map((v, j) => v + (now.p[j] - v) * f);
      now.q = before.q.clone().slerp(now.q, f);
    }
    return { ...now, ...extra?.(t) };
  }, FPS);
}

/** Partícula cíclica: 0..1 desfasada para que n piezas repartan el ciclo. */
export const phase = (t, dur, i, n, cycles = 1) => (((t / dur) * cycles + i / n) % 1 + 1) % 1;
export const pop = (f, size = 1) => Math.max(0.001, Math.sin(f * Math.PI) * size);
/** 0 fuera de [a, b]; sube y baja suave en los bordes. */
export const during = (t, a, b, fade = 0.15) => clamp(Math.min((t - a) / fade, (b - t) / fade), 0.001, 1);
export const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * clamp(f));
export const ramp = (t, a, b) => smooth(clamp((t - a) / (b - a)));
export { quat, steps };
