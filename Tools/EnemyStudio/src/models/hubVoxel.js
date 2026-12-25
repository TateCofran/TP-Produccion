import * as THREE from 'three';
import { enableShadows, makeGlowMaterial } from '../enemies/animHelpers.js';
import { VoxelGrid, createVoxelPaletteMaterial } from '../enemies/voxelBuilder.js';
import { hash } from '../enemies/voxelDetail.js';
import { createHubWorkersSystem } from './hubWorkers.js';
import { createHubConveyorSystem } from './hubConveyorSystem.js';

const AV = 0.25; // Arquitectura monumental
const PV = 0.16; // Estatuas, plataforma circular y muebles grandes
const FV = 0.11; // Obelisco colgante y cadenas

const WELL_TONES = [[0x8fc0ff, 0x2f6bff], [0xff8fa6, 0xff2f5a]]; // Mortal y Shadow
const WELL_MOTES = 18;

const HUB_PALETTE = [
  '#8c877c', // 0: Piedra fortaleza clara
  '#746f65', // 1: Piedra fortaleza media
  '#5a564f', // 2: Piedra fortaleza sombra
  '#3e3c38', // 3: Piedra muy oscura
  '#9c9689', // 4: Piedra estatua clara
  '#7d786d', // 5: Piedra estatua media
  '#5d5951', // 6: Piedra estatua sombra
  '#4a3222', // 7: Madera puerta oscura
  '#352216', // 8: Madera puerta sombra
  '#c99636', // 9: Bronce / cadenas / herrajes
  '#e8c15a', // 10: Oro brillante
  '#c4644d', // 11: Roca rojiza exterior
  '#9c4738', // 12: Roca rojiza sombra
  '#f2f6fc', // 13: Nube blanca voxel
  '#1f2633', // 14: Piso sala losa oscura
  '#2b3446', // 15: Piso sala losa clara
  '#161b24', // 16: Plataforma circular obsidiana
  '#354052', // 17: Borde plataforma / anillo central
  '#d95d1e', // 18: Runa naranja cálida
  '#ff8a2e', // 19: Runa naranja brillante
  '#2c3848', // 20: Obelisco piedra oscura
  '#264b7a', // 21: Estandarte / tanque azul
  '#4a8ef2', // 22: Esencia azul clara
  '#8a7858', // 23: Latón / tanques alquímicos
  '#695a42', // 24: Latón oscuro
  '#5e432c', // 25: Madera vigas / estantes
  '#b8c4d4', // 26: Acero espadas
  '#c93838', // 27: Detalle rojo / forja
  '#e6d7b8', // 28: Pergamino
  '#0a0d16', // 29: Abismo profundo
];

const C = {
  ST_L: 0, ST_M: 1, ST_D: 2, ST_DD: 3,
  STAT_L: 4, STAT_M: 5, STAT_D: 6,
  WOOD: 7, WOOD_D: 8, BRASS: 9, GOLD: 10,
  RED_ROCK: 11, RED_D: 12, CLOUD: 13,
  FLOOR_D: 14, FLOOR_L: 15, PLAT_D: 16, PLAT_M: 17,
  RUNE_O: 18, RUNE_HI: 19, OBELISK: 20,
  BLUE_D: 21, BLUE_L: 22, TANK: 23, TANK_D: 24,
  CRATE: 25, STEEL: 26, RED: 27, PARCH: 28, VOID: 29,
};

let sharedHubMat = null;
function getHubMat() {
  if (!sharedHubMat) {
    sharedHubMat = createVoxelPaletteMaterial('Mat_ShadowRealmsHubVoxel', HUB_PALETTE, {
      kinds: `stone stone stone stone - - - wood wood metal metal leather leather - - - - - glow glow stone cloth glow
        metal metal wood metal cloth - glow`,
      roughness: 0.88,
      metalness: 0.08,
    });
    sharedHubMat.material.userData.shared = true;
  }
  return sharedHubMat;
}

// ============================================================================
// 1. EXTERIOR: ESTATUAS COLOSALES, FACHADA Y PUERTAS DOBLES
// ============================================================================
function buildGuardianStatue(mirror = 1) {
  const g = new VoxelGrid();
  g.fillBox(-10, 0, -9, 10, 3, 9, C.STAT_D);
  g.fillBox(-9, 4, -8, 9, 12, 8, C.STAT_M);
  g.fillBox(-10, 13, -9, 10, 15, 9, C.STAT_L);
  for (const sx of [-7, 0, 7]) {
    g.fillBox(sx - 1, 5, 9, sx + 1, 11, 9, C.STAT_L);
    g.fillBox(sx - 1, 5, -9, sx + 1, 11, -9, C.STAT_D);
  }
  g.fillBox(-6, 6, 8, 6, 10, 8, C.STAT_D);
  g.fillBox(-4, 7, 9, 4, 9, 9, C.STAT_M);

  g.fillBox(-7, 16, -4, -2, 24, 5, C.STAT_D);
  g.fillBox(2, 16, -4, 7, 24, 5, C.STAT_D);
  g.fillBox(-7, 16, 4, -2, 18, 6, C.STAT_M);
  g.fillBox(2, 16, 4, 7, 18, 6, C.STAT_M);

  g.fillBox(-8, 24, -6, 8, 34, 6, C.STAT_M);
  for (let y = 25; y <= 33; y += 2) {
    for (let x = -7; x <= 7; x += 3) {
      g.fillBox(x, y, 7, x + 1, y, 7, ((x + y) & 1) ? C.STAT_L : C.STAT_D);
    }
  }
  g.fillBox(-9, 34, -7, 9, 36, 7, C.STAT_L);
  g.fillBox(-3, 33, 8, 3, 37, 8, C.STAT_D);

  g.fillBox(-9, 37, -6, 9, 48, 6, C.STAT_M);
  g.fillBox(-7, 39, 7, 7, 46, 7, C.STAT_L);

  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -14 : 8;
    const x1 = s < 0 ? -8 : 14;
    g.fillBox(x0, 44, -7, x1, 49, 7, C.STAT_M);
    g.fillBox(x0 + (s < 0 ? -1 : 0), 50, -6, x1 + (s < 0 ? 0 : 1), 51, 6, C.STAT_L);
    g.fillBox(s < 0 ? -15 : 13, 47, -4, s < 0 ? -14 : 15, 49, 4, C.STAT_L);
  }

  g.fillBox(-12, 39, -3, -8, 45, 7, C.STAT_D);
  g.fillBox(8, 39, -3, 12, 45, 7, C.STAT_D);
  g.fillBox(-10, 40, 7, 10, 45, 11, C.STAT_L);
  g.fillBox(-5, 39, 10, 5, 46, 12, C.STAT_M);

  g.fillBox(-5, 49, -5, 5, 57, 5, C.STAT_M);
  g.fillBox(-4, 46, 5, 4, 51, 8, C.STAT_L);
  g.fillBox(-3, 44, 6, 3, 46, 9, C.STAT_M);
  g.fillBox(-2, 42, 7, 2, 44, 9, C.STAT_L);
  g.fillBox(-4, 53, 5, -2, 54, 6, C.STAT_D);
  g.fillBox(2, 53, 5, 4, 54, 6, C.STAT_D);
  g.fillBox(-1, 51, 6, 1, 56, 7, C.STAT_L);
  g.fillBox(-6, 56, -6, 6, 59, 6, C.STAT_L);
  g.fillBox(-4, 60, -5, 4, 62, 5, C.STAT_M);
  g.fillBox(-2, 62, -4, 2, 65, 5, C.STAT_L);
  g.fillBox(-1, 65, -2, 1, 68, 3, C.STAT_L);

  const axeX = mirror * 1;
  for (let y = 15; y <= 50; y++) {
    const ox = Math.round(axeX * ((42 - y) * 0.14));
    g.fillBox(ox - 1, y, 11, ox + 1, y, 13, C.STAT_D);
  }
  g.fillBox(-2, 50, 10, 2, 52, 14, C.STAT_L);

  const bx = Math.round(axeX * 2.5);
  g.fillBox(bx - 3, 18, 10, bx + 3, 27, 14, C.STAT_M);
  g.fillBox(bx - 1, 21, 14, bx + 1, 24, 15, C.STAT_D);
  for (const s of [-1, 1]) {
    g.fillBox(bx + s * 4, 17, 11, bx + s * 7, 28, 13, C.STAT_M);
    g.fillBox(bx + s * 7, 15, 11, bx + s * 9, 30, 13, C.STAT_L);
    g.fillBox(bx + s * 9, 18, 12, bx + s * 10, 27, 12, C.STAT_L);
    g.clearBox(bx + s * 4, 21, 11, bx + s * 5, 24, 13);
  }
  g.fillBox(bx - 2, 14, 11, bx + 2, 17, 13, C.STAT_L);

  const { material, colorCount } = getHubMat();
  return g.buildMesh(mirror < 0 ? 'GuardianStatue_L' : 'GuardianStatue_R', material, PV, [0, 0, 0], colorCount);
}

