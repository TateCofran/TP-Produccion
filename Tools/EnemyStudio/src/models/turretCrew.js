import * as THREE from 'three';
import { positionTrack, rotationTrack, scaleTrack } from '../enemies/animHelpers.js';
import { VoxelGrid, createVoxelPaletteMaterial } from '../enemies/voxelBuilder.js';

const CV = 0.042; // ~0.46 m de alto, proporción chica junto a las torretas gigantes

const CREW_PALETTE = [
  '#f0c29e', // 0: Piel
  '#cf9a74', // 1: Piel sombra
  '#4d3524', // 2: Barba / pelo castaño
  '#2c3442', // 3: Pantalón / botas oscuras
  '#3478c6', // 4: Túnica azul (ingeniero)
  '#9c2828', // 5: Túnica roja (artillero / fuego / guerra)
  '#5a2c8a', // 6: Túnica púrpura (técnico arcano / rift / tesla)
  '#eae4d8', // 7: Túnica blanca (acólito Purifier / Energy)
  '#222630', // 8: Capucha oscura (verdugo / reaper)
  '#d9a838', // 9: Casco / gafas de bronce / oro
  '#7e8a9c', // 10: Casco de acero / llave inglesa
  '#c97834', // 11: Mochila / cinturón cuero
  '#38e8ff', // 12: Lente / cristal celeste
  '#ff7a22', // 13: Brasa / munición ígnea
  '#e048ff', // 14: Cristal violeta
];

const CC = {
  SKIN: 0, SKIN_D: 1, HAIR: 2, PANTS: 3,
  BLUE: 4, RED: 5, PURPLE: 6, WHITE: 7, DARK: 8,
  GOLD: 9, STEEL: 10, LEATHER: 11, CYAN: 12, FIRE: 13, VIOLET: 14,
};

let sharedCrewMat = null;
function getCrewMaterial() {
  if (!sharedCrewMat) {
    sharedCrewMat = createVoxelPaletteMaterial('Mat_TurretCrewVoxel', CREW_PALETTE, {
      kinds: 'skin skin fur leather cloth cloth cloth cloth cloth metal metal leather glow glow glow',
      roughness: 0.85,
      metalness: 0.08,
    });
    sharedCrewMat.material.userData.shared = true;
  }
  return sharedCrewMat;
}

/**
 * Crea un enano / personita Voxel articulada (operario o ayudante de torreta).
 */
