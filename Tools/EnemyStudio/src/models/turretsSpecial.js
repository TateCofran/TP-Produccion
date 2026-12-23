import * as THREE from 'three';
import { enableShadows, makeGlowMaterial, positionTrack, rotationTrack, scaleTrack } from '../enemies/animHelpers.js';
import { VoxelGrid } from '../enemies/voxelBuilder.js';
import { TC, buildOpenArchBase, makeTurretMat } from './turretsCore.js';
import {
  createTinyCrewMember,
  makeChannelerTracks,
  makeGuardBeatTracks,
  makeHeraldTracks,
  makeMechanicTracks,
  makeOperatorTracks,
  makeTurretLifecycleClips,
} from './turretCrew.js';

const V = 0.062;

// ============================================================================
// 8. RIFT CANNON TURRET — REACTOR DE ENERGÍA DIMENSIONAL DENTRO DE LA BASE CARGANDO EL RAYO!
// ============================================================================
export function buildRiftCannonTurret() {
  const root = new THREE.Group();
  root.name = 'RiftCannonTurret_Root';
  const { material: mat, colorCount } = makeTurretMat('Mat_RiftCannonVoxel');
  const riftGlow = makeGlowMaterial('Mat_RiftOrb', 0xe048ff, 0xa800e8, 2.3);

  const base = new THREE.Group();
  base.name = 'Base';
  const bg = new VoxelGrid();
  buildOpenArchBase(bg, TC.IRON, TC.STONE_D, TC.VIOLET, 10, true);
  // 4 bobinas internas de obsidiana canalizando el rayo dimensional hacia arriba
  for (const sx of [-3, 3]) {
    for (const sz of [-3, 3]) {
      bg.fillBox(sx, 2, sz, sx, 7, sz, TC.IRON);
      bg.set(sx, 8, sz, TC.VIOLET);
    }
  }
  base.add(bg.buildMesh('BaseMesh', mat, V, [0.5, 0, 0.5], colorCount));

  // Reactor central + rayo vertical violeta subiendo desde la base hasta el cañón!
  const innerReactor = new THREE.Mesh(new THREE.BoxGeometry(2.6 * V, 2.6 * V, 2.6 * V), riftGlow);
  innerReactor.name = 'RiftReactor';
  innerReactor.position.set(0, 4.2 * V, 0);
  base.add(innerReactor);

  const innerBeam = new THREE.Mesh(new THREE.BoxGeometry(1.3 * V, 9.5 * V, 1.3 * V), riftGlow);
  innerBeam.name = 'RiftChargeBeam';
  innerBeam.position.set(0, 7.2 * V, 0);
  base.add(innerBeam);
  root.add(base);

  // Técnico arcano ADENTRO de la base canalizando la carga del rayo!
  const helper1 = createTinyCrewMember('Helper1', { role: 'arcane', prop: 'rift' });
  root.add(helper1);

  const head = new THREE.Group();
  head.name = 'TurretHead';
  head.position.set(0, 11.2 * V, 0);
  root.add(head);

  const hg = new VoxelGrid();
  hg.fillBox(-4, 0, -5, 4, 5, 2, TC.IRON);
  hg.fillBox(-3, 5, -4, 3, 6, 1, TC.VIOLET);
  hg.fillBox(-4, 0, -9, 4, 0, -5, TC.IRON);
  hg.fillBoxSymX(4, 1, -9, 4, 3, -6, TC.VIOLET);
  // Doble riel acelerador dimensional más detallado con anillos de enfoque
  hg.fillBoxSymX(3, 1, 2, 4, 3, 12, TC.IRON);
  hg.fillBoxSymX(3, 2, 4, 3, 2, 11, TC.VIOLET);
  hg.fillBoxSymX(4, 1, 6, 5, 3, 7, TC.STEEL_D);
  hg.fillBoxSymX(4, 1, 10, 5, 3, 11, TC.VIOLET);
  head.add(hg.buildMesh('RiftChassisMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const op = createTinyCrewMember('Op', { role: 'arcane', prop: 'none' });
  op.position.set(0, 0.6 * V, -7.2 * V);
  head.add(op);

  const orb = new THREE.Mesh(new THREE.BoxGeometry(2.5 * V, 2.5 * V, 2.5 * V), riftGlow);
  orb.name = 'Crystal';
  orb.position.set(0, 2.5 * V, 6.8 * V);
  head.add(orb);

  const proj = new THREE.Group();
  proj.name = 'Projectile';
  proj.position.set(0, 2.5 * V, 12 * V);
  proj.scale.setScalar(0.001);
  proj.add(new THREE.Mesh(new THREE.BoxGeometry(3.2 * V, 3.2 * V, 3.2 * V), riftGlow));
  proj.add(new THREE.Mesh(
    new THREE.RingGeometry(2.4 * V, 3.4 * V, 8),
    new THREE.MeshBasicMaterial({ color: 0xf58bff, side: THREE.DoubleSide })
  ));
  head.add(proj);

  const firePoint = new THREE.Group();
  firePoint.name = 'FirePoint';
  firePoint.position.set(0, 2.5 * V, 13 * V);
  head.add(firePoint);

  enableShadows(root);

  const idle = new THREE.AnimationClip('Idle', 3.4, [
    rotationTrack('TurretHead', [0, 1.7, 3.4], [[0, -24, 0], [0, 24, 0], [0, -24, 0]]),
    rotationTrack('Crystal', [0, 1.7, 3.4], [[0, 0, 0], [45, 180, 45], [0, 360, 0]]),
    rotationTrack('RiftReactor', [0, 1.7, 3.4], [[0, 0, 0], [0, -180, 0], [0, -360, 0]]),
    scaleTrack('RiftChargeBeam', [0, 1.7, 3.4], [[0.8, 1, 0.8], [1.25, 1, 1.25], [0.8, 1, 0.8]]),
    scaleTrack('Projectile', [0, 3.4], [0.001, 0.001]),
    ...makeOperatorTracks('Op', 3.4, false, 'gunner'),
    ...makeChannelerTracks('Helper1', [-2.8 * V, 1.6 * V, 3.2 * V], 145, 3.4, false),
  ]);

  const fire = new THREE.AnimationClip('Fire', 1.15, [
    scaleTrack('RiftReactor', [0, 0.25, 0.4, 1.15], [1, 1.65, 0.8, 1]),
    scaleTrack('RiftChargeBeam', [0, 0.25, 0.4, 1.15], [[0.9, 1, 0.9], [1.8, 1, 1.8], [0.6, 1, 0.6], [0.9, 1, 0.9]]),
    scaleTrack('Crystal', [0, 0.25, 0.34, 0.65, 1.15], [1, 1.55, 0.25, 0.8, 1]),
    rotationTrack('Crystal', [0, 0.55, 1.15], [[0, 0, 0], [180, 360, 0], [360, 720, 0]]),
    positionTrack('Projectile', [0, 0.28, 0.88, 0.94, 1.15], [[0, 2.5 * V, 11 * V], [0, 2.5 * V, 13 * V], [0, 2.5 * V, 76 * V], [0, 2.5 * V, 11 * V], [0, 2.5 * V, 11 * V]]),
    rotationTrack('Projectile', [0, 0.28, 0.88], [[0, 0, 0], [0, 0, 90], [0, 0, 540]]),
    scaleTrack('Projectile', [0, 0.28, 0.34, 0.82, 0.92, 1.15], [0.001, 0.001, 1.2, 1.35, 0.001, 0.001]),
    ...makeOperatorTracks('Op', 1.15, true, 'gunner'),
    ...makeChannelerTracks('Helper1', [-2.8 * V, 1.6 * V, 3.2 * V], 145, 1.15, true),
  ]);

  const lifecycle = makeTurretLifecycleClips({
    headName: 'TurretHead',
    headY: 11.2 * V,
    crewNames: ['Op', 'Helper1'],
    projectileNames: ['Projectile'],
  });

  return { group: root, animations: [idle, fire, ...lifecycle], joints: ['TurretHead', 'Crystal', 'RiftReactor', 'Op', 'Helper1'] };
}

// ============================================================================
// 9. WAR BANNER TURRET — Base abierta con armería y tambor de guerra + bandera sin colisión
// ============================================================================
export function buildWarBannerTurret() {
  const root = new THREE.Group();
  root.name = 'WarBannerTurret_Root';
  const { material: mat, colorCount } = makeTurretMat('Mat_WarBannerVoxel');
  const fireGlow = makeGlowMaterial('Mat_BannerBrazier', 0xff8c24, 0xe84800, 1.9);

  const base = new THREE.Group();
  base.name = 'Base';
  const bg = new VoxelGrid();
  buildOpenArchBase(bg, TC.STONE, TC.STONE_D, TC.RED, 8, false);
  // Tambor de guerra y armero con escudos dentro de la base abierta!
  bg.fillBox(-2, 2, -2, 2, 4, 2, TC.WOOD_L);
  bg.fillBox(-2, 4, -2, 2, 4, 2, TC.MARBLE); // Parche del tambor
  bg.fillBoxSymX(5, 9, 5, 5, 10, 5, TC.IRON); // Braseros en esquinas frontales
  // Mástil central en z=0 + travesaño adelantado en z=+1 para cero colisión
  bg.fillBox(0, 9, 0, 0, 27, 0, TC.WOOD_D);
  bg.fillBox(-1, 27, -1, 1, 28, 1, TC.GOLD);
  bg.set(0, 29, 0, TC.GOLD);
  bg.fillBox(-5, 25, 1, 5, 25, 1, TC.GOLD);
  base.add(bg.buildMesh('BannerStandMesh', mat, V, [0.5, 0, 0.5], colorCount));

  for (const s of [1, -1]) {
    const fl = new THREE.Mesh(new THREE.BoxGeometry(1.4 * V, 1.8 * V, 1.4 * V), fireGlow);
    fl.position.set(s * 5 * V, 11.8 * V, 5 * V);
    base.add(fl);
  }
  root.add(base);

  const helper1 = createTinyCrewMember('Helper1', { role: 'fire', prop: 'torch' });
  const helper2 = createTinyCrewMember('Helper2', { role: 'engineer', prop: 'wrench' });
  root.add(helper1, helper2);

  const banner = new THREE.Group();
  banner.name = 'TurretHead';
  banner.position.set(0, 25 * V, 1.45 * V);
  root.add(banner);

  const flg = new VoxelGrid();
  flg.fillBox(-4, -11, 0, 4, -1, 0, TC.RED);
  flg.clearBox(-1, -11, 0, 1, -10, 0);
  flg.clear(0, -9, 0);
  flg.fillBox(-4, -1, 0, 4, -1, 0, TC.GOLD);
  flg.fillBox(0, -8, 0, 0, -3, 0, TC.GOLD);
  flg.fillBox(-2, -5, 0, 2, -5, 0, TC.GOLD);
  banner.add(flg.buildMesh('BannerClothMesh', mat, V, [0.5, 0.5, 0.5], colorCount));

  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.62, 16),
    new THREE.MeshBasicMaterial({ color: 0xffb830, side: THREE.DoubleSide })
  );
  auraRing.name = 'Projectile';
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.set(0, 0.14, 0);
  auraRing.scale.setScalar(0.001);
  root.add(auraRing);

  enableShadows(root);

  const idle = new THREE.AnimationClip('Idle', 3.4, [
    rotationTrack('TurretHead', [0, 0.85, 1.7, 2.55, 3.4], [[-4, 0, 0], [-14, 4, 0], [-6, 0, 0], [-16, -4, 0], [-4, 0, 0]]),
    scaleTrack('Projectile', [0, 3.4], [0.001, 0.001]),
    ...makeHeraldTracks('Helper1', [0.76, 0, 0.65], 15, 3.4, false),
    ...makeGuardBeatTracks('Helper2', [-0.78, 0, 0.55], [-0.78, 0, -0.55], 180, 0, 3.4, false),
  ]);

  const pulse = new THREE.AnimationClip('Fire', 1.2, [
    rotationTrack('TurretHead', [0, 0.3, 0.6, 0.9, 1.2], [[-6, 0, 0], [-26, 8, 0], [-10, -8, 0], [-22, 6, 0], [-6, 0, 0]]),
    scaleTrack('Projectile', [0, 0.08, 0.95, 1.05, 1.2], [0.001, 0.8, 3.2, 0.001, 0.001]),
    positionTrack('Projectile', [0, 0.95, 1.2], [[0, 0.14, 0], [0, 0.55, 0], [0, 0.14, 0]]),
    ...makeHeraldTracks('Helper1', [0.76, 0, 0.65], 0, 1.2, true),
    ...makeGuardBeatTracks('Helper2', [-0.78, 0, 0.55], [-0.78, 0, -0.55], 180, 0, 1.2, true),
  ]);

  const lifecycle = makeTurretLifecycleClips({
    headName: 'TurretHead',
    headY: 25 * V,
    headZ: 1.45 * V,
    crewNames: ['Helper1', 'Helper2'],
    projectileNames: ['Projectile'],
  });

  return { group: root, animations: [idle, pulse, ...lifecycle], joints: ['TurretHead', 'Helper1', 'Helper2'] };
}