function buildFortressFacade() {
  const g = new VoxelGrid();
  g.fillBox(-22, -2, 0, 22, 0, 36, C.ST_M);
  for (let z = 0; z <= 36; z++) {
    for (let x = -7; x <= 7; x++) {
      g.set(x, 0, z, ((x + z) & 2) ? C.ST_L : C.ST_M);
    }
  }
  for (let x = -18; x <= 18; x++) {
    if (Math.abs(x) < 7) continue;
    g.fillBox(x, 1, 7, x, 3, 8, (x & 1) ? C.ST_L : C.ST_D);
  }

  g.fillBox(-26, 0, -2, 26, 36, 1, C.ST_M);
  g.clearBox(-5, 1, -3, 5, 11, 2);

  g.fillBox(-7, 1, 2, -6, 12, 3, C.ST_D);
  g.fillBox(6, 1, 2, 7, 12, 3, C.ST_D);
  g.fillBox(-6, 12, 2, 6, 13, 3, C.ST_L);
  g.fillBox(-4, 14, 2, 4, 14, 3, C.ST_L);

  for (const s of [-1, 1]) {
    g.fillBox(s * 9, 1, 2, s * 11, 34, 3, C.ST_L);
    g.fillBox(s * 16, 1, 2, s * 19, 38, 4, C.ST_L);
    g.fillBox(s * 22, 1, 1, s * 27, 42, 4, C.ST_M);
    g.fillBox(s * 12, 16, 1, s * 14, 24, 2, C.ST_D);
    g.fillBox(s * 12, 7, 1, s * 14, 12, 2, C.ST_D);
    for (let k = 0; k < 5; k++) {
      g.fillBox(s * (7 + k), 16 + k, 2, s * (8 + k), 18 + k, 3, C.ST_L);
    }
  }

  g.fillBox(-8, 30, -1, 8, 40, 2, C.ST_M);
  g.fillBox(-5, 40, -1, 5, 44, 2, C.ST_L);
  g.fillBox(-2, 44, -1, 2, 46, 2, C.ST_L);
  g.fillBox(-5, 22, 2, 5, 23, 5, C.ST_L);
  g.fillBox(-5, 24, 5, 5, 25, 5, C.ST_D);
  g.fillBox(-3, 24, 2, 3, 28, 3, C.ST_DD);
  g.fillBox(-6, 28, 2, 6, 29, 5, C.ST_L);
  for (let k = 0; k <= 4; k++) {
    g.set(-k, 31 + k, 3, C.ST_D);
    g.set(k, 31 + k, 3, C.ST_D);
    g.set(-k, 32 + k, 3, C.ST_L);
    g.set(k, 32 + k, 3, C.ST_L);
  }

  for (const s of [-1, 1]) {
    g.fillBox(s * 27, 0, -2, s * 36, 32, 6, C.ST_M);
    g.fillBox(s * 36, 0, 2, s * 45, 26, 12, C.ST_D);
    g.fillBox(s * 30, 0, 6, s * 38, 16, 18, C.ST_M);
    g.fillBox(s * 24, -2, 18, s * 44, 5, 36, C.RED_ROCK);
    g.fillBox(s * 30, 5, 22, s * 42, 9, 34, C.RED_D);
  }

  const { material, colorCount } = getHubMat();
  return g.buildMesh('FortressFacadeMesh', material, AV, [0.5, 0, 0], colorCount);
}

/** Montaña en la que está tallada la fortaleza: tapa el volumen de las salas visto desde afuera. */
function buildMountainBackdrop() {
  const g = new VoxelGrid();
  const S = 2; // 1 bloque de roca = 0.5 m
  for (let x = -34; x <= 33; x++) {
    const edge = Math.max(0, Math.abs(x + 0.5) - 27);
    const top = 30 + Math.round(Math.sin(x * 0.55) * 1.6 + Math.sin(x * 0.21 + 1.3) * 2.2) - edge * 4;
    for (let y = 0; y <= top; y++) {
      if (x >= -6 && x <= 5 && y <= 14) continue; // Detrás de la puerta queda libre el paso
      const step = y > top - 3 ? 0 : (Math.sin(x * 0.9 + y * 0.37) > 0.55 ? 1 : 0);
      for (let z = 0; z <= step; z++) g.set(x, y, z, (y * 3 + x) % 11 < 4 ? C.RED_D : C.RED_ROCK);
    }
  }
  const { material, colorCount } = getHubMat();
  const mesh = g.buildMesh('MountainBackdropMesh', material, AV * S, [0, 0, 0], colorCount);
  mesh.position.set(0, 0, -1.1);
  return mesh;
}

