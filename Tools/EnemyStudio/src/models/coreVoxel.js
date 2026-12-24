// Núcleo: tiene su propio tile (5x5 celdas de Unity = 10x10 m acá). El santuario va en el centro y una avenida lo une al camino.
// El daño no se pinta: el cristal se separa en bloques y pierde un trozo por punto de vida, y las columnas se quiebran.
import * as THREE from 'three';
import { enableShadows, makeGlowMaterial, positionTrack, rotationTrack } from '../enemies/animHelpers.js';
import { VoxelGrid, createVoxelPaletteMaterial } from '../enemies/voxelBuilder.js';
import { hash } from '../enemies/voxelDetail.js';
import { patchRealmGround } from './realmGround.js';

const TV = 0.125;
const FV = TV / 2; // voxel fino: todo este archivo trabaja en esta medida
const HALF = 80; // 160x160 voxels finos
const FLOOR = 6; // primera capa libre sobre el piso

const STONE_PALETTE = [
  '#e9e4d8', '#c9c1b0', '#8b8172', '#5c564f', '#332f3a', '#e3b542', '#a87a2a', '#b87836', '#7a4a26', '#4a5363', '#7c8799', '#c7bfb0', '#9e9585',
];
const S = { MARBLE: 0, MARBLE_D: 1, STONE: 2, STONE_D: 3, DARK: 4, GOLD: 5, GOLD_D: 6, COPPER: 7, COPPER_D: 8, IRON: 9, IRON_L: 10, PAVE: 11, PAVE_D: 12 };
const CRYSTAL_PALETTE = ['#1679b5', '#27a9e0', '#55dcf5', '#9af0ff', '#eafdff'];

export const CORE_SHARDS = 8;
export const CORE_PILLARS = 4;
export const CORE_LEVELS = 10;
const HIDDEN = 0.001; // los escombros se achican en vez de ocultarse: el GLB no lleva objetos ocultos
const CRYSTAL_Y = 47;
const TANK_X = 36;
const PIPE_TOP = 54;
const PIPE_X = 21;

let mats = null;
function materials() {
  if (mats) return mats;
  const stone = createVoxelPaletteMaterial('Mat_CoreStone', STONE_PALETTE, {
    kinds: 'stone stone stone stone - metal metal metal metal metal metal stone stone', roughness: 0.82, metalness: 0.08,
  });
  const crystal = createVoxelPaletteMaterial('Mat_CoreShard', CRYSTAL_PALETTE, { kinds: 'glow glow glow glow glow', roughness: 0.25, metalness: 0.05, emissive: 0xffffff, emissiveIntensity: 0.75 });
  crystal.material.emissiveMap = crystal.material.map;
  mats = { stone, crystal, mortal: makeGlowMaterial('Mat_CoreMortal', 0x4fa3ff, 0x1668ff, 1.7), shadow: makeGlowMaterial('Mat_CoreShadow', 0xff4d6d, 0xff1238, 1.7) };
  patchRealmGround(stone.material);
  for (const m of [stone.material, crystal.material, mats.mortal, mats.shadow]) m.userData.shared = true;
  return mats;
}

/** Octógono de radio r: el cut más chico corta más las esquinas. */
const oct = (x, z, r, cut = 1.5) => {
  const a = Math.abs(x + 0.5);
  const b = Math.abs(z + 0.5);
  return Math.max(a, b) < r && a + b < r * cut;
};
const each = (r, fn) => { for (let x = -r; x < r; x++) for (let z = -r; z < r; z++) fn(x, z); };

/** Farol de piedra con un cristal que ilumina la canaleta. */
function lamp(g, runes, cx, cz) {
  g.fillBox(cx - 5, 5, cz - 5, cx + 4, 7, cz + 4, S.STONE).fillBox(cx - 4, 8, cz - 4, cx + 3, 9, cz + 3, S.MARBLE_D);
  g.fillBox(cx - 2, 10, cz - 2, cx + 1, 17, cz + 1, S.STONE).fillBox(cx - 4, 18, cz - 4, cx + 3, 19, cz + 3, S.GOLD);
  runes.fillBox(cx - 2, 20, cz - 2, cx + 1, 25, cz + 1, 2).fillBox(cx - 1, 26, cz - 1, cx, 27, cz, 3);
}

