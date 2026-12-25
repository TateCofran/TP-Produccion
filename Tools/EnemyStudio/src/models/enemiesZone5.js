// Zona 5, La Grieta: lo que vive entre los dos reinos. Y el jefe final, partido entre ambos.
import { makeBipedClips } from '../enemies/animHelpers.js';
import { foot, makeKit, steps, wave } from '../enemies/enemyKit.js';
import { crack, rivets, tatter } from './relief/parts.js';

const PALETTE = {
  hex: [
    '#453e78', // 0: Caparazón
    '#29234e', // 1: Caparazón sombra
    '#6f68b4', // 2: Caparazón claro
    '#120e22', // 3: Vacío
    '#d6cff0', // 4: Carne pálida
    '#9a92c2', // 5: Pálida sombra
    '#59e6e0', // 6: Cristal cian
    '#e04bc8', // 7: Magenta
    '#7c2c7e', // 8: Magenta oscuro
    '#d8ac4c', // 9: Oro
    '#86672d', // 10: Oro viejo
    '#7d7a99', // 11: Piedra de la Grieta
    '#4f4c68', // 12: Piedra oscura
    '#f4f0ff', // 13: Blanco
    '#e9e2d2', // 14: Marfil (reino Mortal)
    '#b3aa98', // 15: Marfil sombra
    '#2f62b4', // 16: Azul real
    '#1d3c74', // 17: Azul oscuro
    '#1b1722', // 18: Obsidiana (reino Shadow)
    '#3d3450', // 19: Obsidiana clara
    '#a81f34', // 20: Carmesí
    '#5e1424', // 21: Carmesí oscuro
  ],
  kinds: 'leather leather leather - skin skin glow glow cloth metal metal stone stone bone metal metal cloth cloth stone stone cloth cloth',
};
const C = {
  SHELL: 0, SHELL_D: 1, SHELL_L: 2, VOID: 3, PALE: 4, PALE_D: 5, CYAN: 6, MAG: 7, MAG_D: 8, GOLD: 9, GOLD_D: 10, STONE: 11, STONE_D: 12, WHITE: 13,
  IVORY: 14, IVORY_D: 15, BLUE: 16, BLUE_D: 17, OBS: 18, OBS_L: 19, RED: 20, RED_D: 21,
};
const kitOf = (id, V) => makeKit(id, V, PALETTE);
const LR = [['L', 1], ['R', -1]];
const { sin, cos, max, PI } = Math;
/** Del generador común salen solo el reposo y el ataque: caminata, habilidad y muerte son propias de cada uno. */
const common = (options) => makeBipedClips(options).filter((c) => c.name === 'Idle' || c.name === 'Attack');
const HOME = { Arm_L: [0, 0, 8], Arm_R: [-12, 0, -8] }; // pose de reposo de los bípedos

// ============================================================================
// ACECHANTE: alto y flaco, sin cara, un solo ojo vertical y hojas en vez de manos
// ============================================================================
export function buildAcechante() {
  const k = kitOf('Acechante', 0.05);
  const { V } = k;
  const eye = k.glow('Eye', 0xff6ae4, 0xe020b8, 2.2);
  const edge = k.glow('Edge', 0x8ffcf6, 0x28d8d0, 1.8);
  for (const [side, s] of LR) {
    k.mesh(`LegMesh_${side}`, k.node(`Leg_${side}`, null, [s * 2, 14, 0]), (g) => {
      g.fillBox(0, 0, -1, 0, 0, 3, C.VOID).fillBox(0, 1, -2, 0, 6, -1, C.SHELL_D).fillBox(-1, 6, -2, 1, 8, 1, C.SHELL).fillBox(0, 9, -1, 0, 14, 0, C.SHELL_D).fillBox(0, 7, 2, 0, 9, 2, C.SHELL_L);
    }, { pivot: [0.5, 14, 0.5] });
  }
  const torso = k.node('Torso', null, [0, 14, 0]);
  k.mesh('TorsoMesh', torso, (g) => {
    g.fillBox(-2, 0, -1, 2, 2, 1, C.SHELL_D).fillBox(-1, 3, -1, 1, 5, 1, C.VOID).fillBox(-3, 6, -2, 3, 12, 2, C.SHELL).fillBox(-4, 11, -2, 4, 13, 1, C.SHELL_L);
    for (const y of [6, 8, 10]) g.fillBox(-3, y, 3, 3, y, 3, C.PALE_D).clearBox(0, y, 3, 0, y, 3);
    g.fillBox(0, 1, -3, 0, 12, -2, C.PALE_D);
    for (const y of [4, 7, 10]) g.fillBox(0, y, -5, 0, y + 1, -4, C.PALE);
    g.fillBox(-2, -5, -1, -1, 0, -1, C.MAG_D).fillBox(1, -7, -1, 2, 0, -1, C.MAG_D).fillBox(-1, -4, 1, 1, 0, 1, C.MAG_D);
  }, { relief: (g) => tatter(g, -4, 5, -14, -2, 3, 6, 3) });
  const head = k.node('Head', torso, [0, 14, 0.5]);
  k.mesh('HeadMesh', head, (g) => {
    g.fillBox(-2, 0, -2, 2, 9, 2, C.PALE).fillBox(-3, 3, -3, 3, 8, 1, C.PALE).fillBox(-2, 10, -4, 2, 11, 0, C.PALE_D).fillBox(-1, 11, -7, 1, 12, -3, C.PALE_D).clearBox(0, 2, 2, 0, 7, 2).fillBox(0, 2, 1, 0, 7, 1, C.VOID);
  });
  k.lit('StalkerEye', head, eye, (g) => g.fillBox(0, 0, 0, 0, 3, 0, 0), { at: [0, 3, 1.7], size: 0.95 });
  for (const [side, s] of LR) {
    const arm = k.node(`Arm_${side}`, torso, [s * 5, 12, 0]);
    k.mesh(`ArmMesh_${side}`, arm, (g) => {
      g.fillBox(-1, -1, -1, 1, 2, 1, C.SHELL_L).fillBox(0, -7, 0, 0, -2, 0, C.SHELL_D).fillBox(-1, -9, -1, 1, -7, 1, C.SHELL);
      g.fillBox(0, -12, 0, 0, -9, 2, C.SHELL_L).fillBox(0, -15, 2, 0, -11, 4, C.SHELL_L).fillBox(0, -17, 4, 0, -14, 6, C.PALE_D);
    }, { pivot: [0.5, 0.5, 0.5] });
    k.lit('BladeEdge', arm, edge, (g) => g.fillBox(0, 0, 0, 0, 1, 1, 0).fillBox(0, 2, 1, 0, 4, 1, 0).fillBox(0, -2, 2, 0, 0, 2, 0), { at: [0, -14.5, 4.4], size: 0.8 });
  }
  k.adopt(common({ torsoY: 14 * V, bobHeight: 0.07 }));
  // Acecho: zancadas larguísimas y silenciosas. El cuerpo baja y sube, la cabeza no se mueve; las hojas van plegadas como una mantis
  k.gait('Run', 0.95, (w) => {
    const [[l, lu], [r, ru]] = [foot(w, 48, 3.4, 0.52), foot(w + PI, 48, 3.4, 0.52)];
    const drop = -14 * (1 - cos((max(Math.abs(l) * (lu ? 0 : 1), Math.abs(r) * (ru ? 0 : 1)) * PI) / 180)) * 0.8 - 0.6;
    return {
      Torso: { p: [sin(w) * 0.8, drop, 0], r: [36, sin(w) * 10, 0] }, Head: { p: [-sin(w) * 0.5, -drop * 0.35, 0], r: [-36, -sin(w) * 10, 0] },
      Leg_L: { p: [0, drop + lu, 0], r: [l, 0, 0] }, Leg_R: { p: [0, drop + ru, 0], r: [r, 0, 0] },
      Arm_L: [-88 + sin(w) * 9, 0, 14], Arm_R: [-88 - sin(w) * 9, 0, -14],
    };
  });
  // Emboscada: se enrosca, queda quieto un instante y aparece adelante cruzando las dos hojas
  k.act('Ability', 1.35, [
    [0.3, { Torso: { p: [0, -4, -4], r: [50, 0, 0] }, Leg_L: { p: [0, -3, -3], r: [-38, 0, 4] }, Leg_R: { p: [0, -3, -3], r: [40, 0, -4] }, Head: [-46, 0, 0], Arm_L: [64, 0, 34], Arm_R: [64, 0, -34] }],
    [0.52, { Torso: { p: [0, -4.4, -5], r: [54, 0, 0] }, Leg_L: { p: [0, -3.2, -4], r: [-40, 0, 4] }, Leg_R: { p: [0, -3.2, -4], r: [42, 0, -4] }, Head: [-50, 0, 14], Arm_L: [72, 0, 36], Arm_R: [72, 0, -36] }],
    [0.64, { Torso: { p: [0, -2, 14], r: [30, 0, 0] }, Leg_L: { p: [0, -3, 14], r: [-46, 0, 0] }, Leg_R: { p: [0, -3, 14], r: [50, 0, 0] }, Head: [-26, 0, 0], Arm_L: [-104, 0, -30], Arm_R: [-104, 0, 30] }, 'hit'],
    [0.8, { Torso: { p: [0, -2.4, 15], r: [34, 0, 0] }, Arm_L: [-60, 0, -40], Arm_R: [-60, 0, 40] }], [0.95, { Torso: { p: [0, -2, 14], r: [26, 0, 0] }, Leg_L: { p: [0, -3, 14], r: [-46, 0, 0] }, Leg_R: { p: [0, -3, 14], r: [50, 0, 0] }, Arm_L: [-50, 0, -20], Arm_R: [-50, 0, 20] }],
  ], { release: 0.62, home: HOME });
  // Marioneta: un tirón lo estira hacia arriba y después se le cortan los hilos de a uno
  k.act('Death', 2.3, [
    [0.3, { Torso: { p: [0, 1.4, 0], r: [-8, 0, 0] }, Head: [-30, 0, 0], Arm_L: [-164, 0, 16], Arm_R: [-164, 0, -16], Leg_L: { p: [0, 1, 0], r: [0, 0, 3] }, Leg_R: { p: [0, 1, 0], r: [0, 0, -3] } }],
    [0.55, { Arm_L: [-166, 0, 14], Arm_R: [-166, 0, -14], Torso: { p: [0, 1.4, 0], r: [-8, 0, 0] } }], [0.8, { Arm_R: [16, 0, -4], Torso: { p: [-0.6, 0.6, 0], r: [-2, 0, 12] }, Head: [-26, 0, -12] }, 'hit'],
    [0.95, { Arm_R: [-10, 0, -4], Arm_L: [-166, 0, 14] }], [1.18, { Arm_L: [16, 0, 4], Torso: { p: [0, 0, 0], r: [6, 0, 0] }, Leg_L: { p: [0, 0, 0], r: [0, 0, 3] }, Leg_R: { p: [0, 0, 0], r: [0, 0, -3] } }, 'hit'],
    [1.5, { Torso: { p: [0, -10.6, 0], r: [10, 0, -4] }, Leg_L: { p: [0, -11.4, 0], r: [82, 0, 12] }, Leg_R: { p: [0, -11.4, 0], r: [82, 0, -12] }, Arm_L: [-20, 0, 12], Arm_R: [-20, 0, -12], Head: [-20, 0, 0] }, 'hit'],
    [1.65, { Head: [-20, 0, 6] }], [1.95, { Torso: { p: [0, -11, 1], r: [74, 0, -10] }, Arm_L: [-92, 0, 58], Arm_R: [-96, 0, -54], Head: [16, 20, 12] }, 'hit'], [2.1, { Torso: { p: [0, -10.6, 1], r: [70, 0, -10] } }], [2.3, { Torso: { p: [0, -11, 1], r: [74, 0, -10] } }],
  ], { home: HOME });
  return k.done(['Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R']);
}

