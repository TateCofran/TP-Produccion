import * as THREE from 'three';
import { addAbilityReleaseNode, enableShadows, makeBipedClips, makeGlowMaterial, positionTrack, rotationTrack, scaleTrack } from '../enemies/animHelpers.js';
import { VoxelGrid, createVoxelPaletteMaterial } from '../enemies/voxelBuilder.js';
import { ZONE1_RELIEF } from './relief/zone1Relief.js';
import { buildGoblinScout } from '../enemies/sampleGoblin.js';

// Paleta enriquecida Zona 1 (Horda Goblin & Orcos)
const Z1_PALETTE = [
  '#5ca043', // 0: Goblin piel base
  '#79bf59', // 1: Goblin piel luz
  '#3b6d2d', // 2: Goblin piel sombra
  '#456d34', // 3: Ogro/Orco piel oliva
  '#2d4c22', // 4: Ogro piel sombra
  '#613d25', // 5: Cuero marrón
  '#3a2315', // 6: Cuero oscuro
  '#865a38', // 7: Cuero claro
  '#dfb03b', // 8: Oro / bronce
  '#f2a629', // 9: Bandana naranja/amarilla (Sprint)
  '#8a5a30', // 10: Madera
  '#c4cfd9', // 11: Acero brillante
  '#5d6876', // 12: Acero oscuro
  '#262b35', // 13: Hierro negro
  '#c43b2e', // 14: Rojo real / capa
  '#7c1c16', // 15: Rojo oscuro
  '#efe7d2', // 16: Hueso / colmillos / cuernos
  '#2da6e0', // 17: Cristal escudo azul
  '#8b7d6b', // 18: Piel de lobo / pelaje gris-pardo
  '#191b22', // 19: Barba / carbón oscuro
];

const C = {
  SKIN: 0, SKIN_L: 1, SKIN_D: 2,
  OGRE: 3, OGRE_D: 4,
  LEATHER: 5, LEATHER_D: 6, LEATHER_L: 7,
  GOLD: 8, ORANGE: 9, WOOD: 10,
  STEEL_L: 11, STEEL_D: 12, IRON: 13,
  RED: 14, RED_D: 15, BONE: 16, BLUE: 17,
  FUR: 18, CHARCOAL: 19,
};

function makeZ1Material(name) {
  return createVoxelPaletteMaterial(name, Z1_PALETTE, {
    roughness: 0.84,
    metalness: 0.1,
    kinds: `skin skin skin skin skin leather leather leather metal cloth wood metal metal metal cloth cloth
      bone glow fur fur`,
    relief: ZONE1_RELIEF[name],
    names: C,
  });
}

// ============================================================================
// 1. GOBLIN MINION (mantiene la animación de muerte base de Goblin)
// ============================================================================
export function buildGoblinMinion() {
  const res = buildGoblinScout();
  res.group.name = 'GoblinMinion_Root';
  return res;
}