function buildGateLeaf(isRight) {
  const g = new VoxelGrid();
  const w = 6;
  const h = 11;
  for (let x = 0; x < w; x++) {
    const lx = isRight ? -x - 1 : x;
    for (let y = 0; y < h; y++) {
      g.set(lx, y, 0, (x & 1) ? C.WOOD : C.WOOD_D);
      g.set(lx, y, -1, C.WOOD_D);
    }
  }
  for (const y of [1, 5, 9]) {
    for (let x = 0; x < w; x++) {
      const lx = isRight ? -x - 1 : x;
      g.set(lx, y, 1, (x === 1 || x === 4) ? C.GOLD : C.BRASS);
    }
  }
  const handleX = isRight ? -w + 1 : w - 2;
  g.fillBox(handleX, 4, 1, handleX, 6, 1, C.GOLD);

  const { material, colorCount } = getHubMat();
  return g.buildMesh(isRight ? 'GateLeaf_R' : 'GateLeaf_L', material, AV, [0, 0, 0], colorCount);
}

function buildVoxelClouds() {
  const clouds = new THREE.Group();
  clouds.name = 'VoxelClouds';
  const { material, colorCount } = getHubMat();
  const makeCloud = (lenX, lenZ, x, y, z) => {
    const g = new VoxelGrid();
    g.fillBox(-lenX, 0, -lenZ, lenX, 1, lenZ, C.CLOUD);
    g.fillBox(-Math.floor(lenX * 0.6), 2, -Math.floor(lenZ * 0.6), Math.floor(lenX * 0.6), 2, Math.floor(lenZ * 0.6), C.CLOUD);
    const m = g.buildMesh('CloudMesh', material, 0.45, [0, 0, 0], colorCount);
    m.position.set(x, y, z);
    clouds.add(m);
  };
  makeCloud(7, 2, -13, 14.5, 3);
  makeCloud(5, 2, 12, 15.5, 2);
  makeCloud(6, 2, 2, 17.5, -4);
  return clouds;
}

// ============================================================================
// 2. SALA CENTRAL AISLADA GIGANTE SOBRE EL VACÍO ABISAL!
//    - Sin piso alrededor de la plataforma circular (abismo abierto debajo!)
//    - Puente de entrada desde la puerta de la fortaleza hasta la plataforma
//    - Pozo central abierto debajo del Cristal Colgante!
// ============================================================================
function buildCentralAbyssChamber() {
  const group = new THREE.Group();
  group.name = 'CentralAbyssChamber';
  const { material, colorCount } = getHubMat();

  // Paredes exteriores monumentales muy alejadas (x = ±14m, z = -2..-26m, y = -14m..+15m!)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x161b25, roughness: 0.94, metalness: 0.05 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x242c3b, roughness: 0.9, metalness: 0.08 });
  const voidMat = new THREE.MeshBasicMaterial({ color: 0x05070e });

  // Fondo abisal muy abajo (-14m) para dar sensación de caída infinita
  const abyssFloor = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), voidMat);
  abyssFloor.rotation.x = -Math.PI / 2;
  abyssFloor.position.set(0, -14, -13);
  group.add(abyssFloor);

  // 3 grandes muros perimetrales lejanos + techo abovedado alto (+13.5m)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(30, 30, 1), wallMat);
  backWall.position.set(0, 0, -25.5);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(1, 30, 24.4), wallMat); // Empieza detrás de la montaña (z = -1.6)
  leftWall.position.set(-14.5, 0, -13.8);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(1, 30, 24.4), wallMat);
  rightWall.position.set(14.5, 0, -13.8);
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(30, 1.2, 24.4), wallMat);
  ceiling.position.set(0, 13.8, -13.8);
  group.add(backWall, leftWall, rightWall, ceiling);

  // 8 columnas colosales que se pierden hacia el abismo inferior!
  for (const sx of [-12.5, 12.5]) {
    for (const sz of [-4, -10, -16, -22]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.9, 28, 1.9), pillarMat);
      col.position.set(sx, -0.5, sz);
      group.add(col);
    }
  }

  // Vigas masivas del techo sosteniendo la corona central de cadenas en (0, 13.0, -12)
  const beamX = new THREE.Mesh(new THREE.BoxGeometry(28, 1.1, 1.4), pillarMat);
  beamX.position.set(0, 12.9, -12);
  const beamZ = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 22), pillarMat);
  beamZ.position.set(0, 12.9, -13);
  const ceilingCrown = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.3, 4.2), pillarMat);
  ceilingCrown.position.set(0, 12.4, -12);
  group.add(beamX, beamZ, ceilingCrown);

  // PUENTE DE PIEDRA VOXEL desde la puerta de la fortaleza (z = -1) hasta la plataforma aislada (z = -7.2)!
  const bg = new VoxelGrid();
  for (let z = -29; z <= -2; z++) {
    for (let x = -6; x <= 6; x++) {
      const edge = Math.abs(x) === 6;
      bg.set(x, 0, z, edge ? C.ST_D : (((x + z) & 2) ? C.FLOOR_L : C.FLOOR_D));
      bg.set(x, -1, z, C.ST_DD);
      if (edge && (z & 3) === 0) {
        bg.fillBox(x, 1, z, x, 3, z, C.ST_M); // Pilares de baranda sobre el abismo!
      } else if (edge) {
        bg.set(x, 1, z, C.ST_D);
      }
    }
  }
  group.add(bg.buildMesh('EntryAbyssBridgeMesh', material, AV, [0.5, 0, 0], colorCount));

  // GRAN PLATAFORMA CIRCULAR DE RUNAS NARANJA CON POZO ABIERTO AL VACÍO EN EL CENTRO!
  const pg = new VoxelGrid();
  const R = 30;      // 30 * 0.16 = 4.80m radio (9.6m de diámetro!)
  const HOLE_R = 9;  // 9 * 0.16 = 1.44m radio de VACÍO ABIERTO justo debajo del cristal!
  for (let x = -R; x <= R; x++) {
    for (let z = -R; z <= R; z++) {
      const dist = Math.hypot(x, z);
      if (dist > R || dist < HOLE_R) continue; // ¡VACÍO REAL EN EL CENTRO Y ALREDEDOR!

      // Estructura inferior gruesa que se ve colgando sobre el vacío (y = -3..0)
      pg.set(x, 0, z, C.PLAT_D);
      if (dist < R - 2 && dist > HOLE_R + 1.5) pg.set(x, -1, z, C.ST_DD);
      if (dist < R - 5 && dist > HOLE_R + 3.5) pg.set(x, -2, z, C.ST_DD);

      if (dist <= R - 1.4) {
        pg.set(x, 1, z, ((x * 5 + z * 3) & 7) === 0 ? C.PLAT_M : C.PLAT_D);
      }

      // Anillo exterior de RUNAS NARANJA brillantes (r = 22.5..26.5)
      if (dist >= 22.5 && dist <= 26.5) {
        const ang = Math.atan2(z, x);
        const seg = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 32);
        const isRune = (seg & 1) === 0 && (((x + z) & 1) === 0 || Math.abs(dist - 24.5) < 0.75);
        if (isRune) pg.set(x, 2, z, (seg % 4 === 0) ? C.RUNE_HI : C.RUNE_O);
        else if (dist > 25.8 || dist < 23.1) pg.set(x, 2, z, C.PLAT_M);
      }

      // 4 medallones rúnicos elevados a 90°
      for (let m = 0; m < 4; m++) {
        const a = (m * Math.PI) / 2 + Math.PI / 4;
        const mx = Math.cos(a) * 16.5;
        const mz = Math.sin(a) * 16.5;
        const md = Math.hypot(x - mx, z - mz);
        if (md <= 3.6) {
          pg.set(x, 2, z, md < 1.8 ? C.RUNE_HI : C.PLAT_M);
        }
      }

      // Brocal / anillo de piedra agrietada bordeando el VACÍO CENTRAL (r = HOLE_R .. HOLE_R+3.2)
      if (dist >= HOLE_R && dist <= HOLE_R + 3.2) {
        pg.set(x, 2, z, C.PLAT_M);
        if (dist <= HOLE_R + 1.6 && ((x + z) & 3) !== 0) {
          pg.set(x, 3, z, C.ST_L);
          if (((x * 3 - z) & 3) === 0) pg.set(x, 4, z, C.ST_L);
        }
      }
    }
  }
  const platMesh = pg.buildMesh('AbyssRunePlatformMesh', material, PV, [0.5, 0, 0.5], colorCount);
  platMesh.position.set(0, 0.25, -12.0);
  group.add(platMesh);

  // El pozo tiene pared: de ella salen vetas de esencia que suben y se apagan hacia el fondo
  const wg = new VoxelGrid();
  const veins = [new VoxelGrid(), new VoxelGrid()];
  for (let x = -HOLE_R - 1; x <= HOLE_R + 1; x++) for (let z = -HOLE_R - 1; z <= HOLE_R + 1; z++) {
    const d = Math.hypot(x, z);
    if (d < HOLE_R - 0.6 || d > HOLE_R + 0.7) continue;
    const seg = Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 16);
    for (let y = -34; y <= 0; y++) {
      const lit = seg % 2 === 0 && d < HOLE_R + 0.1 && y < -1 && y > -9 - ((seg * 7) % 5) * 2;
      if (lit && hash(x, y >> 1, z) > 0.28) veins[x < 0 ? 0 : 1].set(x, y, z, 0);
      else wg.set(x, y, z, y % 6 === 0 ? C.PLAT_M : C.ST_DD);
    }
  }
  const well = new THREE.Group();
  well.add(wg.buildMesh('AbyssWellMesh', material, PV, [0.5, 0, 0.5], colorCount));
  WELL_TONES.forEach((tone, i) => well.add(veins[i].buildMesh(`AbyssWellVein_${i}`, makeGlowMaterial(`Mat_AbyssVein${i}`, tone[1], tone[1], 0.9), PV, [0.5, 0, 0.5], 1)));
  well.position.set(0, 0.25, -12.0);
  group.add(well);

  return group;
}

