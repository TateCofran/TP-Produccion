// Fuego voxel por cuadros: lenguas que suben, se tuercen y se cortan, con corazón claro y puntas rojas.
// Cada cuadro es una malla; se muestra uno por vez. Para crecer o apagarse el fuego sube o baja desde las brasas, nunca se achica.
import * as THREE from 'three';
import { createVoxelPaletteMaterial, VoxelGrid } from '../enemies/voxelBuilder.js';
import { scaleTrack } from '../enemies/animHelpers.js';

const FRAMES = 10;
const TAU = Math.PI * 2;
export const FIRE = ['#8f1606', '#d8360a', '#ff7414', '#ffb02e', '#ffe98c'];

export function fireMaterial(name, colors) {
  const { material, colorCount } = createVoxelPaletteMaterial(name, colors, { roughness: 1, metalness: 0, kinds: colors.map(() => 'glow').join(' ') });
  // La misma paleta ilumina: cada color brilla con su propio tono
  material.emissive = new THREE.Color(0xffffff);
  material.emissiveMap = material.map;
  material.emissiveIntensity = 0.85;
  return { material, colorCount };
}

/** ¿Hay fuego en este punto? Devuelve 0 (no) a 1 (corazón). f: cuadro 0..1, empalma. */
function heat(x, y, z, { w, d, h, tongues, seed }, f) {
  let best = 0;
  for (let i = 0; i < tongues; i++) {
    const a = i * 2.4 + seed;
    const cx = tongues > 1 ? ((i + 0.5) / tongues - 0.5) * 2 * w * 0.72 : 0;
    const cz = Math.sin(a * 3.1) * d * 0.35;
    const mid = 1 - Math.abs(cx / Math.max(1, w)) * 0.55;
    const top = h * mid * (0.72 + 0.28 * Math.sin(f * TAU + a * 1.7));
    const u = y / top;
    if (u > 1.16) continue;
    const sway = Math.sin(y * 0.55 - f * TAU + a) * (0.3 + u * 1.5) + Math.sin(y * 0.24 - f * TAU * 2 + a * 2) * u;
    const sz = Math.cos(y * 0.5 - f * TAU + a * 1.3) * u * 1.1;
    // Se angosta hacia arriba y se corta: la punta se desprende
    let r = (w / tongues) * 1.75 * (1 - u) ** 0.72 * (0.86 + 0.2 * Math.sin(y * 0.9 - f * TAU * 2 + a));
    if (u > 0.82) r = u > 0.93 && u < 1.12 ? 0.85 : 0;
    const dist = Math.hypot(x - cx - sway, (z - cz - sz) * Math.max(1, (w / tongues) / d));
    if (dist < r) best = Math.max(best, (1 - dist / r) * 0.62 + (1 - u) * 0.5);
  }
  return best;
}

/**
 * @param o { at, w, d, h (semiancho, semifondo y alto en voxels propios), size, tongues, colors, seed }
 * @returns pistas(dur): el parpadeo, igual en todos los clips. El nodo `name` se puede mover aparte.
 */
export function addFire(k, name, parent, o) {
  const { at, w, d, h, size = 0.5, colors = FIRE } = o;
  const { material, colorCount } = o.material ?? fireMaterial(`Mat_${k.root.name}_${name}`, colors);
  const node = k.node(name, parent, at);
  for (let n = 0; n < FRAMES; n++) {
    const g = new VoxelGrid(true); // cubos netos, sin bisel
    for (let y = 0; y <= h * 1.2; y++) for (let x = -w - 3; x <= w + 3; x++) for (let z = -d - 2; z <= d + 2; z++) {
      const v = heat(x, y, z, { tongues: 3, seed: 1, ...o }, n / FRAMES);
      if (v > 0) g.set(x, y, z, Math.min(colors.length - 1, Math.floor(v * colors.length * 1.05)));
    }
    if (!g.cells.size) g.set(0, 0, 0, 0);
    const m = g.buildMesh(`${name}_Frame${n}`, material, k.V * size * 2, [0.25, 0, 0.25], colorCount);
    node.add(m);
  }
  const play = Object.assign((dur) => {
    const loops = Math.max(1, Math.round((dur * 11) / FRAMES));
    const dt = dur / (loops * FRAMES);
    return Array.from({ length: FRAMES }, (_, n) => {
      const [times, sizes] = [[0], [n === 0 ? 1 : 0.001]];
      for (let l = 0; l < loops; l++) { const t = (l * FRAMES + n) * dt; if (t > 0) { times.push(t); sizes.push(1); } times.push(t + dt); sizes.push(0.001); }
      const track = scaleTrack(`${name}_Frame${n}`, times, sizes);
      track.setInterpolation(THREE.InterpolateDiscrete);
      return track;
    });
  }, { node, material: { material, colorCount } });
  k.fires?.push(play);
  return play;
}
