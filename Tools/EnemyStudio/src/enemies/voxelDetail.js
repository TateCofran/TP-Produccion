// Detalle para modelos voxel: tonos por cara (rincones, filos, grano del material) y unión de caras vecinas.
// Todo queda horneado en la textura de paleta, así que en Unity no hace falta ningún shader extra.
// Lo usa voxelBuilder.js para cualquier malla con material de createVoxelPaletteMaterial.
import * as THREE from 'three';

// Filas de la paleta, de sombra a filo iluminado. 3 = color original
const TONES = [0.4, 0.58, 0.79, 1, 1.17, 1.34];
const BASE = 3;

export function hash(x, y = 0, z = 0) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function createToneTexture(paletteHex) {
  const S = 4;
  const canvas = document.createElement('canvas');
  canvas.width = paletteHex.length * S;
  canvas.height = TONES.length * S;
  const ctx = canvas.getContext('2d');
  paletteHex.forEach((hex, i) => {
    const n = typeof hex === 'number' ? hex : parseInt(hex.slice(1), 16);
    const rgb = [n >> 16, (n >> 8) & 255, n & 255];
    TONES.forEach((k, row) => {
      // Las sombras viran al frío y los filos al cálido: más volumen que solo oscurecer
      const tint = k < 1 ? [k * 0.95, k * 0.98, k + (1 - k) * 0.12] : [k, k * 0.99, k * 0.95];
      ctx.fillStyle = `rgb(${rgb.map((c, j) => Math.min(255, Math.round(c * tint[j]))).join(',')})`;
      ctx.fillRect(i * S, row * S, S, S);
    });
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = map.minFilter = THREE.NearestFilter;
  map.generateMipmaps = false;
  map.flipY = false;
  return map;
}

// Celda (u, v) de un plano en un solo número
const cell = (u, v) => (v + 1024) * 2048 + u + 1024;
const mod = (v, n) => ((v % n) + n) % n;

/**
 * Grano por tipo de material: cuánto sube o baja el tono de una cara.
 * Coordenadas en resolución fina; `axis` es el eje al que mira la cara (1 = arriba o abajo).
 */
const GRAIN = {
  // Sillares trabados con juntas
  stone(x, y, z, axis) {
    const [t, u, len] = axis === 1 ? [x, z, 5] : [axis === 0 ? z : x, y, 4];
    const row = Math.floor(u / len);
    if (mod(u, len) === len - 1 || mod(t + row * 3, 6) === 0) return -1;
    return hash(Math.floor((t + row * 3) / 6), row, axis) < 0.2 ? 1 : 0;
  },
  wood: (x, y, z) => (hash(x, y >> 3, z >> 2) < 0.2 ? -1 : 0),
  metal: (x, y, z) => (hash(x >> 1, y >> 1, z >> 1) < 0.04 ? -1 : 0),
  // Pliegues verticales
  cloth: (x, y, z, axis) => (axis !== 1 && hash(x >> 1, 7, z >> 1) < 0.24 ? -1 : 0),
  leather: (x, y, z) => (hash(x >> 1, y >> 1, z >> 1) < 0.09 ? -1 : 0),
  skin: (x, y, z) => (hash(x >> 1, y >> 1, z >> 1) < 0.045 ? -1 : 0),
  bone: (x, y, z) => (hash(x, y >> 1, z) < 0.06 ? -1 : 0),
  fur: (x, y, z) => { const h = hash(x, y >> 1, z); return h < 0.3 ? -1 : h > 0.86 ? 1 : 0; },
};
const ROUND = new Set(['skin', 'bone', 'fur']);

/**
 * Reglas de detalle de una paleta.
 * @param kinds tipo de cada color, en el orden de la paleta: 'stone wood metal ...' ('-' = liso, 'glow' = no se oscurece)
 */
export function makeRules(kinds) {
  const list = kinds.trim().split(/\s+/);
  return {
    shade: (x, y, z, c, axis) => GRAIN[list[c]]?.(x, y, z, axis) ?? 0,
    // Cuánto puede oscurecer un rincón: la piel menos, la luz nada
    depth: (c) => (list[c] === 'glow' ? 0 : list[c] === 'skin' ? 1 : 2),
    round: (c) => ROUND.has(list[c]),
  };
}

/** Misma figura con el doble de resolución: cada voxel pasa a ser 2x2x2. */
export function upscale(grid) {
  const out = new grid.constructor(true);
  for (const { x, y, z, c } of grid.cells.values()) out.fillBox(x * 2, y * 2, z * 2, x * 2 + 1, y * 2 + 1, z * 2 + 1, c);
  return out;
}

/**
 * Saca el voxel de cada esquina saliente y, en piel, hueso y pelo, también el de las aristas.
 * No toca piezas finas, que desaparecerían.
 */
export function chamfer(grid, round = () => false) {
  const drop = [];
  for (const { x, y, z, c } of grid.cells.values()) {
    const p = [x, y, z];
    const solid = (axis, d) => {
      const q = [...p];
      q[axis] += d;
      return grid.has(...q);
    };
    const edge = (a, deep) => [1, -1].some((s) => !solid(a, s) && solid(a, -s) && solid(a, -2 * s) && solid(a, -deep * s));
    const axes = [0, 1, 2];
    if (axes.every((a) => edge(a, 2)) || (round(c) && axes.filter((a) => edge(a, 5)).length > 1)) drop.push(p);
  }
  drop.forEach((p) => grid.clear(...p));
  return grid;
}

const SIDES = [
  { a: 0, s: 1, corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { a: 0, s: -1, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { a: 1, s: 1, corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { a: 1, s: -1, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { a: 2, s: 1, corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { a: 2, s: -1, corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];

/**
 * @param shade (x, y, z, color, eje) => cuánto sube o baja el tono (juntas, vetas, manchas)
 * @param depth (color) => cuántos tonos puede oscurecer un rincón
 * @param noRim (x, y, z, color) => true si no lleva filo claro (suelo que continúa en el tile vecino)
 * @param dropBottom no genera las caras de abajo en y = 0 (apoyan en el piso)
 */
export function buildDetailGeometry(grid, voxelSize, pivot, colorCount, {
  shade = () => 0, depth = () => 2, noRim = () => false, dropBottom = false,
} = {}) {
  const planes = new Map();
  for (const { x, y, z, c } of grid.cells.values()) {
    const p = [x, y, z];
    SIDES.forEach(({ a, s }, f) => {
      const n = [x, y, z];
      n[a] += s;
      if (grid.has(...n) || (dropBottom && a === 1 && s < 0 && y === 0)) return;
      const u = a === 0 ? 1 : 0;
      const v = a === 2 ? 1 : 2;
      let walls = 0;
      let open = false;
      for (const [t, d] of [[u, 1], [u, -1], [v, 1], [v, -1]]) {
        const over = [...n];
        over[t] += d;
        const beside = [...p];
        beside[t] += d;
        if (grid.has(...over)) walls++;
        else if (!grid.has(...beside) && (a === 1 ? s > 0 : t === 1 && d === 1)) open = true;
      }
      let tone = BASE + shade(x, y, z, c, a);
      if (walls) tone -= Math.min(depth(c), walls > 1 ? 2 : 1);
      else if (open && !noRim(x, y, z, c)) tone += 1;
      if (a === 1 && s < 0) tone -= 1;
      tone = Math.max(0, Math.min(TONES.length - 1, tone));
      const key = `${f}|${p[a]}|${c}|${tone}`;
      if (!planes.has(key)) planes.set(key, new Set());
      planes.get(key).add(cell(p[u], p[v]));
    });
  }

  const pos = [];
  const nor = [];
  const uvs = [];
  const idx = [];
  for (const [key, cells] of planes) {
    const [f, d, c, tone] = key.split('|').map(Number);
    const { a, s, corners } = SIDES[f];
    const u = a === 0 ? 1 : 0;
    const v = a === 2 ? 1 : 2;
    for (const id of [...cells].sort((p, q) => p - q)) {
      if (!cells.has(id)) continue;
      const u0 = (id % 2048) - 1024;
      const v0 = Math.floor(id / 2048) - 1024;
      let w = 1;
      while (cells.has(cell(u0 + w, v0))) w++;
      let h = 1;
      const rowFull = (r) => {
        for (let i = 0; i < w; i++) if (!cells.has(cell(u0 + i, r))) return false;
        return true;
      };
      while (rowFull(v0 + h)) h++;
      for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) cells.delete(cell(u0 + i, v0 + j));
      const k = pos.length / 3;
      for (const corner of corners) {
        const q = [0, 0, 0];
        q[a] = d + corner[a];
        q[u] = u0 + corner[u] * w;
        q[v] = v0 + corner[v] * h;
        pos.push((q[0] - pivot[0]) * voxelSize, (q[1] - pivot[1]) * voxelSize, (q[2] - pivot[2]) * voxelSize);
        const n = [0, 0, 0];
        n[a] = s;
        nor.push(...n);
        uvs.push((c + 0.5) / colorCount, (tone + 0.5) / TONES.length);
      }
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}
