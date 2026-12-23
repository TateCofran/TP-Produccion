// Terreno de los tiles en resolución fina: 32x32, celdas de -16 a 15. La superficie queda en y = 5,
// a la misma altura que siempre (0,375 m), con las juntas del camino un escalón más abajo.
import { VoxelGrid } from '../enemies/voxelBuilder.js';
import { chamfer, hash, upscale } from '../enemies/voxelDetail.js';

const ROAD_ROWS = 6; // hileras de losas por tile. Se repiten cada 32 celdas para empalmar con el vecino
const STONE = 32 / ROAD_ROWS;
const wrap = (v) => ((v % ROAD_ROWS) + ROAD_ROWS) % ROAD_ROWS;

/** Losa a la que pertenece una celda: la de centro más cercano. */
function stoneAt(x, z) {
  let best = Infinity;
  let id = 0;
  const cx = Math.floor(x / STONE);
  const cz = Math.floor(z / STONE);
  for (let i = cx - 1; i <= cx + 1; i++) {
    for (let j = cz - 1; j <= cz + 1; j++) {
      const a = wrap(i);
      const b = wrap(j);
      const d = Math.hypot(
        x - (i + 0.4 + (hash(a, b, 1) - 0.5) * 0.6) * STONE,
        (z - (j + 0.4 + (hash(a, b, 2) - 0.5) * 0.6) * STONE) * 1.1
      );
      if (d < best) {
        best = d;
        id = a * 100 + b;
      }
    }
  }
  return id;
}

/** Camino según los lados que conectan (N = -Z, S = +Z, E = +X, W = -X). */
export function roadShape({ N, S, E, W }) {
  const mid = (v) => v >= -6 && v <= 5;
  return (x, z) =>
    (mid(x) && (mid(z) || (N && z < 0) || (S && z > 0))) || (mid(z) && ((E && x > 0) || (W && x < 0)));
}

/**
 * @param road (x, z) => true si la celda es camino
 * @param theme colores, o función (x, z) => colores:
 *   main, alt: losas · joint: junta · hot, hotRate: color y proporción de juntas encendidas
 *   ground: [base, claro, oscuro] · curb, curbAlt: bloques del cordón (sin curb no hay)
 * @param soil [tierra, tierra clara, roca] del corte
 * @param paint (x, z) => color de la superficie, o undefined para dejar la que está
 * @param plants { colors: { blade, leaf, dark, flower, rock }, density, allowed(x, z) }
 * @param props (grid) => adornos en voxels normales, de y = 2 (superficie) para arriba
 */
export function buildTerrain({ road = () => false, theme, soil, paint, plants, props }) {
  const g = new VoxelGrid(true);
  const themeAt = typeof theme === 'function' ? theme : () => theme;
  const each = (fn) => {
    for (let x = -16; x <= 15; x++) for (let z = -16; z <= 15; z++) fn(x, z);
  };

  each((x, z) => {
    const edge = x === -16 || x === 15 || z === -16 || z === 15;
    for (let y = edge ? 0 : 3; y <= 3; y++) {
      const h = hash(x >> 1, y >> 1, z >> 1);
      g.set(x, y, z, y < 2 ? (h < 0.2 ? soil[0] : soil[2]) : h < 0.18 ? soil[2] : h > 0.85 ? soil[1] : soil[0]);
    }
    const t = themeAt(x, z);
    if (road(x, z)) {
      const id = stoneAt(x, z);
      const next = [stoneAt(x + 1, z), stoneAt(x, z + 1)].find((n) => n !== id);
      if (next === undefined) g.fillBox(x, 4, z, x, 5, z, hash(id, 5) < 0.38 ? t.alt : t.main);
      else g.set(x, 4, z, hash(Math.min(id, next), Math.max(id, next), 6) < (t.hotRate ?? 0) ? t.hot : t.joint);
    } else {
      const n = hash(x >> 2, 1, z >> 2) * 0.6 + hash(x >> 1, 2, z >> 1) * 0.4;
      g.fillBox(x, 4, z, x, 5, z, t.ground[n < 0.22 ? 2 : n > 0.74 ? 1 : 0]);
    }
    const c = paint?.(x, z);
    if (c !== undefined) g.fillBox(x, 4, z, x, 5, z, c);
  });

  // Cordón: bloques sueltos de distinta altura, dos celdas al costado del camino
  const near = (x, z, d) => road(x + d, z) || road(x - d, z) || road(x, z + d) || road(x, z - d);
  each((x, z) => {
    const t = themeAt(x, z);
    if (t.curb === undefined || road(x, z)) return;
    const alongZ = road(x + 1, z) || road(x - 1, z) || road(x + 2, z) || road(x - 2, z);
    if (!near(x, z, 1) && !near(x, z, 2)) return;
    const pos = (alongZ ? z : x) + 16;
    const block = Math.floor(pos / 4);
    const side = alongZ ? (x > 0 ? 1 : 2) : z > 0 ? 3 : 4;
    const r = hash(block, side, 4);
    if (r < 0.12 || pos % 4 === 3) return; // hueco entre bloques, o un bloque que falta
    g.fillBox(x, 5, z, x, r > 0.5 ? 7 : 6, z, r > 0.68 ? t.curbAlt ?? t.curb : t.curb);
  });

  if (plants) {
    const { blade, leaf, dark, flower, rock } = plants.colors;
    each((x, z) => {
      if (x < -15 || x > 14 || z < -15 || z > 14 || road(x, z) || near(x, z, 1) || near(x, z, 2) || near(x, z, 3)) return;
      if ((plants.allowed && !plants.allowed(x, z)) || hash(x, 12, z) > (plants.density ?? 1)) return;
      const h = hash(x, 11, z);
      if (h < 0.045) g.fillBox(x, 6, z, x, 7, z, blade).set(x + 1, 6, z, leaf).set(x, 6, z - 1, leaf);
      else if (h < 0.08) g.set(x, 6, z, blade);
      else if (h > 0.991 && flower !== undefined) g.set(x, 6, z, dark).set(x, 7, z, flower);
      else if (h > 0.98 && rock !== undefined) g.fillBox(x, 6, z, x + 1, 6, z + 1, rock).set(x, 7, z, rock);
    });
  }

  if (props) {
    const coarse = new VoxelGrid();
    props(coarse);
    const fine = chamfer(upscale(coarse));
    // Primero despejar las plantas que quedarían pegadas al adorno
    for (const { x, y, z } of fine.cells.values()) if (y === 6) g.clearBox(x - 1, 6, z - 1, x + 1, 8, z + 1);
    for (const { x, y, z, c } of fine.cells.values()) {
      if (y > 5) g.set(x, y, z, c);
      else if (hash(x, 13, z) < 0.86) g.fillBox(x, 4, z, x, 5, z, c); // manchas del piso, con borde irregular
    }
  }
  return g;
}

/** Opciones de malla de cualquier tile: el piso no lleva filo claro, así no se marca la cuadrícula. */
export const terrainMesh = (roadColors = []) => ({
  dropBottom: true,
  noRim: (x, y, z, c) => y <= 5 && !roadColors.includes(c),
});