export function createTinyCrewMember(prefix, { role = 'engineer', prop = 'none' } = {}) {
  const { material, colorCount } = getCrewMaterial();
  const tunicColor = {
    engineer: CC.BLUE,
    fire: CC.RED,
    arcane: CC.PURPLE,
    acolyte: CC.WHITE,
    dark: CC.DARK,
  }[role] ?? CC.BLUE;

  const hatColor = {
    engineer: CC.GOLD,
    fire: CC.STEEL,
    arcane: CC.PURPLE,
    acolyte: CC.GOLD,
    dark: CC.DARK,
  }[role] ?? CC.GOLD;

  const root = new THREE.Group();
  root.name = prefix;

  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? 1 : -1;
    const leg = new THREE.Group();
    leg.name = `${prefix}_Leg_${side}`;
    leg.position.set(sign * 1.1 * CV, 3 * CV, 0);

    const lg = new VoxelGrid();
    lg.fillBox(0, 0, 0, 0, 2, 1, CC.PANTS);
    lg.set(0, 0, 2, CC.PANTS);
    leg.add(lg.buildMesh(`${prefix}_LegMesh_${side}`, material, CV, [0.5, 3, 0.5], colorCount, {
      relief: (g) => g.fillBox(-1, 0, 4, 2, 1, 5, CC.LEATHER).fillBox(-1, 2, -1, 2, 2, 4, CC.LEATHER),
    }));
    root.add(leg);
  }

  const torso = new THREE.Group();
  torso.name = `${prefix}_Torso`;
  torso.position.set(0, 3 * CV, 0);
  root.add(torso);

  const tg = new VoxelGrid();
  tg.fillBox(-2, 0, -1, 2, 4, 1, tunicColor);
  tg.fillBox(-2, 0, -1, 2, 0, 1, CC.LEATHER);
  tg.set(0, 0, 1, CC.GOLD);
  tg.fillBox(-1, 1, -2, 1, 3, -2, CC.LEATHER);
  torso.add(tg.buildMesh(`${prefix}_TorsoMesh`, material, CV, [0.5, 0, 0.5], colorCount, {
    relief: (g) => g
      .mir(5, 0, -2, 6, 2, 3, CC.LEATHER) // Bolsitos del cinturón
      .mir(2, 3, 4, 3, 9, 4, CC.LEATHER)  // Tiradores
      .fillBox(-2, 7, -5, 3, 8, -5, CC.GOLD),
  }));

  const head = new THREE.Group();
  head.name = `${prefix}_Head`;
  head.position.set(0, 5 * CV, 0);
  torso.add(head);

  const hg = new VoxelGrid();
  hg.fillBox(-2, 0, -2, 2, 3, 2, CC.SKIN);
  hg.fillBox(-2, 0, 2, 2, 1, 2, CC.HAIR);
  hg.set(-1, 2, 2, CC.PANTS);
  hg.set(1, 2, 2, CC.PANTS);
  hg.fillBox(-2, 3, -2, 2, 4, 2, hatColor);
  if (role === 'engineer' || role === 'fire') {
    hg.set(-1, 3, 2, CC.CYAN);
    hg.set(1, 3, 2, CC.CYAN);
  } else if (role === 'arcane') {
    hg.fillBox(-1, 5, -2, 1, 6, 0, CC.PURPLE);
    hg.set(0, 3, 2, CC.VIOLET);
  }
  head.add(hg.buildMesh(`${prefix}_HeadMesh`, material, CV, [0.5, 0, 0.5], colorCount, {
    relief(g) {
      g.fillBox(0, 3, 6, 1, 4, 6, CC.SKIN_D).fillBox(-2, -1, 6, 3, 2, 6, CC.HAIR).mir(4, 0, 5, 5, 0, 5, CC.HAIR);
      if (role === 'arcane') {
        // Sombrero de punta con ala
        g.fillBox(-6, 6, -6, 7, 6, 7, hatColor).fillBox(-1, 14, -4, 2, 15, -1, hatColor).fillBox(0, 16, -5, 1, 17, -4, hatColor);
        g.fillBox(-4, 7, 6, 5, 7, 6, CC.VIOLET);
      } else if (role === 'dark') {
        // Capucha que cae a los costados
        g.mir(5, 0, -4, 6, 8, 3, hatColor).fillBox(-4, 0, -5, 5, 8, -5, hatColor).fillBox(-2, 10, -5, 3, 11, 1, hatColor);
      } else if (role === 'acolyte') {
        g.mir(5, 6, -4, 5, 6, 5, hatColor).fillBox(-1, 10, 4, 2, 12, 5, hatColor);
      } else {
        // Casco con ala y cresta
        g.fillBox(-5, 6, -5, 6, 6, 7, hatColor).fillBox(0, 10, -4, 1, 11, 4, role === 'fire' ? CC.RED : CC.STEEL);
      }
    },
  }));

  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? 1 : -1;
    const arm = new THREE.Group();
    arm.name = `${prefix}_Arm_${side}`;
    arm.position.set(sign * 2.6 * CV, 4 * CV, 0);

    const ag = new VoxelGrid();
    ag.fillBox(0, -3, 0, 0, 0, 0, tunicColor);
    ag.set(0, -4, 0, CC.SKIN);

    if (side === 'R' && prop === 'wrench') {
      ag.fillBox(0, -4, 1, 0, -4, 4, CC.STEEL);
      ag.fillBox(-1, -4, 4, 1, -4, 4, CC.STEEL);
    } else if (side === 'R' && prop === 'torch') {
      ag.fillBox(0, -4, 1, 0, -1, 1, CC.LEATHER);
      ag.set(0, 0, 1, CC.FIRE);
    } else if (side === 'R' && prop === 'ammo') {
      ag.fillBox(-1, -4, 1, 1, -2, 3, CC.PANTS);
      ag.set(0, -1, 2, CC.FIRE);
    } else if (side === 'R' && prop === 'crystal') {
      ag.fillBox(0, -4, 1, 0, -2, 2, CC.CYAN);
    } else if (side === 'R' && prop === 'rift') {
      ag.fillBox(0, -4, 1, 0, -2, 2, CC.VIOLET);
    }

    arm.add(ag.buildMesh(`${prefix}_ArmMesh_${side}`, material, CV, [0.5, 0.5, 0.5], colorCount, {
      relief: (g) => g.fillBox(-1, -5, -1, 2, -4, 2, CC.LEATHER), // Puño del guante
    }));
    torso.add(arm);
  }

  return root;
}

