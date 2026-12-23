import * as THREE from 'three';
import { addAbilityReleaseNode, enableShadows, makeBipedClips } from './animHelpers.js';
import { VoxelGrid, createVoxelPaletteMaterial } from './voxelBuilder.js';
import { GOBLIN_RELIEF } from '../models/relief/zone1Relief.js';

// Tamaño de cada voxel: 5 cm (altura total ~1.15 m, pies exactos en Y = 0, mirando hacia +Z)
const V = 0.05;

// Paleta estilo Voxel / MagicaVoxel
const PALETTE = [
  '#5ca043', // 0: Piel verde base
  '#79bf59', // 1: Piel verde luz (nariz, cejas, puntas de orejas)
  '#3b6d2d', // 2: Piel verde sombra
  '#613d25', // 3: Cuero marrón
  '#3a2315', // 4: Cuero oscuro (suelas, cinturón, correas)
  '#845838', // 5: Cuero claro (mochila, bordes)
  '#dfb03b', // 6: Hebilla / bronce
  '#8a5a30', // 7: Madera (asta de lanza)
  '#b4c0ce', // 8: Acero filo
  '#677382', // 9: Acero oscuro
  '#c43b2e', // 10: Bufanda / pañuelo rojo explorador
  '#8c231a', // 11: Rojo sombra
  '#efe7d2', // 12: Colmillos / hueso
];

const C = {
  SKIN: 0,
  SKIN_LIGHT: 1,
  SKIN_DARK: 2,
  LEATHER: 3,
  LEATHER_DARK: 4,
  LEATHER_LIGHT: 5,
  GOLD: 6,
  WOOD: 7,
  STEEL_LIGHT: 8,
  STEEL_DARK: 9,
  RED: 10,
  RED_DARK: 11,
  BONE: 12,
};

/**
 * Goblin Explorador en estilo Voxel (~1.15 m de alto, mirando hacia +Z, pies en Y = 0).
 * Usa VoxelGrid con culling de caras internas + textura de paleta embebida (100% compatible con Unity URP/Lit).
 */
