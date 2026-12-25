// Zona 4, la Forja de ceniza: demonios de basalto y hierro que trabajan para el Rey Forjador.
import { makeBipedClips } from '../enemies/animHelpers.js';
import { foot, makeKit } from '../enemies/enemyKit.js';
import { crack, rivets, tatter } from './relief/parts.js';

const PALETTE = {
  hex: [
    '#c4602c', // 0: Piel de diablillo
    '#8a3a1e', // 1: Piel sombra
    '#2c2628', // 2: Basalto
    '#4b4142', // 3: Basalto claro
    '#e2cda8', // 4: Hueso / cuernos
    '#9a7f5c', // 5: Cuerno oscuro
    '#6d6c76', // 6: Hierro
    '#3a3a43', // 7: Hierro oscuro
    '#cf8f3a', // 8: Bronce
    '#7d5522', // 9: Bronce oscuro
    '#51331f', // 10: Cuero
    '#ff7a1f', // 11: Brasa
    '#ffc655', // 12: Brasa clara
    '#3b2422', // 13: Tela hollín
    '#a9441b', // 14: Tela naranja
    '#121013', // 15: Hueco
  ],
  kinds: 'skin skin stone stone bone bone metal metal metal metal leather glow glow cloth cloth -',
};
const C = { SKIN: 0, SKIN_D: 1, ROCK: 2, ROCK_L: 3, BONE: 4, BONE_D: 5, IRON: 6, IRON_D: 7, BRASS: 8, BRASS_D: 9, HIDE: 10, EMBER: 11, HOT: 12, SOOT: 13, CLOTH: 14, DARK: 15 };

const kitOf = (id, V) => makeKit(id, V, PALETTE);
const LR = [['L', 1], ['R', -1]];
const { sin, cos, PI } = Math;
/** Del generador común salen solo el reposo y el ataque: caminata, habilidad y muerte son propias de cada uno. */
const common = (options) => makeBipedClips(options).filter((c) => c.name === 'Idle' || c.name === 'Attack');
const HOME = { Arm_L: [0, 0, 8], Arm_R: [-12, 0, -8] }; // pose de reposo de los bípedos
const OUT = [1, 0.02, 1]; // llama consumida

// ============================================================================
// DIABLILLO: chico y rápido, cabeza grande, cola con punta y horquilla
// ============================================================================
export function buildDiablillo() {
  const k = kitOf('Diablillo', 0.046);
  const { V } = k;
  const eye = k.glow('Eye', 0xffd257, 0xff9a10, 2.2);
  for (const [side, s] of LR) {
    k.mesh(`LegMesh_${side}`, k.node(`Leg_${side}`, null, [s * 2, 6, 0]), (g) => {
      g.fillBox(-1, 0, -1, 1, 1, 1, C.ROCK).fillBox(-1, 2, -2, 1, 3, 0, C.SKIN_D).fillBox(-1, 4, -1, 1, 6, 1, C.SKIN);
    }, { pivot: [0.5, 6, 0.5] });
  }
  const torso = k.node('Torso', null, [0, 6, 0]);
  k.mesh('TorsoMesh', torso, (g) => {
    g.fillBox(-3, 0, -2, 3, 6, 2, C.SKIN).fillBox(-2, 1, 2, 2, 4, 2, C.SKIN_D).fillBox(-3, -1, -2, 3, 0, 2, C.HIDE);
    g.fillBox(-1, -3, 2, 1, 0, 3, C.CLOTH).fillBox(-1, -3, -3, 1, 0, -2, C.CLOTH).set(0, 0, 3, C.BRASS);
  }, { relief: (g) => crack(g, [[-2, 11, 5], [1, 8, 5], [-1, 5, 5], [3, 3, 5]], C.EMBER) });
  const tail = k.node('Tail', torso, [0, 1, -2]);
  k.mesh('TailMesh', tail, (g) => {
    g.fillBox(0, 0, -4, 0, 0, -1, C.SKIN_D).fillBox(0, 1, -6, 0, 1, -4, C.SKIN_D).fillBox(0, 2, -7, 0, 4, -6, C.SKIN);
    g.fillBox(-1, 5, -7, 1, 5, -6, C.ROCK).set(0, 6, -7, C.EMBER);
  }, { pivot: [0.5, 0.5, 0] });
  const head = k.node('Head', torso, [0, 7, 0.6]);
  k.mesh('HeadMesh', head, (g) => {
    g.fillBox(-4, 0, -3, 4, 6, 3, C.SKIN).fillBox(-3, 7, -2, 3, 7, 2, C.SKIN).fillBox(-3, 0, 4, 3, 2, 4, C.SKIN_D);
    g.fillBox(-1, 2, 5, 1, 3, 5, C.SKIN).fillBox(-4, 5, 4, 4, 5, 4, C.SKIN_D);
    for (const [, s] of LR) {
      g.fillBox(s * 5, 2, -1, s * 6, 4, 0, C.SKIN).set(s * 7, 4, -1, C.SKIN_D).set(s * 8, 5, -1, C.SKIN_D);
      g.fillBox(s * 2, 7, 0, s * 3, 9, 1, C.BONE_D).fillBox(s * 3, 10, 0, s * 4, 11, 1, C.BONE).set(s * 4, 12, 1, C.BONE);
    }
  }, { relief: (g) => g.fillBox(-5, 1, 10, 6, 2, 10, C.DARK).mir(1, 2, 10, 1, 2, 10, C.BONE).mir(4, 2, 10, 4, 2, 10, C.BONE).mir(3, 1, 10, 3, 1, 10, C.BONE) });
  for (const [, s] of LR) k.lit('ImpEye', head, eye, (g) => g.fillBox(0, 0, 0, 1, 1, 0, 0), { pivot: [1, 1, 0], size: 0.9, at: [s * 2.2, 4, 4] });
  for (const [side, s] of LR) {
    const arm = k.node(`Arm_${side}`, torso, [s * 4.4, 5, 0]);
    k.mesh(`ArmMesh_${side}`, arm, (g) => {
      g.fillBox(-1, -3, -1, 1, 1, 1, C.SKIN).fillBox(-1, -6, -1, 1, -4, 1, C.SKIN_D).fillBox(-1, -5, -1, 1, -5, 1, C.HIDE);
    }, { pivot: [0.5, 0.5, 0.5] });
    if (s < 0) {
      k.mesh('ForkMesh', k.node('WeaponSocket_R', arm, [0, -5.6, 1]), (g) => {
        g.fillBox(0, 0, -8, 0, 0, 7, C.IRON_D).fillBox(-2, 0, 8, 2, 0, 8, C.BRASS);
        for (const x of [-2, 0, 2]) g.fillBox(x, 0, 9, x, 0, x ? 12 : 13, C.IRON);
      }, { pivot: [0.5, 0.5, 0.5] });
    }
  }
  k.adopt(common({ torsoY: 6 * V, bobHeight: 0.06 }));
  // Corre a los saltos con la horquilla en alto
  k.gait('Run', 0.54, (w) => {
    const [[l, lu], [r, ru]] = [foot(w, 52, 2.4, 0.36), foot(w + PI, 52, 2.4, 0.36)];
    const y = 1.4 * (1 - cos(2 * (w - 1.13)));
    return {
      Torso: { p: [sin(w) * 0.6, y, 0], r: [24 + cos(2 * w) * 5, sin(w) * 12, sin(w) * 8] }, Head: [-18 - cos(2 * w - 0.7) * 8, -sin(w) * 10, -sin(w) * 10],
      Leg_L: { p: [0, y + lu, 0], r: [l, 0, 0] }, Leg_R: { p: [0, y + ru, 0], r: [r, 0, 0] },
      Arm_R: [-146 + sin(2 * w) * 12, 0, -16], Arm_L: [34 + sin(w) * 30, 0, 30 + cos(2 * w) * 12], Tail: [sin(2 * w + 1) * 14, -sin(w - 0.6) * 30, 0],
    };
  });
  // Toma envión, gira como un trompo en el aire y cae clavando la horquilla
  k.act('Ability', 1.3, [
    [0.28, { Torso: { p: [0, -2, 0], r: [30, -50, 0] }, Head: [-20, 30, 0], Arm_R: [8, 0, -30], Arm_L: [30, 0, 34], Leg_L: [0, 0, 0], Leg_R: [0, 0, 0], ride: 0, Tail: [30, 20, 0] }],
    [0.42, { ride: 1, Tail: [-30, 0, 0] }],
    [0.55, { Torso: { p: [0, 9, 1], r: [-6, 190, 0] }, Head: [0, 0, 0], Arm_R: [-86, 0, -50], Arm_L: [-60, 0, 80], Leg_L: [-40, 0, 14], Leg_R: [-30, 0, -14] }],
    [0.74, { Torso: { p: [0, -1.4, 2], r: [38, 360, 0] }, Head: [-26, 0, 0], Arm_R: [-52, 0, -4], Arm_L: [50, 0, 40], Leg_L: [-38, 0, 6], Leg_R: [-38, 0, -6] }, 'hit'],
    [0.95, { Torso: { p: [0, -1, 2], r: [34, 360, 0] }, Arm_R: [-52, 0, -4], ride: 0, Leg_L: [0, 0, 0], Leg_R: [0, 0, 0], Tail: [24, -20, 0] }],
    [1.3, { Torso: { p: [0, 0, 0], r: [0, 360, 0] } }],
  ], { release: 0.74, home: HOME });
  // El golpe lo da vuelta, queda clavado de cuernos pataleando y al final se cae
  k.act('Death', 2.2, [
    [0.14, { Torso: { p: [0, 1, -1], r: [-24, 0, 0] }, Head: [-20, 0, 0], ride: 0.6, Arm_R: [-120, 0, -40], Arm_L: [-120, 0, 40], Tail: [0, 0, 0] }],
    [0.42, { Torso: { p: [0, 15, -3], r: [-120, 0, 0] }, Head: [0, 0, 0], ride: 1, WeaponSocket_R: [0, 0, 0], Leg_L: [-50, 0, 10], Leg_R: [30, 0, -10] }],
    [0.66, { Torso: { p: [0, 8, -4], r: [-184, 0, 0] }, Arm_R: [-20, 0, -64], Arm_L: [-10, 0, 70], Leg_L: [20, 0, 10], Leg_R: [-20, 0, -10], Tail: [60, 0, 0] }, 'hit'],
    ...[0.8, 0.94, 1.08, 1.24, 1.44].map((t, i) => [t, { Leg_L: [i % 2 ? 34 : -34, 0, 12], Leg_R: [i % 2 ? -34 : 34, 0, -12], Torso: { p: [0, 8, -4], r: [-184 + (i % 2 ? 4 : -4), 0, i % 2 ? 3 : -3] } }]),
    [1.62, { Torso: { p: [0, 8, -4.4], r: [-190, 0, 0] }, Leg_L: [0, 0, 6], Leg_R: [0, 0, -6] }],
    [1.95, { Torso: { p: [0, -3.2, -16], r: [-268, 0, 0] }, Arm_R: [-10, 0, -80], WeaponSocket_R: [84, 0, 0], Arm_L: [-10, 0, 84], Tail: [10, 30, 0] }, 'hit'],
    [2.05, { Torso: { p: [0, -2.6, -16], r: [-266, 0, 0] } }], [2.2, { Torso: { p: [0, -3.2, -16], r: [-268, 0, 0] } }],
  ], { home: HOME });
  return k.done(['Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R', 'Tail']);
}

