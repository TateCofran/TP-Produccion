import * as THREE from 'three';
import { addAbilityReleaseNode, enableShadows, makeAbilityReleaseTrack, makeGlowMaterial, positionTrack, rotationTrack, scaleTrack } from '../enemies/animHelpers.js';
import { VoxelGrid, createVoxelPaletteMaterial } from '../enemies/voxelBuilder.js';
import { ZONE3_RELIEF } from './relief/zone3Relief.js';

// Paleta enriquecida Zona 3 (Vampiros, Pesadillas, Ángel Caído)
const Z3_PALETTE = [
  '#e0dae6', // 0: Piel vampiro pálida
  '#b4aab8', // 1: Piel pálida sombra
  '#14121b', // 2: Obsidiana / negro profundo
  '#2d2538', // 3: Púrpura oscuro sombra
  '#522a75', // 4: Violeta pesadilla
  '#a232bd', // 5: Magenta sombra
  '#c21b2b', // 6: Carmesí sangre
  '#75101b', // 7: Carmesí oscuro
  '#f04c58', // 8: Rojo brillante
  '#e3b542', // 9: Oro corrupto
  '#8c6b24', // 10: Oro oscuro
  '#f2edf4', // 11: Blanco / alabastro / colmillos
  '#5c1e34', // 12: Carne oscura (Ojo Maligno)
  '#b4bed0', // 13: Acero plateado
  '#3e4454', // 14: Acero oscuro
];

const C = {
  PALE: 0, PALE_D: 1,
  BLACK: 2, DARK_PURP: 3, VIOLET: 4, MAGENTA: 5,
  CRIMSON: 6, CRIMSON_D: 7, RED_L: 8,
  GOLD: 9, GOLD_D: 10, WHITE: 11, FLESH: 12,
  STEEL_L: 13, STEEL_D: 14,
};

function makeZ3Material(name) {
  return createVoxelPaletteMaterial(name, Z3_PALETTE, {
    roughness: 0.76,
    metalness: 0.16,
    kinds: 'skin skin cloth cloth cloth glow cloth cloth glow metal metal bone skin metal metal',
    relief: ZONE3_RELIEF[name],
    names: C,
  });
}

