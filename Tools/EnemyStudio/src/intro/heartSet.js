// Tomas 1 a 3: los dos reinos unidos por el núcleo, el rey que lo toca y la grieta que parte todo.
import * as THREE from 'three';
import { makeKit } from '../enemies/enemyKit.js';
import { setCoreState } from '../models/coreVoxel.js';
import { buildReyEntero } from '../models/enemiesZone5.js';
import { W } from '../models/hubWorkers.js';
import { addTool, addWorker, carry, walk } from '../models/shrineCrew.js';
import { CELL, GROUND, actor, addCliffs, buildModel, clamp, during, glowMat, grassAt, keyed, lerp, makeBits, makeRealm, paveLand, ramp, rnd } from './stagecraft.js';

const U = 4; // unidades de la cuadrilla por metro
const END = 24;
export const TOUCH = 17; // las manos llegan al cristal
export const BREAK = 18.9; // se raja
export const OPEN = [19.9, 21.9]; // el piso se separa
const GAP = 3.5; // metros que se corre cada mitad
const COLS = 13;
const ROWS = 19; // impar: el núcleo ocupa las cinco del medio

/** Cuánto se corrió cada mitad. Arranca con un tirón y frena de a poco. */
export const gapAt = (t) => { const f = clamp((t - OPEN[0]) / (OPEN[1] - OPEN[0])); return GAP * (1 - (1 - f) ** 2.6); };

/**
 * Corre piezas que también mueve un clip. El mezclador no reescribe lo que no cambió, así que primero
 * hay que sacar el corrimiento anterior: si no, se acumula cuadro a cuadro.
 */
function shifter(nodes) {
  const last = nodes.map(() => 0);
  return {
    clear: () => nodes.forEach((n, i) => { n.position.x -= last[i]; last[i] = 0; }),
    set: (i, x) => { nodes[i].position.x += x; last[i] = x; },
  };
}