/** Jardinera con cristales que crecen alrededor del núcleo. */
function planter(g, runes, cx, cz) {
  g.fillBox(cx - 7, 5, cz - 7, cx + 6, 8, cz + 6, S.STONE).fillBox(cx - 6, 8, cz - 6, cx + 5, 8, cz + 5, S.DARK);
  for (let i = 0; i < 6; i++) {
    const x = cx - 5 + Math.floor(hash(i, cx, cz + 200) * 4) * 2 + (i % 2) * 2;
    const z = cz - 5 + Math.floor(hash(i, cz, cx + 300) * 4) * 2;
    const h = 3 + Math.floor(hash(i, cx + cz, 57) * 9);
    runes.fillBox(x, 9, z, x + 1, 9 + h, z + 1, h > 7 ? 1 : 0).set(x, 10 + h, z, 3);
  }
}

function buildBase(runes) {
  const g = new VoxelGrid(true);

  // Piso de losas grandes, trabadas, con la junta un escalón más abajo
  each(HALF, (x, z) => {
    const border = x === -HALF || x === HALF - 1 || z === -HALF || z === HALF - 1;
    for (let y = border ? 0 : 3; y <= 3; y++) g.set(x, y, z, hash(x >> 2, y >> 1, z >> 2) < 0.3 ? S.DARK : S.STONE_D);
    const row = Math.floor((z + HALF) / 12);
    const px = x + HALF + (row % 2) * 6;
    const col = Math.floor(px / 12);
    if (px % 12 === 0 || (z + HALF) % 12 === 0) g.set(x, 4, z, S.STONE_D);
    else g.fillBox(x, 4, z, x, 5, z, hash(col, row, 21) < 0.35 ? S.PAVE_D : S.PAVE);
  });
  // Muro bajo de bloques sueltos, abierto donde llega el camino
  each(HALF, (x, z) => {
    const a = Math.abs(x + 0.5);
    const b = Math.abs(z + 0.5);
    if (Math.max(a, b) < 75 || (z > 0 && a < 20)) return;
    const pos = (b > a ? x : z) + HALF;
    if (pos % 10 === 9) return;
    const r = hash(Math.floor(pos / 10), b > a ? (z > 0 ? 1 : 2) : x > 0 ? 3 : 4, 22);
    if (r < 0.16) return; // faltan algunos
    g.fillBox(x, 5, z, x, r > 0.6 ? 11 : 8, z, r > 0.75 ? S.STONE : S.STONE_D);
    if (r > 0.6 && Math.max(a, b) < 79 && Math.max(a, b) > 76) g.set(x, 12, z, S.MARBLE_D);
  });

  // Avenida del camino a los escalones
  for (let z = 38; z < HALF; z++) for (let x = -14; x < 14; x++) {
    const a = Math.abs(x + 0.5);
    const c = a > 13 ? S.STONE_D : a > 11 ? S.GOLD_D : (z + (hash(x >> 3, 26) < 0.5 ? 4 : 0)) % 8 === 0 || (x + 14) % 7 === 0 ? S.PAVE_D : S.MARBLE_D;
    g.set(x, 5, z, c);
  }

  // Canaletas de luz: salen de las columnas chicas de las esquinas y alimentan las gradas
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const dot = (x, z) => {
      const px = sx > 0 ? x : -x - 1;
      const pz = sz > 0 ? z : -z - 1;
      g.clear(px, 5, pz);
      runes.set(px, 4, pz, hash(px >> 1, 25, pz >> 1) < 0.3 ? 3 : 1);
    };
    for (let i = 52; i < 63; i++) for (const w of [0, 1]) dot(i, 52 + w);
    for (let i = 40; i < 52; i++) for (const w of [0, 1]) dot(52 + w, i);
    lamp(g, runes, sx * 66, sz * 53);
  }
  // Bancos de piedra y jardineras de cristal a los costados
  for (const sx of [-1, 1]) for (const z of [-22, 22]) planter(g, runes, sx * 62, z);
  for (const x of [-24, 24]) planter(g, runes, x, -62);

  // Tres gradas
  each(40, (x, z) => {
    if (!oct(x, z, 40)) return;
    const rim = !oct(x, z, 38);
    g.fillBox(x, 5, z, x, 8, z, rim ? S.MARBLE_D : hash(x >> 3, 23, z >> 3) < 0.3 ? S.MARBLE_D : S.MARBLE);
    if (oct(x, z, 36) && !oct(x, z, 34.5)) g.set(x, 8, z, S.GOLD);
  });
  each(28, (x, z) => {
    if (!oct(x, z, 28)) return;
    g.fillBox(x, 8, z, x, 13, z, S.STONE_D).set(x, 9, z, S.DARK);
    if (!oct(x, z, 27)) {
      const pos = Math.abs(Math.abs(x + 0.5) > Math.abs(z + 0.5) ? z : x);
      if (pos % 7 === 3) for (let y = 10; y <= 11; y++) { g.clear(x, y, z); runes.set(x, y, z, 2); } // runas en todo el canto
      g.set(x, 13, z, S.GOLD_D);
    } else if (hash(x >> 2, 24, z >> 2) < 0.25) g.set(x, 13, z, S.STONE);
  });
  each(16, (x, z) => {
    if (!oct(x, z, 16)) return;
    g.fillBox(x, 14, z, x, 19, z, S.MARBLE);
    if (!oct(x, z, 15)) g.set(x, 14, z, S.GOLD_D).set(x, 19, z, S.GOLD).set(x, 16, z, S.MARBLE_D);
    if (oct(x, z, 11)) g.set(x, 19, z, S.DARK).clear(x, 20, z);
    if (oct(x, z, 9) && !oct(x, z, 7)) { g.clear(x, 19, z); runes.set(x, 19, z, 3); }
  });

  // Escalones al frente, hacia el camino
  const stairs = (z0, steps, y0, half) => {
    for (let s = 0; s < steps; s++) g.fillBox(-half, y0, z0 + s * 2, half - 1, y0 + steps - 1 - s, z0 + s * 2 + 1, s % 2 ? S.MARBLE_D : S.MARBLE);
  };
  stairs(39, 3, FLOOR, 12);
  stairs(27, 4, 9, 9);

  // Canales de luz: del borde de atrás y de los costados hacia el centro
  const line = (x, y, z) => { g.clear(x, y, z); runes.set(x, y, z, hash(x, 25, z) < 0.25 ? 3 : 1); };
  for (let i = 29; i < 38; i++) for (const w of [-1, 0]) line(w, 8, -i - 1);

  // Haz que une el pedestal con el cristal, también cuando queda solo el corazón
  runes.fillBox(-2, 20, -2, 1, 34, 1, 3);

  // Cuatro garras doradas que sostienen el cristal
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const claw = (d, y0, y1, w, c) => {
      const a = sx > 0 ? d : -d - w;
      const b = sz > 0 ? d : -d - w;
      g.fillBox(a, y0, b, a + w - 1, y1, b + w - 1, c);
    };
    claw(9, 20, 22, 6, S.GOLD_D);
    claw(12, 21, 28, 5, S.GOLD);
    claw(14, 27, 35, 4, S.GOLD);
    claw(14, 31, 31, 5, S.COPPER);
    claw(13, 36, 39, 3, S.GOLD);
    claw(12, 40, 42, 2, S.GOLD_D);
  }
  return g;
}

