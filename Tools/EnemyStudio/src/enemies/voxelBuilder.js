import * as THREE from 'three';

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
 * Crea un MeshStandardMaterial con una textura de paleta (8x8 px por color).
 * - Compatible 100% con glTF 2.0 y Unity URP/Lit sin necesitar shaders custom.
 * - Cada parte del cuerpo termina siendo 1 solo draw call.
 */
export function createVoxelPaletteMaterial(name, paletteHex, options = {}) {
  const swatchSize = 8;
  const count = Math.max(1, paletteHex.length);
  const canvas = document.createElement('canvas');
  canvas.width = count * swatchSize;
  canvas.height = swatchSize;

  const ctx = canvas.getContext('2d');
  paletteHex.forEach((hex, i) => {
    ctx.fillStyle = typeof hex === 'number'
      ? `#${hex.toString(16).padStart(6, '0')}`
      : hex;
    ctx.fillRect(i * swatchSize, 0, swatchSize, swatchSize);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.needsUpdate = true;

  const material = new THREE.MeshStandardMaterial({
    name,
    map: texture,
    roughness: options.roughness ?? 0.85,
    metalness: options.metalness ?? 0.05,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0,
  });

  return { material, colorCount: count };
}

/**
 * Grilla entera de voxels que genera BufferGeometry optimizada
 * eliminando todas las caras internas ocultas entre voxels vecinos.
 */
export class VoxelGrid {
  constructor() {
    this.cells = new Map();
  }

  _key(x, y, z) {
    return `${x},${y},${z}`;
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

  buildMesh(name, material, voxelSize, pivot = [0, 0, 0], colorCount = 16) {
    const geo = this.buildGeometry(voxelSize, pivot, colorCount);
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = name;
    return mesh;
  }
}