/**
 * 4 cadenas desde la corona del techo hasta las esquinas de la corona de bronce del cristal.
 * Se recalculan cada cuadro: siempre terminan agarradas al cristal aunque suba, baje o se balancee.
 */
function buildCrystalChains() {
  const group = new THREE.Group();
  group.name = 'CrystalHangingChains';
  const chainMat = new THREE.MeshStandardMaterial({ color: 0x52483e, roughness: 0.72, metalness: 0.45 });
  const linkAccent = new THREE.MeshStandardMaterial({ color: 0xc99636, roughness: 0.55, metalness: 0.5 });
  const LINKS = 18;
  const chains = [];
  for (let c = 0; c < 4; c++) {
    const a = (c * Math.PI) / 2 + Math.PI / 4;
    const links = [];
    for (let i = 0; i <= LINKS; i++) {
      const isAlt = (i & 1) === 0;
      const link = new THREE.Mesh(
        new THREE.BoxGeometry(isAlt ? 0.24 : 0.14, 0.46, isAlt ? 0.14 : 0.24),
        i % 5 === 0 ? linkAccent : chainMat
      );
      links.push(link);
      group.add(link);
    }
    chains.push({
      top: new THREE.Vector3(Math.cos(a) * 1.9, 12.2, -12.0 + Math.sin(a) * 1.9),
      // Esquina de la corona de bronce (voxels ±6, y = 22..23)
      anchor: new THREE.Vector3(Math.sign(Math.cos(a)) * 5.5 * FV, 23.6 * FV, Math.sign(Math.sin(a)) * 5.5 * FV),
      links,
    });
  }

  const UP = new THREE.Vector3(0, 1, 0);
  const bot = new THREE.Vector3();
  const dir = new THREE.Vector3();
  function update(obelisk) {
    obelisk.updateMatrix();
    for (const ch of chains) {
      bot.copy(ch.anchor).applyMatrix4(obelisk.matrix);
      dir.subVectors(ch.top, bot).normalize();
      ch.links.forEach((link, i) => {
        link.position.lerpVectors(ch.top, bot, i / LINKS);
        link.quaternion.setFromUnitVectors(UP, dir);
      });
    }
  }
  return { group, update };
}

/**
 * SALA DE COMANDO PERIMETRAL ALREDEDOR DEL CRISTAL (Amplitud + Estaciones Tácticas Duales!):
 * Rodea el foso abisal por izquierda (Mundo Normal - Azul), derecha (Otro Mundo - Carmesí)
 * y galería trasera baja (Control de Tubos y Energía), manteniendo el abismo abierto alrededor
 * y debajo de la plataforma circular y del Cristal Colgante!
 */
