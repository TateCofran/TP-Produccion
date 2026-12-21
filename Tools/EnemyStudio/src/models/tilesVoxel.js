import * as THREE from 'three';
import { enableShadows, makeGlowMaterial, positionTrack, rotationTrack, scaleTrack } from '../enemies/animHelpers.js';
import { VoxelGrid, createVoxelPaletteMaterial } from '../enemies/voxelBuilder.js';

// Cada tile mide exactamente 2.0 m x 2.0 m (16 x 16 voxels de 0.125 m) -> encajan perfecto en grilla de Unity!
const TV = 0.125;

// Paleta basada en TileIconPalette.asset de Shadow Realms + estética Voxel Dark Fantasy
const TILE_PALETTE = [
  '#384c36', // 0: Pasto base (Normal World)
  '#4c6644', // 1: Pasto claro / brizna
  '#273628', // 2: Pasto sombra / musgo
  '#4a3b2e', // 3: Tierra subterránea
  '#332b29', // 4: Roca profunda / borde
  '#c7bfb0', // 5: Camino básico claro (pathBasic)
  '#9e9585', // 6: Camino básico medio
  '#6f695f', // 7: Cordón / adoquín oscuro
  '#231c24', // 8: Obsidiana volcánica (DPS)
  '#d93333', // 9: Lava / DPS rojo
  '#ff8a24', // 10: Brasa naranja
  '#73ccff', // 11: Hielo claro (Slow)
  '#368ec9', // 12: Hielo profundo
  '#dceeff', // 13: Nieve
  '#ffd933', // 14: Runa eléctrica dorada (Stun)
  '#b87836', // 15: Bobina cobre
  '#5d297a', // 16: Anti-Heal púrpura
  '#38d868', // 17: Veneno / necrótico verde
  '#d832a8', // 18: Exposure magenta
  '#e3b542', // 19: Oro santuario (Core)
  '#f0eee8', // 20: Mármol blanco (Core)
];

const C = {
  GRASS: 0, GRASS_L: 1, GRASS_D: 2, DIRT: 3, ROCK: 4,
  ROAD_L: 5, ROAD_M: 6, CURB: 7,
  OBS: 8, LAVA: 9, EMBER: 10,
  ICE_L: 11, ICE_D: 12, SNOW: 13,
  STUN: 14, COPPER: 15,
  PURPLE: 16, TOXIC: 17, MAGENTA: 18,
  GOLD: 19, MARBLE: 20,
};

let sharedTileMat = null;
function getTileMat() {
  if (!sharedTileMat) {
    sharedTileMat = createVoxelPaletteMaterial('Mat_ShadowRealmsTileVoxel', TILE_PALETTE, {
      roughness: 0.86,
      metalness: 0.08,
    });
    sharedTileMat.material.userData.shared = true;
  }
  return sharedTileMat;
}

/**
 * Helper: crea el bloque base de 16x16x3 voxels (x: -8..7, z: -8..7, y: 0..2 -> Y=0..0.375m)
 * y esculpe el camino modular según qué lados conectan (N=-Z, S=+Z, E=+X, W=-X).
 */
function buildModularTileGrid({
  connections = { N: true, S: true, E: false, W: false },
  roadMain = C.ROAD_L,
  roadAlt = C.ROAD_M,
  curb = C.CURB,
  grassMain = C.GRASS,
  grassAlt = C.GRASS_L,
  hasRoad = true,
  accentProps = null,
}) {
  const g = new VoxelGrid();

  // Estratos inferiores (roca y tierra) apoyados en Y = 0
  g.fillBox(-8, 0, -8, 7, 0, 7, C.ROCK);
  g.fillBox(-8, 1, -8, 7, 1, 7, C.DIRT);

  // Superficie superior (y = 2)
  for (let x = -8; x <= 7; x++) {
    for (let z = -8; z <= 7; z++) {
      const checker = ((x + z) & 1) === 0;
      g.set(x, 2, z, checker ? grassMain : grassAlt);
    }
  }

  if (hasRoad) {
    const isRoadCell = (x, z) => {
      const inCenter = x >= -3 && x <= 2 && z >= -3 && z <= 2;
      if (inCenter) return true;
      if (connections.N && x >= -3 && x <= 2 && z < -3) return true;
      if (connections.S && x >= -3 && x <= 2 && z > 2) return true;
      if (connections.E && z >= -3 && z <= 2 && x > 2) return true;
      if (connections.W && z >= -3 && z <= 2 && x < -3) return true;
      return false;
    };

    const isCurbCell = (x, z) => {
      if (isRoadCell(x, z)) return false;
      return (
        isRoadCell(x + 1, z) ||
        isRoadCell(x - 1, z) ||
        isRoadCell(x, z + 1) ||
        isRoadCell(x, z - 1)
      );
    };

    for (let x = -8; x <= 7; x++) {
      for (let z = -8; z <= 7; z++) {
        if (isRoadCell(x, z)) {
          // Adoquines hundidos ligeramente (y=2) con patrón de textura
          const pattern = ((x * 3 + z * 5) & 3) === 0;
          g.set(x, 2, z, pattern ? roadAlt : roadMain);
        } else if (isCurbCell(x, z)) {
          // Cordón de piedra elevado 1 voxel en el borde del camino (y=2..3)
          g.set(x, 2, z, curb);
          if (((x + z) & 1) === 0) g.set(x, 3, z, curb);
        }
      }
    }
  }

  if (accentProps) accentProps(g);
  return g;
}

// ============================================================================
// 1. TILE GRASS (Celda construible para Torretas)
// ============================================================================
export function buildTileGrass() {
  const root = new THREE.Group();
  root.name = 'TileGrass_Root';
  const { material, colorCount } = getTileMat();

  const g = buildModularTileGrid({
    hasRoad: false,
    accentProps: (grid) => {
      // Marco sutil de piedra en las esquinas para marcar el slot de torreta
      for (const sx of [-7, 6]) {
        for (const sz of [-7, 6]) {
          grid.set(sx, 3, sz, C.CURB);
        }
      }
      // Matitas de pasto y piedritas decorativas
      grid.set(-5, 3, -4, C.GRASS_L);
      grid.set(-4, 3, -5, C.GRASS_D);
      grid.set(4, 3, 5, C.GRASS_L);
      grid.set(5, 3, -4, C.ROAD_M);
      grid.set(-5, 3, 4, C.GRASS_L);
    },
  });

  root.add(g.buildMesh('TileGrassMesh', material, TV, [0, 0, 0], colorCount));
  enableShadows(root);
  return { group: root, animations: [], joints: [] };
}

// ============================================================================
// 2. TILE PATH BASIC — Recto (N-S)
// ============================================================================
export function buildTileBasicStraight() {
  const root = new THREE.Group();
  root.name = 'TilePathBasic_Straight';
  const { material, colorCount } = getTileMat();

  const g = buildModularTileGrid({
    connections: { N: true, S: true, E: false, W: false },
    accentProps: (grid) => {
      // Farolitos de piedra / hitos en las esquinas
      grid.fillBox(-6, 3, -5, -6, 4, -5, C.CURB);
      grid.set(-6, 5, -5, C.GOLD);
      grid.fillBox(5, 3, 4, 5, 4, 4, C.CURB);
      grid.set(5, 5, 4, C.GOLD);
      grid.set(5, 3, -5, C.GRASS_L);
      grid.set(-6, 3, 5, C.GRASS_L);
    },
  });

  root.add(g.buildMesh('TileBasicStraightMesh', material, TV, [0, 0, 0], colorCount));
  enableShadows(root);
  return { group: root, animations: [], joints: [] };
}

// ============================================================================
// 3. TILE PATH BASIC — Curva (N-E)
// ============================================================================
export function buildTileBasicCorner() {
  const root = new THREE.Group();
  root.name = 'TilePathBasic_Corner';
  const { material, colorCount } = getTileMat();

  const g = buildModularTileGrid({
    connections: { N: true, S: false, E: true, W: false },
    accentProps: (grid) => {
      // Señal de piedra en la esquina exterior
      grid.fillBox(-6, 3, 5, -5, 4, 6, C.CURB);
      grid.set(-6, 5, 5, C.ROAD_L);
      grid.set(-6, 3, -5, C.GRASS_L);
      grid.set(5, 3, 5, C.GRASS_L);
    },
  });

  root.add(g.buildMesh('TileBasicCornerMesh', material, TV, [0, 0, 0], colorCount));
  enableShadows(root);
  return { group: root, animations: [], joints: [] };
}

// ============================================================================
// 4. TILE PATH BASIC — Bifurcación en T (N-E-W)
// ============================================================================
export function buildTileBasicFork() {
  const root = new THREE.Group();
  root.name = 'TilePathBasic_ForkT';
  const { material, colorCount } = getTileMat();

  const g = buildModularTileGrid({
    connections: { N: true, S: false, E: true, W: true },
    accentProps: (grid) => {
      // Poste indicador medieval en el borde sur de la bifurcación
      grid.fillBox(-1, 3, 5, 0, 5, 5, C.DIRT);
      grid.fillBox(-3, 6, 5, 2, 6, 5, C.ROAD_L);
    },
  });

  root.add(g.buildMesh('TileBasicForkMesh', material, TV, [0, 0, 0], colorCount));
  enableShadows(root);
  return { group: root, animations: [], joints: [] };
}

