import * as THREE from 'three';
import { buildDetailGeometry, chamfer, createToneTexture, makeRules, upscale } from './voxelDetail.js';

// Material -> reglas de detalle. Va aparte de userData para que no viaje al GLB
const DETAIL = new WeakMap();

const FACES = [
  {
    dir: [1, 0, 0], // +X
    normal: [1, 0, 0],
    corners: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
  },
  {
    dir: [-1, 0, 0], // -X
    normal: [-1, 0, 0],
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
  },
  {
    dir: [0, 1, 0], // +Y
    normal: [0, 1, 0],
    corners: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0],
    ],
  },
  {
    dir: [0, -1, 0], // -Y
    normal: [0, -1, 0],
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
  },
  {
    dir: [0, 0, 1], // +Z
    normal: [0, 0, 1],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
  },
  {
    dir: [0, 0, -1], // -Z
    normal: [0, 0, -1],
    corners: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
  },
];

/**
 * Crea un MeshStandardMaterial con una textura de paleta (cada color con sus tonos de sombra y luz).
 * - Compatible 100% con glTF 2.0 y Unity URP/Lit sin necesitar shaders custom.
 * - Cada parte del cuerpo termina siendo 1 solo draw call.
 * - Las mallas que lo usan salen al doble de resolución, biseladas y sombreadas (ver voxelDetail.js).
 * @param options.kinds tipo de cada color de la paleta ('stone wood metal ...'), define el grano
 * @param options.relief { nombreDeMalla: (g, C, lado) => ... } relieve extra, en resolución fina
 * @param options.names constantes de color que recibe `relief`
 */
export function createVoxelPaletteMaterial(name, paletteHex, options = {}) {
  const material = new THREE.MeshStandardMaterial({
    name,
    map: createToneTexture(paletteHex),
    roughness: options.roughness ?? 0.85,
    metalness: options.metalness ?? 0.05,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0,
  });
  DETAIL.set(material, { rules: makeRules(options.kinds ?? ''), relief: options.relief ?? {}, names: options.names });
  return { material, colorCount: Math.max(1, paletteHex.length) };
}

/** La grilla como la dibuja `buildMesh`: al doble de resolución, biselada y con su relieve. Sirve para partirla en pedazos. */
export function refine(grid, material, relief) {
  const { rules, names } = DETAIL.get(material);
  const fine = chamfer(upscale(grid), rules.round);
  relief?.(fine, names, 1);
  return fine;
}

/**
 * Grilla entera de voxels que genera BufferGeometry optimizada
 * eliminando todas las caras internas ocultas entre voxels vecinos.
 */
export class VoxelGrid {
  /** @param fine true si se dibuja directo en resolución fina (medio voxel) */
  constructor(fine = false) {
    this.cells = new Map();
    this.fine = fine;
  }

  // --- Resolución fina. El eje de simetría pasa entre x = 0 y x = 1 (y lo mismo en z) ---

  /** Caja espejada en X. */
  mir(x0, y0, z0, x1, y1, z1, c) {
    return this.fillBox(x0, y0, z0, x1, y1, z1, c).fillBox(1 - x1, y0, z0, 1 - x0, y1, z1, c);
  }

  /** Caja espejada en X y en Z (las cuatro esquinas). */
  mir4(x0, y0, z0, x1, y1, z1, c) {
    return this.mir(x0, y0, z0, x1, y1, z1, c).mir(x0, y0, 1 - z1, x1, y1, 1 - z0, c);
  }

  /** Cilindro de cualquier eje ('x', 'y', 'z'). (a, b) es el centro en los otros dos ejes, en orden xyz; 0.5 = eje de simetría. */
  tube(axis, a, b, t0, t1, r, c, hole = 0, teeth = 0) {
    for (let i = Math.floor(a - r); i <= a + r; i++) {
      for (let j = Math.floor(b - r); j <= b + r; j++) {
        const d = Math.hypot(i - a, j - b);
        const max = teeth && Math.cos(Math.atan2(j - b, i - a) * teeth) < 0.1 ? r - 1.2 : r;
        if (d > max || d < hole) continue;
        if (axis === 'x') this.fillBox(t0, i, j, t1, i, j, c);
        else if (axis === 'y') this.fillBox(i, t0, j, i, t1, j, c);
        else this.fillBox(i, j, t0, i, j, t1, c);
      }
    }
    return this;
  }

