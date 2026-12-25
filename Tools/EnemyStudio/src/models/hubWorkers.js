import * as THREE from 'three';
import { enableShadows, makeGlowMaterial } from '../enemies/animHelpers.js';
import { POSES, createCrewSim, createRoom, plantFeet } from './hubCrew.js';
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
  '#e8f0ff', // 22: Stun, blanco eléctrico
  '#282e3b', // 23: Obsidiana / yunque / base torreta
  '#ece2c8', // 24: Pergamino / tablilla
  '#ff8a24', // 25: Brasa forja
  '#7bc043', // 26: Anti-heal verde
];

export const W = {
  SKIN: 0, SKIN_D: 1, EYE: 2,
  BEARD_R: 3, BEARD_B: 4, BEARD_G: 5,
  HELM_Y: 6, HELM_R: 7, HELM_B: 8, HELM_G: 9, HELM_P: 10,
  APRON_D: 11, APRON_L: 12, TUNIC: 13,
  STEEL: 14, GOLD: 15, WOOD: 16, WOOD_D: 17,
  T_GRASS: 18, T_ROAD: 19, T_DPS: 20, T_SLOW: 21, T_STUN: 22,
  DARK: 23, PAPER: 24, EMBER: 25, T_CURSE: 26,
};

let sharedWorkerMat = null;
export function getWorkerMat() {
  if (!sharedWorkerMat) {
    sharedWorkerMat = createVoxelPaletteMaterial('Mat_HubWorkersVoxel', WORKER_PALETTE, {
      kinds: `skin skin - fur fur fur metal metal metal metal metal leather leather cloth metal metal wood wood
        - - glow glow glow metal - glow glow`,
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
  const raw = THREE.MathUtils.clamp((u - k0.t) / span, 0, 1);
  const f = k1.lin ? raw : smoothstep(0, 1, raw); // Los tramos caminando van a velocidad constante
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

/**
 * Arma una rutina en bucle a partir de paradas, en segundos reales.
 * - Cada parada tiene { x, z, yaw, poses: [{ d, ...pose }], via: [[x, z], ...] }.
 * - Entre paradas el constructor gira hacia donde va, camina a velocidad constante y pasa por `via`
 *   para rodear muebles y otros constructores.
 * - `mark` en una pose guarda su momento (0..1) para sincronizar piezas, chispas o lanzamientos.
 */
function makeRoute(stops, { speed = 1.5, phase = 0 } = {}) {
  const keys = [];
  const marks = {};
  let t = 0;
  const push = (d, k) => {
    t += d;
    keys.push({ ...k, t });
    if (k.mark) marks[k.mark] = t;
  };
  stops.forEach((s, i) => {
    const next = stops[(i + 1) % stops.length];
    s.poses.forEach((p, j) => push(i === 0 && j === 0 ? 0 : p.d, { ...p, x: s.x, z: s.z, yaw: p.yaw ?? s.yaw }));
    const last = s.poses[s.poses.length - 1];
    const walkPose = last.carry
      ? { carry: 1, armLX: -1.3, armRX: -1.3, torsoX: -0.05 }
      : { carry: 0, armLX: s.armsWalk ?? 0, armRX: 0, torsoX: 0.05 };
    const pts = [[s.x, s.z], ...(s.via || []), [next.x, next.z]];
    for (let k = 0; k < pts.length - 1; k++) {
      const dx = pts[k + 1][0] - pts[k][0];
      const dz = pts[k + 1][1] - pts[k][1];
      const yaw = Math.atan2(dx, dz);
      push(k === 0 ? 0.4 : 0.16, { ...walkPose, x: pts[k][0], z: pts[k][1], yaw, walk: 1, lin: k > 0 });
      push(Math.hypot(dx, dz) / speed, { ...walkPose, x: pts[k + 1][0], z: pts[k + 1][1], yaw, walk: 1, lin: true });
    }
  });
  push(0.4, { ...stops[0].poses[0], x: stops[0].x, z: stops[0].z, yaw: stops[0].poses[0].yaw ?? stops[0].yaw, mark: undefined });
  for (const k of keys) k.t /= t;
  for (const m of Object.keys(marks)) marks[m] /= t;
  return { dur: t, phase, keys, marks };
}

// ============================================================================
// CONSTRUCTOR ENANO ARTICULADO VOXEL
// ============================================================================
export function createVoxelBuilder({
  name,
  helmet = W.HELM_Y,
  beard = W.BEARD_R,
  tunic = W.TUNIC,
  rightTool = 'none',
  leftTool = 'none',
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
    leg.add(g.buildMesh(`${lname}_Mesh`, material, DV, [0.5, 0, 0.5], colorCount, {
      relief: (d) => d.fillBox(-3, -6, -3, 4, -6, 4, W.APRON_L).fillBox(0, -9, 6, 1, -8, 6, W.STEEL),
    }));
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
  torso.add(tg.buildMesh('TorsoMesh', material, DV, [0.5, 0, 0.5], colorCount, {
    relief: (d) => d
      // Hebilla hueca, bolsa con herramientas, rollo sobre la mochila y costuras del delantal
      .fillBox(-1, 2, 7, 2, 3, 7, W.WOOD_D)
      .mir(8, 0, -3, 9, 4, 1, W.APRON_L).fillBox(9, 5, -2, 9, 7, -1, W.STEEL)
      .fillBox(-6, 12, -8, 7, 14, -6, W.PAPER).mir(4, 12, -9, 5, 14, -6, W.APRON_D)
      .paint(-4, 9, 5, 5, 9, 5, W.APRON_D).mir(3, 10, 6, 4, 11, 6, W.GOLD),
  }));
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
  head.add(hg.buildMesh('HeadMesh', material, DV, [0.5, 0, 0.5], colorCount, {
    relief(d) {
      // Barba en punta con trenzas, bigote y cejas
      d.clearBox(4, -8, 4, 5, -6, 7).clearBox(-4, -8, 4, -3, -6, 7);
      d.fillBox(-1, -10, 5, 2, -9, 7, beard).mir(5, -7, 6, 6, -5, 7, beard).mir(5, -5, 8, 6, -5, 8, W.GOLD);
      d.mir(2, 1, 8, 6, 2, 8, beard).mir(7, 0, 8, 7, 1, 8, beard);
      d.mir(3, 8, 6, 6, 8, 7, beard);
      // Casco con ribete, cresta y remaches
      d.mir(10, 8, -6, 10, 8, 7, W.STEEL).fillBox(-9, 8, -7, 10, 8, -7, W.STEEL).mir(4, 8, 8, 10, 8, 8, W.STEEL);
      d.fillBox(0, 16, -5, 1, 17, 6, W.GOLD);
      for (const z of [-4, 0, 4]) d.mir(10, 10, z, 10, 10, z, W.GOLD);
    },
  }));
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
    } else if (tool === 'tongs') {
      ag.fillBox(0, -6, 1, 0, -6, 7, W.DARK).fillBox(1, -6, 2, 1, -6, 7, W.STEEL).set(0, -6, 3, W.GOLD);
    } else if (tool === 'shovel') {
      // Cuelga hacia abajo: con el brazo adelante apunta al piso
      ag.fillBox(0, -11, 1, 0, -1, 1, W.WOOD).fillBox(-1, -1, 1, 1, -1, 1, W.WOOD_D).fillBox(-1, -15, 1, 1, -12, 1, W.STEEL).set(0, -16, 1, W.STEEL);
    } else if (tool === 'cloth') {
      ag.fillBox(-1, -8, 0, 1, -7, 1, W.PAPER);
    }
    arm.add(ag.buildMesh(`${aname}_Mesh`, material, DV, [0.5, 0, 0.5], colorCount, {
      // Hombrera con reborde y puño de cuero
      relief: (d) => d.fillBox(-3, -2, -3, 4, -2, 4, W.STEEL).fillBox(-3, -9, -3, 4, -8, 4, W.APRON_D),
    }));
    return arm;
  };
  const armL = makeArm('Arm_L', -4.2, leftTool);
  const armR = makeArm('Arm_R', 4.2, rightTool);
  torso.add(armL, armR);

  return { root, body, torso, head, armL, armR, legL, legR };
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
 * Tile de 0.92 m que se carga entre dos y se apila
 */
function buildStackableTileVoxel(kind = 'slow') {
  const { material, colorCount } = getWorkerMat();
  const g = new VoxelGrid();
  const vox = 0.092; // 0.92 m de lado: entra en los tubos con aire alrededor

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
  if (kind === 'stun') { g.set(-4, 3, 3, roadColor); g.set(3, 3, -4, roadColor); }

  return g.buildMesh(`StackTile_${kind}`, material, vox, [0, 0, 0], colorCount);
}

// ============================================================================
// PIEZAS QUE VIAJAN POR LAS SALAS
// Cada una se crea una vez y pasa de mano en mano. half = medio fondo, height = alto.
// ============================================================================
const TILE_H = 0.28; // paso de apilado
const TILE_KINDS = ['basic', 'dps', 'slow', 'stun', 'curse'];
const TURRET_KINDS = ['basic', 'fire', 'tesla', 'sniper', 'mortar', 'purifier'];

function createPieces(root) {
  const { material, colorCount } = getWorkerMat();
  const ember = makeGlowMaterial('Mat_HotCasting', 0xff7a24, 0xff3c00, 1.6);
  const pools = {};
  const builders = {
    tile: (kind) => buildStackableTileVoxel(kind),
    turret: (kind) => buildDisplayTurretVoxel(kind, 0.078),
    // Losa en bruto: la misma medida que el tile, con las esquinas rotas
    slab() {
      const g = new VoxelGrid().fillBox(-5, 0, -5, 4, 2, 4, W.T_ROAD).fillBox(-5, 0, -5, 4, 0, 4, W.DARK);
      g.clearBox(-5, 1, -5, -4, 2, -4).clearBox(3, 2, 2, 4, 2, 4).clearBox(-5, 2, 3, -4, 2, 4);
      g.fillBox(-2, 3, -1, 0, 3, 1, W.T_ROAD).set(2, 3, -3, W.DARK);
      return g.buildMesh('StoneSlab', material, 0.092, [0, 0, 0], colorCount);
    },
    // Base de torreta recién fundida: sale del horno al rojo
    casting() {
      const group = new THREE.Group();
      const g = new VoxelGrid().fillBox(-3, 0, -3, 3, 1, 3, W.DARK).fillBox(-2, 2, -2, 2, 3, 2, W.T_ROAD);
      group.add(g.buildMesh('CastingBase', material, 0.078, [0.5, 0, 0.5], colorCount));
      const hot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.34), ember);
      hot.position.y = 0.33;
      group.add(hot);
      return group;
    },
    gears() {
      const g = new VoxelGrid().fillBox(-3, 0, -2, 3, 2, 2, W.WOOD).clearBox(-2, 1, -1, 2, 2, 1);
      g.fillBox(-2, 1, -1, 0, 3, 0, W.STEEL).fillBox(1, 1, 0, 2, 3, 1, W.GOLD).set(-1, 2, -1, W.GOLD);
      return g.buildMesh('GearBox', material, 0.06, [0.5, 0, 0.5], colorCount);
    },
    flask() {
      const group = new THREE.Group();
      const shell = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.24),
        new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.32, roughness: 0.1, depthWrite: false }));
      shell.position.y = 0.15;
      const fill = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.25, 0.19).translate(0, 0.125, 0), makeGlowMaterial('Mat_WorkerFlask', 0x5ce8ff, 0x1688ff, 2.2));
      fill.position.y = 0.025;
      const cap = new VoxelGrid().fillBox(0, 0, 0, 1, 0, 1, W.GOLD).buildMesh('EssenceCap', material, 0.07, [1, 0, 1], colorCount);
      cap.position.y = 0.3;
      group.add(shell, fill, cap);
      group.userData.fill = fill;
      return group;
    },
  };
  const size = { tile: [0.46, 0.3], slab: [0.46, 0.3], turret: [0.28, 0.92], casting: [0.28, 0.36], gears: [0.18, 0.24], flask: [0.12, 0.37] };

  return {
    make(type, kind, pos) {
      const id = `${type}:${kind || ''}`;
      let item = (pools[id] ||= []).pop();
      if (!item) {
        item = builders[type](kind);
        const [half, height] = size[type];
        Object.assign(item.userData, { type, id, half, height, turns: type === 'turret' });
        enableShadows(item);
        root.add(item);
      }
      item.visible = true;
      item.scale.setScalar(1);
      item.rotation.set(0, 0, 0);
      item.position.copy(pos);
      return item;
    },
    recycle(item) {
      item.visible = false;
      pools[item.userData.id].push(item);
    },
  };
}