// ============================================================================
// MEDUSA DEL VACÍO: flota, campana translúcida de caparazón y seis tentáculos
// ============================================================================
export function buildMedusaVacio() {
  const k = kitOf('MedusaVacio', 0.05);
  const core = k.glow('Core', 0x8ffcf6, 0x28d8d0, 2.1);
  const pink = k.glow('Pink', 0xff6ae4, 0xe020b8, 1.9);
  const body = k.node('Body', null, [0, 20, 0]);
  const bell = k.node('Bell', body, [0, 0, 0]);
  k.mesh('BellMesh', bell, (g) => {
    for (let x = -8; x <= 8; x++) for (let z = -8; z <= 8; z++) for (let y = 0; y <= 8; y++) {
      const d = Math.hypot(x, z, y * 1.05);
      if (d > 8.3 || d < 6.2) continue;
      const rib = Math.abs(Math.sin(Math.atan2(z, x) * 4)) < 0.28;
      g.set(x, y, z, y === 0 ? C.PALE : rib ? C.SHELL_L : y > 6 ? C.SHELL_D : C.SHELL);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      g.fillBox(Math.round(Math.cos(a) * 7), -2, Math.round(Math.sin(a) * 7), Math.round(Math.cos(a) * 7), 0, Math.round(Math.sin(a) * 7), C.PALE);
    }
  });
  k.lit('BellSpots', bell, pink, (g) => { for (const [x, y, z] of [[4, 6, 5], [-4, 6, 5], [0, 4, 8], [6, 3, -5], [-6, 3, -5], [7, 3, 3], [-7, 3, 3]]) g.set(x, y, z, 0); });
  k.lit('JellyCore', body, core, (g) => g.fillSphere(0, 0, 0, 2.2, 0), { pivot: [0.5, 0.5, 0.5], at: [0, 1.5, 0] });
  const tentacles = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const n = k.node(`Tentacle_${i}`, body, [Math.cos(a) * 4, 0, Math.sin(a) * 4]);
    n.rotation.y = -a;
    k.mesh(`TentacleMesh_${i}`, n, (g) => {
      const len = i % 2 ? 14 : 11;
      for (let y = 0; y < len; y++) g.fillBox(Math.round(Math.sin(y * 0.55) * 1.2), -y, 0, Math.round(Math.sin(y * 0.55) * 1.2) + (y < 5 ? 1 : 0), -y, y < 5 ? 1 : 0, y % 4 === 3 ? C.PALE : C.PALE_D);
      g.set(Math.round(Math.sin(len * 0.55) * 1.2), -len, 0, C.MAG);
    }, { pivot: [0.5, 0, 0.5] });
    tentacles.push([`Tentacle_${i}`, (a * 180) / Math.PI]);
  }
  /** f(i) => apertura de cada tentáculo: 0 cuelga, positivo se abre hacia afuera. */
  const hang = (f) => Object.fromEntries(tentacles.map(([n, deg], i) => { const [open, side = 0] = [f(i)].flat(); return [n, [side, -deg, open]]; }));
  const squeeze = (f) => ({ s: [1 - f * 0.16, 1 + f * 0.18, 1 - f * 0.16] });
  const DRIFT = { ...hang(() => 8) };
  k.gait('Idle', 2.4, (w) => ({ Body: { p: [0, sin(w) * 1.2, 0], r: [sin(w) * 3, 0, cos(w) * 3] }, Bell: squeeze(0.4 * sin(2 * w)), ...hang((i) => [8 + sin(w + i * 1.1) * 10, sin(w + i) * 5]) }));
  // Nada a chorros: se cierra de golpe, sale disparada y los tentáculos la siguen un momento después
  k.gait('Walk', 1.5, (w) => {
    const jet = max(0, sin(w)) ** 1.6; // empuje
    const glide = max(0, sin(w - 1.1)) ** 1.2;
    return { Body: { p: [sin(w * 1) * 0.4, glide * 4.4 - 1, glide * 2], r: [14 + glide * 16, 0, sin(w - 0.6) * 4] }, Bell: squeeze(jet * 1.7 - 0.5 + 0.5 * cos(w + 2.2)), JellyCore: { s: 1 + jet * 0.35 }, ...hang((i) => [26 - glide * 50 + sin(w - 1.4 - i * 0.3) * 8, sin(w * 1 + i) * 6]) };
  });
  k.act('Attack', 0.95, [
    [0.28, { Body: { p: [0, 3, -4], r: [30, 0, 0] }, Bell: squeeze(-0.8), ...hang(() => -26) }], [0.44, { Body: { p: [0, 0, 5], r: [-46, 0, 0] }, Bell: squeeze(1.2), ...hang(() => 44) }, 'hit'], [0.6, { Body: { p: [0, 0, 4], r: [-38, 0, 0] }, ...hang(() => 34) }], [0.95, { Body: { p: [0, 0, 0], r: [0, 0, 0] }, Bell: squeeze(0), ...DRIFT }],
  ], { home: DRIFT });
  // Carrusel: se cierra como un capullo, sube girando y abre todos los tentáculos en rueda
  k.act('Ability', 1.6, [
    [0.4, { Body: { p: [0, -3, 0], r: [0, -50, 0] }, Bell: squeeze(1.5), JellyCore: { s: 0.8 }, ...hang(() => -22) }], [0.52, { Body: { p: [0, -3.2, 0], r: [0, -56, 0] } }],
    [0.8, { Body: { p: [0, 6, 0], r: [0, 190, 0] }, Bell: squeeze(-1.5), JellyCore: { s: 1.9 }, ...hang(() => 86) }], [1.15, { Body: { p: [0, 6, 0], r: [0, 330, 0] }, Bell: squeeze(-1), JellyCore: { s: 1.5 }, ...hang(() => 72) }], [1.6, { Body: { p: [0, 0, 0], r: [0, 360, 0] } }],
  ], { release: 0.76, home: DRIFT });
  // Se desinfla y baja como un paracaídas, hamacándose, hasta quedar tendida
  k.act('Death', 2.8, [
    [0.2, { Body: { p: [0, 3, 0], r: [-12, 0, 0] }, Bell: { s: [1.2, 1.1, 1.2] }, JellyCore: { p: [0, 0, 0], s: 1.6 }, ...hang((i) => (i % 2 ? 60 : -20)) }],
    [0.7, { Body: { p: [4, -2, 0], r: [0, 20, 26] }, ...hang((i) => [-14, i * 4 - 10]) }], [1.2, { Body: { p: [-3.4, -5, 0], r: [0, 40, -22] }, Bell: { s: [1.1, 0.95, 1.1] }, JellyCore: { s: 0.9 } }], [1.65, { Body: { p: [2, -9, 0], r: [0, 55, 14] }, ...hang(() => 20) }],
    [2, { Body: { p: [0, -18.6, 0], r: [0, 60, 0] }, Bell: { s: [1.14, 0.8, 1.14] }, ...hang((i) => 84 - (i % 2) * 4) }], [2.5, { Bell: { s: [1.34, 0.3, 1.34] }, JellyCore: { p: [0, -1.2, 0], s: 0.6 } }],
  ], { home: DRIFT });
  return k.done(['Body', 'Bell', ...tentacles.map(([n]) => n)]);
}

