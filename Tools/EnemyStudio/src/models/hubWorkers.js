import * as THREE from 'three';
import { enableShadows, makeGlowMaterial } from '../enemies/animHelpers.js';
import { VoxelGrid, createVoxelPaletteMaterial } from '../enemies/voxelBuilder.js';

const DV = 0.062; // Escala nítida para los constructores enanos (~1.25m de altura en las salas gigantes!)
const PV = 0.16;  // Escala muebles, bancos y estanterías grandes

const WORKER_PALETTE = [
  '#f0c29e', // 0: Piel clara
  '#d89c78', // 1: Piel sombra / nariz
  '#1b1e28', // 2: Ojos / botas
  '#b85d28', // 3: Barba pelirroja
  '#5e432d', // 4: Barba castaña
  '#c8ccd4', // 5: Barba gris maestro
  '#e8ab34', // 6: Casco amarillo
  '#d94832', // 7: Casco rojo
  '#3888e8', // 8: Casco azul
  '#3da862', // 9: Casco verde
  '#9656e0', // 10: Casco púrpura
  '#4e3624', // 11: Delantal cuero oscuro
  '#735238', // 12: Delantal cuero claro
  '#354052', // 13: Túnica gris azulada
  '#9aa6b8', // 14: Acero herramientas / cañones
  '#e8c454', // 15: Oro / bronce / llave
  '#7a5234', // 16: Madera estantería / barras
  '#4f331e', // 17: Madera oscura
  '#3b5438', // 18: Pasto tile
  '#c7bfb0', // 19: Camino adoquín tile
  '#e03628', // 20: Lava / DPS rojo
  '#66d0ff', // 21: Hielo / Slow / Esencia azul
  '#ffd933', // 22: Rayo / Stun dorado
  '#282e3b', // 23: Obsidiana / yunque / base torreta
  '#ece2c8', // 24: Pergamino / tablilla
  '#ff8a24', // 25: Brasa forja
  '#9e45d9', // 26: Anti-heal púrpura
];

const W = {
  SKIN: 0, SKIN_D: 1, EYE: 2,
  BEARD_R: 3, BEARD_B: 4, BEARD_G: 5,
  HELM_Y: 6, HELM_R: 7, HELM_B: 8, HELM_G: 9, HELM_P: 10,
  APRON_D: 11, APRON_L: 12, TUNIC: 13,
  STEEL: 14, GOLD: 15, WOOD: 16, WOOD_D: 17,
  T_GRASS: 18, T_ROAD: 19, T_DPS: 20, T_SLOW: 21, T_STUN: 22,
  DARK: 23, PAPER: 24, EMBER: 25, T_CURSE: 26,
};

let sharedWorkerMat = null;
function getWorkerMat() {
  if (!sharedWorkerMat) {
    sharedWorkerMat = createVoxelPaletteMaterial('Mat_HubWorkersVoxel', WORKER_PALETTE, {
      roughness: 0.84,
      metalness: 0.12,
    });
    sharedWorkerMat.material.userData.shared = true;
  }
  return sharedWorkerMat;
}

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / Math.max(0.0001, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function sampleSmoothPose(keys, u) {
  let k0 = keys[0];
  let k1 = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) {
    if (u >= keys[i].t && u <= keys[i + 1].t) {
      k0 = keys[i];
      k1 = keys[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, k1.t - k0.t);
  const f = smoothstep(0, 1, (u - k0.t) / span);
  const L = (prop, def = 0) => THREE.MathUtils.lerp(k0[prop] ?? def, k1[prop] ?? def, f);
  return {
    x: L('x'),
    z: L('z'),
    yaw: lerpAngle(k0.yaw ?? 0, k1.yaw ?? 0, f),
    crouch: L('crouch'),
    torsoX: L('torsoX'),
    torsoY: L('torsoY'),
    headX: L('headX'),
    headY: L('headY'),
    armLX: L('armLX'),
    armLZ: L('armLZ'),
    armRX: L('armRX'),
    armRZ: L('armRZ'),
    walk: L('walk'),
    hammer: L('hammer'),
    carry: f < 0.5 ? (k0.carry ?? 0) : (k1.carry ?? 0),
    carryBlend: L('carry'),
    liftY: L('liftY'),
  };
}

// ============================================================================
// CONSTRUCTOR ENANO ARTICULADO VOXEL
// ============================================================================
function createVoxelBuilder({
  name,
  helmet = W.HELM_Y,
  beard = W.BEARD_R,
  tunic = W.TUNIC,
  rightTool = 'none',
  leftTool = 'none',
  carryKind = 'none',
}) {
  const { material, colorCount } = getWorkerMat();
  const root = new THREE.Group();
  root.name = name;

  const body = new THREE.Group();
  body.name = 'Body';
  root.add(body);

  const makeLeg = (lname, ox) => {
    const leg = new THREE.Group();
    leg.name = lname;
    leg.position.set(ox * DV, 5 * DV, 0);
    const g = new VoxelGrid();
    g.fillBox(-1, -5, -1, 1, -4, 2, W.EYE);
    g.fillBox(-1, -3, -1, 1, 0, 1, W.DARK);
    leg.add(g.buildMesh(`${lname}_Mesh`, material, DV, [0.5, 0, 0.5], colorCount));
    return leg;
  };
  const legL = makeLeg('Leg_L', -2);
  const legR = makeLeg('Leg_R', 2);
  body.add(legL, legR);

  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 5 * DV, 0);
  const tg = new VoxelGrid();
  tg.fillBox(-3, 0, -2, 3, 6, 2, tunic);
  tg.fillBox(-3, 0, 2, 3, 5, 2, W.APRON_D);
  tg.fillBox(-2, 1, 2, 2, 4, 2, W.APRON_L);
  tg.fillBox(-3, 1, -2, 3, 1, 2, W.WOOD_D);
  tg.fillBox(-1, 1, 2, 1, 1, 3, W.GOLD);
  tg.fillBox(-2, 2, -2, -2, 6, -2, W.APRON_L);
  tg.fillBox(2, 2, -2, 2, 6, -2, W.APRON_L);
  tg.fillBox(-2, 2, -3, 2, 5, -3, W.APRON_D);
  tg.set(-1, 6, -3, W.STEEL);
  tg.set(1, 6, -3, W.GOLD);
  torso.add(tg.buildMesh('TorsoMesh', material, DV, [0.5, 0, 0.5], colorCount));
  body.add(torso);

  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 7 * DV, 0);
  const hg = new VoxelGrid();
  hg.fillBox(-3, 0, -2, 3, 5, 2, W.SKIN);
  hg.fillBox(-1, 1, 3, 1, 2, 3, W.SKIN_D);
  hg.set(-2, 3, 2, W.EYE);
  hg.set(2, 3, 2, W.EYE);
  hg.fillBox(-3, -2, 2, 3, 0, 3, beard);
  hg.fillBox(-2, -4, 2, 2, -3, 3, beard);
  hg.set(0, -3, 3, W.GOLD);
  hg.fillBox(-4, 4, -3, 4, 5, 3, helmet);
  hg.fillBox(-3, 6, -2, 3, 7, 2, helmet);
  hg.fillBox(-1, 5, 3, 1, 6, 4, W.GOLD);
  head.add(hg.buildMesh('HeadMesh', material, DV, [0.5, 0, 0.5], colorCount));
  torso.add(head);

  const makeArm = (aname, ox, tool) => {
    const arm = new THREE.Group();
    arm.name = aname;
    arm.position.set(ox * DV, 5.5 * DV, 0);
    const ag = new VoxelGrid();
    ag.fillBox(-1, -1, -1, 1, 1, 1, helmet);
    ag.fillBox(-1, -4, -1, 1, -2, 1, tunic);
    ag.fillBox(-1, -6, -1, 1, -5, 1, W.SKIN);
    if (tool === 'hammer') {
      ag.fillBox(0, -6, 1, 0, -6, 6, W.WOOD);
      ag.fillBox(-1, -7, 5, 1, -5, 7, W.STEEL);
    } else if (tool === 'wrench') {
      ag.fillBox(0, -6, 1, 0, -6, 6, W.STEEL);
      ag.fillBox(-1, -6, 6, 1, -6, 7, W.GOLD);
    } else if (tool === 'chisel') {
      ag.fillBox(0, -6, 1, 0, -6, 5, W.STEEL);
      ag.set(0, -6, 5, W.GOLD);
    } else if (tool === 'clipboard') {
      ag.fillBox(-1, -6, 1, 2, -6, 5, W.WOOD);
      ag.fillBox(0, -5, 2, 1, -5, 4, W.PAPER);
    } else if (tool === 'quill') {
      ag.fillBox(0, -6, 1, 0, -4, 3, W.PAPER);
    }
    arm.add(ag.buildMesh(`${aname}_Mesh`, material, DV, [0.5, 0, 0.5], colorCount));
    return arm;
  };
  const armL = makeArm('Arm_L', -4.2, leftTool);
  const armR = makeArm('Arm_R', 4.2, rightTool);
  torso.add(armL, armR);

  let carryObj = null;
  if (carryKind !== 'none') {
    carryObj = buildSingleCarryProp(carryKind);
    carryObj.position.set(0, 2.2 * DV, 5.5 * DV);
    torso.add(carryObj);
  }

  return { root, body, torso, head, armL, armR, legL, legR, carryObj };
}