// ============================================================================
// RUTINAS ESPECÍFICAS DE ENANOS SEGÚN LA TORRETA (Idle y Fire diferenciados!)
// ============================================================================

/**
 * 1. MECÁNICO / HERRERO:
 * - Idle: inspecciona la base de la torreta y martilla/ajusta tuercas con la llave inglesa.
 * - Fire: bombeo rápido de engranajes / ajustes frenéticos para sostener el fuego!
 */
export function makeMechanicTracks(prefix, pos, faceYaw, duration, firing = false) {
  const [x, y, z] = pos;
  if (firing) {
    const t = [0, 0.25, 0.5, 0.75, 1.0].map((f) => f * duration);
    return [
      positionTrack(prefix, [0, duration], [[x, y, z], [x, y, z]]),
      rotationTrack(prefix, [0, duration], [[0, faceYaw, 0], [0, faceYaw, 0]]),
      rotationTrack(`${prefix}_Torso`, t, [[12, 0, 0], [26, -8, 0], [12, 0, 0], [26, 8, 0], [12, 0, 0]]),
      rotationTrack(`${prefix}_Arm_R`, t, [[-125, 0, -10], [-32, 0, -8], [-125, 0, -10], [-32, 0, -8], [-125, 0, -10]]),
      rotationTrack(`${prefix}_Arm_L`, t, [[-45, 0, 12], [-95, 0, 14], [-45, 0, 12], [-95, 0, 14], [-45, 0, 12]]),
    ];
  }
  const t = [0, 0.2, 0.35, 0.5, 0.65, 0.85, 1.0].map((f) => f * duration);
  return [
    positionTrack(prefix, [0, duration], [[x, y, z], [x, y, z]]),
    rotationTrack(prefix, [0, duration], [[0, faceYaw, 0], [0, faceYaw, 0]]),
    rotationTrack(`${prefix}_Torso`, t, [[6, 0, 0], [18, 0, 0], [12, 0, 0], [18, 0, 0], [8, 0, 0], [-4, 0, 0], [6, 0, 0]]),
    rotationTrack(`${prefix}_Head`, t, [[0, 0, 0], [10, 0, 0], [10, 0, 0], [10, 0, 0], [0, 18, 0], [-8, -12, 0], [0, 0, 0]]),
    rotationTrack(`${prefix}_Arm_R`, t, [[-45, 0, -8], [-118, 0, -10], [-40, 0, -8], [-118, 0, -10], [-40, 0, -8], [-25, 0, -14], [-45, 0, -8]]),
    rotationTrack(`${prefix}_Arm_L`, t, [[-35, 0, 10], [-45, 0, 12], [-35, 0, 10], [-45, 0, 12], [-20, 0, 10], [-15, 0, 12], [-35, 0, 10]]),
  ];
}

/**
 * 2. CARGADOR DE MUNICIÓN / COMBUSTIBLE:
 * - Idle: se agacha revisando/acomodando proyectiles o combustible y mira hacia arriba a la torreta.
 * - Fire: levanta la carga bien alto hacia la torreta para recargarla y luego se agacha cubriéndose de la explosión!
 */
