import * as THREE from 'three';
import { enableShadows, makeGlowMaterial, positionTrack, rotationTrack, scaleTrack } from '../enemies/animHelpers.js';
import { VoxelGrid, createVoxelPaletteMaterial } from '../enemies/voxelBuilder.js';
import { TURRET_RELIEF } from './relief/turretRelief.js';
import {
  createTinyCrewMember,
  makeChannelerTracks,
  makeLoaderTracks,
  makeMechanicTracks,
  makeOperatorTracks,
  makeSpotterTracks,
  makeTurretLifecycleClips,
} from './turretCrew.js';

const V = 0.062; // Escala ligeramente más fina para bases arquitectónicas abiertas súper detalladas!

export const TURRET_PALETTE = [
  '#757f91', // 0: Piedra clara
  '#4d5564', // 1: Piedra media
  '#2c313d', // 2: Piedra oscura / basalto
  '#946438', // 3: Madera clara
  '#5a381d', // 4: Madera oscura
  '#becad8', // 5: Acero claro
  '#5d6878', // 6: Acero oscuro
  '#20242e', // 7: Hierro negro / obsidiana
  '#cf7e3a', // 8: Cobre / bronce
  '#e5b844', // 9: Oro
  '#3898e8', // 10: Azul Normal World
  '#e04d24', // 11: Naranja / fuego / carbón
  '#bd242e', // 12: Carmesí estandarte
  '#f0eee8', // 13: Mármol blanco (Purifier)
  '#823ac0', // 14: Violeta Rift
  '#32d882', // 15: Verde Reaper
];

export const TC = {
  STONE_L: 0, STONE: 1, STONE_D: 2,
  WOOD_L: 3, WOOD_D: 4,
  STEEL_L: 5, STEEL_D: 6, IRON: 7,
  COPPER: 8, GOLD: 9,
  BLUE: 10, FIRE: 11, RED: 12,
  MARBLE: 13, VIOLET: 14, GREEN: 15,
};

export function makeTurretMat(name) {
  return createVoxelPaletteMaterial(name, TURRET_PALETTE, {
    roughness: 0.78,
    metalness: 0.22,
    kinds: 'stone stone stone wood wood metal metal metal metal metal metal glow cloth leather glow glow',
    relief: TURRET_RELIEF[name],
    names: TC,
  });
}

/**
 * Base arquitectónica ABIERTA con 4 arcos, contrafuertes en esquina, cornisas,
 * barandas y cámara interior visible donde trabajan los enanos y mecanismos!
 */
export function buildOpenArchBase(g, mainColor, trimColor, accentColor, height = 10, openCenterRoof = false) {
  // Zócalo escalonado ancho apoyado en Y = 0
  g.fillBox(-8, 0, -8, 8, 0, 8, trimColor);
  g.clearSymX(8, 0, 8);
  g.clearSymX(8, 0, -8);
  g.fillBox(-7, 1, -7, 7, 1, 7, mainColor);

  // 4 pilares robustos de esquina con contrafuertes y remaches
  for (const sx of [-6, 6]) {
    for (const sz of [-6, 6]) {
      const ix = sx > 0 ? sx - 1 : sx;
      const iz = sz > 0 ? sz - 1 : sz;
      g.fillBox(ix, 2, iz, ix + 1, height - 1, iz + 1, trimColor);
      // Contrafuerte inferior exterior
      g.fillBox(sx + Math.sign(sx), 1, sz, sx + Math.sign(sx), 3, sz, trimColor);
      g.fillBox(sx, 1, sz + Math.sign(sz), sx, 3, sz + Math.sign(sz), trimColor);
      // Detalle de acento a media altura
      g.set(sx, Math.floor(height * 0.55), sz, accentColor);
    }
  }

  // Arcos superiores conectando los 4 pilares (dejan aberturas amplias para ver TODO el interior!)
  const archY = height - 2;
  g.fillBox(-6, archY, -6, 6, archY, -5, mainColor);
  g.fillBox(-6, archY, 5, 6, archY, 6, mainColor);
  g.fillBox(-6, archY, -6, -5, archY, 6, mainColor);
  g.fillBox(5, archY, -6, 6, archY, 6, mainColor);
  // Esquinas del arco (forma de bóveda)
  for (const s of [-1, 1]) {
    g.set(s * 4, archY - 1, 6, trimColor);
    g.set(s * 4, archY - 1, -6, trimColor);
    g.set(6, archY - 1, s * 4, trimColor);
    g.set(-6, archY - 1, s * 4, trimColor);
  }

  // Plataforma / techo superior con cornisa biselada y almenas en esquinas
  g.fillBox(-7, height - 1, -7, 7, height - 1, 7, trimColor);
  g.fillBox(-6, height, -6, 6, height, 6, mainColor);
  if (openCenterRoof) {
    // Abertura central en el techo para paso de energía, elevador de cargas o luz
    g.clearBox(-2, height - 1, -2, 2, height, 2);
  }
  for (const sx of [-6, 6]) {
    for (const sz of [-6, 6]) {
      g.set(sx, height + 1, sz, accentColor);
    }
  }
}

// Compatibilidad por si algo importa buildBasePedestal
export function buildBasePedestal(g, mainColor, trimColor, heightVoxels = 10) {
  buildOpenArchBase(g, mainColor, trimColor, TC.GOLD, heightVoxels, false);
}

