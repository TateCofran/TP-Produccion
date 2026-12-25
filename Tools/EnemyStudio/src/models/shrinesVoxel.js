// Santuarios y guarida del jefe: ocupan 3x3 celdas (6 m). Clips: Idle (dormido), Activate, Active (en uso), Deactivate y Destroy (shrineRuin.js).
// En cada uno hay constructores con una tarea que empieza y termina: al final del ciclo lo que hicieron se convierte en el efecto del santuario.
import { hash } from '../enemies/voxelDetail.js';
import { makeKit, steps, wave } from '../enemies/enemyKit.js';
import { W } from './hubWorkers.js';
import { crack, rivets } from './relief/parts.js';
import { addTool, addWorker, carry, during, mix, phase, pop, quat, ramp, walk } from './shrineCrew.js';
import { addFire } from './voxelFire.js';
import { addRuin } from './shrineRuin.js';

const PALETTE = {
  hex: [
    '#7f7a73', '#a49c90', '#4c4844', // 0-2: piedra, clara, oscura
    '#5c6152', // 3: musgo seco
    '#cf9f3d', '#83642a', // 4-5: oro
    '#666b77', '#363943', // 6-7: hierro
    '#64452e', '#412c1e', // 8-9: madera
    '#e0d3b6', '#a39476', // 10-11: hueso
    '#96293a', // 12: tela roja
    '#16141b', // 13: hueco
    '#b7c0cf', '#8791a4', // 14-15: piedra Mortal
    '#3c2f4d', '#251c33', // 16-17: piedra Shadow
    '#2b2830', // 18: runa apagada
    '#33302e', '#514b46', // 19-20: roca de la guarida
    '#8b6a48', // 21: madera clara
    '#4a3527', '#6a4e38', // 22-23: tierra
    '#77747c', // 24: humo
    '#2f5f8a', // 25: tela azul
    '#4f6b3a', // 26: hiedra
    '#1d1a22', // 27: pluma, carbón
    '#6f3d2a', // 28: ladrillo, óxido
  ],
  kinds: 'stone stone stone - metal metal metal metal wood wood bone bone cloth - stone stone stone stone - stone stone wood stone stone - cloth fur fur stone',
};
const C = { STONE: 0, STONE_L: 1, STONE_D: 2, MOSS: 3, GOLD: 4, GOLD_D: 5, IRON: 6, IRON_D: 7, WOOD: 8, WOOD_D: 9, BONE: 10, BONE_D: 11, RED: 12, DARK: 13, MORTAL: 14, MORTAL_D: 15, SHADOW: 16, SHADOW_D: 17, OFF: 18, ROCK: 19, ROCK_L: 20, WOOD_L: 21, DIRT: 22, DIRT_L: 23, SMOKE: 24, BLUE: 25, IVY: 26, COAL: 27, RUST: 28 };
const V = 0.125; // el mismo voxel que el terreno
const OFF = 0.001;
const LR = [1, -1];
const TOP = 4; // altura del piso de la plataforma
const MID = [0.5, 0.5, 0.5];

/** Plataforma octogonal con dos escalones y ocho runas. */
function plinth(g, main = C.STONE, light = C.STONE_L, dark = C.STONE_D) {
  for (let x = -22; x <= 22; x++) for (let z = -22; z <= 22; z++) {
    const [a, b] = [Math.abs(x), Math.abs(z)];
    const n = hash(x >> 1, 3, z >> 1);
    if (a + b <= 31) g.fillBox(x, 0, z, x, 1, z, n < 0.16 ? C.MOSS : n > 0.8 ? light : a + b === 31 || a === 22 || b === 22 ? dark : main);
    if (a + b <= 25 && a <= 18 && b <= 18) g.fillBox(x, 2, z, x, 3, z, a + b === 25 || a === 18 || b === 18 ? light : n < 0.1 ? dark : main);
  }
  for (const [x, z] of RUNES) g.fillBox(x - 1, 3, z - 1, x + 1, 3, z + 1, C.OFF);
}
const RUNES = [[0, 16], [0, -16], [16, 0], [-16, 0], [11, 11], [-11, 11], [11, -11], [-11, -11]];

/**
 * Base de un santuario: plataforma, runas y los cuatro clips.
 * Idle (dormido) → Activate → Active (en uso) → Deactivate. Cada clip empieza en la pose exacta en la que termina el anterior.
 * Nada crece ni se achica: las luces se encienden, el fuego sube desde las brasas y los objetos salen de algún lado.
 */
function shrine(id, color, emissive, { from = [0, -16], order = 1 } = {}) {
  const k = makeKit(id, V, PALETTE, { roughness: 0.86, metalness: 0.08 });
  const lights = [];
  const sources = {}; // cómo se dibujó cada malla, para poder partirla
  const { mesh } = k;
  k.mesh = (name, parent, draw, o = {}) => { sources[name] = { draw, pivot: o.pivot ?? [0.5, 0, 0.5], relief: o.relief }; return mesh(name, parent, draw, o); };
  Object.assign(k, { crew: [], fires: [] });
  /** Luz con su propio momento de encendido. on/off: [desde, hasta] en Activate y Deactivate. idle: brillo dormida. own: la anima la escena. */
  const light = (name, c = color, e = emissive, { power = 1.9, on = [0.3, 0.9], off = [0, 0.8], idle = 0, own = false, ...dim } = {}) => {
    lights.push({ name, on, off, idle, own });
    return k.dim(k.glow(name, c, e, power), name, dim);
  };
  /** Las runas se encienden de a dos, empezando por donde nace la fuerza. */
  const runes = (tone = () => [color, emissive]) => {
    const list = RUNES.map(([x, z]) => ({ x, z, d: Math.hypot(x - from[0], z - from[1]), tone: tone(x) }));
    const groups = new Map();
    list.sort((a, b) => (a.d - b.d) * order).forEach((r, i) => { const key = `${i >> 1}_${r.tone[1]}`; groups.set(key, [...(groups.get(key) ?? []), { ...r, step: i >> 1 }]); });
    [...groups.values()].forEach((group, i) => {
      const t = 0.25 + group[0].step * 0.28;
      const mat = light(`Runes${i}`, ...group[0].tone, { on: [t, t + 0.5], off: [(3 - group[0].step) * 0.18, 0.6 + (3 - group[0].step) * 0.18] });
      k.lit(`RuneSet_${i}`, null, mat, (g) => { for (const { x, z } of group) g.fillBox(x - 1, 0, z, x + 1, 0, z, 0).fillBox(x, 0, z - 1, x, 0, z + 1, 0); }, { at: [0, 3.15, 0] });
    });
  };
  /** beat: cada cuánto la escena vuelve a la pose inicial (ahí se puede apagar). */
  const finish = ({ rest, restTime = 6, wake, wakeTime = 2.8, active, activeTime, beat = activeTime, sleep, sleepTime = 2.8 }) => {
    const glow = (d, f) => lights.map((l) => k.power(l.name, ...f(l, d)));
    k.clip('Idle', restTime, [...glow(restTime, (l, d) => [[0, d], [l.idle, l.idle]]), ...rest(restTime)]);
    k.clip('Activate', wakeTime, [...glow(wakeTime, ({ on: [a, b], idle, own }, d) => (own ? [[0, d], [idle, idle]] : [[0, a, a + (b - a) * 0.6, b, d], [idle, idle, 1.25, 1, 1]])), ...wake(wakeTime)]);
    k.clip('Active', activeTime, [...lights.filter((l) => !l.own).map((l) => k.power(l.name, [0, activeTime], [1, 1])), ...active(activeTime)]);
    k.clip('Deactivate', sleepTime, [...glow(sleepTime, ({ off: [a, b], idle, own }, d) => (own ? [[0, d], [idle, idle]] : [[0, a + 0.001, b, d], [1, 1, idle, idle]])), ...sleep(sleepTime)]);
    k.root.beat = beat;
    return addRuin(id, k.done(), { k, sources, crew: k.crew, fires: k.fires, smoke: C.SMOKE, rock: [C.ROCK, C.ROCK_L], glow: [color, emissive] });
  };
  /** n cubitos sueltos; su movimiento se graba con `each`. */
  const bits = (name, n, paint, size = 1) => {
    const list = Array.from({ length: n }, (_, i) => `${name}_${i}`);
    for (const [i, m] of list.entries()) {
      if (typeof paint === 'number') k.mesh(m, null, (g) => g.set(0, 0, 0, paint), { pivot: MID });
      else k.lit(m, null, Array.isArray(paint) ? paint[i % paint.length] : paint, (g) => g.set(0, 0, 0, 0), { pivot: MID, size });
    }
    return { list, each: (dur, fn) => list.flatMap((m, i) => k.bake(m, dur, (t) => fn(t, i, n))), none: (dur) => list.map((m) => k.scl(m, [0, dur], [OFF, OFF])) };
  };
  /** Columna de humo: sube, se abre y se deshace. power(t) la regula. */
  const smoke = (name, n, [x, y, z], { rise = 14, size = 2, every = 3, drift = 3 } = {}) => {
    const b = bits(name, n, C.SMOKE);
    return (dur, power = () => 1) => b.each(dur, (t, i) => { const f = phase(t, dur, i, n, Math.max(1, Math.round(dur / every))); return { p: [x + Math.sin(f * 5 + i * 2) * drift * f, y + f * rise, z + Math.cos(f * 4 + i) * drift * f], r: [0, f * 140, f * 60], s: Math.max(OFF, pop(f ** 0.7, size) * power(t)) }; });
  };
  /** Tres zetas que salen de una cabeza dormida. */
  const snore = (name, [x, y, z]) => {
    for (let i = 0; i < 3; i++) k.mesh(`${name}_${i}`, null, (g) => g.fillBox(-2, 2, 0, 2, 2, 0, C.BONE).set(1, 1, 0, C.BONE).set(0, 0, 0, C.BONE).set(-1, -1, 0, C.BONE).fillBox(-2, -2, 0, 2, -2, 0, C.BONE), { pivot: MID });
    return (dur, on = true) => [0, 1, 2].flatMap((i) => (on ? k.bake(`${name}_${i}`, dur, (t) => { const f = phase(t, dur, i, 3, 2); return { p: [x + f * 5 + Math.sin(f * 7), y + f * 9, z], r: [-25, 0, Math.sin(f * 8) * 14], s: pop(f, 0.3 + f * 0.4) }; }) : [k.scl(`${name}_${i}`, [0, dur], [OFF, OFF])]));
  };
  /** Mueve un nodo arriba o abajo de su lugar: así suben el fuego, la reja, los aros. */
  const lift = (name, times, ys) => k.pos(name, times, ys.map((y) => [0, y, 0]));
  return { k, light, runes, finish, bits, smoke, snore, lift };
}
/** Pose completa: lo que no se nombra vuelve a neutro. */
const S = (pose = {}) => ({ torso: 2, torsoY: 0, torsoZ: 0, head: 0, headY: 0, headZ: 0, armL: 4, armR: 4, armLZ: 0, armRZ: 0, crouch: 0, swing: 1, both: 0, hr: null, hl: null, look: null, ...pose });
/** Punto delante de un constructor: adelante, a su derecha y alto. */
const ahead = ({ x, z, yaw }, f, r, y) => { const [s, c] = [Math.sin((yaw * Math.PI) / 180), Math.cos((yaw * Math.PI) / 180)]; return [x + s * f + c * r, y, z + c * f - s * r]; };
const lampBox = (g, x, y, z) => g.fillBox(x - 1, y, z - 1, x + 1, y, z + 1, C.IRON_D).fillBox(x - 1, y + 4, z - 1, x + 1, y + 4, z + 1, C.IRON_D).set(x, y + 5, z, C.GOLD).fillBox(x - 1, y + 1, z - 1, x - 1, y + 3, z - 1, C.IRON).fillBox(x + 1, y + 1, z + 1, x + 1, y + 3, z + 1, C.IRON);
const flick = (k, name, dur, n = 6, amp = 0.2, seed = 1) => k.scl(name, steps(n, dur), Array.from({ length: n + 1 }, (_, i) => [1, 1 + (hash(i % n, seed, 3) - 0.5) * 2 * amp, 1]));
const still = (k, name, dur, p) => k.pos(name, [0, dur], [p, p]);

