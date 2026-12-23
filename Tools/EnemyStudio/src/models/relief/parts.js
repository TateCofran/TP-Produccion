// Piezas de relieve que comparten varios enemigos. Coordenadas finas (ver VoxelGrid).
import { hash } from '../../enemies/voxelDetail.js';

/** Rompe el borde de abajo de una tela que cuelga: hasta `depth` voxels menos por tira. */
export function tatter(g, x0, x1, y0, z0, z1, depth, seed = 1) {
  for (let x = x0; x <= x1; x++) {
    const cut = Math.floor(hash(x >> 1, seed, 17) * (depth + 1));
    if (cut) g.clearBox(x, y0, z0, x, y0 + cut - 1, z1);
  }
}

/** Remaches espejados: [x, y] sobre un frente en z. */
export function rivets(g, points, z, c) {
  for (const [x, y] of points) g.mir(x, y, z, x, y, z, c);
}

/** Muescas en el filo de una hoja: [y, z] sobre las dos capas de espesor. */
export function nicks(g, points) {
  for (const [y, z] of points) g.clearBox(-1, y, z, 2, y, z);
}

/** Línea quebrada de un voxel sobre lo que ya existe: grietas, venas, cicatrices. */
export function crack(g, points, c) {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const n = Math.max(1, ...a.map((v, k) => Math.abs(b[k] - v)));
    for (let j = 0; j <= n; j++) {
      const [x, y, z] = a.map((v, k) => Math.round(v + ((b[k] - v) * j) / n));
      if (g.has(x, y, z)) g.set(x, y, z, c);
    }
  }
}