// ============================================================================
// SABUESO DE BRASAS: cuatro patas, lomo de placas de basalto y crin encendida
// ============================================================================
const REST_DOG = { Head: [16, 10, 0], Jaw: [12, 0, 0], Tail: [20, 0, 0], Leg_FL: [0, 0, 0], Leg_FR: [0, 0, 0], Leg_BL: [0, 0, 0], Leg_BR: [0, 0, 0] };
export function buildSabuesoBrasas() {
  const k = kitOf('SabuesoBrasas', 0.054);
  const fire = k.glow('Fire', 0xff8a24, 0xff5a00, 2.1);
  const hot = k.glow('Hot', 0xffdc7a, 0xffa820, 2.4);
  const body = k.node('Body', null, [0, 9, 0]);
  k.mesh('BodyMesh', body, (g) => {
    g.fillBox(-4, -3, 0, 4, 4, 7, C.ROCK).fillBox(-3, -2, -8, 3, 3, -1, C.ROCK).fillBox(-3, -1, -9, 3, 2, -9, C.ROCK_L);
    g.fillBox(-5, 0, 2, 5, 5, 6, C.ROCK_L).fillBox(-3, -3, 1, 3, -4, 6, C.SOOT);
    for (const z of [-7, -4, -1]) g.fillBox(-4, 2, z, 4, 4, z + 1, C.ROCK_L);
    g.fillBox(-5, -2, 7, 5, 4, 8, C.IRON_D).fillBox(-5, 4, 7, 5, 4, 8, C.BRASS); // collar
  }, {
    relief(g) {
      crack(g, [[10, 2, 5], [11, 5, 8], [11, 8, 11]], C.EMBER);
      crack(g, [[-9, 2, 5], [-10, 5, 8], [-10, 8, 11]], C.EMBER);
      for (const z of [-13, -8]) {
        crack(g, [[7, -3, z], [7, 1, z + 2], [7, 3, z]], C.EMBER);
        crack(g, [[-6, -3, z], [-6, 1, z + 2], [-6, 3, z]], C.EMBER);
      }
      rivets(g, [[4, 0], [8, 3], [8, -2]], 17, C.BRASS);
    },
  });
  const mane = k.node('Mane', body, [0, 5, 0]);
  k.lit('ManeFire', mane, fire, (g) => {
    for (let z = -9; z <= 6; z++) {
      // Lenguas de fuego: cada tres voxels una punta, más altas hacia el cuello
      const tip = [3, 1, 0][(z + 9) % 3] + (z > 0 ? 2 : 0);
      g.fillBox(0, 0, z, 0, 1 + tip, z, 0);
      if ((z + 9) % 3 === 1) g.fillBox(z % 2 ? -1 : 1, 0, z, z % 2 ? -1 : 1, 1 + (z > 0 ? 2 : 0), z, 0);
    }
  });
  const head = k.node('Head', body, [0, 3, 8]);
  k.mesh('HeadMesh', head, (g) => {
    g.fillBox(-3, -2, 0, 3, 4, 6, C.ROCK).fillBox(-2, -1, 7, 2, 2, 11, C.ROCK_L).fillBox(-1, 2, 11, 1, 2, 12, C.DARK);
    g.fillBox(-3, 4, 4, 3, 5, 6, C.ROCK_L);
    for (const [, s] of LR) {
      g.fillBox(s * 3, 5, 0, s * 4, 7, 1, C.BONE_D).fillBox(s * 4, 8, -2, s * 4, 9, 0, C.BONE);
      g.fillBox(s * 2, -3, 8, s * 2, -2, 8, C.BONE).fillBox(s * 2, -3, 11, s * 2, -2, 11, C.BONE);
    }
  }, { pivot: [0.5, 0.5, 0] });
  k.lit('HoundEyes', head, hot, (g) => g.fillBox(-3, 0, 0, -2, 0, 0, 0).fillBox(2, 0, 0, 3, 0, 0, 0), { at: [0, 2, 6.8], size: 0.9 });
  const jaw = k.node('Jaw', head, [0, -2, 3]);
  k.mesh('JawMesh', jaw, (g) => {
    g.fillBox(-2, -2, 0, 2, -1, 7, C.ROCK).fillBox(-1, -1, 1, 1, -1, 6, C.EMBER);
    for (const x of [-2, 2]) g.set(x, 0, 7, C.BONE).set(x, 0, 4, C.BONE);
  }, { pivot: [0.5, 0, 0] });
  const tail = k.node('Tail', body, [0, 2, -9]);
  k.mesh('TailMesh', tail, (g) => g.fillBox(0, 0, -5, 0, 1, -1, C.ROCK).fillBox(0, 1, -8, 0, 2, -5, C.ROCK_L), { pivot: [0.5, 0.5, 0] });
  k.lit('TailFire', tail, fire, (g) => g.fillBox(-1, 0, -1, 1, 2, 1, 0).fillBox(0, 3, 0, 0, 4, 0, 0), { at: [0, 1.5, -9] });
  const legs = [['Leg_FL', 4, 5], ['Leg_FR', -4, 5], ['Leg_BL', 3, -7], ['Leg_BR', -3, -7]];
  for (const [name, x, z] of legs) {
    k.mesh(`${name}Mesh`, k.node(name, body, [x, 0, z]), (g) => {
      g.fillBox(-1, -4, -1, 1, 1, 2, C.ROCK).fillBox(-1, -7, z > 0 ? 0 : -2, 1, -5, z > 0 ? 1 : 0, C.ROCK_L);
      g.fillBox(-1, -9, -1, 1, -8, 2, C.IRON_D).set(-1, -9, 3, C.BONE).set(1, -9, 3, C.BONE);
    }, { pivot: [0.5, 0, 0.5] });
  }

  k.gait('Idle', 2, (w) => ({ // olfatea el piso y levanta la cabeza
    Body: { p: [0, -0.3 + sin(2 * w) * 0.3, 0], r: [2, 0, 0] }, Head: [16 + sin(w) * 14, sin(w + 0.6) * 18, 0], Jaw: [12 + sin(4 * w) * 7, 0, 0], Tail: [20, sin(2 * w) * 26, 0],
  }));
  // Galope: se junta en el aire, se estira y las patas de atrás empujan
  k.gait('Run', 0.5, (w) => {
    const leg = (at, amp) => { const [a, u] = foot(w + at, amp, 3, 0.4); return { p: [0, u, 0], r: [a, 0, 0] }; };
    return {
      Body: { p: [0, 1.6 + sin(w + 0.4) * 1.8, sin(w) * 1.2], r: [cos(w + 0.4) * 11, 0, sin(w) * 2] }, Head: [8 - cos(w + 0.1) * 13, 0, 0], Jaw: [20 + sin(w) * 10, 0, 0],
      Leg_FL: leg(0, 48), Leg_FR: leg(-0.7, 48), Leg_BL: leg(PI, 50), Leg_BR: leg(PI - 0.7, 50), Tail: [8 - cos(w - 0.8) * 20, sin(w) * 8, 0], Mane: { r: [-sin(w) * 5, 0, 0], s: [1, 1 + sin(2 * w) * 0.16, 1] },
    };
  });
  // Salto y mordida: agacha el cuarto delantero, se tira y cierra la mandíbula
  k.act('Attack', 0.8, [
    [0.24, { Body: { p: [0, -2, -4], r: [8, 0, 0] }, Head: [-24, 0, 0], Jaw: [44, 0, 0], Leg_FL: [-30, 0, 0], Leg_FR: [-30, 0, 0], Leg_BL: [-24, 0, 0], Leg_BR: [-24, 0, 0] }],
    [0.4, { Body: { p: [0, 3, 6], r: [-12, 0, 0] }, Head: [6, 0, 0], Jaw: [54, 0, 0], Leg_FL: [-58, 0, 0], Leg_FR: [-50, 0, 0], Leg_BL: [46, 0, 0], Leg_BR: [40, 0, 0] }],
    [0.5, { Body: { p: [0, 0, 6], r: [6, 0, 0] }, Head: [24, 0, 10], Jaw: [0, 0, 0], Leg_FL: [-10, 0, 0], Leg_FR: [-10, 0, 0], Leg_BL: [10, 0, 0], Leg_BR: [10, 0, 0] }, 'hit'],
    [0.6, { Head: [20, 0, -12] }], [0.8, { Body: { p: [0, 0, 0], r: [0, 0, 0] }, ...REST_DOG }],
  ], { home: REST_DOG });
  // Se para en las patas de atrás, aúlla y golpea el piso con las de adelante: la crin se levanta
  k.act('Ability', 1.4, [
    [0.2, { Body: { p: [0, -1.6, 0], r: [8, 0, 0] }, Head: [26, 0, 0], Leg_BL: [-10, 0, 0], Leg_BR: [-10, 0, 0], Leg_FL: [0, 0, 0], Leg_FR: [0, 0, 0] }],
    [0.55, { Body: { p: [0, 5, -2], r: [-42, 0, 0] }, Head: [-26, 0, 0], Jaw: [44, 0, 0], Leg_BL: [40, 0, 0], Leg_BR: [40, 0, 0], Leg_FL: [-46, 0, 0], Leg_FR: [-20, 0, 0], Mane: { s: [1, 1.15, 1] }, Tail: [-10, 0, 0] }],
    [0.72, { Body: { p: [0, 5.4, -2], r: [-45, 0, 0] }, Leg_FL: [-30, 0, 0], Leg_FR: [-50, 0, 0], Leg_BL: [43, 0, 0], Leg_BR: [43, 0, 0] }],
    [0.88, { Body: { p: [0, -1.4, 1], r: [7, 0, 0] }, Head: [-4, 0, 0], Jaw: [50, 0, 0], Leg_FL: [-14, 0, 8], Leg_FR: [-14, 0, -8], Leg_BL: [-8, 0, 0], Leg_BR: [-8, 0, 0], Tail: [50, 0, 0] }, 'hit'],
    [1, { Mane: { s: [1.25, 2.1, 1] }, Jaw: [40, 0, 0], Head: [-10, 0, 0] }], [1.15, { Mane: { s: [1.2, 1.8, 1] }, Body: { p: [0, -1, 0.6], r: [5, 0, 0] } }],
  ], { release: 0.88, home: REST_DOG });
  // Se le doblan las manos en plena carrera, patina con el pecho y la crin se apaga
  k.act('Death', 2, [
    [0.22, { Body: { p: [0, -2.2, 3], r: [17, 0, 0] }, Head: [-34, 0, 0], Jaw: [40, 0, 0], Leg_FL: [62, 0, 0], Leg_FR: [70, 0, 0], Leg_BL: [-20, 0, 0], Leg_BR: [-6, 0, 0], Tail: [-30, 0, 0], Mane: { s: [1.2, 1.5, 1] } }, 'hit'],
    [0.6, { Body: { p: [0, -4, 8], r: [6, -12, 4] }, Head: [-14, 10, 0], Leg_BL: [44, 0, 20], Leg_BR: [30, 0, -20] }],
    [0.95, { Body: { p: [0, -5, 10], r: [0, -18, 6] }, Leg_FL: [74, 0, 30], Leg_FR: [76, 0, -34], Leg_BL: [78, 0, 34], Leg_BR: [76, 0, -34], Head: [-14, 14, 0], Tail: [10, 20, 0] }],
    [1.3, { Head: [-24, 16, 0], Jaw: [26, 0, 0], Mane: { s: [1, 0.7, 1] }, TailFire: { s: [1, 0.6, 1] } }], [1.55, { Head: [16, 20, 14], Jaw: [6, 0, 0], Tail: [26, 24, 0] }, 'hit'],
    [1.9, { Mane: { s: OUT }, TailFire: { s: OUT } }],
  ], { home: REST_DOG });
  return k.done(['Body', 'Head', 'Jaw', 'Tail', 'Leg_FL', 'Leg_FR', 'Leg_BL', 'Leg_BR']);
}