// ============================================================================
// FORJA: el aprendiz saca el metal del horno y lo sostiene, el maestro lo martilla, se templa en el barril y va al cajón de entregas
// ============================================================================
export function buildShrineForge() {
  const { k, light, runes, finish, bits, smoke, snore, lift } = shrine('ShrineForge', 0xff9a30, 0xff5a00);
  const BARREL = [-5, 15];
  k.mesh('ForgeMesh', null, (g) => {
    plinth(g);
    // Horno de ladrillo con arco de hierro
    g.fillBox(-9, 4, -15, 9, 16, -5, C.STONE_D).fillBox(-10, 4, -16, 10, 6, -4, C.STONE).fillBox(-10, 16, -16, 10, 17, -4, C.STONE_L);
    for (let y = 7; y <= 15; y++) for (let x = -9; x <= 9; x++) if (hash((x + (y % 2)) >> 1, y, 2) < 0.3) g.set(x, y, -5, C.RUST);
    g.clearBox(-5, 6, -11, 5, 13, -4).clearBox(-4, 14, -11, 4, 14, -5).fillBox(-6, 6, -4, -6, 13, -4, C.IRON).fillBox(6, 6, -4, 6, 13, -4, C.IRON);
    g.fillBox(-6, 14, -4, 6, 15, -4, C.IRON).fillBox(-1, 14, -3, 1, 16, -3, C.GOLD).fillBox(-5, 6, -12, 5, 14, -12, C.DARK).fillBox(-5, 5, -11, 5, 5, -4, C.DARK);
    // Lecho de carbón desparejo
    for (let x = -5; x <= 5; x++) for (let z = -11; z <= -6; z++) if (hash(x, 3, z) < 0.8) g.set(x, 6, z, C.COAL);
    for (let y = 18; y <= 31; y++) { const w = y < 22 ? 6 - (y - 18) : 3; g.fillBox(-w, y, -10 - w, w, y, -10 + w, y % 5 ? (hash(y, 4, w) < 0.3 ? C.RUST : C.STONE_D) : C.STONE).clearBox(-1, y, -11, 1, y, -9); }
    g.fillBox(-4, 31, -14, 4, 32, -6, C.IRON_D).clearBox(-2, 31, -12, 2, 32, -8);
    // Estante de armas y carbonera sobre el flanco izquierdo
    g.fillBox(-17, 4, -13, -11, 5, -11, C.WOOD_D).fillBox(-17, 12, -13, -11, 12, -13, C.WOOD).fillBox(-17, 5, -13, -17, 13, -13, C.WOOD).fillBox(-11, 5, -13, -11, 13, -13, C.WOOD);
    for (const x of [-16, -14, -12]) g.fillBox(x, 6, -12, x, 15, -12, C.IRON).fillBox(x - 1, 8, -12, x + 1, 8, -12, C.GOLD).set(x, 6, -12, C.RED);
    g.fillBox(-17, 4, -8, -12, 6, -3, C.WOOD_D).clearBox(-16, 5, -7, -13, 6, -4).fillBox(-16, 5, -7, -13, 5, -4, C.COAL).set(-14, 6, -5, C.COAL).set(-13, 6, -6, C.COAL).set(-15, 6, -6, C.COAL);
    // Lingotes apilados adelante
    g.fillBox(5, 4, 14, 9, 4, 15, C.IRON).fillBox(5, 4, 12, 9, 4, 12, C.IRON).fillBox(6, 5, 12, 6, 5, 15, C.GOLD).fillBox(8, 5, 12, 8, 5, 15, C.IRON);
    // Barril de temple y cajón de entregas con paja
    g.fillCylinderY(...BARREL, 4, 7, 3.3, C.WOOD);
    for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) if (Math.hypot(x, z) < 2.4) g.clear(BARREL[0] + x, 7, BARREL[1] + z).set(BARREL[0] + x, 6, BARREL[1] + z, C.BLUE);
    g.fillBox(-17, 4, 3, -11, 7, 8, C.WOOD).clearBox(-16, 5, 4, -12, 7, 7).fillBox(-17, 5, 3, -11, 5, 8, C.WOOD_D);
    for (let x = -16; x <= -12; x++) for (let z = 4; z <= 7; z++) g.fillBox(x, 5, z, x, hash(x, 5, z) < 0.35 ? 7 : 6, z, hash(x, 9, z) < 0.5 ? C.BONE_D : C.GOLD_D);
    for (const x of [-17, -11]) for (const z of [3, 8]) g.set(x, 7, z, C.IRON);
    // Yunque sobre un tocón
    g.fillBox(1, 4, 5, 5, 4, 7, C.WOOD).fillBox(2, 5, 5, 4, 5, 7, C.IRON_D).fillBox(0, 6, 5, 6, 6, 7, C.IRON).set(-1, 6, 6, C.IRON);
    // Fuelle: base, tabla de abajo y tobera que entra al horno
    g.fillBox(13, 4, -9, 14, 4, -7, C.WOOD_D).fillBox(17, 4, -9, 17, 4, -7, C.WOOD_D);
    for (let x = 0; x <= 6; x++) { const w = Math.min(3, 1 + (x >> 1)); g.fillBox(11 + x, 5, -8 - w, 11 + x, 5, -8 + w, C.WOOD); }
    g.fillBox(9, 6, -8, 11, 6, -8, C.IRON).fillBox(10, 5, -9, 10, 7, -7, C.IRON_D);
  }, { relief(g) {
    rivets(g, [[13, 14], [13, 20], [13, 26], [6, 30], [10, 30]], -6, C.GOLD); crack(g, [[-18, 10, -7], [-15, 16, -7], [-17, 24, -7]], C.STONE);
    for (const y of [9, 14]) for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; g.set(Math.round(BARREL[0] * 2 + 0.5 + Math.cos(a) * 7), y, Math.round(BARREL[1] * 2 + 0.5 + Math.sin(a) * 7), C.IRON); }
  } });

  // --- Fuego: siempre hay brasas; al activar, las llamas suben desde el carbón ---
  const coal = light('Coal', 0xffb048, 0xff5a08, { power: 1.6, idle: 0.32, on: [0.1, 1], off: [0.4, 2.2], cold: 0x1d1a22, hold: true });
  k.lit('EmberBed', null, coal, (g) => { for (let x = -9; x <= 9; x++) for (let z = -5; z <= 4; z++) if (hash(x, 2, z) < 0.5) g.fillBox(x, 0, z, x, hash(x, 7, z) < 0.3 ? 1 : 0, z, 0); }, { at: [0.25, 6.6, -7.8], size: 0.5 });
  const glowWall = light('Mouth', 0xff7a20, 0xc83200, { power: 0.9, idle: 0.12, on: [0.3, 1.4], off: [0.3, 2], cold: 0x16141b, hold: true });
  k.lit('MouthGlow', null, glowWall, (g) => g.fillBox(-4, 0, 0, 4, 6, 0, 0).fillBox(-3, 7, 0, 3, 7, 0, 0), { at: [0, 6.5, -10.9] });
  const fire = addFire(k, 'ForgeFire', null, { at: [0, 6.6, -8.2], w: 9, d: 3, h: 13, tongues: 4 });
  const stack = addFire(k, 'ChimneyFire', null, { at: [0, 31, -9.5], w: 3, d: 3, h: 10, tongues: 1, seed: 4, material: fire.material });
  const LOW = [-5.4, -6.5];
  runes();

  // --- Fuelle: una tapa con bisagra en la tobera y tres pliegues de cuero que la siguen ---
  const HINGE = [11, 6.1, -7.5];
  const plate = (g, y, paint, inset = 0) => { for (let x = 0; x <= 6; x++) { const w = Math.min(3, 1 + (x >> 1)) - inset; g.fillBox(x, y, -w, x, y, w, paint); } };
  for (const i of [1, 2, 3]) { const n = k.node(`BellowsFold_${i}`, null, HINGE); k.mesh(`BellowsFoldMesh_${i}`, n, (g) => plate(g, 0, C.RED, i === 2 ? 1 : 0), { pivot: [0, 0.35, 0.5] }); }
  const lid = k.node('BellowsLid', null, HINGE);
  k.mesh('BellowsLidMesh', lid, (g) => { plate(g, 0, C.WOOD_L); g.fillBox(1, 1, 0, 5, 1, 0, C.IRON_D).fillBox(7, 0, -2, 7, 0, 2, C.WOOD_D).set(7, 0, -3, C.GOLD).set(7, 0, 3, C.GOLD); }, { pivot: [0, 0, 0.5] });
  const bellows = (d, angle) => [...[1, 2, 3].flatMap((i) => k.bake(`BellowsFold_${i}`, d, (t) => ({ r: [0, 0, (angle(t) * i) / 4] }), 20)), ...k.bake('BellowsLid', d, (t) => ({ r: [0, 0, angle(t)] }), 20)];
  const handle = (a) => { const r = (a * Math.PI) / 180; const [x, y] = [HINGE[0] + 7.5 * Math.cos(r) - 0.5 * Math.sin(r), HINGE[1] + 7.5 * Math.sin(r) + 0.5 * Math.cos(r)]; return { r: [x + 0.4, y + 0.3, -9], l: [x + 0.4, y + 0.3, -6] }; };

  // --- Las tres piezas: entran como un tocho y toman forma a martillazos ---
  const shapes = [
    (g) => g.fillBox(0, 0, -1, 0, 0, 0, 0).fillBox(-2, 0, 1, 2, 0, 1, 0).fillBox(-1, 0, 2, 1, 0, 8, 0).set(0, 0, 9, 0), // espada
    (g) => g.fillBox(0, 0, -1, 0, 0, 9, 0).fillBox(1, 0, 5, 2, 0, 8, 0).fillBox(3, 0, 4, 3, 0, 9, 0).fillBox(-2, 0, 6, -1, 0, 7, 0), // hacha
    (g) => { g.fillBox(0, 0, -1, 0, 0, 0, 0).fillBox(0, 1, 5, 0, 1, 5, 0); for (let x = -4; x <= 4; x++) for (let z = 1; z <= 9; z++) if (Math.hypot(x, z - 5) < 4.4) g.set(x, 0, z, 0); }, // escudo
  ];
  shapes.forEach((draw, i) => k.lit(`Piece_${i}`, null, light(`Heat${i}`, 0xffd070, 0xff7a18, { power: 2.1, own: true, cold: 0x8f99ab, hold: true }), draw, { pivot: MID, size: 0.5 }));

  const sparks = bits('Spark', 14, k.glow('Hot', 0xffe08a, 0xffa820, 2.4), 0.45);
  const steam = bits('Steam', 7, C.BONE);
  const puff = smoke('Smoke', 6, [0, 35, -10], { rise: 17, size: 2.4 });

  // --- Los tres constructores ---
  const feeder = addWorker(k, 'Feeder', { at: [-1.3, TOP, 0.5], yaw: 180, helmet: W.HELM_B, beard: W.BEARD_B, tunic: W.APRON_L });
  const smith = addWorker(k, 'Smith', { at: [10.6, TOP, 5.4], yaw: -90, helmet: W.HELM_R, beard: W.BEARD_G, tunic: W.APRON_D });
  const stoker = addWorker(k, 'Stoker', { at: [22.4, 2, -7.5], yaw: -90, helmet: W.HELM_Y, beard: W.BEARD_R });
  addTool(k, 'Tongs', 'tongs');
  addTool(k, 'Sledge', 'sledge');
  const zzz = snore('Zzz', [18, 14, -5]);

  const B = 11; // una pieza
  const T = B * 3;
  const HITS = [3.7, 4.35, 5, 5.65];
  const beats = [0, 1, 2].map((i) => i * B);
  const later = (b, keys) => keys.map((key) => ({ ...key, t: key.t + b }));
  const GRIP = S({ hr: [-3.7, 8.1, -1.9], toolR: 0, both: 1, bothAt: -1.1, look: [-3, 7, -8], swing: 0 });
  const feed = feeder.act(T, beats.flatMap((b, n) => later(b, [
    { t: 0, ...GRIP, x: -1.3, z: 0.5, yaw: 180 }, { t: 0.35, hr: [-3.7, 8.3, -1.6] }, { t: 0.55, hr: [-3.7, 8, -1.8] },
    { t: 0.95, hr: null, armR: -84, armRZ: -12, z: 2.6, look: null }, { t: 1.7, x: -4.4, z: 5.6, toolR: -8, head: 6 }, { t: 2.05, toolR: -44, armR: -66, armRZ: -4, x: -5.4, z: 6.6, yaw: 180 }, { t: 2.65, x: -5.9, z: 7.8, yaw: 90, toolR: -40, armRZ: 0 },
    { t: 3.15, hr: [-3.1, 7.55, 6.4], toolR: 0, look: [3, 7, 6.4] },
    ...HITS.flatMap((h) => [{ t: h, hr: [-3.1, 7.55, 6.4], torso: 6 }, { t: h + 0.09, hr: [-3.2, 7.95, 6.4] }, { t: h + 0.28, hr: [-3.1, 7.55, 6.4] }]),
    { t: 6.2, hr: null, armR: -66, armRZ: -6, toolR: -44, look: null, head: -6 }, { t: 6.95, x: -7.6, z: 8.8, yaw: 0, toolR: -36 },
    { t: 7.35, hr: [-4.7, 11.3, 11.4], toolR: 22, look: [-5, 6, 15], head: 10 }, { t: 7.6, hr: [-4.7, 10.5, 11.7], toolR: 47 }, { t: 7.9, hr: [-5.1, 10.7, 11.7] }, { t: 8.15, hr: [-4.6, 10.5, 11.7] },
    { t: 8.45, hr: [-4.2, 10.8, 12.4], toolR: 10 }, { t: 8.75, hr: null, armR: -72, armRZ: -6, toolR: -44, look: null, head: -8 }, { t: 9.35, x: -7.2, z: 3.4, yaw: -90, toolR: -30 },
    { t: 9.65, hr: [-9.5, 10.7, 5.9], toolR: 45, look: [-14, 6, 6] }, { t: 9.8, hr: [-10.2, 10.6, 6.9], toolR: 38 }, { t: 10.1, hr: null, armR: -88, toolR: -30, look: null, head: [-4, 6, -8][n], armRZ: 10 },
    { t: 10.7, x: -1.5, z: 1.4, yaw: 180, toolR: 0, armR: -60 },
  ])));
  const REST_HAMMER = S({ hr: [9.2, 8.7, 7], toolR: 0, armL: -14, armLZ: -6, look: [-2, 8, 2] });
  const RAISE = { hr: [11.6, 12.3, 8.7], toolR: -126, torsoY: 20, armL: -44 };
  const forge = smith.act(T, beats.flatMap((b, n) => later(b, [
    { t: 0, ...REST_HAMMER }, { t: 1.5, look: [-5, 9, 5] }, { t: 2.6, hr: [11, 10.4, 8.8], toolR: -40, armL: -20, look: [2, 7, 6] },
    ...HITS.flatMap((h, i) => [{ t: h - 0.24, ...RAISE }, { t: h, hr: [7.8, 9.7, 6.8], toolR: 3, torsoY: -12, armL: 10, hit: true }, { t: h + 0.12, hr: [8, 10.4, 6.9], toolR: i < 3 ? -20 : -8 }]),
    { t: 6.3, ...REST_HAMMER, look: [-5, 9, 11] }, ...[
      [{ t: 6.9, armL: -150, armLZ: 34, head: 10 }, { t: 7.25, armLZ: 18 }, { t: 7.55, armLZ: 36 }, { t: 8.1, armL: -14, armLZ: -6 }], // se seca la frente
      [{ t: 7.4, look: [-5, 7, 15], torso: 10 }, { t: 8.1, head: 0 }, { t: 8.6, hr: [9.2, 9.5, 7], toolR: -14 }, { t: 8.75, hr: [9.2, 8.7, 7], toolR: 0, hit: true }], // golpecito: ¡listo!
      [{ t: 7, armL: -120, armLZ: -22, torso: -2 }, { t: 7.6, armL: -150, armLZ: -30, torso: -5, torsoY: -6 }, { t: 8.3, armL: -14, armLZ: -6, torso: 2, torsoY: 0 }], // se estira
    ][n], { t: 9.6, look: [-13, 7, 6] }, { t: 10.5, ...REST_HAMMER },
  ])));
  const PUMPS = 5 * 3;
  const swing = (t) => { const a = (t / T) * PUMPS * Math.PI * 2; return Math.cos(a - 0.35 * Math.sin(a)); }; // baja con fuerza, sube descansado
  const angle = (t) => 15 + swing(t) * 10;
  const pump = stoker.act(T, Array.from({ length: PUMPS * 2 }, (_, i) => ({ t: (i * T) / PUMPS / 2, crouch: i % 2 ? 1.5 : 0, head: i % 2 ? 4 : -8, torso: i % 2 ? 4 : -4, look: i % 6 === 1 ? [0, 9, -5] : null })), { hold: (t) => handle(angle(t)) });

  /** La pieza en las tenazas. Gira sobre sí misma entre golpe y golpe. */
  const inTongs = (routine, b = 0) => (t) => { const u = t - b; const roll = HITS.reduce((n, h, i) => n + (i < 3 ? ramp(u, h + 0.16, h + 0.42) : 0), 0) * 180; const g = routine.grip(t, 1, [0, 0, 3.4]); return { p: g.p, q: g.q.clone().multiply(quat(0, 0, roll)) }; };
  const slot = inTongs(feed)(0);
  const UNDER = { p: [slot.p[0], 1.8, slot.p[2]], q: slot.q };
  const lump = (f) => ({ s: [0.55 + 0.45 * f, 2 - f, 0.68 + 0.32 * f] });
  const pieceTracks = (i) => {
    const b = i * B;
    const time = (t) => ((t - b) % T + T) % T;
    const drop = inTongs(feed, b);
    const at = (t) => {
      const u = time(t);
      if (u < 9.7) return drop(b + u);
      if (u < 10.05) { const o = drop(b + 9.7); const f = ((u - 9.7) / 0.35) ** 2; return { p: mix(o.p, [-13.6, 5.4, 6], f), q: o.q.clone().slerp(quat(0, -90, 0), f) }; } // cae en la paja
      if (u < 12) return { p: mix([-13.6, 5.4, 6], [-13.6, 1.8, 6], (u - 10.4) / 0.5), q: quat(0, -90, 0) };
      if (u < T - 6) return { p: mix([-13.6, 1.8, 6], UNDER.p, (u - 12) / 1.5), q: quat(0, -90, 0).slerp(UNDER.q, Math.min(1, (u - 12) / 1.5)) }; // vuelve bajo el piso
      return { p: mix(UNDER.p, slot.p, ramp(u, T - 6, T - 3.5)), q: UNDER.q }; // asoma entre las brasas
    };
    const shaped = (t) => { const u = time(t); return lump(u > 12 ? 0 : HITS.reduce((n, h) => n + ramp(u, h - 0.02, h + 0.05) / 4, 0)); };
    const heat = steps(T * 4, T);
    return [...k.bake(`Piece_${i}`, T, (t) => ({ ...at(t), ...shaped(t) }), 20), k.power(`Heat${i}`, heat, heat.map((t) => { const u = time(t); return u > 20 ? ramp(u, T - 5, T - 1) : 1 - ramp(u, 7.5, 8.2); })).optimize()];
  };
  /** Con el santuario quieto: la primera pieza espera en las brasas y las otras, guardadas. */
  const waiting = (d, heat) => [0, 1, 2].flatMap((i) => [...k.bake(`Piece_${i}`, d, () => ({ ...(i ? UNDER : slot), ...lump(0) }), 1), ...(i ? [] : [k.power('Heat0', ...heat)])]);
  const tools = (d, f, s) => [...carry(k, 'Tongs', d, [[0, (t) => f.grip(t, 1)]]), ...carry(k, 'Sledge', d, [[0, (t) => s.grip(t, 1)]])];
  const flames = (d) => [...fire(d), ...stack(d)];
  const NAP = 9; // el fuelle, apenas abierto

  const DOZE = S({ ...REST_HAMMER, look: null, head: 22, torso: 2, armL: 0, armLZ: 0, crouch: 0.6 });
  const POKE = S({ ...GRIP, look: null, head: 12, torso: 10 });
  return finish({
    activeTime: T, beat: B,
    rest: (d) => {
      const f = feeder.act(d, [{ t: 0, ...POKE }, { t: 0.5, hr: [-4.2, 7.8, -2], toolRY: -7 }, { t: 0.9, hr: [-3.7, 7.9, -1.5], toolRY: 0 }, { t: 1.4, hr: [-3.3, 7.8, -2], toolRY: 7 }, { t: 1.9, hr: [-3.7, 8, -1.6], toolRY: 0 }, { t: 2.8, head: 20 }, { t: 3.4, headY: 48, head: 2 }, { t: 4.4, headY: 48, head: 6 }, { t: 5, headY: 0, head: 14 }]);
      const s = smith.act(d, [{ t: 0, ...DOZE }, { t: 2.4, head: 34, torso: 4, crouch: 1.1 }, { t: 2.6, head: 2, torso: 6, crouch: 0.4 }, { t: 3.1, headY: 24 }, { t: 3.7, headY: -20, head: 6 }, { t: 4.6, headY: 0, head: 20 }]);
      const n = stoker.act(d, [{ t: 0, head: 26, torso: 2, crouch: 1.2 }, { t: 3, head: 32, headZ: 8, crouch: 1.5 }], { hold: () => handle(NAP) });
      return [...f.tracks(), ...s.tracks(), ...n.tracks(), ...tools(d, f, s), ...waiting(d, [[0, d], [0, 0]]), ...zzz(d), ...puff(d, () => 0.35), ...sparks.none(d), ...steam.none(d), ...bellows(d, () => NAP), ...flames(d), lift('ForgeFire', [0, d], [LOW[0], LOW[0]]), lift('ChimneyFire', [0, d], [LOW[1], LOW[1]])];
    },
    // El carbón revive, la llama sube y cada uno reacciona a su tiempo
    wake: (d) => {
      const f = feeder.act(d, [{ t: 0, ...POKE }, { t: 0.35, head: 4 }, { t: 0.75, ...S({ hr: null, armR: -58, armL: -70, toolR: -30, torso: -14, head: -10, swing: 0 }), z: 2.6 }, { t: 1.4, torso: -4, head: -4, look: [0, 9, -6] }, { t: 2.1, z: 1.4, armR: -52, armL: -50, toolR: -6 }, { t: d, ...GRIP, z: 0.5 }]);
      const s = smith.act(d, [{ t: 0, ...DOZE }, { t: 0.7, head: 30 }, { t: 1.05, head: -8, torso: -2, crouch: 0, look: [0, 9, -5] }, { t: 1.7, armL: -150, armLZ: -20, torso: -12 }, { t: 2.2, armL: -40, armLZ: 0, torso: 4 }, { t: d, ...REST_HAMMER }]);
      const lever = (t) => NAP + (25 - NAP) * ramp(t, 1.1, 1.7) - 19 * ramp(t, 1.75, 2.05) + 19 * ramp(t, 2.1, d);
      const n = stoker.act(d, [{ t: 0, head: 26, torso: 2, crouch: 1.2 }, { t: 0.4, head: 34 }, { t: 0.65, head: -14, crouch: 0, torso: 4 }, { t: 1.1, look: [0, 9, -5] }, { t: 1.7, crouch: 0, look: null }, { t: 2.05, crouch: 1.8, head: 8 }, { t: d, crouch: 0, head: -6, torso: -2 }], { hold: (t) => handle(lever(t)) });
      return [...f.tracks(), ...s.tracks(), ...n.tracks(), ...tools(d, f, s), ...waiting(d, [[0, 0.6, d], [0, 0, 1]]), ...zzz(d, false), ...puff(d, (t) => 0.35 + ramp(t, 0.5, 2) * 0.65), ...sparks.none(d), ...steam.none(d), ...bellows(d, lever), ...flames(d), lift('ForgeFire', [0, 0.3, 1.1, 1.7, 2.1, d], [LOW[0], LOW[0], -2.2, -2.6, 0.5, 0]), lift('ChimneyFire', [0, 1.9, 2.3, d], [LOW[1], LOW[1], 0, -1.5])];
    },
    active: (d) => {
      const blow = (t) => Math.max(0, -swing(t - 0.12));
      const quench = (t) => beats.map((b) => t - b - 7.5).find((v) => v > 0 && v < 2.2) ?? -1;
      return [
        ...feed.tracks(), ...forge.tracks(), ...pump.tracks(), ...tools(d, feed, forge), ...[0, 1, 2].flatMap(pieceTracks), ...zzz(d, false), ...puff(d), ...bellows(d, angle), ...flames(d),
        // El fuego responde al fuelle
        ...k.bake('ForgeFire', d, (t) => ({ p: [0, 6.6 + blow(t) * 0.9 - 0.2, -8.2] }), 12), ...k.bake('ChimneyFire', d, (t) => ({ p: [0, 29.5 + blow(t - 0.15) * 1.8, -9.5] }), 12),
        ...sparks.each(d, (t, i) => { const h = beats.flatMap((b) => HITS.map((v) => v + b)).find((v) => t >= v && t < v + 0.55); const f = h ? (t - h) / 0.55 : 0; const a = i * 2.4; const r = 1 + (5 + (i % 4) * 2.2) * f; return { p: [3 + Math.cos(a) * r, 8.2 + Math.sin(f * 2.6) * (3 + (i % 3) * 1.6) - f * 3.4, 6.5 + Math.sin(a) * r], s: h ? 1.5 * (1 - f) + OFF : OFF }; }),
        ...steam.each(d, (t, i) => { const f = (quench(t) - i * 0.13) / 1.1; return { p: [BARREL[0] + 0.5 + Math.sin(i * 2 + f * 3) * 2, 7.5 + f * 12, BARREL[1] + 0.5 + Math.cos(i * 2) * 2], r: [0, f * 90, 0], s: f > 0 && f < 1 ? pop(f, 2) : OFF }; }),
      ];
    },
    sleep: (d) => {
      const f = feeder.act(d, [{ t: 0, ...GRIP }, { t: 0.6, hr: [-3.7, 8.1, -1.4], look: [0, 6, -8] }, { t: 1.3, headY: 40, look: null, torso: -2 }, { t: 1.9, headY: -30 }, { t: d, ...POKE }]);
      const s = smith.act(d, [{ t: 0, ...REST_HAMMER }, { t: 0.7, look: [0, 7, -6] }, { t: 1.3, armL: -150, armLZ: 32, look: null, head: 8 }, { t: 1.8, armLZ: 14 }, { t: 2.2, armL: -20, torso: 8 }, { t: d, ...DOZE }]);
      const lever = (t) => 25 + (NAP - 25) * ramp(t, 0.1, 1.5);
      const n = stoker.act(d, [{ t: 0, head: -6, torso: -2 }, { t: 0.7, look: [0, 7, -5] }, { t: 1.5, look: null, head: -24, crouch: 0.4 }, { t: 2, head: 6 }, { t: d, head: 26, torso: 2, crouch: 1.2 }], { hold: (t) => handle(lever(t)) });
      return [...f.tracks(), ...s.tracks(), ...n.tracks(), ...tools(d, f, s), ...waiting(d, [[0, 0.8, d], [1, 0.8, 0]]), ...zzz(d, false), ...puff(d, (t) => 1 - ramp(t, 0.3, 2.4) * 0.65), ...sparks.none(d), ...steam.none(d), ...bellows(d, lever), ...flames(d), lift('ForgeFire', [0, 0.5, 1.2, 1.9, d], [0, -1.2, -2.8, -4.4, LOW[0]]), lift('ChimneyFire', [0, 0.7, d], [-1.5, LOW[1], LOW[1]])];
    },
  });
}