// ============================================================================
// 10. PURIFIER TURRET — IGLESIA EN MINIATURA DENTRO DE LA BASE CON ACÓLITOS REZANDO CARGANDO EL PODER!
// ============================================================================
export function buildPurifierTurret() {
  const root = new THREE.Group();
  root.name = 'PurifierTurret_Root';
  const { material: mat, colorCount } = makeTurretMat('Mat_PurifierVoxel');
  const sunGlow = makeGlowMaterial('Mat_PurifierLight', 0xfff6c2, 0xffd23f, 2.4);

  const base = new THREE.Group();
  base.name = 'Base';
  const bg = new VoxelGrid();
  buildOpenArchBase(bg, TC.MARBLE, TC.GOLD, TC.GOLD, 11, true);
  // IGLESIA INTERIOR: altar dorado en el fondo, cruz sagrada, bancas y vitrales azules/dorados!
  bg.fillBox(-3, 2, -4, 3, 4, -2, TC.MARBLE);
  bg.fillBox(-3, 4, -4, 3, 4, -2, TC.GOLD);     // Altar dorado
  bg.fillBox(0, 5, -4, 0, 9, -4, TC.GOLD);      // Cruz del altar
  bg.fillBox(-2, 7, -4, 2, 7, -4, TC.GOLD);
  // Bancas de madera a los lados dentro de la capilla
  bg.fillBox(-4, 2, 2, -2, 2, 4, TC.WOOD_L);
  bg.fillBox(2, 2, 2, 4, 2, 4, TC.WOOD_L);
  // Campanario / columnas superiores de mármol y oro sosteniendo el prisma solar
  for (const sx of [-4, 4]) {
    for (const sz of [-4, 4]) {
      bg.fillBox(sx, 12, sz, sx, 19, sz, TC.MARBLE);
      bg.set(sx, 20, sz, TC.GOLD);
    }
  }
  base.add(bg.buildMesh('SanctuaryChurchMesh', mat, V, [0.5, 0, 0.5], colorCount));

  // Cáliz sagrado y haz de oración dorado subiendo desde el altar hacia el prisma solar!
  const chalice = new THREE.Mesh(new THREE.BoxGeometry(1.8 * V, 2.2 * V, 1.8 * V), sunGlow);
  chalice.name = 'HolyAltar';
  chalice.position.set(0, 5.5 * V, -3 * V);
  base.add(chalice);

  const prayerBeam = new THREE.Mesh(new THREE.BoxGeometry(1.3 * V, 14 * V, 1.3 * V), sunGlow);
  prayerBeam.name = 'HolyBeam';
  prayerBeam.position.set(0, 12.5 * V, 0);
  base.add(prayerBeam);
  root.add(base);

  // 2 Acólitos REZANDO ADENTRO de la iglesia frente al altar, cargando el poder dorado!
  const helper1 = createTinyCrewMember('Helper1', { role: 'acolyte', prop: 'crystal' });
  const helper2 = createTinyCrewMember('Helper2', { role: 'acolyte', prop: 'torch' });
  root.add(helper1, helper2);

  const head = new THREE.Group();
  head.name = 'TurretHead';
  head.position.set(0, 22 * V, 0);
  root.add(head);

  const prism = new THREE.Group();
  prism.name = 'Crystal';
  head.add(prism);

  const pg = new VoxelGrid();
  pg.set(0, 3, 0, 0);
  pg.fillBox(-1, 1, -1, 1, 2, 1, 0);
  pg.fillBox(-2, -1, -2, 2, 0, 2, 0);
  pg.fillBox(-1, -2, -1, 1, -2, 1, 0);
  pg.set(0, -3, 0, 0);
  prism.add(pg.buildMesh('SolarPrismMesh', sunGlow, V, [0.5, 0.5, 0.5], 1));

  const hg = new VoxelGrid();
  for (let i = -4; i <= 4; i++) {
    hg.set(i, 0, -4, TC.GOLD);
    hg.set(i, 0, 4, TC.GOLD);
    hg.set(-4, 0, i, TC.GOLD);
    hg.set(4, 0, i, TC.GOLD);
  }
  head.add(hg.buildMesh('PurifierRingMesh', mat, V, [0.5, 0.5, 0.5], colorCount));

  const beam = new THREE.Mesh(new THREE.BoxGeometry(1.8 * V, 1.8 * V, 26 * V), sunGlow);
  beam.name = 'Projectile';
  beam.position.set(0, 22 * V, 16 * V);
  beam.scale.setScalar(0.001);
  root.add(beam);

  const firePoint = new THREE.Group();
  firePoint.name = 'FirePoint';
  firePoint.position.set(0, 22 * V, 0);
  root.add(firePoint);

  enableShadows(root);

  const idle = new THREE.AnimationClip('Idle', 3.0, [
    rotationTrack('TurretHead', [0, 1.5, 3.0], [[14, 0, 0], [14, 180, 0], [14, 360, 0]]),
    rotationTrack('Crystal', [0, 1.5, 3.0], [[0, 0, 0], [0, -180, 0], [0, -360, 0]]),
    scaleTrack('HolyBeam', [0, 1.5, 3.0], [[0.7, 1, 0.7], [1.2, 1, 1.2], [0.7, 1, 0.7]]),
    scaleTrack('Projectile', [0, 3.0], [0.001, 0.001]),
    // Acólitos rezando/canalizando ADENTRO de la capilla mirando hacia el altar (-Z = 180°)!
    ...makeChannelerTracks('Helper1', [2.6 * V, 1.6 * V, 1.8 * V], 160, 3.0, false),
    ...makeChannelerTracks('Helper2', [-2.6 * V, 1.6 * V, 1.8 * V], -160, 3.0, false),
  ]);

  const fire = new THREE.AnimationClip('Fire', 0.9, [
    scaleTrack('Crystal', [0, 0.15, 0.55, 0.9], [1, 1.55, 1.35, 1]),
    scaleTrack('HolyBeam', [0, 0.15, 0.55, 0.9], [[0.9, 1, 0.9], [1.9, 1, 1.9], [1.4, 1, 1.4], [0.9, 1, 0.9]]),
    rotationTrack('Crystal', [0, 0.45, 0.9], [[0, 0, 0], [0, -360, 0], [0, -720, 0]]),
    positionTrack('Projectile', [0, 0.1, 0.65, 0.72, 0.9], [[0, 22 * V, 14 * V], [0, 22 * V, 18 * V], [0, 22 * V, 72 * V], [0, 22 * V, 14 * V], [0, 22 * V, 14 * V]]),
    scaleTrack('Projectile', [0, 0.08, 0.58, 0.68, 0.9], [0.001, 1.25, 1.0, 0.001, 0.001]),
    ...makeChannelerTracks('Helper1', [2.6 * V, 1.6 * V, 1.8 * V], 160, 0.9, true),
    ...makeChannelerTracks('Helper2', [-2.6 * V, 1.6 * V, 1.8 * V], -160, 0.9, true),
  ]);

  const lifecycle = makeTurretLifecycleClips({
    headName: 'TurretHead',
    headY: 22 * V,
    crewNames: ['Helper1', 'Helper2'],
    projectileNames: ['Projectile'],
  });

  return { group: root, animations: [idle, fire, ...lifecycle], joints: ['TurretHead', 'Crystal', 'Helper1', 'Helper2'] };
}