// ============================================================================
// 11. VAMPIRO — MÁS DETALLE + CAPA ARTICULADA + NUEVAS WALK, ATTACK, ABILITY Y DEATH
// ============================================================================
export function buildVampiro() {
  const V = 0.045;
  const root = new THREE.Group();
  root.name = 'Vampiro_Root';

  const { material: mat, colorCount } = makeZ3Material('Mat_VampiroVoxel');
  const eyeMat = makeGlowMaterial('Mat_VampiroEye', 0xff2b38, 0xd80018, 2.0);

  // Nodo unificado Body (cadera en Y = 12*V) para que las piernas SIEMPRE sigan al cuerpo sin despegarse jamás!
  const body = new THREE.Group();
  body.name = 'Body';
  body.position.set(0, 12 * V, 0);
  root.add(body);

  function createLeg(side) {
    const sign = side === 'L' ? 1 : -1;
    const leg = new THREE.Group();
    leg.name = `Leg_${side}`;
    leg.position.set(sign * 2.5 * V, 0, 0);

    const g = new VoxelGrid();
    g.fillBox(-1, 0, -1, 1, 2, 3, C.BLACK);
    g.fillBox(-1, 3, -1, 1, 5, 1, C.BLACK);
    g.fillBox(-1, 5, 1, 1, 5, 1, C.GOLD);
    g.fillBox(-1, 6, -1, 1, 11, 1, C.DARK_PURP);
    leg.add(g.buildMesh(`LegMesh_${side}`, mat, V, [0.5, 12, 0.5], colorCount));
    return leg;
  }
  body.add(createLeg('L'), createLeg('R'));

  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 0, 0);
  body.add(torso);

  const tg = new VoxelGrid();
  // Levita aristocrática entallada con faldones, botones dorados, chaleco carmesí y chorrera blanca
  tg.fillBox(-4, -4, -3, 4, 1, 2, C.BLACK);
  tg.clearBox(-1, -4, 2, 1, 0, 2);
  tg.fillBoxSymX(2, -4, 2, 4, -4, 2, C.GOLD); // Ribete dorado de faldones
  tg.fillBox(-4, 2, -2, 4, 12, 2, C.BLACK);
  tg.fillBox(-3, 2, 2, 3, 11, 3, C.CRIMSON_D);
  tg.fillBoxSymX(3, 3, 3, 3, 11, 3, C.CRIMSON); // Solapas seda carmesí
  tg.setSymX(2, 4, 3, C.GOLD);                  // Botones dorados
  tg.setSymX(2, 6, 3, C.GOLD);
  tg.setSymX(2, 8, 3, C.GOLD);
  tg.fillBox(-1, 7, 3, 1, 11, 4, C.WHITE);      // Chorrera blanca con volumen
  tg.fillBox(-4, 2, -2, 4, 2, 3, C.GOLD);       // Cinturón dorado
  tg.set(0, 2, 3, C.CRIMSON);
  tg.fillBoxSymX(3, 12, -2, 5, 12, 2, C.GOLD);  // Charreteras doradas
  // Gran cuello alto de murciélago multicapa enmarcado atrás
  tg.fillBox(-5, 12, -3, 5, 17, -3, C.BLACK);
  tg.fillBox(-4, 12, -2, 4, 16, -2, C.CRIMSON);
  tg.fillBoxSymX(5, 13, -2, 6, 18, 0, C.BLACK);
  tg.setSymX(6, 19, -1, C.BLACK);
  tg.setSymX(5, 18, 0, C.GOLD);
  torso.add(tg.buildMesh('TorsoMesh', mat, V, [0.5, 0, 0.5], colorCount));

  // CAPA DE VAMPIRO ARTICULADA SEPARADA (ondea y envuelve en Ability!)
  const cape = new THREE.Group();
  cape.name = 'VampireCape';
  cape.position.set(0, 11.5 * V, -3.5 * V);
  torso.add(cape);
  const cg = new VoxelGrid();
  cg.fillBox(-5, -18, -1, 5, 0, -1, C.BLACK);
  cg.fillBox(-4, -17, 0, 4, -1, 0, C.CRIMSON);
  cg.clear(-2, -18, -1);
  cg.clear(2, -18, -1);
  cape.add(cg.buildMesh('VampireCapeMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const brooch = new THREE.Mesh(new THREE.BoxGeometry(1.3 * V, 1.5 * V, 0.8 * V), eyeMat);
  brooch.name = 'RubyBrooch';
  brooch.position.set(0, 9.8 * V, 4.1 * V);
  torso.add(brooch);

  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 12.6 * V, 0.6 * V);
  torso.add(head);

  const hg = new VoxelGrid();
  hg.fillBox(-3, 0, -2, 3, 6, 3, C.PALE);
  hg.fillBox(-2, 0, 3, 2, 1, 4, C.PALE_D);
  hg.setSymX(1, 0, 4, C.WHITE); // Colmillos afilados
  hg.clear(-2, 3, 3);
  hg.clear(2, 3, 3);
  hg.fillBox(-3, 4, 3, 3, 4, 4, C.BLACK);
  hg.fillBox(-3, 6, -3, 3, 7, 3, C.BLACK);
  hg.fillBox(-2, 8, -2, 2, 8, 2, C.BLACK);
  hg.set(0, 5, 4, C.BLACK); // Pico de viuda
  hg.fillBox(-3, 2, -3, 3, 6, -2, C.BLACK);
  hg.fillBoxSymX(4, 3, 0, 5, 5, -1, C.PALE); // Orejas puntiagudas largas
  head.add(hg.buildMesh('HeadMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const eyeGeo = new THREE.BoxGeometry(1.05 * V, 0.9 * V, 0.7 * V);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(2 * V, 3.5 * V, 3.1 * V);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(-2 * V, 3.5 * V, 3.1 * V);
  head.add(eyeL, eyeR);

  function createArm(side) {
    const sign = side === 'L' ? 1 : -1;
    const arm = new THREE.Group();
    arm.name = `Arm_${side}`;
    arm.position.set(sign * 5.2 * V, 11 * V, 0);

    const ag = new VoxelGrid();
    ag.fillBox(-1, -7, -1, 1, 0, 1, C.BLACK);
    ag.fillBox(-1, -7, -1, 1, -7, 1, C.CRIMSON);
    ag.fillBox(-1, -8, -1, 1, -8, 1, C.WHITE);
    ag.fillBox(-1, -10, -1, 1, -9, 1, C.PALE);
    ag.setSymX(1, -11, 1, C.CRIMSON);
    arm.add(ag.buildMesh(`ArmMesh_${side}`, mat, V, [0.5 - sign * 0.5, 0.5, 0.5], colorCount));
    return arm;
  }
  const armL = createArm('L');
  const armR = createArm('R');
  torso.add(armL, armR);

  // Estoque aristocrático plateado/dorado con cazoleta detallada
  const weapon = new THREE.Group();
  weapon.name = 'WeaponSocket_R';
  weapon.position.set(-0.5 * V, -10 * V, 1.2 * V);
  armR.add(weapon);
  const rp = new VoxelGrid();
  rp.fillBox(0, 0, -3, 0, 0, 1, C.CRIMSON_D);
  rp.set(0, 0, -4, C.GOLD);
  rp.fillBox(-2, -1, 2, 2, 1, 3, C.GOLD);
  rp.fillBox(0, 0, 4, 0, 0, 18, C.STEEL_L);
  rp.set(0, 0, 19, C.RED_L);
  weapon.add(rp.buildMesh('RapierMesh', mat, V, [0.5, 0.5, 0.5], colorCount));

  // Onda de corte sangriento para la nueva Ability del Vampiro!
  const bloodWave = new THREE.Group();
  bloodWave.name = 'BloodWave';
  bloodWave.position.set(0, 8 * V, 10 * V);
  bloodWave.scale.setScalar(0.001);
  const bwg = new VoxelGrid();
  bwg.fillBox(-5, 0, 0, 5, 1, 1, 0);
  bwg.fillBox(-7, 0, -2, -5, 1, -1, 0);
  bwg.fillBox(5, 0, -2, 7, 1, -1, 0);
  bloodWave.add(bwg.buildMesh('BloodWaveMesh', eyeMat, V, [0.5, 0.5, 0.5], 1));
  body.add(bloodWave);

  enableShadows(root);

  const idleClip = new THREE.AnimationClip('Idle', 2.0, [
    positionTrack('Body', [0, 1.0, 2.0], [[0, 12 * V, 0], [0, 12.5 * V, 0], [0, 12 * V, 0]]),
    rotationTrack('Head', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [4, 14, 0], [0, 0, 0], [4, -14, 0], [0, 0, 0]]),
    rotationTrack('VampireCape', [0, 1.0, 2.0], [[6, 0, 0], [16, 4, 0], [6, 0, 0]]),
    rotationTrack('Arm_L', [0, 1.0, 2.0], [[-22, 0, 14], [-32, 0, 20], [-22, 0, 14]]),
    rotationTrack('Arm_R', [0, 1.0, 2.0], [[8, 0, -10], [14, 0, -14], [8, 0, -10]]),
    scaleTrack('BloodWave', [0, 2.0], [0.001, 0.001]),
  ]);

  const wT = [0, 0.22, 0.44, 0.66, 0.88];
  const walkClip = new THREE.AnimationClip('Walk', 0.88, [
    positionTrack('Body', wT, [[0, 12 * V, 0], [0, 12.8 * V, 0], [0, 11.8 * V, 0], [0, 12.8 * V, 0], [0, 12 * V, 0]]),
    rotationTrack('Torso', wT, [[16, -10, 0], [20, 6, 3], [16, 10, 0], [20, -6, -3], [16, -10, 0]]),
    rotationTrack('Head', wT, [[-12, 8, 0], [-14, -4, 0], [-12, -8, 0], [-14, 4, 0], [-12, 8, 0]]),
    rotationTrack('Leg_L', wT, [[0, 0, 0], [-36, 0, 0], [0, 0, 0], [34, 0, 0], [0, 0, 0]]),
    rotationTrack('Leg_R', wT, [[0, 0, 0], [34, 0, 0], [0, 0, 0], [-36, 0, 0], [0, 0, 0]]),
    rotationTrack('Arm_L', wT, [[-58, -18, 18], [-72, -10, 22], [-58, -18, 18], [-48, -22, 16], [-58, -18, 18]]),
    rotationTrack('Arm_R', wT, [[26, 0, -14], [38, 0, -18], [26, 0, -14], [18, 0, -12], [26, 0, -14]]),
    rotationTrack('VampireCape', wT, [[24, 0, 0], [42, -8, 0], [28, 0, 0], [42, 8, 0], [24, 0, 0]]),
    scaleTrack('BloodWave', [0, 0.88], [0.001, 0.001]),
  ]);

  const aT = [0, 0.18, 0.32, 0.48, 0.8];
  const attackClip = new THREE.AnimationClip('Attack', 0.8, [
    positionTrack('Body', aT, [[0, 12 * V, 0], [0, 11.4 * V, -0.12], [0, 11.0 * V, 0.28], [0, 11.4 * V, 0.18], [0, 12 * V, 0]]),
    rotationTrack('Torso', aT, [[0, 0, 0], [6, -42, 0], [22, 28, 0], [16, 18, 0], [0, 0, 0]]),
    rotationTrack('Leg_L', aT, [[0, 0, 0], [-18, 0, 0], [28, 0, 0], [18, 0, 0], [0, 0, 0]]),
    rotationTrack('Leg_R', aT, [[0, 0, 0], [14, 0, 0], [-28, 0, 0], [-18, 0, 0], [0, 0, 0]]),
    rotationTrack('Arm_R', aT, [[8, 0, -10], [42, 0, -28], [-92, 16, -8], [-82, 12, -8], [8, 0, -10]]),
    rotationTrack('Arm_L', aT, [[-22, 0, 14], [-40, 0, 48], [32, 0, 52], [20, 0, 42], [-22, 0, 14]]),
    rotationTrack('VampireCape', aT, [[6, 0, 0], [18, -25, 0], [58, 22, 0], [36, 12, 0], [6, 0, 0]]),
    scaleTrack('BloodWave', [0, 0.8], [0.001, 0.001]),
  ]);

  // NUEVA HABILIDAD VAMPIRO (piernas siempre unidas al cuerpo!): Tajo Carmesí — salta elegante y dispara una gran media luna de sangre!
  const abT = [0, 0.22, 0.45, 0.72, 1.05, 1.25];
  const abilityClip = new THREE.AnimationClip('Ability', 1.25, [
    positionTrack('Body', abT, [[0, 12 * V, 0], [0, 10.6 * V, -0.1], [0, 16.5 * V, 0.14], [0, 12 * V, 0.24], [0, 12 * V, 0.1], [0, 12 * V, 0]]),
    rotationTrack('Torso', abT, [[0, 0, 0], [18, -36, 0], [10, 42, 0], [14, 24, 0], [4, 8, 0], [0, 0, 0]]),
    rotationTrack('Leg_L', abT, [[0, 0, 0], [-24, 0, 0], [32, 0, 6], [-12, 0, 0], [0, 0, 0], [0, 0, 0]]),
    rotationTrack('Leg_R', abT, [[0, 0, 0], [22, 0, 0], [18, 0, -6], [14, 0, 0], [0, 0, 0], [0, 0, 0]]),
    rotationTrack('Arm_R', abT, [[8, 0, -10], [-130, -35, -24], [-70, 58, -10], [-42, 30, -10], [8, 0, -10], [8, 0, -10]]),
    rotationTrack('Arm_L', abT, [[-22, 0, 14], [-80, 0, 42], [28, 0, 52], [-10, 0, 22], [-22, 0, 14], [-22, 0, 14]]),
    rotationTrack('VampireCape', abT, [[6, 0, 0], [28, -16, 0], [66, 20, 0], [32, 8, 0], [10, 0, 0], [6, 0, 0]]),
    positionTrack('BloodWave', [0, 0.44, 0.98, 1.06, 1.25], [[0, 8 * V, 10 * V], [0, 8 * V, 16 * V], [0, 6 * V, 86 * V], [0, 8 * V, 10 * V], [0, 8 * V, 10 * V]]),
    scaleTrack('BloodWave', [0, 0.42, 0.48, 0.92, 1.0, 1.25], [0.001, 0.001, 1.15, 1.65, 0.001, 0.001]),
    makeAbilityReleaseTrack(0.44, 1.25),
  ]);
  addAbilityReleaseNode(root);

  // NUEVA MUERTE VAMPIRO (cuerpo entero conectado con piernas unidas!): se lleva las manos al corazón, cae de rodillas y se derrumba de costado hacia adelante!
  const dT = [0, 0.28, 0.62, 1.02, 1.6];
  const deathClip = new THREE.AnimationClip('Death', 1.6, [
    positionTrack('Body', dT, [[0, 12 * V, 0], [0, 11.4 * V, -0.06], [0, 6.2 * V, 0.04], [0, 2.4 * V, 0.28], [0, 2.4 * V, 0.28]]),
    rotationTrack('Body', dT, [[0, 0, 0], [-14, 0, 0], [18, 8, -8], [84, 18, -24], [88, 18, -26]]),
    rotationTrack('Torso', dT, [[0, 0, 0], [-10, 0, 0], [22, 0, 0], [4, 0, 0], [4, 0, 0]]),
    rotationTrack('Head', dT, [[0, 0, 0], [-24, 0, 0], [36, 0, 0], [16, -24, 12], [16, -24, 12]]),
    rotationTrack('Leg_L', dT, [[0, 0, 0], [-10, 0, 0], [72, 0, 6], [6, 0, 12], [6, 0, 12]]),
    rotationTrack('Leg_R', dT, [[0, 0, 0], [8, 0, 0], [72, 0, -6], [10, 0, -10], [10, 0, -10]]),
    rotationTrack('Arm_L', dT, [[-22, 0, 14], [-72, -45, 14], [-68, -42, 18], [-125, 0, 48], [-130, 0, 52]]),
    rotationTrack('Arm_R', dT, [[8, 0, -10], [-65, 40, -14], [-40, 20, -24], [-115, 0, -52], [-120, 0, -56]]),
    rotationTrack('VampireCape', dT, [[6, 0, 0], [22, 0, 0], [42, 0, 0], [16, 0, 0], [12, 0, 0]]),
    scaleTrack('RubyBrooch', [0, 0.28, 0.72, 1.6], [1, 1.6, 0.01, 0.01]),
    scaleTrack('BloodWave', [0, 1.6], [0.001, 0.001]),
  ]);

  return { group: root, animations: [idleClip, walkClip, attackClip, abilityClip, deathClip], joints: ['Body', 'Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R', 'VampireCape'] };
}

// ============================================================================
// 12. PESADILLA — NUEVA ABILITY (vórtice espectral + doble zarpazo) Y NUEVA DEATH (evaporación en humo)
// ============================================================================
export function buildPesadilla() {
  const V = 0.048;
  const root = new THREE.Group();
  root.name = 'Pesadilla_Root';

  const { material: mat, colorCount } = makeZ3Material('Mat_PesadillaVoxel');
  const glowMat = makeGlowMaterial('Mat_PesadillaGlow', 0xf038ff, 0xc800e8, 2.2);

  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 0.44, 0);
  root.add(torso);

  const tg = new VoxelGrid();
  tg.fillBox(-3, -5, -3, 3, -1, 2, C.BLACK);
  tg.fillBox(-2, -8, -5, 2, -5, 0, C.DARK_PURP);
  tg.fillBox(-1, -9, -7, 1, -7, -4, C.VIOLET);
  tg.setSymX(3, -6, -2, C.DARK_PURP);
  tg.fillBox(-4, 0, -3, 4, 8, 2, C.BLACK);
  tg.fillBox(-3, 1, 2, 3, 7, 3, C.DARK_PURP);
  tg.clearBox(-2, 2, 3, 2, 6, 3);
  for (let y = 0; y <= 8; y += 2) {
    tg.fillBox(0, y, -4, 0, y + 1, -3, C.VIOLET);
    tg.set(0, y + 1, -5, C.MAGENTA);
  }
  tg.fillBoxSymX(4, 6, -2, 6, 9, 1, C.BLACK);
  tg.setSymX(6, 10, -1, C.VIOLET);
  torso.add(tg.buildMesh('ShadowBodyMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const coreMesh = new THREE.Mesh(new THREE.BoxGeometry(3.2 * V, 4.4 * V, 1.2 * V), glowMat);
  coreMesh.name = 'ShadowCore';
  coreMesh.position.set(0, 4.5 * V, 2.6 * V);
  torso.add(coreMesh);

  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 8.8 * V, 1.8 * V);
  torso.add(head);

  const hg = new VoxelGrid();
  hg.fillBox(-3, 0, -3, 3, 6, 3, C.BLACK);
  hg.fillBox(-2, 1, 3, 2, 1, 3, C.MAGENTA);
  hg.set(0, 1, 3, C.BLACK);
  hg.clear(-2, 4, 3);
  hg.clear(2, 4, 3);
  for (const s of [1, -1]) {
    hg.fillBox(s * 3, 6, 0, s * 5, 7, 0, C.DARK_PURP);
    hg.fillBox(s * 5, 8, -2, s * 6, 10, -1, C.VIOLET);
    hg.fillBox(s * 6, 11, -3, s * 6, 12, -2, C.MAGENTA);
    hg.set(s * 5, 13, -4, C.MAGENTA);
  }
  head.add(hg.buildMesh('NightmareHeadMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const eyeGeo = new THREE.BoxGeometry(1.4 * V, 1.1 * V, 0.7 * V);
  const eyeL = new THREE.Mesh(eyeGeo, glowMat);
  eyeL.position.set(2 * V, 4.2 * V, 3.1 * V);
  const eyeR = new THREE.Mesh(eyeGeo, glowMat);
  eyeR.position.set(-2 * V, 4.2 * V, 3.1 * V);
  head.add(eyeL, eyeR);

  function createArm(side) {
    const sign = side === 'L' ? 1 : -1;
    const arm = new THREE.Group();
    arm.name = `Arm_${side}`;
    arm.position.set(sign * 5.6 * V, 7.5 * V, 0.6 * V);

    const ag = new VoxelGrid();
    ag.fillBox(-1, -8, -1, 1, 0, 1, C.BLACK);
    ag.fillBox(-1, -7, 0, 1, -5, 1, C.VIOLET);
    ag.fillBox(-1, -9, 1, -1, -9, 5, C.MAGENTA);
    ag.fillBox(0, -9, 1, 0, -9, 7, C.MAGENTA);
    ag.fillBox(1, -9, 1, 1, -9, 5, C.VIOLET);
    arm.add(ag.buildMesh(`ArmMesh_${side}`, mat, V, [0.5 - sign * 0.5, 0.5, 0.5], colorCount));
    return arm;
  }
  torso.add(createArm('L'), createArm('R'));

  const shards = new THREE.Group();
  shards.name = 'ShadowOrbit';
  shards.position.set(0, 5 * V, 0);
  torso.add(shards);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const sh = new THREE.Mesh(new THREE.BoxGeometry(1.2 * V, 2.2 * V, 1.2 * V), glowMat);
    sh.position.set(Math.cos(a) * 9 * V, (i % 2 ? 1.5 : -1.5) * V, Math.sin(a) * 9 * V);
    shards.add(sh);
  }

  enableShadows(root);

  const idleClip = new THREE.AnimationClip('Idle', 1.4, [
    positionTrack('Torso', [0, 0.7, 1.4], [[0, 0.44, 0], [0, 0.58, 0], [0, 0.44, 0]]),
    rotationTrack('Arm_L', [0, 0.7, 1.4], [[-18, 0, 14], [-36, 0, 22], [-18, 0, 14]]),
    rotationTrack('Arm_R', [0, 0.7, 1.4], [[-18, 0, -14], [-36, 0, -22], [-18, 0, -14]]),
    rotationTrack('ShadowOrbit', [0, 0.7, 1.4], [[0, 0, 10], [0, 180, 10], [0, 360, 10]]),
  ]);

  const runClip = new THREE.AnimationClip('Run', 0.46, [
    positionTrack('Torso', [0, 0.23, 0.46], [[0, 0.48, 0], [0, 0.62, 0.1], [0, 0.48, 0]]),
    rotationTrack('Torso', [0, 0.23, 0.46], [[28, -8, 0], [32, 8, 0], [28, -8, 0]]),
    rotationTrack('Arm_L', [0, 0.23, 0.46], [[-52, 0, 18], [18, 0, 18], [-52, 0, 18]]),
    rotationTrack('Arm_R', [0, 0.23, 0.46], [[18, 0, -18], [-52, 0, -18], [18, 0, -18]]),
    rotationTrack('ShadowOrbit', [0, 0.23, 0.46], [[0, 0, 0], [0, 180, 0], [0, 360, 0]]),
  ]);

  const attackClip = new THREE.AnimationClip('Attack', 0.65, [
    rotationTrack('Torso', [0, 0.2, 0.36, 0.65], [[0, 0, 0], [-15, 0, 0], [28, 0, 0], [0, 0, 0]]),
    rotationTrack('Arm_L', [0, 0.2, 0.36, 0.65], [[-18, 0, 14], [-115, 0, 42], [-25, -35, 10], [-18, 0, 14]]),
    rotationTrack('Arm_R', [0, 0.2, 0.36, 0.65], [[-18, 0, -14], [-115, 0, -42], [-25, 35, -10], [-18, 0, -14]]),
  ]);

  // NUEVA HABILIDAD PESADILLA (sin estirar el cuerpo!): arremetida espectral con giro veloz y doble guadañazo cruzado!
  const abT = [0, 0.22, 0.46, 0.72, 1.0, 1.2];
  const abilityClip = new THREE.AnimationClip('Ability', 1.2, [
    positionTrack('Torso', abT, [[0, 0.44, 0], [0, 0.64, -0.2], [0, 0.54, 0.36], [0, 0.5, 0.42], [0, 0.46, 0.14], [0, 0.44, 0]]),
    rotationTrack('Torso', abT, [[0, 0, 0], [-18, -32, 0], [32, 24, 0], [26, -18, 0], [8, 0, 0], [0, 0, 0]]),
    rotationTrack('Arm_L', abT, [[-18, 0, 14], [-125, 0, 56], [-18, -56, 8], [-95, 0, 40], [-18, 0, 14], [-18, 0, 14]]),
    rotationTrack('Arm_R', abT, [[-18, 0, -14], [-125, 0, -56], [-18, 56, -8], [-95, 0, -40], [-18, 0, -14], [-18, 0, -14]]),
    rotationTrack('ShadowOrbit', [0, 0.6, 1.2], [[0, 0, 0], [0, 540, 0], [0, 720, 0]]),
    scaleTrack('ShadowOrbit', abT, [1, 1.5, 1.9, 1.35, 1, 1]),
    scaleTrack('ShadowCore', abT, [1, 1.45, 1.85, 1.3, 1, 1]),
    makeAbilityReleaseTrack(0.45, 1.2),
  ]);
  addAbilityReleaseNode(root);

  // NUEVA MUERTE PESADILLA (sin estirarse!): pierde la levitación, se retuerce agarrándose el pecho y se estrella de frente contra el suelo con las garras abiertas!
  const dT = [0, 0.22, 0.52, 0.78, 1.35];
  const deathClip = new THREE.AnimationClip('Death', 1.35, [
    positionTrack('Torso', dT, [
      [0, 0.44, 0],
      [0, 0.72, -0.12],
      [0, 0.24, 0.24],
      [0, 0.16, 0.34],
      [0, 0.16, 0.34],
    ]),
    rotationTrack('Torso', dT, [
      [0, 0, 0],
      [-28, 16, -12],
      [74, 24, -18],
      [90, 28, -22],
      [90, 28, -22],
    ]),
    rotationTrack('Head', dT, [[0, 0, 0], [-24, -18, 14], [14, -32, 22], [18, -36, 26], [18, -36, 26]]),
    rotationTrack('Arm_L', dT, [[-18, 0, 14], [-85, -42, 20], [-145, 0, 48], [-158, 0, 56], [-158, 0, 56]]),
    rotationTrack('Arm_R', dT, [[-18, 0, -14], [-85, 42, -20], [-145, 0, -48], [-158, 0, -56], [-158, 0, -56]]),
    scaleTrack('ShadowCore', [0, 0.22, 0.5, 1.35], [1, 1.7, 0.01, 0.01]),
    scaleTrack('ShadowOrbit', [0, 0.22, 0.55, 1.35], [1, 1.9, 0.01, 0.01]),
  ]);

  return { group: root, animations: [idleClip, runClip, attackClip, abilityClip, deathClip], joints: ['Torso', 'Head', 'Arm_L', 'Arm_R', 'ShadowOrbit'] };
}

// ============================================================================
// 13. OJO MALIGNO — NUEVA MUERTE: se infla temblando, el iris colapsa y se APLASTA en el suelo!
// ============================================================================
export function buildOjoMaligno() {
  const V = 0.068;
  const root = new THREE.Group();
  root.name = 'OjoMaligno_Root';

  const { material: mat, colorCount } = makeZ3Material('Mat_OjoMalignoVoxel');
  const irisGlow = makeGlowMaterial('Mat_OjoIris', 0xff3b30, 0xe81010, 2.0);
  const healGlow = makeGlowMaterial('Mat_OjoHealRing', 0xff9e3d, 0xf06500, 1.7);

  const body = new THREE.Group();
  body.name = 'Torso';
  body.position.set(0, 0.96, 0);
  root.add(body);

  const og = new VoxelGrid();
  og.fillSphere(0, 0, 0, 5.0, C.FLESH);
  og.fillSphere(0, 1, -2, 4.4, C.DARK_PURP);
  // Cuenca oscura hueca al frente de donde SALE el globo ocular al morir!
  og.clearBox(-3, -2, 3, 3, 2, 5);
  og.fillBox(-3, -2, 2, 3, 2, 2, C.BLACK);
  og.fillBox(-4, 3, 3, 4, 3, 5, C.CRIMSON_D);
  og.fillBox(-4, -3, 3, 4, -3, 5, C.CRIMSON_D);
  og.setSymX(5, 2, 0, C.BLACK);
  og.setSymX(6, 3, -1, C.CRIMSON);
  og.set(0, 6, 0, C.CRIMSON);
  body.add(og.buildMesh('EyeSocketMesh', mat, V, [0.5, 0.5, 0.5], colorCount));

  // Globo ocular completo separado (esclerótica + iris + pupila) para que SALGA expulsado del cuerpo en Death!
  const eyeball = new THREE.Group();
  eyeball.name = 'Eyeball';
  eyeball.position.set(0, 0, 3.2 * V);
  body.add(eyeball);

  const ebg = new VoxelGrid();
  ebg.fillSphere(0, 0, 0, 2.7, C.WHITE);
  ebg.clearBox(-1, -1, 2, 1, 1, 3);
  eyeball.add(ebg.buildMesh('EyeballWhiteMesh', mat, V, [0.5, 0.5, 0.5], colorCount));

  const iris = new THREE.Mesh(new THREE.BoxGeometry(3 * V, 3 * V, 0.9 * V), irisGlow);
  iris.name = 'Iris';
  iris.position.set(0, 0, 2.2 * V);
  eyeball.add(iris);

  const pupil = new THREE.Mesh(
    new THREE.BoxGeometry(0.9 * V, 2.4 * V, 1.1 * V),
    new THREE.MeshStandardMaterial({ name: 'Mat_OjoPupil', color: 0x09060a, roughness: 0.3 })
  );
  pupil.position.set(0, 0, 2.35 * V);
  eyeball.add(pupil);

  const halo = new THREE.Group();
  halo.name = 'HealHalo';
  halo.position.set(0, 6.2 * V, 0);
  body.add(halo);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const gem = new THREE.Mesh(new THREE.BoxGeometry(1.1 * V, 1.1 * V, 1.1 * V), healGlow);
    gem.position.set(Math.cos(a) * 3.8 * V, 0, Math.sin(a) * 3.8 * V);
    halo.add(gem);
  }

  for (const t of [
    { name: 'Tentacle_L', x: 3, z: 0 },
    { name: 'Tentacle_R', x: -3, z: 0 },
    { name: 'Tentacle_B', x: 0, z: -3 },
  ]) {
    const tg = new THREE.Group();
    tg.name = t.name;
    tg.position.set(t.x * V, -4.5 * V, t.z * V);
    const vg = new VoxelGrid();
    vg.fillBox(0, -3, 0, 0, 0, 0, C.FLESH);
    vg.fillBox(0, -6, -1, 0, -4, -1, C.DARK_PURP);
    vg.set(0, -7, -1, C.CRIMSON);
    tg.add(vg.buildMesh(`${t.name}Mesh`, mat, V, [0.5, 0.5, 0.5], colorCount));
    body.add(tg);
  }

  enableShadows(root);

  const idleClip = new THREE.AnimationClip('Idle', 2.0, [
    positionTrack('Torso', [0, 1.0, 2.0], [[0, 0.96, 0], [0, 1.12, 0], [0, 0.96, 0]]),
    rotationTrack('Torso', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [4, 14, 0], [0, 0, 0], [4, -14, 0], [0, 0, 0]]),
    rotationTrack('HealHalo', [0, 1.0, 2.0], [[0, 0, 0], [0, 180, 0], [0, 360, 0]]),
    rotationTrack('Tentacle_L', [0, 1.0, 2.0], [[8, 0, 10], [-14, 0, 22], [8, 0, 10]]),
    rotationTrack('Tentacle_R', [0, 1.0, 2.0], [[-14, 0, -22], [8, 0, -10], [-14, 0, -22]]),
  ]);

  const walkClip = new THREE.AnimationClip('Walk', 0.9, [
    positionTrack('Torso', [0, 0.45, 0.9], [[0, 0.96, 0], [0, 1.08, 0.08], [0, 0.96, 0]]),
    rotationTrack('Torso', [0, 0.45, 0.9], [[14, 0, 0], [18, 0, 0], [14, 0, 0]]),
    rotationTrack('Tentacle_L', [0, 0.45, 0.9], [[28, 0, 14], [42, 0, 20], [28, 0, 14]]),
    rotationTrack('Tentacle_R', [0, 0.45, 0.9], [[42, 0, -20], [28, 0, -14], [42, 0, -20]]),
  ]);

  const attackClip = new THREE.AnimationClip('Attack', 0.75, [
    positionTrack('Torso', [0, 0.22, 0.4, 0.75], [[0, 0.96, 0], [0, 1.04, -0.18], [0, 0.9, 0.3], [0, 0.96, 0]]),
    scaleTrack('Iris', [0, 0.22, 0.4, 0.75], [1, 1.35, 1.45, 1]),
  ]);

  const abilityClip = new THREE.AnimationClip('Ability', 1.3, [
    positionTrack('Torso', [0, 0.4, 0.85, 1.3], [[0, 0.96, 0], [0, 1.35, 0], [0, 1.32, 0], [0, 0.96, 0]]),
    scaleTrack('HealHalo', [0, 0.4, 0.85, 1.3], [1, 1.85, 1.75, 1]),
    rotationTrack('HealHalo', [0, 0.65, 1.3], [[0, 0, 0], [0, 360, 0], [0, 720, 0]]),
    makeAbilityReleaseTrack(0.42, 1.3),
  ]);
  addAbilityReleaseNode(root);

  // NUEVA MUERTE OJO MALIGNO: el globo ocular SALE EXPULSADO de la cuenca, rebota rodando adelante y se desintegra mientras el cuerpo cae y se disuelve!
  const dT = [0, 0.22, 0.55, 0.88, 1.22, 1.65];
  const deathClip = new THREE.AnimationClip('Death', 1.65, [
    positionTrack('Torso', dT, [[0, 0.96, 0], [0, 1.06, -0.08], [0, 0.42, -0.18], [0, 0.16, -0.22], [0, 0.12, -0.22], [0, 0.12, -0.22]]),
    rotationTrack('Torso', dT, [[0, 0, 0], [-20, 0, 12], [-58, 14, 24], [-85, 20, 28], [-90, 20, 28], [-90, 20, 28]]),
    scaleTrack('Torso', dT, [1, 1.06, 0.85, 0.55, 0.18, 0.01]),
    // El ojo sale disparado hacia afuera y adelante, cae al suelo, rebota rodando y se desintegra!
    positionTrack('Eyeball', dT, [
      [0, 0, 3.2 * V],
      [0, 1.5 * V, 10 * V],
      [0.12, -8 * V, 18 * V],
      [0.2, -3 * V, 24 * V],
      [0.24, -10 * V, 28 * V],
      [0.24, -10 * V, 28 * V],
    ]),
    rotationTrack('Eyeball', dT, [[0, 0, 0], [35, 20, 15], [160, 45, 30], [280, 75, 45], [380, 90, 60], [380, 90, 60]]),
    scaleTrack('Eyeball', dT, [1, 1.12, 1.0, 0.72, 0.25, 0.01]),
    scaleTrack('HealHalo', [0, 0.2, 0.45, 1.65], [1, 1.4, 0.01, 0.01]),
  ]);

  return { group: root, animations: [idleClip, walkClip, attackClip, abilityClip, deathClip], joints: ['Torso', 'Eyeball', 'HealHalo', 'Tentacle_L', 'Tentacle_R', 'Tentacle_B'] };
}