// ============================================================================
// TORRE DE VIGÍA: el vigía empuja la barra y gira la lente; el cartógrafo da vuelta cada parte del mapa cuando la luz la descubre
// ============================================================================
export function buildShrineWatchtower() {
  const { k, light, runes, finish } = shrine('ShrineWatchtower', 0x9beaff, 0x28b4ff, { from: [0, 9] });
  k.mesh('TowerMesh', null, (g) => {
    plinth(g);
    for (let y = 4; y <= 38; y++) {
      const w = y < 8 ? 9 : y < 12 ? 8 : 7;
      for (let x = -w; x <= w; x++) for (let z = -w; z <= w; z++) {
        const [a, b] = [Math.abs(x), Math.abs(z)];
        if (a + b > w * 1.55 || Math.max(a, b) < w - 1) continue;
        const n = hash(x >> 1, y >> 1, z >> 1);
        g.set(x, y, z, y === 11 || y === 26 ? C.STONE_L : n < 0.15 ? C.STONE_D : n > 0.93 ? C.MOSS : C.STONE);
      }
    }
    // Puerta con alero, saeteras y estandartes
    g.fillBox(-3, 4, 9, 3, 11, 9, C.STONE_L).fillBox(-2, 4, 9, 2, 10, 10, C.WOOD_D).fillBox(1, 7, 11, 1, 7, 11, C.GOLD).fillBox(-4, 4, 10, 4, 4, 13, C.STONE_L).fillBox(-4, 12, 9, 4, 12, 12, C.RED).fillBox(-4, 13, 9, 4, 13, 10, C.WOOD_D);
    for (const y of [16, 30]) for (const s of LR) g.fillBox(s * 7, y, 0, s * 7, y + 4, 0, C.DARK).fillBox(0, y, s * 7, 0, y + 4, s * 7, C.DARK);
    for (const s of LR) g.fillBox(s * 4 - 1, 15, 8, s * 4 + 1, 24, 8, C.RED).fillBox(s * 4, 14, 8, s * 4, 14, 8, C.RED).fillBox(s * 4 - 1, 25, 8, s * 4 + 1, 25, 8, C.GOLD).fillBox(s * 4, 18, 9, s * 4, 21, 9, C.GOLD);
    // Escalera exterior de mano y hiedra
    for (let y = 4; y <= 40; y++) { g.set(-8, y, -2, C.WOOD).set(-8, y, 2, C.WOOD); if (y % 3 === 0) g.fillBox(-8, y, -1, -8, y, 1, C.WOOD_L); }
    for (let y = 4; y <= 27; y++) for (let x = 2; x <= 7; x++) if (hash(x, y, 9) < 0.62 - (y - 4) * 0.02 && x > 2 + (y - 4) * 0.12) g.set(x, y, y < 8 ? -10 : y < 12 ? -9 : -8, C.IVY);
    // Balcón almenado
    for (let x = -10; x <= 10; x++) for (let z = -10; z <= 10; z++) {
      const [a, b] = [Math.abs(x), Math.abs(z)];
      if (a + b > 16) continue;
      g.fillBox(x, 39, z, x, 40, z, a + b > 14 || a === 10 || b === 10 ? C.STONE_L : (x + z) & 2 ? C.WOOD : C.WOOD_L);
      if ((a + b > 14 || a === 10 || b === 10) && (x + z + 40) % 4 < 2) g.fillBox(x, 41, z, x, 42, z, C.STONE);
      else if (a + b > 14 || a === 10 || b === 10) g.set(x, 41, z, C.STONE_D);
    }
    for (const s of LR) for (const z of [-6, 6]) g.fillBox(s * 8, 36, z, s * 9, 38, z, C.WOOD_D).fillBox(z, 36, s * 8, z, 38, s * 9, C.WOOD_D);
    g.fillBox(-2, 41, -2, 2, 43, 2, C.STONE_D).fillBox(-2, 44, -2, 2, 44, 2, C.GOLD);
    // Tejado sobre cuatro postes, afuera del recorrido del vigía
    for (const x of LR) for (const z of LR) g.fillBox(x * 8, 41, z * 8, x * 8, 58, z * 8, C.WOOD).fillBox(x * 7, 57, z * 7, x * 7, 58, z * 7, C.WOOD_D);
    for (let i = 0; i <= 9; i++) g.fillBox(-10 + i, 59 + i, -10 + i, 10 - i, 59 + i, 10 - i, i % 3 === 2 ? C.WOOD_D : C.RED).fillBox(-10 + i, 59 + i, -10 + i, 10 - i, 59 + i, -10 + i, i % 2 ? C.RED : C.GOLD_D);
    g.fillBox(0, 69, 0, 0, 71, 0, C.GOLD);
    // Mesa de mapas, cajón con rollos y barril
    g.fillBox(10, 7, 4, 16, 7, 7, C.WOOD_L); for (const x of [10, 16]) for (const z of [4, 7]) g.fillBox(x, 4, z, x, 6, z, C.WOOD_D);
    g.fillBox(-15, 4, 5, -11, 7, 9, C.WOOD).clearBox(-14, 6, 6, -12, 7, 8).fillBox(-14, 6, 6, -14, 9, 6, C.BONE).fillBox(-12, 6, 7, -12, 10, 7, C.BONE_D).fillBox(-13, 6, 8, -13, 8, 8, C.RED).fillCylinderY(-13, -1, 4, 8, 2, C.WOOD_D);
    g.fillBox(-8, 4, 14, -8, 12, 14, C.WOOD_D).fillBox(-8, 12, 14, -6, 12, 14, C.WOOD_D); lampBox(g, -6, 6, 14);
  }, { relief: (g) => { crack(g, [[-6, 90, 15], [-3, 82, 15], [-7, 74, 15], [-2, 66, 15]], C.STONE_D); } });
  k.lit('DoorLamp', null, k.glow('Lamp', 0xffd27a, 0xe08a20, 1.6), (g) => g.fillBox(0, 0, 0, 0, 1, 0, 0), { at: [-6, 7.5, 14] });
  const eye = k.node('Eye', null, [0, 50, 0]);
  k.mesh('LensMesh', eye, (g) => {
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; g.fillBox(Math.round(Math.cos(a) * 5), Math.round(Math.sin(a) * 5), -1, Math.round(Math.cos(a) * 5), Math.round(Math.sin(a) * 5), 1, i % 10 < 2 ? C.IRON : C.GOLD); }
    g.fillSphere(0, 0, 0, 2, C.OFF).fillBox(0, -6, 0, 0, -5, 0, C.GOLD_D).fillBox(-4, 0, 0, 4, 0, 0, C.GOLD_D).fillBox(0, 6, 0, 0, 7, 0, C.GOLD);
  }, { pivot: MID });
  // Barra con la que el vigía hace girar todo
  const crank = k.node('Crank', null, [0, 45.6, 0]);
  k.mesh('CrankMesh', crank, (g) => g.fillBox(-1, -1, -1, 1, 0, 1, C.IRON).fillBox(0, 0, -7, 0, 0, -2, C.WOOD_L).set(0, 0, -8, C.GOLD), { pivot: MID });
  // Veleta y banderín
  const vane = k.node('Vane', null, [0, 72, 0]);
  k.mesh('VaneMesh', vane, (g) => g.fillBox(0, 0, 0, 0, 1, 0, C.GOLD).fillBox(0, 2, -3, 0, 2, 3, C.GOLD).fillBox(0, 1, 4, 0, 3, 4, C.GOLD).fillBox(0, 1, -4, 0, 4, -3, C.GOLD_D).set(0, 3, 0, C.GOLD), { pivot: MID });
  let last = k.node('Flag_0', null, [8.5, 56, 9]);
  for (let i = 0; i < 3; i++) { if (i) last = k.node(`Flag_${i}`, last, [3, 0, 0]); k.mesh(`FlagMesh_${i}`, last, (g) => g.fillBox(0, -3 + i, 0, 2, 0, 0, i === 1 ? C.GOLD : C.BLUE), { pivot: [0, 0.5, 0.5] }); }
  runes();
  // La lente no crece: el vidrio está siempre y se enciende, y el haz aparece como luz
  const beam = k.node('Beam', null, [0, 50, 0]);
  k.lit('LensGlow', beam, light('Lens', 0x9beaff, 0x28b4ff, { on: [0.9, 1.6], off: [0.2, 1.1] }), (g) => g.fillSphere(0, 0, 0, 3.4, 0), { pivot: MID });
  const ray = light('Ray', 0x9beaff, 0x28b4ff, { power: 1.2, on: [1.4, 2.5], off: [0, 0.7], fade: true, cold: 0x28b4ff });
  const cone = k.lit('BeamRayGlow', beam, ray, (g) => { for (let z = 4; z <= 30; z += 1) { const w = 1 + Math.floor(z / 7); g.fillBox(-w, -Math.floor(w / 2), z, w, Math.floor(w / 2), z, 0); } }, { pivot: MID });
  cone.rotation.x = 0.32;
  [16, 30].forEach((y, i) => k.lit(`WindowGlow_${i}`, null, light(`Window${i}`, 0x9beaff, 0x28b4ff, { on: [0.5 + i * 0.35, 1 + i * 0.35], off: [0.6 - i * 0.3, 1.4 - i * 0.3], cold: 0x16141b }), (g) => { for (const s of LR) g.fillBox(s * 7, y + 1, 0, s * 7, y + 3, 0, 0).fillBox(0, y + 1, s * 7, 0, y + 3, s * 7, 0); }, { size: 1.02 }));
  // El mapa: cuatro tablillas con niebla de un lado y terreno del otro
  const TILES = [[14.5, 7, 45], [14.5, 5.2, 135], [11.7, 5.2, 225], [11.7, 7, 315]];
  const LAND = [[C.IVY, C.BLUE, C.MOSS], [C.MOSS, C.RED, C.IVY], [C.IVY, C.GOLD_D, C.BLUE], [C.BLUE, C.IVY, C.GOLD]];
  TILES.forEach(([x, z], i) => { const n = k.node(`MapTile_${i}`, null, [x, 8.4, z]); k.mesh(`MapTileMesh_${i}`, n, (g) => g.fillBox(-1, 0, -1, 1, 0, 0, C.BONE_D), { pivot: [0.5, 0.5, 0], relief: (g) => { for (let a = -2; a <= 3; a++) for (let b = -2; b <= 1; b++) { g.set(a, 0, b, LAND[i][Math.floor(hash(a >> 1, i, b) * 3)]); g.set(a, 1, b, hash(a, i + 4, b) < 0.45 ? C.BONE : C.STONE_L); } g.fillBox(-1, 2, -1, 1, 2, 0, C.BONE); } }); });

  const watcher = addWorker(k, 'Watcher', { at: [-3, 41, 5.6], yaw: 90, helmet: W.HELM_B, beard: W.BEARD_B });
  const mapper = addWorker(k, 'Mapper', { at: [13, TOP, 2.2], yaw: 0, helmet: W.HELM_G, beard: W.BEARD_G });
  addTool(k, 'Quill', 'quill');
  const T = 10;
  const sweep = (t) => 180 + (t / T) * 360; // arranca con el vigía del lado de la cámara
  const onBar = (deg, radius, y = 46.3) => { const a = (deg * Math.PI) / 180; return [-Math.sin(a) * radius, y, -Math.cos(a) * radius]; };
  const push = (deg) => ({ r: onBar(deg, 4.2), l: onBar(deg, 6.6) });
  // Empuja pegado a la barra: cuerpo inclinado, pasos cortos
  const laps = watcher.act(T, Array.from({ length: 41 }, (_, i) => {
    const a = (i / 40) * Math.PI * 2;
    return { t: (i / 40) * T, lin: true, swing: 0, x: Math.cos(a) * -3 + Math.sin(a) * 5.6, z: Math.sin(a) * 3 + Math.cos(a) * 5.6, yaw: (i / 40) * 360 + 90, head: Math.sin(a * 3) * 5 - 4, headY: Math.sin(a * 2) * 16 };
  }), { hold: (t) => push(sweep(t)) });
  const flipAt = TILES.map(([, , deg]) => (((deg + 180) % 360) / 360) * T).map((t) => t + 0.2);
  const READ = S({ hl: [11.2, 9, 4.3], hr: [15, 9.3, 4.3], look: [13, 8, 6.6], toolR: -25 });
  const chart = mapper.act(T, [{ t: 0, ...READ }, ...[...TILES.keys()].sort((a, b) => flipAt[a] - flipAt[b]).flatMap((i) => {
    const [x, z] = TILES[i]; const t = flipAt[i]; const right = x > 13;
    const reach = (y, dz = 0) => ({ [right ? 'hr' : 'hl']: [x + (right ? 0.6 : -0.6), y, Math.min(5.6, z - 0.9 + dz)] });
    return [{ t: t - 0.75, hr: READ.hr, hl: READ.hl, look: [0, 44, 0] }, { t: t - 0.2, ...reach(9.7), look: [x, 8, z] }, { t: t + 0.12, ...reach(10.4, 0.4) }, { t: t + 0.4, ...reach(9.5, 0.9) }, { t: t + 0.85, hr: READ.hr, hl: READ.hl }];
  }), { t: T, ...READ }]);
  const flag = (d) => [0, 1, 2].map((i) => k.rot(`Flag_${i}`, steps(8, d), wave(8, 9 + i * 9, -i * 1.1).map((v, j) => [0, i ? v : -35 + v, wave(8, 4, j)[0]])));
  /** 0: niebla arriba. 1: terreno a la vista. La tablilla se levanta apenas y gira sobre su eje. */
  const tiles = (d, f) => TILES.flatMap(([x, z], i) => k.bake(`MapTile_${i}`, d, (t) => { const v = f(i, t); return { p: [x, 8.4 + Math.sin((v % 1) * Math.PI) * 1.5, z], r: [v * 180, 0, 0] }; }, 20));
  // En cada vuelta descubre todo; antes de empezar otra, la niebla vuelve a cerrarse sola
  const turned = (i, t) => ramp(t, flipAt[i] - 0.05, flipAt[i] + 0.4) + ramp(t, T - 1.2 + i * 0.16, T - 0.7 + i * 0.16);
  const spin = (d, f) => ['Eye', 'Beam', 'Crank'].flatMap((n) => k.bake(n, d, (t) => ({ r: [0, f(t), 0] }), 20));
  const quill = (d, m) => carry(k, 'Quill', d, [[0, (t) => m.grip(t, 1)]]);
  const RUB = S({ hl: onBar(180, 6.6), hr: onBar(180, 4.6, 46.6), look: [0, 47, 5], swing: 0 });
  const vaneTurn = (d) => k.rot('Vane', steps(4, d), [[0, 20, 0], [0, 48, 0], [0, 30, 0], [0, 4, 0], [0, 20, 0]]);
  return finish({
    activeTime: T,
    rest: (d) => {
      // Dormida: el vigía revisa la barra trabada y se estira; el cartógrafo relee un mapa cubierto de niebla
      const w = watcher.act(d, [{ t: 0, ...RUB }, { t: 0.7, hr: onBar(180, 5.8, 46.6) }, { t: 1.3, hr: onBar(180, 3.6, 46.6) }, { t: 2, hr: onBar(180, 5.6, 46.6) }, { t: 2.7, ...S({ armR: -150, armL: -150, armRZ: 12, armLZ: -12, head: -16, torso: -8 }) }, { t: 3.4, armR: -164, armL: -164 }, { t: 4.1, armR: -10, armL: -10, armRZ: 0, armLZ: 0, torso: 4, head: 0, headY: -36 }, { t: 5, headY: -30, head: 6 }]);
      const m = mapper.act(d, [{ t: 0, ...READ }, { t: 1.2, look: [11, 8, 6] }, { t: 2.4, look: [15, 8, 6] }, { t: 3, hr: null, armR: -148, armRZ: 22, look: null, head: 4, torso: 6 }, { t: 3.35, armRZ: 10 }, { t: 3.7, armRZ: 24 }, { t: 4.05, armRZ: 12 }, { t: 5, ...READ }]);
      return [...w.tracks(), ...m.tracks(), ...quill(d, m), ...spin(d, () => 180), vaneTurn(d), ...flag(d), flick(k, 'DoorLamp', d, 9, 0.25), ...tiles(d, () => 0)];
    },
    wake: (d) => {
      const w = watcher.act(d, [{ t: 0, ...RUB }, { t: 0.7, hr: null, hl: null, look: [0, 50, 0], torso: -6, armR: -30, armL: -30 }, { t: 1.4, torso: -8, armR: -40, armL: -40, armRZ: 14, armLZ: -14 }, { t: 2, ...S({ hr: onBar(180, 4.2), hl: onBar(180, 6.6) }), crouch: 0.6 }, { t: d, crouch: 0, headY: 0, head: -4, swing: 0 }], { hold: (t) => (t > d - 0.35 ? { ...push(180), w: ramp(t, d - 0.35, d) } : null) });
      const m = mapper.act(d, [{ t: 0, ...READ }, { t: 1.1, look: [13, 9, 9] }, { t: 1.7, look: [0, 44, 4], torso: -4 }, { t: 2.2, look: [0, 44, 4] }, { t: d, ...READ }]);
      return [...w.tracks(), ...m.tracks(), ...quill(d, m), ...spin(d, () => 180), vaneTurn(d), ...flag(d), flick(k, 'DoorLamp', d, 6, 0.25), ...tiles(d, () => 0)];
    },
    active: (d) => [...laps.tracks(), ...chart.tracks(), ...quill(d, chart), ...spin(d, sweep), vaneTurn(d), ...flag(d), flick(k, 'DoorLamp', d, 14, 0.25), ...tiles(d, turned)],
    sleep: (d) => {
      const w = watcher.act(d, [{ t: 0, head: -4, swing: 0, ...{ hr: onBar(180, 4.2), hl: onBar(180, 6.6) } }, { t: 0.6, look: [0, 50, 0] }, { t: 1.2, hr: null, look: null, armR: -150, armRZ: 26, head: 8 }, { t: 1.7, armRZ: 12 }, { t: d, ...RUB }], { hold: (t) => (t < 0.3 ? { ...push(180), w: 1 - ramp(t, 0, 0.3) } : null) });
      const m = mapper.act(d, [{ t: 0, ...READ }, { t: 0.9, look: [0, 44, 4] }, { t: 1.6, look: null, head: 14 }, { t: d, ...READ }]);
      return [...w.tracks(), ...m.tracks(), ...quill(d, m), ...spin(d, () => 180), vaneTurn(d), ...flag(d), flick(k, 'DoorLamp', d, 6, 0.25), ...tiles(d, () => 0)];
    },
  });
}