// ============================================================================
// 5. TILE PATH BASIC — Cruce / Plaza (+ 4 direcciones)
// ============================================================================
export function buildTileBasicCross() {
  const root = new THREE.Group();
  root.name = 'TilePathBasic_Cross';
  const { material, colorCount } = getTileMat();

  const g = buildModularTileGrid({
    connections: { N: true, S: true, E: true, W: true },
    accentProps: (grid) => {
      // Roseta ornamental de piedra en el centro del cruce
      grid.fillBox(-1, 2, -1, 0, 2, 0, C.GOLD);
      for (const sx of [-6, 5]) {
        for (const sz of [-6, 5]) {
          grid.fillBox(sx, 3, sz, sx, 4, sz, C.CURB);
        }
      }
    },
  });

  root.add(g.buildMesh('TileBasicCrossMesh', material, TV, [0, 0, 0], colorCount));
  enableShadows(root);
  return { group: root, animations: [], joints: [] };
}

// Helper para construir un rayo vertical en zigzag voxelado (de arriba hacia abajo)
function buildLightningBoltGroup(name, heightVoxels, mat) {
  const g = new THREE.Group();
  g.name = name;
  // Zigzag voxelado: segmentos verticales + codos horizontales + 2 ramificaciones
  const offsets = [
    [0.0, 0.0],
    [0.6, 0.2],
    [-0.5, -0.3],
    [0.7, 0.1],
    [-0.4, 0.4],
    [0.3, -0.2],
    [0.0, 0.0],
  ];
  const steps = offsets.length - 1;
  const segH = (heightVoxels / steps) * TV;
  for (let i = 0; i < steps; i++) {
    const [ox, oz] = offsets[i];
    const [nx, nz] = offsets[i + 1];
    const yTop = heightVoxels * TV - i * segH;
    const thickness = i < 2 ? 0.75 * TV : 0.6 * TV;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(thickness, segH + 0.35 * TV, thickness), mat);
    seg.position.set(ox * TV, yTop - segH * 0.5, oz * TV);
    g.add(seg);

    // Codo horizontal de unión
    const dx = (nx - ox) * TV;
    const dz = (nz - oz) * TV;
    const elbow = new THREE.Mesh(
      new THREE.BoxGeometry(Math.abs(dx) + thickness, 0.55 * TV, Math.abs(dz) + thickness),
      mat
    );
    elbow.position.set(((ox + nx) * 0.5) * TV, yTop - segH, ((oz + nz) * 0.5) * TV);
    g.add(elbow);
  }
  // Ramificación lateral izquierda
  const branchL = new THREE.Mesh(new THREE.BoxGeometry(1.8 * TV, 0.45 * TV, 0.45 * TV), mat);
  branchL.position.set(-1.3 * TV, heightVoxels * 0.58 * TV, 0.2 * TV);
  branchL.rotation.z = 0.55;
  g.add(branchL);
  // Ramificación lateral derecha
  const branchR = new THREE.Mesh(new THREE.BoxGeometry(1.5 * TV, 0.45 * TV, 0.45 * TV), mat);
  branchR.position.set(1.2 * TV, heightVoxels * 0.35 * TV, -0.2 * TV);
  branchR.rotation.z = -0.6;
  g.add(branchR);
  return g;
}

// Helper para cruz + aro de chispas en el suelo al caer un rayo
function buildImpactFlashGroup(name, mat) {
  const g = new THREE.Group();
  g.name = name;
  const barX = new THREE.Mesh(new THREE.BoxGeometry(3.4 * TV, 0.32 * TV, 0.55 * TV), mat);
  const barZ = new THREE.Mesh(new THREE.BoxGeometry(0.55 * TV, 0.32 * TV, 3.4 * TV), mat);
  const core = new THREE.Mesh(new THREE.BoxGeometry(1.5 * TV, 0.65 * TV, 1.5 * TV), mat);
  g.add(barX, barZ, core);
  for (const [sx, sz] of [[-1.3, -1.2], [1.3, -1.1], [-1.1, 1.3], [1.2, 1.2]]) {
    const spark = new THREE.Mesh(new THREE.BoxGeometry(0.45 * TV, 0.9 * TV, 0.45 * TV), mat);
    spark.position.set(sx * TV, 0.8 * TV, sz * TV);
    g.add(spark);
  }
  return g;
}

// ============================================================================
// 6. TILE PATH DPS (Camino Volcánico — Lava Viva, Chimeneas y Brasas)
// ============================================================================
export function buildTileDps() {
  const root = new THREE.Group();
  root.name = 'TilePath_DPS';
  const { material, colorCount } = getTileMat();
  const lavaGlow = makeGlowMaterial('Mat_TileLava', 0xff5a1f, 0xe82400, 2.2);
  const emberGlow = makeGlowMaterial('Mat_TileEmber', 0xffc436, 0xff6200, 2.4);

  const g = buildModularTileGrid({
    connections: { N: true, S: true, E: false, W: false },
    roadMain: C.OBS,
    roadAlt: C.LAVA,
    curb: C.ROCK,
    grassMain: C.ROCK,
    grassAlt: C.OBS,
    accentProps: (grid) => {
      // Grietas incandescentes esculpidas en el camino de obsidiana
      for (const [rx, rz] of [[-2, -6], [-1, -5], [0, -5], [1, -3], [0, -2], [-1, 0], [-2, 1], [1, 3], [0, 4], [-1, 6]]) {
        grid.set(rx, 2, rz, C.LAVA);
      }
      grid.set(-1, 2, -2, C.EMBER);
      grid.set(1, 2, 3, C.EMBER);

      // Chimenea volcánica en esquina NW (-7..-5, -7..-5)
      grid.fillBox(-7, 3, -7, -5, 4, -5, C.OBS);
      grid.fillBox(-7, 5, -7, -5, 5, -5, C.ROCK);
      grid.set(-6, 5, -6, C.LAVA);
      grid.set(-7, 6, -6, C.OBS);
      grid.set(-5, 6, -7, C.OBS);
      grid.set(-6, 6, -5, C.EMBER);

      // Chimenea volcánica en esquina SE (4..6, 4..6)
      grid.fillBox(4, 3, 4, 6, 4, 6, C.OBS);
      grid.fillBox(4, 5, 4, 6, 5, 6, C.ROCK);
      grid.set(5, 5, 5, C.LAVA);
      grid.set(6, 6, 5, C.OBS);
      grid.set(4, 6, 6, C.OBS);
      grid.set(5, 6, 4, C.EMBER);

      // Púas volcánicas dentadas y rocas calientes a ambos costados
      for (const z of [-2, 2, 6]) {
        grid.fillBox(-6, 3, z, -5, 4, z, C.OBS);
        grid.set(-5, 5, z, C.OBS);
        grid.set(-5, 6, z, C.EMBER);
      }
      for (const z of [-6, -2, 1]) {
        grid.fillBox(4, 3, z, 5, 4, z, C.OBS);
        grid.set(4, 5, z, C.OBS);
        grid.set(4, 6, z, C.EMBER);
      }
      // Mini pozos de lava a los lados del cordón
      grid.fillBox(-7, 2, 0, -6, 2, 1, C.LAVA);
      grid.fillBox(5, 2, -4, 6, 2, -3, C.LAVA);
    },
  });

  root.add(g.buildMesh('TileDpsMesh', material, TV, [0, 0, 0], colorCount));

  // Grietas de lava emisivas que pulsan en el camino
  const lavaGroup = new THREE.Group();
  lavaGroup.name = 'LavaPulse';
  for (const [x, z, w, d] of [
    [-1.2, -5.2, 2.0, 1.4],
    [0.8, -2.5, 1.6, 2.2],
    [-1.5, 0.8, 2.2, 1.5],
    [0.5, 3.8, 1.8, 2.0],
    [-6.0, -6.0, 1.1, 1.1],
    [5.0, 5.0, 1.1, 1.1],
  ]) {
    const yBase = Math.abs(x) > 3 ? 5.6 * TV : 3.05 * TV;
    const cr = new THREE.Mesh(new THREE.BoxGeometry(w * TV, 0.35 * TV, d * TV), lavaGlow);
    cr.position.set(x * TV, yBase, z * TV);
    lavaGroup.add(cr);
  }
  root.add(lavaGroup);

  // Chispas y brasas ascendiendo desde el camino y chimeneas
  const emberA = new THREE.Group();
  emberA.name = 'EmberA';
  for (const [x, y, z] of [[-1.5, 3.5, -4], [1.2, 4.2, 2.5], [-5.8, 6.2, -5.8]]) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.55 * TV, 0.55 * TV, 0.55 * TV), emberGlow);
    sp.position.set(x * TV, y * TV, z * TV);
    emberA.add(sp);
  }
  root.add(emberA);

  const emberB = new THREE.Group();
  emberB.name = 'EmberB';
  for (const [x, y, z] of [[0.6, 3.4, -1.5], [-0.8, 3.8, 4.5], [5.2, 6.2, 5.2]]) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.5 * TV, 0.5 * TV, 0.5 * TV), emberGlow);
    sp.position.set(x * TV, y * TV, z * TV);
    emberB.add(sp);
  }
  root.add(emberB);

  enableShadows(root);
  const idle = new THREE.AnimationClip('Idle', 2.2, [
    scaleTrack('LavaPulse', [0, 1.1, 2.2], [[1, 0.85, 1], [1.04, 1.45, 1.04], [1, 0.85, 1]]),
    positionTrack('EmberA', [0, 1.1, 2.2], [[0, 0, 0], [0.06, 0.45, -0.04], [0, 0, 0]]),
    scaleTrack('EmberA', [0, 0.3, 1.1, 1.9, 2.2], [0.2, 1.15, 0.9, 0.15, 0.2]),
    positionTrack('EmberB', [0, 1.1, 2.2], [[0, 0.35, 0], [0, 0, 0], [-0.05, 0.35, 0.05]]),
    scaleTrack('EmberB', [0, 0.7, 1.1, 1.5, 2.2], [0.85, 0.15, 0.2, 1.15, 0.85]),
  ]);

  return { group: root, animations: [idle], joints: [] };
}

