// Decorado de cada zona. Va agrupado alrededor de los santuarios: pocas piezas, cada una con su propia escena animada.
import { hash } from '../enemies/voxelDetail.js';
import { makeKit, steps } from '../enemies/enemyKit.js';
import { crack, rivets } from './relief/parts.js';

const PALETTE = {
  hex: [
    '#6b4a30', '#432d1e', '#8a6844', // 0-2: madera, oscura, clara
    '#7c8583', '#535b5c', '#a3aca6', // 3-5: lápida
    '#e3dac2', '#a69a7e', // 6-7: hueso
    '#3b2a33', '#22161e', // 8-9: piedra gótica
    '#c22a42', '#7c1629', // 10-11: rosa
    '#4d5e3a', '#33402a', // 12-13: hojas
    '#2d2628', '#4b4142', // 14-15: basalto
    '#5f606b', '#383943', // 16-17: hierro
    '#ff8424', // 18: brasa
    '#8f8abf', '#625d92', '#cfcaf2', // 19-21: roca de la Grieta
    '#cc9a40', // 22: oro
    '#121016', // 23: hueco
    '#6a9b45', // 24: pintura goblin
    '#d8c9a2', '#b8503c', // 25-26: tallo y sombrero de hongo
    '#1c1a22', // 27: cuervo, murciélago
    '#8d8a92', // 28: humo
    '#a07c54', // 29: cuerda
  ],
  kinds: 'wood wood wood stone stone stone bone bone stone stone cloth cloth fur fur stone stone metal metal glow stone stone stone metal - - bone cloth fur - wood',
};
const C = { WOOD: 0, WOOD_D: 1, WOOD_L: 2, GRAVE: 3, GRAVE_D: 4, GRAVE_L: 5, BONE: 6, BONE_D: 7, GOTH: 8, GOTH_D: 9, ROSE: 10, ROSE_D: 11, LEAF: 12, LEAF_D: 13, BASALT: 14, BASALT_L: 15, IRON: 16, IRON_D: 17, EMBER: 18, RIFT: 19, RIFT_D: 20, RIFT_L: 21, GOLD: 22, DARK: 23, GREEN: 24, STEM: 25, CAP: 26, CROW: 27, SMOKE: 28, ROPE: 29 };
// Lado del voxel: define el tamaño de todo el decorado
const V = 0.04;
const OFF = 0.001;
const MID = [0.5, 0.5, 0.5];
const LR = [1, -1];
const TAU = Math.PI * 2;
const kitOf = (id) => {
  const k = makeKit(id, V, PALETTE, { roughness: 0.88, metalness: 0.06 });
  /** Cubitos sueltos: chispas, pétalos, luciérnagas. fn(t, i, n) => { p, r, s } */
  k.bits = (name, n, paint, dur, fn, { size = 1, parent = null } = {}) => Array.from({ length: n }, (_, i) => {
    const m = `${name}_${i}`;
    if (typeof paint === 'number') k.mesh(m, parent, (g) => g.set(0, 0, 0, paint), { pivot: MID });
    else k.lit(m, parent, paint, (g) => g.set(0, 0, 0, 0), { pivot: MID, size });
    return k.bake(m, dur, (t) => fn(t, i, n));
  }).flat();
  k.part = (name, parent, at, draw, opts) => { const n = k.node(name, parent, at); k.mesh(`${name}Mesh`, n, draw, opts); return n; };
  k.idle = (dur, tracks) => k.clip('Idle', dur, tracks.flat()).done();
  return k;
};
const cyc = (t, dur, i = 0, n = 1, times = 1) => ((((t / dur) * times + i / n) % 1) + 1) % 1;
const swell = (f, size = 1) => Math.max(OFF, Math.sin(f * Math.PI) * size);
const sin = (t, dur, times = 1, ph = 0) => Math.sin((t / dur) * TAU * times + ph);
/** Llama: nunca repite el mismo alto dos veces seguidas, y el ciclo empalma. */
const flame = (k, name, dur, seed = 1, amp = 0.45) => { const n = Math.round(dur * 7); return k.scl(name, steps(n, dur), Array.from({ length: n + 1 }, (_, i) => [1 + (hash(i % n, seed, 7) - 0.5) * 0.2, 0.85 + hash(i % n, seed, 3) * amp, 1])); };
/** Montículo de base, para que ninguna pieza parezca apoyada en el aire. */
const mound = (g, r, h, colors, seed = 1) => { for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) { const d = Math.hypot(x, z) / r; const y = Math.round((1 - d * d) * h + hash(x >> 1, seed, z >> 1) * 1.4 - 0.5); if (d <= 1 && y >= 0) g.fillBox(x, 0, z, x, y, z, colors[Math.floor(hash(x, seed + 4, z) * colors.length)]); } };
/** Alas que baten: dos nodos espejados. */
const wings = (k, id, parent, at, span, color, depth = 1) => LR.map((s) => { const n = `${id}_${s > 0 ? 'L' : 'R'}`; k.part(n, parent, [s * at[0], at[1], at[2]], (g) => { g.fillBox(0, 0, -depth, s * (span - 1), 0, depth, color).fillBox(s * span, 0, -depth, s * span, 0, 0, color); }, { pivot: MID }); return [n, s]; });