// ============================================================================
// CENTINELA DE CRISTAL: bloques de piedra sueltos que el cristal mantiene en el aire
// ============================================================================
export function buildCentinelaCristal() {
  const k = kitOf('CentinelaCristal', 0.066);
  const { V } = k;
  const cyan = k.glow('Crystal', 0x8ffcf6, 0x28d8d0, 1.9);
  for (const [side, s] of LR) {
    const leg = k.node(`Leg_${side}`, null, [s * 3.5, 10, 0]);
    k.mesh(`LegMesh_${side}`, leg, (g) => {
      g.fillBox(-2, 0, -2, 2, 3, 3, C.STONE).fillBox(-2, 3, -2, 2, 3, 3, C.GOLD_D).fillBox(-2, 6, -2, 2, 10, 2, C.STONE_D);
    }, { pivot: [0.5, 10, 0.5] });
    k.lit(`KneeGem_${side}`, leg, cyan, (g) => g.fillBox(-1, 0, -1, 0, 1, 0, 0), { at: [0.5, -5.8, 0.5] });
  }
  const torso = k.node('Torso', null, [0, 11.5, 0]);
  k.mesh('TorsoMesh', torso, (g) => {
    g.fillBox(-3, 0, -2, 3, 2, 2, C.STONE_D).fillBox(-3, 2, -2, 3, 2, 3, C.GOLD);
    g.fillBox(-6, 7, -4, 6, 14, 4, C.STONE).fillBox(-5, 15, -3, 5, 15, 3, C.STONE_D).clearBox(-2, 8, 2, 2, 12, 4).fillBox(-2, 8, 2, 2, 12, 2, C.VOID);
    g.fillBox(-3, 7, 5, 3, 7, 5, C.GOLD).fillBox(-3, 13, 5, 3, 13, 5, C.GOLD).fillBoxSymX(3, 8, 5, 3, 12, 5, C.GOLD);
    for (const [x, h] of [[-5, 19], [-2, 21], [2, 20], [5, 18]]) g.fillBox(x, 13, -6, x, h, -5, C.CYAN).fillBox(x, 12, -6, x + (x < 0 ? 1 : -1), h - 3, -5, C.CYAN);
  }, { relief(g) { crack(g, [[-11, 27, 9], [-8, 23, 9], [-10, 18, 9], [-7, 15, 9]], C.CYAN); crack(g, [[12, 28, 9], [9, 24, 9], [11, 19, 9]], C.CYAN); rivets(g, [[5, 29]], 9, C.GOLD); } });
  k.lit('SentinelCore', torso, cyan, (g) => g.fillBox(-1, -1, 0, 1, 1, 0, 0).set(0, 2, 0, 0).set(0, -2, 0, 0), { pivot: [0.5, 0.5, 0.5], at: [0, 10.5, 3.6] });
  k.lit('WaistGem', torso, cyan, (g) => g.fillBox(-1, 0, -1, 0, 2, 0, 0), { at: [0.5, 3.5, 0.5] });
  const head = k.node('Head', torso, [0, 18, 1]);
  k.mesh('HeadMesh', head, (g) => {
    g.fillBox(-3, 0, -3, 3, 5, 3, C.STONE).fillBox(-3, 4, 4, 3, 5, 4, C.GOLD).fillBox(0, 0, 4, 0, 3, 4, C.GOLD).fillBox(-2, 2, 3, 2, 3, 3, C.VOID).fillBox(-1, 6, -2, 1, 7, 2, C.STONE_D);
  });
  k.lit('SentinelEyes', head, cyan, (g) => g.fillBox(-2, 0, 0, -1, 0, 0, 0).fillBox(1, 0, 0, 2, 0, 0, 0), { at: [0, 2.3, 3.8] });
  for (const [side, s] of LR) {
    const arm = k.node(`Arm_${side}`, torso, [s * 9.5, 13, 0]);
    k.mesh(`ArmMesh_${side}`, arm, (g) => {
      g.fillBox(-2, -2, -3, 2, 3, 3, C.STONE).fillBox(-2, 3, -3, 2, 3, 3, C.GOLD).fillBox(-3, -13, -3, 3, -7, 3, C.STONE_D).fillBox(-3, -8, -3, 3, -7, 3, C.STONE).fillBox(-2, -13, 4, 2, -10, 4, C.STONE);
      g.fillBox(s, 4, -1, s, 7, 0, C.CYAN).set(s * 2, 4, 1, C.CYAN);
    }, { pivot: [0.5, 0.5, 0.5] });
    k.lit(`ElbowGem_${side}`, arm, cyan, (g) => g.fillBox(-1, 0, -1, 0, 2, 0, 0), { at: [0.5, -6, 0.5] });
  }
  k.adopt(common({ torsoY: 11.5 * V, bobHeight: 0.09, heavy: true }));
  // No tiene articulaciones: cada bloque se levanta derecho, viaja y cae. El resto lo sigue con demora
  k.gait('Walk', 1.6, (w) => {
    const leg = (at) => { const [a, u] = foot(w + at, 4, 4.4, 0.62); return { p: [0, u, -a], r: [0, 0, 0] }; };
    const land = max(0, cos(2 * w)) ** 8;
    const lag = (a) => sin(w - a);
    return {
      Torso: { p: [lag(0.4) * 0.8, 0.8 - land * 1.6, 0], r: [3, -lag(0.2) * 7, 0] }, Head: { p: [0, land * 1.2 + 0.3, 0], r: [0, lag(0.5) * 9, 0] }, Leg_L: leg(0), Leg_R: leg(PI),
      Arm_L: { p: [0.6, sin(2 * w - 1) * 1.1, lag(0.7) * 4], r: [0, 0, 3] }, Arm_R: { p: [-0.6, sin(2 * w - 1) * 1.1, -lag(0.7) * 4], r: [0, 0, -3] }, SentinelCore: { s: 1 + land * 0.35 },
    };
  });
  // Muralla: los bloques se juntan y traban hasta ser una pared, y el cristal late
  k.act('Ability', 1.8, [
    [0.3, { Torso: { p: [0, 2, 0], r: [0, 0, 0] }, Head: { p: [0, 2, 0] }, Arm_L: { p: [5, 1, 0], r: [0, 0, 0] }, Arm_R: { p: [-5, 1, 0], r: [0, 0, 0] }, Leg_L: { p: [1.6, 0, 0] }, Leg_R: { p: [-1.6, 0, 0] } }],
    [0.52, { Arm_L: { p: [3, -1, 11], r: [0, 0, 0] }, Arm_R: { p: [-3, -1, 11], r: [0, 0, 0] } }],
    [0.7, { Torso: { p: [0, -3.4, 0], r: [0, 0, 0] }, Head: { p: [0, -2.4, 0] }, Arm_L: { p: [-5.9, -4.6, 10], r: [0, 0, 0] }, Arm_R: { p: [5.9, -4.6, 10], r: [0, 0, 0] }, Leg_L: { p: [-0.8, 0, 0] }, Leg_R: { p: [0.8, 0, 0] }, SentinelCore: { s: 1 } }, 'hit'],
    [0.85, { SentinelCore: { s: 1.8 } }], [1.05, { SentinelCore: { s: 1.1 } }], [1.2, { SentinelCore: { s: 1.6 }, Torso: { p: [0, -3.4, 0], r: [0, 0, 0] }, Head: { p: [0, -2.4, 0] }, Arm_L: { p: [-5.9, -4.6, 10], r: [0, 0, 0] }, Arm_R: { p: [5.9, -4.6, 10], r: [0, 0, 0] }, Leg_L: { p: [-0.8, 0, 0] }, Leg_R: { p: [0.8, 0, 0] } }],
  ], { release: 0.7, home: HOME });
  // El cristal se corta y los bloques caen de a uno, cada cual por su peso
  k.act('Death', 2.6, [
    [0.15, { SentinelCore: { p: [0, 0, 0], s: 1.7 } }], [0.25, { SentinelCore: { s: 0.7 } }], [0.35, { SentinelCore: { p: [0, 0, 0], s: 1.4 } }], [0.5, { SentinelCore: { p: [0, 0, -3], s: 0.7 } }],
    [0.42, { Arm_L: { p: [0, 0, 0], r: [0, 0, 4] } }], [0.72, { Arm_L: { p: [1, -11.5, 0], r: [0, 0, 0] } }, 'hit'], [1.05, { Arm_L: { p: [4, -21, 0], r: [0, 0, 84] } }, 'hit'],
    [0.65, { Arm_R: { p: [0, 0, 0], r: [0, 0, -4] } }], [0.95, { Arm_R: { p: [-1, -11.5, 1], r: [0, 0, 0] } }, 'hit'],
    [1.15, { Torso: { p: [0, 0, 0], r: [0, 0, 0] }, Leg_L: { p: [0, 0, 0], r: [0, 0, 0] }, Leg_R: { p: [0, 0, 0], r: [0, 0, 0] }, Arm_L: { p: [4, -21, 0], r: [0, 0, 84] }, Arm_R: { p: [-1, -11.5, 1], r: [0, 0, 0] }, Head: { p: [0, 0, 0], r: [0, 0, 0] } }],
    [1.5, { Torso: { p: [0, -11.3, 0], r: [0, 8, 0] }, Leg_L: { p: [3, -7.6, 3], r: [0, 0, 80] }, Leg_R: { p: [-3, -7.6, 4], r: [0, 0, -80] }, Arm_L: { p: [4, -9.7, 0], r: [0, 0, 84] }, Arm_R: { p: [-2, -0.2, 1], r: [0, 0, 0] }, Head: { p: [0, 1.6, 0], r: [0, 0, 0] } }, 'hit'],
    [1.72, { Head: { p: [0, -2.8, 0], r: [0, 0, 6] } }, 'hit'], [2.15, { Head: { p: [3, -10, 13], r: [150, 20, 0] } }, 'hit'], [2.3, { Head: { p: [3, -9.6, 14], r: [172, 20, 0] } }], [2.5, { Head: { p: [3, -9.8, 14.4], r: [180, 20, 0] } }],
  ], { home: HOME });
  return k.done(['Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R']);
}