/** Columna de esquina: abajo queda fija, arriba se quiebra con el daño. */
function pillarBottom(g, cx, cz) {
  g.fillBox(cx - 6, 5, cz - 6, cx + 5, 8, cz + 5, S.STONE);
  g.fillBox(cx - 5, 9, cz - 5, cx + 4, 10, cz + 4, S.MARBLE_D);
  g.fillBox(cx - 3, 11, cz - 3, cx + 2, 17, cz + 2, S.MARBLE);
  for (let x = -3; x <= 2; x++) for (let z = -3; z <= 2; z++) if (hash(cx + x >> 1, 31, cz + z >> 1) < 0.55) g.fillBox(cx + x, 18, cz + z, cx + x, 18 + Math.floor(hash(cx + x >> 1, 32, cz + z >> 1) * 3), cz + z, S.MARBLE);
}

function pillarTop(crystal) {
  const g = new VoxelGrid(true);
  g.fillBox(-3, 0, -3, 2, 12, 2, S.MARBLE).fillBox(-4, 5, -4, 3, 6, 3, S.GOLD);
  g.fillBox(-4, 13, -4, 3, 14, 3, S.MARBLE_D).fillBox(-5, 15, -5, 4, 16, 4, S.GOLD);
  for (const x of [-5, 3]) for (const z of [-5, 3]) g.fillBox(x, 17, z, x + 1, 19, z + 1, S.GOLD_D);
  crystal.fillBox(-2, 17, -2, 1, 24, 1, 1).fillBox(-3, 19, -3, 2, 22, 2, 2).fillBox(-1, 25, -1, 0, 27, 0, 3);
  return g;
}