// ============================================================================
// ZONA 1 — campamento goblin
// ============================================================================
/** Tótem: las tres cabezas giran por turnos, como si vigilaran, y alrededor vuelan luciérnagas. */
export function buildPropGoblinTotem() {
  const k = kitOf('PropGoblinTotem');
  const T = 8;
  const eyes = k.glow('Eyes', 0xc8ff6a, 0x7ad020, 1.8);
  k.mesh('TotemBase', null, (g) => { mound(g, 9, 2, [C.LEAF, C.LEAF_D, C.WOOD_D]); g.fillBox(-4, 0, -4, 4, 3, 4, C.WOOD_D); for (const [x, z] of [[7, 3], [-7, 2], [5, -6], [-5, -6], [1, 8]]) g.fillBox(x - 1, 0, z - 1, x + 1, 2, z, C.GRAVE_D).set(x, 3, z, C.GRAVE); });
  const head = (name, y, w, draw) => k.part(name, null, [0, y, 0], (g) => { g.fillBox(-w, 0, -w, w, 7, w, C.WOOD).fillBox(-w, 0, -w, w, 0, w, C.WOOD_D).fillBox(-w, 7, -w, w, 7, w, C.ROPE); draw(g, w); });
  const a = head('TotemLow', 4, 4, (g, w) => { g.fillBox(-3, 1, w + 1, 3, 2, w + 1, C.DARK).fillBoxSymX(1, 2, w + 2, 1, 3, w + 2, C.BONE).set(3, 2, w + 2, C.BONE).set(-3, 2, w + 2, C.BONE).fillBox(-1, 3, w + 1, 1, 4, w + 1, C.WOOD_L).fillBoxSymX(2, 6, w + 1, 4, 6, w + 1, C.GREEN); });
  const b = head('TotemMid', 12, 5, (g, w) => { g.fillBox(-4, 5, w + 1, 4, 6, w + 1, C.GREEN).fillBox(-1, 2, w + 1, 1, 4, w + 2, C.WOOD_L).fillBox(-3, 1, w + 1, 3, 1, w + 1, C.DARK).fillBoxSymX(6, 2, -1, 9, 5, 0, C.WOOD_L).fillBoxSymX(10, 4, -1, 11, 6, 0, C.WOOD).fillBoxSymX(9, 1, -1, 9, 1, -1, C.GOLD); });
  const c = head('TotemTop', 20, 4, (g, w) => { g.fillBox(-1, 1, w + 1, 1, 3, w + 3, C.GREEN).fillBox(-3, 0, w + 1, 3, 0, w + 1, C.BONE).fillBoxSymX(3, 8, 0, 4, 9, 1, C.BONE).fillBoxSymX(4, 10, 0, 5, 11, 0, C.BONE).setSymX(5, 12, 0, C.BONE_D).fillBox(-1, 8, -1, 1, 9, 1, C.CAP); });
  for (const [n, p, y, w, x] of [['Low', a, 4, 4, 2], ['Mid', b, 3, 5, 3], ['Top', c, 4, 4, 2]]) k.lit(`Eyes${n}`, p, eyes, (g) => g.setSymX(x, 0, 0, 0).setSymX(x + 1, 0, 0, 0), { at: [0, y, w + 1] });
  const look = (t, i) => { const f = (t + T - i * 0.7) % T; return f < 1 ? sin(f, 4) * 55 : f < 2.6 ? 55 : f < 3.6 ? 55 * Math.cos((f - 2.6) * Math.PI) : f < 5.4 ? -55 : f < 6.4 ? -55 * Math.cos(((f - 5.4) * Math.PI) / 2) : 0; };
  return k.idle(T, [
    ...['TotemLow', 'TotemMid', 'TotemTop'].map((n, i) => k.bake(n, T, (t) => ({ r: [0, look(t, i) * (i === 1 ? -0.6 : 1), 0] }))),
    ...['Low', 'Mid', 'Top'].map((n, i) => k.bake(`Eyes${n}`, T, (t) => ({ s: [1, (t + i) % 4 > 3.8 ? 0.1 : 1, 1] }))),
    k.bits('Firefly', 6, eyes, T, (t, i, n) => { const f = t / T; const r = 9 + (i % 3) * 2; const s = i % 2 ? 1 : -1; return { p: [Math.cos(f * TAU * s + i) * r, 8 + i * 3 + sin(t, T, 3, i) * 3, Math.sin(f * TAU * s + i) * r], s: 0.35 + Math.max(0, sin(t, T, 6, i * 2)) * 0.65 }; }, { size: 0.8 }),
  ]);
}
/** Tocón: un hacha clavada que todavía vibra, hongos que respiran y una mariposa que se posa en el mango. */
export function buildPropStump() {
  const k = kitOf('PropStump');
  const T = 8;
  k.mesh('StumpMesh', null, (g) => {
    mound(g, 11, 1, [C.LEAF, C.LEAF_D]);
    for (let y = 0; y <= 9; y++) g.fillCylinderY(0, 0, y, y, y < 2 ? 7.4 : 6.2, y % 4 === 3 ? C.WOOD_D : C.WOOD);
    g.fillCylinderY(0, 0, 10, 10, 6.2, C.WOOD_D).fillCylinderY(0, 0, 10, 10, 5, C.WOOD_L).fillCylinderY(0, 0, 10, 10, 3.4, C.ROPE).fillCylinderY(0, 0, 10, 10, 2, C.WOOD_L);
    for (const [x, z, dx, dz] of [[7, 2, 1, 0], [-7, -1, -1, 0], [2, 7, 0, 1], [-3, -7, 0, -1]]) for (let i = 0; i < 4; i++) g.fillBox(x + dx * i, 0, z + dz * i, x + dx * i + 1, 3 - i, z + dz * i + 1, C.WOOD_D);
    // Astillas y leña cortada
    for (const [x, z] of [[9, 7], [-8, 8], [6, 9]]) g.fillBox(x, 1, z, x + 2, 1, z, C.WOOD_L);
    g.fillBox(-12, 1, 3, -9, 3, 5, C.WOOD).fillBox(-12, 1, 6, -9, 3, 8, C.WOOD).fillBox(-12, 4, 4, -9, 6, 6, C.WOOD).fillBox(-9, 2, 4, -9, 2, 4, C.WOOD_L);
  }, { relief: (g) => crack(g, [[-6, 21, 1], [0, 21, 3], [7, 21, 0]], C.WOOD_D) });
  const axe = k.part('Axe', null, [2, 10, 0], (g) => g.fillBox(0, 1, 0, 0, 14, 0, C.WOOD_L).fillBox(0, 3, 0, 0, 5, 0, C.ROPE).fillBox(-1, -1, -1, 1, 3, 1, C.IRON_D).fillBox(-5, -2, 0, -2, 4, 0, C.IRON).fillBox(-6, -3, 0, -6, 5, 0, C.GRAVE_L).set(0, 15, 0, C.GOLD));
  const caps = [[7, 4, 5, 1], [9, 1, 3, 0.7], [5, 6, 7, 0.85], [-6, 4, 5, 0.8]].map(([x, y, z, s], i) => { const n = k.part(`Mushroom_${i}`, null, [x, y, z], (g) => g.fillBox(0, 0, 0, 0, 2, 0, C.STEM).fillBox(-2, 3, -2, 2, 3, 2, C.CAP).fillBox(-1, 4, -1, 1, 4, 1, C.CAP).set(-1, 4, 1, C.BONE).set(2, 3, 0, C.BONE).set(0, 4, -1, C.BONE)); n.scale.setScalar(s); return [`Mushroom_${i}`, s, i]; });
  const fly = k.node('Butterfly', null, [2, 27, 0]);
  k.mesh('ButterflyBody', fly, (g) => g.fillBox(0, 0, -1, 0, 0, 1, C.DARK), { pivot: MID });
  const w = wings(k, 'ButterflyWing', fly, [0.5, 0, 0], 3, C.GOLD);
  axe.rotation.z = -0.35;
  const away = (t) => Math.max(0, Math.min(1, (t - 2.5) / 0.8, (7.6 - t) / 0.8));
  return k.idle(T, [
    // El temblor se apaga: vuelve a empezar con cada ciclo
    k.bake('Axe', T, (t) => ({ r: [0, 0, -20 + Math.sin(t * 26) * 5 * Math.exp(-t * 1.6)] }), 30),
    ...caps.map(([n, s, i]) => k.bake(n, T, (t) => { const v = sin(t, T, 3, i * 1.6) * 0.08; return { s: [s * (1 + v), s * (1 - v), s * (1 + v)] }; })),
    k.bake('Butterfly', T, (t) => { const f = away(t); const a = t * 2.3; return { p: [6.8 + Math.cos(a) * 9 * f, 25 + f * (4 + Math.sin(t * 5) * 3), Math.sin(a) * 9 * f], r: [0, -a * 57.3 * f, 0] }; }),
    ...w.map(([n, s]) => k.bake(n, T, (t) => ({ r: [0, 0, s * (away(t) > 0.05 ? Math.sin(t * 22) * 60 : 50 + sin(t, T, 6) * 22)] }), 30)),
  ]);
}
/** Empalizada: estandarte al viento, cráneo colgado y una fogata con la olla al fuego. */
export function buildPropSpikes() {
  const k = kitOf('PropSpikes');
  const T = 4;
  k.mesh('SpikesMesh', null, (g) => {
    mound(g, 12, 1, [C.LEAF_D, C.WOOD_D, C.LEAF], 3);
    for (let i = -4; i <= 4; i++) { const h = 12 + Math.floor(hash(i, 4, 1) * 7); const x = i * 3; g.fillBox(x - 1, 0, -7, x + 1, h, -5, i % 2 ? C.WOOD : C.WOOD_L).fillBox(x, h + 1, -6, x, h + 2, -6, C.WOOD_L).set(x, h + 3, -6, C.BONE).fillBox(x - 1, 9, -4, x + 1, 9, -4, C.ROPE); }
    g.fillBox(-13, 8, -4, 13, 8, -4, C.WOOD_D).fillBox(-12, 0, -4, -12, 26, -4, C.WOOD).fillBox(-12, 26, -4, -5, 26, -4, C.WOOD_D).set(-12, 27, -4, C.GOLD);
    // Fogata: piedras, leños y trípode
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; g.fillBox(Math.round(4 + Math.cos(a) * 5), 0, Math.round(4 + Math.sin(a) * 5), Math.round(4 + Math.cos(a) * 5) + 1, 2, Math.round(4 + Math.sin(a) * 5) + 1, i % 2 ? C.GRAVE : C.GRAVE_D); }
    g.fillBox(1, 2, 4, 8, 2, 4, C.WOOD_D).fillBox(4, 2, 1, 4, 2, 8, C.WOOD_D).fillBox(-2, 0, 4, -2, 12, 4, C.WOOD).fillBox(10, 0, 4, 10, 12, 4, C.WOOD).fillBox(-3, 13, 4, 11, 13, 4, C.WOOD_L);
  });
  let last = null;
  for (let i = 0; i < 3; i++) { last = k.part(`Rag_${i}`, last, i ? [0, -5, 0] : [-8, 25, -3.4], (g) => { g.fillBox(-3, -4, 0, 3, 0, 0, i === 1 ? C.CAP : C.GREEN); if (i === 1) g.fillBox(-1, -3, 1, 1, -1, 1, C.BONE); if (i === 2) g.clearBox(-3, -4, 0, -2, -3, 0).clearBox(1, -4, 0, 1, -2, 0); }, { pivot: MID }); }
  k.part('Pot', null, [4, 12.5, 4.5], (g) => { g.fillBox(0, -3, 0, 0, 0, 0, C.ROPE); for (let y = -9; y <= -4; y++) g.fillCylinderY(0, 0, y, y, y < -8 ? 2.5 : 3.6, C.IRON_D); g.fillCylinderY(0, 0, -4, -4, 2.4, C.GREEN).fillBox(1, -4, 0, 2, 0, 0, C.WOOD_L); }, { pivot: MID });
  const fire = k.glow('Fire', 0xffa840, 0xff6010, 2);
  const brew = k.glow('Brew', 0xb8ff6a, 0x62c020, 1.4);
  k.lit('Fire', null, fire, (g) => g.fillBox(-1, 0, -1, 1, 1, 1, 0).fillBox(-1, 2, 0, 0, 3, 0, 0).set(1, 2, 1, 0).set(2, 0, 0, 0), { at: [4, 2, 4] });
  return k.idle(T, [
    ...[0, 1, 2].map((i) => k.bake(`Rag_${i}`, T, (t) => ({ r: [sin(t, T, 1, -i) * (5 + i * 6) + 4, 0, sin(t, T, 2, -i) * 4] }))),
    k.bake('Pot', T, (t) => ({ r: [sin(t, T, 2) * 4, 0, sin(t, T, 1, 1) * 6] })), flame(k, 'Fire', T, 2, 0.8),
    k.bits('Bubble', 4, brew, T, (t, i, n) => { const f = cyc(t, T, i, n, 2); return { p: [4 + Math.sin(i * 3) * 2, 8.6 + f * 7, 4.5 + Math.cos(i * 3) * 2], s: swell(f, 1.1) }; }),
    k.bits('Cinder', 4, fire, T, (t, i, n) => { const f = cyc(t, T, i, n, 1); return { p: [8 + Math.sin(f * 9 + i) * 2, 3 + f * 22, 3 + Math.cos(f * 7 + i) * 2], s: swell(f, 0.6) }; }),
  ]);
}