// ============================================================================
// HERALDO DE LA GRIETA (mini-jefe): túnica, máscara partida y tres anillos
// ============================================================================
export function buildHeraldoGrieta() {
  const k = kitOf('HeraldoGrieta', 0.058);
  const { V } = k;
  const cyan = k.glow('Cyan', 0x8ffcf6, 0x28d8d0, 2);
  const pink = k.glow('Pink', 0xff6ae4, 0xe020b8, 2);
  const torso = k.node('Torso', null, [0, 13, 0]);
  k.mesh('RobeMesh', torso, (g) => {
    for (let y = -12; y <= 0; y++) { const w = 4 + Math.round(-y * 0.32); g.fillBox(-w, y, -w + 1, w, y, w - 1, C.SHELL_D); }
    for (let y = -12; y <= 0; y++) { const w = 3 + Math.round(-y * 0.32); g.fillBox(-1, y, w + 1, 1, y, w + 1, C.PALE_D); }
    g.fillBox(-4, 1, -3, 4, 12, 3, C.SHELL).fillBox(-5, 9, -4, 5, 13, 3, C.SHELL_L).fillBox(-1, 1, 4, 1, 12, 4, C.PALE_D).fillBox(-4, 1, 3, 4, 2, 4, C.GOLD);
    g.fillBox(-6, 12, -5, 6, 14, 2, C.SHELL_D).fillBox(-6, 14, -5, 6, 14, 2, C.GOLD);
    g.fillBoxSymX(4, 15, -5, 6, 19, -4, C.SHELL_D).fillBoxSymX(5, 20, -5, 6, 22, -5, C.GOLD);
  }, { relief(g) { tatter(g, -16, 17, -24, -16, 17, 6, 11); for (const y of [4, 10, 16, 22]) g.fillBox(0, y, 10, 1, y + 1, 10, y % 4 ? C.MAG : C.CYAN); } });
  const head = k.node('Head', torso, [0, 14, 0]);
  k.mesh('MaskMesh', head, (g) => {
    g.fillBox(-4, 0, -4, 4, 9, 3, C.SHELL_D).fillBox(-3, 10, -4, 3, 11, 1, C.SHELL_D).clearBox(-3, 1, 3, 3, 8, 3);
    g.fillBox(0, 0, 3, 3, 8, 4, C.WHITE).fillBox(-3, 0, 3, -1, 8, 4, C.OBS).fillBox(1, 5, 4, 2, 6, 4, C.VOID).fillBox(-2, 5, 4, -2, 6, 4, C.VOID).fillBox(0, 0, 4, 0, 9, 4, C.GOLD);
    g.fillBox(-1, 12, -2, 1, 13, -1, C.GOLD);
  });
  k.lit('MaskEye_L', head, cyan, (g) => g.fillBox(0, 0, 0, 1, 1, 0, 0), { pivot: [1, 0, 0], at: [2, 5, 4.4], size: 0.9 });
  k.lit('MaskEye_R', head, pink, (g) => g.fillBox(0, 0, 0, 1, 1, 0, 0), { pivot: [1, 0, 0], at: [-1.6, 5, 4.4], size: 0.9 });
  for (const [side, s] of LR) {
    const arm = k.node(`Arm_${side}`, torso, [s * 7, 11, 0]);
    k.mesh(`ArmMesh_${side}`, arm, (g) => {
      g.fillBox(-1, -2, -2, 1, 2, 2, C.SHELL_L).fillBox(-2, -7, -2, 2, -3, 2, C.SHELL).fillBox(-2, -9, -3, 2, -7, 3, C.SHELL_D).fillBox(-2, -9, -3, 2, -9, 3, C.GOLD).fillBox(-1, -11, -1, 1, -10, 1, C.PALE);
    }, { pivot: [0.5, 0.5, 0.5] });
    if (s < 0) {
      const w = k.node('WeaponSocket_R', arm, [0, -10.5, 1.5]);
      w.rotation.x = 0.21;
      k.mesh('StaffMesh', w, (g) => {
        g.fillBox(0, -12, 0, 0, 14, 0, C.GOLD_D).fillBox(-1, 14, -1, 1, 15, 1, C.GOLD);
        for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; if (i !== 4) g.set(Math.round(Math.cos(a) * 4), 20 + Math.round(Math.sin(a) * 4), 0, Math.cos(a) > 0 ? C.WHITE : C.OBS_L); }
      }, { pivot: [0.5, 0.5, 0.5] });
      k.lit('StaffOrb', w, pink, (g) => g.fillSphere(0, 0, 0, 1.4, 0), { pivot: [0.5, 0.5, 0.5], at: [0, 20, 0] });
    }
  }
  const rings = [['Ring_0', 9, 4, cyan, 0], ['Ring_1', 11, 8, pink, 18], ['Ring_2', 8, 21, cyan, -14]];
  for (const [name, r, y, mat] of rings) {
    const n = k.node(name, torso, [0, y, 0]);
    k.lit(`${name}Mesh`, n, mat, (g) => { for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; if (i % 18 > 3) g.set(Math.round(Math.cos(a) * r * 1.6), 0, Math.round(Math.sin(a) * r * 1.6), 0); } }, { pivot: [0.5, 0.5, 0.5], size: 0.62 });
  }
  k.adopt(common({ torsoY: 13 * V, bobHeight: 0.09, hasLegs: false }));
  const TILT = rings.map((r) => r[4]);
  const orbit = (a, extra = {}) => Object.fromEntries(rings.map(([n], i) => [n, { r: [TILT[i], a * (i % 2 ? -1 : 1), TILT[i] * 0.5], ...extra }]));
  // Peregrino: avanza en el aire apoyando el báculo, que queda clavado mientras lo pasa
  k.gait('Walk', 1.9, (w) => {
    const [a, u] = foot(w, 26, 1, 0.6);
    const lean = 9 + sin(w + 0.6) * 4;
    const arm = -34 + a - u * 16;
    return {
      Torso: { p: [sin(w) * 0.8, 1.6 + sin(w + 0.6) * 1.3, 0], r: [lean, sin(w) * 7, sin(w) * 3] }, Head: [-lean * 0.8, -sin(w) * 6, sin(w - 0.6) * 5],
      Arm_R: [arm, 0, -12], WeaponSocket_R: [-arm - lean - u * 12, 0, 6], Arm_L: [-38 + sin(w - 0.8) * 8, 0, 26 + sin(w) * 5], ...orbit((w / PI) * 180),
    };
  });
  // Abre un portal: los anillos se paran delante de él, uno dentro de otro, y empuja con las dos manos
  const gate = (z, spin) => Object.fromEntries(rings.map(([n, , y], i) => [n, { p: [0, 11 - y, z], r: [90, 0, spin * (i % 2 ? -1 : 1)] }]));
  k.act('Ability', 1.9, [
    [0.45, { Torso: { p: [0, 5, -2], r: [-14, 0, 0] }, Head: [-14, 0, 0], Arm_L: [-130, 0, 50], Arm_R: [-120, 0, -46], WeaponSocket_R: [100, 0, 0], ...gate(8, 90) }],
    [0.75, { Torso: { p: [0, 6, -3], r: [-18, 0, 0] }, Arm_L: [-110, 0, 40], Arm_R: [-110, 0, -36], ...gate(9, 200) }],
    [0.95, { Torso: { p: [0, 3, 2], r: [16, 0, 0] }, Head: [-14, 0, 0], Arm_L: [-94, 0, 6], Arm_R: [-94, 0, -6], WeaponSocket_R: [80, 0, 0], ...gate(15, 300) }, 'hit'],
    [1.25, { Torso: { p: [0, 3, 2], r: [14, 0, 0] }, ...gate(15, 400) }],
  ], { release: 0.93, home: { ...HOME, WeaponSocket_R: [12, 0, 0], ...orbit(0) } });
  // La Grieta lo reclama: los anillos caen al piso, se abren como un pozo y lo tragan con el báculo en alto
  const DEPTH = 54;
  const pit = (down, spin, s) => Object.fromEntries(rings.map(([n, , y], i) => [n, { p: [0, -12.6 - y + i * 0.25 + down, 0], r: [0, spin * (i % 2 ? -1 : 1), 0], s: s * [1.35, 1.25, 1.2][i] }]));
  k.act('Death', 3, [
    [0.25, { Torso: { p: [0, 2, -1], r: [-14, 0, 6] }, Head: [-20, 0, 10], Arm_L: [-70, 0, 40], Arm_R: [-50, 0, -30], WeaponSocket_R: [30, 0, 0] }],
    [0.7, { Torso: { p: [0, 0.6, 0], r: [0, 0, 0] }, Head: [30, 0, 0], ...pit(-0.6, 120, 1), Arm_L: [-40, 0, 30], Arm_R: [-70, 0, -16] }, 'hit'],
    [1.05, { Torso: { p: [0, 0, 0], r: [0, 0, 0] }, Head: [10, 0, 0], ...pit(0, 220, 1), Arm_L: [-150, 0, 20], Arm_R: [-168, 0, -8], WeaponSocket_R: [170, 0, 0] }],
    [1.4, { Torso: { p: [0, -9, 0], r: [0, 30, 4] }, Head: [-26, 0, 0], ...pit(9, 340, 1) }], [1.7, { Torso: { p: [0, -13, 0], r: [0, 60, -4] }, ...pit(13, 440, 1) }],
    [2.4, { Torso: { p: [0, -DEPTH, 0], r: [0, 160, 0] }, ...pit(DEPTH, 640, 1), Arm_L: [-172, 0, 10], Arm_R: [-172, 0, -8] }, 'hit'], [2.6, { Torso: { p: [0, -DEPTH, 0], r: [0, 160, 0] }, ...pit(DEPTH, 760, 1) }], [2.95, pit(DEPTH, 1000, 0.01)],
  ], { home: { ...HOME, WeaponSocket_R: [12, 0, 0], ...orbit(0) } });
  return k.done(['Torso', 'Head', 'Arm_L', 'Arm_R', 'Ring_0', 'Ring_1', 'Ring_2']);
}