/**
 * Construye una TORRETA MINIATURA VOXEL muy reconocible (para estanterías y carga!)
 */
function buildDisplayTurretVoxel(variant = 'basic', scale = 0.085) {
  const { material, colorCount } = getWorkerMat();
  const g = new VoxelGrid();
  // Base octogonal de piedra oscura
  g.fillBox(-3, 0, -3, 3, 1, 3, W.DARK);
  g.fillBox(-2, 2, -2, 2, 3, 2, W.T_ROAD);

  if (variant === 'fire') {
    g.fillBox(-2, 4, -2, 2, 7, 2, W.DARK);
    g.fillBox(-1, 5, -1, 1, 7, 1, W.T_DPS);
    g.fillBox(-1, 8, -1, 1, 9, 1, W.EMBER);
    g.fillBox(0, 6, 2, 0, 7, 5, W.T_DPS);
  } else if (variant === 'tesla') {
    g.fillBox(-2, 4, -2, 2, 5, 2, W.STEEL);
    g.fillBox(-1, 6, -1, 1, 9, 1, W.GOLD);
    g.fillBox(-2, 7, -2, 2, 7, 2, W.T_SLOW);
    g.fillBox(-1, 10, -1, 1, 11, 1, W.T_SLOW);
  } else if (variant === 'mortar') {
    g.fillBox(-3, 4, -2, 3, 6, 2, W.WOOD_D);
    g.fillBox(-2, 6, -2, 2, 9, 2, W.DARK);
    g.fillBox(-2, 9, -2, 2, 9, 2, W.GOLD);
  } else if (variant === 'sniper') {
    g.fillBox(-2, 4, -2, 2, 6, 2, W.WOOD);
    g.fillBox(-1, 6, -1, 1, 7, 2, W.STEEL);
    g.fillBox(0, 6, 2, 0, 7, 8, W.STEEL);
    g.set(0, 8, 3, W.T_SLOW);
  } else if (variant === 'purifier') {
    g.fillBox(-2, 4, -2, 2, 8, 2, W.PAPER);
    g.fillBox(-1, 9, -1, 1, 11, 1, W.GOLD);
    g.fillBox(-2, 10, 0, 2, 10, 0, W.GOLD);
  } else {
    // Basic Turret
    g.fillBox(-2, 4, -2, 2, 6, 2, W.STEEL);
    g.fillBox(-1, 5, 2, 1, 6, 6, W.DARK);
    g.set(0, 7, 0, W.T_SLOW);
  }

  return g.buildMesh(`DisplayTurret_${variant}`, material, scale, [0.5, 0, 0.5], colorCount);
}

/**
 * Construye un GRAN TILE VOXEL DE APILADO (1.15m x 1.15m x 0.34m) súper reconocible!
 */
function buildStackableTileVoxel(kind = 'slow') {
  const { material, colorCount } = getWorkerMat();
  const g = new VoxelGrid();
  const vox = 0.115; // 10 x 10 voxels = 1.15m x 1.15m!

  const roadColor =
    kind === 'dps' ? W.T_DPS :
    kind === 'slow' ? W.T_SLOW :
    kind === 'stun' ? W.T_STUN :
    kind === 'curse' ? W.T_CURSE : W.T_ROAD;
  const sideColor =
    kind === 'dps' ? W.DARK :
    kind === 'slow' ? W.PAPER : W.T_GRASS;

  g.fillBox(-5, 0, -5, 4, 0, 4, W.DARK);
  g.fillBox(-5, 1, -5, 4, 1, 4, W.WOOD_D);
  for (let x = -5; x <= 4; x++) {
    for (let z = -5; z <= 4; z++) {
      const inRoad = x >= -2 && x <= 1;
      g.set(x, 2, z, inRoad ? roadColor : sideColor);
    }
  }
  // Pequeños relieves identificatorios del tipo de tile en las esquinas
  g.set(-4, 3, -4, roadColor);
  g.set(3, 3, 3, roadColor);
  if (kind === 'dps') { g.set(3, 3, -3, W.EMBER); g.set(-4, 3, 3, W.EMBER); }
  if (kind === 'stun') { g.set(-4, 3, 3, W.GOLD); g.set(3, 3, -4, W.GOLD); }

  return g.buildMesh(`StackTile_${kind}`, material, vox, [0, 0, 0], colorCount);
}

function buildSingleCarryProp(kind) {
  const { material, colorCount } = getWorkerMat();
  if (kind === 'flask_blue') {
    const glow = makeGlowMaterial('Mat_WorkerFlask', 0x5ce8ff, 0x1688ff, 2.2);
    const group = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.22), glow);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.13), material);
    cap.position.y = 0.17;
    group.add(b, cap);
    return group;
  }
  if (kind === 'stone') {
    const g = new VoxelGrid();
    g.fillBox(-3, 0, -2, 3, 2, 2, W.DARK);
    g.fillBox(-3, 2, -2, 3, 2, 2, W.T_ROAD);
    return g.buildMesh('CarryStone', material, 0.06, [0.5, 0, 0.5], colorCount);
  }
  if (kind.startsWith('turret_')) {
    return buildDisplayTurretVoxel(kind.replace('turret_', ''), 0.075);
  }
  return buildDisplayTurretVoxel('basic', 0.075);
}

// ============================================================================
// ALA IZQUIERDA GIGANTE (PROGRESSION — TALLER DE CREACIÓN DE TILES Y TORRETAS)
// ============================================================================
function buildLeftHallStations() {
  const { material, colorCount } = getWorkerMat();
  const group = new THREE.Group();
  group.name = 'LeftHall_Stations';

  const sparkGlow = makeGlowMaterial('Mat_ForgeSparksL', 0xffbb33, 0xff5500, 2.5);
  const magicGlow = makeGlowMaterial('Mat_TileRuneGlowL', 0x55e8ff, 0x0099ff, 2.2);

  const g = new VoxelGrid();

  // 1) SECTOR OESTE: Pila de piedra bruta + Gran Banco de Tallado de Tiles (x = -9..-2.5m)
  // Pila de bloques de piedra (-52..-42 en PV=0.16 -> -8.3..-6.7m)
  g.fillBox(-52, 0, 8, -43, 3, 17, W.DARK);
  g.fillBox(-50, 4, 10, -45, 6, 15, W.T_ROAD);

  // Banco de cantería amplio (-34..-18, z = 4..12 -> -5.4..-2.9m)
  g.fillBox(-34, 0, 4, -32, 4, 12, W.WOOD_D);
  g.fillBox(-20, 0, 4, -18, 4, 12, W.WOOD_D);
  g.fillBox(-35, 5, 3, -17, 5, 13, W.WOOD);

  // 2) SECTOR CENTRO: Atril de Planos + Pila de Tiles Recién Terminados
  g.fillBox(-2, 0, -6, 2, 5, -3, W.WOOD_D);
  g.fillBox(-4, 6, -7, 4, 6, -2, W.WOOD);
  g.fillBox(-3, 7, -6, 3, 7, -3, W.PAPER);

  // 3) SECTOR ESTE: Gran Horno de Forja + Yunque + Banco de Ensamblaje de Torretas (+22..+50)
  // Horno/Fragua volcánica de piedra con boca ardiente
  g.fillBox(40, 0, -28, 52, 16, -16, W.DARK);
  g.clearBox(43, 2, -17, 49, 7, -16);
  g.fillBox(43, 2, -20, 49, 4, -17, W.T_DPS);
  g.fillBox(44, 5, -19, 48, 5, -18, W.EMBER);

  // Gran Banco de Montaje de Torretas (+20..+36, z = 0..10)
  g.fillBox(21, 0, 1, 23, 4, 9, W.DARK);
  g.fillBox(33, 0, 1, 35, 4, 9, W.DARK);
  g.fillBox(20, 5, 0, 36, 5, 10, W.WOOD_D);
  // Caja de engranajes y repuestos
  g.fillBox(40, 0, 10, 46, 3, 16, W.WOOD);
  g.set(43, 4, 13, W.GOLD);

  group.add(g.buildMesh('LeftHallStationsMesh', material, PV, [0, 0, 0], colorCount));

  // Tile en progreso sobre el banco de tallado + pila de tiles terminados al costado!
  const benchTile = buildStackableTileVoxel('slow');
  benchTile.position.set(-4.2, 6.0 * PV, 1.3);
  group.add(benchTile);

  const done1 = buildStackableTileVoxel('dps');
  done1.position.set(-2.0, 0, 1.4);
  const done2 = buildStackableTileVoxel('stun');
  done2.position.set(-2.0, 0.35, 1.4);
  group.add(done1, done2);

  // Torreta en ensamblaje sobre el banco de forja!
  const benchTurret = buildDisplayTurretVoxel('fire', 0.11);
  benchTurret.position.set(4.5, 6.0 * PV, 0.8);
  group.add(benchTurret);

  // Chispas de forja y de tallado
  const forgeSparks = new THREE.Group();
  forgeSparks.position.set(4.5, 1.65, 0.8);
  for (const [x, y, z] of [[-0.18, 0.1, 0.08], [0.20, 0.2, -0.08], [0.02, 0.28, 0.14], [-0.12, 0.24, -0.14]]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), sparkGlow);
    s.position.set(x, y, z);
    forgeSparks.add(s);
  }
  group.add(forgeSparks);

  const tileSparks = new THREE.Group();
  tileSparks.position.set(-4.2, 1.45, 1.3);
  for (const [x, y, z] of [[-0.18, 0.14, 0.06], [0.18, 0.22, -0.06], [0.0, 0.3, 0.12]]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.075), magicGlow);
    s.position.set(x, y, z);
    tileSparks.add(s);
  }
  group.add(tileSparks);

  // Válvula giratoria frente al tanque azul central
  const valveWheel = new THREE.Group();
  valveWheel.position.set(-0.2, 1.25, -5.8);
  const vg = new VoxelGrid();
  vg.fillBox(-3, -3, 0, 3, 3, 0, W.GOLD);
  vg.clearBox(-1, -1, 0, 1, 1, 0);
  vg.set(0, 0, 0, W.WOOD_D);
  valveWheel.add(vg.buildMesh('LeftValveMesh', material, 0.08, [0.5, 0.5, 0.5], colorCount));
  group.add(valveWheel);

  return { group, forgeSparks, tileSparks, valveWheel };
}