export function makeLoaderTracks(prefix, pos, faceYaw, duration, firing = false) {
  const [x, y, z] = pos;
  if (firing) {
    const t = [0, 0.22, 0.48, 0.72, 1.0].map((f) => f * duration);
    return [
      positionTrack(prefix, t, [[x, y, z], [x, y + 0.04, z], [x, y, z], [x, y - 0.02, z], [x, y, z]]),
      rotationTrack(prefix, [0, duration], [[0, faceYaw, 0], [0, faceYaw, 0]]),
      rotationTrack(`${prefix}_Torso`, t, [[28, 0, 0], [-18, 0, 0], [34, 0, 0], [38, 0, 0], [28, 0, 0]]),
      rotationTrack(`${prefix}_Arm_R`, t, [[-30, 0, -10], [-148, 0, -14], [-115, 35, -18], [-115, 35, -18], [-30, 0, -10]]),
      rotationTrack(`${prefix}_Arm_L`, t, [[-30, 0, 10], [-148, 0, 14], [-115, -35, 18], [-115, -35, 18], [-30, 0, 10]]),
    ];
  }
  const t = [0, 0.28, 0.55, 0.8, 1.0].map((f) => f * duration);
  return [
    positionTrack(prefix, [0, duration], [[x, y, z], [x, y, z]]),
    rotationTrack(prefix, [0, duration], [[0, faceYaw, 0], [0, faceYaw, 0]]),
    rotationTrack(`${prefix}_Torso`, t, [[0, 0, 0], [32, -12, 0], [10, 0, 0], [24, 12, 0], [0, 0, 0]]),
    rotationTrack(`${prefix}_Head`, t, [[0, 0, 0], [16, 0, 0], [-22, 0, 0], [12, 0, 0], [0, 0, 0]]),
    rotationTrack(`${prefix}_Arm_R`, t, [[-25, 0, -8], [-65, 0, -12], [-90, 0, -10], [-55, 0, -12], [-25, 0, -8]]),
    rotationTrack(`${prefix}_Arm_L`, t, [[-25, 0, 8], [-65, 0, 12], [-90, 0, 10], [-55, 0, 12], [-25, 0, 8]]),
  ];
}

/**
 * 3. OJEADOR / SEÑALERO (Sniper / Rift Cannon):
 * - Idle: ojea el horizonte de izquierda a derecha llevándose la mano a la visera.
 * - Fire: señala con fuerza hacia el blanco (+Z) y se agacha por la onda expansiva!
 */
export function makeSpotterTracks(prefix, pos, faceYaw, duration, firing = false) {
  const [x, y, z] = pos;
  if (firing) {
    const t = [0, 0.25, 0.55, 0.8, 1.0].map((f) => f * duration);
    return [
      positionTrack(prefix, [0, duration], [[x, y, z], [x, y, z]]),
      rotationTrack(prefix, [0, duration], [[0, faceYaw, 0], [0, faceYaw, 0]]),
      rotationTrack(`${prefix}_Torso`, t, [[12, 0, 0], [22, -10, 0], [-14, 0, 0], [6, 0, 0], [12, 0, 0]]),
      rotationTrack(`${prefix}_Arm_R`, t, [[-88, 0, -6], [-96, 0, -4], [-130, 0, -24], [-88, 0, -6], [-88, 0, -6]]),
      rotationTrack(`${prefix}_Arm_L`, t, [[-20, 0, 14], [-35, 0, 22], [-125, -35, 22], [-20, 0, 14], [-20, 0, 14]]),
    ];
  }
  const t = [0, 0.25, 0.5, 0.75, 1.0].map((f) => f * duration);
  return [
    positionTrack(prefix, [0, duration], [[x, y, z], [x, y, z]]),
    rotationTrack(prefix, [0, duration], [[0, faceYaw, 0], [0, faceYaw, 0]]),
    rotationTrack(`${prefix}_Head`, t, [[0, -28, 0], [0, 0, 0], [0, 28, 0], [0, 0, 0], [0, -28, 0]]),
    rotationTrack(`${prefix}_Torso`, t, [[4, -14, 0], [2, 0, 0], [4, 14, 0], [2, 0, 0], [4, -14, 0]]),
    rotationTrack(`${prefix}_Arm_L`, t, [[-128, -28, 16], [-128, -28, 16], [-128, -28, 16], [-25, 0, 12], [-128, -28, 16]]),
    rotationTrack(`${prefix}_Arm_R`, t, [[-18, 0, -10], [-24, 0, -12], [-18, 0, -10], [-30, 0, -14], [-18, 0, -10]]),
  ];
}

/**
 * 4. ACÓLITO / CANALIZADOR ARCANO (Energy / Purifier / Reaper / Tesla):
 * - Idle: frente al cristal/núcleo, alza y baja ambos brazos en cadencia mística canalizando energía.
 * - Fire: extiende brazos en sobrecarga mágica bombeando poder hacia la torre!
 */