// ============================================================================
// CEMENTERIO: el sepulturero cava la fosa, el guardián recibe un alma en su farol, la vuelca en el altar y salen dos esencias
// ============================================================================
export function buildShrineGraveyard() {
  const { k, light, runes, finish, bits, snore } = shrine('ShrineGraveyard', 0x9dffc8, 0x1ee27a, { from: [0, -14] });
  k.mesh('CryptMesh', null, (g) => {
    plinth(g, C.STONE_D, C.STONE, C.STONE_D);
    // Cripta con columnas, tejado de pizarra y rosetón
    g.fillBox(-8, 4, -14, 8, 5, -1, C.STONE_L).fillBox(-7, 6, -13, 7, 17, -3, C.STONE).clearBox(-3, 6, -5, 3, 14, -3).fillBox(-3, 6, -6, 3, 14, -6, C.DARK);
    for (let y = 6; y <= 17; y++) for (let x = -7; x <= 7; x++) if (g.has(x, y, -3) && hash((x + (y & 2)) >> 1, y >> 1, 5) < 0.2) g.set(x, y, -3, C.STONE_D);
    for (const s of LR) g.fillBox(s * 5, 6, -2, s * 6, 16, -1, C.STONE_L).fillBox(s * 4, 6, -2, s * 7, 6, -1, C.STONE_L).fillBox(s * 4, 17, -2, s * 7, 17, -1, C.STONE_L);
    for (let i = 0; i <= 8; i++) for (let z = -14; z <= -1; z++) g.fillBox(-9 + i, 18 + i, z, 9 - i, 18 + i, z, z === -1 || z === -14 ? C.STONE_L : (z + i) % 3 ? C.SHADOW : C.SHADOW_D);
    g.fillBox(0, 27, -3, 0, 33, -2, C.STONE_L).fillBox(-2, 31, -3, 2, 31, -2, C.STONE_L).fillBox(-1, 20, 0, 1, 22, 0, C.BONE);
    for (let x = -2; x <= 2; x += 2) g.fillBox(x, 6, -4, x, 14, -4, C.IRON_D);
    g.fillBox(-3, 10, -4, 3, 10, -4, C.IRON_D);
    // Tumbas
    [[-14, 4, 0], [-15, -5, 1], [15, -5, 2]].forEach(([x, z, kind]) => {
      g.fillBox(x - 2, 4, z, x + 2, 4, z + 5, z === 11 && x < 0 ? C.DIRT : C.MOSS).fillBox(x - 2, 4, z, x + 2, 9 + kind, z, C.STONE_L).fillBox(x - 1, 10 + kind, z, x + 1, 10 + kind, z, C.STONE_L).fillBox(x, 6, z + 1, x, 9, z + 1, C.STONE_D).fillBox(x - 1, 8, z + 1, x + 1, 8, z + 1, C.STONE_D);
      if (kind === 2) g.fillBox(x, 11, z, x, 16, z, C.STONE_L).fillBox(x - 2, 14, z, x + 2, 14, z, C.STONE_L);
    });
    // Fosa abierta con borde de tierra, montículo y lápida nueva
    g.clearBox(11, 1, 3, 17, 3, 9).fillBox(11, 0, 3, 17, 0, 9, C.DIRT);
    for (let x = 10; x <= 17; x++) for (const z of [2, 10]) g.set(x, 4, z, hash(x, 1, z) < 0.5 ? C.DIRT : C.DIRT_L);
    for (let z = 2; z <= 10; z++) g.set(10, 4, z, hash(1, 6, z) < 0.5 ? C.DIRT : C.DIRT_L);
    for (let x = 4; x <= 9; x++) for (let z = 3; z <= 8; z++) { const h = Math.round(3.4 - Math.hypot(x - 6.5, z - 5.5) * 1.1 + hash(x, 7, z)); if (h > 0) g.fillBox(x, 4, z, x, 3 + h, z, hash(x, h, z) < 0.4 ? C.DIRT_L : C.DIRT); }
    g.fillBox(12, 4, 1, 16, 10, 1, C.STONE_L).fillBox(13, 11, 1, 15, 11, 1, C.STONE_L);
    // Altar de las dos esencias
    g.fillBox(-3, 4, 1, 3, 4, 6, C.STONE_L).fillBox(-1, 5, 2, 1, 6, 5, C.STONE).fillBox(-2, 7, 1, 2, 7, 6, C.GOLD_D).fillBox(-3, 8, 1, 3, 8, 6, C.STONE_L).clearBox(-2, 8, 2, 2, 8, 5).fillBox(-2, 7, 2, 2, 7, 5, C.DARK).set(-3, 7, 3, C.RED).set(3, 7, 3, C.BLUE);
    // Verja con portón abierto adelante, apoyada en el escalón de abajo
    for (let x = -12; x <= 12; x += 2) if (Math.abs(x) > 5) g.fillBox(x, 4, 16, x, 7, 16, C.IRON_D).set(x, 8, 16, C.GOLD_D).fillBox(x, 2, 16, x, 3, 16, C.STONE_D);
    for (const s of LR) g.fillBox(s * 5, 6, 16, s * 12, 6, 16, C.IRON_D).fillBox(s * 5, 2, 15, s * 6, 7, 17, C.STONE).fillBox(s * 4, 8, 15, s * 7, 8, 17, C.STONE_L).fillBox(s * 5, 9, 15, s * 6, 10, 16, C.BONE);
  }, { relief: (g) => {
    crack(g, [[-12, 33, -5], [-9, 27, -5], [-13, 20, -5]], C.STONE_D); g.mir(2, 41, 2, 3, 43, 2, C.DARK).fillBox(0, 40, 2, 1, 40, 2, C.DARK);
    g.mir(9, 30, 36, 9, 31, 36, C.DARK).mir(10, 28, 36, 10, 28, 36, C.BONE_D);
    // Nombre en la lápida nueva y raíces de la fosa
    for (const [x, w] of [[25, 3], [30, 2]]) g.fillBox(x, 16, 4, x + w, 16, 4, C.STONE_D); g.fillBox(26, 13, 4, 31, 13, 4, C.STONE_D);
  } });
  for (const s of LR) k.lit(`GateCandle_${s > 0 ? 'L' : 'R'}`, null, k.glow('Wick', 0xffd27a, 0xe08a20, 1.4), (g) => g.set(0, 0, 0, 0).set(0, 1, 0, 0), { at: [s * 5.5, 11, 15.5], size: 0.8 });
  // Cuervo sobre la cruz
  const crow = k.node('Crow', null, [0, 34, -2]);
  k.mesh('CrowMesh', crow, (g) => g.fillBox(-1, 0, -1, 1, 2, 2, C.COAL).fillBox(0, 1, -3, 0, 1, -2, C.COAL), { pivot: [0.5, 0, 0.5], relief: (g) => g.mir(1, -1, 1, 1, -1, 1, C.GOLD) });
  const beak = k.node('CrowHead', crow, [0, 3, 1.5]);
  k.mesh('CrowHeadMesh', beak, (g) => g.fillBox(-1, 0, -1, 1, 1, 1, C.COAL).set(0, 0, 2, C.GOLD), { pivot: [0.5, 0, 0.5], relief: (g) => g.mir(3, 2, 2, 3, 2, 2, C.RED) });
  for (const s of LR) { const w = k.node(`CrowWing_${s > 0 ? 'L' : 'R'}`, crow, [s * 1.5, 2, 0]); k.mesh(`CrowWingMesh_${s > 0 ? 'L' : 'R'}`, w, (g) => g.fillBox(0, 0, -1, s * 3, 0, 1, C.COAL).fillBox(s * 4, 0, -1, s * 4, 0, 0, C.COAL), { pivot: MID }); }
  // Farol del guardián, con el frente abierto para que entre el alma
  const lantern = k.node('Lantern', null, [0, 0, 0]);
  k.mesh('LanternMesh', lantern, (g) => { for (const y of [0, 4]) g.fillBox(-1, y, -1, 1, y, 1, C.IRON_D); g.fillBox(-1, 1, -1, -1, 3, -1, C.IRON).fillBox(1, 1, -1, 1, 3, -1, C.IRON).set(0, 5, 0, C.GOLD); }).scale.setScalar(0.8);
  runes();
  k.lit('CryptGlow', null, light('Crypt', 0x9dffc8, 0x1ee27a, { on: [0.1, 1.2], off: [0.6, 2], cold: 0x16141b }), (g) => g.fillBox(-2, 0, 0, 2, 7, 0, 0), { at: [0, 6, -5] });
  k.lit('AltarGlow', null, light('Altar', 0x9dffc8, 0x1ee27a, { own: true, cold: 0x16141b }), (g) => g.fillBox(-2, 0, 0, 2, 0, 3, 0), { at: [0, 7.4, 2] });
  // Un alma chica y curiosa: siempre del mismo tamaño, entra justa en el farol
  const soul = k.node('Soul', null, [-9, 1.5, 13.5]);
  k.lit('SoulGlow', soul, k.glow('Soul', 0xc8ffe0, 0x30e890, 1.8), (g) => { for (let y = 0; y <= 3; y++) for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) if (Math.hypot(x, y - 1, z) < 2.4) g.set(x, y, z, 0); g.fillBox(-1, -1, -1, 1, -1, 1, 0).fillBox(0, -3, -1, 0, -2, -1, 0).set(0, -4, -2, 0).set(3, 0, 0, 0).set(-3, 0, 0, 0); }, { pivot: MID, size: 0.5 });
  k.mesh('SoulFaceGlow', soul, (g) => g.set(-1, 0, 0, C.DARK).set(1, 0, 0, C.DARK), { pivot: [0.5, 0.2, -1.2] }).scale.setScalar(0.45);
  [[0x9fdcff, 0x3aa8ff], [0xff6a84, 0xf0143c]].forEach((c, i) => k.lit(`EssenceGlow_${i}`, null, light(`Essence${i}`, ...c, { power: 2, own: true, fade: true, cold: c[1] }), (g) => g.fillBox(0, -2, 0, 0, 2, 0, 0).fillBox(-1, -1, 0, 1, 1, 0, 0).fillBox(0, -1, -1, 0, 1, 1, 0), { pivot: MID }));
  const wisps = bits('Wisp', 8, k.glow('Wisps', 0x9dffc8, 0x1ee27a, 1.8), 0.5);
  const clod = k.node('Clod', null, [0, 0, 0]);
  k.mesh('ClodMesh', clod, (g) => g.fillBox(-1, 0, 0, 1, 0, 1, C.DIRT).set(0, 1, 0, C.DIRT_L).set(1, 0, 2, C.DIRT_L), { pivot: MID });
  const zzz = snore('Zzz', [14.5, 12, 5]);
  const digger = addWorker(k, 'Digger', { at: [15.8, 1, 5], yaw: -60, helmet: W.HELM_Y, beard: W.BEARD_B, tunic: W.APRON_L });
  const keeper = addWorker(k, 'Keeper', { at: [-7.6, TOP, 8.6], yaw: -90, helmet: W.HELM_P, beard: W.BEARD_G });
  addTool(k, 'Shovel', 'shovel');
  const T = 10;
  const B = 2.5;
  // Un palazo: clava, carga, gira y tira la tierra al montículo. La tierra viaja en la pala y después por el aire
  const PIT = { x: 15.8, z: 5, yaw: -60 };
  const dug = (f, rr, y, yaw = -60) => ahead({ ...PIT, yaw }, f, rr + 0.5, y + 0.7);
  const READY = S({ hr: dug(2.5, 0.7, 4.6), toolR: 46, both: 1, bothAt: 1.2, look: [12, 1, 7.6], swing: 0 });
  const dig = digger.act(T, [0, 1, 2, 3].flatMap((i) => [
    { t: 0, ...READY, yaw: -60 }, { t: 0.4, hr: dug(2.3, 0.7, 5.6), toolR: 56 }, { t: 0.62, hr: dug(2.5, 0.7, 4.1), toolR: 52, crouch: 0.8, hit: true }, { t: 0.95, hr: dug(2.5, 0.7, 3.9), toolR: 32, crouch: 1 },
    { t: 1.35, hr: dug(2.5, 0.7, 6.2), toolR: -4, crouch: 0, look: [7, 6, 6] }, { t: 1.6, hr: dug(2.4, 0.8, 6.6, -72), toolR: -10, yaw: -72 }, { t: 1.8, hr: dug(2.4, 0.8, 8, -86), toolR: -38, yaw: -86, hit: true }, { t: 2.05, hr: dug(2.5, 0.8, 7.2, -84), toolR: -20 },
  ].map((p) => ({ ...p, t: p.t + i * B }))));
  const clodAt = (t) => {
    const u = t % B; const b = t - u;
    const onBlade = (v) => dig.grip(b + v, 1, [0, 0.5, 4.3]);
    if (u < 0.8) return { p: [11.8, -0.6, 7.6], q: quat(0) }; // todavía es parte del fondo
    if (u < 1.78) return onBlade(u);
    const from = onBlade(1.78).p; const f = Math.min(1, (u - 1.78) / 0.42);
    if (f < 1) return { p: [from[0] + (6.5 - from[0]) * f, from[1] + (5 - from[1]) * f + Math.sin(f * Math.PI) * 1.8, from[2] + (5.6 - from[2]) * f], q: quat(f * 200, 0, f * 90) };
    return { p: [6.5 + ramp(u, 2.3, B) * 5.3, 5 - ramp(u, 2.2, 2.35) * 5.6, 5.6 + ramp(u, 2.3, B) * 2], q: quat(200 * (1 - ramp(u, 2.3, B)), 0, 90 * (1 - ramp(u, 2.3, B))) }; // se hunde en el montículo
  };
  const HOLD = S({ armR: -104, armRZ: -4, armL: -8, look: [-14, 6, 8] });
  const GRAVE = [-14, 7.4];
  const guard = keeper.act(T, [
    { t: 0, ...HOLD, x: -7.6, z: 8.6, yaw: -90 }, { t: 1.1, armR: -110, look: [-13.6, 10, 8], torso: 6 }, { t: 2.3, armR: -110 }, { t: 2.9, armR: -104, look: [-10, 9, 10], torso: 2 }, { t: 3.4, look: null, head: 4, armRZ: -10 },
    ...walk(3.6, 4.6, [[-7.6, 8.6], [-8, 6.6], [-8, 4.8]]), { t: 4.9, x: -8, z: 4.8, yaw: 90, look: [0, 8, 4] },
    { t: 5.4, hr: [-5.2, 10.8, 3.2] }, { t: 6.3, hr: [-5.2, 10.7, 3.2] }, { t: 6.8, hr: null, armR: -104, armL: -30, torso: -4, look: [0, 14, 4] }, { t: 7.7, armL: -40, look: [0, 24, 4] }, { t: 8.2, look: null, armL: -8, torso: 2 },
    ...walk(8.3, 9.4, [[-8, 4.8], [-7.6, 6.8], [-7.6, 8.4]]), { t: 10, ...HOLD, x: -7.6, z: 8.6, yaw: -90 },
  ]);
  /** El farol cuelga de la mano: siempre derecho y con un vaivén chico. */
  const hang = (who) => (t) => { const g = who.grip(t, 1); const yaw = who.at(t).yaw; return { p: [g.p[0], g.p[1] - 4.4, g.p[2]], q: quat(0, yaw).multiply(quat(Math.sin(t * Math.PI) * 4, 0, Math.sin(t * Math.PI * 0.8) * 3)) }; };
  const inside = (who) => (t) => { const o = hang(who)(t); return { p: [o.p[0], o.p[1] + 1.7, o.p[2]], q: o.q }; };
  const SOUL0 = { p: [GRAVE[0], 1.4, GRAVE[1]], q: quat(0, 40) };
  const soulPath = [
    [0, () => SOUL0], [0.5, (t) => ({ p: [GRAVE[0] + Math.sin((t - 0.5) * 4) * 0.8, 1.6 + ramp(t, 0.5, 1.7) * 8.4, GRAVE[1]], q: quat(0, 40 + Math.sin(t * 5) * 14) }), 0],
    [1.9, inside(guard), 0.8], [5.5, (t) => ({ p: [0, 9.4 + Math.sin(t * 5) * 0.2, 3.5], q: quat(0, (t - 5.5) * 160) }), 0.55], [6.2, (t) => ({ p: [0, 9.4 - ramp(t, 6.2, 6.6) * 7.6, 3.5], q: quat(0, 112) }), 0],
    [7, (t) => ({ p: mix([0, 1.8, 3.5], SOUL0.p, (t - 7) / 2.5), q: SOUL0.q }), 0],
  ];
  const crowLife = (d) => {
    const hop = (t) => during(t % 3, 1.9, 2.5, 0.2);
    return [
      ...k.bake('Crow', d, (t) => ({ p: [0, 34 + hop(t) * 2.6, -2], r: [0, Math.sin((t / d) * Math.PI * 2) * 38, 0] })), ...k.bake('CrowHead', d, (t) => ({ r: [Math.max(0, Math.sin((t % 3) * 7.854)) * (t % 3 < 1.2 ? 24 : 0), t % 3 > 2.6 ? 40 : 0, 0] })),
      ...LR.flatMap((s) => k.bake(`CrowWing_${s > 0 ? 'L' : 'R'}`, d, (t) => ({ r: [0, 0, s * (hop(t) > 0.1 ? Math.sin(t * 26) * 50 : -70)] }), 24)),
    ];
  };
  const candles = (d) => ['L', 'R'].map((s, i) => flick(k, `GateCandle_${s}`, d, 10, 0.35, i));
  /** Lucecitas que suben de la tierra. from: segundo de la vuelta en el que arranca este clip, para empalmar con Active. */
  const spirits = (d, power = () => 1, from = 0) => wisps.each(d, (t, i, n) => { const f = phase(t + from + T, T, i, n, 2); const a = i * 2.4; return { p: [Math.cos(a) * (13 + (i % 3) * 2), 3 + f * 17, Math.sin(a) * 12 + Math.sin(f * 6)], s: Math.max(OFF, pop(f, 1) * power(t)) }; });
  const asleep = (d) => [...['Essence0', 'Essence1', 'Altar'].map((n) => k.power(n, [0, d], [0, 0])), ...carry(k, 'Soul', d, [[0, () => SOUL0]]), ...carry(k, 'Clod', d, [[0, () => ({ p: [11.8, -0.6, 7.6], q: quat(0) })]]), ...[0, 1].flatMap((i) => still(k, `EssenceGlow_${i}`, d, [0, 2, 3.5]))];
  const crew = (d, g, h) => [...g.tracks(), ...h.tracks(), ...carry(k, 'Shovel', d, [[0, (t) => g.grip(t, 1)]]), ...carry(k, 'Lantern', d, [[0, hang(h)]]), ...crowLife(d), ...candles(d)];
  const LEAN = S({ ...READY, look: null, head: 24, crouch: 0.6, toolR: 62, hr: dug(2.5, 0.7, 5) });
  return finish({
    activeTime: T,
    rest: (d) => {
      const g = digger.act(d, [{ t: 0, ...LEAN }, { t: 2.3, head: 34, crouch: 1 }, { t: 2.5, head: 6, crouch: 0.4 }, { t: 3.2, head: 12, headZ: -10 }, { t: 5, head: 26, headZ: 0 }]);
      const h = keeper.act(d, [{ t: 0, ...HOLD, look: null }, { t: 1.2, armR: -106, headY: 34, head: -4 }, { t: 2.2, headY: 34 }, { t: 3, headY: -34, armR: -102 }, { t: 4, headY: -34 }, { t: 4.5, headY: 0, crouch: 0.6 }, ...[4.65, 4.8, 4.95, 5.1, 5.25].map((t, i) => ({ t, torsoY: i % 2 ? 4 : -4 })), { t: 5.6, torsoY: 0, crouch: 0 }]);
      return [...crew(d, g, h), ...asleep(d), ...wisps.none(d), ...zzz(d)];
    },
    // La cripta se ilumina, el guardián la ve primero y el sepulturero se despierta con el resplandor
    wake: (d) => {
      const g = digger.act(d, [{ t: 0, ...LEAN }, { t: 0.9, head: 28 }, { t: 1.15, head: -10, crouch: 0, look: [0, 12, -4] }, { t: 1.9, look: [0, 12, -4], torso: -4 }, { t: d, ...READY }]);
      const h = keeper.act(d, [{ t: 0, ...HOLD, look: null }, { t: 0.7, look: [0, 12, -4], torso: -4, yaw: -110 }, { t: 1.5, armR: -112, armL: -40 }, { t: d, ...HOLD, yaw: -90 }]);
      return [...crew(d, g, h), ...asleep(d), ...spirits(d, (t) => ramp(t, 0.8, d), -d), ...zzz(d, false)];
    },
    active: (d) => {
      const out = steps(60, d);
      return [
        ...crew(d, dig, guard), ...zzz(d, false), ...carry(k, 'Clod', d, [[0, clodAt]]), ...carry(k, 'Soul', d, soulPath),
        k.power('Altar', [0, 5.9, 6.3, 7.4, 8.4, d], [0, 0, 1.3, 1, 0, 0]),
        // Una sola alma entra al altar y salen dos esencias: una por reino
        ...[0, 1].flatMap((i) => [k.power(`Essence${i}`, out, out.map((t) => ramp(t, 6.3, 6.6) * (1 - ramp(t, 8.3, 9)))), ...k.bake(`EssenceGlow_${i}`, d, (t) => { const f = Math.min(1, Math.max(0, (t - 6.4) / 2.6)); const a = f * 7 + i * Math.PI; const r = 3.2 * Math.min(1, f * 3); return { p: [Math.cos(a) * r, 2 + ramp(t, 6.4, 6.9) * 7 + f * 17, 3.5 + Math.sin(a) * r], r: [0, f * 500, 0] }; }, 20)]),
        ...spirits(d),
      ];
    },
    sleep: (d) => {
      const g = digger.act(d, [{ t: 0, ...READY }, { t: 0.8, look: [0, 12, -4] }, { t: 1.5, look: null, head: -20, torso: -6 }, { t: 2, head: 4 }, { t: d, ...LEAN }]);
      const h = keeper.act(d, [{ t: 0, ...HOLD }, { t: 0.8, look: [0, 12, -4], yaw: -110 }, { t: 1.6, look: null, head: 14, armR: -98 }, { t: d, ...HOLD, look: null, yaw: -90 }]);
      return [...crew(d, g, h), ...asleep(d), ...spirits(d, (t) => 1 - ramp(t, 0, 1.4)), ...zzz(d, false)];
    },
  });
}