// ============================================================================
// ZONA 2 — cementerio
// ============================================================================
/** Tumba: una mano sale de la tierra, tantea y se vuelve a hundir. */
export function buildPropTombstone() {
  const k = kitOf('PropTombstone');
  const T = 7;
  const wisp = k.glow('Flame', 0x9dffe0, 0x20d8b0, 1.9);
  k.mesh('GraveMesh', null, (g) => {
    mound(g, 11, 1, [C.LEAF_D, C.GRAVE_D, C.LEAF], 2);
    g.fillBox(-7, 0, -7, 7, 2, -2, C.GRAVE_D).fillBox(-5, 3, -6, 5, 15, -4, C.GRAVE).fillBox(-4, 16, -6, 4, 17, -4, C.GRAVE).fillBox(-2, 18, -6, 2, 18, -4, C.GRAVE_L).fillBox(-5, 3, -6, -5, 15, -4, C.GRAVE_L);
    g.fillBox(0, 9, -3, 0, 15, -3, C.GRAVE_L).fillBox(-2, 13, -3, 2, 13, -3, C.GRAVE_L).clearBox(4, 15, -6, 5, 17, -4);
    for (let x = -5; x <= 5; x++) for (let z = -1; z <= 9; z++) if (Math.abs(x) < 5 || (z > 0 && z < 9)) g.fillBox(x, 0, z, x, hash(x >> 1, 6, z >> 1) < 0.5 ? 2 : 1, z, hash(x, 1, z) < 0.5 ? C.WOOD_D : C.GOTH_D);
    g.fillBox(5, 3, -3, 6, 6, -2, C.BONE).fillBox(-7, 3, -3, -6, 4, -2, C.BONE).fillBox(8, 0, 3, 10, 2, 5, C.BONE).fillBox(8, 1, 6, 8, 1, 6, C.DARK).fillBox(10, 1, 6, 10, 1, 6, C.DARK);
  }, { relief: (g) => { crack(g, [[-8, 34, -7], [-4, 26, -7], [-7, 18, -7], [-2, 10, -7]], C.GRAVE_D); for (const y of [12, 15]) g.fillBox(-6, y, -6, 7, y, -6, C.GRAVE_D); } });
  const arm = k.part('Hand', null, [0, 1, 4], (g) => g.fillBox(-1, -8, 0, -1, 3, 0, C.BONE_D).fillBox(1, -8, 0, 1, 3, 0, C.BONE_D).fillBox(-2, 4, 0, 2, 6, 0, C.BONE), { pivot: MID });
  for (let i = 0; i < 4; i++) k.part(`Finger_${i}`, arm, [-2 + i * 1.33, 6.6, 0], (g) => g.fillBox(0, 0, 0, 0, i % 3 ? 3 : 2, 0, C.BONE).set(0, i % 3 ? 4 : 3, 0, C.GRAVE_L), { pivot: [0.5, 0, 0.5] });
  for (const [i, x, y] of [[0, 5.5, 7], [1, -6.5, 5]]) k.lit(`Candle_${i}`, null, wisp, (g) => g.set(0, 0, 0, 0).set(0, 1, 0, 0), { at: [x, y, -2.5] });
  const up = (t) => Math.min(1, Math.max(0, (t - 0.8) / 0.5)) * Math.min(1, Math.max(0, (6 - t) / 0.7));
  return k.idle(T, [
    k.bake('Hand', T, (t) => ({ p: [t > 0.4 && t < 0.8 ? Math.sin(t * 60) * 0.4 : 0, -8 + up(t) * 11, 4], r: [18 + sin(t, T, 3) * 14 * up(t), sin(t, T, 2) * 50 * up(t), sin(t, T, 2, 1) * 14] })),
    ...[0, 1, 2, 3].map((i) => k.bake(`Finger_${i}`, T, (t) => ({ r: [20 + Math.max(0, sin(t, T, 7, -i * 0.7)) * 65, 0, 0] }))), flame(k, 'Candle_0', T, 3), flame(k, 'Candle_1', T, 8),
    k.bits('Clod', 5, C.WOOD_D, T, (t, i) => { const f = (t - 0.75 - i * 0.05) / 0.6; const a = i * 1.3; return { p: [Math.cos(a) * f * 6, 2 + Math.sin(f * Math.PI) * 6 - f, 4 + Math.sin(a) * f * 5], r: [f * 300, 0, 0], s: f > 0 && f < 1 ? 1 - f * 0.4 : OFF }; }),
    k.bits('Wisp', 3, wisp, T, (t, i, n) => { const f = cyc(t, T, i, n); return { p: [Math.sin(f * 8 + i * 2) * 8, 3 + f * 18, 2 + Math.cos(f * 6 + i) * 5], s: swell(f, 0.8) }; }),
  ]);
}
/** Árbol seco: un cuervo picotea, mira y cambia de rama; del otro lado se mece un farol. */
export function buildPropDeadTree() {
  const k = kitOf('PropDeadTree');
  const T = 9;
  k.mesh('TreeMesh', null, (g) => {
    mound(g, 9, 2, [C.LEAF_D, C.GRAVE_D, C.WOOD_D], 5);
    for (let y = 0; y <= 17; y++) { const r = y < 4 ? 4 - y * 0.5 : 2; const x = Math.round(Math.sin(y * 0.22) * 1.6); g.fillBox(x - r, y, -r, x + r, y, r, (y + x) % 5 ? C.WOOD_D : C.GOTH); }
    for (const [x, z] of [[5, 3], [-5, 2], [3, -5], [-3, 5]]) g.fillBox(Math.min(0, x), 0, Math.min(0, z) || z, Math.max(0, x), 1, Math.max(0, z) || z, C.WOOD_D);
    const twig = (p, d, n, w) => { let [x, y, z] = p; for (let i = 0; i < n; i++) { const t = i > n - 4 ? 0 : w; g.fillBox(Math.round(x), Math.round(y), Math.round(z), Math.round(x) + t, Math.round(y) + t, Math.round(z) + t, i % 4 === 3 ? C.GOTH : C.WOOD_D); x += d[0]; y += d[1]; z += d[2]; } };
    twig([1, 14, 0], [1, 0.45, 0.1], 11, 1); twig([7, 17, 1], [0.4, 1, 0.3], 7, 0); twig([-1, 16, 0], [-1, 0.6, -0.1], 11, 1); twig([-7, 20, -1], [-0.3, 1, 0.4], 6, 0); twig([0, 17, 0], [0.2, 1, -0.4], 10, 1); twig([0, 18, 1], [0.1, 0.8, 1], 7, 0); twig([1, 24, -3], [0.9, 0.8, 0], 5, 0);
    g.clearBox(-1, 8, 2, 1, 11, 2).fillBox(-1, 8, 1, 1, 11, 1, C.DARK);
  }, { relief: (g) => { crack(g, [[-2, 2, 7], [0, 9, 6], [-3, 15, 5]], C.GOTH); g.mir(1, 19, 3, 1, 20, 3, C.GOLD); } });
  k.part('Lantern', null, [-10.5, 22, -0.5], (g) => g.fillBox(0, -4, 0, 0, 0, 0, C.ROPE).fillBox(-2, -5, -2, 2, -5, 2, C.IRON_D).fillBox(-2, -11, -2, 2, -11, 2, C.IRON_D).fillBox(-2, -10, -2, -2, -6, -2, C.IRON).fillBox(2, -10, -2, 2, -6, -2, C.IRON).fillBox(-2, -10, 2, -2, -6, 2, C.IRON).fillBox(2, -10, 2, 2, -6, 2, C.IRON), { pivot: MID });
  const glow = k.glow('Flame', 0x9dffe0, 0x20d8b0, 1.9);
  k.lit('LanternFire', k.root.getObjectByName('Lantern'), glow, (g) => g.fillBox(-1, 0, -1, 1, 1, 1, 0).fillBox(0, 2, 0, 0, 3, 0, 0), { at: [0, -10, 0] });
  const crow = k.part('Crow', null, [11, 21, 1], (g) => g.fillBox(-1, 0, -2, 1, 3, 2, C.CROW).fillBox(-1, 2, -5, 1, 2, -3, C.CROW), { pivot: [0.5, 0, 0.5], relief: (g) => g.mir(1, -1, 1, 1, -1, 1, C.GOLD) });
  k.part('CrowHead', crow, [0, 4, 2], (g) => g.fillBox(-1, 0, -1, 1, 2, 1, C.CROW).fillBox(0, 0, 2, 0, 0, 3, C.GOLD), { pivot: [0.5, 0, 0.5], relief: (g) => g.mir(3, 3, 2, 3, 3, 2, C.ROSE) });
  const w = wings(k, 'CrowWing', crow, [1.5, 3, 0], 5, C.CROW, 2);
  const A = [11, 21.6, 1]; const B = [-6.5, 27, 1];
  const hop = (t) => (t > 3.4 && t < 4.4 ? t - 3.4 : t > 7.6 && t < 8.6 ? t - 7.6 : 0);
  return k.idle(T, [
    k.bake('Crow', T, (t) => { const f = hop(t); const e = f * f * (3 - 2 * f); const [from, to] = t < 7 ? [A, B] : [B, A]; const at = f ? from.map((v, i) => v + (to[i] - v) * e) : t > 4.3 && t < 7.7 ? B : A; return { p: [at[0], at[1] + Math.sin(f * Math.PI) * 5, at[2] + Math.sin(f * Math.PI) * 7], r: [0, f ? (t < 7 ? -90 : 90) : t > 4.3 && t < 7.7 ? 30 : -20, 0] }; }, 20),
    k.bake('CrowHead', T, (t) => ({ r: [hop(t) ? 0 : Math.max(0, Math.sin((t % 3) * 8.568)) * (t % 3 < 1.1 ? 42 : 0), t % 3 > 1.7 && t % 3 < 2.7 ? 50 : 0, 0] })),
    ...w.map(([n, s]) => k.bake(n, T, (t) => ({ r: [0, 0, s * (hop(t) ? Math.sin(t * 30) * 55 : -76)] }), 30)),
    k.bake('Lantern', T, (t) => ({ r: [sin(t, T, 3, 1) * 6, 0, sin(t, T, 3) * 13] })), flame(k, 'LanternFire', T, 5),
    k.bits('Leaf', 3, C.WOOD, T, (t, i, n) => { const f = cyc(t, T, i, n); return { p: [i * 7 - 8 + Math.sin(f * 10) * 3, 26 - f * 24, i * 3 - 2 + Math.cos(f * 8) * 2], r: [f * 500, f * 300, 0], s: Math.min(1, f * 8 + OFF, (1 - f) * 8 + OFF) }; }),
  ]);
}
/** Osamenta: el cráneo castañetea con fuego fatuo en los ojos y las costillas respiran. */
export function buildPropBones() {
  const k = kitOf('PropBones');
  const T = 6;
  const fire = k.glow('Flame', 0x9dffe0, 0x20d8b0, 1.9);
  k.mesh('BonesBase', null, (g) => { mound(g, 12, 2, [C.LEAF_D, C.GRAVE_D, C.WOOD_D], 7); g.fillBox(0, 2, -11, 1, 3, 3, C.BONE_D); for (let z = -10; z <= 2; z += 2) g.fillBox(0, 4, z, 1, 4, z, C.BONE); g.fillBox(8, 1, 4, 13, 2, 5, C.BONE_D).fillBox(7, 1, 3, 8, 3, 6, C.BONE).fillBox(13, 1, 3, 13, 3, 6, C.BONE).fillBox(-12, 1, 6, -8, 1, 6, C.BONE).fillBox(-9, 2, -8, -9, 13, -8, C.IRON).fillBox(-11, 10, -8, -7, 10, -8, C.GOLD).fillBox(-9, 14, -8, -9, 15, -8, C.WOOD_D); });
  const ribs = LR.map((s) => { const n = `Ribs_${s > 0 ? 'L' : 'R'}`; k.part(n, null, [s * 1 + 0.5, 4, -4], (g) => { for (const [z, h] of [[-5, 7], [-2, 9], [1, 9], [4, 7]]) for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI * 0.86; const x = Math.round(Math.sin(a) * h * 0.72); const y = Math.round(h * 0.5 - Math.cos(a) * h * 0.62); g.fillBox(s * x, y, z, s * x, y + 1, z, i > 9 ? C.BONE_D : C.BONE); } }, { pivot: MID }); return [n, s]; });
  const skull = k.part('Skull', null, [0.5, 4, 7], (g) => g.fillBox(-4, 0, -3, 4, 6, 4, C.BONE).fillBox(-3, 7, -3, 3, 7, 3, C.BONE).fillBox(-3, -2, 1, 3, -1, 4, C.BONE).fillBoxSymX(1, 2, 4, 3, 4, 4, C.DARK).set(0, 0, 4, C.DARK).clearBox(-4, 0, 3, -4, 1, 4).clearBox(4, 0, 3, 4, 1, 4), { pivot: [0.5, 0, 0.5], relief: (g) => { crack(g, [[3, 15, 7], [5, 11, 9], [3, 8, 9]], C.BONE_D); for (const x of [-4, -1, 2, 5]) g.fillBox(x, -4, 9, x, -3, 9, C.DARK); } });
  k.part('Jaw', skull, [0, -2, 0], (g) => g.fillBox(-3, -2, 0, 3, -1, 4, C.BONE_D).fillBox(-2, 0, 4, 2, 0, 4, C.BONE), { pivot: [0.5, 0.5, 0] });
  k.lit('SkullEyes', skull, fire, (g) => g.setSymX(2, 0, 0, 0).setSymX(2, 1, 0, 0), { at: [0, 2, 4.4] });
  const talk = (t) => (t > 0.8 && t < 2.6 ? 1 : t > 3.9 && t < 4.6 ? 1 : 0);
  return k.idle(T, [
    k.bake('Skull', T, (t) => ({ p: [0.5, 4 + Math.abs(Math.sin(t * 14)) * 0.8 * talk(t), 7], r: [-8 + talk(t) * -6, t < 3 ? sin(t, 3) * 24 : -sin(t - 3, 3) * 14, sin(t, T, 2) * 5] }), 20),
    k.bake('Jaw', T, (t) => ({ r: [talk(t) * (14 + Math.sin(t * 28) * 14), 0, 0] }), 30), k.bake('SkullEyes', T, (t) => ({ s: [1, 1 + talk(t) * 0.5 + sin(t, T, 9) * 0.15, 1] })),
    ...ribs.map(([n, s]) => k.bake(n, T, (t) => ({ r: [0, 0, s * (sin(t, T, 2) * 5)] }))),
    k.bits('Soul', 4, fire, T, (t, i, n) => { const f = cyc(t, T, i, n, 2); return { p: [Math.sin(f * 9 + i) * 3, 4 + f * 17, -4 + (i - 1.5) * 2], s: swell(f, 0.9) }; }),
  ]);
}