// ============================================================================
// 11. GUILLOTINE TURRET — Base abierta con contrapeso y engranajes de polea sincronizados!
// ============================================================================
export function buildGuillotineTurret() {
  const root = new THREE.Group();
  root.name = 'GuillotineTurret_Root';
  const { material: mat, colorCount } = makeTurretMat('Mat_GuillotineVoxel');
  const slashGlow = makeGlowMaterial('Mat_GuillotineSlash', 0xff3b48, 0xd80018, 2.2);

  const base = new THREE.Group();
  base.name = 'Base';
  const bg = new VoxelGrid();
  buildOpenArchBase(bg, TC.WOOD_D, TC.IRON, TC.RED, 8, true);
  // Postes altos del marco + poleas superiores + tajo
  bg.fillBoxSymX(5, 9, -1, 5, 26, 1, TC.WOOD_D);
  bg.fillBoxSymX(5, 9, 0, 5, 25, 0, TC.IRON);
  bg.fillBox(-6, 26, -2, 6, 28, 2, TC.WOOD_D);
  bg.fillBox(-6, 28, -2, 6, 28, 2, TC.IRON);
  bg.set(0, 29, 0, TC.RED);
  bg.fillBox(-3, 9, -2, 3, 10, 2, TC.WOOD_L);
  bg.fillBox(-6, 9, 2, -6, 12, 2, TC.IRON);
  base.add(bg.buildMesh('FrameMesh', mat, V, [0.5, 0, 0.5], colorCount));

  // Contrapeso de piedra/hierro DENTRO de la base que sube cuando cae la cuchilla!
  const cw = new VoxelGrid().fillBox(0, 0, 0, 3, 2, 2, TC.IRON)
    .buildMesh('Counterweight', mat, V, [2, 1.5, 1.5], colorCount);
  cw.position.set(0, 4 * V, 0);
  base.add(cw);

  const op = createTinyCrewMember('Op', { role: 'dark', prop: 'none' });
  op.position.set(-5.8 * V, 9 * V, 3.6 * V);
  op.rotation.y = Math.PI;
  base.add(op);
  root.add(base);

  const helper1 = createTinyCrewMember('Helper1', { role: 'dark', prop: 'wrench' });
  root.add(helper1);

  const blade = new THREE.Group();
  blade.name = 'TurretHead';
  blade.position.set(0, 21 * V, 0);
  root.add(blade);

  const blg = new VoxelGrid();
  blg.fillBox(-4, 2, -1, 4, 4, 1, TC.IRON);
  for (let x = -4; x <= 4; x++) {
    const bottomY = Math.round(-3 + (x + 4) * 0.35);
    blg.fillBox(x, bottomY, 0, x, 1, 0, TC.STEEL_L);
    blg.set(x, bottomY, 0, TC.MARBLE);
  }
  blade.add(blg.buildMesh('GuillotineBladeMesh', mat, V, [0.5, 0.5, 0.5], colorCount));

  const slashWave = new THREE.Mesh(new THREE.BoxGeometry(9 * V, 1.4 * V, 3 * V), slashGlow);
  slashWave.name = 'Projectile';
  slashWave.position.set(0, 11 * V, 4 * V);
  slashWave.scale.setScalar(0.001);
  root.add(slashWave);

  enableShadows(root);

  const idle = new THREE.AnimationClip('Idle', 3.0, [
    positionTrack('TurretHead', [0, 1.5, 3.0], [[0, 21 * V, 0], [0, 22.2 * V, 0], [0, 21 * V, 0]]),
    positionTrack('Counterweight', [0, 1.5, 3.0], [[0, 4 * V, 0], [0, 3.2 * V, 0], [0, 4 * V, 0]]),
    scaleTrack('Projectile', [0, 3.0], [0.001, 0.001]),
    ...makeOperatorTracks('Op', 3.0, false, 'winch'),
    ...makeMechanicTracks('Helper1', [0.76, 0, 0.15], -90, 3.0, false),
  ]);

  const execute = new THREE.AnimationClip('Fire', 1.25, [
    positionTrack('TurretHead', [0, 0.16, 0.28, 0.6, 1.25], [[0, 21 * V, 0], [0, 22.6 * V, 0], [0, 12.2 * V, 0], [0, 12.2 * V, 0], [0, 21 * V, 0]]),
    positionTrack('Counterweight', [0, 0.16, 0.28, 0.6, 1.25], [[0, 3.5 * V, 0], [0, 2.8 * V, 0], [0, 6.8 * V, 0], [0, 6.8 * V, 0], [0, 3.5 * V, 0]]),
    positionTrack('Projectile', [0, 0.28, 0.85, 0.92, 1.25], [[0, 11 * V, 3 * V], [0, 11 * V, 6 * V], [0, 10 * V, 66 * V], [0, 11 * V, 3 * V], [0, 11 * V, 3 * V]]),
    scaleTrack('Projectile', [0, 0.26, 0.32, 0.8, 0.88, 1.25], [0.001, 0.001, 1.2, 1.5, 0.001, 0.001]),
    ...makeOperatorTracks('Op', 1.25, true, 'winch'),
    ...makeMechanicTracks('Helper1', [0.76, 0, 0.15], -90, 1.25, true),
  ]);

  const lifecycle = makeTurretLifecycleClips({
    headName: 'TurretHead',
    headY: 21 * V,
    crewNames: ['Op', 'Helper1'],
    projectileNames: ['Projectile'],
  });

  return { group: root, animations: [idle, execute, ...lifecycle], joints: ['TurretHead', 'Op', 'Helper1'] };
}