// ============================================================================
// 7. TILE PATH SLOW (Camino Glacial — Placas de Hielo, Estalagmitas y Ventisca)
// ============================================================================
export function buildTileSlow() {
  const root = new THREE.Group();
  root.name = 'TilePath_Slow';
  const { material, colorCount } = getTileMat();
  const iceGlow = makeGlowMaterial('Mat_TileIce', 0x8ae8ff, 0x22a8f0, 1.6);
  const snowGlow = makeGlowMaterial('Mat_TileSnowFlake', 0xe8f7ff, 0x80d4ff, 1.1);

  const g = buildModularTileGrid({
    connections: { N: true, S: true, E: false, W: false },
    roadMain: C.ICE_L,
    roadAlt: C.ICE_D,
    curb: C.SNOW,
    grassMain: C.SNOW,
    grassAlt: C.ICE_L,
    accentProps: (grid) => {
      // Vetas de hielo cristalino profundo cruzando el camino
      for (const [rx, rz] of [[-2, -6], [-1, -5], [0, -4], [1, -2], [0, 0], [-1, 1], [-2, 3], [0, 5], [1, 6]]) {
        grid.set(rx, 2, rz, C.ICE_D);
      }
      // Montículos de nieve acumulada sobre los cordones
      for (const z of [-7, -4, 0, 4, 6]) {
        grid.set(-4, 3, z, C.SNOW);
        grid.set(3, 3, z, C.SNOW);
      }
      // Gran grupo de estalagmitas glaciares NW
      grid.fillBox(-7, 3, -6, -5, 5, -4, C.ICE_D);
      grid.fillBox(-6, 6, -6, -5, 7, -5, C.ICE_L);
      grid.set(-6, 8, -5, C.SNOW);
      grid.fillBox(-7, 3, -3, -6, 4, -3, C.SNOW);

      // Pináculo de hielo inclinado SE
      grid.fillBox(4, 3, 2, 6, 5, 5, C.ICE_L);
      grid.fillBox(5, 6, 3, 6, 8, 4, C.ICE_D);
      grid.set(5, 9, 4, C.SNOW);
      grid.set(4, 6, 4, C.ICE_L);

      // Cristales medianos NE y SW
      grid.fillBox(4, 3, -6, 5, 5, -5, C.ICE_D);
      grid.set(5, 6, -5, C.ICE_L);
      grid.fillBox(-7, 3, 3, -5, 5, 5, C.ICE_L);
      grid.set(-6, 6, 4, C.SNOW);
    },
  });

  root.add(g.buildMesh('TileSlowMesh', material, TV, [0, 0, 0], colorCount));

  // Dos cristales de escarcha tallados flotando y rotando a ambos lados
  const makeDiamondCrystal = (name, x, y, z) => {
    const cg = new THREE.Group();
    cg.name = name;
    cg.position.set(x * TV, y * TV, z * TV);
    const core = new THREE.Mesh(new THREE.BoxGeometry(1.1 * TV, 2.1 * TV, 1.1 * TV), iceGlow);
    const tipT = new THREE.Mesh(new THREE.BoxGeometry(0.6 * TV, 0.8 * TV, 0.6 * TV), snowGlow);
    tipT.position.y = 1.3 * TV;
    const tipB = new THREE.Mesh(new THREE.BoxGeometry(0.6 * TV, 0.8 * TV, 0.6 * TV), snowGlow);
    tipB.position.y = -1.3 * TV;
    cg.add(core, tipT, tipB);
    return cg;
  };
  root.add(makeDiamondCrystal('FrostCrystal_L', -5.5, 6.2, 0.2));
  root.add(makeDiamondCrystal('FrostCrystal_R', 5.2, 6.6, -1.8));

  // Ventisca / copos de escarcha flotando sobre el camino
  const snowA = new THREE.Group();
  snowA.name = 'SnowDriftA';
  for (const [x, y, z] of [[-1.5, 8.2, -3.5], [1.0, 9.0, 1.5], [-0.4, 7.6, 4.8]]) {
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.42 * TV, 0.42 * TV, 0.42 * TV), snowGlow);
    fl.position.set(x * TV, y * TV, z * TV);
    snowA.add(fl);
  }
  root.add(snowA);

  const snowB = new THREE.Group();
  snowB.name = 'SnowDriftB';
  for (const [x, y, z] of [[1.4, 8.5, -4.5], [-1.2, 7.9, 0.5], [0.6, 8.8, 3.8]]) {
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.38 * TV, 0.38 * TV, 0.38 * TV), snowGlow);
    fl.position.set(x * TV, y * TV, z * TV);
    snowB.add(fl);
  }
  root.add(snowB);

  enableShadows(root);
  const idle = new THREE.AnimationClip('Idle', 2.6, [
    positionTrack('FrostCrystal_L', [0, 1.3, 2.6], [[-5.5 * TV, 6.2 * TV, 0.2 * TV], [-5.5 * TV, 7.2 * TV, 0.2 * TV], [-5.5 * TV, 6.2 * TV, 0.2 * TV]]),
    rotationTrack('FrostCrystal_L', [0, 1.3, 2.6], [[0, 0, 0], [0, 180, 0], [0, 360, 0]]),
    positionTrack('FrostCrystal_R', [0, 1.3, 2.6], [[5.2 * TV, 7.2 * TV, -1.8 * TV], [5.2 * TV, 6.1 * TV, -1.8 * TV], [5.2 * TV, 7.2 * TV, -1.8 * TV]]),
    rotationTrack('FrostCrystal_R', [0, 1.3, 2.6], [[0, 360, 0], [0, 180, 0], [0, 0, 0]]),
    positionTrack('SnowDriftA', [0, 1.3, 2.6], [[0, 0.25, 0], [0.08, -0.35, 0.06], [0, 0.25, 0]]),
    positionTrack('SnowDriftB', [0, 1.3, 2.6], [[0.06, -0.3, -0.05], [-0.06, 0.25, 0.05], [0.06, -0.3, -0.05]]),
  ]);

  return { group: root, animations: [idle], joints: [] };
}

// ============================================================================
// 8. TILE PATH STUN (Camino Eléctrico — ¡RAYOS CAYENDO DEL CIELO EN EL CAMINO!)
// ============================================================================
export function buildTileStun() {
  const root = new THREE.Group();
  root.name = 'TilePath_Stun';
  const { material, colorCount } = getTileMat();
  const stunGlow = makeGlowMaterial('Mat_TileStun', 0xffe84d, 0xf2b000, 2.4);
  const boltCoreGlow = makeGlowMaterial('Mat_TileBoltCore', 0xffffff, 0xffe45e, 2.8);

  const g = buildModularTileGrid({
    connections: { N: true, S: true, E: false, W: false },
    roadMain: C.CURB,
    roadAlt: C.OBS,
    curb: C.COPPER,
    grassMain: C.ROCK,
    grassAlt: C.GRASS_D,
    accentProps: (grid) => {
      // Placas conductoras y runa de rayo incrustada en el centro del camino
      for (const [rx, rz] of [[-1, -5], [0, -4], [-1, -3], [0, -1], [-1, 0], [0, 1], [-1, 3], [0, 4], [1, 5]]) {
        grid.set(rx, 2, rz, C.STUN);
      }
      grid.fillBox(-2, 2, -1, 1, 2, 0, C.COPPER);
      grid.set(-1, 2, -1, C.STUN);
      grid.set(0, 2, 0, C.STUN);

      // 4 torres pararrayos / bobinas Tesla detalladas con base, anillos y corona
      for (const sx of [-6, 4]) {
        for (const sz of [-6, 4]) {
          // Pedestal 2x2 de piedra/cobre
          grid.fillBox(sx, 3, sz, sx + 1, 3, sz + 1, C.OBS);
          // Mástil central
          const cx = sx === -6 ? -5 : 4;
          const cz = sz === -6 ? -5 : 4;
          grid.fillBox(cx, 4, cz, cx, 7, cz, C.COPPER);
          // Anillo aislador a media altura
          grid.set(cx + (sx === -6 ? -1 : 1), 5, cz, C.GOLD);
          grid.set(cx, 5, cz + (sz === -6 ? -1 : 1), C.GOLD);
          // Esfera/punta pararrayos dorada arriba
          grid.set(cx, 8, cz, C.STUN);
        }
      }

      // Cables de cobre conectando las bobinas hacia el cordón del camino
      for (const sz of [-5, 4]) {
        grid.set(-4, 3, sz, C.GOLD);
        grid.set(3, 3, sz, C.GOLD);
      }
    },
  });

  root.add(g.buildMesh('TileStunMesh', material, TV, [0, 0, 0], colorCount));

  // 3 RAYOS VERTICALES CAYENDO DESDE EL CIELO DIRECTO SOBRE EL CAMINO!
  const bolt1 = buildLightningBoltGroup('SkyBolt_1', 15, boltCoreGlow);
  bolt1.position.set(-0.6 * TV, 3.0 * TV, -3.5 * TV);
  root.add(bolt1);

  const bolt2 = buildLightningBoltGroup('SkyBolt_2', 16, boltCoreGlow);
  bolt2.position.set(0.7 * TV, 3.0 * TV, 1.0 * TV);
  bolt2.rotation.y = 1.2;
  root.add(bolt2);

  const bolt3 = buildLightningBoltGroup('SkyBolt_3', 14.5, stunGlow);
  bolt3.position.set(-0.9 * TV, 3.0 * TV, 4.4 * TV);
  bolt3.rotation.y = -0.9;
  root.add(bolt3);

  // Chispas de impacto en el suelo del camino sincronizadas con cada rayo!
  const imp1 = buildImpactFlashGroup('Impact_1', stunGlow);
  imp1.position.set(-0.6 * TV, 3.15 * TV, -3.5 * TV);
  root.add(imp1);

  const imp2 = buildImpactFlashGroup('Impact_2', stunGlow);
  imp2.position.set(0.7 * TV, 3.15 * TV, 1.0 * TV);
  root.add(imp2);

  const imp3 = buildImpactFlashGroup('Impact_3', stunGlow);
  imp3.position.set(-0.9 * TV, 3.15 * TV, 4.4 * TV);
  root.add(imp3);

  // Arco eléctrico horizontal secundario entre las bobinas
  const arc = new THREE.Mesh(new THREE.BoxGeometry(9.0 * TV, 0.45 * TV, 0.45 * TV), stunGlow);
  arc.name = 'CoilArc';
  arc.position.set(-0.5 * TV, 7.6 * TV, -0.5 * TV);
  root.add(arc);

  enableShadows(root);
  const idle = new THREE.AnimationClip('Idle', 2.1, [
    // Rayo 1 cae en t = 0.15..0.38
    scaleTrack('SkyBolt_1', [0, 0.12, 0.18, 0.26, 0.36, 0.42, 2.1], [0.001, 0.001, 1.15, 0.9, 1.05, 0.001, 0.001]),
    scaleTrack('Impact_1',  [0, 0.14, 0.22, 0.38, 0.50, 2.1], [0.001, 0.001, 1.25, 0.85, 0.001, 0.001]),

    // Rayo 2 cae en t = 0.82..1.06
    scaleTrack('SkyBolt_2', [0, 0.78, 0.85, 0.94, 1.04, 1.10, 2.1], [0.001, 0.001, 1.2, 0.85, 1.1, 0.001, 0.001]),
    scaleTrack('Impact_2',  [0, 0.80, 0.88, 1.06, 1.18, 2.1], [0.001, 0.001, 1.3, 0.9, 0.001, 0.001]),

    // Rayo 3 cae en t = 1.48..1.72
    scaleTrack('SkyBolt_3', [0, 1.44, 1.50, 1.60, 1.70, 1.76, 2.1], [0.001, 0.001, 1.1, 0.95, 1.05, 0.001, 0.001]),
    scaleTrack('Impact_3',  [0, 1.46, 1.54, 1.72, 1.84, 2.1], [0.001, 0.001, 1.2, 0.8, 0.001, 0.001]),

    // Arco entre bobinas salta dos veces
    scaleTrack('CoilArc', [0, 0.52, 0.60, 0.68, 1.22, 1.30, 1.38, 2.1], [0.001, 0.001, 1.05, 0.001, 0.001, 1.05, 0.001, 0.001]),
  ]);

  return { group: root, animations: [idle], joints: [] };
}

