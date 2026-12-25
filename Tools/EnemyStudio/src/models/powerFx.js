// Efectos de las habilidades de las zonas 4 y 5 y del jefe final, sincronizados con la animación de cada enemigo.
// Origen en los pies del que la usa, mirando a +Z. Nada crece ni se achica: todo sale del piso, vuela, cae y se hunde.
import * as THREE from 'three';
import { positionTrack, rotationTrack } from '../enemies/animHelpers.js';
import { VoxelGrid, createVoxelPaletteMaterial } from '../enemies/voxelBuilder.js';
import { hash } from '../enemies/voxelDetail.js';
import { POWERS, clipTime, powerClip, travelled } from '../powers.js';
import * as zone4 from './enemiesZone4.js';
import * as zone5 from './enemiesZone5.js';
import { V, addReleaseNode, finalizeVfx } from './vfxHelpers.js';
import { addFire, fireMaterial } from './voxelFire.js';

const TAU = Math.PI * 2;
const { sin, cos, max, min, PI } = Math;
const mix = (a, b, f) => a + (b - a) * f;
const mix3 = (a, b, f) => a.map((v, i) => mix(v, b[i], f));
const unit = (v) => min(1, max(0, v));
const smooth = (v) => { const f = unit(v); return f * f * (3 - 2 * f); };
const polar = (a, r, y = 0) => [sin(a) * r, y, cos(a) * r]; // 0 = adelante
const list = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

// ============================================================================
// ARMADO
// ============================================================================
/** @param durs { Play, Loop?, End? } en segundos */
function makeFx(id, colors, durs, release) {
  const root = new THREE.Group();
  root.name = `${id}_Root`;
  const solid = createVoxelPaletteMaterial(`Mat_${id}`, colors, { roughness: 0.85, kinds: colors.map(() => 'stone').join(' ') });
  const light = fireMaterial(`Mat_${id}Light`, colors);
  light.material.emissiveIntensity = 0.6; // con más, los bloques grandes se lavan a blanco
  const tracks = Object.fromEntries(Object.keys(durs).map((c) => [c, []]));
  tracks.Play.push(addReleaseNode(root, release, durs.Play));
  let count = 0;

  const fx = {
    root,
    /** Molde de una pieza: varias pueden usar el mismo. lit: brilla con sus colores. size: lado del voxel respecto de V. plain: cubos netos, sin bisel. */
    shape(draw, { lit = true, size = 1, pivot = [0.5, 0.5, 0.5], plain = lit } = {}) {
      const g = new VoxelGrid(plain);
      draw(g);
      const { material, colorCount } = lit ? light : solid;
      return g.buildMesh('Shape', material, V * size * (plain ? 2 : 1), plain ? pivot.map((p) => p / 2) : pivot, colorCount);
    },
    /** paths: fn(t) => { p, r } en metros y grados, o null si no se ve. Una función sola es la de Play. */
    add(name, shapes, paths) {
      const node = new THREE.Group();
      node.name = `${name}_${count++}`;
      for (const s of [shapes].flat()) { const m = s.clone(); m.name = `${node.name}_Mesh${node.children.length}`; node.add(m); }
      root.add(node);
      for (const [clip, dur] of Object.entries(durs)) tracks[clip].push(...record(node.name, dur, (typeof paths === 'function' ? { Play: paths } : paths)[clip]));
      return node;
    },
    /** Fuego que asoma desde el piso y vuelve a hundirse. */
    fire(name, path, o) {
      const flame = addFire({ root, V, node(n, parent, at) { const g = new THREE.Group(); g.name = n; g.position.set(...at.map((v) => v * V)); (parent ?? root).add(g); return g; } }, name, null, { at: [0, 0, 0], ...o });
      const holder = new THREE.Group();
      holder.name = `${name}_Path`;
      root.add(holder);
      holder.add(flame.node);
      for (const [clip, dur] of Object.entries(durs)) tracks[clip].push(...flame(dur), ...record(holder.name, dur, clip === 'Play' ? path : null));
      return flame.material;
    },
    done: () => finalizeVfx(root, Object.entries(durs).map(([clip, dur]) => new THREE.AnimationClip(clip, dur, tracks[clip]))),
  };
  return fx;
}

/** Pistas de un recorrido. Aparecer y desaparecer es un corte: pasa siempre bajo el piso o adentro de otra cosa. */
function record(name, dur, path) {
  const show = (times, on) => { const t = new THREE.VectorKeyframeTrack(`${name}.scale`, times, on.flatMap((v) => (v ? [1, 1, 1] : [0.001, 0.001, 0.001]))); t.setInterpolation(THREE.InterpolateDiscrete); return t; };
  if (!path) return [show([0, dur], [false, false])];
  const n = Math.round(dur * 30);
  const times = list(n + 1, (i) => (i / n) * dur);
  const at = times.map((t) => path(t));
  if (!at.some(Boolean)) return [show([0, dur], [false, false])];
  // Mientras no se ve, espera en el lugar donde va a aparecer
  let next = null;
  const pose = [...at];
  for (let i = n; i >= 0; i--) { if (at[i]) next = at[i]; pose[i] = at[i] ?? next; }
  for (let i = 1; i <= n; i++) pose[i] ??= pose[i - 1];
  const [st, sv] = [[0], [Boolean(at[0])]];
  at.forEach((v, i) => { if (Boolean(v) !== sv[sv.length - 1]) { st.push(times[i]); sv.push(Boolean(v)); } });
  if (st[st.length - 1] < dur) { st.push(dur); sv.push(sv[sv.length - 1]); }
  const out = [show(st, sv), positionTrack(name, times, pose.map((o) => o.p)).optimize()];
  if (pose[0].r) out.push(rotationTrack(name, times, pose.map((o) => o.r)).optimize());
  return out;
}

const cast = {};
/** Dónde está una parte del enemigo en cada momento de su habilidad: así el efecto sale de la mano y no de cerca. */
function follow(enemy, node, at = [0, 0, 0]) {
  const power = POWERS[enemy];
  const { group, animations } = (cast[enemy] ??= (zone4[`build${enemy}`] ?? zone5[`build${enemy}`])());
  const clip = animations.find((c) => c.name === powerClip(power));
  const mixer = new THREE.AnimationMixer(group);
  const action = mixer.clipAction(clip).play();
  const total = clip.duration + (power.hold?.for ?? 0);
  const n = Math.ceil(total * 60);
  const target = group.getObjectByName(node);
  const path = list(n + 1, (i) => {
    const t = (i / n) * total;
    action.time = min(clip.duration - 0.001, clipTime(power, t));
    mixer.update(0);
    group.updateMatrixWorld(true);
    const p = target.localToWorld(new THREE.Vector3(...at)).toArray();
    p[2] += travelled(power, t);
    return p;
  });
  mixer.stopAllAction();
  mixer.uncacheRoot(group);
  return (t) => { const f = unit(t / total) * n; const i = min(n - 1, Math.floor(f)); return mix3(path[i], path[i + 1], f - i); };
}