function buildSparks(material, spots, size) {
  const group = new THREE.Group();
  for (const [x, y, z] of spots) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), material);
    s.position.set(x, y, z);
    group.add(s);
  }
  return group;
}

// ============================================================================
// SALA IZQUIERDA (PROGRESSION): TALLER
//   Tiles:    cantera -> banco de tallado -> cinta
//   Torretas: horno + caja de engranajes + frasco de esencia -> banco de montaje -> cinta
// ============================================================================
function buildLeftHallStations() {
  const { material, colorCount } = getWorkerMat();
  const group = new THREE.Group();
  group.name = 'LeftHall_Stations';
  const g = new VoxelGrid();

  // Banco de tallado (x -5.6..-2.6, z 0.5..2.2, tapa a 0.64: a la cintura)
  g.fillBox(-34, 0, 4, -32, 2, 12, W.WOOD_D);
  g.fillBox(-20, 0, 4, -18, 2, 12, W.WOOD_D);
  g.fillBox(-35, 3, 3, -17, 3, 13, W.WOOD);

  // Piedra de reserva, en el rincón del fondo
  g.fillBox(-68, 0, -34, -58, 3, -24, W.DARK);
  g.fillBox(-66, 4, -32, -60, 6, -26, W.T_ROAD);

  // Atril de planos
  g.fillBox(-2, 0, -6, 2, 5, -3, W.WOOD_D);
  g.fillBox(-4, 6, -7, 4, 6, -2, W.WOOD);
  g.fillBox(-3, 7, -6, 3, 7, -3, W.PAPER);

  // Horno con boca ardiente: de adentro salen las bases fundidas
  g.fillBox(40, 0, -28, 52, 16, -16, W.DARK);
  g.clearBox(43, 2, -22, 49, 8, -16);
  g.fillBox(43, 2, -23, 49, 8, -23, W.EMBER);
  g.fillBox(43, 2, -22, 49, 2, -17, W.T_DPS);

  // Banco de montaje de torretas (x 3.2..5.9, z 0..1.8, tapa a 0.64)
  g.fillBox(21, 0, 1, 23, 2, 9, W.DARK);
  g.fillBox(33, 0, 1, 35, 2, 9, W.DARK);
  g.fillBox(20, 3, 0, 36, 3, 10, W.WOOD_D);

  // Cajón de engranajes abierto, lleno hasta arriba
  g.fillBox(21, 0, -30, 29, 3, -24, W.WOOD).clearBox(22, 2, -29, 28, 3, -25);
  for (let x = 22; x <= 28; x++) for (let z = -29; z <= -25; z++) g.set(x, 2, z, (x * 3 + z) % 4 === 0 ? W.GOLD : W.STEEL);

  // Pie donde se llena el frasco, con la canilla del tanque central encima
  g.fillBox(2, 0, -37, 5, 3, -34, W.DARK).fillBox(2, 4, -37, 5, 4, -34, W.GOLD);
  g.fillBox(3, 9, -39, 4, 9, -35, W.STEEL).fillBox(3, 8, -36, 4, 8, -35, W.STEEL);
  g.fillBox(-2, 7, -39, -1, 7, -37, W.STEEL);
  group.add(g.buildMesh('LeftHallStationsMesh', material, PV, [0, 0, 0], colorCount));

  const valveWheel = new THREE.Group();
  valveWheel.position.set(-0.16, 1.2, -5.8);
  const vg = new VoxelGrid();
  vg.fillBox(-3, -3, 0, 3, 3, 0, W.GOLD);
  vg.clearBox(-1, -1, 0, 1, 1, 0);
  vg.set(0, 0, 0, W.WOOD_D);
  valveWheel.add(vg.buildMesh('LeftValveMesh', material, 0.07, [0.5, 0.5, 0.5], colorCount));
  group.add(valveWheel);

  // Chorro de esencia mientras la canilla está abierta
  const magicGlow = makeGlowMaterial('Mat_TileRuneGlowL', 0x55e8ff, 0x0099ff, 2.2);
  const stream = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.2, 0.09), magicGlow);
  stream.position.set(0.64, 1.2, -5.62);
  group.add(stream);

  const forgeSparks = buildSparks(makeGlowMaterial('Mat_ForgeSparksL', 0xffbb33, 0xff5500, 2.5),
    [[-0.28, 0.1, 0.2], [0.3, 0.2, -0.1], [0.02, 0.34, 0.26], [-0.2, 0.3, -0.2]], 0.08);
  const tileSparks = buildSparks(magicGlow, [[-0.3, 0.14, 0.2], [0.3, 0.22, -0.1], [0, 0.3, 0.3], [0.2, 0.18, 0.3]], 0.075);
  group.add(forgeSparks, tileSparks);
  return { group, forgeSparks, tileSparks, valveWheel, stream };
}