// ============================================================================
// 9. TILE PATH ANTI-HEAL (Camino Maldito — Espinas, Tótems de Cráneo y Miasma)
// ============================================================================
export function buildTileAntiHeal() {
  const root = new THREE.Group();
  root.name = 'TilePath_AntiHeal';
  const { material, colorCount } = getTileMat();
  const toxicGlow = makeGlowMaterial('Mat_TileAntiHeal', 0x45ff82, 0x00c848, 2.0);
  const curseGlow = makeGlowMaterial('Mat_TileCurse', 0xd84dff, 0x7b18c4, 1.7);

  const g = buildModularTileGrid({
    connections: { N: true, S: false, E: false, W: true },
    roadMain: C.OBS,
    roadAlt: C.PURPLE,
    curb: C.PURPLE,
    grassMain: C.GRASS_D,
    grassAlt: C.ROCK,
    accentProps: (grid) => {
      // Grietas tóxicas en la curva del camino
      for (const [rx, rz] of [[-5, -1], [-3, 0], [-1, 1], [0, -1], [0, -4], [-1, -6]]) {
        grid.set(rx, 2, rz, C.TOXIC);
      }

      // Espinas retorcidas púrpuras en la esquina exterior SE (3..6, 3..6)
      grid.fillBox(4, 3, -6, 5, 6, -5, C.PURPLE);
      grid.set(4, 7, -5, C.TOXIC);
      grid.set(3, 5, -5, C.MAGENTA);

      // Tótem necrótico con cráneo voxel grande en la esquina SE (4..6, 3..5)
      grid.fillBox(4, 3, 3, 6, 4, 5, C.OBS);
      grid.fillBox(4, 5, 3, 6, 7, 5, C.MARBLE);
      grid.set(4, 6, 4, C.OBS); // Cuenca ocular mirando al camino
      grid.set(4, 5, 3, C.OBS);
      grid.set(5, 8, 4, C.PURPLE);

      // Enredadera espinosa en esquina SW (-7..-5, 4..6)
      grid.fillBox(-6, 3, 4, -5, 5, 5, C.PURPLE);
      grid.set(-5, 6, 4, C.MAGENTA);
      grid.set(-6, 4, 6, C.TOXIC);

      // Caldero/pozo de piedra necrótico en esquina NW (-7..-5, -7..-5)
      grid.fillBox(-7, 3, -7, -5, 4, -5, C.OBS);
      grid.set(-6, 4, -6, C.TOXIC);
      grid.set(-6, 5, -6, C.TOXIC);
    },
  });

  root.add(g.buildMesh('TileAntiHealMesh', material, TV, [0, 0, 0], colorCount));

  // Charco de miasma necrótico en el cruce de la curva
  const miasma = new THREE.Group();
  miasma.name = 'ToxicPulse';
  const poolMain = new THREE.Mesh(new THREE.BoxGeometry(3.2 * TV, 0.4 * TV, 3.2 * TV), toxicGlow);
  poolMain.position.set(-0.5 * TV, 3.08 * TV, -0.5 * TV);
  const poolRing = new THREE.Mesh(new THREE.BoxGeometry(4.2 * TV, 0.22 * TV, 4.2 * TV), curseGlow);
  poolRing.position.set(-0.5 * TV, 3.02 * TV, -0.5 * TV);
  miasma.add(poolMain, poolRing);
  root.add(miasma);

  // Ojos verdes brillantes del cráneo tótem
  const skullEye = new THREE.Mesh(new THREE.BoxGeometry(0.45 * TV, 0.5 * TV, 0.5 * TV), toxicGlow);
  skullEye.name = 'SkullEyeGlow';
  skullEye.position.set(3.85 * TV, 6.4 * TV, 4.5 * TV);
  root.add(skullEye);

  // Esporas y burbujas tóxicas elevándose desde el camino y el pozo
  const sporesA = new THREE.Group();
  sporesA.name = 'SporesA';
  for (const [x, y, z] of [[-0.8, 3.5, -0.6], [-5.5, 5.2, -5.5], [-3.2, 3.6, 0.5]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.6 * TV, 0.6 * TV, 0.6 * TV), toxicGlow);
    b.position.set(x * TV, y * TV, z * TV);
    sporesA.add(b);
  }
  root.add(sporesA);

  const sporesB = new THREE.Group();
  sporesB.name = 'SporesB';
  for (const [x, y, z] of [[0.4, 3.5, -3.4], [-1.5, 3.6, 1.0], [4.5, 7.6, -4.5]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.5 * TV, 0.5 * TV, 0.5 * TV), curseGlow);
    b.position.set(x * TV, y * TV, z * TV);
    sporesB.add(b);
  }
  root.add(sporesB);

  enableShadows(root);
  const idle = new THREE.AnimationClip('Idle', 2.4, [
    scaleTrack('ToxicPulse', [0, 1.2, 2.4], [[0.9, 1, 0.9], [1.15, 1.3, 1.15], [0.9, 1, 0.9]]),
    scaleTrack('SkullEyeGlow', [0, 0.6, 1.2, 1.8, 2.4], [0.9, 1.35, 0.9, 1.35, 0.9]),
    positionTrack('SporesA', [0, 1.2, 2.4], [[0, 0, 0], [0.05, 0.48, -0.05], [0, 0, 0]]),
    scaleTrack('SporesA', [0, 0.4, 1.2, 2.0, 2.4], [0.2, 1.15, 0.85, 0.15, 0.2]),
    positionTrack('SporesB', [0, 1.2, 2.4], [[-0.04, 0.42, 0.04], [0, 0, 0], [-0.04, 0.42, 0.04]]),
    scaleTrack('SporesB', [0, 0.8, 1.2, 1.6, 2.4], [0.85, 0.15, 0.2, 1.15, 0.85]),
  ]);

  return { group: root, animations: [idle], joints: [] };
}