// ============================================================================
// PIEZAS COMUNES
// ============================================================================
/** Pedazo que sale volando, rebota en su propio peso, queda un momento en el piso y se hunde. */
const toss = (from, vel, t0, { g = 9.5, lie = 0.25, half = 0.06, spin = [260, 90, 320] } = {}) => {
  const land = (vel[1] + Math.sqrt(vel[1] ** 2 + 2 * g * max(0, from[1] - half))) / g;
  return (t) => {
    const u = t - t0;
    if (u < 0) return null;
    const f = min(u, land);
    const sink = max(0, u - land - lie) / 0.25;
    if (sink > 1) return null;
    return { p: [from[0] + vel[0] * f, max(half, from[1] + vel[1] * f - (g * f * f) / 2) - sink * half * 2.6, from[2] + vel[2] * f], r: spin.map((s) => s * f) };
  };
};
const chip = (fx, a, b, { lit = true, n = 2 } = {}) => fx.shape((g) => { const m = lit ? 1 : 1; g.fillBox(0, 0, 0, n * m, n * m - 1, n * m, a); g.fillBox(0, n * m, 0, n * m - 1, n * m, n * m - 1, b); }, { lit, size: lit ? 0.8 : 0.7, pivot: [n / 2, n / 2, n / 2] });
/** Lluvia de pedazos desde un punto. */
function burst(fx, name, shapes, n, at, t0, { out = 2, up = 3, seed = 1, arc = TAU, face = 0, ...rest } = {}) {
  for (let i = 0; i < n; i++) {
    const a = face + ((i + hash(i, seed) * 0.8) / n - 0.5) * arc;
    const k = 0.6 + hash(i, seed, 2) * 0.8;
    fx.add(name, shapes[i % shapes.length], toss(at, [sin(a) * out * k, up * (0.65 + hash(i, seed, 3) * 0.6), cos(a) * out * k], t0 + hash(i, seed, 4) * 0.05, rest));
  }
}
/**
 * Onda: anillos de bloques del piso que se levantan y vuelven a bajar uno tras otro.
 * inward: viaja del borde al centro. h: alto en voxels. colors: [cuerpo, borde].
 */
function ripple(fx, name, { from = 0.8, to, step = 0.5, t0, speed, life = 0.24, h = 3, colors, lit = true, center = [0, 0], face = 0, half = PI, inward = false, seed = 1, size = 1.15 }) {
  const s = V * size;
  const count = Math.floor((to - from) / step + 1e-6) + 1;
  for (let j = 0; j < count; j++) {
    const r = from + j * step;
    const n = max(4, Math.round((half * 2 * r) / (s * 4)));
    const tall = h * (1 - 0.35 * (j / count));
    const ring = fx.shape((g) => {
      for (let i = 0; i < n; i++) {
        if (hash(i, j, seed) < 0.26) continue;
        const a = face - half + ((i + 0.5 + (j % 2) * 0.5) / n) * half * 2;
        const [x, z] = [Math.round((sin(a) * r) / s), Math.round((cos(a) * r) / s)];
        const top = max(1, Math.round(tall * (0.7 + hash(i, j, seed + 5) * 0.6)));
        g.fillBox(x - 1, 0, z - 1, x + 1, top - 1, z + 1, colors[0]).fillBox(x - 1, top, z - 1, x + 1, top, z + 1, colors[1]);
      }
    }, { lit, size, plain: true, pivot: [0.5, 0, 0.5] });
    const deep = (tall * 1.4 + 1.2) * s;
    const start = t0 + (inward ? to - r : r - from) / speed;
    fx.add(name, ring, (t) => { const u = (t - start) / life; return u <= 0 || u >= 1 ? null : { p: [center[0], -deep + deep * sin(PI * u) ** 0.7, center[1]] }; });
  }
}
/** Grieta con luz que se abre por tramos desde el centro y se cierra igual. */
function fissure(fx, name, angle, { from = 0.3, length = 1.2, t0, speed = 8, until, center = [0, 0], colors, seed = 1, width = 1.4, bend = 1 }) {
  const seg = 0.45;
  const n = max(1, Math.round(length / seg));
  const side = (i) => (hash(i, seed, 7) - 0.5) * 0.4 * bend;
  const dir = [sin(angle), cos(angle)];
  for (let i = 0; i < n; i++) {
    const [a, b] = [side(i), side(i + 1)];
    const w = width * (1 - (i / n) * 0.55);
    const strip = fx.shape((g) => {
      const m = Math.round(seg / V);
      for (let k = 0; k <= m; k++) {
        const off = mix(a, b, k / m) / V;
        const [x, z] = [dir[0] * k + dir[1] * off, dir[1] * k - dir[0] * off].map(Math.round);
        g.fillBox(Math.round(x - w), 0, Math.round(z - w), Math.round(x + w), 0, Math.round(z + w), colors[0]);
        g.fillBox(Math.round(x - w / 2.5), 1, Math.round(z - w / 2.5), Math.round(x + w / 2.5), 1, Math.round(z + w / 2.5), colors[1]);
      }
    }, { pivot: [0.5, 0, 0.5] });
    const r = from + i * seg;
    const open = t0 + (i * seg) / speed;
    const shut = until + i * 0.05;
    fx.add(name, strip, (t) => (t < open || t > shut + 0.25 ? null : { p: [center[0] + dir[0] * r, -0.13 + 0.12 * smooth((t - open) / 0.1) - 0.14 * smooth((t - shut) / 0.25), center[1] + dir[1] * r] }));
  }
}
/** Sale del piso de golpe, queda y se vuelve a hundir. deep: cuánto mide. */
const rise = (at, deep, t0, t1, { r, up = 0.14, down = 0.35 } = {}) => (t) => {
  if (t < t0 || t > t1 + down) return null;
  const f = unit((t - t0) / up);
  return { p: [at[0], at[1] - deep * (1 - f * (2 - f)) - deep * unit((t - t1) / down) ** 2, at[2]], r };
};
/** Tajo: medialuna acostada de `span` radianes que se afina hacia las puntas. colors: [cola, medio, filo]. */
const slash = (fx, radius, span, wide, colors, { tail = false } = {}) => fx.shape((g) => {
  const n = Math.round((span * radius) / V) * 2;
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const a = tail ? f * span : (f - 0.5) * span;
    const w = max(1, wide * (tail ? 1 - f * 0.8 : sin(PI * f) ** 0.7));
    for (let k = 0; k < w; k++) g.set(Math.round((sin(a) * radius) / V - sin(a) * k), 0, Math.round((cos(a) * radius) / V - cos(a) * k), colors[k < w * 0.25 ? 2 : k < w * 0.65 ? 1 : 0]);
  }
});

const EMBER = ['#241c1c', '#4a3d3a', '#a8320c', '#ff6a14', '#ffa62c', '#ffe794'];
const RIFT = ['#161028', '#3f3478', '#8a2c9c', '#e04bc8', '#59e6e0', '#d8fffb'];