// ============================================================================
// 14. PROGENITOR — MÁS DETALLE + ORBES DE SANGRE + NUEVAS WALK, ATTACK, ABILITY Y DEATH
// ============================================================================
export function buildProgenitor() {
  const V = 0.056; // Grilla más fina = armadura gótica vampírica ultra detallada
  const root = new THREE.Group();
  root.name = 'Progenitor_Root';

  const { material: mat, colorCount } = makeZ3Material('Mat_ProgenitorVoxel');
  const bloodGlow = makeGlowMaterial('Mat_ProgenitorBlood', 0xff2238, 0xd80018, 2.2);

  function createLeg(side) {
    const sign = side === 'L' ? 1 : -1;
    const leg = new THREE.Group();
    leg.name = `Leg_${side}`;
    leg.position.set(sign * 3.5 * V, 12 * V, 0);

    const g = new VoxelGrid();
    g.fillBox(-2, 0, -2, 2, 2, 4, C.BLACK);
    g.fillBox(-2, 1, 4, 2, 1, 4, C.GOLD);
    g.fillBox(-2, 3, -2, 2, 11, 2, C.CRIMSON_D);
    g.fillBox(-1, 3, 2, 1, 10, 3, C.BLACK);
    g.fillBox(-2, 6, 2, 2, 8, 3, C.GOLD); // Rodillera alada dorada
    g.set(0, 7, 4, C.CRIMSON);
    leg.add(g.buildMesh(`LegMesh_${side}`, mat, V, [0.5, 12, 0.5], colorCount));
    return leg;
  }
  root.add(createLeg('L'), createLeg('R'));

  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 12 * V, 0);
  root.add(torso);

  const tg = new VoxelGrid();
  // Escarcelas blindadas con faldón carmesí y cadenas doradas
  tg.fillBox(-5, -4, -3, 5, 1, 3, C.BLACK);
  tg.fillBox(-2, -5, 3, 2, 1, 4, C.CRIMSON);
  tg.fillBox(-2, -5, 4, 2, -5, 4, C.GOLD);
  tg.fillBoxSymX(3, -4, 3, 5, 0, 4, C.CRIMSON_D);
  tg.fillBoxSymX(3, -4, 4, 5, -4, 4, C.GOLD);
  // Coraza vampírica con filigrana costal dorada + cresta de murciélago
  tg.fillBox(-5, 2, -3, 5, 13, 3, C.CRIMSON_D);
  tg.fillBox(-4, 3, 3, 4, 12, 4, C.BLACK);
  tg.fillBox(-5, 2, -3, 5, 2, 4, C.GOLD);
  tg.clearBox(-2, 6, 4, 2, 10, 4);
  tg.fillBoxSymX(3, 8, 4, 5, 11, 4, C.GOLD); // Cresta alada en pecho
  tg.fillBox(-5, 12, -4, 5, 15, -3, C.BLACK); // Collarón gótico trasero
  tg.fillBox(-5, 15, -4, 5, 15, -3, C.GOLD);
  torso.add(tg.buildMesh('TorsoMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const chestGem = new THREE.Mesh(new THREE.BoxGeometry(3.4 * V, 3.6 * V, 1.5 * V), bloodGlow);
  chestGem.name = 'BloodCore';
  chestGem.position.set(0, 8.5 * V, 4.3 * V);
  torso.add(chestGem);

  // Orbes de sangre flotando alrededor del Señor Vampiro (para Ability SelfHeal!)
  const bloodOrbit = new THREE.Group();
  bloodOrbit.name = 'BloodOrbit';
  bloodOrbit.position.set(0, 8.5 * V, 0);
  torso.add(bloodOrbit);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const orb = new THREE.Mesh(new THREE.BoxGeometry(1.6 * V, 1.6 * V, 1.6 * V), bloodGlow);
    orb.position.set(Math.cos(a) * 11 * V, 0, Math.sin(a) * 11 * V);
    bloodOrbit.add(orb);
  }

  // Grandes alas de murciélago separadas detrás del collarón (sin colisión!)
  function createBatWing(side) {
    const sign = side === 'L' ? 1 : -1;
    const wing = new THREE.Group();
    wing.name = `Wing_${side}`;
    wing.position.set(sign * 5.8 * V, 11.5 * V, -5.2 * V);

    const wg = new VoxelGrid();
    for (let i = 1; i <= 13; i++) {
      const x = sign * i;
      const y = i <= 6 ? Math.round(i * 1.15) : Math.round(13 - i * 0.9);
      wg.set(x, y, 0, C.BLACK);
      wg.set(x, y - 1, 0, C.BLACK);
      if (i === 6) {
        wg.set(x, y + 1, 1, C.GOLD);
        wg.set(x, y + 2, 1, C.WHITE);
      }
      if (i >= 2 && i <= 12) {
        const botY = -6 + (i % 3 === 0 ? -1 : 1);
        wg.fillBox(x, botY, 0, x, y - 2, 0, i % 3 === 0 ? C.CRIMSON : C.CRIMSON_D);
      }
    }
    wing.add(wg.buildMesh(`WingMesh_${side}`, mat, V, [0.5, 0.5, 0.5], colorCount));
    return wing;
  }
  torso.add(createBatWing('L'), createBatWing('R'));

  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 14 * V, 0.8 * V);
  torso.add(head);

  const hg = new VoxelGrid();
  hg.fillBox(-3, 0, -2, 3, 6, 3, C.PALE);
  hg.fillBox(-2, 0, 3, 2, 1, 4, C.PALE_D);
  hg.setSymX(2, 0, 4, C.WHITE);
  hg.clear(-2, 4, 3);
  hg.clear(2, 4, 3);
  hg.fillBoxSymX(4, 3, 0, 5, 5, -1, C.PALE);
  // Corona de Señor Vampiro con cuernos alados dorados y rubí
  hg.fillBox(-4, 6, -3, 4, 7, 4, C.BLACK);
  hg.fillBoxSymX(3, 7, 4, 4, 11, 4, C.GOLD);
  hg.fillBox(0, 7, 4, 0, 12, 4, C.CRIMSON);
  hg.fillBoxSymX(5, 7, -1, 6, 10, -2, C.GOLD);
  head.add(hg.buildMesh('HeadMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(1.15 * V, 0.95 * V, 0.7 * V), bloodGlow);
  eyeL.position.set(2 * V, 4.2 * V, 3.15 * V);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(1.15 * V, 0.95 * V, 0.7 * V), bloodGlow);
  eyeR.position.set(-2 * V, 4.2 * V, 3.15 * V);
  head.add(eyeL, eyeR);

  function createArm(side) {
    const sign = side === 'L' ? 1 : -1;
    const arm = new THREE.Group();
    arm.name = `Arm_${side}`;
    arm.position.set(sign * 7.2 * V, 12 * V, 0);

    const ag = new VoxelGrid();
    ag.fillBox(-2, -1, -3, 2, 3, 3, C.CRIMSON);
    ag.fillBox(-2, 3, -3, 2, 3, 3, C.GOLD);
    ag.fillBox(sign * 2, 3, -1, sign * 3, 5, 1, C.GOLD);
    ag.fillBox(-1, -10, -1, 1, -2, 1, C.BLACK);
    ag.fillBox(-1, -10, -1, 1, -9, 1, C.PALE);
    arm.add(ag.buildMesh(`ArmMesh_${side}`, mat, V, [0.5 - sign * 0.5, 0.5, 0.5], colorCount));
    return arm;
  }
  const armL = createArm('L');
  const armR = createArm('R');
  torso.add(armL, armR);

  // Espada de Sangre ornamental con guarda en alas de murciélago
  const weapon = new THREE.Group();
  weapon.name = 'WeaponSocket_R';
  weapon.position.set(-0.5 * V, -9.5 * V, 1.4 * V);
  armR.add(weapon);

  const sw = new VoxelGrid();
  sw.fillBox(0, 0, -5, 0, 0, 2, C.BLACK);
  sw.fillBox(-1, -1, -6, 1, 1, -5, C.GOLD);
  sw.fillBox(-4, 0, 2, 4, 0, 3, C.GOLD);
  sw.setSymX(5, 0, 4, C.GOLD);
  weapon.add(sw.buildMesh('BloodSwordHilt', mat, V, [0.5, 0.5, 0.5], colorCount));

  const blade = new THREE.Mesh(new THREE.BoxGeometry(1.2 * V, 1.8 * V, 18 * V), bloodGlow);
  blade.name = 'BloodBlade';
  blade.position.set(0, 0, 12.5 * V);
  weapon.add(blade);

  enableShadows(root);

  const idleClip = new THREE.AnimationClip('Idle', 2.0, [
    positionTrack('Torso', [0, 1.0, 2.0], [[0, 12 * V, 0], [0, 12.8 * V, 0], [0, 12 * V, 0]]),
    rotationTrack('Wing_L', [0, 1.0, 2.0], [[0, -16, 0], [0, -38, 0], [0, -16, 0]]),
    rotationTrack('Wing_R', [0, 1.0, 2.0], [[0, 16, 0], [0, 38, 0], [0, 16, 0]]),
    rotationTrack('BloodOrbit', [0, 1.0, 2.0], [[0, 0, 8], [0, 180, 8], [0, 360, 8]]),
    rotationTrack('Arm_R', [0, 1.0, 2.0], [[-14, 0, -10], [-20, 0, -14], [-14, 0, -10]]),
  ]);

  // NUEVA CAMINATA PROGENITOR: marcha aérea imponente con aleteo lento y piernas recogidas atrás!
  const wT = [0, 0.3, 0.6, 0.9, 1.2];
  const walkClip = new THREE.AnimationClip('Walk', 1.2, [
    positionTrack('Torso', wT, [[0, 13.5 * V, 0], [0, 15.2 * V, 0.08], [0, 13.5 * V, 0], [0, 15.2 * V, 0.08], [0, 13.5 * V, 0]]),
    rotationTrack('Torso', wT, [[18, -4, 0], [22, 4, 0], [18, -4, 0], [22, 4, 0], [18, -4, 0]]),
    rotationTrack('Leg_L', wT, [[26, 0, 4], [34, 0, 6], [26, 0, 4], [18, 0, 4], [26, 0, 4]]),
    rotationTrack('Leg_R', wT, [[18, 0, -4], [26, 0, -4], [34, 0, -6], [26, 0, -4], [18, 0, -4]]),
    rotationTrack('Wing_L', wT, [[0, -12, 0], [0, -56, -8], [0, -12, 0], [0, -56, -8], [0, -12, 0]]),
    rotationTrack('Wing_R', wT, [[0, 12, 0], [0, 56, 8], [0, 12, 0], [0, 56, 8], [0, 12, 0]]),
    rotationTrack('Arm_R', wT, [[18, 0, -18], [26, 0, -22], [18, 0, -18], [26, 0, -22], [18, 0, -18]]),
    rotationTrack('BloodOrbit', [0, 0.6, 1.2], [[0, 0, 0], [0, 180, 0], [0, 360, 0]]),
  ]);

  // NUEVO ATAQUE PROGENITOR: salto con impulso de alas y tajo diagonal devastador!
  const aT = [0, 0.24, 0.42, 0.62, 0.95];
  const attackClip = new THREE.AnimationClip('Attack', 0.95, [
    positionTrack('Torso', aT, [[0, 12 * V, 0], [0, 15.5 * V, -0.14], [0, 11.4 * V, 0.32], [0, 11.6 * V, 0.22], [0, 12 * V, 0]]),
    rotationTrack('Torso', aT, [[0, 0, 0], [-14, -36, 0], [24, 34, 0], [16, 22, 0], [0, 0, 0]]),
    rotationTrack('Arm_R', aT, [[-14, 0, -10], [-148, -20, -28], [-22, 42, -8], [-28, 30, -8], [-14, 0, -10]]),
    rotationTrack('Wing_L', aT, [[0, -16, 0], [0, -64, 0], [0, -12, 0], [0, -24, 0], [0, -16, 0]]),
    rotationTrack('Wing_R', aT, [[0, 16, 0], [0, 64, 0], [0, 12, 0], [0, 24, 0], [0, 16, 0]]),
  ]);

  // NUEVA HABILIDAD PROGENITOR (SelfHeal): capullo carmesí — absorbe los orbes de sangre hacia el corazón y estalla curado!
  const abT = [0, 0.35, 0.7, 0.95, 1.4];
  const abilityClip = new THREE.AnimationClip('Ability', 1.4, [
    positionTrack('Torso', abT, [[0, 12 * V, 0], [0, 15.8 * V, 0], [0, 16.2 * V, 0], [0, 14 * V, 0], [0, 12 * V, 0]]),
    rotationTrack('Wing_L', abT, [[0, -16, 0], [0, -6, 18], [0, -6, 18], [0, -68, -12], [0, -16, 0]]),
    rotationTrack('Wing_R', abT, [[0, 16, 0], [0, 6, -18], [0, 6, -18], [0, 68, 12], [0, 16, 0]]),
    rotationTrack('Arm_L', abT, [[0, 0, 10], [-72, -45, 12], [-76, -50, 12], [-135, 0, 65], [0, 0, 10]]),
    rotationTrack('Arm_R', abT, [[-14, 0, -10], [-72, 45, -12], [-76, 50, -12], [-145, 0, -55], [-14, 0, -10]]),
    scaleTrack('BloodOrbit', abT, [1, 0.35, 0.15, 1.55, 1]),
    rotationTrack('BloodOrbit', [0, 0.7, 1.4], [[0, 0, 0], [0, 540, 0], [0, 720, 0]]),
    scaleTrack('BloodCore', abT, [1, 1.4, 2.1, 1.6, 1]),
    makeAbilityReleaseTrack(0.72, 1.4),
  ]);
  addAbilityReleaseNode(root);

  // NUEVA MUERTE PROGENITOR: el corazón de sangre estalla, cae de rodillas con las alas rendidas y se desploma sobre su espada!
  const dT = [0, 0.28, 0.65, 1.05, 1.6];
  const deathClip = new THREE.AnimationClip('Death', 1.6, [
    positionTrack('Torso', dT, [[0, 12 * V, 0], [0, 11.4 * V, -0.06], [0, 6.8 * V, 0.1], [0, 3.2 * V, 0.48], [0, 3.0 * V, 0.5]]),
    rotationTrack('Torso', dT, [[0, 0, 0], [-18, 0, 0], [28, 0, 0], [82, 14, 0], [88, 16, 0]]),
    rotationTrack('Head', dT, [[0, 0, 0], [-28, 0, 0], [38, 0, 0], [18, 22, 0], [18, 22, 0]]),
    rotationTrack('Wing_L', dT, [[0, -16, 0], [0, -45, 0], [0, -30, -35], [0, -25, -62], [0, -25, -62]]),
    rotationTrack('Wing_R', dT, [[0, 16, 0], [0, 45, 0], [0, 30, 35], [0, 25, 62], [0, 25, 62]]),
    rotationTrack('Leg_L', dT, [[0, 0, 0], [10, 0, 0], [64, 0, 0], [86, 0, 16], [88, 0, 18]]),
    rotationTrack('Leg_R', dT, [[0, 0, 0], [10, 0, 0], [64, 0, 0], [86, 0, -16], [88, 0, -18]]),
    scaleTrack('BloodCore', [0, 0.28, 0.6, 1.6], [1, 1.9, 0.01, 0.01]),
    scaleTrack('BloodOrbit', [0, 0.28, 0.6, 1.6], [1, 1.8, 0.01, 0.01]),
    scaleTrack('BloodBlade', [0, 0.65, 1.1, 1.6], [1, 0.6, 0.15, 0.15]),
  ]);

  return { group: root, animations: [idleClip, walkClip, attackClip, abilityClip, deathClip], joints: ['Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R', 'Wing_L', 'Wing_R', 'BloodOrbit'] };
}