// ============================================================================
// ZONA 3 — corte carmesí
// ============================================================================
/** Rosal: las rosas se abren por turnos sobre una urna y sueltan pétalos. */
export function buildPropRoseBush() {
  const k = kitOf('PropRoseBush');
  const T = 8;
  k.mesh('BushMesh', null, (g) => {
    g.fillBox(-6, 0, -6, 6, 1, 6, C.GOTH_D).fillBox(-4, 2, -4, 4, 2, 4, C.GOTH).fillBox(-5, 3, -5, 5, 7, 5, C.GOTH).fillBox(-6, 8, -6, 6, 9, 6, C.GOTH).fillBox(-5, 5, -5, 5, 5, 5, C.GOLD);
    for (let x = -9; x <= 9; x++) for (let z = -8; z <= 8; z++) for (let y = 8; y <= 21; y++) { const d = Math.hypot(x / 9, z / 8.4, (y - 13) / 8.4); if (d < 0.8 + hash(x >> 1, y >> 1, z >> 1) * 0.28 && d > 0.55) g.set(x, y, z, hash(x, y + 9, z) < 0.4 ? C.LEAF_D : C.LEAF); }
    // Guías con espinas que caen por la urna
    for (const [x, z, n] of [[5, 6, 9], [-6, 6, 7], [7, -2, 8], [-3, 7, 5]]) for (let i = 0; i < n; i++) { const dx = Math.round(Math.sin(i * 0.8)); g.set(x + dx, 9 - i, z, C.LEAF_D); if (i % 3 === 1) g.set(x + dx + 1, 9 - i, z, C.LEAF); }
  });
  const ROSES = [[4, 19, 5, 1], [-5, 17, 6, 1.1], [0, 21, 0, 1.15], [8, 13, 3, 0.95], [-8, 13, 1, 1], [1, 13, 8, 1.2], [5, 20, -4, 0.9], [-4, 20, -3, 0.9]];
  ROSES.forEach(([x, y, z, s], i) => {
    const r = k.node(`Rose_${i}`, null, [x, y, z]);
    r.rotation.set(Math.atan2(z, y - 11) * 0.8, 0, -Math.atan2(x, y - 11) * 0.8); r.scale.setScalar(s);
    k.mesh(`RoseCore_${i}`, r, (g) => g.fillBox(-1, 0, -1, 1, 2, 1, C.ROSE_D).set(0, 3, 0, C.ROSE).fillBox(0, -1, 0, 0, -1, 0, C.LEAF), { pivot: [0.5, 0, 0.5] });
    k.mesh(`RosePetals_${i}`, r, (g) => g.fillBox(-2, 1, -1, 2, 1, 1, C.ROSE).fillBox(-1, 1, -2, 1, 1, 2, C.ROSE).setSymX(2, 2, 0, C.ROSE).set(0, 2, 2, C.ROSE).set(0, 2, -2, C.ROSE), { pivot: [0.5, 0, 0.5] });
  });
  return k.idle(T, [
    ...ROSES.map((_, i) => k.bake(`RosePetals_${i}`, T, (t) => { const f = Math.min(1, Math.max(0, 0.5 + sin(t, T, 1, -i * 0.8) * 0.9)); return { r: [0, f * 60, 0], s: [0.45 + f * 0.75, 1.35 - f * 0.45, 0.45 + f * 0.75] }; })),
    k.bits('Petal', 6, C.ROSE, T, (t, i, n) => { const f = cyc(t, T, i, n); const a = i * 2.1; const r = 7 + f * 6; return { p: [Math.cos(a) * r + Math.sin(f * 11) * 2, 19 - f * 18.4, Math.sin(a) * r + Math.cos(f * 9) * 2], r: [f * 420, i * 50, f * 260], s: Math.min(1, f * 8 + OFF, (1 - f) * 6 + OFF) * 0.9 }; }),
  ]);
}
/** Candelabro: cinco velas que gotean y dos murciélagos dando vueltas. */
export function buildPropCandelabra() {
  const k = kitOf('PropCandelabra');
  const T = 6;
  k.mesh('CandelabraMesh', null, (g) => {
    g.fillBox(-6, 0, -6, 6, 1, 6, C.GOTH_D).fillBox(-4, 2, -4, 4, 3, 4, C.GOTH).fillBox(-2, 4, -2, 2, 5, 2, C.GOLD).fillBox(-1, 6, -1, 1, 17, 1, C.IRON_D).fillBox(-2, 10, -2, 2, 11, 2, C.GOLD);
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 1; i <= 8; i++) { const y = 15 + Math.round(((i - 2) / 6) ** 2 * 3); g.fillBox(x * i, y, z * i, x * i, y + 1, z * i, C.IRON_D); }
    for (const [x, z, y] of CANDLES) g.fillBox(x - 1, y - 6, z - 1, x + 1, y - 6, z + 1, C.GOLD).fillBox(x, y - 5, z, x, y - 1, z, C.BONE).set(x + (z ? 1 : 0), y - 5, z + (x ? 1 : 0), C.BONE);
    // Libro abierto y cáliz al pie
    g.fillBox(3, 4, 3, 7, 4, 6, C.ROSE_D).fillBox(3, 5, 3, 4, 5, 6, C.BONE).fillBox(6, 5, 3, 7, 5, 6, C.BONE).fillBox(-5, 4, 4, -4, 5, 5, C.GOLD).fillBox(-6, 6, 3, -3, 7, 6, C.GOLD).fillBox(-5, 7, 4, -4, 7, 5, C.ROSE);
  }, { relief: (g) => { for (const z of [7, 9, 11]) g.fillBox(12, 12, z, 15, 12, z, C.GOTH).fillBox(6, 12, z, 9, 12, z, C.GOTH); } });
  const fire = k.glow('Flame', 0xff8a9a, 0xff2648, 2);
  CANDLES.forEach(([x, z, y], i) => k.lit(`Flame_${i}`, null, fire, (g) => g.fillBox(-1, 0, 0, 1, 1, 0, 0).fillBox(0, 0, -1, 0, 1, 1, 0).fillBox(0, 2, 0, 0, 3, 0, 0), { at: [x, y, z], size: 0.8 }));
  const bats = [0, 1].map((i) => { const b = k.part(`Bat_${i}`, null, [0, 24, 0], (g) => g.fillBox(-1, 0, -1, 1, 2, 1, C.CROW).setSymX(1, 3, 0, C.CROW), { pivot: MID, relief: (g) => g.mir(1, 3, 4, 1, 3, 4, C.ROSE) }); return [i, wings(k, `BatWing_${i}`, b, [1.5, 1, 0], 4, C.CROW)]; });
  return k.idle(T, [
    ...CANDLES.map((_, i) => flame(k, `Flame_${i}`, T, i + 2, 0.7)),
    ...bats.flatMap(([i, w]) => [k.bake(`Bat_${i}`, T, (t) => { const a = (t / T) * TAU * (i ? -1 : 1) + i * 2; return { p: [Math.cos(a) * (13 - i * 2), 24 + i * 3 + sin(t, T, 3, i) * 2.5, Math.sin(a) * (13 - i * 2)], r: [0, -a * 57.3 + (i ? 180 : 0), 0] }; }, 20), ...w.map(([n, s]) => k.bake(n, T, (t) => ({ r: [0, s * -15, s * sin(t, T, 19 + i * 3) * 50] }), 30))]),
    k.bits('Wax', 3, C.BONE, T, (t, i, n) => { const f = cyc(t, T, i, n); const [x, z, y] = CANDLES[i + 1]; return { p: [x + 0.5, y - 6 - f * f * (y - 9), z + 1], s: Math.min(0.8, f * 6 + OFF, (1 - f) * 9 + OFF) }; }),
  ]);
}
const CANDLES = [[0, 0, 24], [8, 0, 25], [-8, 0, 25], [0, 8, 25], [0, -8, 25]];
/** Capilla: la campana toca en la aguja, el vitral late y una gárgola abre las alas. */
export function buildPropGothicSpire() {
  const k = kitOf('PropGothicSpire');
  const T = 7;
  k.mesh('SpireMesh', null, (g) => {
    g.fillBox(-7, 0, -7, 7, 1, 7, C.GOTH_D).fillBox(-6, 2, -6, 6, 3, 6, C.GOTH).fillBox(-4, 4, -4, 4, 15, 4, C.GOTH).clearBox(-2, 5, 3, 2, 12, 4).fillBox(-2, 5, 2, 2, 12, 2, C.DARK).set(-2, 12, 4, C.GOTH).set(2, 12, 4, C.GOTH);
    for (let y = 4; y <= 15; y++) for (let x = -4; x <= 4; x++) if (g.has(x, y, 4) && hash((x + (y & 2)) >> 1, y >> 1, 3) < 0.25) g.set(x, y, 4, C.GOTH_D);
    for (const x of LR) for (const z of LR) g.fillBox(x * 5, 2, z * 5, x * 6, 9, z * 6, C.GOTH_D).fillBox(x * 5, 10, z * 5, x * 5, 13, z * 5, C.GOTH).set(x * 6, 10, z * 6, C.GOLD);
    g.fillBox(-5, 16, -5, 5, 16, 5, C.GOLD);
    // Campanario abierto
    for (const x of LR) for (const z of LR) g.fillBox(x * 3, 17, z * 3, x * 3, 23, z * 3, C.GOTH);
    for (let i = 0; i <= 4; i++) g.fillBox(-4 + i, 24 + i, -4 + i, 4 - i, 24 + i, 4 - i, i % 2 ? C.GOTH : C.GOTH_D);
    g.fillBox(0, 29, 0, 0, 30, 0, C.GOLD).fillBox(-2, 4, 5, 2, 4, 7, C.GOTH_D);
  });
  k.part('Bell', null, [0, 23.5, 0], (g) => g.fillBox(0, -1, 0, 0, 0, 0, C.WOOD_D).fillBox(-1, -4, -1, 1, -2, 1, C.GOLD).fillBox(-2, -5, -2, 2, -5, 2, C.GOLD).set(0, -6, 0, C.IRON_D), { pivot: MID });
  const glass = k.glow('Glass', 0xff6a84, 0xe0143c, 1.7);
  k.lit('Window', null, glass, (g) => g.fillBox(-1, 0, 0, 1, 6, 0, 0).set(0, 7, 0, 0).clear(0, 3, 0), { at: [0, 5, 3] });
  const beast = k.part('Gargoyle', null, [5.5, 11, 5.5], (g) => g.fillBox(-1, 0, -1, 1, 2, 1, C.GRAVE_D).fillBox(-1, 3, 0, 1, 5, 2, C.GRAVE_D).setSymX(1, 6, 0, C.GRAVE).fillBox(-1, 0, 2, 1, 0, 2, C.GRAVE), { pivot: [0.5, 0, 0.5], relief: (g) => g.mir(1, 8, 6, 1, 8, 6, C.ROSE) });
  const w = wings(k, 'GargoyleWing', beast, [1.2, 2, -0.6], 4, C.GRAVE_D);
  const ring = (t) => Math.exp(-(t % 3.5) * 0.9);
  return k.idle(T, [
    k.bake('Bell', T, (t) => ({ r: [0, 0, Math.sin((t % 3.5) * 7.2) * 38 * ring(t)] }), 24), k.bake('Window', T, (t) => ({ s: [1, 1, 1 + ring(t) * 1.4 + sin(t, T, 9) * 0.1] })),
    k.bake('Gargoyle', T, (t) => ({ r: [0, 45 + (t > 2 && t < 4.2 ? 40 : 0) * Math.min(1, (t - 2) * 3, (4.2 - t) * 3), 0] })), ...w.map(([n, s]) => k.bake(n, T, (t) => { const f = Math.max(0, Math.min(1, (t - 4.6) * 4, (6.4 - t) * 3)); return { r: [0, 0, s * (-62 + f * (95 + Math.sin(t * 18) * 12))] }; }, 24)),
    k.bits('Toll', 6, glass, T, (t, i, n) => { const f = (t % 3.5) / 1.6; const a = (i / n) * TAU; return { p: [Math.cos(a) * (3 + f * 12), 20 + f * 2, Math.sin(a) * (3 + f * 12)], s: f < 1 ? swell(f ** 0.5, 0.7) : OFF }; }),
  ]);
}