// ============================================================================
// BRUTO DE MAGMA: mole encorvada, puños de roca hasta el piso y grietas de lava
// ============================================================================
export function buildBrutoMagma() {
  const k = kitOf('BrutoMagma', 0.066);
  const { V } = k;
  const lava = k.glow('Lava', 0xff8a24, 0xff5200, 2.1);
  for (const [side, s] of LR) {
    k.mesh(`LegMesh_${side}`, k.node(`Leg_${side}`, null, [s * 3.5, 6, 0]), (g) => {
      g.fillBox(-2, 0, -2, 2, 2, 3, C.ROCK).fillBox(-2, 3, -2, 2, 6, 2, C.ROCK_L).fillBox(-1, 0, 4, 1, 1, 4, C.ROCK_L);
    }, { pivot: [0.5, 6, 0.5], relief: (g) => crack(g, [[-3, 12, 5], [0, 9, 5], [3, 7, 5]], C.EMBER) });
  }
  const torso = k.node('Torso', null, [0, 6, 0]);
  k.mesh('TorsoMesh', torso, (g) => {
    g.fillBox(-4, 0, -3, 4, 3, 3, C.ROCK).fillBox(-6, 3, -4, 6, 11, 4, C.ROCK).fillBox(-7, 8, -5, 7, 13, 3, C.ROCK);
    g.fillBox(-5, 4, 5, 5, 9, 5, C.ROCK_L).clearBox(-2, 5, 5, 2, 8, 5).fillBox(-2, 5, 4, 2, 8, 4, C.EMBER);
    g.fillBox(-5, 14, -5, 5, 14, 0, C.ROCK_L).fillBox(-4, -2, 3, 4, 0, 4, C.HIDE).fillBox(-4, 0, 4, 4, 0, 4, C.BRASS);
    // Lajas del lomo
    for (const [x, h] of [[-5, 16], [-2, 18], [1, 19], [4, 17]]) g.fillBox(x, 12, -7, x + 1, h, -5, C.ROCK_L);
  }, {
    relief(g) {
      crack(g, [[6, 21, 9], [9, 17, 9], [8, 12, 9], [11, 9, 9]], C.EMBER);
      crack(g, [[-5, 21, 9], [-8, 17, 9], [-7, 12, 9], [-10, 9, 9]], C.EMBER);
      crack(g, [[-12, 25, 7], [-7, 21, 7], [-2, 24, 7], [4, 21, 7], [10, 25, 7]], C.EMBER);
      crack(g, [[-6, 8, -8], [-2, 14, -8], [3, 11, -8], [8, 18, -8]], C.EMBER);
    },
  });
  k.lit('MagmaCore', torso, lava, (g) => g.fillBox(-1, 0, 0, 1, 2, 0, 0).set(-2, 1, 0, 0).set(2, 1, 0, 0), { pivot: [0.5, 1.5, 0.5], at: [0, 7, 5] });
  const head = k.node('Head', torso, [0, 11, 4]);
  k.mesh('HeadMesh', head, (g) => {
    g.fillBox(-3, -2, 0, 3, 4, 5, C.ROCK).fillBox(-4, -3, 2, 4, -1, 6, C.ROCK_L).fillBox(-3, 3, 5, 3, 4, 6, C.ROCK_L);
    for (const [, s] of LR) g.fillBox(s * 3, 0, 6, s * 3, 1, 7, C.BONE).fillBox(s * 4, 3, 1, s * 6, 4, 2, C.BONE_D).fillBox(s * 6, 5, 2, s * 6, 7, 3, C.BONE);
  }, { pivot: [0.5, 0.5, 0.5] });
  k.lit('BruteEyes', head, lava, (g) => g.fillBox(-2, 0, 0, -1, 0, 0, 0).fillBox(1, 0, 0, 2, 0, 0, 0), { at: [0, 1.2, 5.6] });
  for (const [side, s] of LR) {
    k.mesh(`ArmMesh_${side}`, k.node(`Arm_${side}`, torso, [s * 9, 11, 0]), (g) => {
      g.fillBox(-2, -2, -3, 2, 3, 3, C.ROCK_L).fillBox(-1, -7, -2, 1, -3, 2, C.ROCK).fillBox(-3, -14, -3, 3, -8, 3, C.ROCK);
      g.fillBox(-3, -9, -3, 3, -9, 3, C.IRON_D).fillBox(-2, -14, 4, 2, -11, 4, C.ROCK_L);
    }, {
      pivot: [0.5, 0.5, 0.5],
      relief(g) {
        crack(g, [[-4, -18, 7], [0, -22, 7], [5, -20, 7], [6, -26, 7]], C.EMBER);
        crack(g, [[-3, 5, 7], [1, 1, 7], [4, 3, 7]], C.EMBER);
        rivets(g, [[2, -18], [5, -18]], 7, C.BRASS);
      },
    });
  }
  k.adopt(common({ torsoY: 6 * V, bobHeight: 0.05, heavy: true }));
  // Camina con los nudillos, como un gorila: cada puño cae antes que la pierna contraria
  k.gait('Walk', 1.5, (w) => {
    const leg = (at) => { const [a, u] = foot(w + at, 22, 1.8, 0.62); return { p: [0, u, 0], r: [a, 0, 0] }; };
    const arm = (at, s) => { const [a, u] = foot(w + at, 26, 26, 0.6); return [-30 + a - u * 0.7, 0, s * (6 + u * 0.4)]; };
    return {
      Torso: { p: [sin(w - 0.4) * 1.3, -0.6 - cos(2 * w + 0.8) * 0.6, 0], r: [27 + sin(2 * w) * 3, sin(w) * 7, -sin(w - 0.4) * 7] }, Head: [-24 - sin(2 * w - 0.6) * 4, -sin(w) * 9, sin(w - 0.4) * 6],
      Leg_L: leg(0), Leg_R: leg(PI), Arm_L: arm(PI + 0.5, 1), Arm_R: arm(0.5, -1), MagmaCore: { s: 1 + sin(2 * w) * 0.12 },
    };
  });
  // Hunde los puños en el piso, tironea y arranca la lava hacia arriba
  k.act('Ability', 1.7, [
    [0.3, { Torso: { p: [0, 0.6, -1], r: [-14, 0, 0] }, Head: [-10, 0, 0], Arm_L: [-120, 0, 20], Arm_R: [-120, 0, -20] }],
    [0.48, { Torso: { p: [0, -2, 2], r: [46, 0, 0] }, Head: [-20, 0, 0], Arm_L: [-66, 0, 4], Arm_R: [-66, 0, -4] }, 'hit'],
    ...[0.58, 0.68, 0.78, 0.88].map((t, i) => [t, { Torso: { p: [i % 2 ? 0.4 : -0.4, -1.8 + i * 0.2, 2], r: [44 - i * 2, i % 2 ? 3 : -3, i % 2 ? 3 : -3] }, MagmaCore: { s: 1 + i * 0.2 } }]),
    [1.06, { Torso: { p: [0, 1, -1], r: [-24, 0, 0] }, Head: [-26, 0, 0], Arm_L: [-150, 0, 44], Arm_R: [-150, 0, -44], MagmaCore: { s: 1.7 } }, 'hit'],
    [1.3, { Torso: { p: [0, 0.8, -1], r: [-20, 0, 0] }, Head: [-22, 0, 0], Arm_L: [-140, 0, 50], Arm_R: [-140, 0, -50] }],
  ], { release: 1.04, home: HOME });
  // Se enfría y se desarma: se arrodilla, se le caen los brazos, después la cabeza, y queda un montón de piedras
  k.act('Death', 2.4, [
    [0.2, { Torso: { p: [0, 0.4, -1.5], r: [-16, 8, 5] }, Head: [-24, 0, 0], Arm_L: [-40, 0, 30], Arm_R: [-60, 0, -34], MagmaCore: { p: [0, 0, 0], s: 1.6 } }],
    [0.6, { Torso: { p: [0, -3, 0], r: [16, 0, 0] }, Leg_L: { p: [0, -3.4, 1], r: [72, 0, 6] }, Leg_R: { p: [0, -3.4, 1], r: [72, 0, -6] }, Head: [12, 0, 0], Arm_L: { p: [0, 0, 0], r: [-16, 0, 10] }, Arm_R: { p: [0, 0, 0], r: [-16, 0, -10] } }, 'hit'],
    [0.85, { Arm_R: { p: [0, 0, 0], r: [-16, 0, -10] } }], [1.1, { Arm_R: { p: [-4, -11, 3], r: [-70, 0, -40] }, Torso: { p: [0.6, -3, 0], r: [14, 0, 5] } }, 'hit'],
    [1.12, { Arm_L: { p: [0, 0, 0], r: [-16, 0, 10] } }], [1.36, { Arm_L: { p: [4, -11, 2], r: [-96, 0, 30] }, Torso: { p: [0, -3.2, 0], r: [16, 0, -3] } }, 'hit'],
    [1.45, { Head: { p: [0, 0, 0], r: [20, 0, 0] }, MagmaCore: { p: [0, 0, 0], s: 1 } }], [1.75, { Head: { p: [2, -1.5, 11], r: [70, 30, 60] }, MagmaCore: { p: [0, 0, -4], s: 0.9 } }, 'hit'],
    [2, { Torso: { p: [0, -4, 0], r: [30, 0, -4] }, Head: { p: [2, 1.5, 12], r: [60, 30, 74] }, Arm_L: { p: [4, -5, 5], r: [-112, 0, 30] }, Arm_R: { p: [-4, -2, 6], r: [-104, 0, -40] } }, 'hit'],
  ], { home: HOME });
  return k.done(['Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R']);
}