function rubble(seed) {
  const g = new VoxelGrid(true);
  for (let i = 0; i < 14; i++) {
    const s = 2 + Math.floor(hash(i, seed, 41) * 3);
    const a = hash(i, seed, 42) * Math.PI * 2;
    const r = 6 + hash(i, seed, 43) * 4;
    const x = Math.round(Math.cos(a) * r) - (s >> 1);
    const z = Math.round(Math.sin(a) * r) - (s >> 1);
    if (Math.max(Math.abs(x), Math.abs(z), x + s, z + s) > 9) continue; // no se sale del tile
    g.fillBox(x, 0, z, x + s - 1, Math.max(1, s - 2), z + s - 1, [S.MARBLE, S.MARBLE_D, S.GOLD][i % 3]);
  }
  return g;
}

/** Tanque de un reino: armazón de hierro con diez niveles de carga adentro, y el caño que alimenta el cristal. */
function tankFrame(g, side) {
  const cx = side * TANK_X;
  const box = (x0, y0, z0, x1, y1, z1, c) => g.fillBox(cx + x0, y0, z0, cx + x1, y1, z1, c);
  each(10, (x, z) => { if (oct(x, z, 10)) box(x, 5, z, x, 10, z, S.STONE_D); if (oct(x, z, 9)) box(x, 11, z, x, 12, z, S.IRON); if (oct(x, z, 8)) box(x, 13, z, x, 14, z, S.GOLD); });
  for (const x of [-7, 5]) for (const z of [-7, 5]) box(x, 13, z, x + 1, 46, z + 1, S.IRON);
  for (const y of [14, 29, 44]) {
    each(8, (x, z) => { if (oct(x, z, 8, 1.7) && !oct(x, z, 6, 2)) box(x, y, z, x, y + 1, z, y === 29 ? S.GOLD : S.IRON_L); });
  }
  each(8, (x, z) => { if (oct(x, z, 8)) box(x, 46, z, x, 47, z, S.IRON); if (oct(x, z, 6)) box(x, 48, z, x, 49, z, S.GOLD); });
  for (const x of [-9, 8]) box(x, 11, -2, x, 13, 1, S.COPPER); // válvulas

  // Caño en tramos rectos: sube, cruza, baja y entra al pedestal
  const pipe = (x0, y0, x1, y1) => g.fillBox(side > 0 ? x0 : -x0 - 1, y0, -2, side > 0 ? x1 : -x1 - 1, y1, 1, S.COPPER);
  const collar = (x0, y0, x1, y1) => g.fillBox(side > 0 ? x0 : -x0 - 1, y0, -3, side > 0 ? x1 : -x1 - 1, y1, 2, S.GOLD_D);
  pipe(TANK_X - 2, 50, TANK_X + 1, PIPE_TOP + 1);
  pipe(PIPE_X - 2, PIPE_TOP - 2, TANK_X + 1, PIPE_TOP + 1);
  pipe(PIPE_X - 2, 14, PIPE_X + 1, PIPE_TOP + 1);
  pipe(15, 15, PIPE_X + 1, 18);
  collar(TANK_X - 3, PIPE_TOP - 3, TANK_X + 2, PIPE_TOP + 2);
  collar(PIPE_X - 3, PIPE_TOP - 3, PIPE_X + 2, PIPE_TOP + 2);
  collar(PIPE_X - 3, 34, PIPE_X + 2, 35);
  collar(PIPE_X - 3, 14, PIPE_X + 2, 19);
}

