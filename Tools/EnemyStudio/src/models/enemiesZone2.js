import * as THREE from 'three';
import { addAbilityReleaseNode, enableShadows, makeAbilityReleaseTrack, makeBipedClips, makeGlowMaterial, positionTrack, rotationTrack, scaleTrack } from '../enemies/animHelpers.js';
import { VoxelGrid, createVoxelPaletteMaterial } from '../enemies/voxelBuilder.js';
import { ZONE2_RELIEF } from './relief/zone2Relief.js';

// Paleta enriquecida Zona 2 (Legión No-Muerta / Esqueletos / Nigromancia)
const Z2_PALETTE = [
  '#f0ead8', // 0: Hueso marfil claro
  '#cbc2aa', // 1: Hueso medio
  '#8c826c', // 2: Hueso sombra
  '#1d202a', // 3: Armadura negra
  '#3e4456', // 4: Acero oscuro
  '#b8c3d4', // 5: Acero brillo
  '#e3b53f', // 6: Oro antiguo
  '#4c2a72', // 7: Túnica púrpura
  '#28143e', // 8: Púrpura oscuro
  '#7c48b8', // 9: Púrpura claro / ribete
  '#5d3c25', // 10: Madera vieja
  '#7a4229', // 11: Óxido / cobre
  '#111319', // 12: Hueco / sombra profunda
  '#2ad6c8', // 13: Cian espectral
  '#38e872', // 14: Verde necrótico
  '#a81c2c', // 15: Penacho / acento carmesí
  '#d8cba8', // 16: Pergamino (grimorio)
];

const C = {
  BONE_L: 0, BONE: 1, BONE_D: 2,
  BLACK: 3, STEEL_D: 4, STEEL_L: 5,
  GOLD: 6, PURPLE: 7, PURPLE_D: 8, PURPLE_L: 9,
  WOOD: 10, RUST: 11, DARK: 12, CYAN: 13, NECRO: 14,
  CRIMSON: 15, PARCHMENT: 16,
};

function makeZ2Material(name) {
  return createVoxelPaletteMaterial(name, Z2_PALETTE, {
    roughness: 0.8,
    metalness: 0.14,
    kinds: 'bone bone bone metal metal metal metal cloth cloth cloth wood metal glow glow glow cloth -',
    relief: ZONE2_RELIEF[name],
    names: C,
  });
}