// ============================================================================
// OBELISCO: un cantero de cada reino talla su mitad; cada uno trae un cristal y los funden en el altar
// ============================================================================
export function buildShrineObelisk() {
  const { k, light, runes, finish, bits, lift } = shrine('ShrineObelisk', 0xffffff, 0xd0a0ff, { from: [0, 14] });
  const TONE = { 1: [0x9fdcff, 0x3aa8ff], [-1]: [0xff6a84, 0xf0143c] };
  const side = (s) => (s > 0 ? 'L' : 'R');
  k.mesh('ObeliskBase', null, (g) => {
    plinth(g);
    // Base partida: cada mitad con la piedra de su reino
    for (const s of LR) g.fillBox(s, 4, -9, s * 9, 6, 9, s > 0 ? C.MORTAL_D : C.SHADOW_D).fillBox(s * 9, 6, -9, s * 9, 6, 9, s > 0 ? C.MORTAL : C.SHADOW).fillBox(s, 7, -8, s * 8, 8, 8, C.GOLD_D);
    g.fillBox(0, 4, -9, 0, 8, 9, C.OFF);
    for (const x of LR) for (const z of LR) g.fillBox(x * 16, 4, z * 7, x * 18, 9, z * 7 + 2, x > 0 ? C.MORTAL : C.SHADOW).fillBox(x * 16, 10, z * 7, x * 18, 11, z * 7 + 2, C.IRON_D).fillBox(x * 16, 4, z * 7, x * 18, 4, z * 7 + 2, x > 0 ? C.MORTAL_D : C.SHADOW_D);
    // Altar de la fusión
    g.fillBox(-2, 4, 12, 2, 4, 16, C.STONE_L).fillBox(-1, 5, 13, 1, 7, 15, C.STONE).fillBox(-2, 8, 12, 2, 8, 16, C.GOLD).fillBox(-1, 8, 13, 1, 8, 15, C.OFF);
    // Esquirlas al pie de donde tallan, cajón de cristales y andamio de cada lado
    for (const s of LR) {
      for (const [x, z] of [[11, 5], [12, 1], [10, 3], [13, 6], [11, -1]]) g.set(s * x, 4, z, s > 0 ? C.MORTAL : C.SHADOW);
      g.fillBox(s * 11, 4, -6, s * 15, 6, -3, C.WOOD).clearBox(Math.min(s * 12, s * 14), 5, -5, Math.max(s * 12, s * 14), 6, -4);
      for (const x of [3, 10]) g.fillBox(s * x, 4, -12, s * x, 27, -12, C.WOOD).fillBox(s * x, 24, -12, s * x, 24, -9, C.WOOD_D);
      for (const y of [13, 24]) g.fillBox(s * 2, y, -12, s * 11, y, -10, C.WOOD_L).fillBox(s * 2, y + 3, -12, s * 11, y + 3, -12, C.WOOD_D);
      for (let y = 4; y <= 24; y += 2) g.set(s * (3 + Math.round((y - 4) * 0.35)), y, -13, C.WOOD_D).set(s * (4 + Math.round((y - 4) * 0.35)), y, -13, C.WOOD_D);
      // Ménsulas donde descansan los aros mientras duerme
      g.fillBox(s * 8, 15, 0, s * 13, 15, 0, C.IRON).fillBox(s * 9, 14, 0, s * 10, 14, 0, C.IRON_D).fillBox(s * 7, 28, 0, s * 11, 28, 0, C.IRON);
      g.fillBox(s * 6, 25, -11, s * 7, 26, -11, s > 0 ? C.BLUE : C.RED).fillBox(s * 9, 14, -11, s * 10, 15, -11, C.IRON);
    }
  }, { relief: (g) => { for (const z of [-12, -4, 4, 12]) g.mir(18, 9, z, 18, 11, z + 1, C.GOLD); } });
  const halves = [['Needle_L', 1, C.MORTAL, C.MORTAL_D, C.GOLD], ['Needle_R', -1, C.SHADOW, C.SHADOW_D, C.IRON]].map(([name, s, main, dark, trim]) => {
    const n = k.node(name, null, [s * 1.5, 9, 0]);
    k.mesh(`${name}Mesh`, n, (g) => {
      for (let y = 0; y <= 46; y++) { const w = Math.max(1, Math.round(7 - y * 0.075 - Math.max(0, y - 40) * 0.6)); g.fillBox(s, y, -w, s * w, y, w, hash(y >> 1, s + 2, 1) < 0.2 ? dark : main); }
      for (const y of [3, 22, 39]) { const w = Math.round(7 - y * 0.075); g.fillBox(s, y, -w - 1, s * (w + 1), y + 1, w + 1, trim); }
      for (const y of [8, 13, 18, 27, 32]) { const w = Math.round(7 - y * 0.075); g.fillBox(s * 2, y, w, s * 3, y + 2, w, C.OFF).fillBox(s * w, y, -1, s * w, y + 2, 1, C.OFF); }
    }, { relief: (g) => { const x = s * 9; crack(g, [[x, 70, 11], [x + 2, 62, 11], [x - 2, 54, 12], [x + 1, 47, 13]], dark); } });
    return name;
  });
  runes((x) => TONE[x > 0 ? 1 : -1]);
  const GLYPHS = [8, 13, 18, 27, 32];
  for (const s of LR) {
    // Las letras se encienden de abajo hacia arriba
    GLYPHS.forEach((y, i) => k.lit(`GlyphGlow_${side(s)}${i}`, k.root.getObjectByName(`Needle_${side(s)}`), light(`Glyph${side(s)}${i}`, ...TONE[s], { on: [0.7 + i * 0.28, 1.2 + i * 0.28], off: [(4 - i) * 0.16, 0.5 + (4 - i) * 0.16] }), (g) => { const z = Math.round(7 - y * 0.075); g.fillBox(s * 2, y, z, s * 3, y + 2, z, 0).fillBox(s * z, y, -1, s * z, y + 2, 1, 0); if (y % 2) g.clear(s * 3, y + 1, z).clear(s * z, y + 1, 0); }, { at: [s * 0.12, 0, 0.12] }));
  }
  const fires = LR.map((s) => { const shades = s > 0 ? ['#123a72', '#1f6fc4', '#38a6f4', '#8ed8ff', '#e6f8ff'] : ['#5c0716', '#a80f30', '#e8274c', '#ff7088', '#ffe0e2']; const front = addFire(k, `Brazier${side(s)}F`, null, { at: [s * 17, 12, 8], w: 2, d: 2, h: 9, tongues: 1, seed: s, colors: shades }); return [front, addFire(k, `Brazier${side(s)}B`, null, { at: [s * 17, 12, -6], w: 2, d: 2, h: 9, tongues: 1, seed: s + 3, colors: shades, material: front.material })]; });
  const brazier = (d, times, ys) => LR.flatMap((s, i) => ['F', 'B'].flatMap((n, j) => [...fires[i][j](d), lift(`Brazier${side(s)}${n}`, times, ys)]));
  for (const s of LR) {
    k.lit(`StockGlow_${side(s)}`, null, k.glow(`Stock${side(s)}`, s > 0 ? 0x6fb8e8 : 0xd05070, s > 0 ? 0x1c62a8 : 0x8a1028, 1), (g) => g.fillBox(0, 0, 0, 0, 1, 0, 0).fillBox(2, 0, 1, 2, 2, 1, 0).fillBox(0, 0, 1, 0, 0, 1, 0), { at: [s > 0 ? 12 : -14, 5, -5] });
    k.lit(`Crystal_${side(s)}`, null, k.glow(`Crystal${side(s)}`, ...TONE[s], 1.7), (g) => g.fillBox(0, -2, 0, 0, 2, 0, 0).fillBox(-1, -1, 0, 1, 1, 0, 0).fillBox(0, -1, -1, 0, 1, 1, 0), { pivot: MID, size: 0.85 });
  }
  // Dormido, las dos mitades están juntas y tapan la luz. Al despertar se separan y se ve el corazón
  const SHUT = 1;
  k.lit('ObeliskSeamGlow', null, light('Seam', 0xffffff, 0xe0b0ff, { power: 2, on: [0.9, 1.6], off: [0.4, 1.4] }), (g) => g.fillBox(0, 0, -3, 0, 40, 3, 0), { at: [0, 9, 0] });
  k.lit('ObeliskStarGlow', null, light('Star', 0xffffff, 0xe0b0ff, { power: 2, on: [2, 2.6], off: [0, 0.6], cold: 0x3a3444 }), (g) => g.fillBox(-1, -1, -1, 1, 1, 1, 0).fillBox(0, -3, 0, 0, 3, 0, 0).fillBox(-3, 0, 0, 3, 0, 0, 0).fillBox(0, 0, -3, 0, 0, 3, 0), { pivot: MID, at: [0, 61, 0] });
  k.lit('PulseGlow', null, light('Pulse', 0xffffff, 0xe0b0ff, { own: true, fade: true, cold: 0xe0b0ff }), (g) => g.fillBox(-1, -1, -1, 1, 1, 1, 0).fillBox(0, -2, 0, 0, 2, 0, 0), { pivot: MID });
  const chips = LR.map((s) => bits(`Chip${side(s)}`, 5, s > 0 ? C.MORTAL : C.SHADOW));
  const rays = bits('Ray', 10, LR.map((s) => k.glow(`RayTone${side(s)}`, ...TONE[s], 2)), 0.6);
  const rings = [['OrbitA', 26, 13, 18, 16.5], ['OrbitB', 40, 11, -22, 29.5]].map(([name, y, r, tilt, rest], j) => {
    const n = k.node(name, null, [0, y, 0]);
    k.mesh(`${name}Mesh`, n, (g) => { for (let i = 0; i < 100; i++) { const a = (i / 100) * Math.PI * 2; if (i % 25 > 2) g.set(Math.round(Math.cos(a) * r), 0, Math.round(Math.sin(a) * r), i % 25 > 21 || i % 25 < 6 ? C.GOLD : C.GOLD_D); } }, { pivot: MID });
    return { name, tilt, dir: j ? -1 : 1, down: rest - y };
  });
  const crew = LR.map((s) => addWorker(k, s > 0 ? 'MasonMortal' : 'MasonShadow', { at: [s * 13.7, TOP, 4], yaw: s * -90, helmet: s > 0 ? W.HELM_B : W.HELM_R, beard: s > 0 ? W.BEARD_B : W.BEARD_R }));
  for (const s of LR) { addTool(k, `Hammer${side(s)}`, 'hammer'); addTool(k, `Chisel${side(s)}`, 'chisel'); }
  const T = 11;
  // El cincel apoya la punta en la piedra, inclinado, y el martillo entra de costado y le pega en la cabeza
  const HOME = LR.map((s) => ({ x: s * 13.7, z: 4, yaw: s * -90 }));
  const spot = (i, f, r, y) => ahead(HOME[i], f, r, y);
  const CARVE = LR.map((s, i) => S({ hl: spot(i, 2.6, -1, 7.3), toolL: 48, hr: spot(i, 2.4, 2, 8.7), toolR: -12, toolRY: -72, look: [s * 9, 6.5, 4], swing: 0 }));
  const knock = (i, times) => times.flatMap((t) => [{ t: t - 0.2, hr: spot(i, 2.1, 3, 9.6), toolR: -40, toolRY: -30 }, { t, hr: spot(i, 2.3, 1.9, 8.6), toolR: -6, toolRY: -76, hit: true }, { t: t + 0.12, hr: spot(i, 2.3, 2.2, 8.9), toolR: -18, toolRY: -62 }]);
  const HITS = [0.6, 1.1, 1.6];
  const LEDGE = LR.map((s) => [{ p: [s * 10.8, 8.5, 1 + s * 1.5], q: quat(0, 0) }, { p: [s * 10.8, 8.5, 1 - s * 1.5], q: quat(0, 0) }]);
  const lifted = { armR: -76, armL: -76, armRZ: -10, armLZ: 10 };
  const jobs = LR.map((s, i) => crew[i].act(T, [
    { t: 0, ...CARVE[i], ...HOME[i] }, ...knock(i, HITS),
    { t: 2.3, ...S({ look: [s * 9, 7, 0] }), x: s * 13.4, z: 1, hr: LEDGE[i][0].p, hl: LEDGE[i][1].p, toolR: 0, toolRY: 0, toolL: 0 }, // deja las herramientas en la cornisa
    { t: 2.9, hr: null, hl: null, look: null, x: s * 13.6, z: 0.2, yaw: s * 180 }, { t: 3.4, hr: [s * 13 - 1.1, 7.6, -2.9], hl: [s * 13 + 1.1, 7.6, -2.9], look: [s * 13, 7, -4.5] }, { t: 3.75, hr: [s * 13 - 1.1, 7.4, -3], hl: [s * 13 + 1.1, 7.4, -3] },
    { t: 4.2, hr: null, hl: null, look: null, swing: 0, torso: -4, ...lifted }, ...walk(4.3, 6, [[s * 13.6, 0.2], [s * 13.4, 3], [s * 12.4, 7.6], [s * 12, 9.6], [s * 10, 12.6], [s * 6.9, 14.4]], lifted), { t: 6.3, yaw: s * -90, look: [0, 11, 14] },
    { t: 6.7, armR: -92, armL: -92, torso: 8 }, { t: 7.1, armR: -86, armL: -86, armRZ: -26, armLZ: 26 }, { t: 7.5, torso: -8, armR: -40, armL: -40, armRZ: -20, armLZ: 20, crouch: 0.5, look: [0, 30, 6] }, { t: 8.3, crouch: 0, torso: -10, look: [0, 58, 0] }, { t: 8.9, look: null, armR: 4, armL: 4, armRZ: 0, armLZ: 0, torso: 2, swing: 1 },
    ...walk(8.9, 10.1, [[s * 6.9, 14.4], [s * 10.4, 12.6], [s * 12.1, 9.4], [s * 12.6, 6], [s * 13.6, 1.4]], { swing: 0.1, armL: -34, armR: -34 }), { t: 10.4, x: s * 13.4, z: 1, yaw: s * -90, hr: LEDGE[i][0].p, hl: LEDGE[i][1].p, look: [s * 9, 8, 1] }, { t: 10.55 }, { t: T, ...CARVE[i], ...HOME[i] },
  ]));
  const toolsOf = (d, acts, away) => LR.flatMap((s, i) => [['Hammer', 1, 0], ['Chisel', -1, 1]].flatMap(([name, hand, slot]) => carry(k, `${name}${side(s)}`, d, away ? [[0, (t) => acts[i].grip(t, hand)], [2.3, () => LEDGE[i][slot], 0.25], [10.45, (t) => acts[i].grip(t, hand), 0.4]] : [[0, (t) => acts[i].grip(t, hand)]])));
  const between = (i) => (t) => { const [a, b] = [jobs[i].grip(t, 1).p, jobs[i].grip(t, -1).p]; const yaw = jobs[i].at(t).yaw; return { p: [(a[0] + b[0]) / 2 + Math.sin((yaw * Math.PI) / 180) * 0.8, (a[1] + b[1]) / 2 - 0.7, (a[2] + b[2]) / 2 + Math.cos((yaw * Math.PI) / 180) * 0.8], q: quat(0, yaw) }; };
  const INBOX = LR.map((s) => ({ p: [s * 13, 7.2, -4], q: quat(0, 0) }));
  const LOW = LR.map((s) => ({ p: [s * 13, 1.8, -4], q: quat(90, 0) }));
  const crystals = (i) => { const s = LR[i]; return [
    [0, () => INBOX[i]], [3.75, between(i), 0.35],
    // Se sueltan de las manos, giran uno alrededor del otro y se hunden juntos en el altar
    [6.9, (t) => { const f = ramp(t, 6.9, 7.7); const a = f * 5; return { p: [s * Math.cos(a) * (1 - f) * 2.6, 11.6 - ramp(t, 7.55, 7.85) * 4.2, 14 + Math.sin(a) * (1 - f) * 2.6 * s], q: quat(0, a * 57) }; }, 0.3],
    [7.9, (t) => ({ p: mix([0, 7.4, 14], [0, 1.8, 14], (t - 7.9) / 0.3), q: quat(ramp(t, 8, 8.3) * 90, 0) }), 0], [8.4, (t) => ({ p: mix([0, 1.8, 14], LOW[i].p, (t - 8.4) / 1), q: LOW[i].q }), 0], [9.5, (t) => ({ p: mix(LOW[i].p, INBOX[i].p, ramp(t, 9.8, 10.8)), q: LOW[i].q.clone().slerp(INBOX[i].q, ramp(t, 9.8, 10.6)) }), 0],
  ]; };
  const chipFly = (d, hits) => chips.flatMap((c, j) => c.each(d, (t, i) => { const h = hits.find((v) => t >= v && t < v + 0.45); const f = h ? (t - h) / 0.45 : 0; const s = LR[j]; return { p: [s * (9.1 + f * (1.5 + (i % 3) * 0.6)), 6.6 + Math.sin(f * Math.PI) * 2 - f * 2.6, 4 + (i - 2) * 1.3 * f], r: [f * 400, i * 60, 0], s: h ? 0.5 : OFF }; }));
  const quiet = (d) => [...LR.flatMap((s, i) => carry(k, `Crystal_${side(s)}`, d, [[0, () => INBOX[i]]])), ...rays.none(d), k.power('Pulse', [0, d], [0, 0]), still(k, 'PulseGlow', d, [0, 9, 14])];
  /** open: 0 cerrado y aros apoyados, 1 abierto y aros flotando. */
  const machine = (d, open) => [
    ...halves.flatMap((n, i) => k.bake(n, d, (t) => ({ p: [(i ? -1 : 1) * (1.5 - SHUT * (1 - open(t))), 9, 0] }), 20)),
    ...rings.flatMap((r, i) => k.bake(r.name, d, (t) => { const f = ramp(open(t), 0.25, 1); return { p: [0, k.rest[r.name][1] + r.down * (1 - f), 0], r: [r.tilt * f, 0, 0] }; }, 20)),
    ...k.bake('ObeliskStarGlow', d, (t) => ({ p: [0, 58.6 + open(t) * 2.4, 0], r: [0, 0, 0] })),
  ];
  return finish({
    activeTime: T,
    rest: (d) => {
      const hits = [0.7, 1.2, 1.7, 3.9, 4.4];
      const acts = LR.map((s, i) => crew[i].act(d, [{ t: 0, ...CARVE[i] }, ...knock(i, hits.slice(0, 3).map((h) => h + i * 0.13)), { t: 2.5, ...CARVE[i], torso: 10, head: 6 }, { t: 3, look: [s * 8, 24, 2] }, { t: 3.4, look: [s * 9, 9, 4] }, ...knock(i, hits.slice(3).map((h) => h + i * 0.13)), { t: 5.2, ...CARVE[i] }]));
      return [...acts.flatMap((a) => a.tracks()), ...toolsOf(d, acts), ...chipFly(d, hits), ...quiet(d), ...machine(d, () => 0), ...brazier(d, [0, d], [-5.6, -5.6])];
    },
    // La luz sube por las letras, la aguja se abre, los aros despegan de sus ménsulas y al final prende la estrella
    wake: (d) => {
      const acts = LR.map((s, i) => crew[i].act(d, [{ t: 0, ...CARVE[i] }, { t: 0.7 + i * 0.12, look: [s * 9, 16, 2], torso: -2 }, { t: 1.5, ...S({ look: [0, 40, 0], swing: 0 }), armR: -50, armL: -50, armRZ: 12, armLZ: -12, torso: -8, x: s * 14, toolR: -20, toolRY: 0 }, { t: 2.1, look: [0, 58, 0] }, { t: d, ...CARVE[i], x: s * 13.7 }]));
      return [...acts.flatMap((a) => a.tracks()), ...toolsOf(d, acts), ...chipFly(d, []), ...quiet(d), ...machine(d, (t) => ramp(t, 0.8, 2.6)), ...brazier(d, [0, 0.4, 1.1, 1.5, d], [-5.6, -5.6, -0.4, -0.9, 0])];
    },
    active: (d) => {
      const out = steps(66, d);
      return [
        ...jobs.flatMap((j) => j.tracks()), ...toolsOf(d, jobs, true), ...LR.flatMap((s, i) => carry(k, `Crystal_${side(s)}`, d, crystals(i))), ...chipFly(d, HITS), ...brazier(d, [0, d], [0, 0]),
        ...halves.map((n) => still(k, n, d, [0, 0, 0])),
        ...rings.flatMap((r, i) => k.bake(r.name, d, (t) => ({ p: [0, k.rest[r.name][1] + Math.sin((t / d) * Math.PI * 4) * 1.1, 0], r: [r.tilt, r.dir * (t / d) * 360 * (2 - i), 0] }), 20)),
        // El pulso va del altar a la aguja, sube por la ranura y enciende la estrella
        k.power('Pulse', out, out.map((t) => ramp(t, 7.6, 7.85) * (1 - ramp(t, 9, 9.2)))),
        ...k.bake('PulseGlow', d, (t) => { const f = ramp(t, 7.9, 8.35); const up = Math.min(1, Math.max(0, (t - 8.3) / 0.8)); return { p: [0, 9 + Math.sin(f * Math.PI) * 5 + f * 2 + up * up * 48, 14 * (1 - f)], r: [0, t * 200, 0] }; }, 20),
        ...k.bake('ObeliskStarGlow', d, (t) => ({ p: [0, 61, 0], r: [0, (t / d) * 720, 0], s: 1 + (during(t, 8.95, 9.9, 0.3) - 0.001) * 0.35 }), 20),
        ...rays.each(d, (t, i, n) => { const f = (t - 9) / 1.4; const a = (i / n) * Math.PI * 2; return { p: [Math.cos(a) * f * 20, 61 - f * f * 34, Math.sin(a) * f * 20], s: f > 0 && f < 1 ? pop(f ** 0.6, 1.6) : OFF }; }),
      ];
    },
    sleep: (d) => {
      const acts = LR.map((s, i) => crew[i].act(d, [{ t: 0, ...CARVE[i] }, { t: 0.6 + i * 0.12, look: [0, 50, 0], torso: -6 }, { t: 1.6, look: [0, 30, 0] }, { t: 2.1, look: null, head: 16, torso: 6 }, { t: d, ...CARVE[i] }]));
      return [...acts.flatMap((a) => a.tracks()), ...toolsOf(d, acts), ...chipFly(d, []), ...quiet(d), ...machine(d, (t) => 1 - ramp(t, 0.4, 2.4)), ...brazier(d, [0, 0.4, 1.6, d], [0, -1, -5.6, -5.6])];
    },
  });
}