// ============================================================================
// 1. BASIC TURRET — Base abierta con ELEVADOR INTERNO DE CARGAS que suben al disparar!
// ============================================================================
export function buildBasicTurret() {
  const root = new THREE.Group();
  root.name = 'BasicTurret_Root';
  const { material: mat, colorCount } = makeTurretMat('Mat_BasicTurretVoxel');
  const glow = makeGlowMaterial('Mat_BasicCore', 0x45b8ff, 0x0084e8, 1.9);
  const flashMat = makeGlowMaterial('Mat_BasicFlash', 0xffe484, 0xff9810, 2.2);

  const base = new THREE.Group();
  base.name = 'Base';
  const bg = new VoxelGrid();
  buildOpenArchBase(bg, TC.STONE, TC.STONE_D, TC.BLUE, 10, true);
  // Rieles metálicos del ascensor de munición en el centro de la base abierta!
  bg.fillBoxSymX(2, 2, -2, 2, 10, -2, TC.STEEL_D);
  bg.fillBoxSymX(2, 2, 2, 2, 10, 2, TC.STEEL_D);
  // Engranajes de alimentación al costado
  bg.fillBox(3, 2, -1, 4, 4, 1, TC.COPPER);
  base.add(bg.buildMesh('BaseMesh', mat, V, [0.5, 0, 0.5], colorCount));

  // 3 cargas luminosas visibles DENTRO del elevador que SUBEN cada vez que la torreta dispara!
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(2.2 * V, 1.8 * V, 2.2 * V), glow);
  c1.name = 'Charge_1';
  c1.position.set(0, 3 * V, 0);
  const c2 = new THREE.Mesh(new THREE.BoxGeometry(2.2 * V, 1.8 * V, 2.2 * V), glow);
  c2.name = 'Charge_2';
  c2.position.set(0, 6 * V, 0);
  const c3 = new THREE.Mesh(new THREE.BoxGeometry(2.2 * V, 1.8 * V, 2.2 * V), glow);
  c3.name = 'Charge_3';
  c3.position.set(0, 9 * V, 0);
  base.add(c1, c2, c3);
  root.add(base);

  // Enano mecánico cargando/ajustando el ascensor de cargas desde el costado abierto
  const helper1 = createTinyCrewMember('Helper1', { role: 'engineer', prop: 'wrench' });
  root.add(helper1);

  const head = new THREE.Group();
  head.name = 'TurretHead';
  head.position.set(0, 11.2 * V, 0);
  root.add(head);

  // Cabeza de torreta más detallada: carcasa remachada, pistones, tambor lateral y baranda trasera
  const hg = new VoxelGrid();
  hg.fillBox(-4, 0, -5, 4, 5, 4, TC.STEEL_D);
  hg.fillBox(-3, 5, -4, 3, 6, 3, TC.COPPER);
  hg.fillBoxSymX(5, 1, -3, 5, 4, 2, TC.IRON); // Tambor blindado lateral
  hg.fillBoxSymX(5, 2, -2, 5, 3, 1, TC.BLUE);
  hg.fillBox(-4, 0, -9, 4, 0, -5, TC.WOOD_L); // Plataforma trasera con baranda
  hg.fillBoxSymX(4, 1, -9, 4, 3, -6, TC.IRON);
  hg.fillBox(-4, 3, -9, 4, 3, -9, TC.IRON);
  head.add(hg.buildMesh('HeadMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const op = createTinyCrewMember('Op', { role: 'engineer', prop: 'none' });
  op.position.set(0, 0.7 * V, -7.2 * V);
  head.add(op);

  const barrel = new THREE.Group();
  barrel.name = 'Barrel';
  barrel.position.set(0, 2.8 * V, 4 * V);
  head.add(barrel);

  const brg = new VoxelGrid();
  brg.fillBox(-2, -1, 0, 2, 1, 3, TC.IRON); // Recámara reforzada
  brg.fillBox(-1, -1, 3, 1, 1, 9, TC.STEEL_L);
  brg.fillBox(-2, -1, 8, 2, 1, 9, TC.COPPER); // Freno de boca
  brg.clear(0, 0, 9);
  barrel.add(brg.buildMesh('BarrelMesh', mat, V, [0.5, 0.5, 0.5], colorCount));

  const sight = new THREE.Mesh(new THREE.BoxGeometry(1.5 * V, 1.5 * V, 1.5 * V), glow);
  sight.position.set(0, 6.8 * V, 1.5 * V);
  head.add(sight);

  const proj = new THREE.Group();
  proj.name = 'Projectile';
  proj.position.set(0, 2.8 * V, 13 * V);
  proj.scale.setScalar(0.001);
  proj.add(new THREE.Mesh(new THREE.BoxGeometry(1.6 * V, 1.6 * V, 4.8 * V), glow));
  head.add(proj);

  const flash = new THREE.Mesh(new THREE.BoxGeometry(3.4 * V, 3.4 * V, 1.5 * V), flashMat);
  flash.name = 'MuzzleFlash';
  flash.position.set(0, 2.8 * V, 13.8 * V);
  flash.scale.setScalar(0.001);
  head.add(flash);

  const firePoint = new THREE.Group();
  firePoint.name = 'FirePoint';
  firePoint.position.set(0, 0, 10 * V);
  barrel.add(firePoint);

  enableShadows(root);

  const idle = new THREE.AnimationClip('Idle', 3.2, [
    rotationTrack('TurretHead', [0, 1.1, 2.2, 3.2], [[0, -28, 0], [0, 28, 0], [0, 14, 0], [0, -28, 0]]),
    // Cargas en espera respirando suavemente dentro del elevador
    positionTrack('Charge_1', [0, 1.6, 3.2], [[0, 3 * V, 0], [0, 3.4 * V, 0], [0, 3 * V, 0]]),
    positionTrack('Charge_2', [0, 1.6, 3.2], [[0, 6 * V, 0], [0, 6.4 * V, 0], [0, 6 * V, 0]]),
    positionTrack('Charge_3', [0, 1.6, 3.2], [[0, 9 * V, 0], [0, 9.4 * V, 0], [0, 9 * V, 0]]),
    scaleTrack('Projectile', [0, 3.2], [0.001, 0.001]),
    scaleTrack('MuzzleFlash', [0, 3.2], [0.001, 0.001]),
    ...makeOperatorTracks('Op', 3.2, false, 'gunner'),
    ...makeMechanicTracks('Helper1', [0.76, 0, 0.1], -90, 3.2, false),
  ]);

  const fire = new THREE.AnimationClip('Fire', 0.9, [
    // Al disparar, las 3 cargas SUBEN visiblemente por dentro de la base hacia la torreta!
    positionTrack('Charge_1', [0, 0.45, 0.9], [[0, 2.5 * V, 0], [0, 5.5 * V, 0], [0, 8.5 * V, 0]]),
    positionTrack('Charge_2', [0, 0.45, 0.9], [[0, 5.5 * V, 0], [0, 8.5 * V, 0], [0, 11.2 * V, 0]]),
    positionTrack('Charge_3', [0, 0.42, 0.48, 0.9], [[0, 8.5 * V, 0], [0, 11.4 * V, 0], [0, 2.5 * V, 0], [0, 5.5 * V, 0]]),
    positionTrack('Barrel', [0, 0.1, 0.3, 0.9], [[0, 2.8 * V, 4 * V], [0, 2.8 * V, 1.8 * V], [0, 2.8 * V, 4 * V], [0, 2.8 * V, 4 * V]]),
    positionTrack('Projectile', [0, 0.05, 0.58, 0.64, 0.9], [[0, 2.8 * V, 13 * V], [0, 2.8 * V, 15 * V], [0, 2.8 * V, 76 * V], [0, 2.8 * V, 13 * V], [0, 2.8 * V, 13 * V]]),
    scaleTrack('Projectile', [0, 0.04, 0.55, 0.62, 0.9], [0.001, 1.15, 0.9, 0.001, 0.001]),
    scaleTrack('MuzzleFlash', [0, 0.05, 0.16, 0.9], [0.001, 1.35, 0.001, 0.001]),
    ...makeOperatorTracks('Op', 0.9, true, 'gunner'),
    ...makeMechanicTracks('Helper1', [0.76, 0, 0.1], -90, 0.9, true),
  ]);

  const lifecycle = makeTurretLifecycleClips({
    headName: 'TurretHead',
    headY: 11.2 * V,
    barrelName: 'Barrel',
    crewNames: ['Op', 'Helper1'],
    projectileNames: ['Projectile', 'MuzzleFlash'],
  });

  return { group: root, animations: [idle, fire, ...lifecycle], joints: ['TurretHead', 'Barrel', 'Op', 'Helper1'] };
}

// ============================================================================
// 2. FIRE TURRET — HORNO DE CARBÓN DENTRO DE LA BASE + CONSTRUCTOR TIRANDO CARBÓN ADENTRO!
// ============================================================================
export function buildFireTurret() {
  const root = new THREE.Group();
  root.name = 'FireTurret_Root';
  const { material: mat, colorCount } = makeTurretMat('Mat_FireTurretVoxel');
  const magma = makeGlowMaterial('Mat_FireMagma', 0xff6a1a, 0xe83800, 2.2);
  const flameHot = makeGlowMaterial('Mat_FireHot', 0xffd23f, 0xff7700, 2.3);

  const base = new THREE.Group();
  base.name = 'Base';
  const bg = new VoxelGrid();
  buildOpenArchBase(bg, TC.STONE_D, TC.IRON, TC.FIRE, 10, true);
  // Horno de ladrillo/hierro adentro + boca del horno abierta hacia el constructor + pila de carbón afuera!
  bg.fillBox(-4, 2, -4, 4, 3, 4, TC.IRON);
  bg.clearBox(-2, 2, -2, 2, 3, 2); // Caldera central para brasas
  bg.fillBox(-4, 4, -4, 4, 6, -3, TC.IRON); // Pared trasera del horno
  // Tubo de calor subiendo del horno al lanzallamas
  bg.fillBox(-1, 6, -1, 1, 10, 1, TC.COPPER);
  // Pila de carbón negro al costado del constructor
  bg.fillBox(-7, 1, 2, -5, 2, 4, TC.IRON);
  bg.set(-6, 3, 3, TC.FIRE);
  base.add(bg.buildMesh('BaseMesh', mat, V, [0.5, 0, 0.5], colorCount));

  // Cama de brasas ardientes dentro del horno!
  const emberBed = new THREE.Mesh(new THREE.BoxGeometry(5.2 * V, 1.6 * V, 5.2 * V), magma);
  emberBed.name = 'FurnaceEmbers';
  emberBed.position.set(0, 2.8 * V, 0);
  base.add(emberBed);

  // Carbón incandescente que el constructor TIRA hacia adentro del horno!
  const coal = new THREE.Mesh(new THREE.BoxGeometry(1.6 * V, 1.6 * V, 1.6 * V), flameHot);
  coal.name = 'CoalChunk';
  coal.position.set(-5.5 * V, 3 * V, 2 * V);
  base.add(coal);
  root.add(base);

  // Constructor fogonero tirando carbón al horno!
  const helper1 = createTinyCrewMember('Helper1', { role: 'fire', prop: 'ammo' });
  root.add(helper1);

  const head = new THREE.Group();
  head.name = 'TurretHead';
  head.position.set(0, 11.2 * V, 0);
  root.add(head);

  const hg = new VoxelGrid();
  hg.fillBox(-4, 0, -5, 4, 5, 4, TC.IRON);
  hg.fillBox(-3, 5, -4, 3, 6, 3, TC.COPPER);
  hg.fillBoxSymX(5, 1, -3, 6, 4, 2, TC.COPPER); // Tanques presurizados laterales
  hg.fillBoxSymX(3, 4, -5, 4, 9, -4, TC.STEEL_D); // Chimeneas
  hg.fillBox(-4, 0, -9, 4, 0, -5, TC.IRON);
  hg.fillBoxSymX(4, 1, -9, 4, 3, -6, TC.COPPER);
  head.add(hg.buildMesh('HeadMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const op = createTinyCrewMember('Op', { role: 'fire', prop: 'none' });
  op.position.set(0, 0.7 * V, -7.2 * V);
  head.add(op);

  const core = new THREE.Mesh(new THREE.BoxGeometry(3.6 * V, 2.8 * V, 3.6 * V), magma);
  core.position.set(0, 7.0 * V, -0.5 * V);
  head.add(core);

  const barrel = new THREE.Group();
  barrel.name = 'Barrel';
  barrel.position.set(0, 2.8 * V, 4 * V);
  head.add(barrel);

  const brg = new VoxelGrid();
  brg.fillBoxSymX(2, -1, 0, 3, 1, 7, TC.IRON);
  brg.fillBoxSymX(2, -1, 6, 3, 1, 7, TC.COPPER);
  brg.fillBox(-1, 0, 0, 1, 0, 5, TC.STEEL_D);
  barrel.add(brg.buildMesh('NozzlesMesh', mat, V, [0.5, 0.5, 0.5], colorCount));

  const f1 = new THREE.Mesh(new THREE.BoxGeometry(2.4 * V, 2.4 * V, 3.2 * V), flameHot);
  f1.name = 'Flame_1';
  f1.position.set(0, 2.8 * V, 12 * V);
  f1.scale.setScalar(0.001);
  const f2 = new THREE.Mesh(new THREE.BoxGeometry(3.2 * V, 3.0 * V, 3.8 * V), magma);
  f2.name = 'Flame_2';
  f2.position.set(0, 2.8 * V, 12 * V);
  f2.scale.setScalar(0.001);
  const f3 = new THREE.Mesh(new THREE.BoxGeometry(3.8 * V, 3.4 * V, 4.2 * V), magma);
  f3.name = 'Flame_3';
  f3.position.set(0, 2.8 * V, 12 * V);
  f3.scale.setScalar(0.001);
  head.add(f1, f2, f3);

  const firePoint = new THREE.Group();
  firePoint.name = 'FirePoint';
  firePoint.position.set(0, 0, 8 * V);
  barrel.add(firePoint);

  enableShadows(root);

  const idle = new THREE.AnimationClip('Idle', 2.4, [
    rotationTrack('TurretHead', [0, 1.2, 2.4], [[0, -28, 0], [0, 28, 0], [0, -28, 0]]),
    // Carbón volando en arco desde la pala del constructor hacia las brasas del horno!
    positionTrack('CoalChunk', [0, 0.5, 1.0, 1.45, 1.6, 2.4], [
      [-6.5 * V, 2.5 * V, 2 * V],
      [-5.5 * V, 5.5 * V, 1.2 * V],
      [-2.5 * V, 7.2 * V, 0.5 * V],
      [0, 3.2 * V, 0],
      [-6.5 * V, 2.5 * V, 2 * V],
      [-6.5 * V, 2.5 * V, 2 * V],
    ]),
    scaleTrack('CoalChunk', [0, 0.4, 1.35, 1.5, 2.4], [0.001, 1.0, 0.9, 0.001, 0.001]),
    scaleTrack('FurnaceEmbers', [0, 1.35, 1.65, 2.4], [1, 1.05, 1.28, 1]),
    scaleTrack('Flame_1', [0, 2.4], [0.001, 0.001]),
    scaleTrack('Flame_2', [0, 2.4], [0.001, 0.001]),
    scaleTrack('Flame_3', [0, 2.4], [0.001, 0.001]),
    ...makeOperatorTracks('Op', 2.4, false, 'gunner'),
    ...makeLoaderTracks('Helper1', [-0.74, 0, 0.14], 90, 2.4, false),
  ]);

  const fire = new THREE.AnimationClip('Fire', 1.1, [
    positionTrack('Barrel', [0, 0.15, 0.55, 1.1], [[0, 2.8 * V, 4 * V], [0, 2.8 * V, 3.0 * V], [0, 2.8 * V, 3.2 * V], [0, 2.8 * V, 4 * V]]),
    positionTrack('CoalChunk', [0, 0.3, 0.7, 0.85, 1.1], [[-6.5 * V, 2.5 * V, 2 * V], [-3.5 * V, 6.8 * V, 0.8 * V], [0, 3.2 * V, 0], [-6.5 * V, 2.5 * V, 2 * V], [-6.5 * V, 2.5 * V, 2 * V]]),
    scaleTrack('CoalChunk', [0, 0.2, 0.7, 0.82, 1.1], [0.001, 1.1, 1.0, 0.001, 0.001]),
    scaleTrack('FurnaceEmbers', [0, 0.35, 0.75, 1.1], [1.1, 1.35, 1.2, 1.1]),
    positionTrack('Flame_1', [0, 0.55, 0.6, 1.1], [[0, 2.8 * V, 12 * V], [0, 3.8 * V, 52 * V], [0, 2.8 * V, 12 * V], [0, 2.8 * V, 12 * V]]),
    scaleTrack('Flame_1', [0, 0.1, 0.45, 0.58, 1.1], [0.001, 0.9, 1.65, 0.001, 0.001]),
    positionTrack('Flame_2', [0, 0.2, 0.78, 0.84, 1.1], [[0, 2.8 * V, 12 * V], [0, 2.8 * V, 12 * V], [0, 4.6 * V, 58 * V], [0, 2.8 * V, 12 * V], [0, 2.8 * V, 12 * V]]),
    scaleTrack('Flame_2', [0, 0.2, 0.32, 0.68, 0.82, 1.1], [0.001, 0.001, 1.0, 1.85, 0.001, 0.001]),
    positionTrack('Flame_3', [0, 0.42, 1.02, 1.1], [[0, 2.8 * V, 12 * V], [0, 2.8 * V, 12 * V], [0, 5.2 * V, 62 * V], [0, 2.8 * V, 12 * V]]),
    scaleTrack('Flame_3', [0, 0.42, 0.54, 0.9, 1.08, 1.1], [0.001, 0.001, 1.05, 1.9, 0.001, 0.001]),
    ...makeOperatorTracks('Op', 1.1, true, 'gunner'),
    ...makeLoaderTracks('Helper1', [-0.74, 0, 0.14], 90, 1.1, true),
  ]);

  const lifecycle = makeTurretLifecycleClips({
    headName: 'TurretHead',
    headY: 11.2 * V,
    barrelName: 'Barrel',
    crewNames: ['Op', 'Helper1'],
    projectileNames: ['Flame_1', 'Flame_2', 'Flame_3'],
  });

  return { group: root, animations: [idle, fire, ...lifecycle], joints: ['TurretHead', 'Barrel', 'Op', 'Helper1'] };
}

// ============================================================================
// 3. TESLA TURRET — MAQUINARIA Y DINAMO GIRATORIA DENTRO DE LA BASE + CONSTRUCTOR ADENTRO!
// ============================================================================
export function buildTeslaTurret() {
  const root = new THREE.Group();
  root.name = 'TeslaTurret_Root';
  const { material: mat, colorCount } = makeTurretMat('Mat_TeslaTurretVoxel');
  const zap = makeGlowMaterial('Mat_TeslaArc', 0x55f0ff, 0x00d0ff, 2.3);

  const base = new THREE.Group();
  base.name = 'Base';
  const bg = new VoxelGrid();
  buildOpenArchBase(bg, TC.STEEL_D, TC.IRON, TC.BLUE, 10, true);
  // Tubos y bobinas secundarias en las 4 esquinas de la plataforma superior
  for (const sx of [-6, 6]) {
    for (const sz of [-6, 6]) {
      bg.fillBox(sx, 11, sz, sx, 14, sz, TC.COPPER);
      bg.set(sx, 15, sz, TC.STEEL_L);
    }
  }
  // Tablero de maquinaria y palancas dentro de la base (lado izquierdo interior)
  bg.fillBox(-4, 2, -3, -2, 5, -1, TC.IRON);
  bg.set(-3, 5, -1, TC.BLUE);
  bg.set(-2, 5, -1, TC.COPPER);
  base.add(bg.buildMesh('BaseMesh', mat, V, [0.5, 0, 0.5], colorCount));

  // Dinamo de cobre giratoria en el centro interior de la base!
  const dynamo = new THREE.Group();
  dynamo.name = 'InnerDynamo';
  dynamo.position.set(1.5 * V, 5.5 * V, -1 * V);
  const dg = new VoxelGrid();
  dg.fillBox(-1, -3, -1, 1, 3, 1, TC.STEEL_L);
  dg.fillBox(-3, -1, -1, 3, 1, 1, TC.COPPER);
  dg.fillBox(-1, -1, -3, 1, 1, 3, TC.COPPER);
  dynamo.add(dg.buildMesh('DynamoMesh', mat, V, [0.5, 0.5, 0.5], colorCount));
  const dynCore = new THREE.Mesh(new THREE.BoxGeometry(2.2 * V, 2.6 * V, 2.2 * V), zap);
  dynamo.add(dynCore);
  base.add(dynamo);
  root.add(base);

  // Constructor TRABAJANDO ADENTRO de la base junto a la dinamo + técnico afuera calibrando!
  const helper1 = createTinyCrewMember('Helper1', { role: 'engineer', prop: 'wrench' });
  const helper2 = createTinyCrewMember('Helper2', { role: 'arcane', prop: 'crystal' });
  root.add(helper1, helper2);

  const head = new THREE.Group();
  head.name = 'TurretHead';
  head.position.set(0, 11 * V, 0);
  root.add(head);

  const hg = new VoxelGrid();
  hg.fillBox(-1, 0, -1, 1, 14, 1, TC.STEEL_D);
  for (const y of [2, 5, 8, 11]) {
    const r = y === 11 ? 3 : 4;
    hg.fillBox(-r, y, -r, r, y, r, TC.COPPER);
    hg.clearBox(-(r - 1), y, -(r - 1), r - 1, y, r - 1);
    hg.fillBox(-1, y, -1, 1, y, 1, TC.STEEL_D);
  }
  head.add(hg.buildMesh('CoilMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const orb = new THREE.Group();
  orb.name = 'Crystal';
  orb.position.set(0, 16.5 * V, 0);
  head.add(orb);

  const og = new VoxelGrid();
  og.fillSphere(0, 0, 0, 2.5, 0);
  orb.add(og.buildMesh('TeslaOrbMesh', zap, V, [0.5, 0.5, 0.5], 1));

  const bolt = new THREE.Group();
  bolt.name = 'Projectile';
  bolt.position.set(0, 16.5 * V, 2 * V);
  bolt.scale.setScalar(0.001);
  const zbg = new VoxelGrid();
  zbg.fillBox(0, 0, 0, 0, 0, 6, 0);
  zbg.fillBox(1, -1, 6, 2, -1, 12, 0);
  zbg.fillBox(-1, -2, 12, 0, -2, 20, 0);
  zbg.fillBox(1, -4, 20, 2, -3, 28, 0);
  zbg.fillBox(0, -6, 28, 0, -5, 36, 0);
  bolt.add(zbg.buildMesh('LightningBoltMesh', zap, V, [0.5, 0.5, 0], 1));
  head.add(bolt);

  const firePoint = new THREE.Group();
  firePoint.name = 'FirePoint';
  firePoint.position.set(0, 16.5 * V, 0);
  head.add(firePoint);

  enableShadows(root);

  const idle = new THREE.AnimationClip('Idle', 2.8, [
    rotationTrack('Crystal', [0, 1.4, 2.8], [[0, 0, 0], [35, 180, 0], [0, 360, 0]]),
    positionTrack('Crystal', [0, 1.4, 2.8], [[0, 16.5 * V, 0], [0, 17.5 * V, 0], [0, 16.5 * V, 0]]),
    rotationTrack('InnerDynamo', [0, 1.4, 2.8], [[0, 0, 0], [0, 180, 0], [0, 360, 0]]),
    scaleTrack('Projectile', [0, 2.8], [0.001, 0.001]),
    // Helper1 está ADENTRO de la base (y = 2*V sobre el piso interior!) trabajando sobre la dinamo!
    ...makeMechanicTracks('Helper1', [-1.8 * V, 1.6 * V, 2.0 * V], 135, 2.8, false),
    ...makeChannelerTracks('Helper2', [0.76, 0, 0.25], -105, 2.8, false),
  ]);

  const fire = new THREE.AnimationClip('Fire', 0.85, [
    scaleTrack('Crystal', [0, 0.12, 0.35, 0.85], [1, 1.5, 1.25, 1]),
    rotationTrack('InnerDynamo', [0, 0.425, 0.85], [[0, 0, 0], [0, 360, 0], [0, 720, 0]]),
    scaleTrack('Projectile', [0, 0.08, 0.14, 0.34, 0.42, 0.85], [0.001, [1, 1, 0.5], [1.1, 1.1, 1.35], [0.9, 0.9, 1.4], 0.001, 0.001]),
    rotationTrack('Projectile', [0, 0.14, 0.26, 0.4], [[0, 0, 0], [0, 0, 18], [0, 0, -22], [0, 0, 0]]),
    ...makeMechanicTracks('Helper1', [-1.8 * V, 1.6 * V, 2.0 * V], 135, 0.85, true),
    ...makeChannelerTracks('Helper2', [0.76, 0, 0.25], -105, 0.85, true),
  ]);

  const lifecycle = makeTurretLifecycleClips({
    headName: 'TurretHead',
    headY: 11 * V,
    crewNames: ['Helper1', 'Helper2'],
    projectileNames: ['Projectile'],
  });

  return { group: root, animations: [idle, fire, ...lifecycle], joints: ['TurretHead', 'Crystal', 'InnerDynamo', 'Helper1', 'Helper2'] };
}

// ============================================================================
// 4. SNIPER TURRET — SALA DE MANDO DENTRO DE LA BASE con mesa táctica, radar y 2 operadores indicando dónde apuntar!
// ============================================================================
export function buildSniperTurret() {
  const root = new THREE.Group();
  root.name = 'SniperTurret_Root';
  const { material: mat, colorCount } = makeTurretMat('Mat_SniperTurretVoxel');
  const scopeGlow = makeGlowMaterial('Mat_SniperScope', 0x45d4ff, 0x00a2ff, 2.2);

  const base = new THREE.Group();
  base.name = 'Base';
  const bg = new VoxelGrid();
  buildOpenArchBase(bg, TC.STONE, TC.STONE_D, TC.BLUE, 12, false);
  // Mesa de mando táctica en el centro del interior + escalera de acceso lateral
  bg.fillBox(-2, 2, -2, 2, 4, 2, TC.IRON);
  bg.fillBox(-7, 1, -1, -7, 12, 1, TC.WOOD_L);
  base.add(bg.buildMesh('BaseMesh', mat, V, [0.5, 0, 0.5], colorCount));

  // Mapa holográfico azul brillante sobre la mesa de mando interior + antena radar giratoria!
  const holoMap = new THREE.Mesh(new THREE.BoxGeometry(3.8 * V, 0.7 * V, 3.8 * V), scopeGlow);
  holoMap.name = 'CommandMap';
  holoMap.position.set(0, 5.2 * V, 0);
  base.add(holoMap);

  const radar = new THREE.Group();
  radar.name = 'RadarDish';
  radar.position.set(5.5 * V, 13 * V, -5.5 * V);
  const rg = new VoxelGrid();
  rg.fillBox(0, 0, 0, 0, 2, 0, TC.STEEL_D);
  rg.fillBox(-2, 2, 1, 2, 4, 1, TC.STEEL_L);
  rg.set(0, 3, 2, TC.BLUE);
  radar.add(rg.buildMesh('RadarMesh', mat, V * 0.85, [0.5, 0, 0.5], colorCount));
  base.add(radar);
  root.add(base);

  // 2 constructores en el SISTEMA DE MANDO dentro de la base (uno leyendo el mapa, otro señalando arriba al sniper!)
  const helper1 = createTinyCrewMember('Helper1', { role: 'engineer', prop: 'none' });
  const helper2 = createTinyCrewMember('Helper2', { role: 'engineer', prop: 'crystal' });
  root.add(helper1, helper2);

  const head = new THREE.Group();
  head.name = 'TurretHead';
  head.position.set(0, 13.2 * V, 0);
  root.add(head);

  const hg = new VoxelGrid();
  hg.fillBox(-3, 0, -5, 3, 4, 3, TC.STEEL_D);
  hg.fillBox(-2, 4, -4, 2, 5, 2, TC.IRON);
  hg.fillBox(-4, 0, -9, 4, 0, -5, TC.WOOD_L);
  hg.fillBoxSymX(4, 1, -9, 4, 3, -6, TC.STEEL_D);
  hg.fillBox(0, 5, -5, 0, 9, -5, TC.STEEL_L);
  head.add(hg.buildMesh('HeadMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const op = createTinyCrewMember('Op', { role: 'engineer', prop: 'none' });
  op.position.set(0, 0.7 * V, -7.2 * V);
  head.add(op);

  const barrel = new THREE.Group();
  barrel.name = 'Barrel';
  barrel.position.set(0, 2.5 * V, 3 * V);
  head.add(barrel);

  const brg = new VoxelGrid();
  brg.fillBox(-1, -1, 0, 1, 1, 6, TC.IRON);
  brg.fillBox(0, 0, 6, 0, 0, 18, TC.STEEL_L);
  brg.fillBox(-1, 0, 17, 1, 0, 18, TC.IRON);
  brg.fillBox(0, 2, 0, 0, 2, 6, TC.IRON);
  barrel.add(brg.buildMesh('SniperBarrelMesh', mat, V, [0.5, 0.5, 0.5], colorCount));

  const lens = new THREE.Mesh(new THREE.BoxGeometry(1.1 * V, 1.1 * V, 0.8 * V), scopeGlow);
  lens.position.set(0, 2 * V, 6.6 * V);
  barrel.add(lens);

  const proj = new THREE.Mesh(new THREE.BoxGeometry(0.9 * V, 0.9 * V, 11 * V), scopeGlow);
  proj.name = 'Projectile';
  proj.position.set(0, 2.5 * V, 22 * V);
  proj.scale.setScalar(0.001);
  head.add(proj);

  const firePoint = new THREE.Group();
  firePoint.name = 'FirePoint';
  firePoint.position.set(0, 0, 19 * V);
  barrel.add(firePoint);

  enableShadows(root);

  const idle = new THREE.AnimationClip('Idle', 3.6, [
    rotationTrack('TurretHead', [0, 1.8, 3.6], [[0, -35, 0], [0, 35, 0], [0, -35, 0]]),
    rotationTrack('RadarDish', [0, 1.8, 3.6], [[0, 0, 0], [0, 180, 0], [0, 360, 0]]),
    scaleTrack('Projectile', [0, 3.6], [0.001, 0.001]),
    ...makeOperatorTracks('Op', 3.6, false, 'sniper'),
    // Ambos operadores DENTRO de la sala de mando (y = 1.6*V) coordinando el objetivo!
    ...makeSpotterTracks('Helper1', [3.2 * V, 1.6 * V, 2.8 * V], -135, 3.6, false),
    ...makeSpotterTracks('Helper2', [-3.2 * V, 1.6 * V, 2.8 * V], 135, 3.6, false),
  ]);

  const fire = new THREE.AnimationClip('Fire', 1.15, [
    positionTrack('Barrel', [0, 0.06, 0.45, 1.15], [[0, 2.5 * V, 3 * V], [0, 2.5 * V, -0.5 * V], [0, 2.5 * V, 3 * V], [0, 2.5 * V, 3 * V]]),
    positionTrack('Projectile', [0, 0.04, 0.34, 0.4, 1.15], [[0, 2.5 * V, 22 * V], [0, 2.5 * V, 26 * V], [0, 2.5 * V, 98 * V], [0, 2.5 * V, 22 * V], [0, 2.5 * V, 22 * V]]),
    scaleTrack('Projectile', [0, 0.03, 0.32, 0.38, 1.15], [0.001, 1.2, 1.0, 0.001, 0.001]),
    scaleTrack('CommandMap', [0, 0.1, 0.4, 1.15], [1, 1.25, 1.05, 1]),
    rotationTrack('RadarDish', [0, 0.55, 1.15], [[0, 0, 0], [0, 180, 0], [0, 360, 0]]),
    ...makeOperatorTracks('Op', 1.15, true, 'sniper'),
    ...makeSpotterTracks('Helper1', [3.2 * V, 1.6 * V, 2.8 * V], 0, 1.15, true),
    ...makeSpotterTracks('Helper2', [-3.2 * V, 1.6 * V, 2.8 * V], 0, 1.15, true),
  ]);

  const lifecycle = makeTurretLifecycleClips({
    headName: 'TurretHead',
    headY: 13.2 * V,
    barrelName: 'Barrel',
    crewNames: ['Op', 'Helper1', 'Helper2'],
    projectileNames: ['Projectile'],
  });

  return { group: root, animations: [idle, fire, ...lifecycle], joints: ['TurretHead', 'Barrel', 'RadarDish', 'Op', 'Helper1', 'Helper2'] };
}

// ============================================================================
// 5. ENERGY TURRET — FUENTES DE ENERGÍA DENTRO DE LA BASE ABASTECIENDO AL CRISTAL!
// ============================================================================
export function buildEnergyTurret() {
  const root = new THREE.Group();
  root.name = 'EnergyTurret_Root';
  const { material: mat, colorCount } = makeTurretMat('Mat_EnergyTurretVoxel');
  const crystalMat = makeGlowMaterial('Mat_EnergyCore', 0x55e8ff, 0x10a8ff, 2.2);
  const goldGlow = makeGlowMaterial('Mat_EnergyRing', 0xffd54a, 0xe89b00, 1.9);

  const base = new THREE.Group();
  base.name = 'Base';
  const bg = new VoxelGrid();
  buildOpenArchBase(bg, TC.STONE, TC.GOLD, TC.BLUE, 9, true);
  // 4 pilones conductores rodeando el cristal superior
  for (const sx of [-5, 5]) {
    for (const sz of [-5, 5]) {
      bg.fillBox(sx, 10, sz, sx, 16, sz, TC.STONE_D);
      bg.set(sx - Math.sign(sx), 17, sz - Math.sign(sz), TC.GOLD);
      bg.set(sx - Math.sign(sx), 18, sz - Math.sign(sz), TC.BLUE);
    }
  }
  base.add(bg.buildMesh('BaseMesh', mat, V, [0.5, 0, 0.5], colorCount));

  // 4 FUENTES DE ENERGÍA brillantes dentro de la base + conducto central con pulsos subiendo al cristal!
  const sources = new THREE.Group();
  sources.name = 'PowerSources';
  for (const sx of [-3.2, 3.2]) {
    for (const sz of [-3.2, 3.2]) {
      const cell = new THREE.Mesh(new THREE.BoxGeometry(1.8 * V, 4.2 * V, 1.8 * V), crystalMat);
      cell.position.set(sx * V, 4.2 * V, sz * V);
      sources.add(cell);
    }
  }
  base.add(sources);

  // Paquetes de energía que suben desde las fuentes de la base directo al cristal!
  const pkt1 = new THREE.Mesh(new THREE.BoxGeometry(1.8 * V, 1.8 * V, 1.8 * V), goldGlow);
  pkt1.name = 'EnergyPacket_1';
  pkt1.position.set(0, 3 * V, 0);
  const pkt2 = new THREE.Mesh(new THREE.BoxGeometry(1.8 * V, 1.8 * V, 1.8 * V), crystalMat);
  pkt2.name = 'EnergyPacket_2';
  pkt2.position.set(0, 8 * V, 0);
  base.add(pkt1, pkt2);
  root.add(base);

  const helper1 = createTinyCrewMember('Helper1', { role: 'acolyte', prop: 'crystal' });
  const helper2 = createTinyCrewMember('Helper2', { role: 'acolyte', prop: 'crystal' });
  root.add(helper1, helper2);

  const crystal = new THREE.Group();
  crystal.name = 'Crystal';
  crystal.position.set(0, 15.8 * V, 0);
  root.add(crystal);

  const cg = new VoxelGrid();
  cg.set(0, 4, 0, 0);
  cg.fillBox(-1, 2, -1, 1, 3, 1, 0);
  cg.fillBox(-2, -1, -2, 2, 1, 2, 0);
  cg.fillBox(-1, -3, -1, 1, -2, 1, 0);
  cg.set(0, -4, 0, 0);
  crystal.add(cg.buildMesh('EnergyCrystalMesh', crystalMat, V, [0.5, 0.5, 0.5], 1));

  const ring = new THREE.Group();
  ring.name = 'TurretHead';
  ring.position.set(0, 15.8 * V, 0);
  root.add(ring);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const node = new THREE.Mesh(new THREE.BoxGeometry(1.2 * V, 1.2 * V, 1.2 * V), goldGlow);
    node.position.set(Math.cos(a) * 4.4 * V, 0, Math.sin(a) * 4.4 * V);
    ring.add(node);
  }

  const proj = new THREE.Mesh(new THREE.BoxGeometry(2.2 * V, 2.2 * V, 2.2 * V), goldGlow);
  proj.name = 'Projectile';
  proj.position.set(0, 18 * V, 0);
  proj.scale.setScalar(0.001);
  root.add(proj);

  const firePoint = new THREE.Group();
  firePoint.name = 'FirePoint';
  firePoint.position.set(0, 20 * V, 0);
  root.add(firePoint);

  enableShadows(root);

  const idle = new THREE.AnimationClip('Idle', 2.6, [
    positionTrack('Crystal', [0, 1.3, 2.6], [[0, 15.8 * V, 0], [0, 17.4 * V, 0], [0, 15.8 * V, 0]]),
    rotationTrack('Crystal', [0, 1.3, 2.6], [[0, 0, 0], [0, 180, 0], [0, 360, 0]]),
    rotationTrack('TurretHead', [0, 1.3, 2.6], [[0, 0, 12], [0, -180, 12], [0, -360, 12]]),
    // Paquetes de energía subiendo constantemente desde las fuentes hacia el cristal!
    // Nacen en la fuente y se absorben en el cristal: escala 0 en los extremos, así la vuelta al inicio no se ve
    scaleTrack('EnergyPacket_1', [0, 0.2, 1.1, 1.3, 1.35, 1.55, 2.4, 2.6], [0.001, 1, 1, 0.001, 0.001, 1, 1, 0.001]),
    scaleTrack('EnergyPacket_2', [0, 0.45, 0.65, 0.7, 0.9, 1.75, 1.95, 2.0, 2.2, 2.6], [1, 1, 0.001, 0.001, 1, 1, 0.001, 0.001, 1, 1]),
    positionTrack('EnergyPacket_1', [0, 1.3, 1.35, 2.6], [[0, 3 * V, 0], [0, 15 * V, 0], [0, 3 * V, 0], [0, 15 * V, 0]]),
    positionTrack('EnergyPacket_2', [0, 0.65, 0.7, 1.95, 2.0, 2.6], [[0, 9 * V, 0], [0, 15 * V, 0], [0, 3 * V, 0], [0, 15 * V, 0], [0, 3 * V, 0], [0, 9 * V, 0]]),
    scaleTrack('PowerSources', [0, 1.3, 2.6], [1, 1.12, 1]),
    scaleTrack('Projectile', [0, 2.6], [0.001, 0.001]),
    ...makeChannelerTracks('Helper1', [0.78, 0, 0.35], -115, 2.6, false),
    ...makeChannelerTracks('Helper2', [-0.78, 0, 0.35], 115, 2.6, false),
  ]);

  const fire = new THREE.AnimationClip('Fire', 1.1, [
    scaleTrack('Crystal', [0, 0.25, 0.55, 1.1], [1, 1.42, 1.1, 1]),
    rotationTrack('Crystal', [0, 0.55, 1.1], [[0, 0, 0], [0, 180, 0], [0, 360, 0]]),
    scaleTrack('EnergyPacket_1', [0, 0.12, 0.43, 0.55, 0.6, 0.72, 0.98, 1.1], [0.001, 1, 1, 0.001, 0.001, 1, 1, 0.001]),
    scaleTrack('EnergyPacket_2', [0, 1.1], [1, 1]),
    positionTrack('EnergyPacket_1', [0, 0.55, 0.6, 1.1], [[0, 3 * V, 0], [0, 15 * V, 0], [0, 3 * V, 0], [0, 15 * V, 0]]),
    positionTrack('EnergyPacket_2', [0, 0.55, 1.1], [[0, 9 * V, 0], [0, 15 * V, 0], [0, 9 * V, 0]]),
    positionTrack('Projectile', [0, 0.15, 0.9, 1.0, 1.1], [[0, 17 * V, 0], [0, 23 * V, 8 * V], [0, 38 * V, 46 * V], [0, 17 * V, 0], [0, 17 * V, 0]]),
    scaleTrack('Projectile', [0, 0.12, 0.82, 0.95, 1.1], [0.001, 1.25, 0.75, 0.001, 0.001]),
    ...makeChannelerTracks('Helper1', [0.78, 0, 0.35], -115, 1.1, true),
    ...makeChannelerTracks('Helper2', [-0.78, 0, 0.35], 115, 1.1, true),
  ]);

  const lifecycle = makeTurretLifecycleClips({
    headName: 'TurretHead',
    headY: 15.8 * V,
    barrelName: 'Crystal',
    crewNames: ['Helper1', 'Helper2'],
    projectileNames: ['Projectile'],
  });

  return { group: root, animations: [idle, fire, ...lifecycle], joints: ['TurretHead', 'Crystal', 'Helper1', 'Helper2'] };
}

// ============================================================================
// 6. BALLISTA TURRET — Rampa/escalera + 2 constructores SUBIENDO FLECHAS desde la base hacia arriba!
// ============================================================================
export function buildBallistaTurret() {
  const root = new THREE.Group();
  root.name = 'BallistaTurret_Root';
  const { material: mat, colorCount } = makeTurretMat('Mat_BallistaTurretVoxel');

  const base = new THREE.Group();
  base.name = 'Base';
  const bg = new VoxelGrid();
  buildOpenArchBase(bg, TC.WOOD_D, TC.STONE_D, TC.IRON, 10, false);
  // Almacén de flechas dentro de la base + escalera lateral de madera subiendo a la balista!
  bg.fillBox(-3, 2, -2, 3, 3, 2, TC.WOOD_L);
  bg.fillBox(-2, 4, -1, 2, 4, 1, TC.STEEL_L);
  // Escalera/rampa externa derecha (x = 7..8) subiendo desde Y=1 hasta Y=10!
  for (let s = 0; s < 8; s++) {
    bg.fillBox(7, 1 + s, 4 - s, 9, 1 + s, 5 - s, TC.WOOD_L);
  }
  base.add(bg.buildMesh('BaseMesh', mat, V, [0.5, 0, 0.5], colorCount));
  root.add(base);

  // 2 Constructores con flechas gigantes en mano llevando munición desde la base hacia arriba!
  const helper1 = createTinyCrewMember('Helper1', { role: 'engineer', prop: 'ammo' });
  const helper2 = createTinyCrewMember('Helper2', { role: 'engineer', prop: 'ammo' });
  // Flecha extra visible llevada por cada constructor
  for (const h of [helper1, helper2]) {
    const ag = new VoxelGrid();
    ag.fillBox(0, 0, -3, 0, 0, 4, TC.WOOD_L);
    ag.set(0, 0, -3, TC.RED);
    ag.set(0, 0, 5, TC.STEEL_L);
    const arrowMesh = ag.buildMesh('CarriedArrow', mat, V * 0.65, [0.5, 0.5, 0.5], colorCount);
    arrowMesh.position.set(0, 0.34, 0.06);
    h.add(arrowMesh);
  }
  root.add(helper1, helper2);

  const head = new THREE.Group();
  head.name = 'TurretHead';
  head.position.set(0, 11.2 * V, 0);
  root.add(head);

  const hg = new VoxelGrid();
  hg.fillBox(-2, 0, -7, 2, 2, 8, TC.WOOD_L);
  hg.fillBox(-1, 2, -5, 1, 2, 7, TC.WOOD_D);
  hg.fillBox(-3, 0, 5, 3, 3, 7, TC.IRON);
  hg.fillBox(-4, -1, -11, 4, 0, -7, TC.WOOD_D);
  for (const s of [1, -1]) {
    hg.fillBox(s * 3, 1, 5, s * 6, 2, 6, TC.WOOD_L);
    hg.fillBox(s * 7, 1, 3, s * 9, 2, 5, TC.WOOD_D);
    hg.fillBox(s * 10, 1, 1, s * 11, 2, 3, TC.IRON);
    hg.set(s * 9, 2, 0, TC.MARBLE);
    hg.set(s * 7, 2, -1, TC.MARBLE);
    hg.set(s * 5, 2, -2, TC.MARBLE);
    hg.set(s * 3, 2, -3, TC.MARBLE);
  }
  head.add(hg.buildMesh('BallistaFrameMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const op = createTinyCrewMember('Op', { role: 'engineer', prop: 'none' });
  op.position.set(0, 0.5 * V, -9 * V);
  head.add(op);

  const bolt = new THREE.Group();
  bolt.name = 'Projectile';
  bolt.position.set(0, 3.2 * V, 1 * V);
  head.add(bolt);

  const blg = new VoxelGrid();
  blg.fillBox(0, 0, -4, 0, 0, 10, TC.WOOD_L);
  blg.fillBox(-1, 0, -4, 1, 0, -3, TC.RED);
  blg.fillBox(-1, 0, 10, 1, 0, 12, TC.STEEL_L);
  blg.set(0, 0, 13, TC.STEEL_L);
  bolt.add(blg.buildMesh('BoltMesh', mat, V, [0.5, 0.5, 0.5], colorCount));

  const firePoint = new THREE.Group();
  firePoint.name = 'FirePoint';
  firePoint.position.set(0, 3.2 * V, 14 * V);
  head.add(firePoint);

  enableShadows(root);

  // Helper1 SUBE la escalera llevando flechas de la base hacia la balista, Helper2 saca flechas del almacén interior!
  const stairIdle = [
    positionTrack('Helper1', [0, 1.5, 2.0, 3.4], [
      [8.0 * V, 1.5 * V, 4.5 * V],
      [8.0 * V, 9.2 * V, -3.5 * V],
      [8.0 * V, 9.2 * V, -3.5 * V],
      [8.0 * V, 1.5 * V, 4.5 * V],
    ]),
    rotationTrack('Helper1', [0, 1.5, 2.0, 3.4], [[0, 180, 0], [0, -90, 0], [0, 0, 0], [0, 180, 0]]),
    rotationTrack('Helper1_Leg_L', [0, 0.4, 0.8, 1.2, 1.5, 2.0, 2.35, 2.7, 3.05, 3.4], [0, 28, -28, 28, 0, 0, 28, -28, 28, 0].map((a) => [a, 0, 0])),
    rotationTrack('Helper1_Leg_R', [0, 0.4, 0.8, 1.2, 1.5, 2.0, 2.35, 2.7, 3.05, 3.4], [0, -28, 28, -28, 0, 0, -28, 28, -28, 0].map((a) => [a, 0, 0])),
  ];

  const stairFire = [
    positionTrack('Helper1', [0, 0.55, 0.75, 1.15], [
      [8.0 * V, 2.5 * V, 3.5 * V],
      [8.0 * V, 9.5 * V, -3.5 * V],
      [8.0 * V, 9.5 * V, -3.5 * V],
      [8.0 * V, 2.5 * V, 3.5 * V],
    ]),
    rotationTrack('Helper1', [0, 0.55, 0.75, 1.15], [[0, 180, 0], [0, -90, 0], [0, 0, 0], [0, 180, 0]]),
  ];

  const idle = new THREE.AnimationClip('Idle', 3.4, [
    rotationTrack('TurretHead', [0, 1.7, 3.4], [[0, -25, 0], [0, 25, 0], [0, -25, 0]]),
    positionTrack('Projectile', [0, 1.4, 1.8, 3.4], [[0, 3.2 * V, 1 * V], [0, 3.2 * V, -1.2 * V], [0, 3.2 * V, -1.2 * V], [0, 3.2 * V, 1 * V]]),
    ...makeOperatorTracks('Op', 3.4, false, 'winch'),
    ...stairIdle,
    ...makeLoaderTracks('Helper2', [0, 1.6 * V, 3.5 * V], 180, 3.4, false),
  ]);

  const fire = new THREE.AnimationClip('Fire', 1.15, [
    positionTrack('Projectile', [0, 0.22, 0.28, 0.68, 0.74, 0.9, 1.15], [
      [0, 3.2 * V, 1 * V],
      [0, 3.2 * V, -1.8 * V],
      [0, 3.2 * V, 8 * V],
      [0, 2.2 * V, 78 * V],
      [0, 3.2 * V, -4 * V],
      [0, 3.2 * V, -1 * V],
      [0, 3.2 * V, 1 * V],
    ]),
    scaleTrack('Projectile', [0, 0.65, 0.72, 0.82, 0.95, 1.15], [1, 1, 0.001, 0.001, 1, 1]),
    ...makeOperatorTracks('Op', 1.15, true, 'winch'),
    ...stairFire,
    ...makeLoaderTracks('Helper2', [0, 1.6 * V, 3.5 * V], 180, 1.15, true),
  ]);

  const lifecycle = makeTurretLifecycleClips({
    headName: 'TurretHead',
    headY: 11.2 * V,
    crewNames: ['Op', 'Helper1', 'Helper2'],
    barrelName: 'Projectile', // La flecha está siempre montada: crece con la torreta y no aparece de golpe en Idle
  });

  return { group: root, animations: [idle, fire, ...lifecycle], joints: ['TurretHead', 'Projectile', 'Op', 'Helper1', 'Helper2'] };
}

// ============================================================================
// 7. MORTAR TURRET — FORJA DE BALAS DENTRO DE LA BASE + CONSTRUCTOR LLEVANDO LA BALA ARRIBA!
// ============================================================================
export function buildMortarTurret() {
  const root = new THREE.Group();
  root.name = 'MortarTurret_Root';
  const { material: mat, colorCount } = makeTurretMat('Mat_MortarTurretVoxel');
  const fuseGlow = makeGlowMaterial('Mat_MortarFuse', 0xff9820, 0xff5500, 2.2);

  const base = new THREE.Group();
  base.name = 'Base';
  const bg = new VoxelGrid();
  buildOpenArchBase(bg, TC.STONE_D, TC.STEEL_D, TC.COPPER, 10, true);
  // Yunque y crisol de fundición DENTRO de la base para forjar balas de cañón!
  bg.fillBox(-3, 2, -2, -1, 4, 0, TC.IRON); // Yunque de herrería
  bg.fillBox(-4, 4, -2, 0, 4, 0, TC.STEEL_D);
  bg.fillBox(2, 2, -3, 4, 4, -1, TC.IRON);  // Crisol fundidor
  // Escalera trasera izquierda subiendo balas hacia el mortero
  for (let s = 0; s < 8; s++) {
    bg.fillBox(-9, 1 + s, 4 - s, -7, 1 + s, 5 - s, TC.STEEL_D);
  }
  base.add(bg.buildMesh('BaseMesh', mat, V, [0.5, 0, 0.5], colorCount));

  // Metal fundido incandescente en el crisol interior!
  const molten = new THREE.Mesh(new THREE.BoxGeometry(2.2 * V, 1.2 * V, 2.2 * V), fuseGlow);
  molten.position.set(3 * V, 4.6 * V, -2 * V);
  base.add(molten);
  root.add(base);

  // Helper1: Herrero forjando balas en el yunque ADENTRO de la base!
  // Helper2: Cargador subiendo una bala recién forjada por la escalera hacia el mortero!
  const helper1 = createTinyCrewMember('Helper1', { role: 'fire', prop: 'wrench' });
  const helper2 = createTinyCrewMember('Helper2', { role: 'fire', prop: 'ammo' });
  root.add(helper1, helper2);

  const head = new THREE.Group();
  head.name = 'TurretHead';
  head.position.set(0, 11 * V, 0);
  root.add(head);

  const hg = new VoxelGrid();
  hg.fillBox(-4, 0, -5, 4, 2, 4, TC.STEEL_D);
  hg.fillBoxSymX(3, 2, -2, 4, 6, 2, TC.IRON);
  hg.fillBox(-4, 0, -9, 4, 1, -5, TC.STEEL_D);
  head.add(hg.buildMesh('MountMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const op = createTinyCrewMember('Op', { role: 'fire', prop: 'torch' });
  op.position.set(0, 1.5 * V, -7.2 * V);
  head.add(op);

  const barrel = new THREE.Group();
  barrel.name = 'Barrel';
  barrel.position.set(0, 4.8 * V, 0);
  barrel.rotation.x = THREE.MathUtils.degToRad(-45);
  head.add(barrel);

  const brg = new VoxelGrid();
  brg.fillBox(-3, -3, -3, 3, 3, 7, TC.IRON);
  brg.fillBox(-3, -3, 6, 3, 3, 7, TC.COPPER);
  brg.clearBox(-1, -1, 5, 1, 1, 7);
  barrel.add(brg.buildMesh('MortarTubeMesh', mat, V, [0.5, 0.5, 0.5], colorCount));

  const bomb = new THREE.Group();
  bomb.name = 'Projectile';
  bomb.position.set(0, 9 * V, 4.5 * V);
  bomb.scale.setScalar(0.001);
  const bmg = new VoxelGrid();
  bmg.fillSphere(0, 0, 0, 2.0, TC.IRON);
  bomb.add(bmg.buildMesh('BombShellMesh', mat, V, [0.5, 0.5, 0.5], colorCount));
  const spark = new THREE.Mesh(new THREE.BoxGeometry(1.4 * V, 1.4 * V, 1.4 * V), fuseGlow);
  spark.position.set(0, 2.4 * V, 0);
  bomb.add(spark);
  head.add(bomb);

  const flash = new THREE.Mesh(new THREE.BoxGeometry(4.2 * V, 4.2 * V, 4.2 * V), fuseGlow);
  flash.name = 'MuzzleFlash';
  flash.position.set(0, 9.8 * V, 5.2 * V);
  flash.scale.setScalar(0.001);
  head.add(flash);

  const firePoint = new THREE.Group();
  firePoint.name = 'FirePoint';
  firePoint.position.set(0, 0, 8 * V);
  barrel.add(firePoint);

  enableShadows(root);

  const carryIdle = [
    positionTrack('Helper2', [0, 1.5, 2.0, 3.2], [
      [-8.0 * V, 1.5 * V, 4.5 * V],
      [-8.0 * V, 9.2 * V, -3.5 * V],
      [-8.0 * V, 9.2 * V, -3.5 * V],
      [-8.0 * V, 1.5 * V, 4.5 * V],
    ]),
    rotationTrack('Helper2', [0, 1.5, 2.0, 3.2], [[0, 180, 0], [0, 90, 0], [0, 0, 0], [0, 180, 0]]),
  ];

  const carryFire = [
    positionTrack('Helper2', [0, 0.6, 0.85, 1.35], [
      [-8.0 * V, 2.5 * V, 3.5 * V],
      [-8.0 * V, 9.5 * V, -3.5 * V],
      [-8.0 * V, 9.5 * V, -3.5 * V],
      [-8.0 * V, 2.5 * V, 3.5 * V],
    ]),
    rotationTrack('Helper2', [0, 0.6, 0.85, 1.35], [[0, 180, 0], [0, 90, 0], [0, 0, 0], [0, 180, 0]]),
  ];

  const idle = new THREE.AnimationClip('Idle', 3.2, [
    rotationTrack('TurretHead', [0, 1.6, 3.2], [[0, -22, 0], [0, 22, 0], [0, -22, 0]]),
    scaleTrack('Projectile', [0, 3.2], [0.001, 0.001]),
    scaleTrack('MuzzleFlash', [0, 3.2], [0.001, 0.001]),
    ...makeOperatorTracks('Op', 3.2, false, 'lanyard'),
    ...makeMechanicTracks('Helper1', [-1.6 * V, 1.6 * V, 2.5 * V], 180, 3.2, false),
    ...carryIdle,
  ]);

  const fire = new THREE.AnimationClip('Fire', 1.35, [
    positionTrack('Barrel', [0, 0.09, 0.4, 1.35], [[0, 4.8 * V, 0], [0, 3.1 * V, -1.7 * V], [0, 4.8 * V, 0], [0, 4.8 * V, 0]]),
    positionTrack('Projectile', [0, 0.08, 0.35, 0.65, 0.95, 1.12, 1.2, 1.35], [
      [0, 9.5 * V, 4.5 * V],
      [0, 22 * V, 16 * V],
      [0, 44 * V, 34 * V],
      [0, 46 * V, 52 * V],
      [0, 22 * V, 68 * V],
      [0, -4 * V, 76 * V],
      [0, 9.5 * V, 4.5 * V],
      [0, 9.5 * V, 4.5 * V],
    ]),
    rotationTrack('Projectile', [0, 0.55, 1.12, 1.35], [[0, 0, 0], [180, 90, 0], [360, 180, 0], [360, 180, 0]]),
    scaleTrack('Projectile', [0, 0.05, 1.08, 1.15, 1.35], [0.001, 1.1, 1.1, 0.001, 0.001]),
    scaleTrack('MuzzleFlash', [0, 0.05, 0.2, 1.35], [0.001, 1.35, 0.001, 0.001]),
    ...makeOperatorTracks('Op', 1.35, true, 'lanyard'),
    ...makeMechanicTracks('Helper1', [-1.6 * V, 1.6 * V, 2.5 * V], 180, 1.35, true),
    ...carryFire,
  ]);

  const lifecycle = makeTurretLifecycleClips({
    headName: 'TurretHead',
    headY: 11 * V,
    barrelName: 'Barrel',
    crewNames: ['Op', 'Helper1', 'Helper2'],
    projectileNames: ['Projectile', 'MuzzleFlash'],
  });

  return { group: root, animations: [idle, fire, ...lifecycle], joints: ['TurretHead', 'Barrel', 'Op', 'Helper1', 'Helper2'] };
}
