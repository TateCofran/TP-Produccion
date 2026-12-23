// Formas de los impactos. Mismas firmas y nombres de nodo que las de vfxHelpers.js (los tracks no cambian),
// pero en vez de un cubo por pieza: estallidos con rayos, humo en bocanadas, esquirlas afiladas,
// anillos de arcos con dientes y rayos ramificados.
import * as THREE from 'three';
import { VoxelGrid } from '../enemies/voxelBuilder.js';
import { hash } from '../enemies/voxelDetail.js';
import { V, getVfxGlow } from './vfxHelpers.js';

const group = (name) => Object.assign(new THREE.Group(), { name });

/** Agrega un cubo sin nombre; finalizeVfx une los que comparten material. */
export function addCube(g, mat, sx, sy, sz, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx * V, sy * V, sz * V), mat);
  m.position.set(x * V, y * V, z * V);
  g.add(m);
  return m;
}

/** Celdas de cada volumen, en una grilla de -4 a 4. */
const VOLUMES = {
  // Destello: núcleo redondo y seis rayos que se afinan
  burst(g) {
    g.fillSphere(0, 0, 0, 2.6, 0);
    for (const s of [1, -1]) {
      g.fillBox(s * 3, 0, 0, s * 4, 0, 0, 0).fillBox(0, s * 3, 0, 0, s * 4, 0, 0).fillBox(0, 0, s * 3, 0, 0, s * 4, 0);
      for (const t of [1, -1]) for (const u of [1, -1]) g.set(s * 2, t * 2, u * 2, 0);
    }
  },
  // Bola de fuego: cáscara rota que deja ver la capa de adentro, con lenguas
  fire(g) {
    g.fillSphere(0, 0, 0, 3.4, 0);
    for (const { x, y, z } of [...g.cells.values()]) {
      const d = Math.hypot(x, y, z);
      const h = hash(x >> 1, y >> 1, z >> 1);
      if (d > 1.9 && h < 0.3) g.clear(x, y, z);
      else if (d > 3 && h > 0.72) g.set(Math.round(x * 1.3), Math.round(y * 1.3), Math.round(z * 1.3), 0);
    }
  },
  // Humo: bocanadas encimadas de distinto tamaño
  smoke(g) {
    g.fillSphere(-1, -1, 0, 2.3, 0).fillSphere(2, 0, 1, 1.7, 0).fillSphere(0, 2, -1, 1.7, 0).fillSphere(0, -1, -2, 1.7, 0);
  },
};
const volumeCache = new Map();
function volume(kind) {
  if (!volumeCache.has(kind)) {
    const g = new VoxelGrid();
    VOLUMES[kind](g);
    volumeCache.set(kind, g.buildGeometry(1 / 7, [0.5, 0.5, 0.5], 1));
  }
  return volumeCache.get(kind);
}

// Corazón más claro que asoma por el destello: da dos tonos a una pieza que si no sería un color plano
const hotOf = (mat) => {
  const hot = mat.color.clone().lerp(new THREE.Color(0xffffff), 0.65);
  return getVfxGlow(`${mat.name}Hot`, hot.getHex(), hot.getHex(), mat.emissiveIntensity);
};
/** Estas bolas llevan otra más chica adentro, que ya se ve por los huecos. */
const hasInner = (name) => /^(FireBall_[OR]|Core(Orange|Red))$/.test(name);

const isSmoke = (mat) => /Smoke|Dust|Crater/.test(mat.name);
const isRock = (mat) => /Debris/.test(mat.name);

/** Pieza suelta: según tamaño y material sale un volumen, una hoja afilada, un cascote o una esquirla. */
export function makeVoxelBox(name, sx, sy, sz, mat) {
  const g = group(name);
  const size = [sx, sy, sz];
  const big = Math.max(...size);
  const small = Math.min(...size);
  if (small >= 2) {
    const kind = isSmoke(mat) || isRock(mat) ? 'smoke' : big >= 4.4 && /Fire|Core|Orange|Red/.test(`${mat.name}${name}`) ? 'fire' : 'burst';
    g.add(new THREE.Mesh(volume(kind).clone().scale(sx * V, sy * V, sz * V), mat));
    if (kind !== 'smoke' && !hasInner(name)) {
      const hot = hotOf(mat);
      const k = kind === 'fire' ? 0.62 : 0.8;
      for (let a = 0; a < 3; a++) addCube(g, hot, ...size.map((v, i) => v * (i === a ? k : 0.34)));
      if (kind === 'fire') addCube(g, hot, sx * 0.5, sy * 0.5, sz * 0.5);
    }
    return g;
  }
  const long = size.indexOf(big);
  const seed = hash(name.length, Number(name.match(/\d+/)?.[0] ?? 0), Math.round(big * 10));
  const part = (k, thick, at, side = 0) => {
    const s = size.map((v) => v * thick);
    s[long] = big * k;
    const p = [0, 0, 0];
    p[long] = big * at;
    p[(long + 1) % 3] = small * side;
    addCube(g, mat, ...s, ...p);
  };
  if (big > small * 4) {
    // Tajo o proyectil: hoja que se afina hacia las dos puntas
    part(0.42, 1, 0);
    part(0.7, 0.66, 0.02);
    part(1, 0.34, 0);
    part(0.12, 0.3, 0.24, 0.8);
    part(0.12, 0.3, -0.18, -0.8);
  } else if (isRock(mat)) {
    // Cascote irregular
    part(1, 0.72, 0);
    part(0.6, 1, seed > 0.5 ? 0.12 : -0.12);
    part(0.45, 0.5, 0.2, seed > 0.5 ? 0.42 : -0.42);
  } else {
    // Esquirla o chispa: cuerpo, punta y astilla al costado
    part(0.62, 0.92, -0.16);
    part(0.5, 0.52, 0.34);
    part(0.34, 0.34, -0.38, seed > 0.5 ? 0.6 : -0.6);
  }
  return g;
}