// ============================================================================
// SALA DERECHA (LOADOUT): DEPÓSITO
//   Torretas: cinta -> estantería -> pozo      Tiles: cinta -> pila -> pozo
// ============================================================================
const SHELF_X = [-8.3, -5.7, -3.1];
const STACK = { x: 6.2, z: -0.9, base: 0.16, max: 5 };

function buildRightHallStations() {
  const { material, colorCount } = getWorkerMat();
  const group = new THREE.Group();
  group.name = 'RightHall_Stations';
  const g = new VoxelGrid();

  // Estantería de 3 columnas x 3 pisos (x -9.6..-1.8, frente en z -3.7)
  g.fillBox(-60, 0, -36, -12, 25, -34, W.WOOD_D);
  for (const sx of [-60, -44, -28, -12]) g.fillBox(sx, 0, -36, sx + 1, 25, -24, W.WOOD);
  for (const sy of [0, 8, 16, 24]) {
    g.fillBox(-60, sy, -36, -11, sy + 1, -24, W.WOOD);
    g.fillBox(-60, sy, -24, -11, sy, -24, W.GOLD);
  }
  // Tarima con escalón al frente: subidos ahí llegan al piso del medio
  g.fillBox(-60, 0, -23, -11, 1, -16, W.WOOD_D);
  g.fillBox(-59, 1, -22, -12, 1, -17, W.WOOD);
  g.fillBox(-60, 0, -15, -11, 0, -13, W.WOOD);

  // Base de la pila de tiles, con las esquinas marcadas
  const [cx, cz] = [Math.round(STACK.x / PV), Math.round(STACK.z / PV)];
  g.fillBox(cx - 3, 0, cz - 3, cx + 2, 0, cz + 2, W.DARK);
  for (const [dx, dz] of [[-3, -3], [2, -3], [-3, 2], [2, 2]]) g.set(cx + dx, 0, cz + dz, W.GOLD);
  group.add(g.buildMesh('RightHallStationsMesh', material, PV, [0, 0, 0], colorCount));

  // Reserva del piso alto: queda fija, nadie llega sin escalera
  SHELF_X.forEach((x, i) => {
    const t = buildDisplayTurretVoxel(['mortar', 'fire', 'sniper'][i], 0.078);
    t.position.set(x, 2.88, -4.5);
    group.add(t);
  });
  // Reserva de tiles al fondo
  TILE_KINDS.forEach((k, i) => {
    const tile = buildStackableTileVoxel(k);
    tile.position.set(5.1, i * TILE_H, -6.0);
    tile.rotation.y = (i % 2) * 0.06;
    group.add(tile);
  });
  return { group };
}