export function makeChannelerTracks(prefix, pos, faceYaw, duration, firing = false) {
  const [x, y, z] = pos;
  if (firing) {
    const t = [0, 0.25, 0.55, 0.85, 1.0].map((f) => f * duration);
    return [
      positionTrack(prefix, t, [[x, y, z], [x, y + 0.06, z], [x, y + 0.08, z], [x, y, z], [x, y, z]]),
      rotationTrack(prefix, [0, duration], [[0, faceYaw, 0], [0, faceYaw, 0]]),
      rotationTrack(`${prefix}_Torso`, t, [[0, 0, 0], [-18, 0, 0], [14, 0, 0], [-10, 0, 0], [0, 0, 0]]),
      rotationTrack(`${prefix}_Arm_L`, t, [[-70, 0, 24], [-152, 0, 36], [-95, 0, 18], [-145, 0, 32], [-70, 0, 24]]),
      rotationTrack(`${prefix}_Arm_R`, t, [[-70, 0, -24], [-152, 0, -36], [-95, 0, -18], [-145, 0, -32], [-70, 0, -24]]),
      rotationTrack(`${prefix}_Head`, t, [[0, 0, 0], [-26, 0, 0], [-14, 0, 0], [-20, 0, 0], [0, 0, 0]]),
    ];
  }
  const t = [0, 0.35, 0.65, 1.0].map((f) => f * duration);
  return [
    positionTrack(prefix, [0, duration], [[x, y, z], [x, y, z]]),
    rotationTrack(prefix, [0, duration], [[0, faceYaw, 0], [0, faceYaw, 0]]),
    rotationTrack(`${prefix}_Torso`, t, [[4, 0, 0], [-10, 0, 0], [8, 0, 0], [4, 0, 0]]),
    rotationTrack(`${prefix}_Head`, t, [[-8, 0, 0], [-22, 0, 0], [6, 0, 0], [-8, 0, 0]]),
    rotationTrack(`${prefix}_Arm_L`, t, [[-55, 0, 16], [-128, 0, 28], [-65, 0, 18], [-55, 0, 16]]),
    rotationTrack(`${prefix}_Arm_R`, t, [[-55, 0, -16], [-128, 0, -28], [-65, 0, -18], [-55, 0, -16]]),
  ];
}

/**
 * 5. HERALDO DE GUERRA (War Banner / Warden):
 * - Idle: sostiene la antorcha/estandarte en guardia orgullosa, agitándola suavemente y vigilando.
 * - Fire: salta arengando a los aliados agitando ambos brazos arriba en un grito de guerra!
 */
export function makeHeraldTracks(prefix, pos, faceYaw, duration, firing = false) {
  const [x, y, z] = pos;
  if (firing) {
    const t = [0, 0.25, 0.5, 0.75, 1.0].map((f) => f * duration);
    return [
      positionTrack(prefix, t, [[x, y, z], [x, y + 0.14, z], [x, y, z], [x, y + 0.14, z], [x, y, z]]),
      rotationTrack(prefix, [0, duration], [[0, faceYaw, 0], [0, faceYaw, 0]]),
      rotationTrack(`${prefix}_Torso`, t, [[0, 0, 0], [-14, 0, 0], [8, 0, 0], [-14, 0, 0], [0, 0, 0]]),
      rotationTrack(`${prefix}_Arm_R`, t, [[-110, 0, -18], [-168, 0, -28], [-115, 0, -18], [-168, 0, -28], [-110, 0, -18]]),
      rotationTrack(`${prefix}_Arm_L`, t, [[-40, 0, 16], [-155, 0, 32], [-55, 0, 20], [-155, 0, 32], [-40, 0, 16]]),
    ];
  }
  const t = [0, 0.33, 0.66, 1.0].map((f) => f * duration);
  return [
    positionTrack(prefix, [0, duration], [[x, y, z], [x, y, z]]),
    rotationTrack(prefix, [0, duration], [[0, faceYaw, 0], [0, faceYaw, 0]]),
    rotationTrack(`${prefix}_Head`, t, [[0, -16, 0], [0, 18, 0], [0, -12, 0], [0, -16, 0]]),
    rotationTrack(`${prefix}_Arm_R`, t, [[-95, 0, -14], [-118, 0, -22], [-90, 0, -12], [-95, 0, -14]]),
    rotationTrack(`${prefix}_Arm_L`, t, [[-18, 0, 12], [-28, 0, 16], [-14, 0, 10], [-18, 0, 12]]),
  ];
}