// ============================================================================
// 15. ÁNGEL CAÍDO — MÁS DETALLE, ALAS BIEN SEPARADAS DEL CUERPO, NUEVAS WALK, ATTACK, ABILITY Y DEATH
// ============================================================================
export function buildAngelCaido() {
  const V = 0.06;
  const root = new THREE.Group();
  root.name = 'AngelCaido_Root';

  const { material: mat, colorCount } = makeZ3Material('Mat_AngelCaidoVoxel');
  const empGlow = makeGlowMaterial('Mat_AngelEMP', 0xff3b6b, 0xe8004a, 2.3);
  const haloGlow = makeGlowMaterial('Mat_AngelHalo', 0xffd055, 0xe89c00, 1.95);

  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 0.56, 0);
  root.add(torso);

  const tg = new VoxelGrid();
  // Faldón catedralicio largo desgarrado + doble estola carmesí/oro
  tg.fillBox(-5, -6, -3, 5, 3, 3, C.BLACK);
  tg.clearSymX(3, -6, 3);
  tg.clearSymX(5, -6, -3);
  tg.fillBox(-2, -7, 4, 2, 13, 4, C.CRIMSON_D);
  tg.fillBox(0, -6, 4, 0, 12, 4, C.GOLD);
  tg.fillBoxSymX(4, -5, 3, 5, 2, 4, C.GOLD_D);
  // Coraza catedralicia de obsidiana, acero y crestas doradas aladas
  tg.fillBox(-5, 4, -3, 5, 15, 3, C.BLACK);
  tg.fillBox(-4, 5, 3, 4, 14, 4, C.STEEL_D);
  tg.fillBox(-5, 4, -3, 5, 4, 4, C.GOLD);
  tg.fillBox(-4, 10, 4, 4, 11, 4, C.GOLD);
  tg.fillBoxSymX(3, 12, 4, 5, 14, 4, C.GOLD); // Alas esculpidas en el pecho
  tg.fillBox(-6, 13, -3, 6, 16, 3, C.BLACK);
  tg.fillBox(-6, 16, -3, 6, 16, 3, C.GOLD);
  // Soportes dorados traseros extendidos para montar las alas SIN COLISIÓN con el cuerpo!
  tg.fillBoxSymX(4, 12, -5, 6, 14, -4, C.GOLD_D);
  torso.add(tg.buildMesh('AngelBodyMesh', mat, V, [0.5, 0, 0.5], colorCount));

  // Núcleo pectoral EMP
  const chestCore = new THREE.Mesh(new THREE.BoxGeometry(2.4 * V, 3 * V, 1.1 * V), empGlow);
  chestCore.name = 'AngelCore';
  chestCore.position.set(0, 8.5 * V, 4.3 * V);
  torso.add(chestCore);

  // ALAS EMPLUMADAS SEPARADAS DEL CUERPO Y ENTRE SÍ (montadas en ±7.6*V y Z=-5.8*V, plumas desde i=1!)
  function createAngelWing(side) {
    const sign = side === 'L' ? 1 : -1;
    const wing = new THREE.Group();
    wing.name = `Wing_${side}`;
    wing.position.set(sign * 7.6 * V, 13.8 * V, -5.8 * V);

    const wg = new VoxelGrid();
    for (let i = 1; i <= 15; i++) {
      const x = sign * i;
      const topY = Math.round(Math.sin((i / 15) * Math.PI * 0.85) * 11) + 3;
      const botY = Math.round(-9 + i * 0.45) - (i % 2 === 0 ? 1 : 0);
      wg.fillBox(x, botY, 0, x, topY, 0, C.BLACK);
      if (i <= 11) {
        wg.fillBox(x, Math.max(botY + 3, 0), 1, x, topY - 1, 1, C.DARK_PURP);
      }
      // Borde superior dorado serafín + puntas inferiores carmesí incandescentes
      wg.set(x, topY, 0, i % 2 === 0 ? C.GOLD : C.GOLD_D);
      if (i >= 9 || i % 3 === 0) {
        wg.set(x, botY, 0, C.CRIMSON);
      }
    }
    wing.add(wg.buildMesh(`AngelWingMesh_${side}`, mat, V, [0.5, 0.5, 0.5], colorCount));
    return wing;
  }
  torso.add(createAngelWing('L'), createAngelWing('R'));

  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 16.4 * V, 0.6 * V);
  torso.add(head);

  const hg = new VoxelGrid();
  hg.fillBox(-3, 0, -3, 3, 7, 3, C.BLACK);
  hg.fillBox(-2, 1, 3, 2, 6, 4, C.WHITE); // Máscara solemne de alabastro
  hg.clearBox(-2, 4, 4, 2, 4, 4);
  hg.set(1, 2, 4, C.BLACK);               // Grieta oscura
  hg.set(-1, 5, 4, C.BLACK);
  hg.fillBox(-3, 7, -3, 3, 8, 3, C.GOLD);
  hg.fillBox(0, 7, -3, 0, 11, 2, C.GOLD); // Cresta serafín
  for (const s of [1, -1]) {
    hg.fillBox(s * 4, 3, 0, s * 5, 5, 0, C.GOLD);
    hg.fillBox(s * 5, 6, -1, s * 6, 9, -1, C.GOLD);
    hg.set(s * 6, 10, -2, C.CRIMSON);
  }
  head.add(hg.buildMesh('AngelHeadMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const visor = new THREE.Mesh(new THREE.BoxGeometry(4.4 * V, 1.05 * V, 0.7 * V), empGlow);
  visor.position.set(0, 4.5 * V, 4.1 * V);
  head.add(visor);

  // Halo roto giratorio con fragmentos flotantes
  const halo = new THREE.Group();
  halo.name = 'BrokenHalo';
  halo.position.set(0, 12.2 * V, 0);
  halo.rotation.z = THREE.MathUtils.degToRad(14);
  head.add(halo);

  const hlg = new VoxelGrid();
  for (let x = -5; x <= 5; x++) {
    if (x !== -2) hlg.set(x, 0, -5, 0);
    if (x !== 1 && x !== 2) hlg.set(x, 0, 5, 0);
  }
  for (let z = -4; z <= 4; z++) {
    hlg.set(-5, 0, z, 0);
    if (z !== 2) hlg.set(5, 0, z, 0);
  }
  hlg.set(2, 2, 6, 0);
  hlg.set(-2, 2, -6, 0);
  halo.add(hlg.buildMesh('HaloMesh', haloGlow, V * 0.72, [0.5, 0.5, 0.5], 1));

  function createArm(side) {
    const sign = side === 'L' ? 1 : -1;
    const arm = new THREE.Group();
    arm.name = `Arm_${side}`;
    arm.position.set(sign * 7.6 * V, 14.5 * V, 0.6 * V);

    const ag = new VoxelGrid();
    ag.fillBox(-2, -1, -3, 2, 3, 3, C.BLACK);
    ag.fillBox(-2, 3, -3, 2, 3, 3, C.GOLD);
    ag.fillBox(sign * 2, 3, -1, sign * 3, 6, 1, C.GOLD);
    ag.fillBox(-1, -10, -1, 1, -2, 1, C.STEEL_D);
    ag.fillBox(-2, -9, -2, 2, -7, 2, C.BLACK);
    ag.fillBox(-2, -7, -2, 2, -7, 2, C.GOLD);
    arm.add(ag.buildMesh(`ArmMesh_${side}`, mat, V, [0.5 - sign * 0.5, 0.5, 0.5], colorCount));
    return arm;
  }
  const armL = createArm('L');
  const armR = createArm('R');
  torso.add(armL, armR);

  // Alabarda/Lanza EMP Serafín
  const weapon = new THREE.Group();
  weapon.name = 'WeaponSocket_R';
  weapon.position.set(-0.8 * V, -9.5 * V, 1.5 * V);
  armR.add(weapon);

  const sp = new VoxelGrid();
  sp.fillBox(0, 0, -10, 0, 0, 15, C.BLACK);
  sp.fillBox(-1, -1, -11, 1, 1, -10, C.GOLD);
  sp.fillBox(-2, 0, 11, 2, 0, 14, C.GOLD);
  sp.fillBoxSymX(3, 0, 13, 4, 0, 17, C.GOLD);
  sp.fillBox(0, -3, 12, 0, 3, 15, C.BLACK);
  weapon.add(sp.buildMesh('EmpSpearShaft', mat, V, [0.5, 0.5, 0.5], colorCount));

  const spearTip = new THREE.Mesh(new THREE.BoxGeometry(2.0 * V, 2.0 * V, 10 * V), empGlow);
  spearTip.name = 'EmpCore';
  spearTip.position.set(0, 0, 20 * V);
  weapon.add(spearTip);

  // Partículas luminosas de desintegración para la muerte del Ángel Caído (ocultas en reposo)
  const dustGroup = new THREE.Group();
  dustGroup.name = 'DeathDust';
  dustGroup.position.set(0, 0.7, 0);
  dustGroup.scale.setScalar(0.001);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.4 * V, 1.4 * V, 1.4 * V), i % 2 === 0 ? haloGlow : empGlow);
    p.position.set(Math.cos(a) * 6 * V, ((i % 3) - 1) * 4 * V, Math.sin(a) * 6 * V);
    dustGroup.add(p);
  }
  root.add(dustGroup);

  enableShadows(root);

  // NOTA: Wing_L siempre usa yaw negativo (-15 a -58) y Wing_R yaw positivo (+15 a +58) -> CERO colisión con cuerpo o entre sí!
  const idleClip = new THREE.AnimationClip('Idle', 2.2, [
    positionTrack('Torso', [0, 1.1, 2.2], [[0, 0.56, 0], [0, 0.78, 0], [0, 0.56, 0]]),
    rotationTrack('Wing_L', [0, 1.1, 2.2], [[0, -18, 4], [0, -48, -6], [0, -18, 4]]),
    rotationTrack('Wing_R', [0, 1.1, 2.2], [[0, 18, -4], [0, 48, 6], [0, 18, -4]]),
    rotationTrack('BrokenHalo', [0, 1.1, 2.2], [[0, 0, 14], [0, 180, 14], [0, 360, 14]]),
    rotationTrack('Arm_R', [0, 1.1, 2.2], [[-14, 0, -10], [-20, 0, -14], [-14, 0, -10]]),
    scaleTrack('DeathDust', [0, 2.2], [0.001, 0.001]),
  ]);

  const wT = [0, 0.35, 0.7, 1.05, 1.4];
  const walkClip = new THREE.AnimationClip('Walk', 1.4, [
    positionTrack('Torso', wT, [[0, 0.64, 0], [0, 0.88, 0.12], [0, 0.64, 0], [0, 0.88, 0.12], [0, 0.64, 0]]),
    rotationTrack('Torso', wT, [[20, 0, 0], [24, 4, 2], [20, 0, 0], [24, -4, -2], [20, 0, 0]]),
    rotationTrack('Head', wT, [[-14, 0, 0], [-16, 0, 0], [-14, 0, 0], [-16, 0, 0], [-14, 0, 0]]),
    rotationTrack('Arm_R', wT, [[-52, 0, -12], [-58, 0, -16], [-52, 0, -12], [-46, 0, -10], [-52, 0, -12]]),
    rotationTrack('Arm_L', wT, [[14, 0, 16], [22, 0, 22], [14, 0, 16], [22, 0, 22], [14, 0, 16]]),
    rotationTrack('Wing_L', wT, [[0, -16, 6], [0, -58, -10], [0, -16, 6], [0, -58, -10], [0, -16, 6]]),
    rotationTrack('Wing_R', wT, [[0, 16, -6], [0, 58, 10], [0, 16, -6], [0, 58, 10], [0, 16, -6]]),
    rotationTrack('BrokenHalo', [0, 0.7, 1.4], [[0, 0, 14], [0, 180, 14], [0, 360, 14]]),
    scaleTrack('DeathDust', [0, 1.4], [0.001, 0.001]),
  ]);

  const aT = [0, 0.28, 0.48, 0.72, 1.1];
  const attackClip = new THREE.AnimationClip('Attack', 1.1, [
    positionTrack('Torso', aT, [[0, 0.56, 0], [0, 0.84, -0.18], [0, 0.52, 0.36], [0, 0.54, 0.22], [0, 0.56, 0]]),
    rotationTrack('Torso', aT, [[0, 0, 0], [-14, -42, 0], [22, 46, 0], [16, 30, 0], [0, 0, 0]]),
    rotationTrack('Arm_R', aT, [[-14, 0, -10], [-95, -45, -35], [-78, 52, -12], [-65, 35, -12], [-14, 0, -10]]),
    rotationTrack('Wing_L', aT, [[0, -18, 0], [0, -60, 0], [0, -14, 0], [0, -24, 0], [0, -18, 0]]),
    rotationTrack('Wing_R', aT, [[0, 18, 0], [0, 60, 0], [0, 14, 0], [0, 24, 0], [0, 18, 0]]),
    scaleTrack('DeathDust', [0, 1.1], [0.001, 0.001]),
  ]);

  const abT = [0, 0.45, 0.72, 1.05, 1.5];
  const abilityClip = new THREE.AnimationClip('Ability', 1.5, [
    positionTrack('Torso', abT, [[0, 0.56, 0], [0, 1.28, 0], [0, 0.36, 0.16], [0, 0.44, 0.12], [0, 0.56, 0]]),
    rotationTrack('Torso', abT, [[0, 0, 0], [-18, 0, 0], [26, 0, 0], [18, 0, 0], [0, 0, 0]]),
    rotationTrack('Arm_R', abT, [[-14, 0, -10], [-162, 0, -22], [-28, 0, -8], [-28, 0, -8], [-14, 0, -10]]),
    rotationTrack('Arm_L', abT, [[0, 0, 12], [-135, 0, 62], [-35, 0, 28], [-35, 0, 28], [0, 0, 12]]),
    rotationTrack('Wing_L', abT, [[0, -18, 0], [0, -64, -14], [0, -14, 10], [0, -18, 6], [0, -18, 0]]),
    rotationTrack('Wing_R', abT, [[0, 18, 0], [0, 64, 14], [0, 14, -10], [0, 18, -6], [0, 18, 0]]),
    scaleTrack('EmpCore', abT, [1, 1.85, 2.5, 1.6, 1]),
    scaleTrack('AngelCore', abT, [1, 1.65, 2.2, 1.4, 1]),
    rotationTrack('BrokenHalo', [0, 0.75, 1.5], [[0, 0, 14], [0, 540, 14], [0, 720, 14]]),
    scaleTrack('DeathDust', [0, 1.5], [0.001, 0.001]),
    makeAbilityReleaseTrack(0.7, 1.5),
  ]);
  addAbilityReleaseNode(root);

  // NUEVA MUERTE ÁNGEL CAÍDO: se ARRODILLA lentamente, suelta la lanza al piso, se le caen las alas y el halo, y se DESINTEGRA en partículas luminosas!
  const dT = [0, 0.38, 0.82, 1.25, 1.75, 2.15];
  const deathClip = new THREE.AnimationClip('Death', 2.15, [
    // Se arrodilla agachando la cabeza con solemnidad
    positionTrack('Torso', dT, [[0, 0.56, 0], [0, 0.32, 0.04], [0, 0.28, 0.06], [0, 0.28, 0.06], [0, 0.24, 0.06], [0, 0.2, 0.06]]),
    rotationTrack('Torso', dT, [[0, 0, 0], [18, 0, 0], [28, 0, 0], [32, 0, 0], [32, 0, 0], [32, 0, 0]]),
    rotationTrack('Head', dT, [[0, 0, 0], [24, 0, 0], [42, 0, 0], [46, 0, 0], [46, 0, 0], [46, 0, 0]]),
    rotationTrack('Arm_L', dT, [[0, 0, 12], [-45, -35, 18], [-20, -25, 24], [-10, 0, 32], [-10, 0, 32], [-10, 0, 32]]),
    rotationTrack('Arm_R', dT, [[-14, 0, -10], [-25, 0, -24], [10, 0, -35], [14, 0, -38], [14, 0, -38], [14, 0, -38]]),
    // La lanza EMP se cae de la mano al piso!
    positionTrack('WeaponSocket_R', dT, [
      [-0.8 * V, -9.5 * V, 1.5 * V],
      [-5.5 * V, -11.5 * V, 4.5 * V],
      [-10 * V, -13.5 * V, 7 * V],
      [-10 * V, -13.5 * V, 7 * V],
      [-10 * V, -13.5 * V, 7 * V],
      [-10 * V, -13.5 * V, 7 * V],
    ]),
    rotationTrack('WeaponSocket_R', dT, [[0, 0, 0], [24, 10, 42], [72, 18, 86], [78, 18, 90], [78, 18, 90], [78, 18, 90]]),
    // Ambas alas se desprenden y caen hacia el suelo a los costados!
    positionTrack('Wing_L', dT, [
      [7.6 * V, 13.8 * V, -5.8 * V],
      [9.5 * V, 10 * V, -6.5 * V],
      [13 * V, -3.5 * V, -7.5 * V],
      [14 * V, -4.5 * V, -7.5 * V],
      [14 * V, -4.5 * V, -7.5 * V],
      [14 * V, -4.5 * V, -7.5 * V],
    ]),
    rotationTrack('Wing_L', dT, [[0, -18, 0], [18, -32, -38], [76, -40, -78], [84, -42, -84], [84, -42, -84], [84, -42, -84]]),
    positionTrack('Wing_R', dT, [
      [-7.6 * V, 13.8 * V, -5.8 * V],
      [-9.5 * V, 10 * V, -6.5 * V],
      [-13 * V, -3.5 * V, -7.5 * V],
      [-14 * V, -4.5 * V, -7.5 * V],
      [-14 * V, -4.5 * V, -7.5 * V],
      [-14 * V, -4.5 * V, -7.5 * V],
    ]),
    rotationTrack('Wing_R', dT, [[0, 18, 0], [18, 32, 38], [76, 40, 78], [84, 42, 84], [84, 42, 84], [84, 42, 84]]),
    // El halo cae desde la cabeza al piso!
    positionTrack('BrokenHalo', dT, [
      [0, 12.2 * V, 0],
      [0, 12.6 * V, 1 * V],
      [2 * V, -14 * V, 9 * V],
      [2.5 * V, -16 * V, 11 * V],
      [2.5 * V, -16 * V, 11 * V],
      [2.5 * V, -16 * V, 11 * V],
    ]),
    rotationTrack('BrokenHalo', dT, [[0, 0, 14], [12, 90, 28], [4, 180, 4], [0, 195, 0], [0, 195, 0], [0, 195, 0]]),
    // Finalmente el ángel se desintegra elevando polvo dorado/carmesí!
    scaleTrack('Torso', dT, [1, 1, 1, 0.85, 0.18, 0.01]),
    positionTrack('DeathDust', dT, [[0, 0.5, 0], [0, 0.5, 0], [0, 0.6, 0], [0, 0.85, 0], [0, 1.55, 0], [0, 2.2, 0]]),
    rotationTrack('DeathDust', dT, [[0, 0, 0], [0, 0, 0], [0, 30, 0], [0, 140, 0], [0, 320, 0], [0, 460, 0]]),
    scaleTrack('DeathDust', dT, [0.001, 0.001, 0.001, 1.15, 1.65, 0.001]),
  ]);

  return { group: root, animations: [idleClip, walkClip, attackClip, abilityClip, deathClip], joints: ['Torso', 'Head', 'Arm_L', 'Arm_R', 'Wing_L', 'Wing_R', 'BrokenHalo'] };
}