// ============================================================================
// VERDUGO DE HIERRO (mini-jefe): capucha de hierro, hacha de carnicero y brasero a la espalda
// ============================================================================
export function buildVerdugoHierro() {
  const k = kitOf('VerdugoHierro', 0.062);
  const { V } = k;
  const fire = k.glow('Fire', 0xff8a24, 0xff5a00, 2.1);
  const hot = k.glow('Hot', 0xffdc7a, 0xffa820, 2.3);
  for (const [side, s] of LR) {
    k.mesh(`LegMesh_${side}`, k.node(`Leg_${side}`, null, [s * 3.2, 10, 0]), (g) => {
      g.fillBox(-2, 0, -2, 2, 2, 4, C.IRON_D).fillBox(-2, 3, -2, 2, 9, 2, C.SOOT).fillBox(-2, 4, 2, 2, 8, 3, C.IRON).set(0, 8, 4, C.BRASS);
    }, { pivot: [0.5, 10, 0.5] });
  }
  const torso = k.node('Torso', null, [0, 10, 0]);
  k.mesh('TorsoMesh', torso, (g) => {
    g.fillBox(-5, 0, -3, 5, 4, 3, C.HIDE).fillBox(-6, 4, -4, 6, 13, 4, C.IRON_D).fillBox(-4, 5, 5, 4, 12, 5, C.IRON);
    g.fillBox(-5, 1, 4, 5, 2, 4, C.IRON).fillBox(-1, 0, 5, 1, 3, 5, C.BRASS); // cinturón
    g.fillBox(-3, -8, 4, 3, 1, 4, C.CLOTH).fillBox(-4, -7, -4, 4, 1, -4, C.SOOT); // delantal
    g.fillBox(0, 5, 6, 0, 12, 6, C.BRASS).fillBox(-3, 9, 6, 3, 9, 6, C.BRASS);
    // Brasero: jaula de hierro a la espalda
    g.fillBox(-4, 6, -10, 4, 6, -5, C.IRON_D).fillBox(-4, 13, -10, 4, 13, -5, C.IRON_D);
    for (const [x, z] of [[-4, -10], [0, -10], [4, -10], [-4, -7], [4, -7]]) g.fillBox(x, 7, z, x, 16, z, C.IRON);
    g.fillBox(-3, 7, -9, 3, 8, -6, C.DARK);
  }, { relief(g) { tatter(g, -6, 7, -16, 8, 9, 5, 3); tatter(g, -8, 9, -14, -8, -7, 5, 5); rivets(g, [[7, 12], [7, 22], [3, 23]], 11, C.BRASS); } });
  k.lit('BrazierFire', torso, fire, (g) => {
    for (let x = -3; x <= 3; x++) for (let z = -2; z <= 1; z++) g.fillBox(x, 0, z, x, 3 + ((x * 5 + z * 3 + 20) % 5) - Math.abs(x), z, 0);
  }, { at: [0, 9, -7] });
  const head = k.node('Head', torso, [0, 14, 0.5]);
  k.mesh('HoodMesh', head, (g) => {
    g.fillBox(-4, 0, -4, 4, 6, 4, C.IRON_D).fillBox(-3, 7, -3, 3, 9, 3, C.IRON_D).fillBox(-1, 10, -2, 1, 12, 0, C.IRON_D);
    g.fillBox(-4, 0, 5, 4, 6, 5, C.IRON).clearBox(-3, 3, 5, 3, 4, 5).fillBox(-4, 5, 5, 4, 5, 6, C.BRASS).fillBox(0, 0, 6, 0, 2, 6, C.BRASS);
    for (const [, s] of LR) g.fillBox(s * 5, 4, 0, s * 6, 5, 1, C.BONE_D).fillBox(s * 7, 5, 0, s * 7, 9, 1, C.BONE);
  }, { relief: (g) => rivets(g, [[4, 1], [6, 1], [2, 12]], 11, C.DARK) });
  k.lit('HoodVisor', head, hot, (g) => g.fillBox(-3, 0, 0, -1, 0, 0, 0).fillBox(1, 0, 0, 3, 0, 0, 0), { at: [0, 3.4, 4.6] });
  for (const [side, s] of LR) {
    const arm = k.node(`Arm_${side}`, torso, [s * 8, 12, 0]);
    k.mesh(`ArmMesh_${side}`, arm, (g) => {
      g.fillBox(-2, -2, -3, 2, 3, 3, C.IRON).fillBox(-2, 3, -3, 2, 3, 3, C.BRASS).fillBox(s * 2, 4, -1, s * 2, 6, 0, C.IRON);
      g.fillBox(-1, -6, -1, 1, -3, 1, C.SKIN_D).fillBox(-2, -10, -2, 2, -7, 2, C.IRON_D);
    }, { pivot: [0.5, 0.5, 0.5] });
    if (s < 0) {
      const w = k.node('WeaponSocket_R', arm, [0, -9, 1]);
      k.mesh('CleaverMesh', w, (g) => {
        g.fillBox(0, 0, -7, 0, 0, 5, C.HIDE).fillBox(-1, -1, -8, 1, 1, -8, C.BRASS).fillBox(-1, -2, 6, 1, 2, 7, C.BRASS);
        g.fillBox(0, -7, 8, 0, 3, 21, C.IRON).fillBox(0, 4, 8, 0, 4, 23, C.IRON_D).clearBox(0, -7, 8, 0, -5, 9).clearBox(0, 1, 18, 0, 2, 19);
      }, { pivot: [0.5, 0.5, 0.5], relief: (g) => g.fillBox(-1, -16, 20, 2, -15, 43, C.ROCK_L) });
      k.lit('CleaverEdge', w, fire, (g) => g.fillBox(0, 0, 0, 0, 0, 11, 0), { at: [0, -8, 10], size: 0.95 });
    }
  }
  k.adopt(common({ torsoY: 10 * V, bobHeight: 0.05, heavy: true }));
  // Arrastra la cuchilla: un paso largo, tironea, y el otro pie lo alcanza
  k.gait('Walk', 1.7, (w) => {
    const [[l, lu], [r, ru]] = [foot(w, 30, 2.4, 0.56), foot(w + PI, 17, 0.9, 0.68)];
    const pull = Math.max(0, sin(w + 0.5));
    return {
      Torso: { p: [sin(w) * 0.9, -0.5 - cos(2 * w) * 0.5, pull * 0.8], r: [9 + pull * 9, -12 + sin(w + 0.5) * 12, sin(w) * 5] }, Head: [-6 - pull * 6, 10 - sin(w + 0.5) * 11, -sin(w) * 4],
      Leg_L: { p: [0, lu, 0], r: [l, 0, 0] }, Leg_R: { p: [0, ru, 0], r: [r, 0, 0] },
      Arm_L: [-l * 0.9, 0, 14], Arm_R: [30 - pull * 14, 0, -16], WeaponSocket_R: [124 - pull * 4 + sin(6 * w) * 1.2, 0, 0],
    };
  });
  // Molinete: estira la cuchilla y da dos vueltas enteras
  k.act('Ability', 1.7, [
    [0.35, { Torso: { p: [0, -1, 0], r: [10, 60, 0] }, Head: [0, -40, 0], Arm_R: [-20, 0, -78], Arm_L: [-30, 0, 60], WeaponSocket_R: [82, 0, 0], ride: 0, Leg_L: [0, 0, 8], Leg_R: [0, 0, -8] }],
    [0.45, { ride: 1 }], [0.62, { Torso: { p: [0, 0.6, 0], r: [8, -80, 0] }, Head: [0, -20, 0] }], [0.85, { Torso: { p: [0, 1, 0], r: [8, -330, 0] } }],
    [1.12, { Torso: { p: [0, 0.4, 0], r: [10, -650, 0] }, Arm_R: [-24, 0, -80], Arm_L: [-10, 0, 70], WeaponSocket_R: [82, 0, 0], ride: 1 }],
    [1.3, { Torso: { p: [0, -1, 0], r: [16, -724, 0] }, Head: [-8, 0, 0], ride: 1 }], [1.45, { ride: 0 }], [1.7, { Torso: { p: [0, 0, 0], r: [0, -720, 0] } }],
  ], { release: 0.85, home: HOME });
  // Cae de rodillas, se apoya en la cuchilla, baja la cabeza y se desploma de cara
  k.act('Death', 2.5, [
    [0.2, { Torso: { p: [0, 0, -1.4], r: [-16, 0, 0] }, Head: [-24, 0, 8], Arm_L: [-50, 0, 40], Arm_R: [-50, 0, -40], BrazierFire: { s: [1.2, 1.6, 1.2] } }],
    [0.65, { Torso: { p: [0, -6.6, 0], r: [14, 0, 0] }, Leg_L: { p: [0, -6.8, 0], r: [80, 0, 5] }, Leg_R: { p: [0, -6.8, 0], r: [80, 0, -5] }, Head: [6, 0, 0], Arm_R: [-74, 0, -6], WeaponSocket_R: [76, 0, 0], Arm_L: [-10, 0, 12] }, 'hit'],
    [0.95, { Torso: { p: [0, -6.4, 0], r: [8, 0, 0] }, Head: [-14, 0, 0], Arm_L: [-40, 0, 6] }], [1.35, { Torso: { p: [0, -6.6, 0], r: [18, 0, -3] }, Head: [30, 0, -6], Arm_L: [-12, 0, 10], BrazierFire: { s: [1, 0.8, 1] } }],
    [1.6, { Torso: { p: [0, -6.6, 0], r: [22, 0, -4] }, Arm_R: [-74, 0, -6], WeaponSocket_R: [76, 0, 0] }],
    [2, { Torso: { p: [0, -3, 1], r: [86, 0, -8] }, Head: [-8, 24, 0], Arm_R: [-150, 0, -30], WeaponSocket_R: [54, 0, 0], Arm_L: [-120, 0, 44], Leg_L: { p: [0, -7.4, 0], r: [88, 0, 8] }, Leg_R: { p: [0, -7.4, 0], r: [88, 0, -8] } }, 'hit'],
    [2.12, { Torso: { p: [0, -2.4, 1], r: [84, 0, -8] } }], [2.3, { Torso: { p: [0, -3, 1], r: [86, 0, -8] }, BrazierFire: { s: OUT } }],
  ], { home: HOME });
  k.flicker(['BrazierFire'], 0.3);
  return k.done(['Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R']);
}