/**
 * 6. CENTINELA DE POSTA RECTA (Warden / War Banner / Guillotine):
 * - Idle: hace posta recta de ida y vuelta sobre un flanco de la torreta (sin girar en círculos).
 * - Fire: se planta firme mirando hacia el frente en postura defensiva!
 */
export function makeGuardBeatTracks(prefix, startPos, endPos, yawForward, yawBack, duration, firing = false) {
  if (firing) {
    const mid = [(startPos[0] + endPos[0]) / 2, startPos[1], (startPos[2] + endPos[2]) / 2];
    const t = [0, 0.3, 0.65, 1.0].map((f) => f * duration);
    return [
      // Sale y vuelve al inicio de la posta (primer cuadro de Idle): sin teletransporte entre clips
      positionTrack(prefix, [0, 0.2, 0.78, 1].map((f) => f * duration), [startPos, mid, mid, startPos]),
      rotationTrack(prefix, [0, 0.2, 0.78, 1].map((f) => f * duration), [[0, yawForward, 0], [0, 0, 0], [0, 0, 0], [0, yawForward, 0]]),
      rotationTrack(`${prefix}_Torso`, t, [[8, 0, 0], [20, 0, 0], [14, 0, 0], [8, 0, 0]]),
      rotationTrack(`${prefix}_Arm_R`, t, [[-70, 0, -10], [-120, 0, -18], [-85, 0, -12], [-70, 0, -10]]),
      rotationTrack(`${prefix}_Arm_L`, t, [[-55, -20, 16], [-72, -25, 22], [-60, -20, 16], [-55, -20, 16]]),
    ];
  }
  const t = [0, 0.42, 0.5, 0.92, 1.0].map((f) => f * duration);
  const steps = 8;
  const tStep = [];
  const legL = [];
  const legR = [];
  for (let i = 0; i <= steps; i++) {
    tStep.push((i / steps) * duration);
    const s = i % 2 === 0 ? 28 : -28;
    legL.push([s, 0, 0]);
    legR.push([-s, 0, 0]);
  }
  return [
    positionTrack(prefix, t, [startPos, endPos, endPos, startPos, startPos]),
    rotationTrack(prefix, t, [[0, yawForward, 0], [0, yawForward, 0], [0, yawBack, 0], [0, yawBack, 0], [0, yawForward, 0]]),
    rotationTrack(`${prefix}_Leg_L`, tStep, legL),
    rotationTrack(`${prefix}_Leg_R`, tStep, legR),
    rotationTrack(`${prefix}_Arm_R`, [0, duration], [[-42, 0, -10], [-42, 0, -10]]),
  ];
}

/**
 * Pistas de animación diferenciadas para el OPERARIO montado en la torreta.
 * @param {'gunner'|'sniper'|'winch'|'lanyard'} style
 */