// ============================================================================
// DEVORADOR (jefe de la Zona 5): gusano de la Grieta con boca de cuatro pétalos
// ============================================================================
export function buildDevorador() {
  const k = kitOf('Devorador', 0.08);
  const cyan = k.glow('Cyan', 0x8ffcf6, 0x28d8d0, 1.9);
  const pink = k.glow('Pink', 0xff6ae4, 0xe020b8, 2.2);
  const SEGS = 6;
  const names = [];
  for (let i = 1; i <= SEGS; i++) {
    const r = 6.6 - i * 0.72;
    const seg = k.node(`Seg_${i}`, null, [0, r, -2 - i * 7.2]);
    names.push(`Seg_${i}`);
    k.mesh(`SegMesh_${i}`, seg, (g) => {
      for (let z = -4; z <= 3; z++) {
        const rr = r - (z === -4 ? 1.4 : z === 3 ? 0.9 : 0);
        for (let x = -8; x <= 8; x++) for (let y = -8; y <= 8; y++) {
          if (Math.hypot(x, y) > rr) continue;
          g.set(x, y, z, y < -rr * 0.45 ? C.PALE_D : z >= 2 ? C.SHELL_L : z <= -3 ? C.SHELL_D : C.SHELL);
        }
      }
      const top = Math.floor(r);
      g.fillBox(0, top, -2, 0, top + 3, 0, C.PALE).fillBox(0, top + 4, -3, 0, top + 4, -2, C.WHITE);
      for (const s of [1, -1]) {
        g.fillBox(s * (top - 1), -2, 0, s * (top + 2), -1, 1, C.SHELL_L).fillBox(s * (top + 2), -Math.floor(r), 0, s * (top + 2), -2, 1, C.PALE_D);
      }
    }, { pivot: [0.5, 0.5, 0.5], relief: (g) => { const n = Math.floor(r * 2); for (const s of [1, -1]) crack(g, [[s * n, 3, 4], [s * n, 0, 0], [s * n, 3, -5]], C.CYAN); } });
    k.lit(`SegSpots_${i}`, seg, i % 2 ? pink : cyan, (g) => { for (const s of [1, -1]) g.fillBox(s * Math.floor(r), 1, -1, s * Math.floor(r), 2, 0, 0); }, { pivot: [0.5, 0.5, 0.5], size: 1.03 });
  }
  // Cabeza erguida
  const neck = k.node('Neck', null, [0, 8, -1]);
  k.mesh('NeckMesh', neck, (g) => {
    for (let z = -5; z <= 6; z++) for (let x = -7; x <= 7; x++) for (let y = -7; y <= 7; y++) if (Math.hypot(x, y) <= 6.6) g.set(x, y, z, y < -3 ? C.PALE_D : z % 4 === 0 ? C.SHELL_L : C.SHELL);
    for (const z of [-3, 1, 5]) g.fillBox(0, 7, z, 0, 10, z + 1, C.PALE);
  }, { pivot: [0.5, 0.5, 0.5] });
  const head = k.node('Head', neck, [0, 1, 7]);
  k.mesh('HeadMesh', head, (g) => {
    for (let z = 0; z <= 7; z++) for (let x = -9; x <= 9; x++) for (let y = -9; y <= 9; y++) {
      const d = Math.hypot(x, y);
      if (d <= 7.6 && !(z > 3 && d < 5)) g.set(x, y, z, z > 3 && d < 6 ? C.MAG_D : z === 7 ? C.PALE : z < 2 ? C.SHELL_L : C.SHELL_D);
    }
    g.fillBox(-4, -4, 3, 4, 4, 3, C.VOID);
    // Corona de púas
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; const [x, y] = [Math.cos(a), Math.sin(a)]; if (y < -0.5) continue; for (let j = 0; j < 5; j++) g.set(Math.round(x * (8 + j)), Math.round(y * (8 + j)), 1 - Math.floor(j / 2), j > 2 ? C.WHITE : C.PALE_D); }
  }, { pivot: [0.5, 0.5, 0.5] });
  k.lit('DevourerEyes', head, cyan, (g) => { for (const s of [1, -1]) g.fillBox(s * 6, 3, 6, s * 7, 4, 6, 0).fillBox(s * 7, 0, 5, s * 7, 1, 6, 0).fillBox(s * 4, 6, 6, s * 5, 6, 6, 0); }, { pivot: [0.5, 0.5, 0.5], size: 1.06 });
  k.lit('Maw', head, pink, (g) => g.fillSphere(0, 0, 0, 2.6, 0), { pivot: [0.5, 0.5, 0.5], at: [0, 0, 5] });
  // Pétalos: cada uno se abre girando sobre su base
  const petals = [['Jaw_U', 0], ['Jaw_L', 90], ['Jaw_D', 180], ['Jaw_R', 270]];
  for (const [name, deg] of petals) {
    const spin = k.node(`${name}Base`, head, [0, 0, 7.5]);
    spin.rotation.z = (-deg * Math.PI) / 180;
    const jaw = k.node(name, spin, [0, 5.5, 0]);
    k.mesh(`${name}Mesh`, jaw, (g) => {
      for (let z = 0; z <= 9; z++) { const w = Math.round(4 - z * 0.42); g.fillBox(-w, 0, z, w, 1, z, z > 7 ? C.PALE : C.SHELL).fillBox(-Math.max(0, w - 1), -1, z, Math.max(0, w - 1), -1, z, C.MAG); }
      g.fillBox(0, 2, 0, 0, 2, 7, C.SHELL_L);
      for (const z of [2, 5, 8]) { const w = Math.round(4 - z * 0.42); g.fillBox(w, -3, z, w, -1, z, C.WHITE).fillBox(-w, -3, z, -w, -1, z, C.WHITE); }
    }, { pivot: [0.5, 0.5, 0] });
  }
  // Los pétalos cierran hacia adentro (ángulo positivo) y se abren hacia afuera (negativo)
  const jaws = (...v) => Object.fromEntries(petals.map(([n], i) => [n, [v[i % v.length], 0, 0]]));
  const body = (f) => Object.fromEntries(names.map((n, i) => [n, f(i)]));
  const REST_WORM = { Neck: { p: [0, 3, 0], r: [-22, 0, 0] }, Head: [26, 0, 0], ...jaws(24) };
  k.gait('Idle', 2.8, (w) => ({
    Neck: { p: [sin(w), 3 + sin(2 * w) * 0.6, 0], r: [-22 - cos(2 * w) * 2, sin(w) * 9, 0] }, Head: [26 + sin(2 * w) * 3, sin(w - 0.6) * 7, 0], ...jaws(18 + sin(2 * w) * 10, 18 + sin(2 * w + 1) * 10),
    ...body((i) => ({ p: [sin(w - i * 0.9) * (0.8 + i * 0.2), 0, 0], r: [0, cos(w - i * 0.9) * 5, 0] })),
  }));
  // Oruga gigante: una joroba nace en la cola, recorre el cuerpo y empuja la cabeza hacia adelante
  k.gait('Walk', 1.7, (w) => {
    const hump = (i) => max(0, sin(w + i * 0.95)) ** 1.5;
    const rise = (i) => (hump(i + 0.5) - hump(i - 0.5)) * 34;
    const push = sin(w - 0.9);
    return {
      Neck: { p: [0, 2 + hump(-0.4) * 4, push * 2.4], r: [-14 - push * 12, sin(w) * 4, 0] }, Head: [16 + push * 12, -sin(w) * 4, 0], ...jaws(20 - max(0, push) * 34, 20 - max(0, push) * 26),
      ...body((i) => ({ p: [sin(w + i) * 0.6, hump(i) * 5.4, cos(w + i * 0.95) * 1.1], r: [rise(i), 0, 0] })),
    };
  });
  k.act('Attack', 1.3, [
    [0.42, { Neck: { p: [0, 9, -4], r: [-52, 0, 0] }, Head: [44, 0, 0], ...jaws(-58), Seg_1: { p: [0, 2, 0], r: [-14, 0, 0] } }], [0.62, { Neck: { p: [0, 5, 8], r: [12, 0, 0] }, Head: [0, 0, 0], ...jaws(-46), Seg_1: { p: [0, 0, 3], r: [0, 0, 0] } }, 'hit'],
    [0.7, jaws(32), 'hit'], [0.85, { Neck: { p: [0, 5, 7], r: [9, 0, 6] }, Head: [2, 0, 0] }], [1.3, { ...REST_WORM, Seg_1: { p: [0, 0, 0], r: [0, 0, 0] } }],
  ], { home: REST_WORM });
  // Aspira: se yergue, la boca se abre del todo, barre de lado a lado y el cuerpo entero tira hacia atrás
  k.act('Ability', 2.2, [
    [0.45, { Neck: { p: [0, 0, -3], r: [6, 0, 0] }, Head: [12, 0, 0], ...jaws(34), ...body((i) => ({ p: [0, i % 2 ? 1.6 : 0, 2.2 + i * 0.5], r: [i % 2 ? 8 : -8, 0, 0] })) }],
    [0.9, { Neck: { p: [0, 10, 0], r: [-40, 0, 0] }, Head: [32, 0, 0], ...jaws(-78), Maw: { s: 1.7 }, ...body((i) => ({ p: [0, i < 2 ? 3 - i * 1.5 : 0, -1], r: [i < 2 ? -20 + i * 8 : 0, 0, 0] })) }, 'hit'],
    [1.2, { Neck: { p: [3, 10, 1], r: [-36, 24, 4] }, ...jaws(-70, -82), Maw: { s: 2 } }], [1.6, { Neck: { p: [-3, 10, 1], r: [-36, -24, -4] }, Head: [30, 0, 0], ...jaws(-82, -70), Maw: { s: 1.7 }, ...body((i) => ({ p: [0, i < 2 ? 3 - i * 1.5 : 0, -1], r: [i < 2 ? -20 + i * 8 : 0, 0, 0] })) }],
    [1.8, { ...jaws(36), Maw: { s: 1 }, Neck: { p: [0, 6, 0], r: [-28, 0, 0] } }, 'hit'],
  ], { release: 0.88, home: REST_WORM });
  // Se retuerce, cae de costado y los segmentos se sueltan uno a uno, de la cabeza a la cola
  k.act('Death', 3.4, [
    [0.35, { Neck: { p: [0, 13, -3], r: [-66, 12, 0] }, Head: [20, 0, 0], ...jaws(-84), Maw: { p: [0, 0, 0], s: 1.8 } }],
    [0.7, { Neck: { p: [6, 11, -2], r: [-52, 40, 16] }, ...jaws(-40, -84), ...body((i) => ({ p: [sin(i * 1.4) * 4, 0, 0], r: [0, cos(i * 1.4) * 20, 0] })) }], [1.05, { Neck: { p: [-6, 12, -2], r: [-56, -40, -16] }, Head: [6, 0, 0], ...jaws(-84, -40), ...body((i) => ({ p: [-sin(i * 1.4) * 4, 0, 0], r: [0, -cos(i * 1.4) * 20, 0] })) }],
    [1.5, { Neck: { p: [7, 2.6, 3], r: [4, 18, 58] }, Head: [-4, 10, 0], ...jaws(-20, -64), Maw: { p: [0, 0, 0], s: 1.2 } }, 'hit'], [1.62, { Neck: { p: [7, 4, 3], r: [0, 18, 62] } }], [1.8, { Neck: { p: [7.4, 2.6, 3], r: [4, 18, 66] }, ...jaws(-34, -70) }, 'hit'],
    ...names.flatMap((n, i) => { const s = i % 2 ? 1 : -1; const t = 1.5 + i * 0.17; return [[t, { [n]: { p: [-sin(i * 1.4) * 2, 1.4, 0], r: [0, 0, 0] } }], [t + 0.3, { [n]: { p: [s * (2.5 + i * 0.5), 1.4, -i * 0.7], r: [6 * s, s * 26, s * -62] } }, 'hit'], [t + 0.5, { [n]: { p: [s * (3 + i * 0.5), 1.4, -i * 0.7], r: [6 * s, s * 30, s * -74] } }]]; }),
    [2.4, { Maw: { p: [0, 0, 0], s: 1 }, ...jaws(-40, -66) }], [3, { Maw: { p: [0, 0, -5], s: 0.8 }, ...jaws(-14, -50) }],
  ], { home: REST_WORM });
  return k.done(['Neck', 'Head', ...petals.map(([n]) => n), ...names]);
}