function buildCentralCommandDeck() {
  const deck = new THREE.Group();
  deck.name = 'CentralCommandDeck';
  const { material, colorCount } = getHubMat();

  const cyanHolo = makeGlowMaterial('Mat_CmdHoloCyan', 0x55efff, 0x00a2ff, 2.4);
  const crimsonHolo = makeGlowMaterial('Mat_CmdHoloCrimson', 0xff4d72, 0xc81238, 2.4);
  const goldGlow = makeGlowMaterial('Mat_CmdGoldGlow', 0xffd257, 0xe89218, 2.1);

  const floorMat = new THREE.MeshStandardMaterial({ color: 0x222a38, roughness: 0.9, metalness: 0.1 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x3b465c, roughness: 0.82, metalness: 0.22 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc99636, roughness: 0.55, metalness: 0.45 });
  const darkDeskMat = new THREE.MeshStandardMaterial({ color: 0x181e29, roughness: 0.85, metalness: 0.2 });

  // 1) TRES GRANDES PLATAFORMAS DE GALERÍA DE COMANDO (rodeando el abismo en U abierta!)
  // Pasarela Izquierda (x = -13.6..-7.4, z = -22.5..-4.5)
  const leftDeck = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.1, 18.0), floorMat);
  leftDeck.position.set(-10.5, -0.30, -13.5);
  // Pasarela Derecha (x = +7.4..+13.6, z = -22.5..-4.5)
  const rightDeck = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.1, 18.0), floorMat);
  rightDeck.position.set(10.5, -0.30, -13.5);
  // Galería Trasera de Control Maestro (x = -8.0..+8.0, z = -23.0..-18.6, debajo de los tubos!)
  const backDeck = new THREE.Mesh(new THREE.BoxGeometry(16.0, 1.1, 4.4), floorMat);
  backDeck.position.set(0, -0.30, -20.8);
  deck.add(leftDeck, rightDeck, backDeck);

  // Puentes cortos conectando la Plataforma Circular (r=4.8m) con las galerías Izquierda y Derecha!
  for (const s of [-1, 1]) {
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.75, 2.8), trimMat);
    bridge.position.set(s * 6.0, -0.12, -12.0);
    deck.add(bridge);
    // Barandas del puente
    for (const sz of [-1.28, 1.28]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, 0.18), brassMat);
      rail.position.set(s * 6.0, 0.52, -12.0 + sz);
      deck.add(rail);
    }
  }

  // Barandas voxel perimetrales bordeando el abismo en las galerías
  for (const s of [-1, 1]) {
    const edgeX = s * 7.52;
    // Tramo norte (-18.6..-13.5) y tramo sur (-10.5..-4.6)
    for (const [z0, z1] of [[-18.6, -13.5], [-10.5, -4.6]]) {
      const len = z1 - z0;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, len), trimMat);
      bar.position.set(edgeX, 0.62, (z0 + z1) * 0.5);
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, len), brassMat);
      topRail.position.set(edgeX, 1.0, (z0 + z1) * 0.5);
      deck.add(bar, topRail);
    }
  }
  // Baranda de la galería trasera mirando al abismo
  const backBar = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.72, 0.18), trimMat);
  backBar.position.set(0, 0.62, -18.7);
  const backTop = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.12, 0.24), brassMat);
  backTop.position.set(0, 1.0, -18.7);
  deck.add(backBar, backTop);

  // Helper: Consola de Comando Voxel con escritorio inclinado, teclas y pantalla holográfica!
  const addCommandConsole = (x, z, rotY, holoMat, labelWide = 2.6) => {
    const c = new THREE.Group();
    c.position.set(x, 0.25, z);
    c.rotation.y = rotY;
    const base = new THREE.Mesh(new THREE.BoxGeometry(labelWide, 1.05, 1.15), darkDeskMat);
    base.position.y = 0.52;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(labelWide + 0.14, 0.14, 1.25), brassMat);
    trim.position.y = 1.05;
    // Teclado / palancas inclinadas
    const kb = new THREE.Mesh(new THREE.BoxGeometry(labelWide - 0.35, 0.12, 0.55), trimMat);
    kb.position.set(0, 1.15, 0.18);
    kb.rotation.x = 0.25;
    // Pantalla holográfica principal flotando sobre la consola!
    const screen = new THREE.Mesh(new THREE.BoxGeometry(labelWide - 0.3, 1.05, 0.08), holoMat);
    screen.position.set(0, 1.95, -0.22);
    screen.rotation.x = -0.14;
    // Dos mini-pantallas laterales
    for (const sx of [-1, 1]) {
      const sub = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 0.06), holoMat);
      sub.position.set(sx * (labelWide * 0.5 + 0.32), 1.85, -0.05);
      sub.rotation.y = -sx * 0.42;
      c.add(sub);
    }
    c.add(base, trim, kb, screen);
    deck.add(c);
  };

  // 2) ALA DE COMANDO IZQUIERDA (MUNDO NORMAL — AZUL CIAN, mirando hacia el Cristal!)
  addCommandConsole(-10.8, -8.2, Math.PI / 2, cyanHolo, 2.7);
  addCommandConsole(-10.8, -15.6, Math.PI / 2, cyanHolo, 2.7);

  // Mesa Holográfica de Radar de Tiles (en el centro de la galería izquierda, x = -9.6, z = -12.0)
  const holoTableL = new THREE.Group();
  holoTableL.position.set(-9.8, 0.25, -12.0);
  const tBaseL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 2.4), darkDeskMat);
  tBaseL.position.y = 0.48;
  const tRimL = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.14, 2.55), brassMat);
  tRimL.position.y = 0.98;
  holoTableL.add(tBaseL, tRimL);
  deck.add(holoTableL);

  const holoSpinLeft = new THREE.Group();
  holoSpinLeft.name = 'HoloSpinLeft';
  holoSpinLeft.position.set(-9.8, 1.75, -12.0);
  // Proyección holográfica giratoria de una grilla de Tiles azules!
  const hGrid = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 1.4), cyanHolo);
  const hRing = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.18), goldGlow);
  const hRing2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 1.75), goldGlow);
  const hCore = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.72, 0.45), cyanHolo);
  hCore.position.y = 0.35;
  holoSpinLeft.add(hGrid, hRing, hRing2, hCore);
  deck.add(holoSpinLeft);

  // 3) ALA DE COMANDO DERECHA (OTRO MUNDO — CARMESÍ / DORADO, mirando hacia el Cristal!)
  addCommandConsole(10.8, -8.2, -Math.PI / 2, crimsonHolo, 2.7);
  addCommandConsole(10.8, -15.6, -Math.PI / 2, crimsonHolo, 2.7);

  // Mesa Táctica de Artillería / Torretas (en el centro de la galería derecha, x = +9.8, z = -12.0)
  const holoTableR = new THREE.Group();
  holoTableR.position.set(9.8, 0.25, -12.0);
  const tBaseR = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 2.4), darkDeskMat);
  tBaseR.position.y = 0.48;
  const tRimR = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.14, 2.55), brassMat);
  tRimR.position.y = 0.98;
  holoTableR.add(tBaseR, tRimR);
  deck.add(holoTableR);

  const holoSpinRight = new THREE.Group();
  holoSpinRight.name = 'HoloSpinRight';
  holoSpinRight.position.set(9.8, 1.75, -12.0);
  const rBase = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 1.3), crimsonHolo);
  const rTurret = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 0.55), crimsonHolo);
  rTurret.position.y = 0.45;
  const rBarrel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 1.05), goldGlow);
  rBarrel.position.set(0, 0.62, 0.45);
  holoSpinRight.add(rBase, rTurret, rBarrel);
  deck.add(holoSpinRight);

  // 4) CONSOLA MAESTRA TRASERA + 4 CONDENSADORES DE ENERGÍA DEBAJO DE LOS TUBOS (z = -21.2)
  addCommandConsole(0, -21.2, 0, cyanHolo, 4.2);
  for (const [bx, glow] of [[-4.8, cyanHolo], [-3.2, cyanHolo], [3.2, crimsonHolo], [4.8, crimsonHolo]]) {
    const ped = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.8, 1.05), darkDeskMat);
    ped.position.set(bx, 0.65, -21.3);
    const tube = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.8, 0.68), glow);
    tube.position.set(bx, 2.4, -21.3);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 1.1), brassMat);
    cap.position.set(bx, 3.9, -21.3);
    deck.add(ped, tube, cap);
  }

  // 5) 4 BRASEROS VOXEL + ESTANDARTES DUALES EN LAS COLUMNAS (Azul a la izq., Carmesí a la der.!)
  const blueBannerMat = new THREE.MeshStandardMaterial({ color: 0x265cb8, roughness: 0.8 });
  const redBannerMat = new THREE.MeshStandardMaterial({ color: 0xb8243c, roughness: 0.8 });
  for (const [sx, bMat, flameGlow] of [[-1, blueBannerMat, cyanHolo], [1, redBannerMat, goldGlow]]) {
    for (const sz of [-6.0, -18.0]) {
      const brazier = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.1, 0.95), darkDeskMat);
      brazier.position.set(sx * 8.4, 0.8, sz);
      const flame = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 0.55), flameGlow);
      flame.position.set(sx * 8.4, 1.65, sz);
      deck.add(brazier, flame);
    }
    for (const sz of [-7.0, -13.0]) { // El tramo z = -19 es por donde pasan los tubos
      const banner = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.6, 1.65), bMat);
      banner.position.set(sx * 13.7, 5.6, sz);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.25, 1.9), brassMat);
      bar.position.set(sx * 13.7, 7.9, sz);
      deck.add(banner, bar);
    }
  }

  // Luces suaves sobre ambas galerías de comando para iluminar los hologramas y los oficiales
  const cmdLeftLight = new THREE.PointLight(0x55d4ff, 4.5, 14, 1.4);
  cmdLeftLight.position.set(-9.5, 3.8, -12.0);
  const cmdRightLight = new THREE.PointLight(0xff6b82, 4.5, 14, 1.4);
  cmdRightLight.position.set(9.5, 3.8, -12.0);
  const cmdBackLight = new THREE.PointLight(0xffb866, 3.8, 14, 1.4);
  cmdBackLight.position.set(0, 3.2, -19.8);
  deck.add(cmdLeftLight, cmdRightLight, cmdBackLight);

  return { group: deck, holoSpinLeft, holoSpinRight };
}