// ============================================================================
// 10. TILE PATH HYBRID (Slow + DPS — Hielo vs Magma + Choque de Vapor Central)
// ============================================================================
export function buildTileHybridSlowDps() {
  const root = new THREE.Group();
  root.name = 'TilePath_HybridSlowDps';
  const { material, colorCount } = getTileMat();
  const iceGlow = makeGlowMaterial('Mat_HybridIce', 0x7ee6ff, 0x20a4f0, 1.7);
  const lavaGlow = makeGlowMaterial('Mat_HybridLava', 0xff5a1f, 0xe82400, 2.1);
  const steamGlow = makeGlowMaterial('Mat_HybridSteam', 0xe6f0fa, 0x9cb4cc, 0.7);

  const g = new VoxelGrid();
  g.fillBox(-8, 0, -8, 7, 0, 7, C.ROCK);
  g.fillBox(-8, 1, -8, 7, 1, 7, C.DIRT);
  for (let x = -8; x <= 7; x++) {
    for (let z = -8; z <= 7; z++) {
      const isIceSide = x < 0;
      const inRoad = x >= -3 && x <= 2;
      if (inRoad) {
        g.set(x, 2, z, isIceSide ? ((z & 1) ? C.ICE_L : C.ICE_D) : ((z & 1) ? C.OBS : C.LAVA));
      } else if (x === -4 || x === 3) {
        g.set(x, 2, z, isIceSide ? C.SNOW : C.ROCK);
        if ((z & 1) === 0) g.set(x, 3, z, isIceSide ? C.ICE_L : C.EMBER);
      } else {
        g.set(x, 2, z, isIceSide ? (((x + z) & 1) ? C.SNOW : C.ICE_L) : (((x + z) & 1) ? C.OBS : C.ROCK));
      }
    }
  }
  // Lado Oeste (Hielo): grandes estalagmitas y nieve
  g.fillBox(-7, 3, -5, -5, 6, -3, C.ICE_D);
  g.fillBox(-6, 7, -5, -5, 8, -4, C.ICE_L);
  g.set(-6, 9, -4, C.SNOW);
  g.fillBox(-7, 3, 2, -5, 5, 4, C.ICE_L);
  g.set(-6, 6, 3, C.SNOW);

  // Lado Este (Magma): chimenea volcánica y púas ardientes
  g.fillBox(4, 3, 2, 6, 6, 4, C.OBS);
  g.set(5, 6, 3, C.LAVA);
  g.set(6, 7, 4, C.EMBER);
  g.fillBox(4, 3, -5, 6, 5, -3, C.OBS);
  g.set(5, 6, -4, C.EMBER);

  root.add(g.buildMesh('TileHybridMesh', material, TV, [0, 0, 0], colorCount));

  // Cristal de hielo giratorio en el lado izquierdo
  const iceShard = new THREE.Group();
  iceShard.name = 'HybridIceCrystal';
  iceShard.position.set(-5.6 * TV, 6.8 * TV, -0.5 * TV);
  iceShard.add(new THREE.Mesh(new THREE.BoxGeometry(1.1 * TV, 2.2 * TV, 1.1 * TV), iceGlow));
  root.add(iceShard);

  // Grietas de lava y brasas en el lado derecho
  const lavaHalf = new THREE.Group();
  lavaHalf.name = 'HybridLava';
  for (const z of [-4.5, 0.5, 4.5]) {
    const cr = new THREE.Mesh(new THREE.BoxGeometry(1.4 * TV, 0.35 * TV, 2.0 * TV), lavaGlow);
    cr.position.set(1.2 * TV, 3.05 * TV, z * TV);
    lavaHalf.add(cr);
  }
  root.add(lavaHalf);

  // Nubes de VAPOR subiendo en la línea central donde chocan el hielo y la lava!
  const steamA = new THREE.Group();
  steamA.name = 'SteamA';
  for (const [y, z, s] of [[3.8, -4.2, 1.1], [4.5, 1.8, 1.25]]) {
    const puff = new THREE.Mesh(new THREE.BoxGeometry(s * TV, s * TV, s * TV), steamGlow);
    puff.position.set(0, y * TV, z * TV);
    steamA.add(puff);
  }
  root.add(steamA);

  const steamB = new THREE.Group();
  steamB.name = 'SteamB';
  for (const [y, z, s] of [[4.0, -1.2, 1.2], [3.8, 4.6, 1.0]]) {
    const puff = new THREE.Mesh(new THREE.BoxGeometry(s * TV, s * TV, s * TV), steamGlow);
    puff.position.set(0, y * TV, z * TV);
    steamB.add(puff);
  }
  root.add(steamB);

  enableShadows(root);
  const idle = new THREE.AnimationClip('Idle', 2.4, [
    positionTrack('HybridIceCrystal', [0, 1.2, 2.4], [[-5.6 * TV, 6.8 * TV, -0.5 * TV], [-5.6 * TV, 7.8 * TV, -0.5 * TV], [-5.6 * TV, 6.8 * TV, -0.5 * TV]]),
    rotationTrack('HybridIceCrystal', [0, 1.2, 2.4], [[0, 0, 0], [0, 180, 0], [0, 360, 0]]),
    scaleTrack('HybridLava', [0, 1.2, 2.4], [[1, 0.85, 1], [1.05, 1.4, 1.05], [1, 0.85, 1]]),
    positionTrack('SteamA', [0, 1.2, 2.4], [[0, 0, 0], [0, 0.42, 0], [0, 0, 0]]),
    scaleTrack('SteamA', [0, 0.4, 1.2, 2.0, 2.4], [0.25, 1.1, 0.85, 0.2, 0.25]),
    positionTrack('SteamB', [0, 1.2, 2.4], [[0, 0.42, 0], [0, 0, 0], [0, 0.42, 0]]),
    scaleTrack('SteamB', [0, 0.8, 1.2, 1.6, 2.4], [0.85, 0.2, 0.25, 1.1, 0.85]),
  ]);

  return { group: root, animations: [idle], joints: [] };
}

// ============================================================================
// 11. TILE CORE (Santuario del Núcleo del Jugador con Cristal Dual giratorio!)
// ============================================================================
export function buildTileCore() {
  const root = new THREE.Group();
  root.name = 'TileCore_Root';
  const { material, colorCount } = getTileMat();
  const coreGlow = makeGlowMaterial('Mat_CoreCrystal', 0x55e4ff, 0x00a2ff, 2.2);

  const g = new VoxelGrid();
  g.fillBox(-8, 0, -8, 7, 1, 7, C.ROCK);
  g.fillBox(-8, 2, -8, 7, 2, 7, C.MARBLE);
  g.fillBox(-6, 3, -6, 5, 3, 5, C.CURB);
  g.fillBox(-4, 4, -4, 3, 4, 3, C.GOLD);
  // 4 obeliscos protectores del Core
  for (const sx of [-6, 5]) {
    for (const sz of [-6, 5]) {
      g.fillBox(sx, 3, sz, sx, 9, sz, C.MARBLE);
      g.set(sx, 10, sz, C.GOLD);
    }
  }
  root.add(g.buildMesh('CoreBaseMesh', material, TV, [0, 0, 0], colorCount));

  // Gran Cristal del Núcleo levitando en el centro!
  const crystal = new THREE.Group();
  crystal.name = 'CoreCrystal';
  crystal.position.set(0, 11 * TV, 0);
  const cg = new VoxelGrid();
  cg.set(0, 4, 0, 0);
  cg.fillBox(-1, 2, -1, 1, 3, 1, 0);
  cg.fillBox(-2, -1, -2, 2, 1, 2, 0);
  cg.fillBox(-1, -3, -1, 1, -2, 1, 0);
  cg.set(0, -4, 0, 0);
  crystal.add(cg.buildMesh('CoreCrystalMesh', coreGlow, TV * 0.9, [0.5, 0.5, 0.5], 1));
  root.add(crystal);

  enableShadows(root);
  const idle = new THREE.AnimationClip('Idle', 2.6, [
    positionTrack('CoreCrystal', [0, 1.3, 2.6], [[0, 11 * TV, 0], [0, 12.8 * TV, 0], [0, 11 * TV, 0]]),
    rotationTrack('CoreCrystal', [0, 1.3, 2.6], [[0, 0, 0], [0, 180, 0], [0, 360, 0]]),
  ]);

  return { group: root, animations: [idle], joints: ['CoreCrystal'] };
}