// ============================================================================
// CONSTRUCTORES: 6 EN EL TALLER, 8 EN EL DEPÓSITO Y 4 OFICIALES EN LA SALA CENTRAL
// ============================================================================
export function createHubWorkersSystem({ leftOrigin, rightOrigin, conveyors }) {
  const root = new THREE.Group();
  root.name = 'Hub_All_Workers_System';
  const sim = createCrewSim();
  const pieces = createPieces(root);
  const left = buildLeftHallStations();
  left.group.position.copy(leftOrigin);
  const right = buildRightHallStations();
  right.group.position.copy(rightOrigin);
  root.add(left.group, right.group);

  // Todo lo que sigue está en coordenadas del mundo; L y R convierten desde las de cada sala
  const L = (x, y, z) => new THREE.Vector3(leftOrigin.x + x, leftOrigin.y + y, leftOrigin.z + z);
  const R = (x, y, z) => new THREE.Vector3(rightOrigin.x + x, rightOrigin.y + y, rightOrigin.z + z);
  const room = (o, solid, steps = []) => createRoom({
    x0: o.x - 11.8, x1: o.x + 11.8, z0: o.z - 8.1, z1: o.z + 8.8,
    solid: solid.map(([a, b, c, d]) => [o.x + a, o.x + b, o.z + c, o.z + d]),
    steps: steps.map(([a, b, c, d, h]) => [o.x + a, o.x + b, o.z + c, o.z + d, h]),
  });
  const shop = room(leftOrigin, [
    [-5.6, -2.56, 0.48, 2.24], // banco de tallado
    [-2.7, -0.7, -3.2, 1.9], // cinta y tubo de tiles
    [-12, -9.1, 0.7, 2.1], // cinta de la cantera
    [-10.9, -9.1, -5.5, -3.6], // piedra de reserva
    [-0.7, 0.8, -1.2, -0.1], // atril
    [3.2, 5.95, 0, 1.76], // banco de montaje
    [5.95, 10.3, -0.35, 1.75], // cinta y tubo de torretas
    [6.4, 8.48, -4.5, -2.4], // horno
    [3.36, 4.8, -4.8, -3.68], // engranajes
    [0.3, 1, -5.95, -5.25], // pie de la canilla
    [-3.8, 3.6, -8.2, -5.75], // tanques
  ]);
  const depot = room(rightOrigin, [
    [-9.6, -1.6, -5.8, -3.66], // estantería
    [-1.36, 1.36, 1.04, 3.76], // pozo
    [-11.4, -6.65, 3.5, 4.9], // cinta de torretas
    [8.55, 11.8, 3.7, 5.1], // cinta de tiles
    [5.65, 6.75, -1.45, -0.35], // pila
    [4.5, 5.7, -6.6, -5.4], // reserva de tiles
    [6.9, 10.9, -7.8, -6.7], // armero
  ], [[-9.6, -1.6, -3.68, -2.4, 0.32], [-9.6, -1.6, -2.4, -1.92, 0.16]]);

  const man = (where, at, x, z, yaw, look) => {
    const builder = createVoxelBuilder(look);
    root.add(builder.root);
    const p = at(x, 0, z);
    return new sim.Agent(where, builder, p.x, p.z, yaw);
  };
  const goTo = (a, at, x, z, yaw) => {
    const p = at(x, 0, z);
    return a.go(p.x, p.z, yaw);
  };
  const stepTo = (a, at, x, z) => {
    const p = at(x, 0, z);
    return a.step(p.x, p.z);
  };
  /** Llega a un mueble con la carga ya por encima del borde. `h` es la altura del mueble. */
  function* approach(a, at, x, z, yaw, h) {
    yield* goTo(a, at, x - Math.sin(yaw) * 0.6, z - Math.cos(yaw) * 0.6, yaw);
    yield* a.hoist(h + 0.06);
    yield* stepTo(a, at, x, z);
  }
  const NORTH = Math.PI;
  const SOUTH = 0;
  const EAST = Math.PI / 2;
  const WEST = -Math.PI / 2;
  const { tiles: tileLine, turrets: turretLine, quarry } = conveyors;
  const cycler = (list) => {
    let i = 0;
    return () => list[i++ % list.length];
  };

  // ==========================================================================
  // TALLER
  // ==========================================================================
  const BENCH_Y = 0.64;
  const nextTile = cycler(['slow', 'dps', 'basic', 'stun', 'curse']);
  const nextTurret = cycler(['fire', 'basic', 'tesla', 'mortar', 'purifier', 'sniper']);
  const carving = { slab: null, spark: 0 };
  const assembly = { casting: null, gears: null, turret: null, spark: 0 };
  const flask = pieces.make('flask', null, L(0.64, 0.8, -5.62));
  const essence = { full: 0, state: 'tap', pouring: false, valve: 0 }; // state: tap | carried | bench

  // Acarreador: losa de la cinta de la cantera -> punta del banco
  man(shop, L, -8.2, 1.4, WEST, { name: 'L_StoneHauler', helmet: W.HELM_Y, beard: W.BEARD_B, tunic: W.APRON_L }).run(function* (a) {
    for (;;) {
      yield* goTo(a, L, -8.65, 1.4, WEST);
      yield* a.until(() => quarry.ready() && !carving.slab);
      const slab = quarry.front();
      yield* a.take(slab, quarry.take);
      yield* stepTo(a, L, -8.1, 1.4);
      yield* approach(a, L, -6.1, 1.36, EAST, BENCH_Y);
      yield* a.put(L(-5.05, BENCH_Y, 1.36), { yaw: 0 });
      carving.slab = slab;
    }
  });

  // Escultor: acerca la losa, la talla hasta que es un tile y lo empuja a la cinta
  man(shop, L, -4.2, 2.95, NORTH, { name: 'L_TileSculptor', helmet: W.HELM_Y, beard: W.BEARD_R, tunic: W.TUNIC, rightTool: 'hammer', leftTool: 'chisel' }).run(function* (a) {
    for (;;) {
      yield* a.until(() => carving.slab);
      const { slab } = carving;
      yield* stepTo(a, L, -4.8, 2.7);
      a.goal = POSES.push;
      sim.move(slab, L(-4.1, BENCH_Y, 1.66), 0.9);
      yield* stepTo(a, L, -4.1, 2.7);
      yield* a.wait(0.3);
      a.goal = POSES.work;
      carving.spark = 1;
      yield* a.wait(4.2);
      // Se descubre de a poco debajo de la losa, tapado por las chispas
      const tile = pieces.make('tile', nextTile(), slab.position);
      tile.scale.y = 0.9;
      for (let t = 0; t < 1; t += sim.dt / 1.6) {
        slab.scale.set(1 - t * 0.06, 1 - t * 0.5, 1 - t * 0.06);
        yield;
      }
      tile.scale.y = 1;
      pieces.recycle(slab);
      yield* a.wait(1.2);
      carving.spark = 0;
      carving.slab = null;
      yield* a.act(POSES.write, 0.8);
      yield* a.until(() => tileLine.canEnter());
      a.goal = POSES.push;
      const slide = sim.move(tile, L(-1.7, 0.65, 1.3), 1.5, { over: leftOrigin.y + 0.8 });
      yield* stepTo(a, L, -3.0, 2.7);
      while (!slide.done) yield;
      tileLine.enter(tile);
      a.goal = POSES.idle;
      yield* stepTo(a, L, -4.2, 2.95);
    }
  });

  // Alquimista: llena el frasco en la canilla, lo lleva al banco, espera a que lo usen y vuelve con el vacío
  man(shop, L, 0.2, -4.8, NORTH, { name: 'L_Alchemist', helmet: W.HELM_B, beard: W.BEARD_G, tunic: W.TUNIC }).run(function* (a) {
    for (;;) {
      a.goal = { ...POSES.reach, torso: 0.1 };
      essence.valve = 1;
      yield* a.wait(0.5);
      essence.pouring = true;
      while (essence.full < 1) {
        essence.full = Math.min(1, essence.full + sim.dt / 2.6);
        yield;
      }
      essence.pouring = false;
      yield* a.wait(0.4);
      essence.valve = 0;
      yield* goTo(a, L, 0.64, -4.85, NORTH);
      yield* a.take(flask);
      yield* approach(a, L, 2.82, 0.6, EAST, BENCH_Y);
      yield* a.until(() => assembly.turret === null);
      yield* a.put(L(3.55, BENCH_Y, 0.6), { yaw: 0 });
      essence.state = 'bench';
      yield* a.until(() => essence.full <= 0, POSES.look);
      yield* a.wait(0.4);
      yield* a.take(flask);
      essence.state = 'tap';
      yield* goTo(a, L, 0.64, -4.85, NORTH);
      yield* a.put(L(0.64, 0.8, -5.62), { yaw: 0 });
      yield* goTo(a, L, 0.1, -4.85, NORTH);
    }
  });

  // Técnico: base fundida del horno y engranajes del cajón, los dos al lado norte del banco
  man(shop, L, 7.4, -1.9, NORTH, { name: 'L_GearTech', helmet: W.HELM_P, beard: W.BEARD_R, tunic: W.TUNIC }).run(function* (a) {
    a.speed = 1.55;
    for (;;) {
      yield* goTo(a, L, 7.44, -1.8, NORTH);
      const casting = pieces.make('casting', null, L(7.44, 0.48, -3.0));
      yield* a.take(casting);
      yield* goTo(a, L, 4.6, -1.1, SOUTH);
      yield* a.until(() => !assembly.casting && !assembly.turret);
      yield* approach(a, L, 4.6, -0.42, SOUTH, BENCH_Y);
      yield* a.put(L(4.6, BENCH_Y, 0.95), { yaw: 0 });
      assembly.casting = casting;
      yield* goTo(a, L, 4.1, -3.25, NORTH);
      const gears = pieces.make('gears', null, L(4.1, 0.48, -4.2));
      yield* a.take(gears, null, leftOrigin.y + 0.7);
      yield* approach(a, L, 5.4, -0.42, SOUTH, BENCH_Y);
      yield* a.put(L(5.4, BENCH_Y, 0.55), { yaw: 0 });
      assembly.gears = gears;
    }
  });

  // Herrero: con base, engranajes y esencia arma la torreta, y la empuja a la cinta
  man(shop, L, 4.6, 2.5, NORTH, { name: 'L_TurretSmith', helmet: W.HELM_R, beard: W.BEARD_B, tunic: W.APRON_D, rightTool: 'hammer', leftTool: 'wrench' }).run(function* (a) {
    for (;;) {
      yield* a.until(() => assembly.casting && assembly.gears && essence.state === 'bench');
      const { casting, gears } = assembly;
      const kind = nextTurret();
      yield* stepTo(a, L, 4.6, 2.2);
      // Los engranajes van adentro de la base
      a.goal = POSES.reach;
      const inside = sim.move(gears, L(4.6, BENCH_Y + 0.14, 0.95), 0.7, { over: L(0, BENCH_Y + 0.42, 0).y });
      while (!inside.done) yield;
      const turret = pieces.make('turret', kind, L(4.6, BENCH_Y, 0.95));
      assembly.turret = turret;
      const parts = [gears, casting];
      a.goal = POSES.work;
      assembly.spark = 1;
      // Crece desde la base martillazo a martillazo mientras el frasco se vacía en ella
      for (let t = 0; t < 1; t += sim.dt / 5) {
        const k = Math.floor(t * 9) / 9;
        turret.scale.y = 0.36 + 0.64 * k;
        essence.full = Math.max(0, 1 - t * 1.25);
        // Una sola vez: una pieza reciclada puede estar ya en otras manos
        if (t > 0.2 && parts.length) parts.splice(0).forEach(pieces.recycle);
        yield;
      }
      turret.scale.y = 1;
      essence.full = 0;
      assembly.spark = 0;
      yield* a.act(POSES.write, 0.7);
      yield* a.until(() => turretLine.canEnter());
      a.goal = POSES.push;
      const slide = sim.move(turret, L(6.55, 0.65, 0.7), 1.6);
      yield* stepTo(a, L, 5.7, 2.3);
      while (!slide.done) yield;
      turretLine.enter(turret);
      Object.assign(assembly, { casting: null, gears: null, turret: null });
      a.goal = POSES.idle;
      yield* stepTo(a, L, 4.6, 2.5);
    }
  });

  /** Quien supervisa: se queda en su puesto y mira, en orden, los puntos que controla. */
  const watcher = (spots) => function* (a) {
    for (;;) {
      for (const [yaw, pose, t] of spots) {
        yield* a.turn(yaw);
        yield* a.act(pose, t);
      }
    }
  };
  // Maestro: lee el plano y mira a cada banco
  man(shop, L, 0.05, 0.4, NORTH, { name: 'L_Master', helmet: W.HELM_G, beard: W.BEARD_G, tunic: W.TUNIC, rightTool: 'quill', leftTool: 'clipboard' })
    .run(watcher([[NORTH, POSES.write, 3], [-1.3, POSES.look, 1.8], [NORTH, POSES.write, 2.4], [1.35, POSES.look, 1.8]]));

  // ==========================================================================
  // DEPÓSITO
  // ==========================================================================
  // Turnos: la tarima de la estantería y la pila de tiles las usa uno por vez
  const lock = () => ({ by: null });
  const shelfTurn = lock();
  const stackTurn = lock();
  function* enter(a, turn) {
    yield* a.until(() => !turn.by);
    turn.by = a;
  }

  const slots = [0, 1].flatMap((row) => SHELF_X.map((x) => ({ x, y: row ? 1.6 : 0.32, item: null, since: 0 })));
  const slotPos = (s) => R(s.x, s.y, -4.4);
  ['basic', 'fire', 'sniper', 'purifier'].forEach((kind, i) => {
    const s = slots[[0, 2, 3, 4][i]];
    s.item = pieces.make('turret', kind, slotPos(s));
    s.since = i - 9;
  });

  // Reponedor: torreta de la cinta -> primer casillero libre
  man(depot, R, -5.7, 3, WEST, { name: 'R_TurretStocker', helmet: W.HELM_P, beard: W.BEARD_G, tunic: W.TUNIC }).run(function* (a) {
    for (;;) {
      yield* goTo(a, R, -6.2, 4.2, WEST);
      yield* a.until(() => turretLine.ready() && slots.some((s) => !s.item));
      const turret = turretLine.front();
      yield* a.take(turret, turretLine.take);
      yield* goTo(a, R, -5.7, -1.4, NORTH);
      yield* enter(a, shelfTurn);
      const slot = slots.find((s) => !s.item);
      yield* goTo(a, R, slot.x, -2.8, NORTH);
      yield* a.put(slotPos(slot), { yaw: 0 });
      slot.item = turret;
      slot.since = sim.now;
      yield* goTo(a, R, -6.6, -1.4);
      shelfTurn.by = null;
    }
  });

  // Despachador: la torreta que lleva más tiempo guardada -> pozo
  man(depot, R, -2.4, 2.4, EAST, { name: 'R_ChuteTurretDropper', helmet: W.HELM_R, beard: W.BEARD_R, tunic: W.APRON_D }).run(function* (a) {
    for (;;) {
      yield* goTo(a, R, -3.1, -1.4, NORTH);
      yield* a.until(() => slots.filter((s) => s.item).length > 3 && !shelfTurn.by);
      shelfTurn.by = a;
      const slot = slots.filter((s) => s.item).sort((p, q) => p.since - q.since)[0];
      yield* goTo(a, R, slot.x, -2.8, NORTH);
      const turret = slot.item;
      yield* a.take(turret);
      slot.item = null;
      yield* stepTo(a, R, slot.x, -2.2);
      yield* goTo(a, R, -3.1, -1.4);
      shelfTurn.by = null;
      yield* approach(a, R, -2.0, 2.4, EAST, 1.06);
      yield* throwIn(a);
    }
  });

  /** Levanta la pieza por encima del brocal y la suelta al pozo. */
  function* throwIn(a) {
    yield* a.hoist(1.12);
    yield* a.wait(0.2);
    const { item } = a;
    a.item = null;
    a.goal = POSES.push;
    conveyors.drop(item, pieces.recycle);
    a.liftGoal = 0.5;
    yield* a.act({ ...POSES.reach, head: 0.45 }, 0.9);
    a.goal = POSES.idle;
  }

  // Inspector: controla cada torreta que llega
  man(depot, R, -7.7, 5.75, NORTH, { name: 'R_TurretInspector', helmet: W.HELM_B, beard: W.BEARD_G, tunic: W.TUNIC, rightTool: 'quill', leftTool: 'clipboard' }).run(function* (a) {
    for (;;) {
      yield* a.until(() => turretLine.ready(), POSES.look);
      yield* a.act(POSES.write, 2.6);
      yield* a.until(() => !turretLine.ready(), POSES.look);
    }
  });

  const pile = ['basic', 'dps', 'slow'].map((kind, i) => pieces.make('tile', kind, R(STACK.x, STACK.base + i * TILE_H, STACK.z)));
  const pair = (x, z, one, two) => {
    const builders = [createVoxelBuilder(one), createVoxelBuilder(two)];
    root.add(builders[0].root, builders[1].root);
    const p = R(x, 0, z);
    return new sim.Pair(depot, builders, p.x, p.z);
  };
  // Pareja A: tile de la cinta -> pila
  pair(7.4, 3, { name: 'R_TilePairA_1', helmet: W.HELM_G, beard: W.BEARD_R, tunic: W.TUNIC },
    { name: 'R_TilePairA_2', helmet: W.HELM_Y, beard: W.BEARD_B, tunic: W.TUNIC }).run(function* (a) {
    for (;;) {
      yield* goTo(a, R, 7.75, 4.4, 0);
      yield* a.until(() => tileLine.ready() && pile.length < STACK.max);
      yield* stepTo(a, R, 9.0, 4.4);
      const tile = tileLine.front();
      yield* a.take(tile, tileLine.take);
      yield* stepTo(a, R, 7.75, 4.4);
      yield* a.hoist(0.55);
      yield* goTo(a, R, 7.75, STACK.z, 0);
      yield* enter(a, stackTurn);
      const y = STACK.base + pile.length * TILE_H;
      yield* a.hoist(Math.max(0.55, y + 0.06));
      yield* stepTo(a, R, STACK.x, STACK.z);
      yield* a.put(R(STACK.x, y, STACK.z), { yaw: 0, dur: 0.5 });
      pile.push(tile);
      yield* stepTo(a, R, 7.75, STACK.z);
      stackTurn.by = null;
    }
  });

  // Pareja B: tile de arriba de la pila -> pozo
  pair(3.4, 1.6, { name: 'R_TilePairB_1', helmet: W.HELM_Y, beard: W.BEARD_G, tunic: W.APRON_L },
    { name: 'R_TilePairB_2', helmet: W.HELM_R, beard: W.BEARD_R, tunic: W.APRON_L }).run(function* (a) {
    for (;;) {
      yield* goTo(a, R, 4.6, STACK.z, 0);
      yield* a.until(() => pile.length > 2 && !stackTurn.by);
      stackTurn.by = a;
      yield* stepTo(a, R, STACK.x, STACK.z);
      const tile = pile.pop();
      yield* a.take(tile);
      yield* stepTo(a, R, 4.6, STACK.z);
      stackTurn.by = null;
      yield* a.hoist(0.55);
      yield* goTo(a, R, 2.05, 2.4, 0);
      yield* throwIn(a);
    }
  });

  // Capataz: detrás de la pila, sigue la entrada y la salida
  man(depot, R, 6.2, -3.6, SOUTH, { name: 'R_TileForeman', helmet: W.HELM_G, beard: W.BEARD_G, tunic: W.TUNIC, rightTool: 'quill', leftTool: 'clipboard' })
    .run(watcher([[0.45, POSES.look, 2.2], [0, POSES.write, 2.4], [-0.7, POSES.look, 2.2]]));

  // ==========================================================================
  // SALA CENTRAL: 4 oficiales en las consolas
  // ==========================================================================
  const centerZone = new THREE.Group();
  centerZone.name = 'CenterHall_CommandOfficers';
  centerZone.position.set(0, 0.25, 0);
  root.add(centerZone);
  const wCmdLeft = createVoxelBuilder({ name: 'C_OfficerNormal', helmet: W.HELM_B, beard: W.BEARD_G, tunic: W.TUNIC, rightTool: 'quill', leftTool: 'clipboard' });
  const wCmdRight = createVoxelBuilder({ name: 'C_OfficerOther', helmet: W.HELM_R, beard: W.BEARD_R, tunic: W.APRON_D, rightTool: 'quill', leftTool: 'clipboard' });
  const wCmdBack = createVoxelBuilder({ name: 'C_TubeEngineer', helmet: W.HELM_Y, beard: W.BEARD_B, tunic: W.TUNIC, rightTool: 'wrench' });
  const wCmdGuard = createVoxelBuilder({ name: 'C_BridgeCaptain', helmet: W.HELM_G, beard: W.BEARD_G, tunic: W.TUNIC, leftTool: 'clipboard' });
  centerZone.add(wCmdLeft.root, wCmdRight.root, wCmdBack.root, wCmdGuard.root);
  const officers = [
    // 10 y 11) Oficiales de cada mundo: consola norte -> mesa holográfica -> consola sur, rodeando la mesa.
    // La mesa ocupa |x| 8.5..11.1 y la baranda está en 7.5, así que el paso libre es x = ±8.05.
    ...[[wCmdLeft, -1, 0.0], [wCmdRight, 1, 0.45]].map(([w, s, phase]) => ({
      w,
      ...makeRoute([
        {
          x: s * 9.6, z: -8.2, yaw: s * Math.PI / 2, via: [[s * 8.05, -9.6]], armsWalk: -0.8,
          poses: [
            { torsoX: 0.12, armLX: -1.0, armRX: -1.1 },
            { d: 1.6, torsoX: 0.16, headY: 0.25, armLX: -1.0, armRX: -1.3 },
          ],
        },
        {
          x: s * 8.05, z: -12.0, yaw: s * Math.PI / 2, via: [[s * 8.05, -14.4]], armsWalk: -0.8,
          poses: [
            { d: 0.4, torsoX: 0.10, headY: -0.2, armLX: -1.0, armRX: -1.25 },
            { d: 1.8, torsoX: 0.14, headY: 0.3, armLX: -1.0, armRX: -1.35 },
          ],
        },
        {
          x: s * 9.6, z: -15.6, yaw: s * Math.PI / 2, via: [[s * 8.05, -14.4], [s * 8.05, -9.6]], armsWalk: -0.8,
          poses: [
            { d: 0.4, torsoX: 0.12, armLX: -1.0, armRX: -1.1 },
            { d: 1.8, torsoX: 0.16, armLX: -1.0, armRX: -1.3 },
          ],
        },
      ], { speed: 1.25, phase }),
    })),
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
  ];
  function updateOfficers(elapsed) {
    officers.forEach((r, i) => {
      const { w } = r;
      const p = sampleSmoothPose(r.keys, (elapsed / r.dur + r.phase) % 1);
      const stride = Math.sin(elapsed * 9 + i * 1.7) * 0.6 * p.walk;
      w.root.position.set(p.x, 0, p.z);
      w.root.rotation.y = p.yaw;
      w.body.position.y = Math.abs(stride) * 0.06 - p.crouch;
      plantFeet(w, p.crouch);
      w.legL.rotation.x = stride;
      w.legR.rotation.x = -stride;
      w.torso.rotation.set(p.torsoX, p.torsoY, 0);
      w.head.rotation.set(p.headX, p.headY, 0);
      w.armL.rotation.x = p.armLX - stride * 0.25;
      w.armR.rotation.x = p.armRX + stride * 0.25;
    });
  }

  enableShadows(root);

  // La piedra sale de la cantera cada vez que hay lugar en la cinta
  function feedQuarry() {
    if (quarry.canEnter() && quarry.riders.length < 3) quarry.enter(pieces.make('slab', null, L(-12.4, 0.9, 1.4)));
  }

  const blink = (on, rate) => {
    const s = Math.sin(sim.now * rate);
    return on && s > 0.4 ? 0.55 + s * 0.8 : 0.001;
  };
  function step(dt) {
    feedQuarry();
    sim.step(dt);
    conveyors.update(dt);
  }
  function draw() {
    sim.draw();
    updateOfficers(sim.now);
    flask.userData.fill.scale.y = Math.max(0.001, essence.full);
    flask.userData.fill.visible = essence.full > 0.01;
    left.stream.visible = essence.pouring;
    left.valveWheel.rotation.z += essence.valve * sim.dt * 3.2;
    if (carving.spark && carving.slab) left.tileSparks.position.copy(carving.slab.position).sub(leftOrigin);
    left.tileSparks.scale.setScalar(blink(carving.spark, 11.5));
    if (assembly.turret) left.forgeSparks.position.copy(assembly.turret.position).sub(leftOrigin).setY(BENCH_Y + 0.3 + assembly.turret.scale.y * 0.4);
    left.forgeSparks.scale.setScalar(blink(assembly.spark, 11.5));
  }

  // Arranca con las salas ya en marcha: piezas en los tubos, en la pila y en la estantería
  for (let i = 0; i < 2400; i++) step(0.05);
  draw();

  return {
    group: root,
    sim,
    pieces: root,
    update(dt) {
      for (let rest = dt; rest > 1e-4; rest -= 0.05) step(Math.min(rest, 0.05));
      draw();
    },
  };
}