export function makeOperatorTracks(prefix, duration = 2.4, firing = false, style = 'gunner') {
  const t = [0, 0.22, 0.48, 0.76, 1.0].map((f) => f * duration);

  if (style === 'sniper') {
    if (firing) {
      return [
        rotationTrack(`${prefix}_Torso`, t, [[24, 0, 0], [-18, 0, 0], [8, 0, 0], [22, 0, 0], [24, 0, 0]]),
        rotationTrack(`${prefix}_Head`, t, [[-12, 0, 0], [-28, 0, 0], [-6, 0, 0], [-12, 0, 0], [-12, 0, 0]]),
        rotationTrack(`${prefix}_Arm_L`, t, [[-72, 0, 8], [-45, 0, 14], [-68, 0, 8], [-72, 0, 8], [-72, 0, 8]]),
        rotationTrack(`${prefix}_Arm_R`, t, [[-72, 0, -8], [-42, 0, -14], [-68, 0, -8], [-72, 0, -8], [-72, 0, -8]]),
      ];
    }
    return [
      rotationTrack(`${prefix}_Torso`, t, [[22, 0, 0], [26, 4, 0], [22, 0, 0], [26, -4, 0], [22, 0, 0]]),
      rotationTrack(`${prefix}_Head`, t, [[-12, 0, 0], [-14, 5, 0], [-12, 0, 0], [-14, -5, 0], [-12, 0, 0]]),
      rotationTrack(`${prefix}_Arm_L`, t, [[-70, 0, 8], [-74, 0, 8], [-70, 0, 8], [-74, 0, 8], [-70, 0, 8]]),
      rotationTrack(`${prefix}_Arm_R`, t, [[-70, 0, -8], [-74, 0, -8], [-70, 0, -8], [-74, 0, -8], [-70, 0, -8]]),
    ];
  }

  if (style === 'winch') {
    if (firing) {
      return [
        rotationTrack(`${prefix}_Torso`, t, [[12, 0, 0], [-18, 0, 0], [22, 0, 0], [16, 0, 0], [12, 0, 0]]),
        rotationTrack(`${prefix}_Arm_R`, t, [[-48, 0, -10], [-130, 0, -16], [-32, 0, -10], [-95, 0, -14], [-48, 0, -10]]),
        rotationTrack(`${prefix}_Arm_L`, t, [[-60, 0, 10], [-40, 0, 14], [-115, 0, 12], [-50, 0, 10], [-60, 0, 10]]),
      ];
    }
    return [
      rotationTrack(`${prefix}_Torso`, t, [[8, -6, 0], [18, 6, 0], [8, -6, 0], [18, 6, 0], [8, -6, 0]]),
      rotationTrack(`${prefix}_Arm_R`, t, [[-40, 0, -10], [-98, 0, -14], [-40, 0, -10], [-98, 0, -14], [-40, 0, -10]]),
      rotationTrack(`${prefix}_Arm_L`, t, [[-98, 0, 14], [-40, 0, 10], [-98, 0, 14], [-40, 0, 10], [-98, 0, 14]]),
    ];
  }

  if (style === 'lanyard') {
    if (firing) {
      return [
        rotationTrack(`${prefix}_Torso`, t, [[16, 0, 0], [34, 0, 0], [42, 0, 0], [18, 0, 0], [16, 0, 0]]),
        rotationTrack(`${prefix}_Arm_R`, t, [[-95, 0, -10], [-135, 35, -18], [-135, 35, -18], [-65, 0, -10], [-95, 0, -10]]),
        rotationTrack(`${prefix}_Arm_L`, t, [[-35, 0, 12], [-135, -35, 18], [-135, -35, 18], [-35, 0, 12], [-35, 0, 12]]),
      ];
    }
    return [
      rotationTrack(`${prefix}_Head`, t, [[0, 0, 0], [-16, 18, 0], [0, 0, 0], [-16, -18, 0], [0, 0, 0]]),
      rotationTrack(`${prefix}_Arm_R`, t, [[-82, 0, -12], [-96, 0, -16], [-82, 0, -12], [-74, 0, -10], [-82, 0, -12]]),
    ];
  }

  // 'gunner' por defecto
  if (firing) {
    return [
      rotationTrack(`${prefix}_Torso`, t, [[4, 0, 0], [-16, 0, 0], [12, 0, 0], [4, 0, 0], [4, 0, 0]]),
      rotationTrack(`${prefix}_Arm_L`, t, [[-55, 0, 8], [-98, 0, 12], [-38, 0, 8], [-55, 0, 8], [-55, 0, 8]]),
      rotationTrack(`${prefix}_Arm_R`, t, [[-55, 0, -8], [-108, 0, -12], [-34, 0, -8], [-55, 0, -8], [-55, 0, -8]]),
    ];
  }
  return [
    rotationTrack(`${prefix}_Head`, t, [[0, 0, 0], [4, 16, 0], [0, 0, 0], [4, -16, 0], [0, 0, 0]]),
    rotationTrack(`${prefix}_Arm_L`, t, [[-52, 0, 8], [-66, 0, 10], [-52, 0, 8], [-44, 0, 8], [-52, 0, 8]]),
    rotationTrack(`${prefix}_Arm_R`, t, [[-52, 0, -8], [-44, 0, -8], [-52, 0, -8], [-66, 0, -10], [-52, 0, -8]]),
  ];
}

/**
 * Genera clips estándar de CONSTRUCCIÓN (Build) y DESTRUCCIÓN (Destroy) para cualquier torreta.
 */