// ============================================================================
// REY FORJADOR (jefe): el horno es su panza, las chimeneas sus hombros
// ============================================================================
export function buildReyForjador() {
  const k = kitOf('ReyForjador', 0.07);
  const { V } = k;
  const fire = k.glow('Fire', 0xff8a24, 0xff5200, 2.1);
  const hot = k.glow('Hot', 0xffe08a, 0xffa820, 2.5);
  for (const [side, s] of LR) {
    k.mesh(`LegMesh_${side}`, k.node(`Leg_${side}`, null, [s * 4.5, 9, 0]), (g) => {
      g.fillBox(-3, 0, -3, 3, 2, 4, C.ROCK).fillBox(-3, 3, -2, 3, 5, 3, C.IRON).fillBox(-2, 6, -2, 2, 9, 2, C.SKIN_D);
      g.fillBox(-3, 5, -2, 3, 5, 4, C.BRASS).set(-2, 0, 5, C.BONE).set(0, 0, 5, C.BONE).set(2, 0, 5, C.BONE);
    }, { pivot: [0.5, 9, 0.5] });
  }
  const torso = k.node('Torso', null, [0, 9, 0]);
  k.mesh('TorsoMesh', torso, (g) => {
    g.fillBox(-6, 0, -4, 6, 3, 4, C.HIDE).fillBox(-8, 3, -6, 8, 15, 5, C.IRON_D).fillBox(-9, 6, -5, 9, 13, 4, C.IRON_D);
    // Boca del horno: arco de bronce con reja
    g.fillBox(-6, 3, 6, 6, 12, 6, C.IRON).fillBox(-5, 4, 7, 5, 11, 7, C.BRASS).clearBox(-4, 5, 6, 4, 10, 7).fillBox(-4, 5, 5, 4, 10, 5, C.DARK);
    for (const x of [-3, 0, 3]) g.fillBox(x, 5, 7, x, 10, 7, C.IRON_D);
    g.fillBox(-6, 1, 5, 6, 2, 6, C.BRASS).fillBox(-4, -5, 5, 4, 1, 5, C.CLOTH).fillBox(-5, -4, -5, 5, 1, -5, C.SOOT);
    // Pecho y hombros de demonio sobre la coraza
    g.fillBox(-9, 15, -5, 9, 20, 4, C.SKIN_D).fillBox(-7, 16, 4, 7, 19, 5, C.SKIN).fillBox(-6, 21, -4, 6, 22, 3, C.SKIN_D);
    // Chimeneas
    for (const [, s] of LR) {
      g.fillBox(s * 5, 18, -9, s * 8, 28, -6, C.ROCK).fillBox(s * 4, 28, -10, s * 9, 29, -5, C.IRON).fillBox(s * 6, 29, -8, s * 7, 29, -7, C.EMBER);
      g.fillBox(s * 4, 22, -10, s * 9, 22, -5, C.BRASS_D);
    }
  }, {
    relief(g) {
      tatter(g, -8, 9, -10, 10, 11, 6, 9);
      rivets(g, [[11, 8], [11, 14], [11, 22]], 13, C.BRASS);
      crack(g, [[5, 38, 11], [8, 35, 11], [6, 32, 11]], C.EMBER);
      crack(g, [[-4, 38, 11], [-7, 35, 11], [-5, 32, 11]], C.EMBER);
    },
  });
  k.lit('Furnace', torso, fire, (g) => { for (let x = -4; x <= 4; x++) g.fillBox(x, 0, 0, x, 2 + ((x * x * 3 + 4) % 4), 0, 0); }, { at: [0, 5, 5.6] });
  k.lit('FurnaceCore', torso, hot, (g) => g.fillBox(-2, 0, 0, 2, 1, 0, 0).fillBox(-1, 2, 0, 1, 2, 0, 0), { at: [0, 5, 6] });
  for (const [side, s] of LR) {
    k.lit(`Chimney_${side}`, torso, fire, (g) => g.fillBox(-1, 0, -1, 1, 2, 1, 0).fillBox(0, 3, 0, 0, 5, 0, 0).set(-1, 3, 0, 0).set(0, 3, -1, 0), { at: [s * 6.5, 29.5, -7.5] });
  }
  const head = k.node('Head', torso, [0, 21, 3]);
  k.mesh('HeadMesh', head, (g) => {
    g.fillBox(-4, 0, -4, 4, 7, 4, C.SKIN).fillBox(-4, 5, 5, 4, 6, 5, C.SKIN_D).fillBox(-1, 2, 5, 1, 4, 6, C.SKIN_D).fillBox(-3, 0, 5, 3, 1, 5, C.DARK);
    // Corona: yunque de bronce con puntas
    g.fillBox(-5, 7, -5, 5, 8, 5, C.BRASS).fillBox(-4, 9, -4, 4, 9, 4, C.BRASS_D);
    for (const [x, z] of [[0, 5], [-5, 5], [5, 5], [0, -5], [-5, -5], [5, -5]]) g.fillBox(x, 9, z, x, x ? 10 : 12, z, C.BRASS);
    for (const [, s] of LR) {
      g.fillBox(s * 5, 3, -1, s * 7, 6, 1, C.BONE_D).fillBox(s * 8, 4, -1, s * 9, 8, 1, C.BONE_D).fillBox(s * 9, 9, -1, s * 9, 13, 1, C.BONE).fillBox(s * 8, 14, 0, s * 8, 16, 1, C.BONE);
      g.fillBox(s * 3, 0, 5, s * 3, 2, 6, C.BONE);
    }
  });
  k.lit('KingEyes', head, hot, (g) => g.fillBox(-3, 0, 0, -2, 0, 0, 0).fillBox(2, 0, 0, 3, 0, 0, 0), { at: [0, 3.8, 4.6] });
  k.lit('Beard', head, fire, (g) => { for (let x = -4; x <= 4; x++) { const n = 6 - Math.abs(x) + (x & 1); g.fillBox(x, -n, 0, x, 0, 1, 0); } }, { at: [0, -1, 5] });
  for (const [side, s] of LR) {
    const arm = k.node(`Arm_${side}`, torso, [s * 12, 18, 0]);
    k.mesh(`ArmMesh_${side}`, arm, (g) => {
      g.fillBox(-3, -3, -4, 3, 4, 4, C.IRON).fillBox(-3, 4, -4, 3, 4, 4, C.BRASS).fillBox(-1, 5, -1, 1, 7, 1, C.BONE_D);
      g.fillBox(-2, -8, -2, 2, -4, 2, C.SKIN).fillBox(-3, -14, -3, 3, -9, 3, C.IRON_D).fillBox(-3, -9, -3, 3, -9, 3, C.BRASS).fillBox(-2, -16, -2, 2, -15, 2, C.SKIN_D);
    }, { pivot: [0.5, 0.5, 0.5], relief: (g) => rivets(g, [[3, -20], [3, -25]], 7, C.BRASS) });
    if (s < 0) {
      const w = k.node('WeaponSocket_R', arm, [0, -15.5, 1]);
      k.mesh('HammerMesh', w, (g) => {
        g.fillBox(0, 0, -10, 0, 0, 15, C.HIDE).fillBox(-1, -1, -11, 1, 1, -11, C.BRASS).fillBox(-1, -1, 13, 1, 1, 14, C.BRASS);
        g.fillBox(-4, -7, 15, 4, 7, 23, C.IRON_D).fillBox(-5, 4, 14, 5, 6, 24, C.IRON).fillBox(-5, -6, 14, 5, -4, 24, C.IRON).fillBox(-2, -2, 24, 2, 2, 24, C.BRASS);
      }, { pivot: [0.5, 0.5, 0.5] });
      k.lit('HammerFace', w, fire, (g) => g.fillBox(-3, 0, -3, 3, 0, 3, 0), { at: [0, -8, 19] });
      k.lit('HammerRune', w, hot, (g) => g.fillBox(-1, 0, 0, 1, 0, 0, 0).fillBox(0, -1, 0, 0, 1, 0, 0), { pivot: [0.5, 0.5, 0.5], at: [0, 0, 25] });
    }
  }
  k.adopt(common({ torsoY: 9 * V, bobHeight: 0.06, heavy: true }));
  // Marcha de rey: martillo al hombro, la panza va de lado a lado y cada pisada lo sacude
  k.gait('Walk', 1.8, (w) => {
    const leg = (at) => { const [a, u] = foot(w + at, 25, 3.4, 0.64); return { p: [0, u, 0], r: [a, 0, 0] }; };
    const thud = Math.max(0, cos(2 * w)) ** 6; // justo al apoyar
    return {
      Torso: { p: [-sin(w + 0.3) * 1.6, 0.4 - thud * 1.4, 0], r: [2 + thud * 3, sin(w) * 6, sin(w + 0.3) * 6] }, Head: [2 + thud * 6, -sin(w) * 6, -sin(w + 0.3) * 5],
      Leg_L: leg(0), Leg_R: leg(PI), Arm_L: [-foot(w, 24, 0, 0.64)[0], 0, 16], Arm_R: [-66 - thud * 3, 0, -34], WeaponSocket_R: [-92 + thud * 4, 0, 0],
      Beard: { r: [-6 + thud * 14, 0, sin(w - 0.4) * 6], s: [1, 1 + thud * 0.25, 1] },
    };
  });
  // Forja en el piso: tres martillazos, cada uno más fuerte, y el horno aviva con cada golpe
  const blow = (t, f) => [
    [t - 0.2, { Torso: { p: [0, f, -1], r: [-8 - f * 5, -10, 0] }, Head: [-6, 0, 0], Arm_R: [-150 - f * 8, 0, -14], WeaponSocket_R: [-10, 0, 0], Arm_L: [-30 - f * 20, 0, 24] }],
    [t, { Torso: { p: [0, -1 - f * 0.4, 1.5], r: [28, 8, 0] }, Head: [-14, 0, 0], Arm_R: [-62, 0, -6], WeaponSocket_R: [46, 0, 0], Arm_L: [14, 0, 30] }, 'hit'],
    [t + 0.08, { Torso: { p: [0, -0.6, 1.4], r: [25, 7, 0] }, Arm_R: [-68, 0, -6], Furnace: { s: [1, 1.2 + f * 0.5, 1] }, Beard: { s: [1, 1.1 + f * 0.3, 1] }, Chimney_L: { s: [1, 1.2 + f * 0.8, 1] }, Chimney_R: { s: [1, 1.2 + f * 0.8, 1] } }],
  ];
  k.act('Ability', 2.2, [...blow(0.45, 0.4), ...blow(0.95, 1), ...blow(1.5, 2)], { release: 1.5, home: HOME });
  // Se le ahoga el horno: se agarra la panza, tiembla, se sienta de golpe y las chimeneas dan la última bocanada
  const FIRES = ['Furnace', 'FurnaceCore', 'Beard', 'Chimney_L', 'Chimney_R'];
  const all = (s) => Object.fromEntries(FIRES.map((n) => [n, { s }]));
  k.act('Death', 3, [
    [0.25, { Torso: { p: [0, 0.6, -1.5], r: [-14, 0, 0] }, Head: [-22, 0, 0], Arm_L: [-50, 0, 34], Arm_R: [-50, 0, -34], WeaponSocket_R: [0, 0, 0], ...all([1, 1.5, 1]) }],
    [0.55, { Torso: { p: [0, -0.6, 0], r: [14, 0, 0] }, Head: [18, 0, 0], Arm_L: [-46, 0, -26], Arm_R: [-20, 0, -20], WeaponSocket_R: [40, 0, 0] }],
    ...[0.68, 0.8, 0.92, 1.04, 1.16].map((t, i) => [t, { Torso: { p: [i % 2 ? 0.5 : -0.5, -0.6, 0], r: [14 - i * 2, 0, i % 2 ? 3 : -3] }, ...all([1, i % 2 ? 0.8 : 1.7, 1]) }]),
    [1.3, { Torso: { p: [0, 0, -1], r: [-6, 0, 0] }, Leg_L: { p: [0, 0, 0], r: [0, 0, 0] }, Leg_R: { p: [0, 0, 0], r: [0, 0, 0] }, Arm_L: [-30, 0, 40], Arm_R: [-30, 0, -46] }],
    [1.62, { Torso: { p: [0, -5.4, -4], r: [-10, 0, 0] }, Leg_L: { p: [0, -5.4, -4], r: [-80, 0, 14] }, Leg_R: { p: [0, -5.4, -4], r: [-80, 0, -14] }, Head: [-16, 0, 0], Arm_L: [18, 0, 26], Arm_R: [6, 0, -44], WeaponSocket_R: [-18, 0, 0] }, 'hit'],
    [1.74, { Torso: { p: [0, -4.8, -4], r: [-4, 0, 0] } }], [1.9, { Torso: { p: [0, -5.4, -4], r: [-6, 0, 0] }, ...all([1, 0.5, 1]) }], [2.1, { Chimney_L: { s: [1.2, 1.6, 1.2] }, Chimney_R: { s: [1.2, 1.6, 1.2] } }],
    [2.45, { Torso: { p: [0, -5.6, -4], r: [12, 0, 4] }, Head: [32, 0, 8], Arm_L: [-4, 0, 22], Arm_R: [-20, 0, -48], WeaponSocket_R: [2, 0, 0] }], [2.65, all(OUT)],
  ], { home: HOME });
  k.flicker(['Furnace', 'Beard', 'Chimney_L', 'Chimney_R'], 0.2);
  return k.done(['Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R']);
}