// ============================================================================
// ZONA 4
// ============================================================================
// Diablillo: despega quemando el piso, deja brasas en el aire y cae clavando la horquilla
export function buildEmberLeap() {
  const { dist } = POWERS.Diablillo.travel;
  const fx = makeFx('EmberLeap', EMBER, { Play: 1.9 }, 0.74);
  const [ash, ember] = [chip(fx, 0, 1, { lit: false }), chip(fx, 3, 5)];
  burst(fx, 'Ash', [ash], 7, [0, 0.05, 0], 0.42, { out: 1.3, up: 2, seed: 3 });
  for (const s of [-1, 1]) {
    const hoof = fx.shape((g) => g.fillBox(-1, 0, -2, 1, 0, 1, 2).fillBox(-1, 1, 0, -1, 1, 1, 4).fillBox(1, 1, 0, 1, 1, 1, 4).fillBox(0, 1, -2, 0, 1, -1, 3), { pivot: [0.5, 0, 0.5] });
    fx.add('Hoof', hoof, rise([s * 0.12, 0.01, 0], 0.14, 0.42, 1.15));
  }
  const body = follow('Diablillo', 'Torso');
  for (let i = 0; i < 10; i++) {
    const t0 = 0.45 + i * 0.028;
    const [x, y, z] = body(t0);
    const a = i * 1.9;
    fx.add('Trail', ember, toss([x + sin(a) * 0.22, y + 0.1 + cos(a) * 0.18, z - 0.1], [sin(a) * 0.5, 0.5, -0.4], t0, { g: 5, lie: 0.15 }));
  }
  const tip = follow('Diablillo', 'WeaponSocket_R', [0, 0, 0.6])(0.74);
  const center = [tip[0] * 0.5, max(dist, tip[2])];
  ripple(fx, 'Wave', { from: 0.35, to: 1.3, step: 0.32, t0: 0.74, speed: 5, life: 0.2, h: 2.4, colors: [2, 3], center, size: 1.2 });
  for (let i = 0; i < 5; i++) fissure(fx, 'Crack', (i / 5) * TAU + 0.3, { from: 0.1, length: 0.9, t0: 0.74, until: 1.35, center, colors: [2, 4], seed: i + 1, width: 1 });
  burst(fx, 'Spark', [ember, ash], 12, [center[0], 0.1, center[1]], 0.74, { out: 1.7, up: 3.2, seed: 5 });
  return fx.done();
}

// Sabueso: junta brasas en la crin, las aúlla y al golpear el piso sale una onda de fuego con las huellas de la manada
export function buildPackHowl() {
  const R = POWERS.SabuesoBrasas.hits[0][1];
  const fx = makeFx('PackHowl', EMBER, { Play: 2.1 }, 0.88);
  const [ember, hot] = [chip(fx, 3, 4), chip(fx, 4, 5)];
  const back = follow('SabuesoBrasas', 'Mane');
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const t0 = 0.04 + i * 0.03;
    fx.add('Gather', ember, (t) => {
      const u = (t - t0) / 0.34;
      if (u < 0 || u > 1) return null;
      const to = back(t);
      const r = 1.5 * (1 - u) ** 1.4;
      return { p: [to[0] + sin(a + u * 2) * r, mix(-0.08, to[1], smooth(u)), to[2] + cos(a + u * 2) * r], r: [u * 300, u * 200, 0] };
    });
  }
  const jaw = follow('SabuesoBrasas', 'Jaw', [0, 0, 0.25]);
  for (let i = 0; i < 12; i++) {
    const t0 = 0.55 + i * 0.024;
    fx.add('Howl', i % 3 ? ember : hot, toss(jaw(t0), [(hash(i, 9) - 0.5) * 2.2, 3.6 + hash(i, 8) * 1.4, 0.8 + hash(i, 7) * 1.4], t0, { lie: 0.1 }));
  }
  ripple(fx, 'Wave', { from: 0.7, to: R, step: 0.43, t0: 0.88, speed: 7.5, life: 0.2, h: 5, colors: [2, 3] });
  ripple(fx, 'Echo', { from: 0.7, to: R * 0.7, step: 0.56, t0: 1.1, speed: 6, life: 0.16, h: 2.4, colors: [1, 2], seed: 4 });
  // Huellas de la manada: corren hacia afuera detrás de la onda
  for (let j = 0; j < 9; j++) {
    const paws = fx.shape((g) => {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.26 + (j % 2 ? 0.16 : -0.16) / (1 + j * 0.25);
        const [x, , z] = polar(a, 0.9 + j * 0.48).map((v) => v / V);
        const put = (f, s, w) => { const [px, pz] = [x + sin(a) * f + cos(a) * s, z + cos(a) * f - sin(a) * s].map(Math.round); g.fillBox(px, 0, pz, px + w, 0, pz + w, w ? 4 : 3); };
        put(-1, 0, 1); put(2, -2, 0); put(3, 0, 0); put(2, 2, 0);
      }
    }, { pivot: [0.5, 0, 0.5] });
    const t0 = 0.98 + j * 0.065;
    fx.add('Paws', paws, rise([0, 0.01, 0], 0.14, t0, t0 + 0.45, { up: 0.06, down: 0.2 }));
  }
  burst(fx, 'Spark', [ember, hot], 10, [0, 0.1, 0.45], 0.88, { out: 2.2, up: 2.6, seed: 2 });
  return fx.done();
}