// ============================================================================
// 12. REAPER TURRET — REDISEÑO COMPLETO! Cripta con caldero de almas + Estatua de LA PARCA blandiendo gran guadaña!
// ============================================================================
export function buildReaperTurret() {
  const root = new THREE.Group();
  root.name = 'ReaperTurret_Root';
  const { material: mat, colorCount } = makeTurretMat('Mat_ReaperTurretVoxel');
  const soulGlow = makeGlowMaterial('Mat_ReaperSoul', 0x42ff96, 0x00d860, 2.3);

  const base = new THREE.Group();
  base.name = 'Base';
  const bg = new VoxelGrid();
  buildOpenArchBase(bg, TC.STONE_D, TC.IRON, TC.GREEN, 10, true);
  // Caldero de almas en el centro de la cripta abierta + runas verdes en esquinas
  bg.fillBox(-3, 2, -3, 3, 4, 3, TC.IRON);
  bg.clearBox(-2, 3, -2, 2, 4, 2);
  base.add(bg.buildMesh('CryptBaseMesh', mat, V, [0.5, 0, 0.5], colorCount));

  // Brillo verde de almas burbujeando dentro del caldero de la cripta!
  const cauldronGlow = new THREE.Mesh(new THREE.BoxGeometry(3.8 * V, 2.2 * V, 3.8 * V), soulGlow);
  cauldronGlow.name = 'SoulCauldron';
  cauldronGlow.position.set(0, 4.2 * V, 0);
  base.add(cauldronGlow);
  root.add(base);

  // Acólito oscuro dentro de la cripta canalizando almas + guardia afuera
  const helper1 = createTinyCrewMember('Helper1', { role: 'dark', prop: 'crystal' });
  const helper2 = createTinyCrewMember('Helper2', { role: 'dark', prop: 'torch' });
  root.add(helper1, helper2);

  // ESTATUA/TORRE DE LA PARCA (GRIM REAPER) giratoria encima de la cripta!
  const reaper = new THREE.Group();
  reaper.name = 'TurretHead';
  reaper.position.set(0, 11 * V, 0);
  root.add(reaper);

  const rg = new VoxelGrid();
  // Túnica encapuchada de la Parca con costillas visibles y hombreras afiladas
  rg.fillBox(-4, 0, -3, 4, 9, 3, TC.IRON);
  rg.fillBox(-2, 3, 3, 2, 8, 3, TC.STONE_D);
  rg.fillBox(-2, 4, 3, 2, 4, 3, TC.MARBLE); // Costillas óseas
  rg.fillBox(-2, 6, 3, 2, 6, 3, TC.MARBLE);
  rg.fillBox(-2, 8, 3, 2, 8, 3, TC.MARBLE);
  rg.fillBox(-5, 8, -3, 5, 10, 3, TC.IRON);
  rg.setSymX(5, 11, 0, TC.GREEN);
  // Capucha sombría profunda con calavera interior
  rg.fillBox(-3, 10, -4, 3, 16, 3, TC.IRON);
  rg.clearBox(-2, 11, 2, 2, 14, 3);
  rg.fillBox(-2, 11, -1, 2, 14, 1, TC.MARBLE); // Calavera oculta
  rg.fillBox(-2, 17, -5, 2, 18, 0, TC.IRON);   // Punta de capucha
  reaper.add(rg.buildMesh('ReaperBodyMesh', mat, V, [0.5, 0, 0.5], colorCount));

  // Ojos esmeralda penetrantes bajo la capucha!
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.9 * V, 0.9 * V, 0.6 * V), soulGlow);
  eyeL.position.set(1.1 * V, 13 * V, 1.5 * V);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.9 * V, 0.9 * V, 0.6 * V), soulGlow);
  eyeR.position.set(-1.1 * V, 13 * V, 1.5 * V);
  reaper.add(eyeL, eyeR);

  // Brazo articulado de la Parca sosteniendo una GRAN GUADAÑA DE LA MUERTE!
  const scytheArm = new THREE.Group();
  scytheArm.name = 'ScytheArm';
  scytheArm.position.set(-5.8 * V, 9 * V, 1 * V);
  reaper.add(scytheArm);

  const sg = new VoxelGrid();
  sg.fillBox(-1, -5, -1, 1, 1, 1, TC.IRON);
  sg.fillBox(-1, -6, 0, 1, -5, 2, TC.MARBLE); // Mano esquelética
  // Gran mango negro + enorme hoja curva esmeralda y acero!
  sg.fillBox(0, -14, 2, 0, 12, 2, TC.IRON);
  sg.fillBox(0, 10, 2, 0, 12, 5, TC.STEEL_L);
  sg.fillBox(0, 9, 5, 0, 12, 11, TC.STEEL_L);
  sg.fillBox(0, 7, 10, 0, 11, 14, TC.GREEN); // Filo espectral curvo hacia abajo!
  sg.fillBox(0, 4, 13, 0, 8, 15, TC.GREEN);
  sg.set(0, 3, 14, TC.GREEN);
  scytheArm.add(sg.buildMesh('DeathScytheMesh', mat, V, [0.5, 0.5, 0.5], colorCount));

  // Gran onda de corte esmeralda disparada por el guadañazo!
  const crescent = new THREE.Group();
  crescent.name = 'Projectile';
  crescent.position.set(0, 16 * V, 10 * V);
  crescent.scale.setScalar(0.001);
  const cg = new VoxelGrid();
  cg.fillBox(-5, 0, 0, 5, 1, 1, 0);
  cg.fillBox(-7, 0, -2, -5, 1, -1, 0);
  cg.fillBox(5, 0, -2, 7, 1, -1, 0);
  crescent.add(cg.buildMesh('CrescentSlashMesh', soulGlow, V, [0.5, 0.5, 0.5], 1));
  root.add(crescent);

  enableShadows(root);

  const idle = new THREE.AnimationClip('Idle', 3.2, [
    rotationTrack('TurretHead', [0, 1.6, 3.2], [[0, -22, 0], [0, 22, 0], [0, -22, 0]]),
    rotationTrack('ScytheArm', [0, 1.6, 3.2], [[-12, 0, 0], [-24, -10, -8], [-12, 0, 0]]),
    scaleTrack('SoulCauldron', [0, 1.6, 3.2], [1, 1.2, 1]),
    scaleTrack('Projectile', [0, 3.2], [0.001, 0.001]),
    ...makeChannelerTracks('Helper1', [-2.6 * V, 1.6 * V, 3.0 * V], 150, 3.2, false),
    ...makeHeraldTracks('Helper2', [0.78, 0, 0.45], -20, 3.2, false),
  ]);

  // GUADAÑAZO BRUTAL lanzando la onda esmeralda!
  const slashFire = new THREE.AnimationClip('Fire', 1.05, [
    rotationTrack('TurretHead', [0, 0.25, 0.48, 0.78, 1.05], [[0, 0, 0], [0, -45, 0], [0, 48, 0], [0, 32, 0], [0, 0, 0]]),
    rotationTrack('ScytheArm', [0, 0.25, 0.48, 0.78, 1.05], [[-12, 0, 0], [-65, -45, -32], [-78, 62, 18], [-60, 40, 10], [-12, 0, 0]]),
    scaleTrack('SoulCauldron', [0, 0.25, 0.5, 1.05], [1, 1.5, 1.2, 1]),
    positionTrack('Projectile', [0, 0.44, 0.94, 1.0, 1.05], [[0, 16 * V, 10 * V], [0, 16 * V, 16 * V], [0, 16 * V, 78 * V], [0, 16 * V, 10 * V], [0, 16 * V, 10 * V]]),
    scaleTrack('Projectile', [0, 0.42, 0.48, 0.88, 0.96, 1.05], [0.001, 0.001, 1.2, 1.65, 0.001, 0.001]),
    ...makeChannelerTracks('Helper1', [-2.6 * V, 1.6 * V, 3.0 * V], 150, 1.05, true),
    ...makeHeraldTracks('Helper2', [0.78, 0, 0.45], 0, 1.05, true),
  ]);

  const lifecycle = makeTurretLifecycleClips({
    headName: 'TurretHead',
    headY: 11 * V,
    crewNames: ['Helper1', 'Helper2'],
    projectileNames: ['Projectile'],
  });

  return { group: root, animations: [idle, slashFire, ...lifecycle], joints: ['TurretHead', 'ScytheArm', 'Helper1', 'Helper2'] };
}