/** Una vuelta: del fondo del pozo a la punta del cristal. HubStage.cs hace la misma cuenta. */
export function placeWellMotes(list, time) {
  list.forEach((m, i) => {
    const f = (time * 0.16 + i / list.length) % 1;
    const a = i * 2.4 + f * 7;
    const r = 1.05 * (1 - f * f);
    m.position.set(Math.cos(a) * r, -4.6 + f * 6.5, -12 + Math.sin(a) * r);
    m.rotation.set(f * 5, f * 7, 0);
  });
}

/**
 * GRAN OBELISCO / CRISTAL COLGANTE CON FISURAS CIAN BRILLANTES suspendido sobre el vacío!
 */
function buildHangingObelisk() {
  const group = new THREE.Group();
  group.name = 'HangingCrystalObelisk';
  const { material, colorCount } = getHubMat();
  // Los mismos tonos que el núcleo de la partida, con las vetas de los dos reinos: Mortal a la izquierda y Shadow a la derecha
  const crystal = createVoxelPaletteMaterial('Mat_HubCrystal', ['#0d3f92', '#125fb8', '#1486d2', '#1fb0e4', '#4fd2f0', '#a8efff', '#2a4dff', '#5c86ff', '#ff1f4e', '#ff5c7e'], {
    kinds: 'glow glow glow glow glow glow glow glow glow glow', roughness: 0.25, metalness: 0.05, emissive: 0xffffff, emissiveIntensity: 0.26,
  });
  crystal.material.emissiveMap = crystal.material.map;
  const whiteGlow = makeGlowMaterial('Mat_HangingObeliskHeart', 0xeafdff, 0x7fe8ff, 1.9);

  const g = new VoxelGrid();
  // Punta inferior larga apuntando directo al abismo vacío (y = -11..-5)
  for (let y = -11; y <= -5; y++) {
    const r = Math.max(0, Math.floor((y + 11) * 0.72));
    g.fillBox(-r, y, -r, r, y, r, C.OBELISK);
  }
  // Cuerpo masivo del cristal (y = -4..22)
  g.fillBox(-5, -4, -5, 5, 22, 5, C.OBELISK);
  for (let y = -3; y <= 22; y++) {
    g.clear(-5, y, -5); g.clear(5, y, -5);
    g.clear(-5, y, 5);  g.clear(5, y, 5);
  }
  // Corona metálica de anclaje arriba donde agarran las 4 cadenas (y = 22..25)
  g.fillBox(-6, 22, -6, 6, 23, 6, C.BRASS);
  g.clearBox(-4, 22, -4, 4, 23, 4);
  for (let y = 23; y <= 27; y++) {
    const r = Math.max(0, 27 - y);
    g.fillBox(-r, y, -r, r, y, r, C.OBELISK);
  }
  // Grietas talladas
  g.clearBox(-4, 8, 5, 4, 9, 5);
  g.clearBox(-1, 5, 5, 0, 14, 5);
  g.clearBox(5, 11, -3, 5, 13, 3);
  g.clearBox(-5, 2, -3, -5, 4, 3);

  // El cuerpo es cristal: oscuro en la punta y claro arriba, con caras de distinto tono. El herraje queda en la malla de piedra
  const body = new VoxelGrid();
  for (const { x, y, z, c } of [...g.cells.values()]) {
    if (c !== C.OBELISK) continue;
    g.clear(x, y, z);
    const facet = Math.floor(hash(x >> 1, (y + (x & 2)) >> 2, z >> 1) * 2.6);
    let tone = Math.max(0, Math.min(5, Math.floor((y + 11) / 11) + facet));
    // Vetas que trepan en diagonal por los costados
    const vein = (y + Math.abs(z) * 2 + Math.abs(x) + 40) % 10;
    if (Math.abs(x) >= 2 && vein < 3) tone = (x < 0 ? 6 : 8) + (hash(x >> 1, y >> 1, z >> 1) < 0.22 ? 1 : 0);
    body.set(x, y, z, tone);
  }
  group.add(g.buildMesh('HangingObeliskMesh', material, FV, [0.5, 0, 0.5], colorCount));
  group.add(body.buildMesh('HangingCrystalMesh', crystal.material, FV, [0.5, 0, 0.5], crystal.colorCount));

  // Corazón claro que asoma por las grietas + fisuras en relieve
  const core = new THREE.Mesh(new THREE.BoxGeometry(8.8 * FV, 22 * FV, 8.8 * FV), whiteGlow);
  core.position.y = 9.0 * FV;
  group.add(core);

  for (const [x, y, z, w, h, d] of [
    [0, 8.8, 5.15, 6.2, 0.8, 0.35],
    [-1.6, 12.0, 5.15, 0.9, 3.8, 0.35],
    [2.1, 6.0, 5.15, 0.8, 3.2, 0.35],
    [0, -5.8, 3.4, 3.8, 0.7, 0.35],
    [5.15, 12.0, 0, 0.35, 1.1, 5.2],
    [-5.15, 3.0, 0, 0.35, 1.1, 4.8],
  ]) {
    const cr = new THREE.Mesh(new THREE.BoxGeometry(w * FV, h * FV, d * FV), whiteGlow);
    cr.position.set(x * FV, y * FV, z * FV);
    group.add(cr);
  }

  return group;
}