// ============================================================================
// 12. TILE PORTAL (Portal de Spawn — Runas Laterales, Camino Conectado y Energía Saliendo!)
// ============================================================================
export function buildTilePortal() {
  const root = new THREE.Group();
  root.name = 'TilePortal_Root';
  const { material, colorCount } = getTileMat();
  const vortexGlow = makeGlowMaterial('Mat_PortalVortex', 0xd83bff, 0x9900e8, 2.3);
  const runeGlow = makeGlowMaterial('Mat_PortalRunes', 0xff5ce6, 0xc818ff, 2.5);
  const surgeGlow = makeGlowMaterial('Mat_PortalSurge', 0x70f0ff, 0x9e3bff, 2.4);

  const g = new VoxelGrid();
  // Estratos inferiores idénticos a los demás tiles (encajan exacto en Y=0..0.375)
  g.fillBox(-8, 0, -8, 7, 0, 7, C.ROCK);
  g.fillBox(-8, 1, -8, 7, 1, 7, C.DIRT);

  // Piso alrededor: pasto con transición orgánica hacia roca corrupta cerca del arco!
  for (let x = -8; x <= 7; x++) {
    for (let z = -8; z <= 7; z++) {
      const distPortal = Math.hypot(x + 0.5, z + 2.0);
      const checker = ((x + z) & 1) === 0;
      if (distPortal < 4.5) {
        g.set(x, 2, z, checker ? C.OBS : C.ROCK);
      } else if (distPortal < 6.4) {
        g.set(x, 2, z, checker ? C.ROCK : C.GRASS_D);
      } else {
        g.set(x, 2, z, checker ? C.GRASS : C.GRASS_L);
      }
    }
  }

  // Camino de conexión exacto saliendo hacia el Sur (+Z): x = -3..2, cordón en x = -4 y x = 3!
  for (let z = 0; z <= 7; z++) {
    for (let x = -3; x <= 2; x++) {
      const nearPortal = z <= 1;
      const pattern = ((x * 3 + z * 5) & 3) === 0;
      g.set(x, 2, z, nearPortal ? (pattern ? C.PURPLE : C.CURB) : (pattern ? C.ROAD_M : C.ROAD_L));
    }
    // Cordones de piedra conectando con el siguiente tile
    g.set(-4, 2, z, C.CURB);
    g.set(3, 2, z, C.CURB);
    if ((z & 1) === 0 && z >= 2) {
      g.set(-4, 3, z, C.CURB);
      g.set(3, 3, z, C.CURB);
    }
  }

  // Plataforma escalonada de obsidiana bajo el portal (z = -5..0)
  g.fillBox(-7, 3, -5, 6, 3, -1, C.ROCK);
  g.fillBox(-6, 4, -4, 5, 4, -1, C.OBS);
  // Escalón rúnico de salida al camino
  g.fillBox(-3, 3, 0, 2, 3, 0, C.OBS);
  g.set(-1, 3, 0, C.PURPLE);
  g.set(0, 3, 0, C.PURPLE);

  // Gran Arco Monumental de Obsidiana con contrafuertes y cuernos coronados
  // Pilar izquierdo (-6..-4) y derecho (3..5)
  g.fillBox(-6, 4, -4, -4, 14, -1, C.OBS);
  g.fillBox(3, 4, -4, 5, 14, -1, C.OBS);
  // Contrafuertes exteriores
  g.fillBox(-7, 4, -3, -7, 9, -2, C.ROCK);
  g.fillBox(6, 4, -3, 6, 9, -2, C.ROCK);
  g.set(-7, 10, -2, C.PURPLE);
  g.set(6, 10, -2, C.PURPLE);

  // Dintel y arco superior escalonado
  g.fillBox(-6, 14, -4, 5, 16, -1, C.OBS);
  g.fillBox(-5, 16, -4, 4, 17, -1, C.ROCK);
  g.fillBox(-3, 17, -3, 2, 18, -2, C.PURPLE);
  // Cuernos/pináculos laterales arriba del portal
  g.fillBox(-7, 15, -3, -6, 18, -2, C.OBS);
  g.set(-7, 19, -2, C.MAGENTA);
  g.fillBox(5, 15, -3, 6, 18, -2, C.OBS);
  g.set(6, 19, -2, C.MAGENTA);
  // Clave central dorada/magenta
  g.fillBox(-1, 15, -1, 0, 17, -1, C.MAGENTA);

  // Dos monolitos rúnicos pequeños flanqueando la salida del camino!
  g.fillBox(-7, 3, 3, -6, 7, 4, C.OBS);
  g.set(-6, 8, 3, C.PURPLE);
  g.fillBox(5, 3, 3, 6, 7, 4, C.OBS);
  g.set(5, 8, 3, C.PURPLE);
  // Matitas de pasto en las esquinas exteriores
  g.set(-7, 3, 6, C.GRASS_L);
  g.set(6, 3, 6, C.GRASS_L);
  g.set(-7, 3, -7, C.GRASS_D);
  g.set(6, 3, -7, C.GRASS_D);

  root.add(g.buildMesh('PortalArchMesh', material, TV, [0, 0, 0], colorCount));

  // RUNAS ESCRITAS EMISIVAS EN LOS COSTADOS Y FRENTE DE LOS PILARES + MONOLITOS!
  const runesGroup = new THREE.Group();
  runesGroup.name = 'PortalRunes';
  const addRuneGlyph = (x, y, z, w, h, d, mat = runeGlow) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w * TV, h * TV, d * TV), mat);
    m.position.set(x * TV, y * TV, z * TV);
    runesGroup.add(m);
  };
  // Columna de runas grabadas en la cara frontal (+Z = 0.08) de ambos pilares (centros X = -4.5 y +4.5)
  for (const px of [-4.5, 4.5]) {
    // Runa 1 (horquilla ᛉ)
    addRuneGlyph(px, 12.2, 0.08, 0.35, 1.5, 0.22);
    addRuneGlyph(px - 0.45, 12.6, 0.08, 0.45, 0.32, 0.22);
    addRuneGlyph(px + 0.45, 12.6, 0.08, 0.45, 0.32, 0.22);
    // Runa 2 (diamante/ojo ᛟ)
    addRuneGlyph(px, 9.6, 0.08, 0.95, 0.28, 0.22, surgeGlow);
    addRuneGlyph(px, 8.7, 0.08, 0.95, 0.28, 0.22, surgeGlow);
    addRuneGlyph(px - 0.38, 9.15, 0.08, 0.28, 0.85, 0.22, surgeGlow);
    addRuneGlyph(px + 0.38, 9.15, 0.08, 0.28, 0.85, 0.22, surgeGlow);
    // Runa 3 (lanza ᛏ)
    addRuneGlyph(px, 6.4, 0.08, 0.35, 1.5, 0.22);
    addRuneGlyph(px, 7.0, 0.08, 1.15, 0.3, 0.22);
  }
  // Runas grabadas en los COSTADOS EXTERIORES (-X = -6.08 y +X = +6.08) de los pilares (z centro = -2.0)
  for (const sideX of [-6.08, 6.08]) {
    addRuneGlyph(sideX, 12.8, -2.0, 0.22, 1.5, 0.35);
    addRuneGlyph(sideX, 13.1, -1.55, 0.22, 0.32, 0.75);
    addRuneGlyph(sideX, 10.6, -2.0, 0.22, 1.3, 0.32, surgeGlow);
    addRuneGlyph(sideX, 10.6, -2.4, 0.22, 0.32, 0.85, surgeGlow);
    addRuneGlyph(sideX, 8.4, -2.0, 0.22, 1.2, 0.32, runeGlow);
    addRuneGlyph(sideX, 8.8, -2.0, 0.22, 0.3, 1.0, runeGlow);
  }
  // Runas grabadas en los monolitos laterales junto al camino (cara interior hacia el camino y cara frontal +Z)
  for (const [innerX, frontX] of [[-4.92, -6.0], [4.92, 6.0]]) {
    // Cara mirando al camino
    addRuneGlyph(innerX, 5.8, 4.0, 0.22, 1.4, 0.32, surgeGlow);
    addRuneGlyph(innerX, 6.2, 4.0, 0.22, 0.3, 1.05, runeGlow);
    // Cara mirando al frente (+Z = 5.08)
    addRuneGlyph(frontX, 5.8, 5.08, 0.32, 1.4, 0.22, runeGlow);
    addRuneGlyph(frontX, 6.2, 5.08, 1.0, 0.3, 0.22, surgeGlow);
  }
  root.add(runesGroup);

  // Vórtice dimensional interior (núcleo pulsante + anillo interior giratorio)
  const vortex = new THREE.Group();
  vortex.name = 'PortalVortex';
  vortex.position.set(0, 9.2 * TV, -2.0 * TV);
  vortex.add(new THREE.Mesh(new THREE.BoxGeometry(6.1 * TV, 9.8 * TV, 0.65 * TV), vortexGlow));
  root.add(vortex);

  const ring = new THREE.Group();
  ring.name = 'PortalRing';
  ring.position.set(0, 9.2 * TV, -0.6 * TV);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(0.95 * TV, 0.95 * TV, 0.4 * TV),
      i % 2 === 0 ? runeGlow : surgeGlow
    );
    seg.position.set(Math.cos(a) * 2.5 * TV, Math.sin(a) * 3.6 * TV, 0);
    ring.add(seg);
  }
  root.add(ring);

  // EFECTOS QUE SALEN DEL PORTAL HACIA EL CAMINO (+Z)!
  const makeSurgeWave = (name, sizeW, sizeH, mat) => {
    const sg = new THREE.Group();
    sg.name = name;
    sg.position.set(0, 8.6 * TV, -1.5 * TV);
    // Estela / anillo de energía proyectado hacia adelante
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(sizeW * TV, 0.42 * TV, 0.42 * TV), mat);
    topBar.position.y = sizeH * 0.5 * TV;
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(sizeW * TV, 0.42 * TV, 0.42 * TV), mat);
    botBar.position.y = -sizeH * 0.5 * TV;
    const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.42 * TV, sizeH * TV, 0.42 * TV), mat);
    leftBar.position.x = -sizeW * 0.5 * TV;
    const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.42 * TV, sizeH * TV, 0.42 * TV), mat);
    rightBar.position.x = sizeW * 0.5 * TV;
    sg.add(topBar, botBar, leftBar, rightBar);
    return sg;
  };
  root.add(makeSurgeWave('PortalWave_A', 4.6, 6.2, runeGlow));
  root.add(makeSurgeWave('PortalWave_B', 3.8, 5.2, surgeGlow));

  // Orbes y estelas dimensionales saliendo disparados del portal sobre el camino!
  const orbA = new THREE.Group();
  orbA.name = 'PortalOrb_A';
  orbA.position.set(-1.3 * TV, 7.2 * TV, -1.6 * TV);
  orbA.add(new THREE.Mesh(new THREE.BoxGeometry(0.8 * TV, 0.8 * TV, 2.2 * TV), surgeGlow));
  root.add(orbA);

  const orbB = new THREE.Group();
  orbB.name = 'PortalOrb_B';
  orbB.position.set(1.4 * TV, 10.6 * TV, -1.6 * TV);
  orbB.add(new THREE.Mesh(new THREE.BoxGeometry(0.75 * TV, 0.75 * TV, 2.0 * TV), runeGlow));
  root.add(orbB);

  const orbC = new THREE.Group();
  orbC.name = 'PortalOrb_C';
  orbC.position.set(0.2 * TV, 5.6 * TV, -1.6 * TV);
  orbC.add(new THREE.Mesh(new THREE.BoxGeometry(0.7 * TV, 0.7 * TV, 1.8 * TV), vortexGlow));
  root.add(orbC);

  enableShadows(root);
  const idle = new THREE.AnimationClip('Idle', 2.4, [
    scaleTrack('PortalVortex', [0, 1.2, 2.4], [[0.96, 0.96, 1], [1.04, 1.03, 1.45], [0.96, 0.96, 1]]),
    rotationTrack('PortalRing', [0, 1.2, 2.4], [[0, 0, 0], [0, 0, -180], [0, 0, -360]]),
    scaleTrack('PortalRunes', [0, 0.6, 1.2, 1.8, 2.4], [0.97, 1.03, 0.97, 1.03, 0.97]),

    // Onda A sale del portal hacia el camino (+Z) y se disipa
    positionTrack('PortalWave_A', [0, 1.2, 2.4], [[0, 8.6 * TV, -1.5 * TV], [0, 7.6 * TV, 5.8 * TV], [0, 8.6 * TV, -1.5 * TV]]),
    scaleTrack('PortalWave_A', [0, 0.25, 1.0, 1.25, 2.4], [0.15, 0.95, 1.2, 0.001, 0.001]),

    // Onda B desfasada a la mitad del ciclo
    positionTrack('PortalWave_B', [0, 1.15, 1.2, 2.35, 2.4], [[0, 8.6 * TV, -1.5 * TV], [0, 8.6 * TV, -1.5 * TV], [0, 8.6 * TV, -1.5 * TV], [0, 7.4 * TV, 5.6 * TV], [0, 8.6 * TV, -1.5 * TV]]),
    scaleTrack('PortalWave_B', [0, 1.18, 1.45, 2.15, 2.38, 2.4], [0.001, 0.001, 0.95, 1.15, 0.001, 0.001]),

    // Orbes/estelas disparados desde el vórtice hacia el camino (+Z)
    positionTrack('PortalOrb_A', [0, 1.1, 1.15, 2.4], [[-1.3 * TV, 7.2 * TV, -1.6 * TV], [-2.0 * TV, 5.2 * TV, 6.8 * TV], [-1.3 * TV, 7.2 * TV, -1.6 * TV], [-1.3 * TV, 7.2 * TV, -1.6 * TV]]),
    scaleTrack('PortalOrb_A', [0, 0.15, 0.95, 1.12, 2.4], [0.001, 1.1, 0.85, 0.001, 0.001]),

    positionTrack('PortalOrb_B', [0, 0.75, 1.9, 1.95, 2.4], [[1.4 * TV, 10.6 * TV, -1.6 * TV], [1.4 * TV, 10.6 * TV, -1.6 * TV], [2.1 * TV, 7.8 * TV, 6.8 * TV], [1.4 * TV, 10.6 * TV, -1.6 * TV], [1.4 * TV, 10.6 * TV, -1.6 * TV]]),
    scaleTrack('PortalOrb_B', [0, 0.75, 0.92, 1.75, 1.92, 2.4], [0.001, 0.001, 1.1, 0.8, 0.001, 0.001]),

    positionTrack('PortalOrb_C', [0, 0.4, 1.55, 1.6, 2.4], [[0.2 * TV, 5.6 * TV, -1.6 * TV], [0.2 * TV, 5.6 * TV, -1.6 * TV], [-0.4 * TV, 4.4 * TV, 6.6 * TV], [0.2 * TV, 5.6 * TV, -1.6 * TV], [0.2 * TV, 5.6 * TV, -1.6 * TV]]),
    scaleTrack('PortalOrb_C', [0, 0.4, 0.58, 1.4, 1.58, 2.4], [0.001, 0.001, 1.05, 0.85, 0.001, 0.001]),
  ]);

  return { group: root, animations: [idle], joints: ['PortalVortex', 'PortalRing'] };
}