// Bruto: arranca ocho placas del piso que quedan girando a su alrededor. Loop: escudo puesto. End: se rompe
export function buildMagmaShell() {
  const LOOP = 2.4;
  const fx = makeFx('MagmaShell', EMBER, { Play: 1.7, Loop: LOOP, End: 1.2 }, 1.04);
  const rock = chip(fx, 0, 1, { lit: false, n: 3 });
  const ember = chip(fx, 3, 5);
  for (const side of ['L', 'R']) {
    const [x, , z] = follow('BrutoMagma', `Arm_${side}`, [0, -0.95, 0])(0.48);
    burst(fx, 'Dust', [rock, ember], 6, [x, 0.05, z], 0.48, { out: 1.4, up: 2.2, seed: side === 'L' ? 1 : 2 });
  }
  ripple(fx, 'Quake', { from: 0.7, to: 1.8, step: 0.36, t0: 0.48, speed: 5, h: 1.6, colors: [0, 1], lit: false });
  for (let i = 0; i < 8; i++) fissure(fx, 'Crack', (i / 8) * TAU + 0.2, { from: 0.45, length: 1.3, t0: 0.5 + (i % 3) * 0.05, speed: 4, until: 1.25, colors: [2, 4], seed: i + 3 });
  burst(fx, 'Lava', [ember], 14, [0, 0.1, 0.5], 1.04, { out: 2.1, up: 4.2, seed: 6 });
  // Cada placa tiene la cara de afuera de piedra y las venas con lava
  const slab = [
    fx.shape((g) => { g.fillBox(-2, -4, 0, 2, 4, 1, 1).fillBox(-3, -2, 0, 3, 3, 0, 0).fillBox(-1, 5, 0, 1, 5, 1, 0).fillBox(-1, -5, 0, 0, -5, 0, 0).clearBox(2, 4, 0, 2, 4, 1).clearBox(-2, -4, 0, -2, -4, 1); }, { lit: false, size: 1.25 }),
    fx.shape((g) => { for (const [x, y] of [[-1, 6], [-1, 4], [0, 2], [1, 0], [0, -2], [-1, -4], [2, 1], [3, 2], [-2, -5]]) g.fillBox(x, y, 0, x, y + 1, 0, y % 4 ? 3 : 5); g.fillBox(-4, -6, -4, 4, 6, -4, 2).fillBox(-2, -3, -5, 2, 4, -5, 4); }, { size: 0.62, pivot: [0.5, 0.5, -3.6] }),
  ];
  const speed = (PI / 2) / LOOP; // en un ciclo cada placa toma el lugar de su vecina gemela
  const pose = (i, u) => { const a = (i / 8) * TAU + speed * u; return { p: polar(a, 1.12, 0.62 + (i % 2) * 0.62 + sin((u / LOOP) * TAU + i * PI) * 0.05), r: [i % 2 ? 10 : -6, (a * 180) / PI, 0] }; };
  for (let i = 0; i < 8; i++) {
    const t1 = 1.04 + (i % 4) * 0.03;
    const end = pose(i, 0);
    fx.add('Slab', slab, {
      Play(t) {
        if (t < 0.7) return null;
        const u = unit((t - t1) / 0.42);
        const on = pose(i, t - 1.7);
        const low = pose(i, min(t, t1) - 1.7);
        const peek = 0.2 * smooth((t - 0.75) / 0.25);
        const f = 1 - (1 - u) ** 3;
        return { p: [mix(low.p[0] * 1.15, on.p[0], f), mix(-0.5 + peek + (t < t1 ? sin(t * 70 + i) * 0.015 : 0), on.p[1], f) + sin(PI * u) * 0.35, mix(low.p[2] * 1.15, on.p[2], f)], r: [on.r[0] - 360 * (1 - f) * (u > 0 ? 1 : 0), on.r[1], 0] };
      },
      Loop: (t) => pose(i, t),
      End: (t) => { const s = toss(end.p, [sin((i / 8) * TAU) * 2.4, 1.8 + (i % 3) * 0.5, cos((i / 8) * TAU) * 2.4], 0, { half: 0.1, lie: 0.15, spin: [220, 60, 90] })(t); return s && { p: s.p, r: s.r.map((v, k) => v + end.r[k]) }; },
    });
  }
  for (let i = 0; i < 6; i++) {
    const t0 = 0.1 + i * 0.27;
    const { p } = pose(i, t0);
    fx.add('Drip', ember, { Loop: toss([p[0], p[1] - 0.3, p[2]], [0, 0, 0], t0, { lie: 0.12, spin: [0, 0, 0] }) });
    const a = (i / 6) * TAU;
    fx.add('Break', i % 2 ? ember : rock, { End: toss([sin(a) * 1.1, 0.9, cos(a) * 1.1], [sin(a) * 3, 2.6, cos(a) * 3], 0.02) });
  }
  return fx.done();
}

// Verdugo: el filo deja un arco de fuego en cada vuelta y suelta un tajo que surca el piso hasta la torreta
export function buildExecutionerWhirl() {
  const FAR = POWERS.VerdugoHierro.hits[0][1];
  const T0 = 0.85;
  const fx = makeFx('ExecutionerWhirl', EMBER, { Play: 2.1 }, T0);
  const ember = chip(fx, 3, 5);
  const iron = chip(fx, 0, 1, { lit: false });
  const tip = follow('VerdugoHierro', 'CleaverMesh', [0, 0, 1.0]);
  const reach = Math.hypot(tip(0.85)[0], tip(0.85)[2]);
  for (let j = 0; j < 3; j++) {
    const arc = slash(fx, reach - j * 0.08, 0.75, 8 - j * 2, j === 0 ? [3, 4, 5] : j === 1 ? [2, 3, 4] : [2, 2, 3], { tail: j === 2 });
    fx.add('Arc', arc, (t) => {
      if (t < 0.52 + j * 0.04 || t > 1.22 + j * 0.03) return null;
      const [x, y, z] = tip(t);
      return { p: [0, max(0.12, y), 0], r: [0, ((Math.atan2(x, z) + 0.38 + j * 0.72 - (j === 2 ? 0.38 : 0)) * 180) / PI, 0] };
    });
  }
  for (let i = 0; i < 14; i++) {
    const t0 = 0.55 + i * 0.045;
    const p = tip(t0);
    const q = tip(t0 + 0.03);
    fx.add('Spark', i % 4 ? ember : iron, toss([p[0], max(0.1, p[1]), p[2]], [(q[0] - p[0]) * 7, 1.6 + hash(i, 4), (q[2] - p[2]) * 7], t0, { lie: 0.15 }));
  }
  // El tajo: vuela derecho, abre un surco y se clava en el piso
  const V0 = 10;
  const z0 = 0.9;
  const T1 = T0 + (FAR - z0) / V0;
  const cut = [slash(fx, 1.35, 2.3, 11, [2, 3, 5]), slash(fx, 1.1, 1.9, 7, [2, 2, 3])];
  fx.add('Cut', cut[0], (t) => (t < T0 || t > T1 + 0.1 ? null : { p: [0, 0.75 - unit((t - T1 + 0.08) / 0.18) * 1.1, z0 - 1.35 + (t - T0) * V0], r: [unit((t - T1 + 0.08) / 0.18) * 30, 0, 14] }));
  fx.add('CutBack', cut[1], (t) => (t < T0 + 0.04 || t > T1 + 0.14 ? null : { p: [0, 0.7 - unit((t - T1 + 0.04) / 0.18) * 1.1, z0 - 1.45 + (t - T0 - 0.04) * V0], r: [0, 0, 14] }));
  fissure(fx, 'Furrow', 0, { from: 1, length: FAR - 1, t0: T0, speed: V0, until: 1.5, colors: [2, 4], seed: 9, width: 1.6, bend: 0.5 });
  for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1; const z = 1.3 + i * 0.6; fx.add('Clod', i % 3 ? iron : ember, toss([s * 0.12, 0.06, z], [s * (0.8 + hash(i, 2)), 1.9 + hash(i, 3), 1.2], T0 + (z - z0) / V0)); }
  burst(fx, 'End', [ember, iron], 10, [0, 0.08, FAR], T1, { out: 1.6, up: 3, seed: 8 });
  return fx.done();
}