export function makeTurretLifecycleClips({
  headName = 'TurretHead',
  headY = 0.58,
  headZ = 0,
  barrelName = null,
  crewNames = [],
  projectileNames = [],
}) {
  const bT = [0, 0.35, 0.55, 0.85, 1.02, 1.15];
  const buildTracks = [
    positionTrack('Base', bT, [
      [0, -0.65, 0],
      [0, 0.06, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]),
    scaleTrack('Base', bT, [
      [0.2, 0.1, 0.2],
      [1.08, 1.06, 1.08],
      [1, 1, 1],
      [1, 1, 1],
      [1, 1, 1],
      [1, 1, 1],
    ]),
  ];

  if (headName) {
    buildTracks.push(
      positionTrack(headName, bT, [
        [0, headY + 1.15, headZ],
        [0, headY + 1.15, headZ],
        [0, headY + 0.85, headZ],
        [0, headY - 0.04, headZ],
        [0, headY + 0.04, headZ],
        [0, headY, headZ],
      ]),
      scaleTrack(headName, bT, [
        0.01,
        0.01,
        0.5,
        [1.1, 0.92, 1.1],
        [0.98, 1.04, 0.98],
        1,
      ]),
      rotationTrack(headName, bT, [
        [0, -140, 0],
        [0, -140, 0],
        [0, -60, 0],
        [0, 8, 0],
        [0, 0, 0],
        [0, 0, 0],
      ])
    );
  }

  if (barrelName) {
    buildTracks.push(scaleTrack(barrelName, bT, [0.01, 0.01, 0.01, 0.6, 1.08, 1]));
  }
  for (const cname of crewNames) {
    buildTracks.push(scaleTrack(cname, bT, [0.01, 0.01, 0.01, 0.01, 1.12, 1]));
  }
  for (const pname of projectileNames) {
    buildTracks.push(scaleTrack(pname, [0, 1.15], [0.001, 0.001]));
  }

  const dT = [0, 0.12, 0.24, 0.45, 0.72, 1.25];
  const destroyTracks = [
    positionTrack('Base', dT, [
      [0, 0, 0],
      [0.06, 0, -0.04],
      [-0.06, 0, 0.05],
      [0, -0.04, 0],
      [0, -0.14, 0],
      [0, -0.14, 0],
    ]),
    rotationTrack('Base', dT, [
      [0, 0, 0],
      [3, 0, -4],
      [-4, 0, 4],
      [8, 6, -10],
      [12, 8, -14],
      [12, 8, -14],
    ]),
    scaleTrack('Base', dT, [
      1,
      [1.04, 0.96, 1.04],
      [1.06, 0.9, 1.06],
      [1.02, 0.62, 1.02],
      [0.95, 0.34, 0.95],
      [0.95, 0.34, 0.95],
    ]),
  ];

  if (headName) {
    destroyTracks.push(
      positionTrack(headName, dT, [
        [0, headY, headZ],
        [0.05, headY + 0.04, headZ],
        [-0.05, headY + 0.45, headZ + 0.08],
        [0.26, headY + 0.52, headZ + 0.22],
        [0.44, 0.16, headZ + 0.38],
        [0.44, 0.16, headZ + 0.38],
      ]),
      rotationTrack(headName, dT, [
        [0, 0, 0],
        [6, 10, -8],
        [-18, 35, -24],
        [38, 72, -52],
        [82, 95, -68],
        [82, 95, -68],
      ]),
      scaleTrack(headName, dT, [1, 1, 1.05, 0.92, 0.72, 0.72])
    );
  }

  if (barrelName) {
    destroyTracks.push(scaleTrack(barrelName, dT, [1, 1, 1, 0.6, 0.05, 0.05]));
  }
  for (const cname of crewNames) {
    destroyTracks.push(scaleTrack(cname, dT, [1, 1, 0.9, 0.35, 0.01, 0.01]));
  }
  for (const pname of projectileNames) {
    destroyTracks.push(scaleTrack(pname, [0, 1.25], [0.001, 0.001]));
  }

  return [
    new THREE.AnimationClip('Build', 1.15, buildTracks),
    new THREE.AnimationClip('Destroy', 1.25, destroyTracks),
  ];
}