// ============================================================================
// 13. WARDEN TURRET — PROYECTOR DE DOMO ESCUDO ANTI-EMP (base abierta con reactor + domo translúcido!)
// ============================================================================
export function buildWardenTurret() {
  const root = new THREE.Group();
  root.name = 'WardenTurret_Root';
  const { material: mat, colorCount } = makeTurretMat('Mat_WardenTurretVoxel');
  const beaconGlow = makeGlowMaterial('Mat_WardenBeacon', 0x55d8ff, 0x1098ff, 2.2);

  const base = new THREE.Group();
  base.name = 'Base';
  const bg = new VoxelGrid();
  buildOpenArchBase(bg, TC.STONE, TC.STEEL_D, TC.BLUE, 10, true);
  // 4 escudos rúnicos azules/dorados en los pilares exteriores + 4 antenas proyectoras de domo arriba
  bg.fillBox(-2, 4, 6, 2, 8, 6, TC.BLUE);
  bg.fillBox(0, 5, 6, 0, 7, 6, TC.GOLD);
  bg.fillBox(-2, 4, -6, 2, 8, -6, TC.BLUE);
  bg.fillBox(0, 5, -6, 0, 7, -6, TC.GOLD);
  for (const sx of [-5, 5]) {
    for (const sz of [-5, 5]) {
      bg.fillBox(sx, 11, sz, sx, 16, sz, TC.STEEL_D);
      bg.set(sx, 17, sz, TC.GOLD);
    }
  }
  // Consola de escudo dentro de la base
  bg.fillBox(-2, 2, -2, 2, 4, 2, TC.STEEL_D);
  base.add(bg.buildMesh('MonolithMesh', mat, V, [0.5, 0, 0.5], colorCount));

  const reactor = new THREE.Mesh(new THREE.BoxGeometry(2.6 * V, 2.6 * V, 2.6 * V), beaconGlow);
  reactor.name = 'ShieldReactor';
  reactor.position.set(0, 5.8 * V, 0);
  base.add(reactor);
  root.add(base);

  // Ingeniero operando el reactor de escudo DENTRO de la base + centinela vigilando afuera!
  const helper1 = createTinyCrewMember('Helper1', { role: 'engineer', prop: 'wrench' });
  const helper2 = createTinyCrewMember('Helper2', { role: 'engineer', prop: 'torch' });
  root.add(helper1, helper2);

  const beacon = new THREE.Group();
  beacon.name = 'TurretHead';
  beacon.position.set(0, 17 * V, 0);
  root.add(beacon);

  beacon.add(new THREE.Mesh(new THREE.BoxGeometry(3.4 * V, 3.4 * V, 3.4 * V), beaconGlow));

  // Domo escudo protector translúcido que visualiza claramente su rol anti-EMP!
  const domeMat = new THREE.MeshStandardMaterial({
    name: 'Mat_WardenShieldDome',
    color: 0x45d8ff,
    emissive: 0x0088ff,
    emissiveIntensity: 0.7,
    transparent: true,
    opacity: 0.22,
    roughness: 0.15,
    wireframe: false,
    depthWrite: false,
  });
  const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1.18, 1), domeMat);
  dome.name = 'ShieldDome';
  dome.position.set(0, 0.72, 0);
  root.add(dome);

  const shieldPulse = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.75, 6),
    new THREE.MeshBasicMaterial({ color: 0x55d8ff, side: THREE.DoubleSide })
  );
  shieldPulse.name = 'Projectile';
  shieldPulse.rotation.x = -Math.PI / 2;
  shieldPulse.position.set(0, 0.25, 0);
  shieldPulse.scale.setScalar(0.001);
  root.add(shieldPulse);

  enableShadows(root);

  const idle = new THREE.AnimationClip('Idle', 3.4, [
    positionTrack('TurretHead', [0, 1.7, 3.4], [[0, 17 * V, 0], [0, 18.8 * V, 0], [0, 17 * V, 0]]),
    rotationTrack('TurretHead', [0, 1.7, 3.4], [[0, 0, 0], [0, 180, 0], [0, 360, 0]]),
    rotationTrack('ShieldDome', [0, 1.7, 3.4], [[0, 0, 0], [0, -180, 0], [0, -360, 0]]),
    scaleTrack('ShieldDome', [0, 1.7, 3.4], [1, 1.06, 1]),
    scaleTrack('Projectile', [0, 3.4], [0.001, 0.001]),
    ...makeMechanicTracks('Helper1', [-2.8 * V, 1.6 * V, 2.8 * V], 140, 3.4, false),
    ...makeGuardBeatTracks('Helper2', [0.8, 0, 0.55], [0.8, 0, -0.55], 180, 0, 3.4, false),
  ]);

  const pulse = new THREE.AnimationClip('Fire', 1.25, [
    positionTrack('TurretHead', [0, 0.25, 0.65, 1.25], [[0, 17 * V, 0], [0, 21 * V, 0], [0, 18.5 * V, 0], [0, 17 * V, 0]]),
    scaleTrack('TurretHead', [0, 0.25, 0.65, 1.25], [1, 1.45, 1.2, 1]),
    scaleTrack('ShieldDome', [0, 0.25, 0.85, 1.25], [1, 1.28, 1.15, 1]),
    scaleTrack('Projectile', [0, 0.12, 1.0, 1.12, 1.25], [0.001, 0.9, 3.5, 0.001, 0.001]),
    positionTrack('Projectile', [0, 1.0, 1.25], [[0, 0.22, 0], [0, 0.9, 0], [0, 0.22, 0]]),
    ...makeMechanicTracks('Helper1', [-2.8 * V, 1.6 * V, 2.8 * V], 140, 1.25, true),
    ...makeGuardBeatTracks('Helper2', [0.8, 0, 0.55], [0.8, 0, -0.55], 180, 0, 1.25, true),
  ]);

  const lifecycle = makeTurretLifecycleClips({
    headName: 'TurretHead',
    headY: 17 * V,
    crewNames: ['Helper1', 'Helper2'],
    projectileNames: ['Projectile'],
  });
  // Domo aparece al final de Build y se apaga al inicio de Destroy
  lifecycle[0].tracks.push(scaleTrack('ShieldDome', [0, 0.85, 1.15], [0.001, 0.001, 1]));
  lifecycle[1].tracks.push(scaleTrack('ShieldDome', [0, 0.25, 0.5, 1.25], [1, 1.25, 0.001, 0.001]));

  return { group: root, animations: [idle, pulse, ...lifecycle], joints: ['TurretHead', 'ShieldDome', 'Helper1', 'Helper2'] };
}