// ============================================================================
// TILES DE CELDA COMPLETA 1x1 PARA UNITY (CONEXIÓN 100% EN LAS 4 DIRECCIONES!)
// Cada celda en Unity (LayoutInstantiator) es 1x1: Grass o Path completo de borde a borde,
// sin pasto cortando los costados, para que cualquier TileLayout conecte sin grietas!
// ============================================================================

function makeFullCellBase(topFn) {
  const g = new VoxelGrid();
  g.fillBox(-8, 0, -8, 7, 0, 7, C.ROCK);
  g.fillBox(-8, 1, -8, 7, 1, 7, C.DIRT);
  for (let x = -8; x <= 7; x++) {
    for (let z = -8; z <= 7; z++) {
      g.set(x, 2, z, topFn(x, z));
    }
  }
  return g;
}

// 13. CELL GRASS FULL (Pasto Voxel limpio 1x1 sin puntitos repetitivos en las esquinas)
export function buildCellGrassFull() {
  const root = new THREE.Group();
  root.name = 'CellGrass_Full';
  const { material, colorCount } = getTileMat();

  const g = makeFullCellBase((x, z) => {
    const h = ((x * 7 + z * 13) & 7);
    if (h === 0) return C.GRASS_D;
    if (h === 3 || h === 6) return C.GRASS_L;
    return C.GRASS;
  });
  // Detalles muy sutiles al ras (3 briznas chiquitas sin pilares repetitivos)
  g.set(-5, 3, -4, C.GRASS_L);
  g.set(4, 3, 5, C.GRASS_D);
  g.set(3, 3, -5, C.GRASS_L);

  root.add(g.buildMesh('CellGrassFullMesh', material, TV, [0, 0, 0], colorCount));
  enableShadows(root);
  return { group: root, animations: [], joints: [] };
}

// 14. CELL PATH BASIC FULL (100% adoquines voxel de borde a borde — conecta en N, S, E y W!)
export function buildCellPathBasicFull() {
  const root = new THREE.Group();
  root.name = 'CellPathBasic_Full';
  const { material, colorCount } = getTileMat();

  const g = makeFullCellBase((x, z) => {
    // Patrón de adoquines de piedra trabados (4x4 voxels por losa con junturas sutiles)
    const row = Math.floor((z + 8) / 4);
    const sx = (x + 8 + (row & 1) * 2) & 3;
    const sz = (z + 8) & 3;
    if (sx === 0 || sz === 0) return C.CURB;
    const shade = ((x * 5 + z * 3) & 3) === 0;
    return shade ? C.ROAD_M : C.ROAD_L;
  });

  root.add(g.buildMesh('CellPathBasicFullMesh', material, TV, [0, 0, 0], colorCount));
  enableShadows(root);
  return { group: root, animations: [], joints: [] };
}

// 15. CELL PATH DPS FULL (100% camino volcánico de obsidiana y lava viva de borde a borde!)
export function buildCellPathDpsFull() {
  const root = new THREE.Group();
  root.name = 'CellPathDps_Full';
  const { material, colorCount } = getTileMat();
  const lavaGlow = makeGlowMaterial('Mat_CellDpsLava', 0xff5a1f, 0xe82400, 2.2);
  const emberGlow = makeGlowMaterial('Mat_CellDpsEmber', 0xffc436, 0xff6200, 2.4);

  const g = makeFullCellBase((x, z) => {
    // Grietas de lava serpenteando de borde a borde entre losas de obsidiana
    const crack1 = Math.abs(x + Math.round(Math.sin(z * 0.5) * 2)) <= 0;
    const crack2 = Math.abs(z - Math.round(Math.cos(x * 0.5) * 2)) <= 0;
    if (crack1 || crack2) return ((x + z) & 1) === 0 ? C.LAVA : C.EMBER;
    return ((x * 3 + z * 5) & 3) === 0 ? C.ROCK : C.OBS;
  });
  // Pequeños cristales/púas volcánicas bajas en las 4 esquinas exteriores (sin tapar el paso)
  for (const [sx, sz] of [[-7, -7], [6, -7], [-7, 6], [6, 6]]) {
    g.set(sx, 3, sz, C.OBS);
    g.set(sx, 4, sz, C.EMBER);
  }

  root.add(g.buildMesh('CellPathDpsFullMesh', material, TV, [0, 0, 0], colorCount));

  const lavaGroup = new THREE.Group();
  lavaGroup.name = 'LavaPulse';
  for (const [x, z, w, d] of [[-2.5, -2.5, 2.6, 1.4], [2.2, 2.4, 2.4, 1.6], [0, 0, 1.8, 1.8]]) {
    const cr = new THREE.Mesh(new THREE.BoxGeometry(w * TV, 0.28 * TV, d * TV), lavaGlow);
    cr.position.set(x * TV, 3.04 * TV, z * TV);
    lavaGroup.add(cr);
  }
  root.add(lavaGroup);

  const embers = new THREE.Group();
  embers.name = 'EmbersRise';
  for (const [x, y, z] of [[-3.5, 3.6, -2], [3.2, 4.2, 2.5], [0.5, 3.8, -3.5], [-1.8, 4.0, 3.2]]) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.55 * TV, 0.55 * TV, 0.55 * TV), emberGlow);
    sp.position.set(x * TV, y * TV, z * TV);
    embers.add(sp);
  }
  root.add(embers);

  enableShadows(root);
  const idle = new THREE.AnimationClip('Idle', 2.0, [
    scaleTrack('LavaPulse', [0, 1.0, 2.0], [[1, 0.85, 1], [1.05, 1.35, 1.05], [1, 0.85, 1]]),
    positionTrack('EmbersRise', [0, 1.0, 2.0], [[0, 0, 0], [0.05, 0.42, -0.04], [0, 0, 0]]),
    scaleTrack('EmbersRise', [0, 0.3, 1.0, 1.7, 2.0], [0.2, 1.1, 0.85, 0.15, 0.2]),
  ]);

  return { group: root, animations: [idle], joints: [] };
}