// Rey Forjador: tres golpes de yunque; cada uno levanta más piso y el último lo abre
export function buildAnvilQuake() {
  const { hits } = POWERS.ReyForjador;
  const fx = makeFx('AnvilQuake', EMBER, { Play: 3.4 }, hits[2][0]);
  const [ember, hot, rock] = [chip(fx, 3, 5), chip(fx, 4, 5), chip(fx, 0, 1, { lit: false, n: 3 })];
  const head = follow('ReyForjador', 'HammerFace');
  hits.forEach(([t0, R], i) => {
    const [x, , z] = head(t0);
    burst(fx, 'Spark', [ember, hot, rock], 9 + i * 5, [x, 0.12, z], t0, { out: 2 + i * 0.7, up: 3 + i * 0.8, seed: i + 1 });
    ripple(fx, 'Stone', { from: 1, to: R, step: 0.8, t0, speed: 9 + i * 1.5, life: 0.27, h: 2.4 + i * 1.3, colors: [0, 1], lit: false, center: [x, z], seed: i + 2, size: 1.8 });
    ripple(fx, 'Heat', { from: 1.4, to: R, step: 0.8, t0: t0 + 0.03, speed: 9 + i * 1.5, life: 0.2, h: 1.4 + i * 0.7, colors: [2, 3], center: [x, z], seed: i + 7, size: 1.2 });
  });
  const [t2] = hits[2];
  const [x, , z] = head(t2);
  let shared;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.25;
    const length = 3.4 + hash(i, 5) * 2.2;
    fissure(fx, 'Fissure', a, { from: 0.5, length, t0: t2, speed: 11, until: 2.75, center: [x, z], colors: [2, 4], seed: i + 11, width: 2.2 });
    const far = polar(a, 0.6 + length * 0.75);
    const t0 = t2 + 0.38 + i * 0.05;
    if (i % 2 === 0) shared = fx.fire(`Geyser_${i}`, rise([x + far[0], 0, z + far[2]], 2.2, t0, 2.55 + i * 0.03, { up: 0.22, down: 0.4 }), { w: 4, d: 3, h: 11, size: 1.9, tongues: 3, seed: i + 1, material: shared });
  }
  return fx.done();
}

// ============================================================================
// ZONA 5
// ============================================================================
// Acechante: una jaula de astillas se cierra sobre él, una estela corre por el piso y lo suelta más adelante
export function buildRiftStep() {
  const power = POWERS.Acechante;
  const { at, for: wait } = power.hold;
  const { dist } = power.travel;
  const back = at + wait;
  const fx = makeFx('RiftStep', RIFT, { Play: 2.4 }, power.hits[0][0]);
  const [pink, cyan, dark] = [chip(fx, 2, 3), chip(fx, 3, 4), chip(fx, 0, 1, { lit: false })];
  const N = 12;
  const pillar = (i) => fx.shape((g) => {
    const top = 30 + Math.round(hash(i, 3) * 9);
    for (let y = 0; y <= top; y++) { const w = Math.round(3.6 * (1 - max(0, (y - top + 12) / 13))); g.fillBox(-w, y, 0, w, y, 1, hash(i, y >> 1, 4) < 0.16 ? 2 : 0).set(-w, y, 0, 3).set(w, y, 0, i % 2 ? 4 : 3); }
  }, { pivot: [0.5, 0, 0.5] });
  const H = 2.6;
  for (let i = 0; i < N; i++) {
    const shard = pillar(i);
    const a = (i / N) * TAU;
    const yaw = (a * 180) / PI;
    const put = (r, y, z, tilt) => { const [x, , dz] = polar(a, r, 0); return { p: [x, y, z + dz], r: [tilt, yaw, 0] }; };
    // Sube y se cierra; cuando él ya no está, cae al piso
    const up = 0.24 + (i % 5) * 0.03;
    fx.add('Enter', shard, (t) => (t < up || t > back - 0.2 ? null : put(mix(1.05, 0.62, smooth((t - 0.38) / 0.13)), -H * (1 - smooth((t - up) / 0.16)) - H * unit((t - at - 0.05 - (i % 3) * 0.03) / 0.24) ** 2, 0.1, mix(24, 0, smooth((t - 0.38) / 0.13)))));
    // Del otro lado sube cerrada y se abre con el salto
    const on = back - 0.24 + (i % 5) * 0.015;
    fx.add('Exit', shard, (t) => (t < on || t > back + 0.55 ? null : put(mix(0.62, 1.25, smooth((t - back) / 0.16)), -H * (1 - smooth((t - on) / 0.15)) - H * unit((t - back - 0.12 - (i % 4) * 0.03) / 0.3) ** 2, dist + 0.1, mix(0, 46, smooth((t - back) / 0.16)))));
  }
  burst(fx, 'Gone', [pink, cyan, dark], 9, [0, 0.9, -0.25], at + 0.06, { out: 1.1, up: 2, seed: 2 });
  // Va por abajo: el piso se levanta a su paso
  for (let i = 0; i < 11; i++) {
    const z = 0.2 + ((dist - 0.6) * i) / 10;
    const t0 = at + 0.06 + i * 0.043;
    const tile = fx.shape((g) => { const x = Math.round(sin(i * 1.7) * 2); g.fillBox(x - 3, 0, -2, x + 3, 0, 2, 1).fillBox(x - 1, 0, -2, x + 1, 2, 1, 2).fillBox(x, 2, -1, x, 3, 1, 3).set(x, 4, 0, 4); }, { pivot: [0.5, 0, 0.5] });
    fx.add('Under', tile, (t) => { const u = (t - t0) / 0.26; return u <= 0 || u >= 1 ? null : { p: [0, -0.4 + 0.4 * sin(PI * u) ** 0.6, z] }; });
  }
  // El corte en cruz sale de las hojas, avanza y se clava
  const T = power.hits[0][0];
  const blade = follow('Acechante', 'Torso', [0, 0.55, 0.45])(T);
  const cross = slash(fx, 0.85, 2.2, 5, [2, 3, 5]);
  for (const s of [-1, 1]) fx.add('Cross', cross, (t) => {
    const u = (t - T) / 0.34;
    if (u < 0 || u > 1) return null;
    return { p: [0, blade[1] - max(0, u - 0.55) * 3.4, blade[2] - 0.5 + u * 1.5], r: [0, 0, s * 48] };
  });
  burst(fx, 'Chip', [pink, cyan], 10, [0, blade[1], blade[2] + 0.4], T + 0.02, { out: 2, up: 2.2, arc: PI, seed: 7 });
  return fx.done();
}