// ============================================================================
// 3. ENVOLVENTE ARQUITECTÓNICA PARA LAS DOS GRANDES SALAS SEPARADAS (24m x 18m!)
// ============================================================================
function buildLargeWingHall(name, accentColorHex, isLeft) {
  const hall = new THREE.Group();
  hall.name = name;
  const { material, colorCount } = getHubMat();

  // Piso amplio voxelizado con losas grandes (24m ancho x 18m fondo!)
  const fg = new VoxelGrid();
  for (let x = -24; x <= 23; x++) {
    for (let z = -18; z <= 17; z++) {
      // Boca del Tubo Gigante (Sala Derecha): hueco real en el piso, debajo del brocal
      if (!isLeft && x >= -2 && x <= 1 && z >= 3 && z <= 6) continue;
      const checker = ((Math.floor((x + 24) / 3) + Math.floor((z + 18) / 3)) & 1) === 0;
      const border = Math.abs(x) >= 22 || Math.abs(z) >= 16;
      fg.set(x, 0, z, border ? C.ST_D : (checker ? C.FLOOR_D : C.FLOOR_L));
    }
  }
  hall.add(fg.buildMesh(`${name}_Floor`, material, 0.5, [0, 0, 0], colorCount));

  // Paredes muy amplias (24m x 18m x 9m alto) con pilares y vigas de madera
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x262c39, roughness: 0.92, metalness: 0.06 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x3a4254, roughness: 0.88, metalness: 0.1 });
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x453020, roughness: 0.9, metalness: 0.05 });
  const bannerMat = new THREE.MeshStandardMaterial({ color: accentColorHex, roughness: 0.8, metalness: 0.1 });

  const backW = new THREE.Mesh(new THREE.BoxGeometry(24.8, 9.6, 0.8), wallMat);
  backW.position.set(0, 4.8, -9.2);
  const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9.6, 18.8), wallMat);
  leftW.position.set(-12.2, 4.8, 0);
  const rightW = new THREE.Mesh(new THREE.BoxGeometry(0.8, 9.6, 18.8), wallMat);
  rightW.position.set(12.2, 4.8, 0);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(25.0, 0.8, 19.0), wallMat);
  roof.position.set(0, 9.5, 0);
  hall.add(backW, leftW, rightW, roof);

  // Pilares espaciados y vigas del techo
  for (let x = -10; x <= 10; x += 5) {
    const pBack = new THREE.Mesh(new THREE.BoxGeometry(0.95, 9.2, 0.95), trimMat);
    pBack.position.set(x, 4.6, -8.6);
    hall.add(pBack);

    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 18.0), beamMat);
    beam.position.set(x, 8.8, 0);
    hall.add(beam);
  }

  // Estandartes altos en la pared trasera + arcos decorativos
  for (const bx of [-7.5, 0, 7.5]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.7, 3.6, 0.16), bannerMat);
    b.position.set(bx, 6.2, -8.72);
    const goldTop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.28, 0.24), new THREE.MeshStandardMaterial({ color: 0xe8c15a, roughness: 0.5, metalness: 0.4 }));
    goldTop.position.set(bx, 8.0, -8.7);
    hall.add(b, goldTop);
  }

  // Tanques alquímicos gigantes al fondo si es la Sala Izquierda (Progression)
  if (isLeft) {
    const tg = new VoxelGrid();
    const blueGlow = makeGlowMaterial('Mat_HallTankBlue', 0x4db8ff, 0x1678f2, 2.0);
    for (const tx of [-18, -6, 6]) {
      tg.fillBox(tx - 4, 0, -4, tx + 4, 2, 4, C.TANK_D);
      tg.fillBox(tx - 3, 3, -3, tx + 3, 18, 3, C.TANK);
      tg.fillBox(tx - 4, 7, -4, tx + 4, 8, 4, C.TANK_D);
      tg.fillBox(tx - 4, 15, -4, tx + 4, 16, 4, C.TANK_D);
      tg.fillBox(tx - 3, 19, -3, tx + 3, 21, 3, C.BRASS);
    }
    const tankMesh = tg.buildMesh('LeftHallTanks', material, 0.22, [0, 0, 0], colorCount);
    tankMesh.position.set(1.2, 0.5, -7.2);
    hall.add(tankMesh);
    for (const tx of [-18, -6, 6]) {
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.6, 0.2), blueGlow);
      visor.position.set(1.2 + tx * 0.22, 3.0, -6.45);
      hall.add(visor);
    }
  } else {
    // Gran armero decorativo en la pared derecha-fondo (a la izquierda lo tapaba la estantería)
    const ag = new VoxelGrid();
    ag.fillBox(-12, 0, -2, 12, 2, 3, C.ST_DD);
    ag.fillBox(-11, 3, -2, 11, 6, 1, C.CRATE);
    for (const sx of [-9, -5, -1, 3, 7, 10]) {
      ag.fillBox(sx, 4, 0, sx, 13, 0, C.STEEL);
      ag.fillBox(sx - 1, 10, 0, sx + 1, 10, 0, sx % 2 === 0 ? C.GOLD : C.RED);
    }
    const armoryRack = ag.buildMesh('RightHallWeaponRack', material, 0.16, [0, 0, 0], colorCount);
    armoryRack.position.set(8.9, 0.5, -7.3);
    hall.add(armoryRack);
  }

  // Iluminación amplia y uniforme para leer cada constructor y cada detalle voxel!
  const mainL = new THREE.PointLight(isLeft ? 0x9fd0ff : 0xffd599, 7.0, 26, 1.2);
  mainL.position.set(0, 7.6, 1.0);
  const leftL = new THREE.PointLight(isLeft ? 0x66b8ff : 0xffb366, 5.5, 22, 1.3);
  leftL.position.set(-6.5, 6.2, -3.0);
  const rightL = new THREE.PointLight(isLeft ? 0xff9a44 : 0x80d8ff, 5.5, 22, 1.3);
  rightL.position.set(6.5, 6.2, -3.0);
  hall.add(mainL, leftL, rightL);

  return hall;
}