  /** Pinta solo los voxels que ya existen dentro de la caja. */
  paint(x0, y0, z0, x1, y1, z1, c) {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        for (let z = z0; z <= z1; z++) if (this.has(x, y, z)) this.set(x, y, z, c);
      }
    }
    return this;
  }

  // Numérica en vez de texto: con el doble de resolución son millones de búsquedas. Alcanza para ±1024 por eje
  _key(x, y, z) {
    return ((x + 1024) * 2048 + y + 1024) * 2048 + z + 1024;
  }

  set(x, y, z, colorIndex) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    const iz = Math.round(z);
    this.cells.set(this._key(ix, iy, iz), { x: ix, y: iy, z: iz, c: colorIndex });
    return this;
  }

  setSymX(x, y, z, colorIndex) {
    this.set(x, y, z, colorIndex);
    this.set(-x, y, z, colorIndex);
    return this;
  }

  fillBoxSymX(x0, y0, z0, x1, y1, z1, colorIndex) {
    this.fillBox(x0, y0, z0, x1, y1, z1, colorIndex);
    this.fillBox(-x1, y0, z0, -x0, y1, z1, colorIndex);
    return this;
  }

  fillCylinderY(cx, cz, y0, y1, radius, colorIndex) {
    const r2 = radius * radius + 0.15;
    const ri = Math.ceil(radius);
    const minY = Math.min(y0, y1);
    const maxY = Math.max(y0, y1);
    for (let y = minY; y <= maxY; y++) {
      for (let dx = -ri; dx <= ri; dx++) {
        for (let dz = -ri; dz <= ri; dz++) {
          if (dx * dx + dz * dz <= r2) {
            this.set(cx + dx, y, cz + dz, colorIndex);
          }
        }
      }
    }
    return this;
  }

  fillSphere(cx, cy, cz, radius, colorIndex) {
    const r2 = radius * radius + 0.2;
    const ri = Math.ceil(radius);
    for (let dx = -ri; dx <= ri; dx++) {
      for (let dy = -ri; dy <= ri; dy++) {
        for (let dz = -ri; dz <= ri; dz++) {
          if (dx * dx + dy * dy + dz * dz <= r2) {
            this.set(cx + dx, cy + dy, cz + dz, colorIndex);
          }
        }
      }
    }
    return this;
  }

  clear(x, y, z) {
    this.cells.delete(this._key(Math.round(x), Math.round(y), Math.round(z)));
    return this;
  }

  clearSymX(x, y, z) {
    this.clear(x, y, z);
    this.clear(-x, y, z);
    return this;
  }

  has(x, y, z) {
    return this.cells.has(this._key(x, y, z));
  }

  fillBox(x0, y0, z0, x1, y1, z1, colorIndex) {
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1);
    const maxY = Math.max(y0, y1);
    const minZ = Math.min(z0, z1);
    const maxZ = Math.max(z0, z1);

    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) {
          this.set(x, y, z, colorIndex);
        }
      }
    }
    return this;
  }

  clearBox(x0, y0, z0, x1, y1, z1) {
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1);
    const maxY = Math.max(y0, y1);
    const minZ = Math.min(z0, z1);
    const maxZ = Math.max(z0, z1);

    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) {
          this.clear(x, y, z);
        }
      }
    }
    return this;
  }

  /**
   * Convierte la grilla en un BufferGeometry sin caras internas.
   * @param {number} voxelSize Tamaño de cada voxel en metros (ej. 0.05 = 5 cm).
   * @param {[number, number, number]} pivot Coordenadas en unidades de voxel que corresponderán al origen (0,0,0) local.
   * @param {number} colorCount Cantidad total de colores en la textura de paleta.
   */
  buildGeometry(voxelSize, pivot = [0, 0, 0], colorCount = 16) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    const [px, py, pz] = pivot;
    let vertexOffset = 0;

    for (const cell of this.cells.values()) {
      const { x, y, z, c } = cell;
      const u = (c + 0.5) / colorCount;
      const v = 0.5;

      for (const face of FACES) {
        const nx = x + face.dir[0];
        const ny = y + face.dir[1];
        const nz = z + face.dir[2];

        // Si hay un voxel vecino tapando esta cara, se descarta
        if (this.has(nx, ny, nz)) continue;

        for (const [cx, cy, cz] of face.corners) {
          positions.push(
            (x + cx - px) * voxelSize,
            (y + cy - py) * voxelSize,
            (z + cz - pz) * voxelSize
          );
          normals.push(face.normal[0], face.normal[1], face.normal[2]);
          uvs.push(u, v);
        }

        indices.push(
          vertexOffset,
          vertexOffset + 1,
          vertexOffset + 2,
          vertexOffset,
          vertexOffset + 2,
          vertexOffset + 3
        );
        vertexOffset += 4;
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }

  /** voxelSize y pivot van siempre en voxels normales, aunque la grilla sea fina. options.relief: relieve solo de esta malla. */
  buildMesh(name, material, voxelSize, pivot = [0, 0, 0], colorCount = 16, options = {}) {
    const detail = DETAIL.get(material);
    let geo;
    if (detail) {
      const fine = this.fine ? this : chamfer(upscale(this), detail.rules.round);
      const [, base, side] = name.match(/^(.*?)(?:_([LR]))?$/);
      (options.relief ?? detail.relief[name] ?? detail.relief[base])?.(fine, detail.names, side === 'R' ? -1 : 1);
      geo = buildDetailGeometry(fine, voxelSize / 2, pivot.map((p) => p * 2), colorCount, { ...detail.rules, ...options });
    } else {
      geo = this.buildGeometry(voxelSize, pivot, colorCount);
    }
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = name;
    return mesh;
  }
}