const box = (name, material, w, h, d) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w * FV, h * FV, d * FV), material);
  m.name = name;
  return m;
};

/** Cristal en escalones: el corazón queda adentro y ocho trozos lo envuelven, con cortes de a bloques. */
function buildCrystal() {
  const grids = Array.from({ length: CORE_SHARDS }, () => new VoxelGrid(true));
  const heart = new VoxelGrid(true);
  // Prisma facetado: cuerpo recto y dos puntas, la de arriba más larga
  const radius = (y, r, up, down) => {
    const k = Math.floor(Math.abs(y + 0.5) / 2) * 2 / (y >= 0 ? up : down);
    return k >= 1 ? 0 : Math.max(2, Math.round(Math.min(1, (1 - k) * 1.45) * r));
  };
  const jag = (a, b, seed) => Math.floor(hash(a >> 2, seed, b >> 2) * 3 - 1) * 2;
  for (let y = -25; y < 32; y++) {
    const r = radius(y, 12, 32, 25);
    each(14, (x, z) => {
      const inHeart = oct(x, z, radius(y, 6, 17, 14), 1.6);
      if (inHeart) heart.set(x, y, z, hash(x >> 1, y >> 1, z >> 1) < 0.4 ? 4 : 3);
      if (inHeart || !oct(x, z, r, 1.55)) return;
      const id = (x + jag(y, z, 51) >= 0 ? 1 : 0) + (z + jag(x, y, 52) >= 0 ? 2 : 0) + (y + jag(x, z, 53) >= 0 ? 4 : 0);
      // Cada cara del octógono tiene su tono, y las aristas brillan
      const a = Math.abs(x + 0.5);
      const b = Math.abs(z + 0.5);
      const diagonal = a + b > r * 1.55 - 1.5;
      const ridge = diagonal && Math.max(a, b) > r - 1.6;
      const side = a > b ? (x > 0 ? 0 : 1) : z > 0 ? 1 : 0;
      const spark = hash(x >> 1, y >> 2, z >> 1);
      grids[id].set(x, y, z, ridge ? 3 : Math.min(3, Math.max(0, (diagonal ? 2 : side) + (y > 14 ? 1 : 0) + (spark < 0.06 ? 1 : spark > 0.95 ? -1 : 0))));
    });
  }
  return { grids, heart };
}

function centerOf(grid) {
  const c = [0, 0, 0];
  for (const { x, y, z } of grid.cells.values()) { c[0] += x; c[1] += y; c[2] += z; }
  return c.map((v) => Math.round(v / grid.cells.size / 2) * 2);
}

// Orden en que se sueltan: primero arriba, salteado, para que nunca quede pelado de un solo lado
const SHARD_ORDER = [4, 7, 1, 6, 2, 5, 0, 3];