// ============================================================================
// ZONA 4 — forja de ceniza
// ============================================================================
/** Basalto: las columnas suben y bajan como pistones y por las juntas se ve la lava. */
export function buildPropBasalt() {
  const k = kitOf('PropBasalt');
  const T = 6;
  const lava = k.glow('Lava', 0xffa03a, 0xff5200, 2);
  k.mesh('BasaltBase', null, (g) => { mound(g, 12, 3, [C.BASALT, C.BASALT_L, C.BASALT], 4); for (const [x, z, h] of [[-9, 5, 4], [9, 4, 5], [7, -8, 6], [-8, -6, 7]]) g.fillBox(x - 1, 0, z - 1, x + 2, h, z + 1, C.BASALT).fillBox(x - 1, h, z - 1, x + 2, h, z + 1, C.BASALT_L); }, { relief: (g) => { for (const p of [[[-12, 6, 14], [-4, 7, 16], [6, 5, 18]], [[10, 7, 8], [16, 4, 10], [20, 2, 6]]]) crack(g, p, C.EMBER); } });
  k.lit('LavaPool', null, lava, (g) => { for (let x = -7; x <= 7; x++) for (let z = -7; z <= 6; z++) if (Math.hypot(x, z) < 7.5) g.set(x, 0, z, 0); }, { at: [0, 3, 0] });
  const COLS = [[-5, -4, 17], [0, -5, 25], [5, -4, 20], [-3, 1, 21], [3, 1, 14], [-6, 5, 9], [0, 6, 11], [6, 5, 7]];
  COLS.forEach(([x, z, h], i) => k.part(`Column_${i}`, null, [x, 0, z], (g) => g.fillBox(-2, -4, -1, 2, h, 1, C.BASALT).fillBox(-1, -4, -2, 1, h, 2, C.BASALT).fillBox(-1, h, -1, 1, h, 1, C.BASALT_L).setSymX(2, h, 0, C.BASALT_L).set(0, h, 2, C.BASALT_L), { relief: (g) => { crack(g, [[-1, 4, 5], [1, h, 5], [-1, h * 1.4, 5]], C.EMBER); for (let y = 8; y < h * 2; y += 9) g.fillBox(-1, y, 5, 2, y, 5, C.BASALT_L); } }));
  return k.idle(T, [
    ...COLS.map(([x, z], i) => k.bake(`Column_${i}`, T, (t) => { const v = Math.max(-0.4, sin(t, T, i % 3 ? 1 : 2, i * 1.9)); return { p: [x, v * 2.6, z] }; })), k.bake('LavaPool', T, (t) => ({ s: [1, 1.4 + sin(t, T, 3) * 0.6, 1] })),
    k.bits('Spark', 6, lava, T, (t, i, n) => { const f = cyc(t, T, i, n, 2); return { p: [Math.sin(i * 2.3) * 6 + Math.sin(f * 7) * 2, 4 + f * 24, Math.cos(i * 1.7) * 6], s: swell(f, 0.7) }; }),
  ]);
}
/** Respiradero: junta presión, estalla y las rocas vuelven a caer. */
export function buildPropFireVent() {
  const k = kitOf('PropFireVent');
  const T = 6;
  const lava = k.glow('Fire', 0xffa03a, 0xff5200, 2.1);
  const cone = k.part('Cone', null, [0, 0, 0], (g) => {
    for (let x = -12; x <= 12; x++) for (let z = -12; z <= 12; z++) { const d = Math.hypot(x, z); if (d > 12.3 || d < 3.4) continue; const y = Math.round((12.3 - d) * 1.35 + hash(x >> 1, 2, z >> 1) * 2.4 - 0.6); if (y >= 0) g.fillBox(x, Math.max(0, y - 4), z, x, y, z, hash(x, 5, z) < 0.3 ? C.BASALT_L : C.BASALT); }
    for (const [x, z] of [[10, 7], [-9, 8], [-11, -5]]) g.fillBox(x, 0, z, x + 2, 3, z + 1, C.BASALT_L);
  }, { relief: (g) => { for (const [a, l] of [[0.6, 1], [2.2, 0.8], [3.9, 1], [5.2, 0.7]]) for (let d = 7; d < 7 + l * 14; d++) { const x = Math.round(Math.cos(a + Math.sin(d * 0.4) * 0.14) * d); const z = Math.round(Math.sin(a + Math.sin(d * 0.4) * 0.14) * d); for (let y = 34; y >= 0; y--) if (g.has(x, y, z)) { g.fillBox(x, y, z, x + 1, y, z, C.EMBER); break; } } } });
  k.lit('Magma', cone, lava, (g) => g.fillCylinderY(0, 0, 0, 1, 3.6, 0), { at: [0, 8, 0] });
  k.lit('Jet', null, lava, (g) => { for (let y = 0; y <= 13; y++) { const w = y < 4 ? 2 : y < 9 ? 1 : 0; g.fillBox(-w + (y % 5 === 3 ? 1 : 0), y, -w, w, y, w, 0); } g.set(2, 6, 0, 0).set(-2, 8, 1, 0).set(1, 11, -1, 0); }, { at: [0, 9, 0] });
  const blow = (t) => (t < 3.2 ? 0 : t < 4.6 ? Math.min(1, (t - 3.2) * 7) * (0.8 + Math.sin(t * 31) * 0.2) : Math.max(0, 1 - (t - 4.6) * 2.5));
  return k.idle(T, [
    k.bake('Cone', T, (t) => { const f = t > 2 && t < 3.2 ? (t - 2) / 1.2 : 0; const j = f * Math.sin(t * 60) * 0.03; return { s: [1 + f * 0.05 + j, 1 - f * 0.08 + blow(t) * 0.05, 1 + f * 0.05 - j] }; }, 30),
    k.bake('Magma', T, (t) => ({ s: [1, 0.7 + (t < 3.2 ? t / 3.2 : 1 - (t - 3.2) / 2.8) * 1.6 + sin(t, T, 9) * 0.15, 1] })), k.bake('Jet', T, (t) => ({ s: [0.7 + blow(t) * 0.5, Math.max(0.12, blow(t) * 1.25), 0.7 + blow(t) * 0.5] }), 24),
    k.bits('Rock', 7, C.BASALT_L, T, (t, i) => { const f = (t - 3.25 - (i % 3) * 0.18) / 1.3; const a = i * 0.9; const r = 4 + f * (7 + (i % 3) * 2); return { p: [Math.cos(a) * r, 11 + f * 34 - f * f * 44, Math.sin(a) * r], r: [f * 600, f * 300, 0], s: f > 0 && f < 1 ? 1.5 : OFF }; }),
    k.bits('Smoke', 5, C.SMOKE, T, (t, i, n) => { const f = cyc(t, T, i, n, 2); return { p: [Math.sin(f * 5 + i) * 3, 12 + f * 17, Math.cos(f * 4 + i) * 3], r: [0, f * 120, f * 80], s: swell(f ** 0.7, 2) }; }),
  ]);
}
/** Grúa de cadena: el engranaje sube y baja una jaula con un alma de fuego que golpea los barrotes. */
export function buildPropChainPost() {
  const k = kitOf('PropChainPost');
  const T = 8;
  k.mesh('PostMesh', null, (g) => {
    mound(g, 9, 2, [C.BASALT, C.BASALT_L], 6);
    g.fillBox(-8, 0, -3, -2, 3, 3, C.BASALT_L).fillBox(-7, 4, -2, -3, 5, 2, C.IRON_D).fillBox(-6, 6, -1, -4, 27, 1, C.IRON_D).fillBox(-7, 28, -2, 8, 29, 2, C.IRON).fillBox(-6, 30, -1, -4, 30, 1, C.GOLD);
    for (let i = 0; i < 7; i++) g.fillBox(-3 + i, 21 + i, 0, -2 + i, 21 + i, 0, C.IRON_D);
    for (const y of [10, 17]) g.fillBox(-7, y, -2, -3, y, 2, C.GOLD);
    g.fillBox(-9, 4, 5, -7, 5, 7, C.BASALT).fillBox(6, 2, 6, 8, 3, 7, C.IRON).fillBox(5, 2, 4, 6, 2, 5, C.IRON);
  }, { relief: (g) => rivets(g, [[14, 56], [4, 56], [4, 58], [14, 58]], 5, C.GOLD) });
  k.part('Gear', null, [6.5, 27, 3.5], (g) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.fillBox(Math.round(Math.cos(a) * 4), Math.round(Math.sin(a) * 4), 0, Math.round(Math.cos(a) * 4), Math.round(Math.sin(a) * 4), 0, C.GOLD); } for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) if (Math.hypot(x, y) < 3.6 && Math.hypot(x, y) > 1.2) g.set(x, y, 0, C.GOLD); g.set(0, 0, 1, C.IRON); }, { pivot: MID });
  k.part('Chain', null, [6.5, 28, 0.5], (g) => { for (let y = -1; y >= -12; y--) g.fillBox(y % 2 ? 0 : -1, y, y % 2 ? -1 : 0, y % 2 ? 0 : 1, y, y % 2 ? 1 : 0, y % 2 ? C.IRON : C.IRON_D); }, { pivot: [0.5, 1, 0.5] });
  const cage = k.part('Cage', null, [6.5, 16, 0.5], (g) => { g.fillBox(-4, 0, -4, 4, 0, 4, C.IRON).fillBox(-2, 1, -2, 2, 1, 2, C.IRON_D).fillBox(-4, -11, -4, 4, -11, 4, C.IRON).fillBox(-4, -6, -4, 4, -6, -4, C.IRON_D).fillBox(-4, -6, 4, 4, -6, 4, C.IRON_D); for (const a of [-4, -1, 2, 4]) for (const s of LR) g.fillBox(a, -10, s * 4, a, -1, s * 4, C.IRON).fillBox(s * 4, -10, a, s * 4, -1, a, C.IRON); }, { pivot: MID });
  const lava = k.glow('Ember', 0xffa03a, 0xff5200, 2);
  const imp = k.node('Imp', cage, [0, -7, 0]);
  k.lit('ImpFire', imp, lava, (g) => g.fillBox(-1, -2, -1, 1, 1, 1, 0).setSymX(1, 2, 0, 0).set(0, 2, 0, 0).set(0, 3, 0, 0), { pivot: MID });
  k.mesh('ImpFace', imp, (g) => g.setSymX(1, 0, 0, C.DARK).set(0, -1, 0, C.DARK), { pivot: [0.5, 0.3, -1.2] });
  const drop = (t) => (1 - Math.cos((t / T) * TAU)) / 2;
  const bang = (t) => Math.max(0, Math.sin(t * 5.5)) ** 6;
  return k.idle(T, [
    k.bake('Gear', T, (t) => ({ r: [0, 0, drop(t) * -270] })), k.bake('Chain', T, (t) => ({ s: [1, 0.72 + drop(t) * 0.28, 1] })),
    k.bake('Cage', T, (t) => ({ p: [6.5, 19.6 - drop(t) * 3.4, 0.5], r: [sin(t, T, 3) * 3, sin(t, T, 1) * 28, sin(t, T, 4) * 4 + bang(t) * 5] })), k.bake('Imp', T, (t) => ({ p: [Math.sin(t * 2.75) * 2, -6.6 + bang(t) * 1.6, 0], r: [0, sin(t, T, 2) * 50, Math.sin(t * 5.5) * 14], s: [1, 1 + bang(t) * 0.25, 1] }), 24),
    k.bits('Drip', 4, lava, T, (t, i, n) => { const f = cyc(t, T, i, n, 2); return { p: [6.5 + Math.sin(i * 2) * 3, 8 - f * f * 7, 0.5 + Math.cos(i * 2) * 3], s: Math.min(0.7, f * 5 + OFF, (1 - f) * 6 + OFF) }; }),
  ]);
}