export function buildGoblinScout() {
  const root = new THREE.Group();
  root.name = 'GoblinExplorador_Root';

  const { material: voxelMat, colorCount } = createVoxelPaletteMaterial(
    'Mat_GoblinVoxel',
    PALETTE,
    {
      roughness: 0.86,
      metalness: 0.06,
      kinds: 'skin skin skin leather leather leather metal wood metal metal cloth cloth bone',
      relief: GOBLIN_RELIEF,
      names: C,
    }
  );

  // Ojos emisivos separados para que brillen también con Bloom en Unity URP
  const eyeMat = new THREE.MeshStandardMaterial({
    name: 'Mat_GoblinEye',
    color: 0xffe055,
    emissive: 0xffaa00,
    emissiveIntensity: 1.35,
    roughness: 0.25,
    metalness: 0.0,
  });

  // =========================================================================
  // PIERNAS (pivote en cadera Y = 8*V = 0.40 m -> base en Y = 0.00 m exacto)
  // =========================================================================
  function createVoxelLeg(side) {
    const sign = side === 'L' ? 1 : -1;
    const legGroup = new THREE.Group();
    legGroup.name = `Leg_${side}`;
    legGroup.position.set(sign * 2.5 * V, 8 * V, 0);

    const g = new VoxelGrid();
    // Suela de bota (y = 0)
    g.fillBox(-1, 0, -1, 1, 0, 2, C.LEATHER_DARK);
    // Punta y cuerpo de bota (y = 1..2)
    g.fillBox(-1, 1, -1, 1, 2, 1, C.LEATHER);
    g.fillBox(-1, 1, 2, 1, 1, 2, C.LEATHER);
    // Doblez superior de la bota (y = 3)
    g.fillBox(-1, 3, -1, 1, 3, 1, C.LEATHER_LIGHT);
    // Pantorrilla y muslo verde (y = 4..7)
    g.fillBox(-1, 4, -1, 1, 7, 1, C.SKIN);
    // Sombra trasera en la pierna
    g.fillBox(-1, 4, -1, 1, 6, -1, C.SKIN_DARK);
    // Rodilla iluminada al frente
    g.set(0, 5, 1, C.SKIN_LIGHT);

    // Pivot en [0.5, 8, 0.5] para centrar la grilla de 3 voxels (-1..1) y apoyar y=0 en -8*V
    const mesh = g.buildMesh(`LegMesh_${side}`, voxelMat, V, [0.5, 8, 0.5], colorCount);
    legGroup.add(mesh);
    return legGroup;
  }

  root.add(createVoxelLeg('L'), createVoxelLeg('R'));

  // =========================================================================
  // TORSO + MOCHILA DE EXPLORADOR + BUFANDA ROJA (pivote en cintura Y = 8*V)
  // =========================================================================
  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 8 * V, 0);
  root.add(torso);

  const tg = new VoxelGrid();
  // Faldón de túnica (y = -1..0)
  tg.fillBox(-3, -1, -2, 3, 0, 2, C.LEATHER);
  tg.clear(-3, -1, 2);
  tg.clear(3, -1, 2);
  tg.clear(-3, -1, -2);
  tg.clear(3, -1, -2);
  tg.fillBox(-1, -1, 2, 1, 0, 2, C.LEATHER_DARK); // Solapa frontal

  // Cinturón oscuro + hebilla dorada (y = 1)
  tg.fillBox(-4, 1, -2, 4, 1, 2, C.LEATHER_DARK);
  tg.clear(-4, 1, 2);
  tg.clear(4, 1, 2);
  tg.clear(-4, 1, -2);
  tg.clear(4, 1, -2);
  tg.fillBox(-1, 1, 2, 1, 1, 2, C.GOLD);
  tg.set(0, 1, 2, C.LEATHER_DARK); // Centro hueco de la hebilla

  // Pecho / chaleco de cuero (y = 2..6)
  tg.fillBox(-3, 2, -2, 3, 6, 2, C.LEATHER);
  // Pecho verde visible en escote en V al frente
  tg.fillBox(-1, 5, 2, 1, 6, 2, C.SKIN);
  tg.set(0, 4, 2, C.SKIN_DARK);
  // Correa cruzada de explorador
  tg.set(-2, 6, 2, C.LEATHER_DARK);
  tg.set(-1, 5, 2, C.LEATHER_DARK);
  tg.set(0, 4, 2, C.LEATHER_DARK);
  tg.set(1, 3, 2, C.LEATHER_DARK);
  tg.set(2, 2, 2, C.LEATHER_DARK);
  tg.set(2, 3, 2, C.GOLD); // Broche en correa

  // Hombros base (y = 6..7)
  tg.fillBox(-4, 6, -1, 4, 6, 1, C.LEATHER_LIGHT);

  // Bufanda roja de explorador alrededor del cuello (y = 7)
  tg.fillBox(-3, 7, -2, 3, 7, 2, C.RED);
  tg.fillBox(-2, 7, 3, 2, 7, 3, C.RED); // Frente abultado de bufanda
  tg.set(0, 7, 3, C.RED_DARK);
  // Punta colgante de la bufanda en la espalda
  tg.fillBox(1, 5, -3, 2, 6, -3, C.RED);
  tg.set(2, 4, -3, C.RED_DARK);

  // Mochila de explorador en la espalda (z = -3..-5)
  tg.fillBox(-2, 2, -4, 2, 5, -3, C.LEATHER_LIGHT);
  tg.fillBox(-2, 5, -5, 2, 5, -3, C.LEATHER); // Tapa superior
  tg.fillBox(-2, 2, -5, 2, 3, -5, C.LEATHER); // Bolsillo trasero
  tg.set(0, 4, -5, C.GOLD); // Broche dorado de la mochila
  // Saco enrollado rojo atado arriba de la mochila
  tg.fillBox(-3, 6, -4, 3, 6, -3, C.RED_DARK);
  tg.fillBox(-2, 6, -4, 2, 6, -4, C.RED);

  torso.add(tg.buildMesh('TorsoVoxelMesh', voxelMat, V, [0.5, 0, 0.5], colorCount));

  // =========================================================================
  // CABEZA VOXEL CON OREJAS PUNTIAGUDAS, NARIZ GANCHUDA Y COLMILLOS
  // =========================================================================
  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 8 * V, 0.5 * V);
  torso.add(head);

  const hg = new VoxelGrid();
  // Cuello y mandíbula (y = 0..1)
  hg.fillBox(-2, 0, -2, 2, 0, 2, C.SKIN_DARK);
  hg.fillBox(-3, 1, -2, 3, 1, 3, C.SKIN);
  // Boca oscura + 2 colmillos blancos
  hg.fillBox(-2, 1, 3, 2, 1, 3, C.SKIN_DARK);
  hg.set(-2, 1, 3, C.BONE);
  hg.set(2, 1, 3, C.BONE);

  // Rostro y cráneo principal (y = 2..5)
  hg.fillBox(-4, 2, -3, 4, 5, 3, C.SKIN);
  // Biselar esquinas traseras del cráneo para forma más voxel-orgánica
  hg.clearBox(-4, 2, -3, -4, 5, -3);
  hg.clearBox(4, 2, -3, 4, 5, -3);
  hg.clearBox(-4, 5, -3, 4, 5, -3);

  // Sombra bajo pómulos y cuencas de ojos
  hg.fillBox(-3, 3, 3, -1, 4, 3, C.SKIN_DARK);
  hg.fillBox(1, 3, 3, 3, 4, 3, C.SKIN_DARK);
  // Hueco real para los ojos emisivos
  hg.clear(-2, 3, 3);
  hg.clear(2, 3, 3);

  // Ceño fruncido sobresaliente (y = 5, z = 4)
  hg.fillBox(-3, 5, 4, -1, 5, 4, C.SKIN_LIGHT);
  hg.fillBox(1, 5, 4, 3, 5, 4, C.SKIN_LIGHT);
  hg.set(0, 4, 3, C.SKIN_DARK); // Entrecejo

  // Nariz ganchuda voxel sobresaliendo en +Z
  hg.set(0, 3, 4, C.SKIN);
  hg.set(0, 2, 4, C.SKIN_LIGHT);
  hg.set(0, 2, 5, C.SKIN_LIGHT); // Punta hacia adelante
  hg.set(0, 1, 5, C.SKIN);       // Ganchito hacia abajo

  // Vincha roja de explorador en la frente (y = 6) + cúpula craneal (y = 6..7)
  hg.fillBox(-3, 6, -2, 3, 6, 3, C.RED);
  hg.set(0, 6, 3, C.GOLD); // Insignia metálica al frente
  hg.fillBox(-3, 7, -2, 3, 7, 2, C.SKIN);
  hg.fillBox(-2, 7, -1, 2, 7, 1, C.SKIN_LIGHT); // Brillo superior

  // Orejas voxel largas y puntiagudas (izquierda +X y derecha -X)
  for (const sign of [1, -1]) {
    // Base pegada al cráneo
    hg.fillBox(sign * 5, 3, -1, sign * 5, 4, 0, C.SKIN);
    // Tramo medio hacia afuera y arriba
    hg.fillBox(sign * 6, 4, -1, sign * 6, 5, 0, C.SKIN);
    hg.set(sign * 6, 4, 0, C.SKIN_DARK); // Interior sombreado
    // Tramo externo escalonado
    hg.fillBox(sign * 7, 5, -1, sign * 7, 5, 0, C.SKIN);
    hg.set(sign * 8, 6, -1, C.SKIN_LIGHT); // Punta afilada
    hg.set(sign * 9, 6, -1, C.SKIN_LIGHT);
  }

  head.add(hg.buildMesh('HeadVoxelMesh', voxelMat, V, [0.5, 0, 0.5], colorCount));

  // Ojos voxel emisivos dentro de las cuencas (1x1 voxel exacto)
  const eyeGeo = new THREE.BoxGeometry(V * 0.98, V * 0.98, V * 0.8);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.name = 'Eye_L';
  eyeL.position.set(2 * V, 3.5 * V, 3.05 * V);

  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.name = 'Eye_R';
  eyeR.position.set(-2 * V, 3.5 * V, 3.05 * V);
  head.add(eyeL, eyeR);

  // =========================================================================
  // BRAZOS VOXEL (pivote en hombros, simétricos)
  // =========================================================================
  function createVoxelArm(side) {
    const sign = side === 'L' ? 1 : -1;
    const armGroup = new THREE.Group();
    armGroup.name = `Arm_${side}`;
    armGroup.position.set(sign * 4.5 * V, 6.5 * V, 0);

    const ag = new VoxelGrid();
    // Hombrera asimétrica de acero en hombro izquierdo, cuero en derecho
    if (side === 'L') {
      ag.fillBox(-1, 0, -1, 1, 1, 1, C.STEEL_DARK);
      ag.fillBox(0, 1, -1, 1, 1, 1, C.STEEL_LIGHT);
    } else {
      ag.fillBox(-1, 0, -1, 1, 0, 1, C.LEATHER_LIGHT);
    }

    // Brazo superior verde (simétrico)
    ag.fillBox(-1, -3, -1, 1, -1, 1, C.SKIN);
    ag.fillBox(-1, -3, -1, 1, -1, -1, C.SKIN_DARK);
    ag.set(sign, -2, 1, C.SKIN_LIGHT);

    // Brazalete de cuero en antebrazo
    ag.fillBox(-1, -5, -1, 1, -4, 1, C.LEATHER_DARK);
    ag.fillBox(-1, -4, 0, 1, -4, 1, C.LEATHER);

    // Puño voxel verde
    ag.fillBox(-1, -7, -1, 1, -6, 1, C.SKIN);
    ag.set(0, -6, 1, C.SKIN_LIGHT);

    const mesh = ag.buildMesh(`ArmMesh_${side}`, voxelMat, V, [0.5 - sign * 0.5, 0.5, 0.5], colorCount);
    armGroup.add(mesh);
    return armGroup;
  }

  const armL = createVoxelArm('L');
  const armR = createVoxelArm('R');
  torso.add(armL, armR);

  // =========================================================================
  // LANZA VOXEL ACOPLADA AL WEAPONSOCKET_R
  // =========================================================================
  const weaponSocket = new THREE.Group();
  weaponSocket.name = 'WeaponSocket_R';
  weaponSocket.position.set(-0.5 * V, -6.5 * V, 0.5 * V);
  armR.add(weaponSocket);

  const sg = new VoxelGrid();
  // Asta de madera (eje Z)
  sg.fillBox(0, 0, -9, 0, 0, 12, C.WOOD);
  // Empuñadura envuelta en cuero
  sg.fillBox(0, 0, -2, 0, 0, 2, C.LEATHER_DARK);
  // Remate metálico trasero
  sg.set(0, 0, -10, C.STEEL_DARK);
  // Cintas rojas colgando bajo la punta
  sg.set(0, -1, 11, C.RED);
  sg.set(0, -2, 10, C.RED_DARK);
  // Punta de lanza voxel escalonada (acero oscuro + filo brillante)
  sg.fillBox(-1, 0, 13, 1, 0, 15, C.STEEL_DARK);
  sg.set(-1, 0, 14, C.STEEL_LIGHT);
  sg.set(1, 0, 14, C.STEEL_LIGHT);
  sg.set(0, 0, 16, C.STEEL_LIGHT);
  sg.set(0, 0, 17, C.STEEL_LIGHT);
  sg.set(0, 0, 18, C.STEEL_LIGHT);

  weaponSocket.add(sg.buildMesh('SpearVoxelMesh', voxelMat, V, [0.5, 0.5, 0.5], colorCount));

  enableShadows(root);
  addAbilityReleaseNode(root);

  // Clips pulidos: Idle, Run, Attack, Ability (grito explorador), Death
  const clips = makeBipedClips({
    torsoY: 8 * V,
    walkName: 'Run',
    walkPeriod: 0.56,
    leanForward: 18,
    strideDeg: 44,
    armSwing: 38,
    bobHeight: 0.05,
    abilityStyle: 'roar',
  });

  return {
    group: root,
    animations: clips,
    joints: ['Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R'],
  };
}