/** Cruz con brazos que se afinan y chispas entre ellos. */
export function makeVoxelCross(name, armLen, thickness, mat, plane = '3d') {
  const g = group(name);
  const axes = plane === '3d' ? 3 : 2;
  for (let a = 0; a < axes; a++) {
    for (const [k, t] of [[0.55, 1], [1, 0.55]]) {
      const s = [0, 1, 2].map(() => thickness * t);
      s[a] = armLen * k;
      addCube(g, mat, ...s);
    }
  }
  const d = armLen * 0.24;
  const t = thickness * 0.5;
  for (const sx of [1, -1]) for (const sy of [1, -1]) addCube(g, mat, t, t, t, sx * d, sy * d, 0);
  return g;
}

/**
 * Anillo de arcos con cortes, y dientes hacia adentro. El borde de afuera queda en el radio pedido:
 * en Unity ese radio es el alcance real del efecto.
 */
export function makeVoxelRing(name, count, radiusMeters, voxelSizeV, mat, plane = 'xz', heightV = voxelSizeV) {
  const g = group(name);
  const arc = Math.min(((2 * Math.PI * radiusMeters) / V / count) * 0.74, voxelSizeV * 3.2);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const seg = new THREE.Group();
    // En el plano XY el grosor va en Z y el arco en Y; en el piso, al revés
    const put = (radial, height, along, r, up = 0, side = 0) =>
      plane === 'xy' ? addCube(seg, mat, radial, along, height, r, side, up) : addCube(seg, mat, radial, height, along, r, up, side);
    const tall = i % 2 ? 1 : 0.7;
    put(voxelSizeV * 0.6, heightV * tall, arc, voxelSizeV * 0.2);
    put(voxelSizeV * 0.5, heightV * 0.5, arc * 0.5, -voxelSizeV * 0.3);
    if (i % 2) put(voxelSizeV * 0.7, heightV * 0.4, voxelSizeV * 0.34, -voxelSizeV * 0.85);
    else put(voxelSizeV * 0.34, heightV * 0.6, voxelSizeV * 0.34, 0, heightV * 0.55, arc * 0.3);
    seg.position.set(Math.cos(a) * radiusMeters, plane === 'xy' ? Math.sin(a) * radiusMeters : 0, plane === 'xy' ? 0 : Math.sin(a) * radiusMeters);
    if (plane === 'xy') seg.rotation.z = a;
    else seg.rotation.y = -a;
    seg.updateMatrix();
    // Aplanado al grupo del anillo, para que quede una sola malla
    for (const m of [...seg.children]) {
      m.updateMatrix();
      m.matrix.premultiply(seg.matrix).decompose(m.position, m.quaternion, m.scale);
      g.add(m);
    }
  }
  return g;
}

/** Rayo en zigzag a lo largo de +Z: se afina hacia la punta y larga ramas. */
export function makeZigzagBolt(name, segs, stepV, thicknessV, mat, seed = 1) {
  const g = group(name);
  const at = (i) => (i === 0 || i === segs ? [0, 0] : [(((i * 7 + seed * 3) % 3) - 1) * 0.85, (((i * 5 + seed * 11) % 3) - 1) * 0.75]);
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const link = (x0, y0, z0, x1, y1, z1, t) => {
    from.set(x0, y0, z0);
    to.set(x1, y1, z1);
    const m = addCube(g, mat, t, t, from.distanceTo(to) + t * 0.5, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), to.sub(from).normalize());
  };
  for (let i = 0; i < segs; i++) {
    const [x0, y0] = at(i);
    const [x1, y1] = at(i + 1);
    const t = thicknessV * (1 - (i / segs) * 0.5);
    link(x0, y0, i * stepV, x1, y1, (i + 1) * stepV, t);
    if (i > 0) {
      const side = (i + seed) % 2 ? 1 : -1;
      link(x0, y0, i * stepV, x0 + side * 0.95, y0 + 0.5, (i + 0.65) * stepV, t * 0.55);
    }
  }
  return g;
}