const BLOOM = ['#123a34', '#1c7a5a', '#32d882', '#b8ffd0', '#59e6e0', '#e04bc8'];
// Medusa: junta motas del piso en la campana y las suelta; donde cae cada una brota una cruz
export function buildVoidBloom() {
  const [T, R] = POWERS.MedusaVacio.hits[0];
  const fx = makeFx('VoidBloom', BLOOM, { Play: 2.4 }, T);
  const mote = chip(fx, 2, 3);
  const core = follow('MedusaVacio', 'JellyCore');
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    const t0 = 0.02 + (i % 7) * 0.045;
    fx.add('Gather', mote, (t) => {
      const u = (t - t0) / 0.42;
      if (u < 0 || u > 1) return null;
      const to = core(t);
      const r = (1.5 + hash(i, 2)) * (1 - u) ** 1.2;
      return { p: [to[0] + sin(a + u * 3) * r, mix(-0.08, to[1], u ** 1.6), to[2] + cos(a + u * 3) * r], r: [0, u * 360, 0] };
    });
  }
  ripple(fx, 'Wave', { from: 0.7, to: R, step: 0.43, t0: T, speed: 6.5, life: 0.2, h: 3.4, colors: [1, 2] });
  ripple(fx, 'Echo', { from: 0.7, to: R * 0.75, step: 0.86, t0: T + 0.22, speed: 6.5, life: 0.16, h: 1.8, colors: [0, 4], seed: 5 });
  // Flor en el piso: los pétalos salen de abajo del cuerpo y vuelven
  const petal = fx.shape((g) => { for (let z = 0; z <= 18; z++) { const w = Math.round(sin((z / 18) * PI) ** 0.8 * 4); g.fillBox(-w, 0, z, w, 0, z, 1); if (w > 1) g.fillBox(-w + 1, 1, z, w - 1, 1, z, 2); g.set(0, 1, z, 3); } }, { pivot: [0.5, 0, 0] });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    fx.add('Petal', petal, (t) => (t < T || t > 1.95 ? null : { p: polar(a, 0.25, -0.16 + 0.17 * smooth((t - T - (i % 2) * 0.05) / 0.12) - 0.18 * smooth((t - 1.6 - (i % 2) * 0.08) / 0.25)), r: [0, (a * 180) / PI, 0] }));
  }
  const cross = fx.shape((g) => g.fillBox(-1, 0, -1, 1, 8, 1, 2).fillBox(-4, 3, -1, 4, 5, 1, 2).fillBox(-1, 3, 1, 1, 5, 1, 3).fillBox(0, 1, 1, 0, 7, 1, 3), { pivot: [0.5, 0, 0.5] });
  const from = core(T);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.2;
    const r = i % 3 === 0 ? 1.9 : i % 3 === 1 ? 3.1 : 4.3;
    const fly = 0.42 + r * 0.05;
    const to = polar(a, r);
    const up = (0 - from[1] + 4.75 * fly * fly) / fly;
    fx.add('Seed', mote, toss([from[0], from[1], from[2]], [to[0] / fly, up, to[2] / fly], T, { lie: 0, half: 0.04 }));
    const t0 = T + fly;
    fx.add('Cross', cross, (t) => { const u = (t - t0) / 0.85; return u < 0 || u > 1 ? null : { p: [to[0], -0.6 + 0.85 * sin(PI * u) ** 0.55, to[2]], r: [0, u * 180, 0] }; });
  }
  return fx.done();
}

const CRYSTAL = ['#4f4c68', '#7d7a99', '#1f7f94', '#59e6e0', '#b4fff8', '#ffffff'];
// Centinela: crecen cristales delante suyo y una luz los recorre mientras aguanta. End: se quiebran
export function buildCrystalBulwark() {
  const { hold, hits: [[T]] } = POWERS.CentinelaCristal;
  const LOOP = 1.2;
  const fx = makeFx('CrystalBulwark', CRYSTAL, { Play: hold.at, Loop: LOOP, End: 1.2 }, T);
  const [glass, rock] = [chip(fx, 3, 5), chip(fx, 0, 1, { lit: false })];
  for (let i = 0; i < 5; i++) fissure(fx, 'Crack', (i - 2) * 0.55, { from: 0.7, length: 0.9, t0: 0.42, speed: 5, until: 0.85, colors: [2, 4], seed: i + 1 });
  burst(fx, 'Dust', [rock, glass], 10, [0, 0.06, 0.9], T, { out: 1.7, up: 1.9, arc: PI, seed: 3, lie: 0.02 });
  const N = 9;
  for (let i = 0; i < N; i++) {
    const c = i - (N - 1) / 2;
    const a = c * 0.36;
    const tall = Math.round(23 - Math.abs(c) * 2.6 + (i % 2) * 4);
    const w = 3 + (i % 2);
    const spike = [
      fx.shape((g) => { for (let y = 0; y <= tall; y++) { const r = Math.round(w * (y > tall - 8 ? (tall - y) / 8 : 1)); g.fillBox(-r, y, -Math.min(r, 2), r, y, Math.min(r, 2), 2).fillBox(-r, y, 0, Math.max(-r, -r + 1), y, Math.min(r, 2), 3); if (r > 1) g.fillBox(0, y, Math.min(r, 2), r - 1, y, Math.min(r, 2), y % 7 === 3 ? 4 : 3); } g.fillBox(0, tall - 3, 0, 0, tall + 1, 0, 5); }, { pivot: [0.5, 0, 0.5] }),
      fx.shape((g) => g.fillBox(-3, 0, -2, 3, 1, 2, 0).fillBox(-2, 2, -1, 2, 2, 2, 1).set(-4, 0, 1, 1).set(4, 0, 0, 1), { lit: false, size: 0.9, pivot: [0.5, 0, 0.5] }),
    ];
    const deep = tall * V + 0.2;
    const [x, , z] = polar(a, 1.5);
    const r = [8, (a * 180) / PI, -c * 3];
    const t0 = T + Math.abs(c) * 0.045;
    const t1 = 0.12 + (N - 1 - i) * 0.03 + (i % 2) * 0.14;
    fx.add('Spike', spike, {
      Play: (t) => { const f = (t - t0) / 0.13; return f < 0 ? null : { p: [x, -deep * (1 - smooth(f)) + (f > 1 ? 0.07 * Math.exp(-(f - 1) * 1.6) * cos((f - 1) * 2.4) * unit(1.6 - (f - 1) * 0.5) * (t < hold.at - 0.02 ? 1 : 0) : 0), z], r }; },
      Loop: () => ({ p: [x, 0, z], r }),
      End: (t) => (t > t1 + 0.4 ? null : { p: [x + (t < t1 ? sin(t * 90 + i) * 0.012 : 0), -deep * unit((t - t1) / 0.38) ** 2, z], r }),
    });
  }
  // Banda de luz que sube y baja por los cristales
  const band = slash(fx, 1.66, 2.9, 1, [4, 4, 5]);
  const level = (t) => 0.62 - 0.52 * cos((t / LOOP) * TAU);
  fx.add('Scan', band, {
    Play: (t) => (t < 0.95 ? null : { p: [0, mix(-0.1, 0.1, smooth((t - 0.95) / 0.18)), 0] }),
    Loop: (t) => ({ p: [0, level(t), 0] }),
    End: (t) => (t > 0.16 ? null : { p: [0, mix(0.1, -0.1, t / 0.15), 0] }),
  });
  for (let i = 0; i < 12; i++) { const a = (i / 11 - 0.5) * 2.7; const p = polar(a, 1.55, 0.7 + hash(i, 3) * 0.7); fx.add('Shatter', i % 3 ? glass : rock, { End: toss(p, [sin(a) * 1.8, 1.6 + hash(i, 5) * 1.4, cos(a) * 1.8], 0.12 + hash(i, 6) * 0.2, { lie: 0.1 }) }); }
  return fx.done();
}