// ============================================================================
// ALA DERECHA GIGANTE (LOADOUT — ESTANTERÍA DE TORRETAS + APILADO DE TILES ENTRE VARIOS!)
// ============================================================================
function buildRightHallStations() {
  const { material, colorCount } = getWorkerMat();
  const group = new THREE.Group();
  group.name = 'RightHall_Stations';

  const g = new VoxelGrid();

  // 1) GRAN ESTANTERÍA MONUMENTAL DE TORRETAS (Mitad izquierda: x = -9.6..-2.0m, z = -5.6..-3.8m)
  // 4 columnas x 3 pisos altos de estantería de madera y bronce (y = 0..25 en PV=0.16 -> 4.0m alto!)
  g.fillBox(-60, 0, -36, -12, 25, -34, W.WOOD_D); // Fondo sólido
  for (const sx of [-60, -44, -28, -12]) {
    g.fillBox(sx, 0, -36, sx + 1, 25, -24, W.WOOD); // 4 pilares verticales
  }
  for (const sy of [0, 8, 16, 24]) {
    g.fillBox(-60, sy, -36, -11, sy + 1, -24, W.WOOD); // 4 repisas anchas
    // Moldura dorada en el frente de cada repisa
    g.fillBox(-60, sy, -24, -11, sy, -24, W.GOLD);
  }

  // Tarima de descarga de torretas recién llegadas (x = -8.5..-5.5m, z = +3.2..+5.2m)
  g.fillBox(-54, 0, 20, -34, 2, 32, W.WOOD_D);
  g.fillBox(-53, 2, 21, -35, 2, 31, W.WOOD);

  // 2) SECTOR APILADO DE TILES (Mitad derecha: x = +1.5..+9.5m)
  // Tarima de entrada de grandes tiles (x = +2.0..+8.5m, z = +3.5..+5.5m)
  g.fillBox(12, 0, 22, 54, 2, 34, W.WOOD_D);
  g.fillBox(13, 2, 23, 53, 2, 33, W.WOOD);

  // Dos plataformas demarcadas en el suelo donde se APILAN los tiles uno encima de otro!
  // Plataforma Pila A (x = +2.8, z = -2.2) y Plataforma Pila B (x = +7.4, z = -2.2)
  g.fillBox(12, 0, -20, 24, 1, -8, W.DARK);
  g.fillBox(40, 0, -20, 52, 1, -8, W.DARK);
  // Esquinas amarillas de seguridad industrial voxel alrededor de cada zona de apilado!
  for (const [cx, cz] of [[12, -20], [24, -20], [12, -8], [24, -8], [40, -20], [52, -20], [40, -8], [52, -8]]) {
    g.set(cx, 1, cz, W.GOLD);
  }

  group.add(g.buildMesh('RightHallStationsMesh', material, PV, [0, 0, 0], colorCount));

  // TORRETAS REALES EXHIBIDAS EN LA GRAN ESTANTERÍA (3 columnas x 3 pisos!)
  const shelfSlots = [
    // Piso inferior (y = 2*PV = 0.32m)
    { x: -8.3, y: 0.32, z: -4.7, v: 'basic' },
    { x: -5.7, y: 0.32, z: -4.7, v: 'fire' },
    { x: -3.1, y: 0.32, z: -4.7, v: 'sniper' },
    // Piso medio (y = 10*PV = 1.60m) — el casillero del medio lo llena el Equipo de 2 Constructores!
    { x: -8.3, y: 1.60, z: -4.7, v: 'purifier' },
    { x: -3.1, y: 1.60, z: -4.7, v: 'tesla' },
    // Piso alto (y = 18*PV = 2.88m) — el casillero derecho lo llena el Constructor Solo!
    { x: -8.3, y: 2.88, z: -4.7, v: 'mortar' },
    { x: -5.7, y: 2.88, z: -4.7, v: 'fire' },
    // 14) Despachador de Torretas al Tubo Gigante (sincronizado cada 5.5s con la tanda que cae!)
    {
      w: wChuteTurret, dur: 5.5, phase: 0.0,
      keys: [
        { t: 0.00, x: -4.4, z: 3.3, yaw: -Math.PI / 2, crouch: 0.20, torsoX: 0.42, armLX: -1.0, armRX: -1.0, carry: 0 },
        { t: 0.10, x: -4.4, z: 3.3, yaw: Math.PI / 2, crouch: 0.0, torsoX: -0.06, armLX: -1.3, armRX: -1.3, carry: 1 },
        { t: 0.36, x: -1.75, z: 2.4, yaw: Math.PI / 2, walk: 1, torsoX: -0.05, armLX: -1.35, armRX: -1.35, carry: 1 },
        { t: 0.44, x: -1.65, z: 2.4, yaw: Math.PI / 2, torsoX: 0.28, headX: 0.35, armLX: -2.25, armRX: -2.25, carry: 1 },
        { t: 0.54, x: -1.65, z: 2.4, yaw: Math.PI / 2, torsoX: 0.35, headX: 0.45, armLX: -1.65, armRX: -1.65, carry: 0 },
        { t: 0.68, x: -1.85, z: 2.4, yaw: -Math.PI / 2, torsoX: 0.0, armLX: -0.2, armRX: -0.2, carry: 0 },
        { t: 0.94, x: -4.4, z: 3.3, yaw: -Math.PI / 2, walk: 1, torsoX: 0.05, armLX: 0, armRX: 0, carry: 0 },
        { t: 1.00, x: -4.4, z: 3.3, yaw: -Math.PI / 2, crouch: 0.20, torsoX: 0.42, armLX: -1.0, armRX: -1.0, carry: 0 },
      ],
    },
    // 15) Despachador de Tiles al Tubo Gigante (tira tiles por el borde derecho sincronizado con la tanda!)
    {
      w: wChuteTile, dur: 5.5, phase: 0.0,
      keys: [
        { t: 0.00, x: 4.1, z: 3.3, yaw: Math.PI / 2, crouch: 0.20, torsoX: 0.42, armLX: -1.0, armRX: -1.0, carry: 0 },
        { t: 0.12, x: 4.1, z: 3.3, yaw: -Math.PI / 2, crouch: 0.0, torsoX: -0.06, armLX: -1.3, armRX: -1.3, carry: 1 },
        { t: 0.40, x: 1.75, z: 2.4, yaw: -Math.PI / 2, walk: 1, torsoX: -0.05, armLX: -1.35, armRX: -1.35, carry: 1 },
        { t: 0.48, x: 1.65, z: 2.4, yaw: -Math.PI / 2, torsoX: 0.28, headX: 0.35, armLX: -2.25, armRX: -2.25, carry: 1 },
        { t: 0.58, x: 1.65, z: 2.4, yaw: -Math.PI / 2, torsoX: 0.35, headX: 0.45, armLX: -1.65, armRX: -1.65, carry: 0 },
        { t: 0.72, x: 1.85, z: 2.4, yaw: Math.PI / 2, torsoX: 0.0, armLX: -0.2, armRX: -0.2, carry: 0 },
        { t: 0.94, x: 4.1, z: 3.3, yaw: Math.PI / 2, walk: 1, torsoX: 0.05, armLX: 0, armRX: 0, carry: 0 },
        { t: 1.00, x: 4.1, z: 3.3, yaw: Math.PI / 2, crouch: 0.20, torsoX: 0.42, armLX: -1.0, armRX: -1.0, carry: 0 },
      ],
    },
  ];
  for (const s of shelfSlots) {
    const t = buildDisplayTurretVoxel(s.v, 0.11);
    t.position.set(s.x, s.y, s.z);
    group.add(t);
  }

  // Casillero dinámico 1 (Estante medio centro): recibe la Torreta Pesada que carga el Equipo de 2!
  const placedHeavyTurret = buildDisplayTurretVoxel('mortar', 0.115);
  placedHeavyTurret.position.set(-5.7, 1.60, -4.7);
  group.add(placedHeavyTurret);

  // Casillero dinámico 2 (Estante alto derecha): recibe la Tesla Turret que coloca el Stocker!
  const placedHighTurret = buildDisplayTurretVoxel('tesla', 0.11);
  placedHighTurret.position.set(-3.1, 2.88, -4.7);
  group.add(placedHighTurret);

  // Torreta esperando en la tarima de llegada
  const waitingTurret = buildDisplayTurretVoxel('basic', 0.105);
  waitingTurret.position.set(-7.6, 0.48, 4.2);
  group.add(waitingTurret);

  // GRANDES PILAS DE TILES YA APILADOS AL FONDO (x = +5.1, z = -6.0 -> columna de 5 tiles!)
  const backStackKinds = ['basic', 'slow', 'dps', 'stun', 'curse'];
  backStackKinds.forEach((k, idx) => {
    const tile = buildStackableTileVoxel(k);
    tile.position.set(5.1, idx * 0.35, -6.0);
    tile.rotation.y = (idx % 2) * 0.06;
    group.add(tile);
  });

  // PILA DE APILADO ACTIVA A (x = +2.9, z = -2.2) — crece de 2 -> 3 -> 4 tiles al apilar la Pareja A!
  const stackATiles = ['basic', 'dps', 'slow', 'stun'].map((k, idx) => {
    const tile = buildStackableTileVoxel(k);
    tile.position.set(2.9, 0.32 + idx * 0.35, -2.2);
    group.add(tile);
    return tile;
  });

  // PILA DE APILADO ACTIVA B (x = +7.4, z = -2.2) — crece de 1 -> 2 -> 3 tiles al apilar la Pareja B!
  const stackBTiles = ['slow', 'dps', 'curse'].map((k, idx) => {
    const tile = buildStackableTileVoxel(k);
    tile.position.set(7.4, 0.32 + idx * 0.35, -2.2);
    group.add(tile);
    return tile;
  });

  // Tiles esperando en la tarima de entrada para ser levantados entre varios
  const waitTileA = buildStackableTileVoxel('slow');
  waitTileA.position.set(2.9, 0.48, 4.4);
  const waitTileB = buildStackableTileVoxel('dps');
  waitTileB.position.set(7.4, 0.48, 4.4);
  group.add(waitTileA, waitTileB);

  return {
    group,
    placedHeavyTurret,
    placedHighTurret,
    stackATiles,
    stackBTiles,
  };
}