// ============================================================================
// REY ESCINDIDO (jefe final): el rey que partió el mundo. Media armadura de cada reino, unidas por la grieta
// ============================================================================
export const buildReyEscindido = () => buildRey(false);
/** El mismo rey antes de romperse: una sola armadura, sin grieta ni armas. Solo aparece en la intro. */
export const buildReyEntero = () => buildRey(true);

function buildRey(whole) {
  const k = kitOf(whole ? 'ReyEntero' : 'ReyEscindido', 0.072);
  const blue = k.glow('Mortal', 0x9fdcff, 0x3aa8ff, 2);
  const red = k.glow('Shadow', 0xff5a78, 0xf0143c, 2.1);
  const seam = k.glow('Seam', 0xffffff, 0xf0b8ff, 2.2);
  const torso = k.node('Torso', null, [0, 18, 0]);
  const T = { // mismos huecos, dos reinos
    1: { main: C.IVORY, dark: C.IVORY_D, trim: C.GOLD, cloth: C.BLUE, clothD: C.BLUE_D, skin: C.PALE, glow: blue },
    '-1': { main: C.OBS, dark: C.OBS_L, trim: C.GOLD_D, cloth: C.RED, clothD: C.RED_D, skin: C.PALE_D, glow: red },
  };
  if (whole) T[1] = T['-1'] = { ...T[1], cloth: C.MAG_D, clothD: C.SHELL, glow: k.glow('Whole', 0xfff0c0, 0xffd76a, 1.8) }; // azul y carmesí todavía mezclados
  for (const [side, s] of LR) {
    const t = T[s];
    const mortal = whole || s > 0;
    const half = k.node(`Half_${side}`, torso, [s * 0.5, 0, 0]);
    const bx = (g, x0, y0, z0, x1, y1, z1, c) => g.fillBox(s * x0, y0, z0, s * x1, y1, z1, c);
    k.mesh(`BodyMesh_${side}`, half, (g) => {
      // Faldón que no llega al piso: flota
      for (let y = -15; y <= 0; y++) { const w = 4 + Math.round(-y * 0.3); bx(g, 1, y, -w + 1, w, y, w - 1, t.cloth); bx(g, w - 1, y, w - 2, w, y, w - 1, t.trim); }
      for (let y = -13; y <= 0; y++) { const w = 4 + Math.round(-y * 0.3); bx(g, 1, y, w, 2, y, w, t.main); }
      bx(g, 1, 0, -4, 5, 2, 4, t.trim); bx(g, 1, 3, -3, 4, 6, 3, t.dark); bx(g, 1, 7, -4, 6, 15, 4, t.main); bx(g, 1, 8, 5, 5, 14, 5, t.main);
      bx(g, 1, 7, 5, 6, 7, 5, t.trim); bx(g, 5, 8, 5, 6, 14, 5, t.trim); bx(g, 1, 15, 5, 4, 15, 5, t.trim); bx(g, 1, 16, -3, 4, 17, 3, t.trim);
      bx(g, 1, 10, 6, 2, 12, 6, t.trim);
      // Capa
      for (let y = -16; y <= 15; y++) { const z = -5 - Math.round((15 - y) * 0.12); bx(g, 1, y, z, 6 + Math.round((15 - y) * 0.12), y, z, t.clothD); }
      bx(g, 1, 14, -6, 7, 16, -5, t.trim);
    }, {
      relief(g) {
        const [a, b] = s > 0 ? [1, 22] : [-21, 0];
        if (!mortal) { tatter(g, a, b, -32, -20, -8, 11, 7); crack(g, [[-4, 28, 11], [-7, 24, 11], [-5, 20, 11], [-9, 17, 11]], C.RED); }
        else for (const y of [-6, -14, -22]) g.fillBox(s > 0 ? 4 : -8, y, -14, s > 0 ? 9 : -3, y, -8, C.GOLD);
      },
    });
    k.lit(`Heart_${side}`, half, t.glow, (g) => g.fillBox(s, 0, 0, s * 2, 2, 0, 0).set(s, -1, 0, 0).set(s, 3, 0, 0), { at: [0, 10, 6.8], size: 0.95 });
    const head = k.node(`Head_${side}`, half, [0, 18, 0.5]);
    k.mesh(`HeadMesh_${side}`, head, (g) => {
      bx(g, 1, 0, -4, 4, 8, 3, t.dark); bx(g, 1, 0, 4, 3, 7, 4, mortal ? t.skin : t.main); bx(g, 1, 5, 4, 3, 5, 4, C.VOID); bx(g, 1, 6, 5, 4, 7, 5, t.trim); bx(g, 4, 0, 3, 4, 5, 4, t.main);
      // Corona: de un lado puntas de oro, del otro cuernos quebrados
      bx(g, 1, 9, -5, 5, 10, 4, t.trim);
      if (mortal) { bx(g, 1, 11, 4, 1, 16, 4, C.GOLD); bx(g, 5, 11, 4, 5, 13, 4, C.GOLD); bx(g, 5, 11, -1, 5, 14, 0, C.GOLD); bx(g, 3, 11, -5, 3, 13, -5, C.GOLD); bx(g, 1, 12, 5, 1, 13, 5, C.BLUE); }
      else { bx(g, 4, 9, 0, 6, 11, 2, C.OBS); bx(g, 6, 11, 0, 8, 14, 2, C.OBS_L); bx(g, 8, 14, 0, 9, 18, 1, C.OBS_L); bx(g, 8, 19, 0, 8, 21, 0, C.RED); bx(g, 1, 11, 3, 2, 14, 4, C.OBS_L); }
    });
    k.lit(`Eye_${side}`, head, t.glow, (g) => g.fillBox(s, 0, 0, s * 2, 0, 0, 0), { at: [0, 5, 4.6] });
    const arm = k.node(`Arm_${side}`, half, [s * 9.5, 14, 0]);
    k.mesh(`ArmMesh_${side}`, arm, (g) => {
      g.fillBox(-3, -3, -4, 3, 3, 4, t.main).fillBox(-3, 3, -4, 3, 4, 4, t.trim).fillBox(-1, -8, -2, 1, -4, 2, t.dark).fillBox(-2, -14, -2, 2, -9, 2, t.main).fillBox(-2, -9, -2, 2, -9, 2, t.trim).fillBox(-1, -16, -1, 1, -15, 1, t.dark);
      if (mortal) g.fillBox(s, 5, -3, s * 3, 7, 3, C.IVORY).fillBox(s * 3, 8, -2, s * 3, 9, 2, C.GOLD);
      else for (const [x, h] of [[-3, 10], [-1, 8], [1, 6]]) g.fillBox(x, 5, -1, x, h, 0, C.OBS_L).set(x, h, 0, C.RED);
    }, { pivot: [0.5, 0.5, 0.5] });
    if (whole) { k.mesh(`HandMesh_${side}`, arm, (g) => g.fillBox(-1, -19, -1, 1, -17, 1, t.main).fillBox(-1, -20, 0, 1, -20, 1, t.skin), { pivot: [0.5, 0.5, 0.5] }); continue; }
    const w = k.node(`Weapon_${side}`, arm, [0, -15.5, 1]);
    if (s > 0) {
      k.mesh('SwordMesh', w, (g) => {
        g.fillBox(0, 0, -6, 0, 0, 2, C.BLUE_D).fillBox(-1, -1, -8, 1, 1, -7, C.GOLD).fillBox(0, -5, 3, 0, 5, 4, C.GOLD).fillBox(0, -6, 5, 0, -5, 6, C.GOLD).fillBox(0, 5, 5, 0, 6, 6, C.GOLD);
        g.fillBox(0, -2, 5, 0, 2, 26, C.IVORY).fillBox(0, -1, 27, 0, 1, 28, C.IVORY).set(0, 0, 29, C.WHITE);
      }, { pivot: [0.5, 0.5, 0.5] });
      k.lit('SwordRune', w, blue, (g) => g.fillBox(0, 0, 0, 0, 0, 18, 0), { pivot: [0.5, 0.5, 0], at: [0, 0, 6], size: 1.08 });
    } else {
      k.mesh('ScytheMesh', w, (g) => {
        g.fillBox(0, 0, -14, 0, 0, 16, C.OBS_L).fillBox(-1, -1, 14, 1, 1, 17, C.GOLD_D).fillBox(-1, -1, -15, 1, 1, -14, C.GOLD_D);
        for (let i = 0; i <= 15; i++) { const z = 16 + Math.round(Math.sin((i / 15) * 2.2) * 5); g.fillBox(0, -i, z - (i > 11 ? 0 : 2), 0, -i, z, C.OBS); }
        g.fillBox(0, 1, 16, 0, 4, 18, C.OBS);
      }, { pivot: [0.5, 0.5, 0.5] });
      k.lit('ScytheEdge', w, red, (g) => { for (let i = 1; i <= 15; i++) g.set(0, -i, 17 + Math.round(Math.sin((i / 15) * 2.2) * 5), 0); }, { pivot: [0.5, 0.5, 0.5] });
    }
  }
  if (whole) {
    k.mesh('SpineMesh', torso, (g) => g.fillBox(0, 0, -4, 0, 16, 4, C.IVORY_D).fillBox(0, -14, -3, 0, -1, 4, C.MAG_D).fillBox(0, 18, -3, 0, 25, 4, C.IVORY_D).fillBox(0, 7, 5, 0, 15, 5, C.GOLD).fillBox(0, 27, 5, 0, 32, 5, C.GOLD).fillBox(0, -14, -7, 0, 15, -5, C.SHELL));
    k.clip('Idle', 2.8, [
      k.pos('Torso', steps(4, 2.8), wave(4, 1.4).map((v) => [0, v, 0])),
      k.rot('Arm_L', steps(2, 2.8), [[-8, 0, 7], [-13, 0, 11], [-8, 0, 7]]), k.rot('Arm_R', steps(2, 2.8), [[-13, 0, -11], [-8, 0, -7], [-13, 0, -11]]),
    ]);
    return k.done(['Torso', 'Half_L', 'Half_R', 'Head_L', 'Head_R', 'Arm_L', 'Arm_R']);
  }
  // La grieta que lo mantiene unido
  k.lit('Seam', torso, seam, (g) => { for (let y = -14; y <= 27; y++) { const z = Math.round(Math.sin(y * 1.3) * 0.8); g.fillBox(0, y, -2 + z, 0, y, 2 + z, 0); } }, { pivot: [0.5, 0, 0.5], size: 0.98 });
  k.lit('RiftCore', torso, seam, (g) => g.fillSphere(0, 0, 0, 2.4, 0), { pivot: [0.5, 0.5, 0.5], at: [0, 11, 0] });
  const shards = k.node('Shards', torso, [0, 4, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.lit(`Shard_${i}`, shards, i % 2 ? red : blue, (g) => g.fillBox(0, -1, 0, 0, 2, 0, 0).fillBox(1, 0, 0, 1, 1, 0, 0), { pivot: [0.5, 0.5, 0.5], at: [Math.cos(a) * 17, (i % 3) * 3 - 3, Math.sin(a) * 17] });
  }

  const joined = (t) => [k.pos('Half_L', t, t.map(() => [0, 0, 0])), k.pos('Half_R', t, t.map(() => [0, 0, 0])), k.scl('RiftCore', t, t.map(() => 0.6))];
  const spin = (dur, turns = 1) => k.rot('Shards', steps(8, dur), Array.from({ length: 9 }, (_, i) => [0, (i / 8) * 360 * turns, 0]));
  const beat = (dur) => k.scl('Seam', steps(6, dur), [1, [1.5, 1, 1.15], 1, [1.9, 1, 1.25], 1, [1.4, 1, 1.1], 1]);
  k.clip('Idle', 2.8, [
    k.pos('Torso', steps(4, 2.8), wave(4, 1.4).map((v) => [0, v, 0])), spin(2.8), beat(2.8), ...joined([0, 2.8]),
    k.rot('Head_L', steps(4, 2.8), [[0, 0, 0], [2, 7, 0], [0, 0, 0], [2, -5, 0], [0, 0, 0]]),
    k.rot('Head_R', steps(4, 2.8), [[0, 0, 0], [2, 5, 0], [0, 0, 0], [2, -9, -4], [0, 0, 0]]),
    k.rot('Arm_L', steps(2, 2.8), [[-10, 0, 8], [-16, 0, 13], [-10, 0, 8]]),
    k.rot('Arm_R', steps(2, 2.8), [[-16, 0, -10], [-9, 0, -14], [-16, 0, -10]]),
  ]);
  k.clip('Walk', 1.8, [
    k.pos('Torso', steps(4, 1.8), [[0, 0, 0], [0, 1.6, 0], [0, 0, 0], [0, 1.6, 0], [0, 0, 0]]),
    k.rot('Torso', steps(4, 1.8), [[10, 0, 0], [13, 4, 2], [10, 0, 0], [13, -4, -2], [10, 0, 0]]), spin(1.8), beat(1.8), ...joined([0, 1.8]),
    k.rot('Arm_L', steps(2, 1.8), [[-26, 0, 10], [-14, 0, 14], [-26, 0, 10]]),
    k.rot('Arm_R', steps(2, 1.8), [[-14, 0, -14], [-26, 0, -10], [-14, 0, -14]]),
  ]);
  const aT = [0, 0.35, 0.55, 0.85, 1.05, 1.5];
  k.clip('Attack', 1.5, [ // corta con un reino y después con el otro
    k.rot('Torso', aT, [[0, 0, 0], [-8, 34, 0], [18, -34, 0], [-8, -40, 0], [18, 36, 0], [0, 0, 0]]),
    k.pos('Torso', aT, [[0, 0, 0], [0, 3, -2], [0, 0, 4], [0, 3, 2], [0, 0, 6], [0, 0, 0]]),
    k.rot('Arm_L', aT, [[-10, 0, 8], [-130, 0, 40], [-50, 0, -20], [-40, 0, 0], [-20, 0, 10], [-10, 0, 8]]),
    k.rot('Arm_R', aT, [[-16, 0, -10], [-20, 0, -10], [-30, 0, -20], [-130, 0, -40], [-50, 0, 20], [-16, 0, -10]]),
    ...joined([0, 1.5]), beat(1.5),
  ]);
  const bT = [0, 0.5, 0.9, 1.3, 1.8];
  k.clip('Ability', 1.8, [ // choque de reinos
    k.pos('Torso', bT, [[0, 0, 0], [0, 8, 0], [0, 2, 0], [0, 2, 0], [0, 0, 0]]),
    k.rot('Arm_L', bT, [[-10, 0, 8], [-120, 0, 70], [-85, 0, -10], [-80, 0, -8], [-10, 0, 8]]),
    k.rot('Arm_R', bT, [[-16, 0, -10], [-120, 0, -70], [-85, 0, 10], [-80, 0, 8], [-16, 0, -10]]),
    k.scl('Shards', bT, [1, 0.6, 1.9, 1.7, 1]), spin(1.8, 2), k.scl('Seam', bT, [1, [2, 1, 1.4], [4, 1.05, 1.8], [2.4, 1, 1.5], 1]),
    k.pos('Half_L', bT, [[0, 0, 0], [1, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]), k.pos('Half_R', bT, [[0, 0, 0], [-1, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]), k.scl('RiftCore', bT, [0.6, 1, 2.4, 1.6, 0.6]),
  ], 0.9);
  const sT = [0, 0.4, 0.8, 1.6, 2.6, 3.2];
  k.clip('Split', 3.2, [ // cambio de fase: las mitades se separan y dejan el núcleo a la vista
    k.pos('Half_L', sT, [[0, 0, 0], [-0.4, 0, 0], [12, 1, 2], [13, -1, 3], [12, 1, 2], [0, 0, 0]]),
    k.pos('Half_R', sT, [[0, 0, 0], [0.4, 0, 0], [-12, -1, 2], [-13, 1, 3], [-12, -1, 2], [0, 0, 0]]),
    k.rot('Half_L', sT, [[0, 0, 0], [0, 0, 0], [4, -16, -6], [4, -20, -5], [4, -16, -6], [0, 0, 0]]),
    k.rot('Half_R', sT, [[0, 0, 0], [0, 0, 0], [4, 16, 6], [4, 20, 5], [4, 16, 6], [0, 0, 0]]),
    k.scl('Seam', sT, [1, [2.5, 1, 1.4], [0.3, 0.9, 0.3], [0.3, 0.9, 0.3], [0.3, 0.9, 0.3], 1]),
    k.scl('RiftCore', sT, [0.6, 1.2, 2, 1.6, 2, 0.6]), k.scl('Shards', sT, [1, 0.8, 1.4, 1.3, 1.4, 1]), spin(3.2, 2),
    k.rot('Arm_L', sT, [[-10, 0, 8], [-20, 0, 10], [-60, 0, 40], [-50, 0, 34], [-60, 0, 40], [-10, 0, 8]]),
    k.rot('Arm_R', sT, [[-16, 0, -10], [-20, 0, -10], [-60, 0, -40], [-50, 0, -34], [-60, 0, -40], [-16, 0, -10]]),
  ]);
  const dT = [0, 0.5, 1.1, 1.7, 2.3, 3];
  k.clip('Death', 3, [ // se parte del todo: cada mitad cae para su lado y la grieta se cierra
    k.pos('Torso', dT, [[0, 0, 0], [0, 4, 0], [0, 2, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0]]),
    k.pos('Half_L', dT, [[0, 0, 0], [1, 0, 0], [8, 0, 0], [16, -13, 0], [16, -13, 0], [16, -13, 0]]),
    k.pos('Half_R', dT, [[0, 0, 0], [-1, 0, 0], [-8, 0, 0], [-16, -13, 0], [-16, -13, 0], [-16, -13, 0]]),
    k.rot('Half_L', dT, [[0, 0, 0], [0, 0, 0], [0, -10, -22], [0, -12, -82], [0, -12, -86], [0, -12, -86]]),
    k.rot('Half_R', dT, [[0, 0, 0], [0, 0, 0], [0, 10, 22], [0, 12, 82], [0, 12, 86], [0, 12, 86]]),
    k.scl('Half_L', dT, [1, 1, 1, 1, 0.9, 0.01]), k.scl('Half_R', dT, [1, 1, 1, 1, 0.9, 0.01]),
    k.scl('Seam', dT, [1, [4, 1.05, 2], [0.4, 1.2, 0.4], [0.3, 0.6, 0.3], 0.01, 0.01]),
    k.scl('RiftCore', dT, [0.6, 1.4, 3, 2.2, 3.6, 0.01]), k.scl('Shards', dT, [1, 1.3, 1.8, 1.2, 0.5, 0.01]), spin(3, 3),
    k.rot('Head_L', dT, [[0, 0, 0], [-24, 0, 0], [-10, 0, 0], [20, 0, 0], [20, 0, 0], [20, 0, 0]]),
    k.rot('Head_R', dT, [[0, 0, 0], [-24, 0, 0], [-10, 0, 0], [20, 0, 0], [20, 0, 0], [20, 0, 0]]),
  ]);
  return k.done(['Torso', 'Half_L', 'Half_R', 'Head_L', 'Head_R', 'Arm_L', 'Arm_R', 'Shards']);
}