// ============================================================================
// 6. ESQUELETO (MÁS DETALLE EN CABEZA Y CUERPO + MUERTE EN PILA DE HUESOS)
// ============================================================================
export function buildEsqueleto() {
  const V = 0.046; // Grilla más fina para cráneo esculpido, dientes, grietas y casco oxidado
  const root = new THREE.Group();
  root.name = 'Esqueleto_Root';

  const { material: mat, colorCount } = makeZ2Material('Mat_EsqueletoVoxel');
  const eyeMat = makeGlowMaterial('Mat_EsqueletoEye', 0x55f0ff, 0x00c8e0, 1.65);

  function createLeg(side) {
    const sign = side === 'L' ? 1 : -1;
    const leg = new THREE.Group();
    leg.name = `Leg_${side}`;
    leg.position.set(sign * 2.6 * V, 11 * V, 0);

    const g = new VoxelGrid();
    // Pie huesudo con dedos
    g.fillBox(-1, 0, -1, 1, 0, 2, C.BONE_D);
    g.set(0, 0, 3, C.BONE);
    // Tibia + rótula esculpida + fémur + greba rota en una pierna
    g.fillBox(0, 1, 0, 0, 10, 0, C.BONE);
    g.fillBox(-1, 5, 0, 1, 6, 1, C.BONE_L); // Rótula
    if (side === 'L') {
      g.fillBox(-1, 2, 0, 1, 4, 1, C.RUST); // Greba oxidada asimétrica
    }
    leg.add(g.buildMesh(`LegMesh_${side}`, mat, V, [0.5, 11, 0.5], colorCount));
    return leg;
  }
  root.add(createLeg('L'), createLeg('R'));

  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 11 * V, 0);
  root.add(torso);

  const tg = new VoxelGrid();
  // Pelvis ósea esculpida + cinturón de cuero con hebilla oxidada
  tg.fillBox(-3, 0, -1, 3, 2, 1, C.BONE);
  tg.clear(0, 0, 1);
  tg.clearSymX(2, 1, 1);
  tg.fillBox(-3, 2, -2, 3, 2, 2, C.WOOD);
  tg.set(0, 2, 2, C.RUST);
  // Columna vertebral marcada
  tg.fillBox(0, 3, -1, 0, 10, -1, C.BONE_D);
  // Caja torácica voxel detallada con 4 pares de costillas y esternón
  for (const ry of [4, 6, 8, 10]) {
    tg.fillBox(-3, ry, -1, 3, ry, 2, C.BONE_L);
    tg.clearBox(-2, ry, 0, 2, ry, 1);
  }
  tg.fillBox(0, 6, 2, 0, 10, 2, C.BONE);
  // Clavículas + hombrera oxidada desgarrada en hombro izquierdo
  tg.fillBox(-4, 10, -1, 4, 10, 1, C.BONE_L);
  tg.fillBox(3, 10, -2, 5, 11, 2, C.RUST);
  // Bufanda / trapo viejo en el cuello
  tg.fillBox(-2, 10, -2, 2, 10, -2, C.PURPLE_D);
  torso.add(tg.buildMesh('TorsoMesh', mat, V, [0.5, 0, 0.5], colorCount));

  // CABEZA DE ESQUELETO MUY DETALLADA (pómulos, ceño, dientes, grietas, aro metálico)
  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 11.2 * V, 0.4 * V);
  torso.add(head);

  const hg = new VoxelGrid();
  // Mandíbula inferior articulada/esculpida con dientes marcados
  hg.fillBox(-2, 0, -1, 2, 1, 3, C.BONE);
  hg.clearBox(-1, 1, 0, 1, 1, 2);
  hg.set(-2, 1, 3, C.BONE_L);
  hg.set(0, 1, 3, C.BONE_L);
  hg.set(2, 1, 3, C.BONE_L);
  hg.set(-1, 1, 3, C.DARK);
  hg.set(1, 1, 3, C.DARK);
  // Cráneo con pómulos salientes y bóveda biselada
  hg.fillBox(-3, 2, -3, 3, 7, 3, C.BONE_L);
  hg.fillBoxSymX(3, 2, 1, 4, 4, 3, C.BONE); // Pómulos marcados
  hg.clearBox(-3, 7, -3, -3, 7, 3);
  hg.clearBox(3, 7, -3, 3, 7, 3);
  hg.clearBox(-3, 7, -3, 3, 7, -3);
  // Ceño sobresaliente + cuencas profundas + fosa nasal
  hg.fillBox(-3, 5, 3, 3, 5, 4, C.BONE_L);
  hg.clearBox(-3, 3, 3, -1, 4, 3);
  hg.clearBox(1, 3, 3, 3, 4, 3);
  hg.fillBox(-3, 3, 2, -1, 4, 2, C.DARK);
  hg.fillBox(1, 3, 2, 3, 4, 2, C.DARK);
  hg.fillBox(0, 2, 3, 0, 3, 3, C.DARK); // Nariz hueca
  // Grieta de batalla en la frente + yelmo roto/banda oxidada
  hg.set(1, 6, 3, C.DARK);
  hg.set(2, 7, 2, C.DARK);
  hg.fillBox(-3, 6, -3, 3, 6, 2, C.RUST);
  hg.fillBox(-2, 7, -2, 2, 7, 1, C.STEEL_D);
  head.add(hg.buildMesh('HeadMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const eyeGeo = new THREE.BoxGeometry(1.1 * V, 1.1 * V, 0.6 * V);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(2 * V, 3.6 * V, 2.7 * V);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(-2 * V, 3.6 * V, 2.7 * V);
  head.add(eyeL, eyeR);

  // Brazo izquierdo con rodela reforzada con borde metálico y remaches
  const armL = new THREE.Group();
  armL.name = 'Arm_L';
  armL.position.set(4.8 * V, 9.8 * V, 0);
  const agL = new VoxelGrid();
  agL.fillBox(0, -8, 0, 0, 0, 0, C.BONE);
  agL.set(0, -4, 0, C.BONE_L); // Codo
  agL.fillBox(1, -9, -3, 1, -2, 3, C.WOOD);
  agL.fillBox(1, -9, -3, 1, -2, -3, C.RUST);
  agL.fillBox(1, -9, 3, 1, -2, 3, C.RUST);
  agL.fillBox(1, -9, -2, 1, -9, 2, C.RUST);
  agL.fillBox(1, -2, -2, 1, -2, 2, C.RUST);
  agL.fillBox(2, -6, -1, 2, -5, 1, C.STEEL_D); // Umbo central
  armL.add(agL.buildMesh('ArmMesh_L', mat, V, [0.5, 0.5, 0.5], colorCount));
  torso.add(armL);

  const armR = new THREE.Group();
  armR.name = 'Arm_R';
  armR.position.set(-4.8 * V, 9.8 * V, 0);
  const agR = new VoxelGrid();
  agR.fillBox(0, -8, 0, 0, 0, 0, C.BONE);
  agR.set(0, -4, 0, C.BONE_L);
  armR.add(agR.buildMesh('ArmMesh_R', mat, V, [0.5, 0.5, 0.5], colorCount));
  torso.add(armR);

  const weapon = new THREE.Group();
  weapon.name = 'WeaponSocket_R';
  weapon.position.set(0, -8.2 * V, 0.6 * V);
  armR.add(weapon);
  const sw = new VoxelGrid();
  sw.fillBox(0, 0, -2, 0, 0, 1, C.WOOD);
  sw.fillBox(-2, 0, 2, 2, 0, 2, C.RUST);
  sw.fillBox(0, 0, 3, 0, 0, 13, C.STEEL_D);
  sw.set(0, 0, 7, C.RUST);
  sw.clear(0, 0, 10); // Muesca de espada vieja
  sw.fillBox(0, 0, 11, 0, 0, 14, C.STEEL_L);
  weapon.add(sw.buildMesh('RustSwordMesh', mat, V, [0.5, 0.5, 0.5], colorCount));

  enableShadows(root);
  addAbilityReleaseNode(root);
  const clips = makeBipedClips({
    torsoY: 11 * V,
    walkPeriod: 0.92,
    leanForward: 10,
    strideDeg: 34,
    armSwing: 30,
    bobHeight: 0.04,
    abilityStyle: 'shield',
  });

  // MUERTE ÚNICA ESQUELETO: traqueteo violento y DESARME EN PILA DE HUESOS (la cabeza rueda adelante!)
  const dT = [0, 0.14, 0.28, 0.58, 0.78, 1.4];
  clips[4] = new THREE.AnimationClip('Death', 1.4, [
    positionTrack('Torso', dT, [
      [0, 11 * V, 0],
      [0.05, 11.2 * V, 0],
      [-0.05, 10.6 * V, 0],
      [0, 2.0 * V, 0],
      [0, 1.4 * V, 0],
      [0, 1.4 * V, 0],
    ]),
    rotationTrack('Torso', dT, [
      [0, 0, 0],
      [0, -18, 10],
      [0, 18, -10],
      [82, 0, 14],
      [88, 0, 18],
      [88, 0, 18],
    ]),
    // La cabeza sale despedida hacia adelante y rueda en el piso!
    positionTrack('Head', dT, [
      [0, 11.2 * V, 0.4 * V],
      [0, 12.2 * V, 0.4 * V],
      [0.08, 13.5 * V, 2 * V],
      [0.24, 2.4 * V, 9 * V],
      [0.32, 2.2 * V, 11 * V],
      [0.32, 2.2 * V, 11 * V],
    ]),
    rotationTrack('Head', dT, [[0, 0, 0], [0, 20, -25], [-35, 60, 45], [-95, 140, 85], [-105, 165, 95], [-105, 165, 95]]),
    rotationTrack('Arm_L', dT, [[0, 0, 8], [0, 0, 42], [0, 0, -25], [20, 0, 105], [15, 0, 112], [15, 0, 112]]),
    rotationTrack('Arm_R', dT, [[-12, 0, -8], [0, 0, -45], [0, 0, 25], [-25, 0, -105], [-20, 0, -112], [-20, 0, -112]]),
    rotationTrack('Leg_L', dT, [[0, 0, 0], [0, 0, 12], [0, 0, -12], [75, 25, 40], [88, 30, 48], [88, 30, 48]]),
    rotationTrack('Leg_R', dT, [[0, 0, 0], [0, 0, -12], [0, 0, 12], [-72, -25, -40], [-86, -30, -48], [-86, -30, -48]]),
  ]);

  return { group: root, animations: clips, joints: ['Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R'] };
}

// ============================================================================
// 7. CALAVERA — NUEVA MUERTE: estallido de fuego fatuo, caída de frente con rebote y mandíbula abierta
// ============================================================================
export function buildCalavera() {
  const V = 0.052;
  const root = new THREE.Group();
  root.name = 'Calavera_Root';

  const { material: mat, colorCount } = makeZ2Material('Mat_CalaveraVoxel');
  const flameBright = makeGlowMaterial('Mat_CalaveraFlameBright', 0x68ffaa, 0x12e87a, 2.2);
  const flameTeal = makeGlowMaterial('Mat_CalaveraFlameTeal', 0x26e8ff, 0x00a8c8, 1.8);

  const body = new THREE.Group();
  body.name = 'Torso';
  body.position.set(0, 0.78, 0);
  root.add(body);

  const sg = new VoxelGrid();
  sg.fillBox(-4, 0, -4, 4, 6, 4, C.BONE_L);
  sg.clearBox(-4, 6, -4, -4, 6, 4);
  sg.clearBox(4, 6, -4, 4, 6, 4);
  sg.clearBox(-4, 6, -4, 4, 6, -4);
  sg.clearBox(-4, 5, -4, -4, 5, -4);
  sg.clearBox(4, 5, -4, 4, 5, -4);
  sg.clearBox(-4, 0, -4, 4, 1, -4);
  sg.fillBoxSymX(4, 0, 2, 5, 2, 4, C.BONE);
  sg.fillBoxSymX(2, 4, 4, 4, 5, 5, C.BONE_L);
  sg.fillBox(-1, 3, 4, 1, 4, 5, C.BONE);
  sg.clearBox(-3, 1, 4, -1, 3, 4);
  sg.clearBox(1, 1, 4, 3, 3, 4);
  sg.fillBox(-3, 1, 3, -1, 3, 3, C.DARK);
  sg.fillBox(1, 1, 3, 3, 3, 3, C.DARK);
  sg.fillBox(0, 0, 4, 0, 1, 4, C.DARK);
  sg.set(2, 5, 4, C.DARK);
  sg.set(3, 6, 3, C.DARK);
  sg.fillBox(-4, 5, -3, 4, 6, -2, C.BLACK);
  sg.setSymX(3, 7, -2, C.GOLD);
  for (const s of [1, -1]) {
    sg.fillBox(s * 5, 4, 0, s * 6, 5, 1, C.BONE_D);
    sg.fillBox(s * 6, 6, -2, s * 7, 6, -1, C.BONE);
    sg.set(s * 6, 7, -4, C.BONE_L);
  }
  sg.fillBox(-3, -1, 2, 3, -1, 4, C.BONE_L);
  sg.clear(-2, -1, 4);
  sg.clear(0, -1, 4);
  sg.clear(2, -1, 4);
  body.add(sg.buildMesh('SkullWraithMesh', mat, V, [0.5, 2, 0.5], colorCount));

  const eyeGeo = new THREE.BoxGeometry(1.5 * V, 1.5 * V, 0.9 * V);
  const eyeL = new THREE.Mesh(eyeGeo, flameBright);
  eyeL.name = 'Eye_L';
  eyeL.position.set(2 * V, 0.5 * V, 3.6 * V);
  const eyeR = new THREE.Mesh(eyeGeo, flameBright);
  eyeR.name = 'Eye_R';
  eyeR.position.set(-2 * V, 0.5 * V, 3.6 * V);
  body.add(eyeL, eyeR);

  const jaw = new THREE.Group();
  jaw.name = 'Head';
  jaw.position.set(0, -3 * V, 0);
  body.add(jaw);

  const jg = new VoxelGrid();
  jg.fillBox(-3, -2, -1, 3, 0, 4, C.BONE);
  jg.clearBox(-2, -1, 0, 2, 0, 3);
  jg.clear(-1, 0, 4);
  jg.clear(1, 0, 4);
  jg.setSymX(2, 1, 4, C.BONE_L);
  jaw.add(jg.buildMesh('JawMesh', mat, V, [0.5, 0, 0.5], colorCount));

  for (const side of ['L', 'R']) {
    const s = side === 'L' ? 1 : -1;
    const wing = new THREE.Group();
    wing.name = `Wing_${side}`;
    wing.position.set(s * 5.2 * V, -0.5 * V, -2.5 * V);

    const wg = new VoxelGrid();
    wg.fillBox(s * 1, 1, 0, s * 4, 2, -1, C.BONE);
    wg.fillBox(s * 5, 2, -2, s * 7, 3, -3, C.BONE_L);
    wg.fillBox(s * 2, -1, -1, s * 5, -1, -2, C.BONE_D);
    wg.fillBox(s * 1, -3, -1, s * 3, -3, -2, C.BONE_D);
    wing.add(wg.buildMesh(`RibWingMesh_${side}`, mat, V, [0.5, 0.5, 0.5], colorCount));
    body.add(wing);
  }

  const tail = new THREE.Group();
  tail.name = 'FlameTail';
  tail.position.set(0, -2.5 * V, -4 * V);
  body.add(tail);

  const spg = new VoxelGrid();
  spg.fillBox(-1, 0, -1, 1, 1, 0, C.BONE);
  spg.fillBox(-1, -1, -4, 1, 0, -3, C.BONE_D);
  spg.set(0, -2, -6, C.BONE_D);
  tail.add(spg.buildMesh('SpineTailMesh', mat, V, [0.5, 0.5, 0.5], colorCount));

  const fgInner = new VoxelGrid();
  fgInner.fillBox(-2, 1, -2, 2, 5, 0, 0);
  fgInner.fillBox(-1, 0, -6, 1, 4, -2, 0);
  fgInner.fillBox(-1, -2, -9, 1, 1, -6, 0);
  tail.add(fgInner.buildMesh('FlameInnerMesh', flameBright, V, [0.5, 0.5, 0.5], 1));

  const fgOuter = new VoxelGrid();
  fgOuter.fillBox(-3, 2, -3, 3, 7, -1, 0);
  fgOuter.clearBox(-2, 2, -2, 2, 5, -1);
  fgOuter.set(0, 9, -4, 0);
  fgOuter.set(-2, 7, -7, 0);
  fgOuter.set(2, 6, -8, 0);
  fgOuter.set(0, 2, -11, 0);
  tail.add(fgOuter.buildMesh('FlameOuterMesh', flameTeal, V, [0.5, 0.5, 0.5], 1));

  enableShadows(root);

  const idleClip = new THREE.AnimationClip('Idle', 1.4, [
    positionTrack('Torso', [0, 0.7, 1.4], [[0, 0.78, 0], [0, 0.94, 0], [0, 0.78, 0]]),
    rotationTrack('Head', [0, 0.35, 0.7, 1.05, 1.4], [[2, 0, 0], [22, 0, 0], [4, 0, 0], [18, 0, 0], [2, 0, 0]]),
    rotationTrack('Wing_L', [0, 0.7, 1.4], [[0, -10, 8], [0, -34, -8], [0, -10, 8]]),
    rotationTrack('Wing_R', [0, 0.7, 1.4], [[0, 10, -8], [0, 34, 8], [0, 10, -8]]),
    rotationTrack('FlameTail', [0, 0.7, 1.4], [[4, -8, 0], [-6, 8, 0], [4, -8, 0]]),
  ]);

  const runClip = new THREE.AnimationClip('Run', 0.48, [
    positionTrack('Torso', [0, 0.24, 0.48], [[0, 0.82, 0], [0, 0.94, 0.1], [0, 0.82, 0]]),
    rotationTrack('Torso', [0, 0.24, 0.48], [[22, -8, 0], [26, 8, 0], [22, -8, 0]]),
    rotationTrack('Head', [0, 0.24, 0.48], [[14, 0, 0], [38, 0, 0], [14, 0, 0]]),
    rotationTrack('Wing_L', [0, 0.24, 0.48], [[0, -45, 0], [0, -12, 0], [0, -45, 0]]),
    rotationTrack('Wing_R', [0, 0.24, 0.48], [[0, 45, 0], [0, 12, 0], [0, 45, 0]]),
  ]);

  const attackClip = new THREE.AnimationClip('Attack', 0.65, [
    positionTrack('Torso', [0, 0.2, 0.34, 0.65], [[0, 0.78, 0], [0, 0.88, -0.18], [0, 0.74, 0.32], [0, 0.78, 0]]),
    rotationTrack('Head', [0, 0.2, 0.34, 0.65], [[0, 0, 0], [48, 0, 0], [2, 0, 0], [0, 0, 0]]),
  ]);

  const abilityClip = new THREE.AnimationClip('Ability', 1.0, [
    positionTrack('Torso', [0, 0.25, 0.55, 1.0], [[0, 0.78, 0], [0, 0.62, -0.15], [0, 0.92, 0.35], [0, 0.78, 0]]),
    rotationTrack('Torso', [0, 0.25, 0.55, 1.0], [[0, 0, 0], [-18, 0, 0], [36, 0, 0], [0, 0, 0]]),
    scaleTrack('FlameTail', [0, 0.25, 0.55, 1.0], [1, 1.25, 1.65, 1]),
    rotationTrack('Head', [0, 0.25, 0.55, 1.0], [[0, 0, 0], [45, 0, 0], [42, 0, 0], [0, 0, 0]]),
    makeAbilityReleaseTrack(0.52, 1.0),
  ]);
  addAbilityReleaseNode(root);

  // NUEVA MUERTE CALAVERA: destello explosivo de llamas -> se apagan -> alas se cierran -> cae de frente con rebote y mandíbula desencajada
  const dT = [0, 0.18, 0.46, 0.62, 0.8, 1.35];
  const deathClip = new THREE.AnimationClip('Death', 1.35, [
    positionTrack('Torso', dT, [
      [0, 0.78, 0],
      [0, 1.08, -0.05],
      [0, 0.22, 0.32],
      [0, 0.38, 0.46],
      [0, 0.20, 0.56],
      [0, 0.20, 0.56],
    ]),
    rotationTrack('Torso', dT, [
      [0, 0, 0],
      [-32, 0, 14],
      [48, 18, -12],
      [78, 28, -22],
      [102, 34, -26],
      [102, 34, -26],
    ]),
    rotationTrack('Wing_L', dT, [[0, -10, 0], [0, -55, 25], [0, 35, -35], [0, 42, -45], [0, 42, -45], [0, 42, -45]]),
    rotationTrack('Wing_R', dT, [[0, 10, 0], [0, 55, -25], [0, -35, 35], [0, -42, 45], [0, -42, 45], [0, -42, 45]]),
    rotationTrack('Head', dT, [[0, 0, 0], [52, 0, 0], [65, 15, 0], [72, 18, 0], [72, 18, 0], [72, 18, 0]]),
    scaleTrack('FlameTail', [0, 0.18, 0.42, 1.35], [1, 1.7, 0.01, 0.01]),
    scaleTrack('Eye_L', [0, 0.18, 0.45, 1.35], [1, 1.4, 0.01, 0.01]),
    scaleTrack('Eye_R', [0, 0.18, 0.45, 1.35], [1, 1.4, 0.01, 0.01]),
  ]);

  return { group: root, animations: [idleClip, runClip, attackClip, abilityClip, deathClip], joints: ['Torso', 'Head', 'Wing_L', 'Wing_R', 'FlameTail'] };
}

// ============================================================================
// 8. MAGO ESQUELETO — Bastón separado del cuerpo, ataques/habilidades con bastón, capucha animada, muerte única
// ============================================================================
export function buildMagoEsqueleto() {
  const V = 0.052;
  const root = new THREE.Group();
  root.name = 'MagoEsqueleto_Root';

  const { material: mat, colorCount } = makeZ2Material('Mat_MagoEsqueletoVoxel');
  const orbMat = makeGlowMaterial('Mat_MagoOrb', 0x45f0ff, 0x00b8e6, 2.0);

  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 0, 0);
  root.add(torso);

  const tg = new VoxelGrid();
  tg.fillBox(-5, 0, -4, 5, 5, 4, C.PURPLE_D);
  tg.clearSymX(5, 0, 4);
  tg.clearSymX(5, 0, -4);
  tg.fillBox(-4, 6, -3, 4, 16, 3, C.PURPLE);
  tg.fillBox(-2, 10, 3, 2, 15, 3, C.DARK);
  tg.fillBox(-2, 11, 3, 2, 11, 3, C.BONE_L);
  tg.fillBox(-2, 13, 3, 2, 13, 3, C.BONE_L);
  tg.fillBox(-2, 15, 3, 2, 15, 3, C.BONE_L);
  tg.fillBox(-2, 0, 4, 2, 9, 4, C.PURPLE_L);
  tg.fillBox(0, 1, 4, 0, 8, 4, C.GOLD);
  tg.fillBox(-4, 9, -4, 4, 10, 4, C.GOLD);
  tg.fillBox(-5, 7, 1, -4, 9, 2, C.WOOD);
  tg.set(-5, 9, 2, C.CYAN);
  tg.fillBox(-6, 15, -3, 6, 17, 2, C.PURPLE_D);
  tg.fillBox(-6, 17, -3, 6, 17, 2, C.GOLD);
  tg.setSymX(3, 16, 3, C.GOLD);
  torso.add(tg.buildMesh('RobeMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 17.5 * V, 0.4 * V);
  torso.add(head);

  const hg = new VoxelGrid();
  hg.fillBox(-4, 0, -4, 4, 7, 4, C.PURPLE_D);
  hg.fillBox(-4, 1, 4, 4, 7, 4, C.GOLD);
  hg.clearBox(-3, 1, 2, 3, 5, 4);
  hg.fillBox(-2, 1, -1, 2, 5, 2, C.BONE_L);
  hg.set(0, 2, 2, C.DARK);
  hg.clear(-1, 3, 2);
  hg.clear(1, 3, 2);
  head.add(hg.buildMesh('HoodHeadMesh', mat, V, [0.5, 0, 0.5], colorCount));

  // PUNTA DE CAPUCHA ARTICULADA Y ANIMADA (se balancea en todas las animaciones!)
  const hoodTip = new THREE.Group();
  hoodTip.name = 'HoodTip';
  hoodTip.position.set(0, 7 * V, -2.5 * V);
  head.add(hoodTip);
  const htg = new VoxelGrid();
  htg.fillBox(-3, 0, -2, 3, 2, 2, C.PURPLE);
  htg.fillBox(-2, 3, -4, 2, 4, 0, C.PURPLE_D);
  htg.fillBox(-1, 5, -6, 1, 6, -3, C.PURPLE_L);
  htg.set(0, 6, -7, C.GOLD); // Borla dorada en la punta de la capucha
  hoodTip.add(htg.buildMesh('HoodTipMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const eyeGeo = new THREE.BoxGeometry(0.9 * V, 0.9 * V, 0.6 * V);
  const eyeL = new THREE.Mesh(eyeGeo, orbMat);
  eyeL.position.set(1.2 * V, 3.5 * V, 2.2 * V);
  const eyeR = new THREE.Mesh(eyeGeo, orbMat);
  eyeR.position.set(-1.2 * V, 3.5 * V, 2.2 * V);
  head.add(eyeL, eyeR);

  // Brazo izquierdo + Brazo derecho extendido hacia afuera (la mano misma queda alejada del cuerpo para agarrar el bastón!)
  function createArm(side) {
    const sign = side === 'L' ? 1 : -1;
    const arm = new THREE.Group();
    arm.name = `Arm_${side}`;
    arm.position.set(sign * 6.8 * V, 15.8 * V, 0.5 * V);

    const ag = new VoxelGrid();
    ag.fillBox(-1, -5, -1, 1, 0, 1, C.PURPLE);
    ag.fillBox(-1, -6, -1, 1, -5, 1, C.GOLD);
    // Antebrazo y mano derecha ligeramente adelantados y hacia afuera (-X) sujetando el bastón con firmeza
    if (side === 'R') {
      ag.fillBox(-2, -7, 0, 0, -5, 2, C.PURPLE);
      ag.fillBox(-2, -8, 1, -1, -7, 2, C.GOLD);
      ag.fillBox(-2, -9, 1, -1, -8, 3, C.BONE_L); // Mano esquelética cerrando sobre el mango del bastón!
    } else {
      ag.fillBox(0, -8, 0, 0, -7, 1, C.BONE_L);
    }
    arm.add(ag.buildMesh(`ArmMesh_${side}`, mat, V, [0.5, 0.5, 0.5], colorCount));
    return arm;
  }
  const armL = createArm('L');
  const armR = createArm('R');
  torso.add(armL, armR);

  // Grimorio flotando a la izquierda
  const book = new THREE.Group();
  book.name = 'SpellBook';
  book.position.set(10 * V, 12 * V, 4 * V);
  torso.add(book);
  const bkg = new VoxelGrid();
  bkg.fillBox(-2, -1, -2, 2, -1, 2, C.PURPLE_D);
  bkg.fillBox(-2, 0, -2, -1, 0, 2, C.PARCHMENT);
  bkg.fillBox(1, 0, -2, 2, 0, 2, C.PARCHMENT);
  bkg.set(0, -1, 0, C.GOLD);
  bkg.set(1, 0, 0, C.CYAN);
  book.add(bkg.buildMesh('TomeMesh', mat, V * 0.9, [0.5, 0, 0.5], colorCount));

  // BASTÓN AGARRADO EXACTAMENTE EN LA MANO DERECHA (-1.5*V, -8.5*V, 2*V) e inclinado hacia afuera (+12°)
  const staff = new THREE.Group();
  staff.name = 'WeaponSocket_R';
  staff.position.set(-1.5 * V, -8.5 * V, 2.0 * V);
  staff.rotation.z = THREE.MathUtils.degToRad(12);
  armR.add(staff);

  const stg = new VoxelGrid();
  stg.fillBox(0, -7, 0, 0, 15, 0, C.WOOD);
  stg.fillBox(0, 0, 0, 0, 2, 0, C.GOLD); // Empuñadura dorada justo en la mano!
  stg.fillBox(-1, 14, -1, 1, 15, 1, C.GOLD);
  stg.fillBox(-3, 16, 0, -2, 20, 0, C.GOLD);
  stg.fillBox(2, 16, 0, 3, 20, 0, C.GOLD);
  stg.fillBox(-2, 21, 0, 2, 21, 0, C.GOLD);
  staff.add(stg.buildMesh('StaffMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const orb = new THREE.Mesh(new THREE.BoxGeometry(2.6 * V, 2.6 * V, 2.6 * V), orbMat);
  orb.name = 'ShieldOrb';
  orb.position.set(0, 18 * V, 0);
  staff.add(orb);

  // Hechizo proyectil que sale disparado del Mago Esqueleto durante Attack!
  const spellBolt = new THREE.Group();
  spellBolt.name = 'SpellBolt';
  spellBolt.position.set(-8 * V, 14 * V, 10 * V);
  spellBolt.scale.setScalar(0.001);
  spellBolt.add(new THREE.Mesh(new THREE.BoxGeometry(2.4 * V, 2.4 * V, 5.2 * V), orbMat));
  torso.add(spellBolt);

  enableShadows(root);

  const idleClip = new THREE.AnimationClip('Idle', 1.8, [
    positionTrack('Torso', [0, 0.9, 1.8], [[0, 0, 0], [0, 0.05, 0], [0, 0, 0]]),
    rotationTrack('Head', [0, 0.45, 0.9, 1.35, 1.8], [[0, 0, 0], [4, 10, 2], [-3, 0, 0], [4, -10, -2], [0, 0, 0]]),
    rotationTrack('HoodTip', [0, 0.45, 0.9, 1.35, 1.8], [[0, 0, 0], [-14, 10, 8], [8, 0, 0], [-14, -10, -8], [0, 0, 0]]),
    positionTrack('SpellBook', [0, 0.9, 1.8], [[10 * V, 12 * V, 4 * V], [10 * V, 13.6 * V, 4 * V], [10 * V, 12 * V, 4 * V]]),
    rotationTrack('SpellBook', [0, 0.9, 1.8], [[15, -20, 0], [22, 15, 0], [15, -20, 0]]),
    rotationTrack('ShieldOrb', [0, 0.9, 1.8], [[0, 0, 0], [35, 180, 0], [0, 360, 0]]),
    rotationTrack('Arm_R', [0, 0.9, 1.8], [[-8, 0, -4], [-14, 0, -6], [-8, 0, -4]]),
    rotationTrack('WeaponSocket_R', [0, 0.9, 1.8], [[0, 0, 12], [4, 0, 15], [0, 0, 12]]),
    scaleTrack('SpellBolt', [0, 1.8], [0.001, 0.001]),
  ]);

  const walkClip = new THREE.AnimationClip('Walk', 1.0, [
    positionTrack('Torso', [0, 0.5, 1.0], [[0, 0.04, 0], [0, 0.14, 0], [0, 0.04, 0]]),
    rotationTrack('Torso', [0, 0.5, 1.0], [[8, -5, 0], [11, 5, 0], [8, -5, 0]]),
    rotationTrack('HoodTip', [0, 0.25, 0.5, 0.75, 1.0], [[-8, 0, 0], [-24, 10, 10], [-10, 0, 0], [-24, -10, -10], [-8, 0, 0]]),
    rotationTrack('Arm_R', [0, 0.5, 1.0], [[-12, 0, -5], [-20, 0, -7], [-12, 0, -5]]),
    rotationTrack('WeaponSocket_R', [0, 0.5, 1.0], [[4, 0, 14], [10, 0, 16], [4, 0, 14]]),
    rotationTrack('ShieldOrb', [0, 0.5, 1.0], [[0, 0, 0], [0, 180, 0], [0, 360, 0]]),
    scaleTrack('SpellBolt', [0, 1.0], [0.001, 0.001]),
  ]);

  // ATAQUE: canaliza con el bastón hacia adelante y LANZA UN HECHIZO CIAN QUE SALE DISPARADO DEL MAGO!
  const attackClip = new THREE.AnimationClip('Attack', 1.05, [
    rotationTrack('Torso', [0, 0.25, 0.44, 0.72, 1.05], [[0, 0, 0], [-10, -16, 0], [12, 14, 0], [8, 8, 0], [0, 0, 0]]),
    rotationTrack('Arm_R', [0, 0.25, 0.44, 0.72, 1.05], [[-8, 0, -4], [-35, 0, -8], [-86, 8, -4], [-76, 6, -4], [-8, 0, -4]]),
    rotationTrack('WeaponSocket_R', [0, 0.25, 0.44, 0.72, 1.05], [[0, 0, 12], [-10, 0, 16], [42, 0, 10], [36, 0, 10], [0, 0, 12]]),
    rotationTrack('Arm_L', [0, 0.25, 0.44, 1.05], [[0, 0, 10], [-65, 0, 26], [-85, -18, 20], [0, 0, 10]]),
    scaleTrack('ShieldOrb', [0, 0.25, 0.44, 0.72, 1.05], [1, 1.5, 1.85, 1.15, 1]),
    // Proyectil de hechizo que nace del orbe y vuela lejos hacia +Z!
    positionTrack('SpellBolt', [0, 0.42, 0.92, 0.98, 1.05], [[-7 * V, 14 * V, 14 * V], [-5 * V, 14 * V, 18 * V], [0, 14 * V, 76 * V], [-7 * V, 14 * V, 14 * V], [-7 * V, 14 * V, 14 * V]]),
    scaleTrack('SpellBolt', [0, 0.4, 0.46, 0.88, 0.95, 1.05], [0.001, 0.001, 1.25, 1.0, 0.001, 0.001]),
    rotationTrack('SpellBolt', [0, 0.44, 0.92], [[0, 0, 0], [0, 0, 180], [0, 0, 540]]),
    rotationTrack('HoodTip', [0, 0.25, 0.44, 1.05], [[0, 0, 0], [22, 0, 0], [-30, 0, 0], [0, 0, 0]]),
  ]);

  // HABILIDAD (ShieldAura): levanta el bastón agarrado en mano y lo clava en el piso!
  const abilityClip = new THREE.AnimationClip('Ability', 1.3, [
    positionTrack('Torso', [0, 0.35, 0.56, 0.85, 1.3], [[0, 0, 0], [0, 0.16, 0], [0, -0.06, 0.06], [0, 0.04, 0.04], [0, 0, 0]]),
    rotationTrack('Arm_R', [0, 0.35, 0.56, 0.85, 1.3], [[-8, 0, -4], [-132, 0, -10], [-22, 0, -6], [-22, 0, -6], [-8, 0, -4]]),
    rotationTrack('WeaponSocket_R', [0, 0.35, 0.56, 0.85, 1.3], [[0, 0, 12], [42, 0, 18], [14, 0, 14], [14, 0, 14], [0, 0, 12]]),
    rotationTrack('Arm_L', [0, 0.35, 0.56, 0.85, 1.3], [[0, 0, 10], [-120, 0, 32], [-75, 0, 48], [-75, 0, 48], [0, 0, 10]]),
    scaleTrack('ShieldOrb', [0, 0.35, 0.56, 0.95, 1.3], [1, 1.35, 2.0, 1.75, 1]),
    rotationTrack('ShieldOrb', [0, 0.65, 1.3], [[0, 0, 0], [45, 360, 0], [0, 720, 0]]),
    rotationTrack('HoodTip', [0, 0.35, 0.56, 1.3], [[0, 0, 0], [26, 0, 0], [-34, 0, 0], [0, 0, 0]]),
    scaleTrack('SpellBolt', [0, 1.3], [0.001, 0.001]),
    makeAbilityReleaseTrack(0.54, 1.3),
  ]);
  addAbilityReleaseNode(root);

  // MUERTE MAGO ESQUELETO: suelta el bastón QUE CAE AL PISO rebotando mientras el mago cae rígido de espaldas!
  const dT = [0, 0.22, 0.5, 0.82, 1.45];
  const deathClip = new THREE.AnimationClip('Death', 1.45, [
    positionTrack('Torso', dT, [[0, 0, 0], [0, 0.06, -0.14], [0, 0.12, -0.28], [0, 0.24, -0.45], [0, 0.24, -0.45]]),
    rotationTrack('Torso', dT, [[0, 0, 0], [-24, 10, 0], [-58, 16, 8], [-90, 18, 10], [-90, 18, 10]]),
    rotationTrack('Head', dT, [[0, 0, 0], [-22, -14, 0], [12, -20, 14], [18, -26, 18], [18, -26, 18]]),
    rotationTrack('HoodTip', dT, [[0, 0, 0], [28, 0, 0], [-22, 14, 16], [-32, 18, 20], [-32, 18, 20]]),
    rotationTrack('Arm_R', dT, [[-8, 0, -4], [-42, 0, -24], [-12, 0, -48], [6, 0, -62], [6, 0, -62]]),
    // El bastón se desprende de la mano y cae plano al piso!
    positionTrack('WeaponSocket_R', dT, [
      [-1.5 * V, -8.5 * V, 2.0 * V],
      [-5.5 * V, -9.5 * V, 3.0 * V],
      [-9.5 * V, -13.0 * V, 6.0 * V],
      [-11.5 * V, -15.5 * V, 7.5 * V],
      [-11.5 * V, -15.5 * V, 7.5 * V],
    ]),
    rotationTrack('WeaponSocket_R', dT, [[0, 0, 12], [18, 0, 48], [62, 14, 86], [88, 20, 96], [88, 20, 96]]),
    rotationTrack('Arm_L', dT, [[0, 0, 10], [-75, -20, 32], [-30, 0, 64], [-10, 0, 78], [-10, 0, 78]]),
    scaleTrack('ShieldOrb', [0, 0.18, 0.5, 1.45], [1, 1.5, 0.01, 0.01]),
    scaleTrack('SpellBook', [0, 0.22, 0.55, 1.45], [1, 0.8, 0.01, 0.01]),
    scaleTrack('SpellBolt', [0, 1.45], [0.001, 0.001]),
  ]);

  return { group: root, animations: [idleClip, walkClip, attackClip, abilityClip, deathClip], joints: ['Torso', 'Head', 'HoodTip', 'Arm_L', 'Arm_R', 'WeaponSocket_R', 'SpellBook'] };
}

// ============================================================================
// 9. CABALLERO NEGRO — ULTRA DETALLE EN CABEZA, ESCUDO Y ESPADA + NUEVA MUERTE DE CABALLERO
// ============================================================================
export function buildCaballeroNegro() {
  const V = 0.056; // Grilla más fina para lucir yelmo gótico, escudo torre y espadón ornamentado
  const root = new THREE.Group();
  root.name = 'CaballeroNegro_Root';

  const { material: mat, colorCount } = makeZ2Material('Mat_CaballeroNegroVoxel');
  const visorGlow = makeGlowMaterial('Mat_CaballeroVisor', 0xff2b3a, 0xd80018, 2.2);

  function createLeg(side) {
    const sign = side === 'L' ? 1 : -1;
    const leg = new THREE.Group();
    leg.name = `Leg_${side}`;
    leg.position.set(sign * 3.4 * V, 12 * V, 0);

    const g = new VoxelGrid();
    g.fillBox(-2, 0, -2, 2, 2, 4, C.BLACK);
    g.fillBox(-2, 0, 4, 2, 1, 4, C.STEEL_L);
    g.fillBox(-2, 3, -2, 2, 11, 2, C.BLACK);
    g.fillBox(-1, 3, 2, 1, 10, 2, C.STEEL_D);
    g.fillBox(-2, 6, 2, 2, 8, 3, C.GOLD);
    g.set(0, 7, 4, C.STEEL_L);
    leg.add(g.buildMesh(`LegMesh_${side}`, mat, V, [0.5, 12, 0.5], colorCount));
    return leg;
  }
  root.add(createLeg('L'), createLeg('R'));

  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 12 * V, 0);
  root.add(torso);

  const tg = new VoxelGrid();
  tg.fillBox(-5, -3, -3, 5, 1, 3, C.BLACK);
  tg.fillBox(-2, -5, 3, 2, 1, 4, C.CRIMSON);
  tg.fillBox(-2, -5, 4, 2, -5, 4, C.GOLD);
  tg.fillBox(-5, 2, -3, 5, 13, 3, C.BLACK);
  tg.fillBox(-4, 3, 3, 4, 12, 4, C.STEEL_D);
  tg.fillBox(-5, 2, -3, 5, 2, 4, C.GOLD);
  tg.fillBox(0, 3, 4, 0, 12, 4, C.GOLD);
  tg.fillBox(-3, 9, 4, 3, 9, 4, C.GOLD);
  tg.setSymX(3, 12, 4, C.GOLD);
  // Capa negra con forro carmesí
  tg.fillBox(-5, -9, -4, 5, 12, -4, C.DARK);
  tg.fillBox(-4, -8, -3, 4, 11, -3, C.CRIMSON);
  tg.fillBox(-5, -9, -4, 5, -9, -4, C.GOLD);
  tg.clear(-2, -9, -4);
  tg.clear(3, -9, -4);
  torso.add(tg.buildMesh('TorsoMesh', mat, V, [0.5, 0, 0.5], colorCount));

  // CABEZA / YELMO GÓTICO ULTRA DETALLADO (visera en pico, respiradero, corona dorada, alas y gran penacho)
  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 13.5 * V, 0.4 * V);
  torso.add(head);

  const hg = new VoxelGrid();
  hg.fillBox(-4, 0, -4, 4, 8, 4, C.BLACK);
  hg.clearBox(-4, 8, -4, -4, 8, 4);
  hg.clearBox(4, 8, -4, 4, 8, 4);
  hg.fillBox(-3, 8, -3, 3, 9, 3, C.STEEL_D);
  // Placa facial en V (pico de yelmo armet) + rejilla de respiradero metálica
  hg.fillBox(-3, 0, 4, 3, 3, 5, C.BLACK);
  hg.fillBox(-2, 1, 5, 2, 2, 5, C.STEEL_L);
  hg.set(-1, 1, 5, C.DARK);
  hg.set(1, 1, 5, C.DARK);
  hg.fillBox(0, 0, 5, 0, 7, 5, C.GOLD); // Arista central dorada
  // Ranura de visera hundida con ceño dorado
  hg.clearBox(-3, 4, 4, 3, 5, 4);
  hg.fillBox(-4, 6, 4, 4, 6, 5, C.GOLD); // Corona frontal del yelmo
  hg.setSymX(3, 7, 5, C.GOLD);
  // Cresta dorada + penacho carmesí largo en cascada por la espalda
  hg.fillBox(0, 9, -4, 0, 12, 3, C.GOLD);
  hg.fillBox(-1, 10, -7, 1, 13, 0, C.CRIMSON);
  hg.fillBox(-1, 7, -9, 1, 11, -7, C.CRIMSON);
  hg.fillBox(0, 4, -10, 0, 8, -9, C.CRIMSON);
  // Cuernos / alas góticas doradas curvas en ambos lados
  for (const s of [1, -1]) {
    hg.fillBox(s * 5, 4, -1, s * 6, 6, 0, C.GOLD);
    hg.fillBox(s * 6, 7, -2, s * 7, 10, -1, C.GOLD);
    hg.set(s * 6, 11, -2, C.STEEL_L);
    hg.set(s * 7, 8, -3, C.BLACK);
  }
  head.add(hg.buildMesh('HelmMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const visor = new THREE.Mesh(new THREE.BoxGeometry(5.6 * V, 1.2 * V, 0.8 * V), visorGlow);
  visor.name = 'KnightVisor';
  visor.position.set(0, 4.8 * V, 4.15 * V);
  head.add(visor);

  // Brazo izquierdo + ESCUDO TORRE COLOSAL ULTRA DETALLADO (más grande, con relieve, gema, púas y remaches!)
  const armL = new THREE.Group();
  armL.name = 'Arm_L';
  armL.position.set(7.4 * V, 11.8 * V, 0);
  const agL = new VoxelGrid();
  agL.fillBox(-2, -1, -3, 2, 3, 3, C.BLACK);
  agL.fillBox(-2, 3, -3, 2, 3, 3, C.GOLD);
  agL.set(3, 3, 0, C.STEEL_L);
  agL.fillBox(-1, -10, -1, 1, -2, 1, C.STEEL_D);
  // Escudo Torre gigante (21 voxels de alto x 12 de ancho!) con doble marco, cruz dorada, umbo carmesí y púas
  agL.fillBox(2, -17, -5, 3, 5, 6, C.BLACK);
  agL.clearBox(2, -17, -5, 3, -15, -5);
  agL.clearBox(2, -17, 6, 3, -15, 6);
  agL.clearBox(2, -17, -4, 3, -16, -4);
  agL.clearBox(2, -17, 5, 3, -16, 5);
  agL.clearBox(2, 5, -5, 3, 5, -5);
  agL.clearBox(2, 5, 6, 3, 5, 6);
  agL.fillBox(3, -14, -4, 3, 4, 5, C.STEEL_D);
  // Marco de oro macizo con remaches de acero
  agL.fillBox(4, 4, -4, 4, 5, 5, C.GOLD);
  agL.fillBox(4, -14, -5, 4, 4, -5, C.GOLD);
  agL.fillBox(4, -14, 6, 4, 4, 6, C.GOLD);
  agL.fillBox(4, -15, -3, 4, -15, 4, C.GOLD);
  agL.fillBox(4, -16, -1, 4, -17, 2, C.STEEL_L); // Punta inferior filosa del escudo
  // Cruz gótica en relieve + umbo central con rubí + púas metálicas
  agL.fillBox(4, -14, 0, 4, 4, 1, C.GOLD);
  agL.fillBox(4, -6, -4, 4, -4, 5, C.GOLD);
  agL.fillBox(5, -7, -1, 5, -3, 2, C.BLACK);
  agL.fillBox(5, -6, 0, 5, -4, 1, C.CRIMSON);
  agL.set(5, 3, -4, C.STEEL_L);
  agL.set(5, 3, 5, C.STEEL_L);
  agL.set(5, -12, -3, C.STEEL_L);
  agL.set(5, -12, 4, C.STEEL_L);
  armL.add(agL.buildMesh('ArmMesh_L', mat, V, [0, 0.5, 0.5], colorCount));
  torso.add(armL);

  // Brazo derecho + ESPADÓN COLOSAL DE VERDUGO (más largo, más ancho, guarda alada ornamentada y runa brillante!)
  const armR = new THREE.Group();
  armR.name = 'Arm_R';
  armR.position.set(-7.4 * V, 11.8 * V, 0);
  const agR = new VoxelGrid();
  agR.fillBox(-2, -1, -3, 2, 3, 3, C.BLACK);
  agR.fillBox(-2, 3, -3, 2, 3, 3, C.GOLD);
  agR.set(-3, 3, 0, C.STEEL_L);
  agR.fillBox(-1, -10, -1, 1, -2, 1, C.STEEL_D);
  armR.add(agR.buildMesh('ArmMesh_R', mat, V, [1, 0.5, 0.5], colorCount));
  torso.add(armR);

  const weapon = new THREE.Group();
  weapon.name = 'WeaponSocket_R';
  weapon.position.set(-0.5 * V, -9.5 * V, 1.4 * V);
  armR.add(weapon);

  const sw = new VoxelGrid();
  // Empuñadura larga a dos manos + pomo ornamentado con rubí + gran guarda alada dorada
  sw.fillBox(0, 0, -8, 0, 0, 2, C.DARK);
  sw.fillBox(0, 0, -5, 0, 0, -2, C.CRIMSON);
  sw.fillBox(-1, -1, -10, 1, 1, -8, C.GOLD);
  sw.set(0, 0, -11, C.CRIMSON);
  sw.fillBox(-5, -1, 2, 5, 1, 4, C.GOLD);
  sw.fillBoxSymX(6, 0, 4, 6, 0, 6, C.GOLD); // Cuernos curvos de la guarda
  sw.setSymX(7, 0, 7, C.STEEL_L);
  // Hoja colosal (32 voxels de largo!) con ricasso dentado, canal negro, remaches dorados y filos anchos
  sw.fillBox(-1, -3, 5, 1, 3, 9, C.BLACK);
  sw.fillBox(0, -3, 7, 0, 3, 7, C.GOLD);
  sw.fillBox(0, -2, 10, 0, 2, 29, C.BLACK);
  sw.fillBox(0, -3, 10, 0, -3, 28, C.STEEL_L); // Filo inferior ancho
  sw.fillBox(0, 3, 10, 0, 3, 28, C.STEEL_L);   // Filo superior ancho
  sw.clear(0, -3, 15);                         // Muesca de guerra
  sw.clear(0, 3, 21);
  sw.fillBox(0, -2, 29, 0, 2, 31, C.STEEL_L);
  sw.fillBox(0, -1, 32, 0, 1, 34, C.STEEL_L);
  sw.fillBox(0, 0, 35, 0, 0, 36, C.STEEL_L);
  weapon.add(sw.buildMesh('GreatswordMesh', mat, V, [0.5, 0.5, 0.5], colorCount));

  const swordRune = new THREE.Mesh(new THREE.BoxGeometry(1.35 * V, 1.3 * V, 19 * V), visorGlow);
  swordRune.name = 'SwordRune';
  swordRune.position.set(0, 0, 19 * V);
  weapon.add(swordRune);

  enableShadows(root);
  const clips = makeBipedClips({
    torsoY: 12 * V,
    walkPeriod: 1.15,
    leanForward: 8,
    strideDeg: 28,
    armSwing: 22,
    bobHeight: 0.05,
    heavy: true,
    abilityStyle: 'revive',
  });
  addAbilityReleaseNode(root);

  // NUEVA MUERTE CABALLERO NEGRO: clava el espadón al frente para sostenerse, cae de rodillas, agacha la cabeza y se desploma!
  const dT = [0, 0.3, 0.65, 0.98, 1.32, 1.85];
  clips[4] = new THREE.AnimationClip('Death', 1.85, [
    positionTrack('Torso', dT, [
      [0, 12 * V, 0],
      [0, 7.2 * V, 0.1],
      [0, 7.0 * V, 0.12],
      [0.18, 4.8 * V, 0.34],
      [0.34, 3.6 * V, 0.48],
      [0.34, 3.6 * V, 0.48],
    ]),
    rotationTrack('Torso', dT, [
      [0, 0, 0],
      [24, 0, 0],
      [34, 0, -6],
      [62, 12, -26],
      [82, 16, -34],
      [82, 16, -34],
    ]),
    rotationTrack('Head', dT, [[0, 0, 0], [28, 0, 0], [45, 0, 0], [32, 18, -14], [24, 22, -18], [24, 22, -18]]),
    rotationTrack('Arm_R', dT, [[-12, 0, -8], [-55, 0, -10], [-60, 0, -10], [-25, 0, -45], [-15, 0, -65], [-15, 0, -65]]),
    rotationTrack('Arm_L', dT, [[0, 0, 8], [-25, -25, 18], [-20, -25, 22], [-10, 0, 55], [0, 0, 72], [0, 0, 72]]),
    rotationTrack('Leg_L', dT, [[0, 0, 0], [58, 0, 0], [60, 0, 0], [72, 0, -18], [80, 0, -24], [80, 0, -24]]),
    rotationTrack('Leg_R', dT, [[0, 0, 0], [-36, 0, 0], [-38, 0, 0], [42, 0, -22], [64, 0, -28], [64, 0, -28]]),
    scaleTrack('KnightVisor', [0, 0.65, 1.05, 1.85], [1, 0.8, 0.01, 0.01]),
    scaleTrack('SwordRune', [0, 0.65, 1.05, 1.85], [1, 0.7, 0.01, 0.01]),
  ]);

  return { group: root, animations: clips, joints: ['Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R'] };
}

// ============================================================================
// 10. NIGROMANTE — Bastón separado del cuerpo, ataque/habilidad ligados al bastón, muerte de implosión necrótica
// ============================================================================
export function buildNigromante() {
  const V = 0.068;
  const root = new THREE.Group();
  root.name = 'Nigromante_Root';

  const { material: mat, colorCount } = makeZ2Material('Mat_NigromanteVoxel');
  const necroGlow = makeGlowMaterial('Mat_NecroCrystal', 0x42ff7a, 0x00d848, 2.2);

  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 0, 0);
  root.add(torso);

  const tg = new VoxelGrid();
  tg.fillBox(-6, 0, -5, 6, 7, 5, C.DARK);
  tg.clearSymX(6, 0, 5);
  tg.clearSymX(6, 0, -5);
  tg.fillBox(-5, 8, -4, 5, 20, 4, C.PURPLE_D);
  tg.fillBox(-2, 0, 5, 2, 19, 5, C.PURPLE);
  tg.fillBox(0, 2, 5, 0, 18, 5, C.NECRO);
  for (const ry of [13, 15, 17]) {
    tg.fillBox(-4, ry, 4, 4, ry, 5, C.BONE_L);
    tg.clearBox(-1, ry, 5, 1, ry, 5);
  }
  tg.fillBox(-5, 11, -4, 5, 11, 5, C.GOLD);
  tg.fillBox(-7, 17, -5, 7, 24, -4, C.PURPLE_D);
  tg.fillBox(-7, 24, -5, 7, 25, -4, C.GOLD);
  tg.fillBoxSymX(6, 25, -5, 6, 28, -5, C.BONE_L);
  tg.fillBoxSymX(3, 25, -5, 3, 27, -5, C.BONE_L);
  tg.fillBox(-7, 18, -3, 7, 20, 3, C.BLACK);
  torso.add(tg.buildMesh('NecroRobeMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 20.5 * V, 0.6 * V);
  torso.add(head);

  const hg = new VoxelGrid();
  hg.fillBox(-3, 0, -3, 3, 7, 3, C.BONE_L);
  hg.fillBox(-2, 0, 3, 2, 1, 4, C.BONE);
  hg.set(-1, 0, 4, C.DARK);
  hg.set(1, 0, 4, C.DARK);
  hg.clear(-2, 4, 3);
  hg.clear(2, 4, 3);
  hg.set(0, 2, 3, C.DARK);
  hg.fillBox(-4, 6, -4, 4, 8, 4, C.BLACK);
  hg.fillBox(-4, 8, -4, 4, 8, 4, C.GOLD);
  for (const s of [1, -1]) {
    hg.fillBox(s * 4, 7, 0, s * 6, 9, 0, C.BONE);
    hg.fillBox(s * 7, 9, 0, s * 7, 13, 0, C.BONE_L);
    hg.fillBox(s * 5, 11, 1, s * 6, 12, 1, C.BONE_L);
    hg.fillBox(s * 8, 12, -1, s * 9, 15, -1, C.BONE_L);
  }
  head.add(hg.buildMesh('NecroSkullMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(1.1 * V, 1.1 * V, 0.7 * V), necroGlow);
  eyeL.position.set(2 * V, 4.2 * V, 3.15 * V);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(1.1 * V, 1.1 * V, 0.7 * V), necroGlow);
  eyeR.position.set(-2 * V, 4.2 * V, 3.15 * V);
  const crownGem = new THREE.Mesh(new THREE.BoxGeometry(1.4 * V, 2 * V, 0.9 * V), necroGlow);
  crownGem.position.set(0, 7.6 * V, 4.2 * V);
  head.add(eyeL, eyeR, crownGem);

  // Brazos: mano derecha extendida ligeramente afuera y adelante agarrando directamente el báculo!
  function createArm(side) {
    const sign = side === 'L' ? 1 : -1;
    const arm = new THREE.Group();
    arm.name = `Arm_${side}`;
    arm.position.set(sign * 8.4 * V, 19 * V, 0.6 * V);

    const ag = new VoxelGrid();
    ag.fillBox(-2, -1, -2, 2, 2, 2, C.BLACK);
    ag.fillBox(-2, 2, -2, 2, 2, 2, C.GOLD);
    ag.fillBox(-1, -6, -1, 1, -2, 1, C.PURPLE_D);
    if (side === 'R') {
      ag.fillBox(-2, -9, 0, 0, -6, 2, C.PURPLE_D);
      ag.fillBox(-2, -9, 1, -1, -8, 2, C.GOLD);
      ag.fillBox(-2, -11, 1, -1, -9, 3, C.BONE_L); // Mano huesuda agarrando el báculo!
    } else {
      ag.fillBox(-1, -8, -1, 1, -7, 1, C.PURPLE_D);
      ag.fillBox(-1, -9, -1, 1, -8, 1, C.GOLD);
      ag.fillBox(-1, -10, -1, 1, -9, 1, C.BONE_L);
    }
    arm.add(ag.buildMesh(`ArmMesh_${side}`, mat, V, [0.5, 0.5, 0.5], colorCount));
    return arm;
  }
  const armL = createArm('L');
  const armR = createArm('R');
  torso.add(armL, armR);

  // Báculo AGARRADO EXACTAMENTE EN LA MANO DERECHA e inclinado hacia afuera (+14°)
  const staff = new THREE.Group();
  staff.name = 'WeaponSocket_R';
  staff.position.set(-1.6 * V, -10.2 * V, 2.2 * V);
  staff.rotation.z = THREE.MathUtils.degToRad(14);
  armR.add(staff);

  const stg = new VoxelGrid();
  stg.fillBox(0, -9, 0, 0, 17, 0, C.BLACK);
  stg.fillBox(0, 0, 0, 0, 2, 0, C.GOLD); // Empuñadura justo en la mano
  stg.fillBox(-2, 16, -1, 2, 17, 1, C.BONE);
  stg.fillBox(-4, 18, 0, -3, 23, 0, C.BONE_L);
  stg.fillBox(3, 18, 0, 4, 23, 0, C.BONE_L);
  stg.setSymX(2, 24, 0, C.BONE_L);
  staff.add(stg.buildMesh('NecroStaffMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const crystal = new THREE.Mesh(new THREE.BoxGeometry(3.2 * V, 4.6 * V, 3.2 * V), necroGlow);
  crystal.name = 'NecroCrystal';
  crystal.position.set(0, 21 * V, 0);
  staff.add(crystal);

  // Hechizo necrótico proyectil que sale disparado del Nigromante en Attack!
  const necroSpell = new THREE.Group();
  necroSpell.name = 'SpellBolt';
  necroSpell.position.set(-10 * V, 18 * V, 12 * V);
  necroSpell.scale.setScalar(0.001);
  necroSpell.add(new THREE.Mesh(new THREE.BoxGeometry(3.4 * V, 3.4 * V, 7.2 * V), necroGlow));
  torso.add(necroSpell);

  const orbitRing = new THREE.Group();
  orbitRing.name = 'SkullOrbit';
  orbitRing.position.set(0, 16 * V, 0);
  torso.add(orbitRing);

  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3;
    const skHolder = new THREE.Group();
    skHolder.position.set(Math.cos(angle) * 12.5 * V, (i % 2) * 1.5 * V, Math.sin(angle) * 12.5 * V);
    skHolder.rotation.y = -angle + Math.PI / 2;

    const mini = new VoxelGrid();
    mini.fillBox(-1, -1, -1, 1, 2, 1, C.BONE_L);
    mini.fillBox(-1, -2, 0, 1, -2, 1, C.BONE);
    skHolder.add(mini.buildMesh(`OrbSkull_${i}`, mat, V * 0.9, [0.5, 0.5, 0.5], colorCount));

    const oEye = new THREE.Mesh(new THREE.BoxGeometry(2 * V, 0.7 * V, 0.5 * V), necroGlow);
    oEye.position.set(0, 0.4 * V, 1.3 * V);
    skHolder.add(oEye);
    orbitRing.add(skHolder);
  }

  enableShadows(root);

  const idleClip = new THREE.AnimationClip('Idle', 2.4, [
    positionTrack('Torso', [0, 1.2, 2.4], [[0, 0, 0], [0, 0.12, 0], [0, 0, 0]]),
    rotationTrack('Arm_R', [0, 1.2, 2.4], [[-6, 0, -4], [-12, 0, -6], [-6, 0, -4]]),
    rotationTrack('WeaponSocket_R', [0, 1.2, 2.4], [[0, 0, 14], [4, 0, 18], [0, 0, 14]]),
    rotationTrack('SkullOrbit', [0, 1.2, 2.4], [[0, 0, 0], [0, 180, 0], [0, 360, 0]]),
    rotationTrack('NecroCrystal', [0, 1.2, 2.4], [[0, 0, 0], [25, 180, 0], [0, 360, 0]]),
    scaleTrack('SpellBolt', [0, 2.4], [0.001, 0.001]),
  ]);

  const walkClip = new THREE.AnimationClip('Walk', 1.2, [
    positionTrack('Torso', [0, 0.6, 1.2], [[0, 0.08, 0], [0, 0.22, 0], [0, 0.08, 0]]),
    rotationTrack('Torso', [0, 0.6, 1.2], [[8, 0, 0], [12, 0, 0], [8, 0, 0]]),
    rotationTrack('Arm_R', [0, 0.6, 1.2], [[-10, 0, -5], [-18, 0, -7], [-10, 0, -5]]),
    rotationTrack('WeaponSocket_R', [0, 0.6, 1.2], [[4, 0, 14], [10, 0, 18], [4, 0, 14]]),
    rotationTrack('SkullOrbit', [0, 0.6, 1.2], [[0, 0, 0], [0, 180, 0], [0, 360, 0]]),
    scaleTrack('SpellBolt', [0, 1.2], [0.001, 0.001]),
  ]);

  // ATAQUE: apunta el báculo adelante y LANZA UN GRAN HECHIZO NECRÓTICO VERDE hacia el enemigo!
  const attackClip = new THREE.AnimationClip('Attack', 1.1, [
    rotationTrack('Torso', [0, 0.26, 0.48, 0.78, 1.1], [[0, 0, 0], [-12, -18, 0], [14, 16, 0], [10, 10, 0], [0, 0, 0]]),
    rotationTrack('Arm_R', [0, 0.26, 0.48, 0.78, 1.1], [[-6, 0, -4], [-32, 0, -8], [-90, 6, -4], [-80, 4, -4], [-6, 0, -4]]),
    rotationTrack('WeaponSocket_R', [0, 0.26, 0.48, 0.78, 1.1], [[0, 0, 14], [-14, 0, 18], [46, 0, 12], [38, 0, 12], [0, 0, 14]]),
    rotationTrack('Arm_L', [0, 0.26, 0.48, 1.1], [[0, 0, 10], [-25, 0, 28], [-88, -14, 22], [0, 0, 10]]),
    scaleTrack('NecroCrystal', [0, 0.26, 0.48, 0.78, 1.1], [1, 1.5, 1.95, 1.25, 1]),
    // Proyectil de hechizo verde que sale del cristal y vuela lejos en +Z!
    positionTrack('SpellBolt', [0, 0.46, 0.96, 1.02, 1.1], [[-9 * V, 18 * V, 16 * V], [-5 * V, 18 * V, 22 * V], [0, 18 * V, 86 * V], [-9 * V, 18 * V, 16 * V], [-9 * V, 18 * V, 16 * V]]),
    scaleTrack('SpellBolt', [0, 0.44, 0.5, 0.92, 0.99, 1.1], [0.001, 0.001, 1.3, 1.05, 0.001, 0.001]),
    rotationTrack('SpellBolt', [0, 0.48, 0.96], [[0, 0, 0], [0, 0, 180], [0, 0, 540]]),
  ]);

  // HABILIDAD (LinkedShield): clava el báculo agarrado en la mano contra el suelo!
  const abilityClip = new THREE.AnimationClip('Ability', 1.45, [
    positionTrack('Torso', [0, 0.36, 0.58, 1.0, 1.45], [[0, 0, 0], [0, 0.34, 0], [0, -0.05, 0.08], [0, 0.2, 0], [0, 0, 0]]),
    rotationTrack('Arm_R', [0, 0.36, 0.58, 1.0, 1.45], [[-6, 0, -4], [-138, 0, -10], [-24, 0, -6], [-24, 0, -6], [-6, 0, -4]]),
    rotationTrack('WeaponSocket_R', [0, 0.36, 0.58, 1.0, 1.45], [[0, 0, 14], [46, 0, 20], [14, 0, 16], [14, 0, 16], [0, 0, 14]]),
    rotationTrack('Arm_L', [0, 0.36, 0.58, 1.0, 1.45], [[0, 0, 10], [-135, 0, 48], [-85, 0, 62], [-95, 0, 58], [0, 0, 10]]),
    rotationTrack('SkullOrbit', [0, 0.72, 1.45], [[0, 0, 0], [0, 360, 0], [0, 720, 0]]),
    scaleTrack('SkullOrbit', [0, 0.36, 0.58, 1.0, 1.45], [1, 1.2, 1.55, 1.45, 1]),
    scaleTrack('NecroCrystal', [0, 0.36, 0.58, 1.0, 1.45], [1, 1.4, 2.0, 1.7, 1]),
    scaleTrack('SpellBolt', [0, 1.45], [0.001, 0.001]),
    makeAbilityReleaseTrack(0.56, 1.45),
  ]);
  addAbilityReleaseNode(root);

  // MUERTE NIGROMANTE: suelta el báculo QUE CAE AL PISO mientras él se desploma rígido de frente/costado!
  const dT = [0, 0.3, 0.65, 1.05, 1.65];
  const deathClip = new THREE.AnimationClip('Death', 1.65, [
    positionTrack('Torso', dT, [[0, 0, 0], [0, 0.14, -0.06], [0.08, 0.08, 0.14], [0.24, 0.32, 0.42], [0.24, 0.32, 0.42]]),
    rotationTrack('Torso', dT, [[0, 0, 0], [-16, -12, 0], [34, 14, -14], [86, 22, -24], [88, 22, -24]]),
    rotationTrack('Head', dT, [[0, 0, 0], [-28, 0, 0], [32, -16, -10], [18, -30, -18], [18, -30, -18]]),
    rotationTrack('Arm_L', dT, [[0, 0, 10], [-72, -40, 18], [-45, -30, 32], [-115, 0, 55], [-120, 0, 58]]),
    rotationTrack('Arm_R', dT, [[-6, 0, -4], [-35, 0, -24], [-14, 0, -42], [-65, 0, -58], [-70, 0, -62]]),
    // El báculo cae separado al piso rebotando!
    positionTrack('WeaponSocket_R', dT, [
      [-1.6 * V, -10.2 * V, 2.2 * V],
      [-5.5 * V, -11.5 * V, 4.0 * V],
      [-10.5 * V, -15.5 * V, 7.5 * V],
      [-13.0 * V, -17.5 * V, 9.5 * V],
      [-13.0 * V, -17.5 * V, 9.5 * V],
    ]),
    rotationTrack('WeaponSocket_R', dT, [[0, 0, 14], [22, 10, 48], [65, 22, 82], [90, 28, 94], [90, 28, 94]]),
    scaleTrack('SkullOrbit', [0, 0.3, 0.65, 1.65], [1, 1.45, 0.01, 0.01]),
    rotationTrack('SkullOrbit', [0, 0.65, 1.65], [[0, 0, 0], [0, -360, 0], [0, -360, 0]]),
    scaleTrack('NecroCrystal', [0, 0.3, 0.65, 1.65], [1, 1.7, 0.01, 0.01]),
    scaleTrack('SpellBolt', [0, 1.65], [0.001, 0.001]),
  ]);

  return { group: root, animations: [idleClip, walkClip, attackClip, abilityClip, deathClip], joints: ['Torso', 'Head', 'Arm_L', 'Arm_R', 'WeaponSocket_R', 'SkullOrbit'] };
}