// ============================================================================
// GUARIDA DEL JEFE: ocupada, tiene un constructor preso y otro espiando. Conquistada, baja la reja, uno reparte el botín y el otro clava el trofeo
// ============================================================================
export function buildBossLair() {
  const { k, light, finish, bits, smoke, lift } = shrine('BossLair', 0xffe08a, 0xffb020);
  k.mesh('LairMesh', null, (g) => {
    for (let x = -23; x <= 23; x++) for (let z = -23; z <= 16; z++) {
      const d = Math.hypot(x * 0.98, (z + 5) * 1.12);
      const h = Math.round((1 - (d / 24) ** 2) * 33 + (hash(x >> 2, 5, z >> 2) - 0.5) * 9);
      if (d > 23 || h < 1) continue;
      // Solo la cáscara: el interior no se ve
      for (let y = Math.max(0, h - 13); y <= h; y++) g.set(x, y, z, hash(x >> 1, y >> 1, z >> 1) < 0.24 ? C.ROCK_L : y === h && hash(x, 8, z) < 0.2 ? C.MOSS : C.ROCK);
    }
    // Boca
    for (let x = -10; x <= 10; x++) for (let y = 0; y <= 19; y++) if (Math.hypot(x / 10.5, y / 19.5) < 1) g.clearBox(x, y, -9, x, y, 23).fillBox(x, y, -10, x, y, -10, C.DARK);
    g.fillBox(-10, 0, -9, 10, 0, 14, C.STONE_D);
    // Colmillos
    for (const [x, h, w] of [[-7, 7, 1], [-3, 5, 1], [3, 5, 1], [7, 7, 1]]) for (let i = 0; i < h; i++) { const t = i > h - 3 ? 0 : w; const y = Math.round(18 - Math.abs(x) * 0.5 - i); g.fillBox(x - t, y, 8, x + t, y, 9, i > h - 3 ? C.BONE : C.BONE_D); }
    for (const s of LR) for (let i = 0; i < 6; i++) g.fillBox(s * 8 - (i < 3 ? 1 : 0), 1 + i, 9, s * 8 + (i < 3 ? 1 : 0), 1 + i, 10, i > 3 ? C.BONE : C.BONE_D);
    // Cuernos sobre la roca
    for (const s of LR) for (let i = 0; i < 15; i++) { const w = i < 6 ? 2 : i < 11 ? 1 : 0; const cx = s * (12 + Math.round(Math.sin(i * 0.17) * 9)); g.fillBox(cx - w, 20 + i, -2 - w, cx + w, 20 + i, -2 + w, i % 4 === 3 ? C.BONE_D : C.BONE); }
    // Pica con cráneo, escudo roto detrás del que se esconde el espía, y huesos de la última cena
    g.fillBox(11, 0, 17, 11, 15, 17, C.WOOD).fillBox(9, 15, 16, 13, 19, 19, C.BONE).fillBox(10, 17, 20, 10, 18, 20, C.DARK).fillBox(12, 17, 20, 12, 18, 20, C.DARK).fillBox(10, 8, 18, 12, 13, 18, C.RED);
    g.fillBox(14, 0, 21, 21, 6, 21, C.WOOD_L).fillBox(14, 3, 22, 21, 3, 22, C.IRON).clearBox(14, 6, 21, 15, 6, 21).clearBox(20, 5, 21, 21, 6, 21).fillBox(17, 2, 22, 18, 4, 23, C.GOLD);
    g.fillBox(-9, 1, 7, -6, 1, 7, C.BONE).set(-10, 1, 6, C.BONE).set(-10, 1, 8, C.BONE).fillBox(4, 1, 6, 4, 1, 9, C.BONE_D).fillBox(-3, 1, 4, -1, 2, 6, C.BONE).set(-3, 2, 7, C.DARK);
    // El cofre del jefe, siempre ahí: tentador e inalcanzable. Mástil con la bandera plegada
    g.fillBox(-5, 1, 11, 5, 4, 16, C.WOOD).clearBox(-4, 2, 12, 4, 4, 15).fillBox(-5, 3, 17, 5, 3, 17, C.GOLD_D).fillBox(-5, 1, 11, -5, 4, 11, C.IRON).fillBox(5, 1, 11, 5, 4, 11, C.IRON).fillBox(-5, 1, 16, -5, 4, 16, C.IRON).fillBox(5, 1, 16, 5, 4, 16, C.IRON);
    g.fillBox(21, 0, 14, 21, 26, 14, C.WOOD).set(21, 27, 14, C.GOLD).fillBox(20, 0, 13, 22, 1, 15, C.STONE_D);
    // Jaula de troncos
    g.fillBox(-21, 0, 13, -12, 0, 22, C.WOOD_D).fillBox(-21, 13, 13, -12, 13, 22, C.WOOD_D).fillBox(-18, 14, 16, -15, 14, 19, C.IRON);
    for (let i = 0; i <= 9; i += 3) g.fillBox(-21 + i, 1, 13, -21 + i, 12, 13, C.WOOD).fillBox(-21, 1, 13 + i, -21, 12, 13 + i, C.WOOD);
    for (const z of [13, 16, 22]) g.fillBox(-12, 1, z, -12, 12, z, C.WOOD);
    g.fillBox(-21, 7, 13, -12, 7, 13, C.IRON_D).fillBox(-21, 7, 13, -21, 7, 22, C.IRON_D);
  }, { relief: (g) => { for (const s of LR) crack(g, [[s * 24, 34, 6], [s * 28, 26, 10], [s * 25, 16, 14]], C.STONE_D); g.fillBox(-32, 28, 45, -31, 28, 45, C.IRON); } });
  // Antorchas con fuego de verdad: siempre encendidas
  const torchR = addFire(k, 'TorchL', null, { at: [11, 20, 17.5], w: 2, d: 2, h: 8, tongues: 1 });
  const torchL = addFire(k, 'TorchR', null, { at: [-16.5, 14.6, 17.5], w: 2, d: 2, h: 7, tongues: 1, seed: 5, material: torchR.material });
  // Puerta de la jaula: gira sobre un poste
  const door = k.node('CageDoor', null, [-20.5, 1, 22.5]);
  k.mesh('CageDoorMesh', door, (g) => { for (let x = 2; x <= 8; x += 3) g.fillBox(x, 0, 0, x, 11, 0, C.WOOD_L); g.fillBox(0, 2, 0, 8, 2, 0, C.IRON_D).fillBox(0, 9, 0, 8, 9, 0, C.IRON_D).fillBox(7, 5, 0, 8, 6, 1, C.GOLD); }, { pivot: [0, 0, 0.5] });
  const eyes = light('Eyes', 0xff5a4a, 0xff1a10, { power: 2.4, idle: 1, own: true, hold: true, cold: 0x16141b });
  k.lit('LairEyesGlow', null, eyes, (g) => { for (const s of LR) g.fillBox(s * 3, 0, 0, s * 5, 1, 0, 0).set(s * 5, 2, 0, 0); }, { at: [0, 8, -1] });
  const breath = smoke('Breath', 5, [0, 3, 4], { rise: 7, size: 1.7, drift: 5 });
  // La reja espera arriba, entre los colmillos, y cae cuando el jefe pierde la guarida
  const GATE_UP = 12.5;
  const gate = k.node('Gate', null, [0, 0, 0]);
  k.mesh('GateMesh', gate, (g) => { for (const x of [-8, -4, 0, 4, 8]) g.fillBox(x, 1, 3, x, 15, 3, C.IRON).set(x, 1, 3, C.IRON_D); for (const y of [5, 10, 14]) g.fillBox(-9, y, 3, 9, y, 3, C.IRON_D); g.fillBox(-2, 7, 4, 2, 11, 5, C.GOLD).fillBox(0, 8, 6, 0, 9, 6, C.DARK); });
  const chest = k.node('ChestLid', null, [0, 5, 11]);
  k.mesh('ChestLidMesh', chest, (g) => g.fillBox(-5, 0, 0, 5, 1, 5, C.WOOD).fillBox(-4, 2, 1, 4, 2, 4, C.WOOD_L).fillBox(-5, 0, 0, -5, 1, 5, C.IRON).fillBox(5, 0, 0, 5, 1, 5, C.IRON).fillBox(-1, -1, 6, 1, 1, 6, C.GOLD), { pivot: [0.5, 0, 0] });
  k.lit('LootGlow', null, light('Loot', 0xffe08a, 0xffb020, { on: [1.3, 2], off: [0.8, 1.8], cold: 0x83642a }), (g) => { for (let x = -8; x <= 8; x++) for (let z = -3; z <= 3; z++) g.fillBox(x, 0, z, x, Math.round(hash(x >> 1, 4, z >> 1) * 2.4), z, 0); }, { at: [0, 2.6, 13.5], size: 0.5 });
  let last = k.node('Banner_0', null, [22.6, 25, 14.5]);
  for (let i = 0; i < 4; i++) { if (i) last = k.node(`Banner_${i}`, last, [2, 0, 0]); k.mesh(`BannerMesh_${i}`, last, (g) => { g.fillBox(0, -6 + (i >> 1), 0, 1, 0, 0, C.BLUE).fillBox(0, 0, 0, 1, 0, 0, C.GOLD); if (i === 1) g.fillBox(0, -4, 0, 1, -2, 0, C.GOLD); }, { pivot: [0, 0.5, 0.5] }); }
  /** open 0: plegada contra el mástil como un acordeón. 1: flameando. */
  const banner = (d, open) => [0, 1, 2, 3].flatMap((i) => k.bake(`Banner_${i}`, d, (t) => { const o = open(t); const fold = i ? (i % 2 ? 172 : -172) : 80; return { r: [0, fold * (1 - o) + Math.sin((t / d) * Math.PI * 2 * Math.round(d / 2) - i * 1.1) * (7 + i * 7) * o, 0] }; }, 20));
  const coins = bits('Coin', 10, k.glow('CoinGold', 0xffe08a, 0xffb020, 1.6), 0.7);

  const captive = addWorker(k, 'Captive', { at: [-16.2, 1, 17.4], yaw: 40, helmet: W.HELM_Y, beard: W.BEARD_R });
  const scout = addWorker(k, 'Scout', { at: [17.5, 0, 16.7], yaw: 0, helmet: W.HELM_G, beard: W.BEARD_B });
  addTool(k, 'ScoutHammer', 'hammer');
  const T = 10;
  const TOSS = [2.6, 4.2, 5.8];
  // Sale por la puerta, rodea la jaula hasta el cofre y vuelve a buscar su casco de la suerte
  const CELL = S({ look: null });
  const OUT = [[-16.2, 17.4], [-16.6, 21], [-16.4, 25], [-11, 26], [-5, 24], [0, 20.6]];
  const party = captive.act(T, [
    { t: 0, ...CELL, x: -16.2, z: 17.4, y: 1, yaw: 40 }, ...walk(0.2, 1.8, OUT).map((p, i) => ({ ...p, y: i < 1 ? 1 : 0 })), { t: 2.1, yaw: 180, look: [0, 4, 14] },
    ...TOSS.flatMap((t) => [{ t: t - 0.4, hr: [1.6, 4.6, 17.6], hl: [-1.6, 4.6, 17.6], look: [0, 3, 14] }, { t, hr: null, hl: null, armL: -156, armR: -156, armLZ: 8, armRZ: -8, torso: -8, look: [0, 18, 14], hit: true }, { t: t + 0.6, armLZ: -16, armRZ: 16 }]),
    { t: 6.9, ...S({ look: null }), armL: -20, armR: -20 }, ...walk(7.2, 9, [...OUT].reverse()).map((p, i, a) => ({ ...p, y: i > a.length - 3 ? 1 : 0 })), { t: 9.5, yaw: 90 }, { t: T, ...CELL, x: -16.2, z: 17.4, y: 1, yaw: 40 },
  ]);
  const NAIL = { x: 17.5, z: 16.7, yaw: 0 };
  const nail = (times) => times.flatMap((t) => [{ t: t - 0.24, hr: ahead(NAIL, 1.3, 2.9, 9), toolR: -70 }, { t, hr: ahead(NAIL, 2, 1.7, 7.9), toolR: 6, hit: true }, { t: t + 0.14, hr: ahead(NAIL, 1.9, 2.9, 8.1), toolR: -24 }]);
  const HIDE = S({ crouch: 2.2, torso: 14, head: 8, armL: -40, armR: -58, armRZ: 34, toolR: -82, swing: 0 });
  const PROUD = S({ hl: [15.8, 7.4, 19.9], hr: ahead(NAIL, 1.9, 2.9, 8.1), toolR: -24, look: [17.6, 6.5, 21], swing: 0 });
  const trophy = scout.act(T, [
    { t: 0, ...PROUD }, ...nail([0.8, 1.3, 1.8]), { t: 2.12, hr: ahead(NAIL, 1.5, 3, 9), toolR: -72 }, { t: 2.6, ...S({ torso: -6, armR: -20, armL: -14, head: -4, toolR: -70 }), yaw: 0 }, { t: 3.2, yaw: -56, armR: -160, armRZ: 10, head: -14, toolR: -100 }, { t: 3.7, armR: -128 }, { t: 4.2, armR: -160 }, { t: 4.7, armR: -128 }, { t: 5.2, armR: -160 },
    { t: 6.1, armR: -20, armRZ: 0, yaw: -56, head: 0, toolR: -70, look: [0, 8, 14] }, { t: 7.2, look: [0, 8, 14] }, { t: 7.6, yaw: 0, hr: ahead(NAIL, 1.5, 3, 9), toolR: -72 }, { t: 8, ...PROUD, yaw: 0 }, ...nail([8.6, 9.1]), { t: T, ...PROUD },
  ]);
  /** Las monedas están siempre en el cofre: solo salen cuando las tiran. */
  const gold = (d, party) => coins.each(d, (t, i) => { const s = party && TOSS.find((v) => t >= v - 0.05 && t < v + 1.15); const f = s ? Math.max(0, (t - s) / 1.1) : 0; return { p: [((i % 5) - 2) * (0.5 + Math.sin(f * Math.PI) * 0.8), 2.6 + Math.sin(f * Math.PI) * (10 + (i % 4) * 2.2), 13.5 + Math.cos(i * 3) * (0.8 + Math.sin(f * Math.PI))], r: [f * 720, i * 30, 0], s: 1 }; });
  const crewOf = (d, a, b) => [...a.tracks(), ...b.tracks(), ...carry(k, 'ScoutHammer', d, [[0, (t) => b.grip(t, 1)]]), ...torchL(d), ...torchR(d)];
  const openDoor = (d, f) => k.bake('CageDoor', d, (t) => ({ r: [0, -f(t), 0] }), 20);
  const lid = (d, f) => k.bake('ChestLid', d, (t) => ({ r: [f(t), 0, 0] }), 20);
  const gaze = (d) => k.bake('LairEyesGlow', d, (t) => ({ p: [Math.sin((t / d) * Math.PI * 2) * 1.6, 8 + Math.sin((t / d) * Math.PI * 4) * 0.5, -1] }), 20);
  const blink = (d, at) => { const list = steps(d * 20, d); return k.power('Eyes', list, list.map((t) => (at.some((b) => Math.abs(t - b) < 0.09) ? 0.05 : 1))).optimize(); };
  const BARS = S({ hr: [-14.4, 7.4, 21.2], hl: [-17.4, 7.4, 21.2], look: [-10, 8, 26], swing: 0 });
  return finish({
    activeTime: T,
    rest: (d) => {
      // El preso sacude los barrotes; el espía asoma, ve los ojos y se vuelve a esconder
      const a = captive.act(d, [{ t: 0, ...BARS, yaw: 0, z: 18.6 }, ...[0.3, 0.5, 0.7, 0.9, 1.1, 1.3].map((t, i) => ({ t, headZ: i % 2 ? 6 : -6, torsoZ: i % 2 ? 4 : -4 })), { t: 1.8, headZ: 0, torsoZ: 0, look: null, head: 20 }, { t: 3, head: 26 }, { t: 3.4, head: 0, look: [0, 8, 4] }, { t: 4.8, look: [0, 8, 4] }, { t: 5.4, ...BARS }]);
      const b = scout.act(d, [{ t: 0, ...HIDE }, { t: 1.3 }, { t: 1.8, crouch: 0, torso: 4, headY: -56, head: -6 }, { t: 2.9, headY: -62 }, { t: 3.05, ...HIDE, crouch: 2.6, head: 20, hit: true }, ...[3.2, 3.35, 3.5, 3.65, 3.8, 3.95].map((t, i) => ({ t, torsoY: i % 2 ? 4 : -4 })), { t: 4.5, ...HIDE }]);
      return [...crewOf(d, a, b), lift('Gate', [0, d], [GATE_UP, GATE_UP]), ...openDoor(d, () => 0), ...lid(d, () => 0), ...banner(d, () => 0), ...breath(d), ...gaze(d), blink(d, [2.3, 4.6]), ...gold(d)];
    },
    // Los ojos se apagan, cae la reja, se abre la jaula y recién entonces se animan a salir
    wake: (d) => {
      const a = captive.act(d, [{ t: 0, ...BARS, yaw: 0, z: 18.6 }, { t: 0.5, look: [0, 8, 4] }, { t: 1, look: [0, 5, 4], hr: null, hl: null, armR: -40, armL: -40, torso: -6, z: 17.2 }, { t: 1.8, armR: -146, armL: -146, armRZ: 10, armLZ: -10, look: null, head: -14, yaw: 0 }, { t: 2.2, armR: -130, armL: -130 }, { t: d, ...CELL, z: 17.4, yaw: 40 }]);
      const b = scout.act(d, [{ t: 0, ...HIDE }, { t: 0.95, ...HIDE, crouch: 2.7 }, { t: 1.5, crouch: 1, headY: -40, torso: 6 }, { t: 2, crouch: 0, headY: -56, torso: -4, head: -4 }, { t: d, ...PROUD }]);
      const drop = steps(d * 20, d);
      return [
        ...crewOf(d, a, b), k.power('Eyes', [0, 0.25, 0.35, 0.45, 0.6, d], [1, 1, 0.1, 1, 0, 0]), ...gaze(d), ...breath(d, (t) => 1 - ramp(t, 0.1, 0.8)), ...gold(d),
        lift('Gate', drop, drop.map((t) => { const f = Math.min(1, Math.max(0, (t - 0.65) / 0.4)); return GATE_UP * (1 - f * f) + (t > 1.05 ? Math.abs(Math.sin((t - 1.05) * 12)) * 0.7 * Math.exp(-(t - 1.05) * 6) : 0); })),
        ...openDoor(d, (t) => 122 * ramp(t, 1.5, 2.3)), ...lid(d, (t) => -108 * ramp(t, 1.4, 2)), ...banner(d, (t) => ramp(t, 1.5, d)),
      ];
    },
    active: (d) => [
      ...crewOf(d, party, trophy), k.power('Eyes', [0, d], [0, 0]), still(k, 'LairEyesGlow', d, [0, 0, 0]), ...breath(d, () => 0), lift('Gate', [0, d], [0, 0]), ...openDoor(d, (t) => 122 + Math.sin((t / d) * Math.PI * 6) * 3), ...lid(d, () => -108), ...banner(d, () => 1),
      // Las monedas salen del cofre y vuelven a caer adentro
      ...gold(d, true),
    ],
    sleep: (d) => {
      const a = captive.act(d, [{ t: 0, ...CELL, z: 17.4, yaw: 40 }, { t: 0.8, look: [0, 8, 4] }, { t: 1.4, look: [0, 8, 4], armR: -30, armL: -30, torso: -6 }, { t: 2.1, look: null }, { t: d, ...BARS, yaw: 0, z: 18.6 }]);
      const b = scout.act(d, [{ t: 0, ...PROUD }, { t: 0.35, hr: ahead(NAIL, 1.5, 3, 9), toolR: -76 }, { t: 0.8, hr: null, hl: null, look: null, headY: -56, armR: -30, armL: -30 }, { t: 1.7, headY: -60 }, { t: 1.95, ...HIDE, crouch: 2.7, hit: true }, { t: d, ...HIDE }]);
      return [...crewOf(d, a, b), k.power('Eyes', [0, 1.5, 1.65, 1.75, 1.95, d], [0, 0, 1, 0.1, 1, 1]), ...gaze(d), ...breath(d, (t) => ramp(t, 1.4, 2.4)), ...gold(d), lift('Gate', [0, 0.5, 1.6, d], [0, 0, GATE_UP, GATE_UP]), ...openDoor(d, (t) => 122 * (1 - ramp(t, 0.3, 1.2))), ...lid(d, (t) => -108 * (1 - ramp(t, 0.2, 0.8) ** 2)), ...banner(d, (t) => 1 - ramp(t, 0.2, 1.6))];
    },
  });
}