export function buildTileCore() {
  const { stone, crystal, mortal, shadow } = materials();
  const root = new THREE.Group();
  root.name = 'TileCore_Root';
  const flat = { dropBottom: true };
  const stoneMesh = (g, name, opts) => g.buildMesh(name, stone.material, TV, [0, 0, 0], stone.colorCount, opts);
  const crystalMesh = (g, name, pivot = [0, 0, 0]) => g.buildMesh(name, crystal.material, TV, pivot, crystal.colorCount);
  const node = (name, x, y, z, parent = root) => {
    const n = new THREE.Group();
    n.name = name;
    n.position.set(x * FV, y * FV, z * FV);
    parent.add(n);
    return n;
  };

  const runes = new VoxelGrid(true);
  const base = buildBase(runes);
  const corners = [[-38, -38], [38, 38], [38, -38], [-38, 38]];
  for (const [x, z] of corners) pillarBottom(base, x, z);
  // Mortal queda a la izquierda visto desde la cámara del juego, que mira el núcleo desde atrás
  tankFrame(base, 1);
  tankFrame(base, -1);
  root.add(stoneMesh(base, 'CoreBaseMesh', flat), crystalMesh(runes, 'CoreRunesMesh'));

  corners.forEach(([x, z], i) => {
    const gem = new VoxelGrid(true);
    const top = node(`Pillar_${i}`, x, 18, z);
    top.add(stoneMesh(pillarTop(gem), `PillarMesh_${i}`), crystalMesh(gem, `PillarGemMesh_${i}`));
    const fallen = node(`Rubble_${i}`, x, FLOOR, z);
    fallen.add(stoneMesh(rubble(i + 1), `RubbleMesh_${i}`, flat));
    fallen.scale.setScalar(HIDDEN);
  });

  for (const [name, side, material] of [['Mortal', 1, mortal], ['Shadow', -1, shadow]]) {
    for (let i = 0; i < CORE_LEVELS; i++) {
      const level = node(`Fill_${name}_${i}`, side * TANK_X, 16 + i * 2.8, 0);
      const m = box(`FillMesh_${name}_${i}`, material, 9, 2, 9);
      m.position.y = FV;
      level.add(m);
    }
    for (let i = 0; i < 2; i++) node(`Flow_${name}_${i}`, side * TANK_X, PIPE_TOP, 0).add(box(`FlowMesh_${name}_${i}`, material, 5, 5, 5));
  }

  const { grids, heart } = buildCrystal();
  const heartGroup = node('CoreCrystal', 0, CRYSTAL_Y, 0);
  heartGroup.add(crystalMesh(heart, 'CoreHeartMesh'));
  SHARD_ORDER.forEach((id, i) => {
    const c = centerOf(grids[id]);
    node(`Shard_${i}`, ...c, heartGroup).add(crystalMesh(grids[id], `ShardMesh_${i}`, c.map((v) => v / 2)));
  });

  enableShadows(root);
  return { group: root, animations: [idleClip(), damageClip(root)], joints: ['CoreCrystal', 'Shard_0', 'Pillar_0'] };
}

function idleClip() {
  const T = 6;
  const up = [CRYSTAL_Y, CRYSTAL_Y + 1, CRYSTAL_Y + 2, CRYSTAL_Y + 1, CRYSTAL_Y].map((y) => [0, y * FV, 0]);
  const tracks = [
    positionTrack('CoreCrystal', [0, 1.5, 3, 4.5, T], up),
    rotationTrack('CoreCrystal', [0, 1.5, 3, 4.5, T], [0, 90, 180, 270, 360].map((a) => [0, a, 0])),
  ];
  // La carga viaja por el caño a velocidad pareja
  const route = [[TANK_X, 50], [TANK_X, PIPE_TOP], [PIPE_X, PIPE_TOP], [PIPE_X, 17], [14, 17]];
  const lengths = route.slice(1).map((p, i) => Math.hypot(p[0] - route[i][0], p[1] - route[i][1]));
  const total = lengths.reduce((a, b) => a + b);
  const marks = [0];
  lengths.forEach((l) => marks.push(marks[marks.length - 1] + l / total));
  const at = (k) => {
    let i = marks.findIndex((m, j) => j > 0 && k <= m + 1e-6);
    if (i < 1) i = marks.length - 1;
    const f = (k - marks[i - 1]) / (marks[i] - marks[i - 1]);
    return [0, 1].map((a) => route[i - 1][a] + (route[i][a] - route[i - 1][a]) * f);
  };
  for (const [name, side] of [['Mortal', 1], ['Shadow', -1]]) {
    for (let n = 0; n < 2; n++) {
      const phase = n / 2 + (side < 0 ? 0.25 : 0);
      const keys = marks.map((m) => [((m - phase + 1) % 1) * T, m]).filter(([t]) => t > 0.01 && t < T - 0.01);
      const wrap = ((1 - phase) % 1) * T; // instante en que vuelve a salir del tanque
      if (wrap > 0.02) keys.push([wrap - 0.005, 1], [wrap, 0]);
      keys.push([0, phase % 1], [T, wrap > 0.02 ? phase % 1 : 1]);
      const unique = [...new Map(keys.sort((a, b) => a[0] - b[0]).map((k) => [k[0].toFixed(3), k])).values()];
      tracks.push(positionTrack(`Flow_${name}_${n}`, unique.map((k) => k[0]), unique.map(([, k]) => { const [x, y] = at(k); return [side * x * FV, y * FV, 0]; })));
    }
  }
  return new THREE.AnimationClip('Idle', T, tracks);
}