// ============================================================================
// 2. GOBLIN SPRINT (mantiene la misma animación de muerte que Goblin Minion)
// ============================================================================
export function buildGoblinSprint() {
  const V = 0.046;
  const root = new THREE.Group();
  root.name = 'GoblinSprint_Root';

  const { material: mat, colorCount } = makeZ1Material('Mat_GoblinSprintVoxel');
  const eyeMat = makeGlowMaterial('Mat_GoblinSprintEye', 0xff9922, 0xff6600, 1.5);

  function createLeg(side) {
    const sign = side === 'L' ? 1 : -1;
    const leg = new THREE.Group();
    leg.name = `Leg_${side}`;
    leg.position.set(sign * 2.2 * V, 7 * V, 0);

    const g = new VoxelGrid();
    g.fillBox(-1, 0, -1, 0, 0, 2, C.LEATHER_D);
    g.fillBox(-1, 1, -1, 0, 2, 1, C.LEATHER);
    g.fillBox(-1, 3, -1, 0, 6, 1, C.SKIN);
    g.fillBox(-1, 3, -1, 0, 5, -1, C.SKIN_D);
    leg.add(g.buildMesh(`LegMesh_${side}`, mat, V, [0, 7, 0.5], colorCount));
    return leg;
  }
  root.add(createLeg('L'), createLeg('R'));

  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 7 * V, 0);
  root.add(torso);

  const tg = new VoxelGrid();
  tg.fillBox(-2, 0, -2, 2, 1, 2, C.LEATHER_D);
  tg.set(0, 1, 2, C.GOLD);
  tg.fillBox(-3, 2, -2, 3, 6, 1, C.SKIN);
  tg.fillBox(-2, 2, -2, 2, 5, 1, C.LEATHER);
  tg.setSymX(2, 5, 1, C.ORANGE);
  tg.fillBox(-2, 6, -2, 2, 6, 2, C.ORANGE);
  tg.fillBox(-1, 6, -4, 1, 6, -3, C.ORANGE);
  tg.set(0, 5, -5, C.RED);
  torso.add(tg.buildMesh('TorsoMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 7 * V, 1.2 * V);
  torso.add(head);

  const hg = new VoxelGrid();
  hg.fillBox(-3, 0, -2, 3, 4, 3, C.SKIN);
  hg.clearBox(-3, 4, -2, 3, 4, -2);
  hg.fillBox(-2, 0, 3, 2, 0, 3, C.SKIN_D);
  hg.setSymX(2, 0, 3, C.BONE);
  hg.fillBoxSymX(1, 2, 3, 2, 3, 3, C.SKIN_D);
  hg.clear(-2, 2, 3);
  hg.clear(2, 2, 3);
  hg.set(0, 1, 4, C.SKIN_L);
  hg.set(0, 1, 5, C.SKIN_L);
  hg.fillBox(-3, 4, -2, 3, 5, 3, C.ORANGE);
  hg.fillBox(-2, 5, -1, 2, 5, 2, C.SKIN);
  hg.fillBox(-1, 4, -5, 1, 4, -3, C.ORANGE);
  hg.set(0, 3, -6, C.RED);
  for (const s of [1, -1]) {
    hg.fillBox(s * 4, 2, -1, s * 5, 3, 0, C.SKIN);
    hg.fillBox(s * 6, 3, -2, s * 7, 3, -1, C.SKIN_L);
    hg.set(s * 8, 4, -3, C.SKIN_L);
  }
  head.add(hg.buildMesh('HeadMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const eyeGeo = new THREE.BoxGeometry(V * 0.95, V * 0.95, V * 0.7);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(2 * V, 2.5 * V, 3.05 * V);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(-2 * V, 2.5 * V, 3.05 * V);
  head.add(eyeL, eyeR);

  function createArm(side) {
    const sign = side === 'L' ? 1 : -1;
    const arm = new THREE.Group();
    arm.name = `Arm_${side}`;
    arm.position.set(sign * 3.8 * V, 5.8 * V, 0);

    const ag = new VoxelGrid();
    ag.fillBox(-1, -5, -1, 0, 0, 0, C.SKIN);
    ag.fillBox(-1, -4, -1, 0, -3, 0, C.LEATHER_D);
    ag.fillBox(-1, -5, 1, -1, -5, 2, C.LEATHER_D);
    ag.fillBox(-1, -5, 3, -1, -5, 7, C.STEEL_L);
    arm.add(ag.buildMesh(`ArmMesh_${side}`, mat, V, [0, 0.5, 0.5], colorCount));
    return arm;
  }
  torso.add(createArm('L'), createArm('R'));

  enableShadows(root);
  addAbilityReleaseNode(root);
  const clips = makeBipedClips({
    torsoY: 7 * V,
    walkName: 'Run',
    walkPeriod: 0.44,
    leanForward: 26,
    strideDeg: 54,
    armSwing: 46,
    bobHeight: 0.055,
    abilityStyle: 'sprint',
  });

  return { group: root, animations: clips, joints: ['Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R'] };
}

// ============================================================================
// 3. BIG GOBLIN / OGRO — Muerte única: desplome pesado de bruces hacia adelante
// ============================================================================
export function buildBigGoblin() {
  const V = 0.068;
  const root = new THREE.Group();
  root.name = 'BigGoblin_Root';

  const { material: mat, colorCount } = makeZ1Material('Mat_BigGoblinVoxel');
  const eyeMat = makeGlowMaterial('Mat_BigGoblinEye', 0xffe44d, 0xd99b00, 1.3);

  function createLeg(side) {
    const sign = side === 'L' ? 1 : -1;
    const leg = new THREE.Group();
    leg.name = `Leg_${side}`;
    leg.position.set(sign * 3.2 * V, 7 * V, 0);

    const g = new VoxelGrid();
    g.fillBox(-2, 0, -2, 2, 1, 3, C.LEATHER_D);
    g.fillBox(-2, 2, -2, 2, 3, 2, C.LEATHER);
    g.fillBox(-2, 4, -2, 2, 6, 2, C.OGRE);
    g.fillBox(-2, 4, -2, 2, 6, -2, C.OGRE_D);
    leg.add(g.buildMesh(`LegMesh_${side}`, mat, V, [0.5, 7, 0.5], colorCount));
    return leg;
  }
  root.add(createLeg('L'), createLeg('R'));

  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 7 * V, 0);
  root.add(torso);

  const tg = new VoxelGrid();
  tg.fillBox(-4, -1, -3, 4, 1, 3, C.LEATHER_D);
  tg.fillBox(-2, -2, 3, 2, 0, 3, C.LEATHER);
  tg.fillBox(-1, 1, 3, 1, 1, 3, C.GOLD);
  tg.fillBox(-5, 2, -3, 5, 8, 3, C.OGRE);
  tg.fillBox(-4, 2, 4, 4, 6, 4, C.OGRE);
  tg.fillBox(-3, 3, 4, 3, 5, 4, C.SKIN);
  tg.fillBoxSymX(3, 6, -3, 5, 8, 3, C.LEATHER);
  tg.setSymX(4, 8, 0, C.STEEL_L);
  tg.fillBox(0, 7, -4, 0, 12, -4, C.WOOD);
  tg.fillBox(-2, 10, -5, 2, 12, -4, C.RED);
  tg.set(0, 11, -5, C.GOLD);
  torso.add(tg.buildMesh('TorsoMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 8.8 * V, 1.2 * V);
  torso.add(head);

  const hg = new VoxelGrid();
  hg.fillBox(-3, 0, -2, 3, 5, 3, C.OGRE);
  hg.fillBox(-3, 0, 3, 3, 1, 4, C.OGRE_D);
  hg.fillBoxSymX(2, 1, 4, 2, 2, 4, C.BONE);
  hg.fillBox(-3, 4, 3, 3, 4, 4, C.OGRE_D);
  hg.clear(-2, 3, 3);
  hg.clear(2, 3, 3);
  hg.set(0, 2, 4, C.SKIN);
  for (const s of [1, -1]) {
    hg.fillBox(s * 4, 2, -1, s * 5, 3, 0, C.OGRE);
    hg.set(s * 6, 3, -1, C.SKIN);
  }
  head.add(hg.buildMesh('HeadMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const eyeGeo = new THREE.BoxGeometry(V * 0.98, V * 0.98, V * 0.7);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(2 * V, 3.5 * V, 3.05 * V);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(-2 * V, 3.5 * V, 3.05 * V);
  head.add(eyeL, eyeR);

  const armL = new THREE.Group();
  armL.name = 'Arm_L';
  armL.position.set(6 * V, 7.5 * V, 0);
  const agL = new VoxelGrid();
  agL.fillBox(-1, -7, -1, 1, 1, 1, C.OGRE);
  agL.fillBox(-1, -5, -1, 1, -4, 1, C.LEATHER_D);
  agL.fillBox(2, -7, -2, 2, -2, 3, C.WOOD);
  agL.fillBox(2, -6, -1, 2, -3, 2, C.LEATHER_L);
  agL.set(3, -5, 0, C.STEEL_L);
  agL.set(3, -4, 1, C.STEEL_L);
  armL.add(agL.buildMesh('ArmMesh_L', mat, V, [0, 0.5, 0.5], colorCount));
  torso.add(armL);

  const armR = new THREE.Group();
  armR.name = 'Arm_R';
  armR.position.set(-6 * V, 7.5 * V, 0);
  const agR = new VoxelGrid();
  agR.fillBox(-1, -7, -1, 1, 1, 1, C.OGRE);
  agR.fillBox(-1, -5, -1, 1, -4, 1, C.LEATHER_D);
  armR.add(agR.buildMesh('ArmMesh_R', mat, V, [1, 0.5, 0.5], colorCount));
  torso.add(armR);

  const weapon = new THREE.Group();
  weapon.name = 'WeaponSocket_R';
  weapon.position.set(-0.5 * V, -6.5 * V, 1 * V);
  armR.add(weapon);

  const cg = new VoxelGrid();
  cg.fillBox(0, 0, -2, 0, 0, 5, C.WOOD);
  cg.fillBox(-1, -1, 6, 1, 1, 11, C.WOOD);
  cg.fillBox(-1, -1, 8, 1, 1, 8, C.STEEL_D);
  cg.set(2, 0, 9, C.STEEL_L);
  cg.set(-2, 0, 9, C.STEEL_L);
  cg.set(0, 2, 10, C.STEEL_L);
  cg.set(0, -2, 10, C.STEEL_L);
  cg.set(0, 0, 12, C.STEEL_L);
  weapon.add(cg.buildMesh('ClubMesh', mat, V, [0.5, 0.5, 0.5], colorCount));

  enableShadows(root);
  addAbilityReleaseNode(root);
  const clips = makeBipedClips({
    torsoY: 7 * V,
    walkPeriod: 1.25,
    leanForward: 8,
    strideDeg: 24,
    armSwing: 22,
    bobHeight: 0.05,
    heavy: true,
    abilityStyle: 'roar',
  });

  // MUERTE ÚNICA BIG GOBLIN: tambalea agarrándose la panza, cae de rodillas y se desploma DE BRUCES hacia adelante con rebote pesado
  const dT = [0, 0.25, 0.5, 0.78, 0.92, 1.5];
  clips[4] = new THREE.AnimationClip('Death', 1.5, [
    positionTrack('Torso', dT, [
      [0, 7 * V, 0],
      [0.08, 6.2 * V, 0.05],
      [0, 4.2 * V, 0.14],
      [0, 3.4 * V, 0.48],
      [0, 3.8 * V, 0.52],
      [0, 3.3 * V, 0.54],
    ]),
    rotationTrack('Torso', dT, [
      [0, 0, 0],
      [18, -14, 10],
      [38, 0, -6],
      [88, 4, 0],
      [82, 4, 0],
      [90, 4, 0],
    ]),
    rotationTrack('Head', dT, [[0, 0, 0], [22, 15, 0], [34, -10, 0], [-18, 22, 0], [-12, 22, 0], [-16, 22, 0]]),
    rotationTrack('Arm_L', dT, [[0, 0, 8], [-45, -30, 14], [-70, 0, 28], [-145, 0, 40], [-135, 0, 36], [-142, 0, 38]]),
    rotationTrack('Arm_R', dT, [[-12, 0, -8], [-55, 30, -14], [-80, 0, -24], [-155, 0, -32], [-142, 0, -28], [-150, 0, -30]]),
    rotationTrack('Leg_L', dT, [[0, 0, 0], [18, 0, 0], [65, 0, 8], [86, 0, 12], [82, 0, 12], [86, 0, 12]]),
    rotationTrack('Leg_R', dT, [[0, 0, 0], [14, 0, 0], [62, 0, -8], [86, 0, -12], [82, 0, -12], [86, 0, -12]]),
  ]);

  return { group: root, animations: clips, joints: ['Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R'] };
}

// ============================================================================
// 4. MINI-BOSS GOBLIN — Muerte única: sobrecarga del núcleo de escudo y desplome LATERAL blindado
// ============================================================================
export function buildMiniBossGoblin() {
  const V = 0.068;
  const root = new THREE.Group();
  root.name = 'MiniBossGoblin_Root';

  const { material: mat, colorCount } = makeZ1Material('Mat_MiniBossGoblinVoxel');
  const shieldGlow = makeGlowMaterial('Mat_MiniBossShieldCore', 0x3ad6ff, 0x0095ff, 1.9);

  function createLeg(side) {
    const sign = side === 'L' ? 1 : -1;
    const leg = new THREE.Group();
    leg.name = `Leg_${side}`;
    leg.position.set(sign * 3.8 * V, 9 * V, 0);

    const g = new VoxelGrid();
    g.fillBox(-2, 0, -2, 2, 2, 4, C.IRON);
    g.fillBox(-2, 0, 4, 2, 1, 4, C.STEEL_L);
    g.fillBox(-2, 3, -2, 2, 8, 2, C.STEEL_D);
    g.fillBox(-2, 4, 2, 2, 6, 3, C.IRON);
    g.set(0, 5, 4, C.STEEL_L);
    g.setSymX(2, 5, 3, C.GOLD);
    g.fillBox(sign * 2, 6, -1, sign * 3, 8, 1, C.IRON);
    leg.add(g.buildMesh(`LegMesh_${side}`, mat, V, [0.5, 9, 0.5], colorCount));
    return leg;
  }
  root.add(createLeg('L'), createLeg('R'));

  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 9 * V, 0);
  root.add(torso);

  const tg = new VoxelGrid();
  tg.fillBox(-5, -2, -3, 5, 1, 3, C.LEATHER_D);
  tg.fillBoxSymX(3, -2, 3, 5, 0, 4, C.IRON);
  tg.fillBox(-2, -3, 3, 2, 0, 4, C.RED_D);
  tg.fillBox(-6, 1, -4, 6, 2, 4, C.LEATHER);
  tg.fillBox(-2, 1, 4, 2, 3, 5, C.BONE);
  tg.set(-1, 2, 5, C.CHARCOAL);
  tg.set(1, 2, 5, C.CHARCOAL);
  tg.fillBox(-6, 3, -4, 6, 11, 3, C.IRON);
  tg.fillBox(-5, 4, 4, 5, 10, 5, C.STEEL_D);
  tg.clearBox(-2, 5, 5, 2, 8, 5);
  tg.fillBox(-3, 9, 5, 3, 9, 5, C.GOLD);
  tg.fillBox(-3, 4, 5, 3, 4, 5, C.GOLD);
  tg.setSymX(4, 10, 5, C.STEEL_L);
  tg.setSymX(4, 5, 5, C.STEEL_L);
  tg.fillBox(-4, 4, -6, 4, 10, -4, C.STEEL_D);
  tg.fillBoxSymX(3, 9, -6, 4, 13, -5, C.IRON);
  tg.setSymX(3, 13, -5, C.BLUE);
  tg.fillBox(-2, 5, -7, 2, 9, -6, C.IRON);
  tg.fillBox(-4, 11, -3, 4, 12, 3, C.FUR);
  torso.add(tg.buildMesh('TorsoMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const shieldCore = new THREE.Mesh(new THREE.BoxGeometry(3.2 * V, 3.2 * V, 1.4 * V), shieldGlow);
  shieldCore.name = 'ShieldCore';
  shieldCore.position.set(0, 7 * V, 5.1 * V);
  torso.add(shieldCore);

  const backCore = new THREE.Mesh(new THREE.BoxGeometry(2.6 * V, 3.6 * V, 1 * V), shieldGlow);
  backCore.name = 'BackCore';
  backCore.position.set(0, 7.5 * V, -6.8 * V);
  torso.add(backCore);

  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 12.2 * V, 1 * V);
  torso.add(head);

  const hg = new VoxelGrid();
  hg.fillBox(-4, 0, -2, 4, 4, 4, C.OGRE);
  hg.fillBox(-3, 0, 4, 3, 1, 5, C.OGRE_D);
  hg.fillBoxSymX(2, 1, 5, 2, 3, 5, C.BONE);
  hg.fillBox(-2, 0, 5, 2, 0, 5, C.IRON);
  hg.fillBox(-5, 4, -4, 5, 8, 4, C.IRON);
  hg.fillBox(-4, 8, -3, 4, 9, 3, C.STEEL_D);
  hg.fillBox(0, 3, 4, 0, 9, 5, C.STEEL_L);
  hg.fillBoxSymX(4, 1, 2, 5, 4, 4, C.STEEL_D);
  for (const s of [1, -1]) {
    hg.fillBox(s * 5, 5, 0, s * 7, 6, 1, C.GOLD);
    hg.fillBox(s * 7, 6, 1, s * 8, 8, 2, C.BONE);
    hg.fillBox(s * 7, 9, 2, s * 7, 11, 3, C.BONE);
    hg.set(s * 6, 12, 3, C.BONE);
  }
  head.add(hg.buildMesh('HeadMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(1.3 * V, 1 * V, 0.7 * V), shieldGlow);
  eyeL.position.set(2.2 * V, 3.2 * V, 4.15 * V);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(1.3 * V, 1 * V, 0.7 * V), shieldGlow);
  eyeR.position.set(-2.2 * V, 3.2 * V, 4.15 * V);
  head.add(eyeL, eyeR);

  function createArm(side) {
    const sign = side === 'L' ? 1 : -1;
    const arm = new THREE.Group();
    arm.name = `Arm_${side}`;
    arm.position.set(sign * 7.6 * V, 10.2 * V, 0);

    const ag = new VoxelGrid();
    ag.fillBox(-2, -1, -3, 2, 3, 3, C.IRON);
    ag.fillBox(-2, 3, -2, 2, 4, 2, C.STEEL_D);
    ag.fillBox(-2, 2, -3, 2, 2, 3, C.GOLD);
    ag.fillBox(sign * 3, 1, -1, sign * 3, 2, 1, C.STEEL_L);
    ag.set(sign * 4, 2, 0, C.STEEL_L);
    ag.set(sign * 1, 5, 0, C.STEEL_L);
    ag.fillBox(-2, -5, -2, 1, -2, 2, C.OGRE);
    ag.fillBox(-2, -9, -2, 2, -5, 2, C.IRON);
    ag.fillBox(-2, -6, -2, 2, -6, 2, C.STEEL_L);
    ag.set(sign * 2, -8, 2, C.STEEL_L);
    arm.add(ag.buildMesh(`ArmMesh_${side}`, mat, V, [0.5 - sign * 0.5, 0.5, 0.5], colorCount));
    return arm;
  }
  const armL = createArm('L');
  const armR = createArm('R');
  torso.add(armL, armR);

  const weapon = new THREE.Group();
  weapon.name = 'WeaponSocket_R';
  weapon.position.set(-0.5 * V, -8.5 * V, 1.5 * V);
  armR.add(weapon);

  const ax = new VoxelGrid();
  ax.fillBox(0, 0, -6, 0, 0, 16, C.WOOD);
  ax.fillBox(0, 0, -2, 0, 0, 3, C.LEATHER_D);
  ax.fillBox(-1, -1, -7, 1, 1, -6, C.IRON);
  ax.fillBox(-1, -1, 10, 1, 1, 15, C.IRON);
  ax.fillBox(0, -5, 10, 0, 5, 15, C.STEEL_D);
  ax.fillBox(0, -6, 11, 0, 6, 16, C.STEEL_L);
  ax.clear(0, -2, 16);
  ax.clear(0, 3, 16);
  ax.fillBox(0, 0, 17, 0, 0, 18, C.STEEL_L);
  weapon.add(ax.buildMesh('BattleAxeMesh', mat, V, [0.5, 0.5, 0.5], colorCount));

  enableShadows(root);
  addAbilityReleaseNode(root);
  const clips = makeBipedClips({
    torsoY: 9 * V,
    walkPeriod: 1.32,
    leanForward: 6,
    strideDeg: 22,
    armSwing: 20,
    bobHeight: 0.06,
    heavy: true,
    abilityStyle: 'shield',
  });
  clips[3].tracks.push(scaleTrack('ShieldCore', [0, 0.3, 0.6, 0.95, 1.25], [1, 1.55, 1.7, 1.4, 1]));

  // MUERTE ÚNICA MINI-BOSS GOBLIN: el generador de escudo hace cortocircuito, tiembla y cae pesadamente DE COSTADO
  const dT = [0, 0.16, 0.32, 0.58, 0.9, 1.55];
  clips[4] = new THREE.AnimationClip('Death', 1.55, [
    positionTrack('Torso', dT, [
      [0, 9 * V, 0],
      [-0.08, 8.6 * V, 0],
      [0.12, 8.0 * V, 0],
      [0.24, 6.2 * V, 0],
      [0.68, 4.4 * V, 0.08],
      [0.72, 4.2 * V, 0.08],
    ]),
    rotationTrack('Torso', dT, [
      [0, 0, 0],
      [6, -12, 14],
      [-4, 10, -18],
      [10, 16, -42],
      [14, 18, -88],
      [14, 18, -88],
    ]),
    rotationTrack('Head', dT, [[0, 0, 0], [-14, 12, -10], [18, -12, 14], [12, 0, -20], [8, 16, -24], [8, 16, -24]]),
    rotationTrack('Arm_L', dT, [[0, 0, 8], [-60, -25, 22], [-50, -20, 35], [-20, 0, 68], [-10, 0, 92], [-10, 0, 92]]),
    rotationTrack('Arm_R', dT, [[-12, 0, -8], [-45, 20, -18], [-85, 0, -32], [-45, 0, -20], [-20, 0, -14], [-20, 0, -14]]),
    rotationTrack('Leg_L', dT, [[0, 0, 0], [0, 0, 12], [0, 0, -14], [12, 0, -36], [10, 0, -78], [10, 0, -78]]),
    rotationTrack('Leg_R', dT, [[0, 0, 0], [0, 0, -8], [0, 0, -18], [-10, 0, -42], [-12, 0, -82], [-12, 0, -82]]),
    scaleTrack('ShieldCore', [0, 0.16, 0.32, 0.55, 1.55], [1, 1.65, 0.3, 0.01, 0.01]),
    scaleTrack('BackCore', [0, 0.16, 0.32, 0.55, 1.55], [1, 1.55, 0.25, 0.01, 0.01]),
  ]);

  return { group: root, animations: clips, joints: ['Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R'] };
}

// ============================================================================
// 5. BOSS GOBLIN / REY ORCO — CAPA REAL ARTICULADA Y ANIMADA + MUERTE ÉPICA ÚNICA
// ============================================================================
export function buildBossGoblin() {
  const V = 0.078;
  const root = new THREE.Group();
  root.name = 'BossGoblin_Root';

  const { material: mat, colorCount } = makeZ1Material('Mat_BossGoblinVoxel');
  const rubyGlow = makeGlowMaterial('Mat_BossGoblinRuby', 0xff3b30, 0xd80c00, 2.1);

  function createLeg(side) {
    const sign = side === 'L' ? 1 : -1;
    const leg = new THREE.Group();
    leg.name = `Leg_${side}`;
    leg.position.set(sign * 4.2 * V, 9 * V, 0);

    const g = new VoxelGrid();
    g.fillBox(-3, 0, -3, 2, 2, 4, C.IRON);
    g.fillBox(-3, 2, 4, 2, 2, 4, C.GOLD);
    g.fillBox(-2, 3, -2, 2, 8, 2, C.OGRE_D);
    g.fillBox(-3, 3, 1, 2, 6, 3, C.IRON);
    g.fillBox(-2, 4, 3, 1, 5, 4, C.GOLD);
    g.set(0, 5, 4, C.RED);
    leg.add(g.buildMesh(`LegMesh_${side}`, mat, V, [0, 9, 0.5], colorCount));
    return leg;
  }
  root.add(createLeg('L'), createLeg('R'));

  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 9 * V, 0);
  root.add(torso);

  const tg = new VoxelGrid();
  tg.fillBox(-6, -3, -4, 6, 1, 4, C.IRON);
  tg.fillBox(-3, -4, 4, 3, 1, 4, C.RED);
  tg.fillBox(-3, -4, 4, 3, -4, 4, C.GOLD);
  tg.fillBox(-7, 1, -4, 7, 2, 4, C.GOLD);
  tg.fillBox(-2, 1, 5, 2, 3, 5, C.RED);
  tg.fillBox(-7, 3, -4, 7, 12, 4, C.IRON);
  tg.fillBox(-6, 4, 4, 6, 11, 5, C.IRON);
  tg.fillBox(-5, 5, 5, 5, 5, 5, C.GOLD);
  tg.fillBox(-4, 8, 5, 4, 9, 5, C.GOLD);
  tg.fillBox(-2, 6, 5, 2, 10, 5, C.RED_D);
  tg.fillBox(-8, 10, -5, 8, 13, 3, C.FUR);
  tg.fillBoxSymX(5, 13, -5, 5, 19, -5, C.IRON);
  tg.fillBoxSymX(4, 16, -6, 6, 18, -4, C.BONE);
  tg.setSymX(5, 17, -4, C.CHARCOAL);
  torso.add(tg.buildMesh('TorsoMesh', mat, V, [0.5, 0, 0.5], colorCount));

  // CAPA REAL ARTICULADA SEPARADA (ondea con viento, caminata, ataque, habilidad y muerte!)
  const cape = new THREE.Group();
  cape.name = 'RoyalCape';
  cape.position.set(0, 11.2 * V, -5.2 * V);
  torso.add(cape);

  const cg = new VoxelGrid();
  cg.fillBox(-7, -17, -1, 7, 0, 0, C.RED);
  cg.fillBox(-6, -18, -1, 6, -17, 0, C.RED_D);
  cg.fillBox(-6, -16, -1, 6, -16, 0, C.GOLD); // Borde dorado real
  cg.fillBox(-1, -14, -1, 1, -3, -1, C.GOLD); // Emblema vertical en la espalda
  cg.clear(-2, -18, -1);
  cg.clear(-2, -18, 0);
  cg.clear(3, -18, -1);
  cg.clear(3, -18, 0);
  cape.add(cg.buildMesh('RoyalCapeMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const chestRuby = new THREE.Mesh(new THREE.BoxGeometry(2.2 * V, 2.8 * V, 1.2 * V), rubyGlow);
  chestRuby.name = 'RoyalRuby';
  chestRuby.position.set(0, 8 * V, 5.4 * V);
  torso.add(chestRuby);

  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 12.8 * V, 1.2 * V);
  torso.add(head);

  const hg = new VoxelGrid();
  hg.fillBox(-4, 0, -3, 4, 6, 4, C.OGRE);
  hg.fillBox(-4, 0, 4, 4, 2, 5, C.OGRE_D);
  hg.fillBox(-2, -3, 4, 2, 0, 5, C.CHARCOAL);
  hg.fillBox(-1, -2, 5, 1, -2, 5, C.GOLD);
  hg.fillBoxSymX(3, 1, 5, 3, 4, 5, C.BONE);
  hg.fillBox(-4, 5, 4, 4, 5, 5, C.OGRE_D);
  hg.clear(-2, 4, 4);
  hg.clear(2, 4, 4);
  for (const s of [1, -1]) {
    hg.fillBox(s * 5, 3, -1, s * 6, 4, 0, C.OGRE);
    hg.set(s * 7, 5, -1, C.SKIN);
    hg.set(s * 5, 2, 0, C.GOLD);
  }
  hg.fillBox(-5, 6, -4, 5, 8, 4, C.GOLD);
  hg.fillBox(-4, 8, -3, 4, 8, 3, C.RED_D);
  hg.fillBox(-4, 9, 4, -4, 11, 4, C.GOLD);
  hg.fillBox(4, 9, 4, 4, 11, 4, C.GOLD);
  hg.fillBox(0, 9, 4, 0, 12, 4, C.GOLD);
  hg.fillBoxSymX(4, 9, -4, 4, 10, -4, C.GOLD);
  head.add(hg.buildMesh('HeadMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(1.2 * V, 1 * V, 0.7 * V), rubyGlow);
  eyeL.position.set(2.2 * V, 4.2 * V, 4.15 * V);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(1.2 * V, 1 * V, 0.7 * V), rubyGlow);
  eyeR.position.set(-2.2 * V, 4.2 * V, 4.15 * V);
  const crownGem = new THREE.Mesh(new THREE.BoxGeometry(1.6 * V, 2 * V, 1 * V), rubyGlow);
  crownGem.position.set(0, 8.2 * V, 4.4 * V);
  head.add(eyeL, eyeR, crownGem);

  function createArm(side) {
    const sign = side === 'L' ? 1 : -1;
    const arm = new THREE.Group();
    arm.name = `Arm_${side}`;
    arm.position.set(sign * 8.6 * V, 11 * V, 0);

    const ag = new VoxelGrid();
    ag.fillBox(-3, -1, -3, 3, 3, 3, C.IRON);
    ag.fillBox(-3, 2, -3, 3, 3, 3, C.GOLD);
    ag.fillBox(sign * 1, 4, -1, sign * 3, 6, 1, C.BONE);
    ag.set(sign * 4, 2, 0, C.GOLD);
    ag.fillBox(-2, -6, -2, 2, -2, 2, C.OGRE);
    ag.fillBox(-2, -10, -2, 2, -6, 2, C.IRON);
    ag.fillBox(-2, -6, -2, 2, -6, 2, C.GOLD);
    ag.fillBox(-2, -10, -2, 2, -10, 2, C.GOLD);
    arm.add(ag.buildMesh(`ArmMesh_${side}`, mat, V, [0.5 - sign * 0.5, 0.5, 0.5], colorCount));
    return arm;
  }
  const armL = createArm('L');
  const armR = createArm('R');
  torso.add(armL, armR);

  const weapon = new THREE.Group();
  weapon.name = 'WeaponSocket_R';
  weapon.position.set(-0.5 * V, -9 * V, 1.5 * V);
  armR.add(weapon);

  const ax = new VoxelGrid();
  ax.fillBox(0, 0, -7, 0, 0, 19, C.IRON);
  ax.fillBox(0, 0, -2, 0, 0, 4, C.RED_D);
  ax.fillBox(-1, -1, -8, 1, 1, -7, C.GOLD);
  ax.fillBox(-1, -2, 9, 1, 2, 15, C.GOLD);
  ax.fillBox(0, -6, 9, 0, 6, 15, C.STEEL_D);
  ax.fillBox(0, -7, 10, 0, 7, 16, C.STEEL_L);
  ax.clearBox(0, -2, 16, 0, 2, 16);
  ax.fillBox(0, 0, 19, 0, 0, 21, C.GOLD);
  weapon.add(ax.buildMesh('RoyalAxeMesh', mat, V, [0.5, 0.5, 0.5], colorCount));

  const axeRune = new THREE.Mesh(new THREE.BoxGeometry(1.5 * V, 2.4 * V, 2.4 * V), rubyGlow);
  axeRune.name = 'AxeRune';
  axeRune.position.set(0, 0, 12 * V);
  weapon.add(axeRune);

  enableShadows(root);
  addAbilityReleaseNode(root);
  const clips = makeBipedClips({
    torsoY: 9 * V,
    walkPeriod: 1.48,
    leanForward: 5,
    strideDeg: 20,
    armSwing: 18,
    bobHeight: 0.07,
    heavy: true,
    abilityStyle: 'summon',
  });

  // Animación fluida de la capa real en Idle, Walk, Attack y Ability
  clips[0].tracks.push(
    rotationTrack('RoyalCape', [0, 0.45, 0.9, 1.35, 1.8], [[8, 0, 0], [16, 4, 2], [11, 0, 0], [18, -4, -2], [8, 0, 0]])
  );
  clips[1].tracks.push(
    rotationTrack('RoyalCape', [0, 0.37, 0.74, 1.11, 1.48], [[14, 0, 0], [28, -8, 4], [16, 0, 0], [28, 8, -4], [14, 0, 0]])
  );
  clips[2].tracks.push(
    rotationTrack('RoyalCape', [0, 0.26, 0.5, 1.1], [[10, 0, 0], [4, -12, 0], [42, 14, 0], [10, 0, 0]])
  );
  clips[3].tracks.push(
    scaleTrack('RoyalRuby', [0, 0.35, 0.7, 1.25], [1, 1.6, 1.5, 1]),
    rotationTrack('RoyalCape', [0, 0.35, 0.7, 1.25], [[10, 0, 0], [38, 0, 0], [26, 0, 0], [10, 0, 0]])
  );

  // MUERTE ÉPICA ÚNICA DEL REY ORCO: cae de rodillas, alza el hacha desafiante por última vez, y se desploma en diagonal con la capa ondeando
  const dT = [0, 0.32, 0.65, 0.95, 1.25, 1.85];
  clips[4] = new THREE.AnimationClip('Death', 1.85, [
    positionTrack('Torso', dT, [
      [0, 9 * V, 0],
      [0, 5.2 * V, 0.08],
      [0, 5.4 * V, 0.06],
      [-0.22, 4.4 * V, 0.38],
      [-0.36, 3.6 * V, 0.58],
      [-0.36, 3.6 * V, 0.58],
    ]),
    rotationTrack('Torso', dT, [
      [0, 0, 0],
      [20, 0, 0],
      [-16, -10, 6],
      [58, -24, 30],
      [84, -28, 36],
      [84, -28, 36],
    ]),
    rotationTrack('Head', dT, [[0, 0, 0], [18, 0, 0], [-36, 0, 0], [22, -18, 12], [28, -22, 16], [28, -22, 16]]),
    rotationTrack('Arm_R', dT, [[-12, 0, -8], [-45, 0, -14], [-150, 0, -24], [-95, 0, -45], [-60, 0, -68], [-60, 0, -68]]),
    rotationTrack('Arm_L', dT, [[0, 0, 8], [-55, -35, 18], [-35, -30, 24], [-110, 0, 48], [-128, 0, 62], [-128, 0, 62]]),
    rotationTrack('Leg_L', dT, [[0, 0, 0], [52, 0, 0], [54, 0, 0], [72, 0, 22], [82, 0, 28], [82, 0, 28]]),
    rotationTrack('Leg_R', dT, [[0, 0, 0], [-35, 0, 0], [-38, 0, 0], [45, 0, -18], [68, 0, -22], [68, 0, -22]]),
    rotationTrack('RoyalCape', dT, [[10, 0, 0], [34, 0, 0], [20, 0, 0], [58, 10, 0], [14, 0, 0], [10, 0, 0]]),
    scaleTrack('RoyalRuby', [0, 0.65, 1.05, 1.85], [1, 1.4, 0.02, 0.02]),
    scaleTrack('AxeRune', [0, 0.65, 1.05, 1.85], [1, 1.3, 0.02, 0.02]),
  ]);

  return { group: root, animations: clips, joints: ['Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R', 'RoyalCape'] };
}