// Heraldo: se abre un remolino dentro de los anillos y escupe dos cometas; de cada pozo que dejan sale un enemigo
export function buildRiftGate() {
  const { hits } = POWERS.HeraldoGrieta;
  const fx = makeFx('RiftGate', RIFT, { Play: 2.9 }, hits[0][0]);
  const [pink, cyan, dark] = [chip(fx, 2, 3), chip(fx, 3, 4), chip(fx, 0, 1, { lit: false })];
  const gate = follow('HeraldoGrieta', 'Ring_1');
  // Tres cuadros de apertura, como el fuego: chico, mediano y entero
  const steps = [[5, 0.52, 0.62], [9, 0.62, 0.72], [14, 0.72, 1.38], [9, 1.38, 1.46], [5, 1.46, 1.54]];
  for (const [r, t0, t1] of steps) {
    const swirl = fx.shape((g) => {
      for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) {
        const d = Math.hypot(x, y);
        if (d > r + 0.3) continue;
        const s = (((Math.atan2(y, x) + d * 0.42) / TAU) * 3 + 9) % 1;
        g.set(x, y, 0, d > r - 1.2 ? 4 : d < 2 ? 5 : s < 0.2 ? 3 : s < 0.45 ? 2 : s < 0.7 ? 1 : 0);
      }
    });
    fx.add('Swirl', swirl, (t) => (t < t0 || t >= t1 ? null : { p: gate(t), r: [0, 0, t * 420] }));
  }
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    const t0 = 0.4 + (i % 6) * 0.06;
    fx.add('Pull', i % 3 ? pink : cyan, (t) => {
      const u = (t - t0) / 0.4;
      if (u < 0 || u > 1) return null;
      const to = gate(t);
      const r = 1.7 * (1 - u) ** 1.3;
      return { p: [to[0] + sin(a + u * 3) * r, max(-0.08, to[1] + cos(a + u * 3) * r), to[2] + 0.5 * (1 - u)], r: [u * 300, 0, u * 300] };
    });
  }
  const mouth = gate(0.97);
  burst(fx, 'Spit', [pink, cyan, dark], 10, mouth, 0.97, { out: 1.9, up: 2, arc: PI * 0.8, seed: 4 });
  const comet = fx.shape((g) => { g.fillSphere(0, 0, 0, 3.6, 1).fillBox(-1, -1, 3, 1, 1, 4, 5); for (let i = 0; i < 4; i++) g.fillBox(-3 + i, -1, -4 - i * 2, 3 - i, 1, -3 - i * 2, i % 2 ? 3 : 2); g.fillBox(0, 0, -13, 0, 0, -10, 4); });
  hits.forEach(([land, z], i) => {
    const t0 = 0.97 + i * 0.12;
    const T = land - t0;
    const vy = (0.05 - mouth[1] + 4.75 * T * T) / T;
    const vz = (z - mouth[2]) / T;
    fx.add('Comet', comet, (t) => { const u = t - t0; return u < 0 || u > T + 0.08 ? null : { p: [mouth[0] * (1 - u / T), mouth[1] + vy * u - 4.75 * u * u, mouth[2] + vz * u], r: [(-Math.atan2(vy - 9.5 * u, vz) * 180) / PI, 0, u * 500] }; });
    burst(fx, 'Land', [pink, dark, cyan], 8, [0, 0.08, z], land, { out: 1.6, up: 2.8, seed: i + 6 });
    ripple(fx, 'Ring', { from: 0.75, to: 1.6, step: 0.4, t0: land, speed: 4, h: 2, colors: [2, 4], center: [0, z], seed: i + 3, size: 1 });
    // El pozo por el que sale el enemigo
    const pit = fx.shape((g) => { for (let x = -11; x <= 11; x++) for (let q = -11; q <= 11; q++) { const d = Math.hypot(x, q) + hash(x, q) * 1.2; if (d < 11.5) g.set(x, 0, q, d > 10 ? 4 : d > 8.6 ? 3 : d > 6 ? 1 : 0); } }, { pivot: [0.5, 0, 0.5] });
    fx.add('Pit', pit, (t) => { const s = rise([0, 0.0, z], 0.1, land, 2.5 + i * 0.08, { up: 0.06, down: 0.2 })(t); return s && { p: s.p, r: [0, (t - land) * 80, 0] }; });
  });
  return fx.done();
}

// Devorador: arranca pedazos del piso en un cono y se los traga
export function buildVoidMaw() {
  const { hits: [[T, R]], cone } = POWERS.Devorador;
  const half = (cone * PI) / 180;
  const fx = makeFx('VoidMaw', RIFT, { Play: 2.5 }, T);
  const maw = follow('Devorador', 'Maw');
  const streak = fx.shape((g) => g.fillBox(0, 0, -6, 0, 0, 6, 3).fillBox(-1, 0, -1, 1, 0, 5, 3).fillBox(0, -1, 0, 0, 1, 5, 4).fillBox(0, 0, 6, 0, 0, 7, 5));
  const rocks = [chip(fx, 0, 1, { lit: false, n: 3 }), chip(fx, 1, 0, { lit: false, n: 4 })];
  const fly = (i, t0, dur, a, r, swirl) => (t) => {
    const at = (time) => {
      const u = unit((time - t0) / dur);
      const to = maw(min(time, 1.72));
      const f = u ** 1.9;
      const from = polar(a, r, -0.15);
      const p = mix3(from, to, f);
      const w = sin(u * PI) * swirl;
      return [p[0] + sin(u * 9 + i) * w, max(-0.15, p[1] + sin(PI * u ** 0.7) * 0.9 + cos(u * 9 + i) * w), p[2]];
    };
    if (t < t0 || t > t0 + dur) return null;
    const [p, q] = [at(t), at(t + 0.03)];
    const d = q.map((v, k) => v - p[k]);
    return { p, r: [(-Math.atan2(d[1], Math.hypot(d[0], d[2])) * 180) / PI, 0, 0], yaw: Math.atan2(d[0], d[2]) };
  };
  // Primero gira hacia la boca y después se inclina: el orden de los ejes importa
  const turned = (path) => (t) => { const s = path(t); if (!s) return null; const e = new THREE.Euler((s.r[0] * PI) / 180, s.yaw, 0, 'YXZ').reorder('XYZ'); return { p: s.p, r: [e.x, e.y, e.z].map((v) => (v * 180) / PI) }; };
  for (let i = 0; i < 26; i++) {
    const a = (hash(i, 1) - 0.5) * 2 * half;
    fx.add('Streak', streak, turned(fly(i, 0.78 + i * 0.022, 0.42 + hash(i, 4) * 0.12, a, mix(R * 0.45, R, hash(i, 2)), 0.25)));
  }
  for (let i = 0; i < 14; i++) {
    const a = (hash(i, 11) - 0.5) * 2 * half;
    const t0 = 0.82 + i * 0.03;
    const path = fly(i, t0, 0.48, a, mix(2.6, R * 0.8, hash(i, 12)), 0.12);
    fx.add('Rock', rocks[i % 2], (t) => { const s = path(t); return s && { p: s.p, r: [(t - t0) * 700, (t - t0) * 400, 0] }; });
  }
  ripple(fx, 'Pull', { from: 2, to: R, step: 0.8, t0: 0.84, speed: 13, life: 0.24, h: 2.6, colors: [1, 2], half, inward: true, size: 1.3 });
  ripple(fx, 'PullB', { from: 2, to: R, step: 0.8, t0: 1.14, speed: 14, life: 0.2, h: 1.8, colors: [2, 3], half, inward: true, seed: 6, size: 1.1 });
  const [mx, , mz] = maw(1.8);
  ripple(fx, 'Gulp', { from: 0.9, to: 2.4, step: 0.5, t0: 1.8, speed: 6, h: 2.4, colors: [1, 3], center: [mx, mz * 0.6], seed: 8 });
  burst(fx, 'Crumb', [...rocks, chip(fx, 3, 4)], 10, maw(1.8), 1.8, { out: 1.8, up: 1.4, seed: 5 });
  return fx.done();
}