export function createHeartSet() {
  const root = new THREE.Group();
  const mortal = new THREE.Group();
  const shadow = new THREE.Group();
  const island = new THREE.Group();
  root.add(mortal, shadow, island);
  const realms = { mortal: makeRealm(0), shadow: makeRealm(1), island: makeRealm(0) };

  // --- Tierra: el borde entre los dos reinos hace zigzag, y por ahí se parte ---
  // Derecho en el centro y detrás (r -6 a -3), que es por donde cae el rey
  const seam = (r) => (r >= -6 && r <= 2 ? 0 : [0, 1, 0, -1, -1, 0, 1][Math.abs(r * 3 + (r < 0 ? 2 : 0)) % 7]);
  const half = (side) => {
    const cells = [];
    const edge = [];
    const road = (x, r) => side > 0 && r === 5 && x > 4; // el camino que están armando en Mortal
    for (let r = -(ROWS - 1) / 2; r <= (ROWS - 1) / 2; r++) {
      const core = Math.abs(r) <= 2;
      const from = core ? 5 : side * seam(r) * CELL;
      for (let c = 0; c < COLS; c++) {
        const x = side * (from + c * CELL + CELL / 2);
        cells.push([x, r * CELL, road(Math.abs(x), r) ? 'CellPathBasic_Full' : grassAt(x, r * CELL)]);
        if (c < 2 || Math.abs(r) === (ROWS - 1) / 2) edge.push([x, r * CELL]);
      }
    }
    return { cells, edge };
  };
  for (const [side, group, realm, tint] of [[1, mortal, realms.mortal, '#ffffff'], [-1, shadow, realms.shadow, '#a893cf']]) {
    const { cells, edge } = half(side);
    paveLand(group, cells, realm);
    addCliffs(group, edge, tint);
    const props = side > 0 ? [['PropStump', 11, -5], ['PropStump', 15.5, 4], ['PropCrystals', 7.6, -10]] : [['PropDeadTree', -11, -6], ['PropCrystals', -15, 3], ['PropBones', -7.5, -11]];
    for (const [id, x, z] of props) {
      const { group: p } = buildModel(id);
      p.position.set(x, GROUND, z);
      p.rotation.y = -side * 0.5;
      group.add(p);
    }
  }
  const under = [];
  for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) if (Math.max(Math.abs(x), Math.abs(z)) === 2) under.push([x * CELL, z * CELL]);
  addCliffs(island, under, '#c9b9d8');
  const core = actor(buildModel('TileCore'));
  realms.island.dress(core.group);
  island.add(core.group);

  const turret = actor(buildModel('BasicTurret'));
  turret.group.position.set(-9, GROUND, 6);
  turret.group.rotation.y = 0.5;
  shadow.add(turret.group);

  // --- Cuadrilla: cada reino trae su esencia al núcleo ---
  const crew = makeKit('IntroCrew', 1 / U, { hex: ['#ffffff'], kinds: '-' });
  root.add(crew.root);
  const Y = GROUND * U;
  const at = (x, z, y = GROUND) => ({ x: x * U, y: y * U, z: z * U });
  const pts = (...list) => list.map(([x, z]) => [x * U, z * U]);
  const add = (id, x, z, look, yaw = 180, y = GROUND) => addWorker(crew, id, { at: [x * U, y * U, z * U], yaw, ...look });
  const carrierM = add('CarrierM', 1.2, 9.2, { helmet: W.HELM_B, beard: W.BEARD_B, tunic: W.APRON_L });
  const carrierS = add('CarrierS', -1.4, 11.4, { helmet: W.HELM_R, beard: W.BEARD_R });
  const keeper = add('Keeper', 0.05, 1.42, { helmet: W.HELM_Y, beard: W.BEARD_G, rightTool: 'cloth' }, 180, 0.875);
  const mason = add('Mason', 7.4, 8.75, { helmet: W.HELM_G, beard: W.BEARD_R, tunic: W.APRON_L }, 135);
  const smith = add('Smith', -7.7, 7.4, { helmet: W.HELM_P, beard: W.BEARD_B }, -120);
  addTool(crew, 'MasonHammer', 'hammer');
  addTool(crew, 'SmithHammer', 'hammer');

  const HOLD = { armR: -78, armL: -78, armRZ: -10, armLZ: 10, swing: 0, torso: -3 };
  const FREE = { armR: 4, armL: 4, armRZ: 0, armLZ: 0, swing: 1, torso: 2 };
  const KING = [0, 5 * U, -4 * U]; // hacia dónde miran cuando aparece
  const HIGH = [0, 4.4 * U, -2 * U];
  const AWE = { look: KING, torso: -8, armR: 10, armL: 10, swing: 1 };
  const SCARED = { armR: -128, armL: -128, armRZ: 14, armLZ: -14, swing: 0.2, torso: 10, look: null };
  /** Entra por la avenida, sube la primera grada y mete la esencia en el tanque de su reino. */
  const carrier = (w, s, from, t0, drop) => {
    const step = [2.35 * s, 1.34];
    const start = [from[0], from[1]];
    return w.act(END, [
      { t: 0, ...HOLD, yaw: 180 }, { t: Math.max(0.01, t0), ...HOLD, yaw: 180 },
      ...walk(Math.max(0.02, t0), drop - 0.75, pts(start, [1.05 * s, 5.2], [3.1 * s, 3.35], [3.12 * s, 1.75]), HOLD),
      { t: drop - 0.35, ...at(...step, 0.5625), yaw: -160 * s, ...HOLD }, { t: drop - 0.12, armR: -98, armL: -98, torso: 6 }, { t: drop + 0.2, armR: -92, armL: -92, torso: 14 },
      { t: drop + 0.6, ...FREE }, { t: drop + 1, headY: -14 * s, torso: -4 }, { t: drop + 1.5, headY: 0, torso: 2, look: [2.2 * s * U, 1.9 * U, 0] },
      ...(s > 0 ? [{ t: 8.7, ...at(...step, 0.5625), yaw: -160 * s, look: [2.2 * s * U, 1.9 * U, 0] }] : []),
      { t: 9.7 + (s < 0 ? 0.2 : 0), look: KING, ...at(...step, 0.5625), yaw: -150 * s }, { t: 11, ...AWE }, { t: 13, ...at(3.1 * s, 1.75), yaw: -155 * s, look: HIGH }, { t: 16.6, ...AWE, look: HIGH, yaw: -150 * s, ...at(3.1 * s, 1.85) },
      { t: 17.6, ...SCARED, crouch: 0.6, look: HIGH }, { t: 18.5, ...SCARED, crouch: 0.6, ...at(3.12 * s, 2) },
      // Corre a su tierra antes de que se separe
      ...walk(18.55, 19.95, pts([3.12 * s, 2], [3.1 * s, 3.5], [1.7 * s, 5.4], [3.6 * s, 7.3]), { ...SCARED, crouch: 0 }),
      { t: 20.7, ...FREE, ...at(3.8 * s, 7.5), yaw: 40 * s }, { t: 21.3, yaw: -90 * s, look: [-4 * s * U, 1 * U, 7.5 * U] }, { t: 22.2, armR: s > 0 ? 4 : -100, armL: s > 0 ? -100 : 4 }, { t: END, armR: s > 0 ? 4 : -106, armL: s > 0 ? -106 : 4 },
    ]);
  };
  const rm = carrier(carrierM, 1, [1.2, 9.2], 0, 5);
  const rs = carrier(carrierS, -1, [-1.4, 11.4], 0, 6.6);
  // El que cuida el cristal: lo lustra, y es el que queda solo en la isla
  const rub = Array.from({ length: 18 }, (_, i) => ({ t: 0.2 + i * 0.5, hr: [(0.42 + (i % 2 ? 0.17 : -0.05)) * U, (1.4 + ((i >> 1) % 2 ? 0.12 : 0)) * U, 0.92 * U], look: [0.2 * U, 2.7 * U, 0] }));
  const rk = keeper.act(END, [
    { t: 0, hr: [0.42 * U, 1.4 * U, 0.92 * U] }, ...rub, { t: 9.7, hr: null, armR: -30, look: KING }, { t: 10.6, ...AWE, armR: -8 }, { t: 12.4, ...AWE }, { t: 13.4, ...at(0.05, 1.62, 0.82), look: HIGH },
    { t: 16.3, look: HIGH, torso: -10 }, { t: 17.1, ...at(0.05, 2.05, 0.7), armR: -120, armL: -104, armRZ: 10, armLZ: -10, swing: 0 }, { t: 18.3, ...at(0.05, 2.35, 0.56), torso: -12, crouch: 0.4 },
    { t: 18.92, torso: -20 }, { t: 19.25, ...at(0.05, 3.3), crouch: 2.2, torso: 26, look: null, head: 26, armR: -150, armL: -150, hit: true }, { t: 21.1, crouch: 2.2, torso: 30, head: 28 },
    { t: 22.1, crouch: 1, armR: -40, armL: -40, torso: 8, head: -6 }, { t: 23, crouch: 0, look: [0, 3 * U, 0] }, { t: END, crouch: 0, look: [0, 3 * U, 0] },
  ]);
  const beats = (n, t0, gap, low, up) => Array.from({ length: n }, (_, i) => [{ t: t0 + i * gap, ...low, hit: true }, { t: t0 + i * gap + 0.14, ...low }, { t: t0 + i * gap + gap * 0.62, ...up }]).flat();
  const stone = [8 * U, Y + 0.35, 9.4 * U];
  const mLow = { hr: [stone[0] - 1.1, stone[1] + 0.5, stone[2] - 0.7], toolR: 10, look: stone };
  const mUp = { hr: [stone[0] - 1.4, stone[1] + 3.4, stone[2] - 1], toolR: -70 };
  const rn = mason.act(END, [
    { t: 0, crouch: 1.4, torso: 24, ...mUp, look: stone }, ...beats(9, 0.45, 0.95, mLow, mUp),
    { t: 10, hr: null, armR: -20, look: KING, crouch: 0, torso: -2, toolR: 0 }, { t: 11, yaw: 215 }, { t: 17.4, look: HIGH, armL: -120, armLZ: -14 }, { t: 19, crouch: 1.6, torso: 16 }, { t: 21, crouch: 1.8, torso: 20 }, { t: 22.4, crouch: 0.4, torso: 4, armL: -10, armLZ: 0 }, { t: END, crouch: 0, torso: 0 },
  ]);
  const rivet = [-8.5 * U, 1.35 * U, 6.45 * U];
  const sLow = { hr: [rivet[0] + 0.75, rivet[1], rivet[2] + 1], toolR: 0, look: rivet };
  const sUp = { hr: [rivet[0] + 1.9, rivet[1] + 2.2, rivet[2] + 1.9], toolR: -80 };
  const rh = smith.act(END, [
    { t: 0, ...sUp, look: rivet }, ...beats(8, 0.8, 1.05, sLow, sUp),
    { t: 10.2, hr: null, armR: -16, look: KING, torso: -4, toolR: 0 }, { t: 11.2, yaw: 160 }, { t: 17.5, look: HIGH, armL: -124, armLZ: -14 }, { t: 19, crouch: 1.6, torso: 16 }, { t: 21, crouch: 1.8, torso: 20 }, { t: 22.4, crouch: 0.4, torso: 4, armL: -10, armLZ: 0 }, { t: END, crouch: 0, torso: 0 },
  ]);
  crew.clip('Play', END, [...[rm, rs, rk, rn, rh].flatMap((r) => r.tracks()), ...carry(crew, 'MasonHammer', END, [[0, (t) => rn.grip(t)]]), ...carry(crew, 'SmithHammer', END, [[0, (t) => rh.grip(t)]])]);
  const cast = actor(crew.done());
  const riders = [['CarrierM', 1, 19.95], ['Mason', 1, 0], ['MasonHammer', 1, 0], ['CarrierS', -1, 19.95], ['Smith', -1, 0], ['SmithHammer', -1, 0]].map(([n, s, from]) => ({ node: crew.root.getObjectByName(n), s, from }));

  const riderShift = shifter(riders.map((r) => r.node));

  // La esencia que llevan: va entre las dos manos y termina adentro del tanque
  const cubeOf = (color) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.4 })); m.castShadow = true; root.add(m); return m; };
  const cubes = [[cubeOf(0x4fa3ff), rm, 5, 1], [cubeOf(0xff4d6d), rs, 6.6, -1]];
  const handled = new THREE.Vector3();
  const moveCube = ([mesh, r, drop, s], t) => {
    const u = Math.min(t, drop);
    const [a, b] = [r.grip(u, 1).p, r.grip(u, -1).p];
    const yaw = (r.at(u).yaw * Math.PI) / 180;
    handled.set((a[0] + b[0]) / 2 / U + Math.sin(yaw) * 0.08, (a[1] + b[1]) / 2 / U + 0.06, (a[2] + b[2]) / 2 / U + Math.cos(yaw) * 0.08);
    const f = clamp((t - drop) / 0.35);
    mesh.position.set(lerp(handled.x, 2.25 * s, f), handled.y + Math.sin(f * Math.PI) * 0.12, lerp(handled.z, 0, f));
    mesh.rotation.y = yaw;
    mesh.visible = t < drop + 0.35;
  };

  // --- El rey ---
  const S = 1.5;
  const whole = actor(buildReyEntero());
  const split = actor(buildModel('ReyEscindido'));
  for (const k of [whole, split]) { k.group.scale.setScalar(S); root.add(k.group); }
  const armL = whole.group.getObjectByName('Arm_L');
  const armR = whole.group.getObjectByName('Arm_R');
  const heads = ['Head_L', 'Head_R'].map((n) => whole.group.getObjectByName(n));
  const halves = [split.group.getObjectByName('Half_L'), split.group.getObjectByName('Half_R')];
  const halfShift = shifter(halves);
  const FALL = 21.3;
  const moveKing = (t) => {
    const broken = t >= BREAK;
    whole.group.visible = !broken && t > 8;
    split.group.visible = broken && t < FALL + 1.8;
    if (!broken) {
      whole.pose(['Idle', t]);
      const z = keyed(t, [[8, -19], [13.4, -5.4], [15.8, -2.35], [30, -2.35]]);
      whole.group.position.set(0, 0.75 + (1 - ramp(t, 10, 15.5)) * 0.9 + Math.sin(t * 1.3) * 0.05, z);
      const lift = ramp(t, 14.6, 16.1); // abre los brazos
      const reach = ramp(t, 16.2, TOUCH); // y los cierra sobre el cristal
      const shake = ramp(t, TOUCH + 0.7, BREAK) * 0.05;
      const pose = (base, open, close, n) => lerp(lerp(base, open, lift), close, reach) + Math.sin(t * 61 + n) * shake;
      for (const [arm, s] of [[armL, 1], [armR, -1]]) arm.rotation.set(pose(-0.16, -1.5, -1.42, s), 0, s * pose(0.16, 0.95, -0.24, s * 2));
      whole.group.rotation.x = 0.05 + ramp(t, 15.8, TOUCH) * 0.09;
      heads.forEach((h) => { h.rotation.x = 0.16 + ramp(t, 14, 16) * 0.14; });
      return;
    }
    const u = t - BREAK;
    halfShift.clear();
    split.pose(['Split', Math.min(0.45 + u * 0.62, 2.4), 1, false]);
    // La grieta lo tira hacia atrás y cae por donde se abrió el piso
    const back = ramp(t, BREAK, BREAK + 1.6);
    const fall = Math.max(0, t - FALL);
    split.group.position.set(0, 0.75 + back * 0.9 - fall * fall * 5.2, lerp(-2.35, -9, back));
    split.group.rotation.x = 0.14 - back * 0.3 - fall * 0.25;
    halves.forEach((_, i) => halfShift.set(i, (i ? -1 : 1) * (back * 0.35 - ramp(t, FALL - 0.4, FALL + 0.3) * 0.75)));
  };

  // --- Grieta, bloques que saltan y luz del abismo ---
  const hot = glowMat(0xf2a6ff);
  const veins = [];
  for (let i = 0; i < 90; i++) { // recorre el zigzag, desde el núcleo hacia afuera
    const s = i % 2 ? 1 : -1;
    const z = 5 + (i >> 1) * 0.32;
    const r = Math.round((s * z) / CELL);
    veins.push({ x: seam(r) * CELL + (rnd(i, 1) - 0.5) * 0.35, z: s * z, at: BREAK + 0.1 + ((i >> 1) / 45) * 0.85 });
  }
  for (let i = 0; i < 60; i++) { // y rodea la isla
    const s = i % 2 ? 1 : -1;
    const f = (i >> 1) / 30;
    veins.push({ x: s * 5, z: 5 - f * 10, at: BREAK + 0.25 + Math.min(f, 1 - f) * 1.1 });
  }
  const crack = makeBits(root, veins.length, hot, (i, t) => {
    const v = veins[i];
    const on = ramp(t, v.at, v.at + 0.08) * (1 - ramp(t, OPEN[0] + 0.15, OPEN[0] + 0.6));
    return on > 0 ? { p: [v.x, GROUND + 0.02, v.z], s: 0.36 * on } : null;
  });
  const dirt = makeBits(root, 260, new THREE.MeshStandardMaterial({ color: 0x5a4638, roughness: 0.95 }), (i, t) => {
    const v = veins[i % veins.length];
    const u = t - (OPEN[0] + rnd(i, 2) * 0.9);
    if (u < 0 || u > 2.4) return null;
    const side = rnd(i, 3) < 0.5 ? -1 : 1;
    return { p: [v.x + side * (0.4 + u * rnd(i, 4) * 2.6), GROUND + u * (2 + rnd(i, 5) * 4) - u * u * 5.4, v.z + (rnd(i, 6) - 0.5) * u * 2], s: 0.1 + rnd(i, 7) * 0.26, spin: u * (2 + rnd(i, 8) * 5) };
  });
  // Astillas del cristal
  const glass = makeBits(root, 120, glowMat(0x9af0ff), (i, t) => {
    const u = t - BREAK - rnd(i, 14) * 0.08;
    if (u < 0 || u > 2.2) return null;
    const a = rnd(i, 1) * Math.PI * 2;
    const v = 2.4 + rnd(i, 2) * 6;
    return { p: [Math.cos(a) * (0.6 + v * u * 0.8), 3 + (rnd(i, 3) * 5 - 0.5) * u - 4.6 * u * u, Math.sin(a) * (0.6 + v * u * 0.8)], s: (0.07 + rnd(i, 4) * 0.13) * (1 - ramp(u, 1.7, 2.2)), spin: u * 7 };
  });
  // Luz que sube del abismo
  const embers = makeBits(root, 200, glowMat(0xc05cff), (i, t) => {
    const u = t - OPEN[0] - rnd(i, 1) * 2.4;
    if (u < 0) return null;
    const life = (u / (1.6 + rnd(i, 2) * 1.4)) % 1;
    const v = veins[i % veins.length];
    return { p: [v.x + (rnd(i, 3) - 0.5) * gapAt(t) * 1.7 + Math.sign(v.x) * (Math.abs(v.x) === 5 ? gapAt(t) / 2 : 0), -4 + life * 9, v.z], s: 0.13 * Math.sin(life * Math.PI) };
  });
  // Los dos reinos entran al rey cuando toca el cristal
  const drain = makeBits(root, 90, glowMat(0xffffff), (i, t) => {
    const u = ((t - TOUCH) / 0.7 + rnd(i, 1)) % 1;
    const on = during(t, TOUCH, BREAK + 0.05, 0.25);
    if (on <= 0 || t < TOUCH) return null;
    const s = i % 2 ? 1 : -1;
    const a = rnd(i, 2) * 6.28 + u * 3;
    return { p: [s * (0.55 + (1 - u) * 1.7) + Math.cos(a) * 0.25, 3 + u * 0.6 + Math.sin(a) * 0.35, -0.2 - u * 0.7], s: 0.12 * on * Math.sin(u * Math.PI) };
  });
  const abyss = new THREE.Mesh(new THREE.PlaneGeometry(70, 60).rotateX(-Math.PI / 2), glowMat(0x4a1a78));
  abyss.position.y = -7.5;
  root.add(abyss);
  // Una luz fija por toma: agregar o sacar luces obliga a recompilar los materiales
  const spark = new THREE.PointLight(0x9af0ff, 0, 24, 1.4);
  spark.position.set(0, 3.4, 1.2);
  const deep = new THREE.PointLight(0xc05cff, 0, 26, 1.2);
  deep.position.set(0, -2.5, 6);
  root.add(spark, deep);

  return {
    root,
    seek(t) {
      const gap = gapAt(t);
      mortal.position.x = gap;
      shadow.position.x = -gap;
      realms.mortal.uOrigin.value.x = -gap;
      realms.shadow.uOrigin.value.x = gap;
      core.pose(['Idle', t]);
      const over = ramp(t, TOUCH, BREAK - 0.2);
      const hurt = t < BREAK ? 0 : clamp(0.3 + (t - BREAK) * 0.5, 0, 0.56);
      setCoreState(core.group, {
        damage: hurt,
        mortal: t < BREAK ? lerp(0.5 + 0.12 * ramp(t, 5.2, 5.8), 1, over) : lerp(1, 0.12, ramp(t, BREAK, BREAK + 0.9)),
        shadow: t < BREAK ? lerp(0.5 + 0.12 * ramp(t, 6.8, 7.4), 1, over) : lerp(1, 0.12, ramp(t, BREAK, BREAK + 0.9)),
      });
      turret.pose(['Idle', t]);
      riderShift.clear();
      cast.pose(['Play', Math.min(t, END - 0.01), 1, false]);
      riders.forEach(({ s, from }, i) => riderShift.set(i, t >= from ? s * gap : 0));
      cubes.forEach((c) => moveCube(c, t));
      moveKing(t);
      [crack, dirt, glass, embers, drain].forEach((f) => f(t));
      abyss.visible = t > OPEN[0];
      spark.intensity = 7 + over * 24 * (t < BREAK ? 1 + Math.sin(t * 40) * 0.12 * over : 0) + 150 * Math.max(0, 1 - Math.abs(t - BREAK - 0.05) / 0.35) + 2;
      spark.color.set(t < BREAK ? 0x9af0ff : 0xe6b8ff);
      deep.intensity = ramp(t, OPEN[0], OPEN[1]) * 90;
    },
  };
}