// ============================================================================
// SISTEMA COMPLETO DE CONSTRUCTORES (6 EN ALA IZQUIERDA + 8 EN ALA DERECHA = 14!)
// ============================================================================
export function createHubWorkersSystem({ leftOrigin, rightOrigin }) {
  const root = new THREE.Group();
  root.name = 'Hub_All_Workers_System';

  // --- SALA IZQUIERDA (PROGRESSION — CREACIÓN DE TILES Y TORRETAS) ---
  const leftZone = new THREE.Group();
  leftZone.name = 'LeftHall_Workers';
  leftZone.position.copy(leftOrigin);
  root.add(leftZone);

  const leftStations = buildLeftHallStations();
  leftZone.add(leftStations.group);

  const wTileSculptor = createVoxelBuilder({ name: 'L_TileSculptor', helmet: W.HELM_Y, beard: W.BEARD_R, tunic: W.TUNIC, rightTool: 'hammer', leftTool: 'chisel' });
  const wStoneHauler  = createVoxelBuilder({ name: 'L_StoneHauler',  helmet: W.HELM_Y, beard: W.BEARD_B, tunic: W.APRON_L, carryKind: 'stone' });
  const wAlchemist    = createVoxelBuilder({ name: 'L_Alchemist',    helmet: W.HELM_B, beard: W.BEARD_G, tunic: W.TUNIC, carryKind: 'flask_blue' });
  const wMaster       = createVoxelBuilder({ name: 'L_Master',       helmet: W.HELM_G, beard: W.BEARD_G, tunic: W.TUNIC, rightTool: 'quill', leftTool: 'clipboard' });
  const wTurretSmith  = createVoxelBuilder({ name: 'L_TurretSmith',  helmet: W.HELM_R, beard: W.BEARD_B, tunic: W.APRON_D, rightTool: 'hammer', leftTool: 'wrench' });
  const wGearTech     = createVoxelBuilder({ name: 'L_GearTech',     helmet: W.HELM_P, beard: W.BEARD_R, tunic: W.TUNIC, rightTool: 'wrench' });
  leftZone.add(wTileSculptor.root, wStoneHauler.root, wAlchemist.root, wMaster.root, wTurretSmith.root, wGearTech.root);

  // --- SALA DERECHA (LOADOUT — ESTANTERÍA DE TORRETAS + APILADO DE TILES ENTRE VARIOS!) ---
  const rightZone = new THREE.Group();
  rightZone.name = 'RightHall_Workers';
  rightZone.position.copy(rightOrigin);
  root.add(rightZone);

  const rightStations = buildRightHallStations();
  rightZone.add(rightStations.group);

  // Equipo de 2 constructores cargando una TORRETA PESADA en parihuela hasta la estantería!
  const wTeamT1 = createVoxelBuilder({ name: 'R_TurretTeam_Front', helmet: W.HELM_R, beard: W.BEARD_R, tunic: W.APRON_D });
  const wTeamT2 = createVoxelBuilder({ name: 'R_TurretTeam_Back',  helmet: W.HELM_R, beard: W.BEARD_B, tunic: W.APRON_D });
  // Parihuela con Torreta Pesada llevada exactamente entre ambos constructores!
  const sharedTurretRig = new THREE.Group();
  sharedTurretRig.name = 'SharedCarriedHeavyTurret';
  const { material, colorCount } = getWorkerMat();
  const poleGeo = new THREE.BoxGeometry(0.10, 0.08, 2.25);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x7a5234, roughness: 0.9 });
  const poleL = new THREE.Mesh(poleGeo, poleMat); poleL.position.set(-0.36, 0, 0);
  const poleR = new THREE.Mesh(poleGeo, poleMat); poleR.position.set(0.36, 0, 0);
  const carriedHeavyTurret = buildDisplayTurretVoxel('mortar', 0.115);
  carriedHeavyTurret.position.y = 0.02;
  sharedTurretRig.add(poleL, poleR, carriedHeavyTurret);
  rightZone.add(sharedTurretRig);

  // Constructor colocando torreta en estantería alta + Inspector de estantería
  const wTurretHigh = createVoxelBuilder({ name: 'R_TurretHighStocker', helmet: W.HELM_P, beard: W.BEARD_G, tunic: W.TUNIC, carryKind: 'turret_tesla' });
  const wInspector  = createVoxelBuilder({ name: 'R_TurretInspector',   helmet: W.HELM_B, beard: W.BEARD_G, tunic: W.TUNIC, rightTool: 'quill', leftTool: 'clipboard' });

  // PAREJA A (2 constructores cargando juntos un GRAN TILE SLOW y apilándolo en Pila A!)
  const wTileA_L = createVoxelBuilder({ name: 'R_TilePairA_Left',  helmet: W.HELM_G, beard: W.BEARD_R, tunic: W.TUNIC });
  const wTileA_R = createVoxelBuilder({ name: 'R_TilePairA_Right', helmet: W.HELM_Y, beard: W.BEARD_B, tunic: W.TUNIC });
  const carriedTileA = buildStackableTileVoxel('slow');
  rightZone.add(carriedTileA);

  // PAREJA B (2 constructores cargando juntos un GRAN TILE DPS y apilándolo en Pila B!)
  const wTileB_L = createVoxelBuilder({ name: 'R_TilePairB_Left',  helmet: W.HELM_Y, beard: W.BEARD_G, tunic: W.APRON_L });
  const wTileB_R = createVoxelBuilder({ name: 'R_TilePairB_Right', helmet: W.HELM_R, beard: W.BEARD_R, tunic: W.APRON_L });
  const carriedTileB = buildStackableTileVoxel('dps');
  rightZone.add(carriedTileB);

  // Capataz coordinando el apilado de tiles + 2 Despachadores tirando tandas en el Tubo Gigante (x=0, z=2.4)!
  const wForeman       = createVoxelBuilder({ name: 'R_TileForeman',       helmet: W.HELM_G, beard: W.BEARD_G, tunic: W.TUNIC, rightTool: 'quill', leftTool: 'clipboard' });
  const wChuteTurret   = createVoxelBuilder({ name: 'R_ChuteTurretDropper',helmet: W.HELM_R, beard: W.BEARD_R, tunic: W.APRON_D, carryKind: 'turret_fire' });
  const wChuteTile     = createVoxelBuilder({ name: 'R_ChuteTileDropper',  helmet: W.HELM_B, beard: W.BEARD_B, tunic: W.TUNIC, carryKind: 'stone' });

  // Reemplazar prop de wChuteTile por un mini-tile voxel brillante para arrojar al tubo!
  if (wChuteTile.carryObj) wChuteTile.torso.remove(wChuteTile.carryObj);
  wChuteTile.carryObj = buildStackableTileVoxel('slow');
  wChuteTile.carryObj.scale.setScalar(0.58);
  wChuteTile.carryObj.position.set(0, 2.5 * DV, 6.2 * DV);
  wChuteTile.torso.add(wChuteTile.carryObj);

  rightZone.add(
    wTeamT1.root, wTeamT2.root, wTurretHigh.root, wInspector.root,
    wTileA_L.root, wTileA_R.root, wTileB_L.root, wTileB_R.root,
    wForeman.root, wChuteTurret.root, wChuteTile.root
  );

  // --- SALA CENTRAL: 4 OFICIALES DE COMANDO OPERANDO LAS CONSOLAS ALREDEDOR DEL CRISTAL! ---
  const centerZone = new THREE.Group();
  centerZone.name = 'CenterHall_CommandOfficers';
  centerZone.position.set(0, 0.25, 0);
  root.add(centerZone);

  const wCmdLeft   = createVoxelBuilder({ name: 'C_OfficerNormal', helmet: W.HELM_B, beard: W.BEARD_G, tunic: W.TUNIC, rightTool: 'quill', leftTool: 'clipboard' });
  const wCmdRight  = createVoxelBuilder({ name: 'C_OfficerOther',  helmet: W.HELM_R, beard: W.BEARD_R, tunic: W.APRON_D, rightTool: 'quill', leftTool: 'clipboard' });
  const wCmdBack   = createVoxelBuilder({ name: 'C_TubeEngineer',  helmet: W.HELM_Y, beard: W.BEARD_B, tunic: W.TUNIC, rightTool: 'wrench' });
  const wCmdGuard  = createVoxelBuilder({ name: 'C_BridgeCaptain', helmet: W.HELM_G, beard: W.BEARD_G, tunic: W.TUNIC, leftTool: 'clipboard' });
  centerZone.add(wCmdLeft.root, wCmdRight.root, wCmdBack.root, wCmdGuard.root);

  enableShadows(root);

  // ============================================================================
  // RUTINAS INDIVIDUALES (ALA IZQUIERDA + SOLOS DE ALA DERECHA)
  // ============================================================================
  const soloRoutines = [
    // --- ALA IZQUIERDA ---
    // 1) Escultor tallando Tiles sobre el banco
    {
      w: wTileSculptor, dur: 5.0, phase: 0.0,
      keys: [
        { t: 0.00, x: -4.2, z: 2.35, yaw: Math.PI, torsoX: 0.22, headX: 0.26, armLX: -0.95, armRX: -1.15, hammer: 1 },
        { t: 0.45, x: -4.2, z: 2.35, yaw: Math.PI, torsoX: 0.25, headX: 0.30, armLX: -1.0,  armRX: -1.25, hammer: 1 },
        { t: 0.62, x: -4.2, z: 2.35, yaw: Math.PI - 0.25, torsoX: -0.04, headY: 0.35, armLX: -0.35, armRX: -0.35, hammer: 0 },
        { t: 0.80, x: -4.2, z: 2.35, yaw: Math.PI + 0.2, torsoX: 0.14, headY: -0.30, armLX: -0.7, armRX: -0.9, hammer: 0 },
        { t: 1.00, x: -4.2, z: 2.35, yaw: Math.PI, torsoX: 0.22, headX: 0.26, armLX: -0.95, armRX: -1.15, hammer: 1 },
      ],
    },
    // 2) Acarreador de bloques de piedra (pila -> banco de tallado)
    {
      w: wStoneHauler, dur: 7.4, phase: 0.2,
      keys: [
        { t: 0.00, x: -7.5, z: 3.1, yaw: Math.PI, crouch: 0.22, torsoX: 0.48, armLX: -1.1, armRX: -1.1, carry: 0 },
        { t: 0.14, x: -7.5, z: 3.1, yaw: Math.PI, crouch: 0.03, torsoX: -0.06, armLX: -1.25, armRX: -1.25, carry: 1 },
        { t: 0.45, x: -5.4, z: 2.3, yaw: 1.85, walk: 1, torsoX: -0.05, armLX: -1.25, armRX: -1.25, carry: 1 },
        { t: 0.58, x: -5.2, z: 1.9, yaw: 2.6, crouch: 0.14, torsoX: 0.30, armLX: -1.0, armRX: -1.0, carry: 0 },
        { t: 0.90, x: -7.5, z: 3.1, yaw: -1.1, walk: 1, torsoX: 0.05, armLX: 0, armRX: 0, carry: 0 },
        { t: 1.00, x: -7.5, z: 3.1, yaw: Math.PI, crouch: 0.22, torsoX: 0.48, armLX: -1.1, armRX: -1.1, carry: 0 },
      ],
    },
    // 3) Alquimista (gira válvula del tanque azul -> camina con frasco brillante -> entrega en banco de torretas!)
    {
      w: wAlchemist, dur: 8.4, phase: 0.1,
      keys: [
        { t: 0.00, x: -0.2, z: -4.9, yaw: Math.PI, torsoX: 0.12, armLX: -1.35, armRX: -1.35, carry: 0 },
        { t: 0.24, x: -0.2, z: -4.9, yaw: Math.PI, torsoX: 0.14, armLX: -1.45, armRX: -1.25, carry: 0 },
        { t: 0.34, x: -0.2, z: -4.9, yaw: Math.PI, crouch: 0.14, torsoX: 0.30, armLX: -0.95, armRX: -0.95, carry: 1 },
        { t: 0.58, x: 3.3,  z: 0.4,  yaw: 0.62, walk: 1, torsoX: 0.05, armLX: -1.15, armRX: -1.15, carry: 1 },
        { t: 0.68, x: 3.6,  z: 0.8,  yaw: 1.55, torsoX: 0.24, armLX: -1.3, armRX: -1.3, carry: 0 },
        { t: 0.92, x: -0.2, z: -4.9, yaw: -2.55, walk: 1, torsoX: 0.05, armLX: 0, armRX: 0, carry: 0 },
        { t: 1.00, x: -0.2, z: -4.9, yaw: Math.PI, torsoX: 0.12, armLX: -1.35, armRX: -1.35, carry: 0 },
      ],
    },
    // 4) Maestro de Planos en el atril central
    {
      w: wMaster, dur: 6.4, phase: 0.4,
      keys: [
        { t: 0.00, x: 0.0, z: 0.2, yaw: Math.PI, torsoX: 0.22, headX: 0.28, armLX: -0.9, armRX: -0.9 },
        { t: 0.32, x: 0.0, z: 0.2, yaw: -1.2, torsoX: 0.04, headY: 0.3, armLX: -0.7, armRX: -1.45 },
        { t: 0.68, x: 0.0, z: 0.2, yaw: 1.2,  torsoX: 0.04, headY: -0.3, armLX: -0.7, armRX: -1.4 },
        { t: 1.00, x: 0.0, z: 0.2, yaw: Math.PI, torsoX: 0.22, headX: 0.28, armLX: -0.9, armRX: -0.9 },
      ],
    },
    // 5) Herrero forjando la torreta en el banco este
    {
      w: wTurretSmith, dur: 5.4, phase: 0.15,
      keys: [
        { t: 0.00, x: 4.5, z: 1.95, yaw: Math.PI, torsoX: 0.22, headX: 0.24, armLX: -0.85, armRX: -1.15, hammer: 1 },
        { t: 0.55, x: 4.5, z: 1.95, yaw: Math.PI, torsoX: 0.25, headX: 0.28, armLX: -0.85, armRX: -1.25, hammer: 1 },
        { t: 0.78, x: 4.5, z: 1.95, yaw: Math.PI - 0.3, torsoX: 0.05, headY: 0.25, armLX: -1.3, armRX: -0.5, hammer: 0 },
        { t: 1.00, x: 4.5, z: 1.95, yaw: Math.PI, torsoX: 0.22, headX: 0.24, armLX: -0.85, armRX: -1.15, hammer: 1 },
      ],
    },
    // 6) Técnico de engranajes (va de caja de repuestos -> despacha/ajusta torretas junto a la cinta!)
    {
      w: wGearTech, dur: 6.6, phase: 0.55,
      keys: [
        { t: 0.00, x: 6.8, z: 3.1, yaw: Math.PI, crouch: 0.20, torsoX: 0.45, armLX: -1.1, armRX: -1.1 },
        { t: 0.35, x: 6.0, z: 2.0, yaw: -2.4, walk: 1, torsoX: 0.06, armLX: -0.3, armRX: -0.8 },
        { t: 0.65, x: 5.9, z: 1.9, yaw: Math.PI, torsoX: 0.18, armLX: -0.9, armRX: -1.35 },
        { t: 0.90, x: 6.8, z: 3.1, yaw: 0.6, walk: 1, torsoX: 0.06, armLX: 0, armRX: 0 },
        { t: 1.00, x: 6.8, z: 3.1, yaw: Math.PI, crouch: 0.20, torsoX: 0.45, armLX: -1.1, armRX: -1.1 },
      ],
    },

    // --- ALA DERECHA (SOLOS: Colocador de Torreta en estante alto + Inspector + Capataz) ---
    // 7) Constructor llevando una Tesla Turret desde tarima -> estantería alta derecha!
    {
      w: wTurretHigh, dur: 8.0, phase: 0.3,
      keys: [
        { t: 0.00, x: -7.6, z: 2.8,  yaw: 0.0, crouch: 0.20, torsoX: 0.42, armLX: -1.0, armRX: -1.0, carry: 0 },
        { t: 0.12, x: -7.6, z: 2.8,  yaw: 0.0, crouch: 0.0,  torsoX: -0.08, armLX: -1.3, armRX: -1.3, carry: 1 },
        { t: 0.44, x: -3.1, z: -2.8, yaw: 2.48, walk: 1, torsoX: -0.06, armLX: -1.3, armRX: -1.3, carry: 1 },
        { t: 0.56, x: -3.1, z: -3.4, yaw: Math.PI, torsoX: -0.18, headX: -0.4, armLX: -2.55, armRX: -2.55, carry: 1 },
        { t: 0.68, x: -3.1, z: -3.4, yaw: Math.PI, torsoX: -0.08, headX: -0.25, armLX: -2.2, armRX: -2.2, carry: 0 },
        { t: 0.92, x: -7.6, z: 2.8,  yaw: -0.65, walk: 1, torsoX: 0.05, armLX: 0, armRX: 0, carry: 0 },
        { t: 1.00, x: -7.6, z: 2.8,  yaw: 0.0, crouch: 0.20, torsoX: 0.42, armLX: -1.0, armRX: -1.0, carry: 0 },
      ],
    },
    // 8) Inspector recorriendo la gran estantería de torretas
    {
      w: wInspector, dur: 9.0, phase: 0.0,
      keys: [
        { t: 0.00, x: -8.6, z: -2.6, yaw: Math.PI, torsoX: 0.06, headX: -0.15, armLX: -0.95, armRX: -0.9 },
        { t: 0.25, x: -8.6, z: -2.6, yaw: Math.PI, torsoX: 0.08, headX: 0.1, armLX: -0.95, armRX: -1.1 },
        { t: 0.50, x: -2.0, z: -2.6, yaw: 1.57, walk: 1, torsoX: 0.04, armLX: -0.8, armRX: -0.2 },
        { t: 0.72, x: -2.0, z: -2.6, yaw: Math.PI, torsoX: 0.06, headX: -0.2, armLX: -0.95, armRX: -1.1 },
        { t: 0.96, x: -8.6, z: -2.6, yaw: -1.57, walk: 1, torsoX: 0.04, armLX: -0.8, armRX: -0.2 },
        { t: 1.00, x: -8.6, z: -2.6, yaw: Math.PI, torsoX: 0.06, headX: -0.15, armLX: -0.95, armRX: -0.9 },
      ],
    },
    // 9) Capataz dirigiendo a las dos parejas que apilan tiles!
    {
      w: wForeman, dur: 6.2, phase: 0.2,
      keys: [
        { t: 0.00, x: 5.1, z: 1.4, yaw: Math.PI - 0.55, torsoX: 0.06, headY: 0.25, armLX: -0.9, armRX: -1.35 },
        { t: 0.35, x: 5.1, z: 1.4, yaw: Math.PI - 0.55, torsoX: 0.12, headY: 0.15, armLX: -0.9, armRX: -1.0 },
        { t: 0.62, x: 5.1, z: 1.4, yaw: Math.PI + 0.55, torsoX: 0.04, headY: -0.25, armLX: -0.9, armRX: -1.4 },
        { t: 1.00, x: 5.1, z: 1.4, yaw: Math.PI - 0.55, torsoX: 0.06, headY: 0.25, armLX: -0.9, armRX: -1.35 },
      ],
    },

    // --- SALA CENTRAL: 4 OFICIALES DE COMANDO ALREDEDOR DEL CRISTAL ---
    // 10) Oficial Mundo Normal (camina entre las 2 consolas azules y la mesa holográfica izquierda!)
    {
      w: wCmdLeft, dur: 8.2, phase: 0.0,
      keys: [
        { t: 0.00, x: -9.6, z: -8.2,  yaw: -Math.PI / 2, torsoX: 0.12, armLX: -1.0, armRX: -1.1 },
        { t: 0.24, x: -9.6, z: -8.2,  yaw: -Math.PI / 2, torsoX: 0.16, headY: 0.25, armLX: -1.0, armRX: -1.3 },
        { t: 0.45, x: -8.3, z: -12.0, yaw: Math.PI, walk: 1, torsoX: 0.04, armLX: -0.8, armRX: -0.2 },
        { t: 0.65, x: -8.3, z: -12.0, yaw: -Math.PI / 2, torsoX: 0.10, headY: -0.2, armLX: -1.0, armRX: -1.25 },
        { t: 0.85, x: -9.6, z: -15.6, yaw: Math.PI, walk: 1, torsoX: 0.04, armLX: -0.8, armRX: -0.2 },
        { t: 1.00, x: -9.6, z: -8.2,  yaw: 0.0, walk: 1, torsoX: 0.04, armLX: -0.8, armRX: -0.2 },
      ],
    },
    // 11) Oficial Otro Mundo (recorre las consolas carmesí y la mesa táctica de torretas derecha!)
    {
      w: wCmdRight, dur: 8.6, phase: 0.3,
      keys: [
        { t: 0.00, x: 9.6, z: -15.6, yaw: Math.PI / 2, torsoX: 0.12, armLX: -1.0, armRX: -1.1 },
        { t: 0.28, x: 8.3, z: -12.0, yaw: 0.0, walk: 1, torsoX: 0.04, armLX: -0.8, armRX: -0.2 },
        { t: 0.52, x: 8.3, z: -12.0, yaw: Math.PI / 2, torsoX: 0.12, headY: 0.3, armLX: -1.0, armRX: -1.35 },
        { t: 0.74, x: 9.6, z: -8.2,  yaw: 0.0, walk: 1, torsoX: 0.04, armLX: -0.8, armRX: -0.2 },
        { t: 0.88, x: 9.6, z: -8.2,  yaw: Math.PI / 2, torsoX: 0.14, armLX: -1.0, armRX: -1.2 },
        { t: 1.00, x: 9.6, z: -15.6, yaw: Math.PI, walk: 1, torsoX: 0.04, armLX: -0.8, armRX: -0.2 },
      ],
    },
    // 12) Ingeniero de la Consola Maestra Trasera (supervisa el cristal y los tubos transparentes arriba!)
    {
      w: wCmdBack, dur: 6.4, phase: 0.15,
      keys: [
        { t: 0.00, x: -1.2, z: -19.8, yaw: Math.PI, torsoX: 0.14, headX: -0.1, armLX: -1.0, armRX: -1.2 },
        { t: 0.35, x: 1.2,  z: -19.8, yaw: Math.PI / 2, walk: 1, torsoX: 0.04, armLX: -0.2, armRX: -0.3 },
        { t: 0.65, x: 1.2,  z: -19.8, yaw: Math.PI, torsoX: -0.05, headX: -0.45, armLX: -0.9, armRX: -1.4 },
        { t: 0.92, x: -1.2, z: -19.8, yaw: -Math.PI / 2, walk: 1, torsoX: 0.04, armLX: -0.2, armRX: -0.3 },
        { t: 1.00, x: -1.2, z: -19.8, yaw: Math.PI, torsoX: 0.14, headX: -0.1, armLX: -1.0, armRX: -1.2 },
      ],
    },
    // 13) Capitán en el puente izquierdo observando el Cristal Colgante y coordinando!
    {
      w: wCmdGuard, dur: 5.8, phase: 0.5,
      keys: [
        { t: 0.00, x: -6.0, z: -12.0, yaw: Math.PI / 2, torsoX: 0.02, headX: -0.18, headY: 0.0, armLX: -0.9, armRX: -0.2 },
        { t: 0.40, x: -6.0, z: -12.0, yaw: Math.PI / 2, torsoX: 0.04, headX: -0.25, headY: 0.25, armLX: -0.95, armRX: -1.25 },
        { t: 0.72, x: -6.0, z: -12.0, yaw: Math.PI / 2, torsoX: 0.02, headX: -0.12, headY: -0.25, armLX: -0.9, armRX: -0.4 },
        { t: 1.00, x: -6.0, z: -12.0, yaw: Math.PI / 2, torsoX: 0.02, headX: -0.18, headY: 0.0, armLX: -0.9, armRX: -0.2 },
      ],
    },
    // 14) Despachador de Torretas al Tubo Gigante (sincronizado cada 5.5s con la tanda que cae!)
    {
      w: wChuteTurret, dur: 5.5, phase: 0.0,
      keys: [
        { t: 0.00, x: -4.4, z: 3.3, yaw: -Math.PI / 2, crouch: 0.20, torsoX: 0.42, armLX: -1.0, armRX: -1.0, carry: 0 },
        { t: 0.10, x: -4.4, z: 3.3, yaw: Math.PI / 2, crouch: 0.0, torsoX: -0.06, armLX: -1.3, armRX: -1.3, carry: 1 },
        { t: 0.36, x: -1.75, z: 2.4, yaw: Math.PI / 2, walk: 1, torsoX: -0.05, armLX: -1.35, armRX: -1.35, carry: 1 },
        { t: 0.44, x: -1.65, z: 2.4, yaw: Math.PI / 2, torsoX: 0.28, headX: 0.35, armLX: -2.25, armRX: -2.25, carry: 1 },
        { t: 0.54, x: -1.65, z: 2.4, yaw: Math.PI / 2, torsoX: 0.35, headX: 0.45, armLX: -1.65, armRX: -1.65, carry: 0 },
        { t: 0.68, x: -1.85, z: 2.4, yaw: -Math.PI / 2, torsoX: 0.0, armLX: -0.2, armRX: -0.2, carry: 0 },
        { t: 0.94, x: -4.4, z: 3.3, yaw: -Math.PI / 2, walk: 1, torsoX: 0.05, armLX: 0, armRX: 0, carry: 0 },
        { t: 1.00, x: -4.4, z: 3.3, yaw: -Math.PI / 2, crouch: 0.20, torsoX: 0.42, armLX: -1.0, armRX: -1.0, carry: 0 },
      ],
    },
    // 15) Despachador de Tiles al Tubo Gigante (tira tiles por el borde derecho sincronizado con la tanda!)
    {
      w: wChuteTile, dur: 5.5, phase: 0.0,
      keys: [
        { t: 0.00, x: 4.1, z: 3.3, yaw: Math.PI / 2, crouch: 0.20, torsoX: 0.42, armLX: -1.0, armRX: -1.0, carry: 0 },
        { t: 0.12, x: 4.1, z: 3.3, yaw: -Math.PI / 2, crouch: 0.0, torsoX: -0.06, armLX: -1.3, armRX: -1.3, carry: 1 },
        { t: 0.40, x: 1.75, z: 2.4, yaw: -Math.PI / 2, walk: 1, torsoX: -0.05, armLX: -1.35, armRX: -1.35, carry: 1 },
        { t: 0.48, x: 1.65, z: 2.4, yaw: -Math.PI / 2, torsoX: 0.28, headX: 0.35, armLX: -2.25, armRX: -2.25, carry: 1 },
        { t: 0.58, x: 1.65, z: 2.4, yaw: -Math.PI / 2, torsoX: 0.35, headX: 0.45, armLX: -1.65, armRX: -1.65, carry: 0 },
        { t: 0.72, x: 1.85, z: 2.4, yaw: Math.PI / 2, torsoX: 0.0, armLX: -0.2, armRX: -0.2, carry: 0 },
        { t: 0.94, x: 4.1, z: 3.3, yaw: Math.PI / 2, walk: 1, torsoX: 0.05, armLX: 0, armRX: 0, carry: 0 },
        { t: 1.00, x: 4.1, z: 3.3, yaw: Math.PI / 2, crouch: 0.20, torsoX: 0.42, armLX: -1.0, armRX: -1.0, carry: 0 },
      ],
    },
  ];

  // ============================================================================
  // CONTROLADOR DE EQUIPOS COORDINADOS (2 CONSTRUCTORES CARGANDO JUNTOS!)
  // ============================================================================
  function updateCoordinatedTilePair(wLeft, wRight, carriedTile, stackMeshes, originX, u, elapsedTime) {
    // Ciclo completo de 9s:
    //  0.00..0.14: Se agachan a ambos lados del tile en la tarima (z = +4.4) y lo levantan entre los dos
    //  0.14..0.46: Caminan juntos cargando el gran tile hasta la plataforma de apilado (z = -2.2)
    //  0.46..0.64: Elevan juntos el tile a la altura exacta de la pila y lo APILAN encima!
    //  0.64..0.72: Sueltan, dan medio paso atrás y asienten
    //  0.72..1.00: Vuelven caminando en paralelo a la tarima por el siguiente tile!
    const zStart = 4.4;
    const zStack = -2.2;
    const spreadX = 0.88; // Distancia izquierda/derecha desde el centro del gran tile (1.15m ancho)

    // Determinar cuántos tiles ya están en la pila según el ciclo (crece 1 -> 2 -> 3!)
    const cycleIndex = Math.floor(elapsedTime / 9.2) % stackMeshes.length;
    const baseCount = Math.max(1, cycleIndex); // 1..(N-1) tiles ya apilados
    const topTargetY = 0.32 + baseCount * 0.35;

    let zPos = zStart;
    let walking = 0;
    let dirYawL = Math.PI / 2;   // Mirando hacia el centro (+X)
    let dirYawR = -Math.PI / 2;  // Mirando hacia el centro (-X)
    let crouch = 0;
    let armLift = -1.1;
    let tileVisible = false;
    let tileY = 0.5;

    if (u < 0.14) {
      const k = smoothstep(0.0, 0.14, u);
      crouch = (1 - k) * 0.24;
      armLift = THREE.MathUtils.lerp(-0.95, -1.25, k);
      tileVisible = u > 0.05;
      tileY = THREE.MathUtils.lerp(0.48, 0.85, k);
    } else if (u < 0.46) {
      const k = smoothstep(0.14, 0.46, u);
      zPos = THREE.MathUtils.lerp(zStart, zStack, k);
      walking = 1;
      // Al caminar hacia -Z, miran ligeramente hacia adelante sosteniendo el tile a los costados!
      dirYawL = Math.PI * 0.72;
      dirYawR = -Math.PI * 0.72;
      armLift = -1.28;
      tileVisible = true;
      tileY = 0.86 + Math.abs(Math.sin(elapsedTime * 8.5)) * 0.04;
    } else if (u < 0.64) {
      const k = smoothstep(0.46, 0.64, u);
      zPos = zStack;
      // Girados cara a cara sobre la pila elevando juntos el tile hasta topTargetY!
      dirYawL = Math.PI / 2;
      dirYawR = -Math.PI / 2;
      const liftArc = Math.sin(k * Math.PI) * 0.35;
      tileY = THREE.MathUtils.lerp(0.86, topTargetY, k) + liftArc;
      armLift = THREE.MathUtils.lerp(-1.28, -2.35, Math.min(1, k * 1.4));
      tileVisible = k < 0.92;
    } else if (u < 0.74) {
      const k = smoothstep(0.64, 0.74, u);
      zPos = zStack;
      dirYawL = lerpAngle(Math.PI / 2, 0, k);
      dirYawR = lerpAngle(-Math.PI / 2, 0, k);
      armLift = THREE.MathUtils.lerp(-2.0, -0.1, k);
      tileVisible = false;
    } else {
      const k = smoothstep(0.74, 1.0, u);
      zPos = THREE.MathUtils.lerp(zStack, zStart, k);
      walking = 1;
      dirYawL = 0;
      dirYawR = 0;
      armLift = 0;
      tileVisible = false;
    }

    // Mostrar la pila creciendo dinámicamente!
    const landed = u >= 0.62 && u < 0.96;
    const visibleCount = landed ? Math.min(stackMeshes.length, baseCount + 1) : baseCount;
    for (let i = 0; i < stackMeshes.length; i++) {
      stackMeshes[i].visible = i < visibleCount;
    }

    carriedTile.visible = tileVisible;
    carriedTile.position.set(originX, tileY, zPos);

    // Aplicar pose suave a ambos constructores sincronizados!
    const stride = Math.sin(elapsedTime * 8.5) * 0.58 * walking;
    const bob = Math.abs(Math.sin(elapsedTime * 8.5)) * 0.036 * walking;

    const applyPairMember = (w, sideSign, yaw) => {
      w.root.position.set(originX + sideSign * spreadX, 0, zPos);
      w.root.rotation.y = yaw;
      w.body.position.y = bob - crouch;
      w.legL.rotation.x = stride * sideSign;
      w.legR.rotation.x = -stride * sideSign;
      w.torso.rotation.x = crouch * 1.4 + (tileVisible ? -0.06 : 0.04);
      w.head.rotation.x = tileVisible ? -0.12 : 0.05;
      w.armL.rotation.x = armLift - stride * 0.4 * (1 - (tileVisible ? 1 : 0));
      w.armR.rotation.x = armLift + stride * 0.4 * (1 - (tileVisible ? 1 : 0));
    };
    applyPairMember(wLeft, -1, dirYawL);
    applyPairMember(wRight, 1, dirYawR);
  }

  function updateHeavyTurretTeam(wFront, wBack, rig, shelfTurret, u, elapsedTime) {
    // 2 constructores cargando una TORRETA PESADA en parihuela desde la tarima (x=-6.2, z=+3.4)
    // hasta la gran estantería de torretas (x=-5.7, z=-3.0) y colocándola en el estante medio!
    const pStart = new THREE.Vector3(-6.2, 0, 3.0);
    const pShelf = new THREE.Vector3(-5.7, 0, -2.8);
    let center = pStart.clone();
    let yaw = Math.PI; // Caminando hacia -Z
    let walking = 0;
    let crouch = 0;
    let carrying = false;
    let rigY = 0.72;

    if (u < 0.14) {
      const k = smoothstep(0.0, 0.14, u);
      crouch = (1 - k) * 0.22;
      carrying = u > 0.05;
      rigY = THREE.MathUtils.lerp(0.45, 0.78, k);
    } else if (u < 0.48) {
      const k = smoothstep(0.14, 0.48, u);
      center.lerpVectors(pStart, pShelf, k);
      walking = 1;
      carrying = true;
      rigY = 0.78 + Math.abs(Math.sin(elapsedTime * 8.0)) * 0.04;
    } else if (u < 0.66) {
      const k = smoothstep(0.48, 0.66, u);
      center.copy(pShelf);
      carrying = k < 0.88;
      // Suben juntos la torreta hasta la altura del estante medio (y = 1.60m)!
      rigY = THREE.MathUtils.lerp(0.78, 1.56, k);
    } else if (u < 0.74) {
      center.copy(pShelf);
      yaw = lerpAngle(Math.PI, 0, smoothstep(0.66, 0.74, u));
      carrying = false;
    } else {
      const k = smoothstep(0.74, 1.0, u);
      center.lerpVectors(pShelf, pStart, k);
      yaw = 0;
      walking = 1;
      carrying = false;
    }

    shelfTurret.visible = u >= 0.62 || u < 0.06;
    rig.visible = carrying;
    rig.position.set(center.x, rigY, center.z);
    rig.rotation.y = yaw;

    const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const stride = Math.sin(elapsedTime * 8.0) * 0.55 * walking;
    const bob = Math.abs(Math.sin(elapsedTime * 8.0)) * 0.035 * walking;
    const liftAngle = carrying ? THREE.MathUtils.lerp(-0.9, -2.2, smoothstep(0.48, 0.64, u)) : 0;

    // Constructor delantero (+1.1m adelante) y trasero (-1.1m atrás)
    const setMember = (w, offsetZ, isFront) => {
      w.root.position.set(center.x + fwd.x * offsetZ, 0, center.z + fwd.z * offsetZ);
      w.root.rotation.y = yaw;
      w.body.position.y = bob - crouch;
      w.legL.rotation.x = stride;
      w.legR.rotation.x = -stride;
      w.torso.rotation.x = crouch * 1.2 + (carrying ? -0.05 : 0.04);
      w.armL.rotation.x = carrying ? (isFront ? 0.55 + liftAngle * 0.45 : liftAngle) : -stride * 0.5;
      w.armR.rotation.x = carrying ? (isFront ? 0.55 + liftAngle * 0.45 : liftAngle) : stride * 0.5;
    };
    setMember(wFront, 1.05, true);
    setMember(wBack, -1.05, false);
  }

  let elapsed = 0;

  function update(dt) {
    elapsed += dt;

    // 1) Actualizar rutinas individuales (6 en Sala Izquierda + 3 en Sala Derecha)
    for (let i = 0; i < soloRoutines.length; i++) {
      const r = soloRoutines[i];
      const u = ((elapsed / r.dur) + r.phase) % 1.0;
      const p = sampleSmoothPose(r.keys, u);
      const w = r.w;

      w.root.position.set(p.x, 0, p.z);
      w.root.rotation.y = p.yaw;

      const stride = Math.sin(elapsed * 9.0 + i * 1.7) * 0.6 * p.walk;
      const bob = Math.abs(Math.sin(elapsed * 9.0 + i * 1.7)) * 0.036 * p.walk;
      w.body.position.y = bob - p.crouch;

      w.legL.rotation.x = stride;
      w.legR.rotation.x = -stride;

      const hammerSwing = p.hammer > 0.1 ? Math.sin(elapsed * 11.5 + i * 2.1) * 0.65 * p.hammer : 0;
      const valveSwing = i === 2 && u < 0.26 ? Math.sin(elapsed * 7.5) * 0.35 : 0;

      w.torso.rotation.x = p.torsoX + hammerSwing * 0.14;
      w.torso.rotation.y = p.torsoY;
      w.head.rotation.x = p.headX;
      w.head.rotation.y = p.headY;

      w.armL.rotation.x = p.armLX - stride * 0.5 * (1 - p.carryBlend) + valveSwing;
      w.armL.rotation.z = p.armLZ + p.carryBlend * 0.14;
      w.armR.rotation.x = p.armRX + stride * 0.5 * (1 - p.carryBlend) + hammerSwing - valveSwing;
      w.armR.rotation.z = p.armRZ - p.carryBlend * 0.14;

      if (w.carryObj) {
        const show = p.carry > 0.5;
        w.carryObj.visible = show;
        if (show) {
          w.carryObj.position.y = (2.2 + Math.max(0, -p.armLX - 1.3) * 3.1) * DV;
        }
      }
    }

    // 2) Chispas y válvula en Sala Izquierda
    const fSpark = Math.max(0, Math.sin(elapsed * 11.5 + 4 * 2.1));
    leftStations.forgeSparks.scale.setScalar(fSpark > 0.62 ? 0.55 + fSpark * 0.9 : 0.001);
    leftStations.forgeSparks.rotation.y = elapsed * 4.5;

    const tSpark = Math.max(0, Math.sin(elapsed * 11.5));
    leftStations.tileSparks.scale.setScalar(tSpark > 0.62 ? 0.55 + tSpark * 0.85 : 0.001);
    leftStations.tileSparks.rotation.y = -elapsed * 4.0;

    const alchU = ((elapsed / soloRoutines[2].dur) + soloRoutines[2].phase) % 1.0;
    if (alchU < 0.26) leftStations.valveWheel.rotation.z += dt * 3.8;

    // 3) Sala Derecha: estante alto sincronizado con el TurretHighStocker
    const highU = ((elapsed / soloRoutines[6].dur) + soloRoutines[6].phase) % 1.0;
    rightStations.placedHighTurret.visible = highU >= 0.62 || highU < 0.08;

    // 4) Sala Derecha: Equipo de 2 constructores cargando la TORRETA PESADA a la estantería!
    const teamU = (elapsed / 9.4) % 1.0;
    updateHeavyTurretTeam(wTeamT1, wTeamT2, sharedTurretRig, rightStations.placedHeavyTurret, teamU, elapsed);

    // 5) Sala Derecha: Pareja A y Pareja B cargando GRANDES TILES entre varios y APILÁNDOLOS uno encima de otro!
    const pairAU = (elapsed / 9.2) % 1.0;
    updateCoordinatedTilePair(wTileA_L, wTileA_R, carriedTileA, rightStations.stackATiles, 2.9, pairAU, elapsed);

    const pairBU = ((elapsed / 9.2) + 0.48) % 1.0;
    updateCoordinatedTilePair(wTileB_L, wTileB_R, carriedTileB, rightStations.stackBTiles, 7.4, pairBU, elapsed + 4.4);
  }

  return { group: root, update };
}