// ============================================================================
// ZONA 5 — la Grieta
// ============================================================================
/** Cristales: crecen de la roca, se encienden en cadena y sus astillas orbitan. */
export function buildPropCrystals() {
  const k = kitOf('PropCrystals');
  const T = 6;
  const mats = [k.glow('Cyan', 0x8ffcf6, 0x20c8c0, 1.4), k.glow('Pink', 0xf07ae0, 0xc020a0, 1.4)];
  k.mesh('RockMesh', null, (g) => { mound(g, 11, 4, [C.RIFT, C.RIFT_D, C.RIFT, C.RIFT_L], 3); for (const [x, z, h] of [[8, 5, 5], [-9, 3, 6], [-5, -8, 5]]) g.fillBox(x - 1, 0, z - 1, x + 1, h, z + 1, C.RIFT_D).set(x, h + 1, z, C.RIFT_L); });
  const S = [[0, -1, 19, 2, 4, 0], [5, 1, 13, 2, 22, 1], [-5, 0, 14, 2, -20, 1], [2, 5, 9, 1, 12, 0], [-3, 5, 7, 1, -14, 0], [1, -6, 12, 1, 6, 1], [8, -2, 7, 1, 34, 0]];
  S.forEach(([x, z, h, w, tilt, m], i) => { const n = k.node(`Shard_${i}`, null, [x, 3, z]); k.lit(`ShardMesh_${i}`, n, mats[m], (g) => { for (let y = -2; y <= h; y++) { const r = y > h - 2 ? 0 : y > h - 5 ? Math.max(0, w - 1) : w; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.abs(a) + Math.abs(b) <= r + (r > 1 ? 1 : 0)) g.set(a, y, b, 0); } }); n.rotation.z = (-tilt * Math.PI) / 180; });
  return k.idle(T, [
    ...S.map(([, z, , , tilt], i) => k.bake(`Shard_${i}`, T, (t) => { const f = Math.max(0, sin(t, T, 1, -i * 0.9)) ** 3; return { r: [z * 1.5, 0, -tilt], s: [1 + f * 0.14, 1 + f * 0.16, 1 + f * 0.14] }; })),
    k.bits('Mote', 8, mats[0], T, (t, i, n) => { const a = (i / n + t / T) * TAU; return { p: [Math.cos(a) * 11, 13 + sin(t, T, 2, i * 1.6) * 4, Math.sin(a) * 11], r: [45, a * 114, 45], s: 0.55 + sin(t, T, 3, i) * 0.3 }; }),
  ]);
}
/** Isla flotante: gira despacio con un arco y un árbol de cristal; el agua cae hacia arriba. */
export function buildPropFloatingRock() {
  const k = kitOf('PropFloatingRock');
  const T = 10;
  const cyan = k.glow('Cyan', 0x8ffcf6, 0x20c8c0, 1.5);
  const pink = k.glow('Pink', 0xf07ae0, 0xc020a0, 1.4);
  const isle = (name, r, at, seed, extra) => k.part(name, null, at, (g) => { for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) { const d = Math.hypot(x, z); if (d > r + 0.3) continue; const deep = Math.round((r - d) * 1.25 + hash(x >> 1, seed, z >> 1) * 2.4); g.fillBox(x, -deep, z, x, 0, z, hash(x, seed, z) < 0.3 ? C.RIFT : C.RIFT_D).set(x, 0, z, hash(x, seed + 2, z) < 0.25 ? C.RIFT : C.RIFT_L); } extra?.(g); }, { pivot: MID });
  const main = isle('IsleA', 9, [0, 13, 0], 1, (g) => { for (const s of LR) g.fillBox(s * 4 - 1, 1, -4, s * 4 + 1, 7, -2, C.RIFT).fillBox(s * 4 - 1, 4, -4, s * 4 + 1, 4, -2, C.GOLD); g.fillBox(-5, 8, -4, 5, 9, -2, C.RIFT_L).fillBox(-1, 10, -3, 1, 10, -3, C.GOLD).fillBox(4, 1, 4, 4, 5, 4, C.RIFT_D).fillBox(5, 4, 4, 5, 5, 4, C.RIFT_D).fillBox(-2, 1, 2, 1, 1, 5, C.RIFT); });
  isle('IsleB', 4, [11, 20, -4], 2, (g) => g.fillBox(0, 1, 0, 1, 3, 1, C.RIFT_L)); isle('IsleC', 3, [-11, 18, 5], 5);
  k.lit('Portal', main, pink, (g) => g.fillBox(-2, 0, 0, 2, 6, 0, 0).clear(-2, 6, 0).clear(2, 6, 0), { at: [0, 1, -3] });
  k.lit('Tree', main, cyan, (g) => g.fillBox(-1, 0, -1, 1, 1, 1, 0).fillBox(-2, 2, -1, 2, 3, 1, 0).fillBox(-1, 2, -2, 1, 3, 2, 0).fillBox(-1, 4, -1, 1, 4, 1, 0).set(0, 5, 0, 0), { at: [4.5, 5.5, 4] });
  k.lit('Pull', null, k.glow('Pull', 0x9a78ff, 0x5a30d0, 0.9), (g) => { for (const [r, gap] of [[9, 9], [6, 6]]) for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; if (i % (gap * 2) > 3) g.set(Math.round(Math.cos(a) * r), 0, Math.round(Math.sin(a) * r), 0); } }, { at: [0, 0.2, 0], size: 0.95 });
  return k.idle(T, [
    ...[['IsleA', 0, 13, 0, 1], ['IsleB', 11, 20, -4, -1], ['IsleC', -11, 18, 5, 1]].map(([n, x, y, z, s], i) => k.bake(n, T, (t) => { const a = i ? (t / T) * TAU * 1 : 0; return { p: [x * Math.cos(a) - z * Math.sin(a), y + sin(t, T, 2, i * 2) * 1.5, x * Math.sin(a) + z * Math.cos(a)], r: [sin(t, T, 1, i) * 4, i ? s * (t / T) * 360 : sin(t, T, 1) * 22, sin(t, T, 1, 2) * 4] }; })),
    k.bake('Pull', T, (t) => ({ r: [0, (-t / T) * 360, 0], s: [1 + sin(t, T, 4) * 0.06, 1, 1 + sin(t, T, 4) * 0.06] })), k.bake('Portal', T, (t) => ({ s: [1, 1, 1 + sin(t, T, 5) * 0.5] })), k.bake('Tree', T, (t) => ({ s: 1 + sin(t, T, 3) * 0.07 })),
    k.bits('Rise', 8, cyan, T, (t, i, n) => { const f = cyc(t, T, i, n, 3); const a = i * 0.8; return { p: [Math.cos(a) * 8 * (1 - f * 0.5), 1 + f * 11, Math.sin(a) * 8 * (1 - f * 0.5)], s: swell(f, 0.7) }; }),
  ]);
}
/** Ojo de la Grieta: sigue algo con la mirada, parpadea y dos aros de runas giran en contra. */
export function buildPropRiftEye() {
  const k = kitOf('PropRiftEye');
  const T = 8;
  const pink = k.glow('Iris', 0xf07ae0, 0xd020b0, 2);
  k.mesh('PillarMesh', null, (g) => {
    mound(g, 9, 2, [C.RIFT_D, C.RIFT], 8);
    g.fillBox(-5, 0, -5, 5, 2, 5, C.RIFT_D).fillBox(-4, 3, -4, 4, 3, 4, C.GOLD).fillBox(-3, 4, -3, 3, 5, 3, C.RIFT).fillBox(-2, 6, -2, 2, 7, 2, C.RIFT_L);
    // Garra de piedra que lo sostiene
    for (const s of LR) for (let i = 0; i <= 16; i++) { const a = -0.9 + (i / 16) * 2.2; const w = i < 10 ? 1 : 0; const x = Math.round(Math.cos(a) * 8.6); const y = Math.round(17 + Math.sin(a) * 9); g.fillBox(s * x - w, y, -w, s * x + w, y + 1, w, i % 4 === 3 ? C.RIFT_L : C.RIFT); }
  });
  const eye = k.part('EyeBall', null, [0.5, 17, 0.5], (g) => g.fillSphere(0, 0, 0, 5, C.BONE).fillBox(-1, -5, -2, 1, -5, 1, C.ROSE_D), { pivot: MID, relief: (g) => { crack(g, [[-8, 3, 7], [-5, 5, 9], [-3, 4, 10]], C.ROSE); crack(g, [[8, -4, 7], [6, -5, 8], [4, -4, 10]], C.ROSE); } });
  k.lit('Iris', eye, pink, (g) => g.fillBox(-2, -1, 0, 2, 1, 0, 0).fillBox(-1, -2, 0, 1, 2, 0, 0), { pivot: MID, at: [0, 0, 5] });
  k.mesh('Pupil', eye, (g) => g.fillBox(0, -1, 0, 0, 1, 0, C.DARK), { pivot: [0.5, 0.5, -5.2] });
  for (const [n, s] of [['LidTop', 1], ['LidLow', -1]]) k.part(n, null, [0.5, 17, 0.5], (g) => { for (let x = -6; x <= 6; x++) for (let y = 0; y <= 6; y++) for (let z = -6; z <= 6; z++) { const d = Math.hypot(x, y, z); if (d <= 6.4 && d > 5.3) g.set(x, s * y, z, y === 0 ? C.RIFT_L : C.RIFT_D); } }, { pivot: MID });
  const ringOf = (n, r, m) => { const o = k.node(n, null, [0.5, 17, 0.5]); k.lit(`${n}Mesh`, o, m, (g) => { for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU; if (i % 10 < 5) g.set(Math.round(Math.cos(a) * r), i % 10 === 2 ? 1 : 0, Math.round(Math.sin(a) * r), 0); } }, { pivot: MID, size: 0.8 }); };
  ringOf('RuneA', 16, pink); ringOf('RuneB', 13, k.glow('Cyan', 0x8ffcf6, 0x20c8c0, 1.5));
  const LOOK = [[0, 0, 0], [1, 6, 46], [2.6, 6, 46], [2.8, -14, -40], [4.4, -14, -40], [4.6, 12, 10], [6, 12, 10], [6.3, 0, 0], [T, 0, 0]];
  const gaze = (t) => { let i = 1; while (LOOK[i][0] < t) i++; const [a, b] = [LOOK[i - 1], LOOK[i]]; const f = (t - a[0]) / (b[0] - a[0]); const e = f * f * (3 - 2 * f); return [a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e]; };
  const shut = (t) => Math.max(0, ...[2.7, 4.5, 6.9, 7.2].map((b) => 1 - Math.abs(t - b) / 0.13));
  return k.idle(T, [
    k.bake('EyeBall', T, (t) => ({ r: [...gaze(t), 0] }), 24), k.bake('Iris', T, (t) => ({ s: 0.92 + Math.max(0, sin(t, T, 2)) * 0.25 })),
    k.bake('LidTop', T, (t) => { const [x, y] = gaze(t); return { r: [-52 + shut(t) * 52 + x * 0.4, 0, 0], yaw: y * 0.5 }; }, 30), k.bake('LidLow', T, (t) => { const [x, y] = gaze(t); return { r: [46 - shut(t) * 46 + x * 0.3, 0, 0], yaw: y * 0.5 }; }, 30),
    k.bake('RuneA', T, (t) => ({ r: [20, (t / T) * 360, 0] })), k.bake('RuneB', T, (t) => ({ r: [-28, (-t / T) * 360, 0] })),
  ]);
}