// Torreta con el alcance recortado: las esquinas de su radio se cierran sobre ella
export function buildRangeDrained() {
  const DUR = 1.6;
  const fx = makeFx('RangeDrained', RIFT, { Play: DUR }, 0.05);
  const corner = fx.shape((g) => g.fillBox(0, 0, 0, 9, 0, 1, 2).fillBox(0, 0, 0, 1, 0, 9, 2).fillBox(0, 1, 0, 7, 1, 0, 3).fillBox(0, 1, 0, 0, 1, 7, 3).set(0, 1, 0, 4), { pivot: [0, 0, 0] });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    const a = (i / 4) * TAU + PI / 4;
    const t0 = j * (DUR / 2);
    // Sale en el borde, se cierra y se hunde junto a la base
    fx.add('Corner', corner, (t) => { const u = (t - t0) / (DUR / 2); if (u < 0 || u >= 1) return null; const [x, , z] = polar(a, mix(1.75, 0.85, smooth(u)) ); return { p: [x, -0.14 + 0.15 * min(1, u * 6, (1 - u) * 6), z], r: [0, 180 + i * 90 , 0] }; });
  }
  const icon = [fx.shape((g) => { for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; g.set(Math.round(cos(a) * 6), Math.round(sin(a) * 6), 0, 3); } g.fillBox(-1, -1, 0, 1, 1, 0, 5); })];
  fx.add('Icon', icon, (t) => ({ p: [0, 2.1 + sin((t / DUR) * TAU) * 0.05, 0], r: [0, 0, 0] }));
  const arrow = fx.shape((g) => g.fillBox(-2, 2, 0, 2, 2, 0, 4).fillBox(-1, 1, 0, 1, 1, 0, 4).fillBox(0, 0, 0, 0, 0, 0, 4), { pivot: [0.5, 0, 0.5] });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; fx.add('Arrow', arrow, (t) => { const r = 0.62 - 0.14 * (0.5 - 0.5 * cos((t / DUR) * TAU * 2)); return { p: [sin(a) * r, 2.1 + sin((t / DUR) * TAU) * 0.05 + cos(a) * r, 0.02], r: [0, 0, (-a * 180) / PI] }; }); }
  const built = fx.done();
  built.animations[0].name = 'Loop';
  built.animations[0].tracks = built.animations[0].tracks.filter((t) => t.name !== 'Release.scale');
  built.group.remove(built.group.getObjectByName('Release'));
  return built;
}

// ============================================================================
// JEFE FINAL
// ============================================================================
// Rey Escindido: el piso se abre entre las mitades, cada una hace crecer su reino y una cadena las une al núcleo
export function buildSunderedCrown() {
  const colors = ['#1b1722', '#3d3450', '#a81f34', '#ff4a68', '#2f62b4', '#7cc0ff', '#d8ac4c', '#fff3cf', '#e9e2d2'];
  const [T] = POWERS.ReyEscindido.hits[0];
  const fx = makeFx('SunderedCrown', colors, { Play: 4 }, T);
  const sides = [['L', 1, [4, 5], [8, 6]], ['R', -1, [2, 3], [0, 1]]];
  for (const z of [0, PI]) fissure(fx, 'Rift', z, { from: 0, length: 4, t0: 0.32, speed: 9, until: 2.95, colors: [6, 7], seed: z ? 3 : 1, width: 2.6 });
  const core = follow('ReyEscindido', 'RiftCore');
  for (const [side, s, glow, stone] of sides) {
    const face = (s * PI) / 2;
    ripple(fx, `Realm${side}`, { from: 1.1, to: 5, step: 0.48, t0: T, speed: 7, life: 0.2, h: 4, colors: glow, face, half: PI / 2 - 0.05, seed: s + 3 });
    burst(fx, `Shard${side}`, [chip(fx, ...glow), chip(fx, stone[0], stone[1], { lit: false })], 11, [s * 0.5, 0.9, 0], T, { out: 2.6, up: 3, arc: PI, face, seed: s + 5 });
    for (let i = 0; i < 7; i++) {
      const a = face + (i - 3) * 0.4;
      const r = 2.5 + (i % 2) * 0.7;
      const tall = 9 + Math.round(hash(i, s + 2) * 7);
      const spike = [
        fx.shape((g) => { for (let y = 0; y <= tall; y++) { const w = Math.round(3 * (1 - y / tall)); g.fillBox(-w, y, -w, w, y, w, stone[y % 5 === 4 ? 1 : 0]); } if (s < 0) g.fillBox(1, tall - 4, 0, 3, tall - 3, 0, 1); }, { lit: false, size: 0.9, pivot: [0.5, 0, 0.5] }),
        fx.shape((g) => { for (let y = 1; y < tall; y += 3) g.fillBox(-1, y, 3 - Math.round((y / tall) * 3), 0, y + 1, 3 - Math.round((y / tall) * 3), glow[1]); g.fillBox(0, tall, 0, 0, tall + 1, 0, glow[1]); }, { size: 0.9, pivot: [0.5, 0, 0.5] }),
      ];
      const [x, , z] = polar(a, r);
      fx.add(`Spike${side}`, spike, rise([x, 0, z], tall * V + 0.2, T + (r - 1.1) / 7 + Math.abs(i - 3) * 0.02, 2.7 + (i % 4) * 0.05, { r: [14, (a * 180) / PI, 0] }));
    }
    // Eslabones de la cadena: con las mitades juntas quedan adentro del cuerpo
    const link = fx.shape((g) => g.fillBox(-1, -1, 0, 1, 1, 0, glow[1]).clearBox(0, 0, 0, 0, 0, 0).set(-2, 0, 0, glow[0]).set(2, 0, 0, glow[0]), { size: 0.9 });
    const half = follow('ReyEscindido', `Half_${side}`, [0, 0.72, 0]);
    for (let i = 0; i < 6; i++) fx.add(`Chain${side}`, link, (t) => {
      if (t < 0.55 || t > 3.12) return null;
      const f = (i + 1) / 6.5;
      const p = mix3(core(t), half(t), f);
      return { p: [p[0], p[1] - sin(PI * f) * 0.1 + sin(t * 7 + i) * 0.02, p[2]], r: [i % 2 ? 90 : 0, 0, sin(t * 5 + i) * 8] };
    });
  }
  // Se vuelve a cerrar
  ripple(fx, 'Join', { from: 0.9, to: 2.6, step: 0.42, t0: 3.15, speed: 6, h: 2.6, colors: [6, 7], seed: 9 });
  burst(fx, 'JoinChip', [chip(fx, 6, 7)], 9, [0, 0.8, 0], 3.15, { out: 1.8, up: 2.6, seed: 9 });
  return fx.done();
}