// ============================================================================
// EXPORTACIÓN DEL DIORAMA COMPLETO DE LAS 3 GRANDES SALAS
//   - Exterior + Santuario Central del Abismo:  (0, 0, 0 .. -25)
//   - Gran Sala Izquierda (Taller Creación):    (-42, 0, -12)
//   - Gran Sala Derecha (Depósito & Apilado):   (+42, 0, -12)
// ============================================================================
export function buildShadowRealmsHubDiorama() {
  const root = new THREE.Group();
  root.name = 'ShadowRealms_TitleAndHub_Voxel';

  // 1) Fachada exterior + 2 Estatuas + Puertas + Nubes
  root.add(buildFortressFacade());
  root.add(buildMountainBackdrop());

  const statL = buildGuardianStatue(-1);
  statL.position.set(-3.85, 0.25, 4.6);
  statL.rotation.y = 0.08;
  root.add(statL);

  const statR = buildGuardianStatue(1);
  statR.position.set(3.85, 0.25, 4.6);
  statR.rotation.y = -0.08;
  root.add(statR);

  const gateLeftPivot = new THREE.Group();
  gateLeftPivot.name = 'GateLeftPivot';
  gateLeftPivot.position.set(-1.5, 0.25, 0.15);
  gateLeftPivot.add(buildGateLeaf(false));
  root.add(gateLeftPivot);

  const gateRightPivot = new THREE.Group();
  gateRightPivot.name = 'GateRightPivot';
  gateRightPivot.position.set(1.5, 0.25, 0.15);
  gateRightPivot.add(buildGateLeaf(true));
  root.add(gateRightPivot);

  const torchGlow = makeGlowMaterial('Mat_GateTorch', 0xff922b, 0xe84800, 2.2);
  const torchWood = new THREE.MeshStandardMaterial({ color: 0x5a3b22, roughness: 0.9 });
  const torchIron = new THREE.MeshStandardMaterial({ color: 0x2c3442, roughness: 0.7, metalness: 0.4 });
  for (const sx of [-2.1, 2.1]) {
    const flame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.26), torchGlow);
    flame.position.set(sx, 1.35, 1.05);
    root.add(flame);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.14), torchWood);
    handle.position.set(sx, 0.92, 1.05);
    const cup = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.3), torchIron);
    cup.position.set(sx, 1.15, 1.05);
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.45), torchIron);
    bracket.position.set(sx, 0.9, 0.86);
    root.add(handle, cup, bracket);
  }

  const clouds = buildVoxelClouds();
  root.add(clouds);

  // 2) SALA CENTRAL AISLADA GIGANTE SOBRE EL VACÍO + SALA DE COMANDO PERIMETRAL!
  root.add(buildCentralAbyssChamber());
  const commandDeck = buildCentralCommandDeck();
  root.add(commandDeck.group);

  // Cristal/Obelisco COLGANDO en el centro de la sala gigante (sobre el pozo abierto al vacío!)
  const obelisk = buildHangingObelisk();
  obelisk.position.set(0, 2.65, -12.0);
  root.add(obelisk);

  const chains = buildCrystalChains();
  chains.update(obelisk);
  root.add(chains.group);

  const motes = new THREE.Group();
  motes.name = 'ObeliskMotes';
  motes.position.set(0, 2.8, -12.0);
  // Alrededor giran esquirlas de los dos reinos
  const moteGlow = [...WELL_TONES, [0x6ef6ff, 0x00c8ff]].map((tone, i) => makeGlowMaterial(`Mat_ObeliskMote${i}`, ...tone, 2.2));
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = 1.25 + (i % 3) * 0.55;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), moteGlow[i % 3]);
    m.position.set(Math.cos(a) * r, ((i % 5) - 2.0) * 0.75, Math.sin(a) * r);
    motes.add(m);
  }
  root.add(motes);

  // La esencia que alimenta el cristal: sube en espiral por el pozo y entra por la punta
  const wellMotes = Array.from({ length: WELL_MOTES }, (_, i) => {
    const size = 0.1 + (i % 3) * 0.035;
    const m = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), moteGlow[i % 3]);
    m.name = `WellMote_${String(i).padStart(2, '0')}`;
    root.add(m);
    return m;
  });
  placeWellMotes(wellMotes, 0);

  // Luces del Santuario Central del Abismo (incluye luz trasera para destacar los tubos transparentes del fondo!)
  const hubCyanLight = new THREE.PointLight(0x45e8ff, 7.5, 18, 1.4);
  hubCyanLight.position.set(0, 3.8, -12.0);
  root.add(hubCyanLight);

  const hubAbyssGlow = new THREE.PointLight(0x1f8fff, 5.0, 16, 1.5);
  hubAbyssGlow.position.set(0, -3.5, -12.0);
  root.add(hubAbyssGlow);

  const hubOrangeLight = new THREE.PointLight(0xff7a2e, 5.2, 16, 1.4);
  hubOrangeLight.position.set(0, 1.4, -12.0);
  root.add(hubOrangeLight);

  const tubesBackLight = new THREE.PointLight(0x88dcff, 5.8, 22, 1.3);
  tubesBackLight.position.set(0, 7.2, -19.5);
  root.add(tubesBackLight);

  // 3) GRAN SALA IZQUIERDA AISLADA (PROGRESSION — x = -42, z = -12)
  const leftHall = buildLargeWingHall('LeftWing_GiantHall', 0x2a66b8, true);
  leftHall.position.set(-42, 0, -12);
  root.add(leftHall);

  // 4) GRAN SALA DERECHA AISLADA (LOADOUT — x = +42, z = -12)
  const rightHall = buildLargeWingHall('RightWing_GiantHall', 0xb83048, false);
  rightHall.position.set(42, 0, -12);
  root.add(rightHall);

  // 5) Cintas, tubos y pozo; 6) constructores que los alimentan y los vacían
  const conveyors = createHubConveyorSystem();
  root.add(conveyors.group);
  const workers = createHubWorkersSystem({
    leftOrigin: new THREE.Vector3(-42, 0.5, -12),
    rightOrigin: new THREE.Vector3(42, 0.5, -12),
    conveyors,
  });
  root.add(workers.group);

  enableShadows(root);

  return {
    group: root,
    parts: {
      gateLeftPivot,
      gateRightPivot,
      obelisk,
      chains,
      motes,
      wellMotes,
      clouds,
      hubCyanLight,
      workers,
      conveyors,
      holoSpinLeft: commandDeck.holoSpinLeft,
      holoSpinRight: commandDeck.holoSpinRight,
      sideHalls: [leftHall, rightHall],
    },
  };
}