/** Muestra de punta a punta cómo se rompe. En el juego lo maneja la vida del núcleo. */
function damageClip(root) {
  const T = 6;
  const steps = 36;
  const times = Array.from({ length: steps + 1 }, (_, i) => (i / steps) * T);
  const tracks = [];
  const add = (name, read, Track) => tracks.push(new Track(`${name}.${read === 'p' ? 'position' : 'scale'}`, times, []));
  const names = [...Array.from({ length: CORE_SHARDS }, (_, i) => `Shard_${i}`), ...Array.from({ length: CORE_PILLARS }, (_, i) => [`Pillar_${i}`, `Rubble_${i}`]).flat()];
  names.forEach((n) => { add(n, 'p', THREE.VectorKeyframeTrack); add(n, 's', THREE.VectorKeyframeTrack); });
  const values = tracks.map(() => []);
  for (const t of times) {
    setCoreState(root, { damage: Math.min(1, (t / T) * 1.15) });
    names.forEach((n, i) => {
      const o = root.getObjectByName(n);
      values[i * 2].push(...o.position.toArray());
      values[i * 2 + 1].push(...(o.visible ? o.scale.toArray() : [HIDDEN, HIDDEN, HIDDEN]));
    });
  }
  setCoreState(root, { damage: 0 });
  return new THREE.AnimationClip('Damage', T, tracks.map((tr, i) => new THREE.VectorKeyframeTrack(tr.name, times, values[i], i % 2 ? THREE.InterpolateDiscrete : THREE.InterpolateLinear)));
}

export const shardLostAt = (i) => (i + 1) / (CORE_SHARDS + 1) - 0.001;
export const pillarLostAt = (i) => (i + 1) / (CORE_PILLARS + 1);

/**
 * Estado del núcleo. damage: 0 entero, 1 le queda un punto de vida. mortal y shadow: carga de cada tanque, 0 a 1.
 * CoreVisual.cs hace lo mismo en Unity.
 */
export function setCoreState(root, { damage, mortal, shadow }) {
  const find = (n) => root.getObjectByName(n);
  if (damage !== undefined) {
    for (let i = 0; i < CORE_SHARDS; i++) {
      const s = find(`Shard_${i}`);
      const rest = (s.userData.rest ||= s.position.clone());
      s.visible = damage < shardLostAt(i);
      // Se abre de a un voxel entero: esas ranuras son las grietas
      const gap = Math.ceil(damage * 3 - 0.001) * FV;
      s.position.set(rest.x + Math.sign(rest.x) * gap, rest.y + Math.sign(rest.y) * gap, rest.z + Math.sign(rest.z) * gap);
    }
    for (let i = 0; i < CORE_PILLARS; i++) {
      find(`Pillar_${i}`).visible = damage < pillarLostAt(i);
      find(`Rubble_${i}`).scale.setScalar(damage >= pillarLostAt(i) ? 1 : HIDDEN);
    }
  }
  for (const [name, fill] of [['Mortal', mortal], ['Shadow', shadow]]) {
    if (fill === undefined) continue;
    for (let i = 0; i < CORE_LEVELS; i++) {
      const k = Math.min(1, Math.max(0, fill * CORE_LEVELS - i));
      const f = find(`Fill_${name}_${i}`);
      f.visible = k > 0.02;
      f.scale.y = Math.max(0.05, k);
    }
  }
}