// 16. CELL PATH SLOW FULL (100% camino glacial de hielo de borde a borde!)
export function buildCellPathSlowFull() {
  const root = new THREE.Group();
  root.name = 'CellPathSlow_Full';
  const { material, colorCount } = getTileMat();
  const iceGlow = makeGlowMaterial('Mat_CellSlowIce', 0x8ae8ff, 0x22a8f0, 1.6);
  const snowGlow = makeGlowMaterial('Mat_CellSlowSnow', 0xe8f7ff, 0x80d4ff, 1.1);

  const g = makeFullCellBase((x, z) => {
    const diag = ((x + z) & 3) === 0;
    if (diag) return C.ICE_D;
    if (((x * 3 - z * 7) & 7) === 0) return C.SNOW;
    return C.ICE_L;
  });
  // Carámbanos bajos en las 4 esquinas (sin bloquear enemigos)
  for (const [sx, sz] of [[-7, -7], [6, 6]]) {
    g.fillBox(sx, 3, sz, sx, 4, sz, C.ICE_D);
    g.set(sx, 5, sz, C.SNOW);
  }
  for (const [sx, sz] of [[6, -7], [-7, 6]]) {
    g.set(sx, 3, sz, C.ICE_L);
    g.set(sx, 4, sz, C.SNOW);
  }

  root.add(g.buildMesh('CellPathSlowFullMesh', material, TV, [0, 0, 0], colorCount));

  const snow = new THREE.Group();
  snow.name = 'FrostFlakes';
  for (const [x, y, z] of [[-3, 7.5, -2.5], [2.5, 8.2, 2.0], [-1, 7.0, 3.5], [3.5, 7.8, -3.0]]) {
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.48 * TV, 0.48 * TV, 0.48 * TV), snowGlow);
    fl.position.set(x * TV, y * TV, z * TV);
    snow.add(fl);
  }
  const iceCenter = new THREE.Mesh(new THREE.BoxGeometry(2.6 * TV, 0.24 * TV, 2.6 * TV), iceGlow);
  iceCenter.name = 'IceSheen';
  iceCenter.position.set(0, 3.04 * TV, 0);
  root.add(snow, iceCenter);

  enableShadows(root);
  const idle = new THREE.AnimationClip('Idle', 2.4, [
    positionTrack('FrostFlakes', [0, 1.2, 2.4], [[0, 0.25, 0], [0.06, -0.35, 0.05], [0, 0.25, 0]]),
    scaleTrack('IceSheen', [0, 1.2, 2.4], [0.9, 1.15, 0.9]),
  ]);

  return { group: root, animations: [idle], joints: [] };
}

// 17. CELL PATH STUN FULL (100% camino eléctrico de borde a borde + ¡RAYOS CAYENDO DEL CIELO!)
export function buildCellPathStunFull() {
  const root = new THREE.Group();
  root.name = 'CellPathStun_Full';
  const { material, colorCount } = getTileMat();
  const stunGlow = makeGlowMaterial('Mat_CellStun', 0xffe84d, 0xf2b000, 2.4);
  const boltCoreGlow = makeGlowMaterial('Mat_CellBoltCore', 0xffffff, 0xffe45e, 2.8);

  const g = makeFullCellBase((x, z) => {
    // Runa eléctrica de cobre y oro en el suelo de losas oscuras
    const isCross = (Math.abs(x) <= 1 && Math.abs(z) <= 5) || (Math.abs(z) <= 1 && Math.abs(x) <= 5);
    if (isCross && ((x + z) & 1) === 0) return C.STUN;
    if (Math.abs(x) === 4 || Math.abs(z) === 4) return C.COPPER;
    return ((x + z) & 1) === 0 ? C.CURB : C.OBS;
  });
  // 4 mini bobinas pararrayos en las 4 esquinas exteriores
  for (const sx of [-7, 6]) {
    for (const sz of [-7, 6]) {
      g.fillBox(sx, 3, sz, sx, 6, sz, C.COPPER);
      g.set(sx, 7, sz, C.STUN);
    }
  }

  root.add(g.buildMesh('CellPathStunFullMesh', material, TV, [0, 0, 0], colorCount));

  // 2 RAYOS VERTICALES CAYENDO DEL CIELO DIRECTO EN EL CAMINO!
  const bolt1 = buildLightningBoltGroup('SkyBolt_1', 15, boltCoreGlow);
  bolt1.position.set(-1.5 * TV, 3.0 * TV, -1.5 * TV);
  root.add(bolt1);

  const bolt2 = buildLightningBoltGroup('SkyBolt_2', 16, stunGlow);
  bolt2.position.set(1.8 * TV, 3.0 * TV, 1.6 * TV);
  bolt2.rotation.y = 1.4;
  root.add(bolt2);

  const imp1 = buildImpactFlashGroup('Impact_1', stunGlow);
  imp1.position.set(-1.5 * TV, 3.12 * TV, -1.5 * TV);
  root.add(imp1);

  const imp2 = buildImpactFlashGroup('Impact_2', stunGlow);
  imp2.position.set(1.8 * TV, 3.12 * TV, 1.6 * TV);
  root.add(imp2);

  enableShadows(root);
  const idle = new THREE.AnimationClip('Idle', 2.0, [
    scaleTrack('SkyBolt_1', [0, 0.14, 0.22, 0.34, 0.42, 2.0], [0.001, 0.001, 1.15, 0.95, 0.001, 0.001]),
    scaleTrack('Impact_1',  [0, 0.16, 0.25, 0.44, 0.56, 2.0], [0.001, 0.001, 1.25, 0.8, 0.001, 0.001]),
    scaleTrack('SkyBolt_2', [0, 1.05, 1.13, 1.26, 1.34, 2.0], [0.001, 0.001, 1.2, 0.9, 0.001, 0.001]),
    scaleTrack('Impact_2',  [0, 1.08, 1.17, 1.36, 1.48, 2.0], [0.001, 0.001, 1.25, 0.8, 0.001, 0.001]),
  ]);

  return { group: root, animations: [idle], joints: [] };
}

// 18. CELL PATH ANTI-HEAL FULL (100% camino necrótico maldito de borde a borde!)
export function buildCellPathAntiHealFull() {
  const root = new THREE.Group();
  root.name = 'CellPathAntiHeal_Full';
  const { material, colorCount } = getTileMat();
  const toxicGlow = makeGlowMaterial('Mat_CellToxic', 0x45ff82, 0x00c848, 2.0);
  const curseGlow = makeGlowMaterial('Mat_CellCurse', 0xd84dff, 0x7b18c4, 1.7);

  const g = makeFullCellBase((x, z) => {
    const r = Math.hypot(x + 0.5, z + 0.5);
    if (r < 2.8) return C.TOXIC;
    if (r < 4.5 && ((x + z) & 1) === 0) return C.PURPLE;
    return ((x * 5 + z * 3) & 3) === 0 ? C.PURPLE : C.OBS;
  });
  // Espinas púrpuras bajas en esquinas opuestas
  for (const [sx, sz] of [[-7, -7], [6, 6]]) {
    g.fillBox(sx, 3, sz, sx, 4, sz, C.PURPLE);
    g.set(sx, 5, sz, C.TOXIC);
  }

  root.add(g.buildMesh('CellPathAntiHealFullMesh', material, TV, [0, 0, 0], colorCount));

  const pool = new THREE.Mesh(new THREE.BoxGeometry(4.2 * TV, 0.28 * TV, 4.2 * TV), toxicGlow);
  pool.name = 'ToxicPulse';
  pool.position.set(0, 3.05 * TV, 0);
  root.add(pool);

  const spores = new THREE.Group();
  spores.name = 'SporesRise';
  for (const [x, y, z] of [[-2, 3.6, -1.5], [2.2, 4.0, 1.8], [0.4, 3.8, -2.5]]) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.55 * TV, 0.55 * TV, 0.55 * TV), curseGlow);
    sp.position.set(x * TV, y * TV, z * TV);
    spores.add(sp);
  }
  root.add(spores);

  enableShadows(root);
  const idle = new THREE.AnimationClip('Idle', 2.2, [
    scaleTrack('ToxicPulse', [0, 1.1, 2.2], [[0.9, 1, 0.9], [1.15, 1.3, 1.15], [0.9, 1, 0.9]]),
    positionTrack('SporesRise', [0, 1.1, 2.2], [[0, 0, 0], [0.04, 0.45, -0.04], [0, 0, 0]]),
    scaleTrack('SporesRise', [0, 0.35, 1.1, 1.85, 2.2], [0.2, 1.1, 0.85, 0.15, 0.2]),
  ]);

  return { group: root, animations: [idle], joints: [] };
}

// 19. CELL PATH EXPOSURE / HYBRID FULL (100% camino arcano magenta/híbrido de borde a borde!)
export function buildCellPathHybridFull() {
  const root = new THREE.Group();
  root.name = 'CellPathHybrid_Full';
  const { material, colorCount } = getTileMat();
  const expGlow = makeGlowMaterial('Mat_CellExposure', 0xff5ce6, 0xc818ff, 2.1);

  const g = makeFullCellBase((x, z) => {
    const ring = Math.abs(Math.hypot(x + 0.5, z + 0.5) - 4.2) < 0.9;
    if (ring) return C.MAGENTA;
    return ((x + z) & 1) === 0 ? C.PURPLE : C.OBS;
  });
  for (const [sx, sz] of [[-7, -7], [6, -7], [-7, 6], [6, 6]]) {
    g.set(sx, 3, sz, C.PURPLE);
    g.set(sx, 4, sz, C.MAGENTA);
  }

  root.add(g.buildMesh('CellPathHybridFullMesh', material, TV, [0, 0, 0], colorCount));

  const sigil = new THREE.Mesh(new THREE.BoxGeometry(3.8 * TV, 0.26 * TV, 3.8 * TV), expGlow);
  sigil.name = 'ExposureSigil';
  sigil.position.set(0, 3.05 * TV, 0);
  root.add(sigil);

  enableShadows(root);
  const idle = new THREE.AnimationClip('Idle', 2.0, [
    rotationTrack('ExposureSigil', [0, 1.0, 2.0], [[0, 0, 0], [0, 90, 0], [0, 180, 0]]),
    scaleTrack('ExposureSigil', [0, 1.0, 2.0], [0.9, 1.15, 0.9]),
  ]);

  return { group: root, animations: [idle], joints: [] };
}
