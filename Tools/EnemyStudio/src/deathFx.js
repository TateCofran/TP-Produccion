// Muertes por tipo de ataque: el cuerpo se deshace voxel por voxel y suelta pedazos que se mueven según qué lo mató.
// Nada se achica: los pedazos caen y se hunden, vuelan y se apagan, o llegan a un punto.
// El orden en que se va cada voxel es una cuenta corta (`orderOf`), igual en JS y en el shader, para poder llevarla a Unity.
import * as THREE from 'three';

/**
 * at: en qué parte de la animación de muerte empieza a deshacerse · hold: la animación se frena ahí · time: segundos que tarda
 * order: 'up' (de los pies a la cabeza), 'down', 'shot' (del lado del disparo al otro), 'head', 'feet', 'in' (de afuera al centro), 'cut' (del corte hacia los lados)
 * noise: 0 = orden exacto, 1 = al azar · edge / hot: borde que quema · edgeW y charW: ancho del borde y de lo quemado
 * bits: cómo se mueven los pedazos · push: cuánto lo corre el golpe, en metros
 */
export const DEATHS = {
  basic: {
    name: 'Basic', turret: 'BasicTurret', impact: 'BasicImpact', color: '#45b8ff', title: 'Se desarma en bloques',
    text: 'Cae y se rompe en pedazos que rebotan y se hunden en el camino.',
    at: 0.55, time: 0.5, order: 'shot', noise: 0.5, edge: '#7fb4d8', hot: '#d8f4ff', edgeW: 0.05, inner: '#2a2d36', bits: 'debris', force: 0.9, lift: 1.2, push: 0.12,
  },
  sniper: {
    name: 'Sniper', turret: 'SniperTurret', impact: 'SniperImpact', color: '#45d4ff', title: 'Se abre desde el tiro',
    text: 'El agujero empieza en la cabeza y crece. Los pedazos salen por detrás.',
    at: 0.12, time: 0.75, order: 'head', noise: 0.18, edge: '#1f9fd0', hot: '#c8f6ff', edgeW: 0.08, inner: '#17405a', bits: 'debris', force: 3.4, lift: 1.1, push: 0.1,
  },
  ballista: {
    name: 'Ballista', turret: 'BallistaTurret', impact: 'BallistaImpact', color: '#b8763e', title: 'Lo atraviesa y lo astilla',
    text: 'El virote lo empuja y el cuerpo estalla hacia atrás en la dirección del tiro.',
    at: 0.1, time: 0.36, order: 'shot', noise: 0.25, edge: '#8c6a48', hot: '#e8d2ac', edgeW: 0.05, inner: '#33251b', bits: 'debris', force: 2.6, lift: 1.9, push: 0.4,
  },
  mortar: {
    name: 'Mortar', turret: 'MortarTurret', impact: 'MortarImpact', color: '#ff7b24', title: 'Vuela en pedazos',
    text: 'La explosión lo revienta desde abajo. Los pedazos quemados salen para todos lados.',
    at: 0, hold: true, time: 0.16, order: 'feet', noise: 0.3, edge: '#ff6a1a', hot: '#ffe888', edgeW: 0.3, char: '#2b2522', charW: 0.7, inner: '#7a2408', bits: 'blast', force: 3, lift: 4.6,
  },
  fire: {
    name: 'Fire y lava', turret: 'FireTurret', impact: 'FireImpact', color: '#ff6a1a', title: 'Se quema hasta la ceniza',
    text: 'Se carboniza de los pies a la cabeza. Quedan brasas que suben y se apagan.',
    at: 0.3, time: 1.15, order: 'up', noise: 0.3, edge: '#ff6414', hot: '#ffd23f', edgeW: 0.09, char: '#241f1f', charW: 0.6, inner: '#b8320a', bits: 'ash',
  },
  tesla: {
    name: 'Tesla', turret: 'TeslaTurret', impact: 'TeslaImpact', color: '#55f0ff', title: 'Se desintegra en chispas',
    text: 'Queda rígido, tiembla y se va de a voxels sueltos por todo el cuerpo.',
    at: 0.1, hold: true, time: 0.65, order: 'up', noise: 0.92, edge: '#19c8f0', hot: '#f0feff', edgeW: 0.12, char: '#1c2c3c', charW: 0.3, inner: '#1590c0', bits: 'spark', shake: 0.035, flash: true,
  },
  rift: {
    name: 'Rift Cannon', turret: 'RiftCannonTurret', impact: 'RiftCannonImpact_2', color: '#e048ff', title: 'Se lo traga la grieta',
    text: 'Se deshace de afuera hacia adentro y los pedazos giran hasta caer en un punto.',
    at: 0.15, hold: true, time: 0.75, order: 'in', noise: 0.22, edge: '#c22cf0', hot: '#f6c8ff', edgeW: 0.1, char: '#2a1040', charW: 0.35, inner: '#5c1496', bits: 'suck', core: true,
  },
  purifier: {
    name: 'Purifier', turret: 'PurifierTurret', impact: 'PurifierImpact', color: '#ffe678', title: 'Se vuelve luz',
    text: 'La luz baja de la cabeza a los pies y sube en motas doradas.',
    at: 0.3, time: 1.05, order: 'down', noise: 0.25, edge: '#ffc83c', hot: '#fff8dc', edgeW: 0.14, char: '#e8cc84', charW: 0.4, inner: '#ffe08a', bits: 'mote',
  },
  guillotine: {
    name: 'Guillotine', turret: 'GuillotineTurret', impact: 'GuillotineHeavyImpact', color: '#ff3b48', title: 'Partido al medio',
    text: 'Se abre en dos mitades que caen cada una para su lado y se deshacen desde el corte.',
    at: 0.05, hold: true, time: 0.85, wait: 0.28, order: 'cut', noise: 0.3, edge: '#d80c1c', hot: '#ffb4ba', edgeW: 0.09, inner: '#7a1018', bits: 'debris', force: 0.3, lift: 0.5, split: true,
  },
  reaper: {
    name: 'Reaper', turret: 'ReaperTurret', impact: 'ReaperKill', color: '#42ff96', title: 'Le arrancan el alma',
    text: 'El cuerpo se apaga y sus pedazos salen en hilera hacia la torreta.',
    at: 0.3, time: 0.95, order: 'near', noise: 0.3, edge: '#1fb86a', hot: '#c8ffe4', edgeW: 0.09, char: '#1b2b26', charW: 0.5, inner: '#0e5a38', bits: 'soul',
  },
};

const GRAVITY = 11;
const steps = (n, v) => Math.floor(v * n) / n;

// --- Orden de los voxels ----------------------------------------------------
/** Igual que en el shader. Entero de 32 bits, así da el mismo número en los dos lados. */
function hash(x, y, z) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 8) / 16777216;
}

const GLSL = /* glsl */ `
  varying vec3 vDeadP;
  varying vec3 vDeadN;
  uniform mat4 uBody;      // de la malla al cuerpo, con la pose que tenía al empezar
  uniform vec4 uCell;      // xyz: corrimiento de la grilla de voxels, w: lado del voxel
  uniform vec4 uAxis;      // xyz: hacia dónde avanza, w: corrimiento
  uniform vec4 uPoint;     // xyz: centro, w: 1 / radio
  uniform vec3 uShape;     // x: 0 plano, 1 desde el centro, 2 hacia el centro, 3 desde un corte · y: azar · z: mitad (-1, 0, 1)
  uniform float uProgress;
  float deadHash(ivec3 c) {
    uint h = (uint(c.x) * 374761393u) ^ (uint(c.y) * 668265263u) ^ (uint(c.z) * 1274126177u);
    h = (h ^ (h >> 13u)) * 1103515245u;
    return float((h ^ (h >> 16u)) >> 8u) / 16777216.0;
  }
  /** Cuánto le falta a este voxel para irse. Negativo: ya se fue. */
  float deadLeft() {
    ivec3 c = ivec3(floor((vDeadP - normalize(vDeadN) * uCell.w * 0.02 - uCell.xyz) / uCell.w));
    vec3 p = (uBody * vec4((vec3(c) + 0.5) * uCell.w + uCell.xyz, 1.0)).xyz;
    float side = dot(p, uAxis.xyz) + uAxis.w;
    if (uShape.z * side < 0.0) return -1.0;
    float far = length(p - uPoint.xyz) * uPoint.w;
    float f = uShape.x < 0.5 ? side : uShape.x < 1.5 ? far : uShape.x < 2.5 ? 1.0 - far : abs(side) * uPoint.w;
    return clamp(mix(clamp(f, 0.0, 1.0), deadHash(c), uShape.y), 0.0, 0.999) - uProgress;
  }
`;

const LOOK = /* glsl */ `
  uniform vec3 uEdge;
  uniform vec3 uHot;
  uniform vec3 uChar;
  uniform vec3 uInner;
  uniform vec3 uWidth;     // x: borde, y: quemado, z: destello de todo el cuerpo
`;

function patch(material, uniforms, look) {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `varying vec3 vDeadP;\nvarying vec3 vDeadN;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDeadP = position;\nvDeadN = normal;');
    shader.fragmentShader = `${GLSL}${look ? LOOK : ''}\n${shader.fragmentShader}`
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat dead = deadLeft();\nif (dead < 0.0) discard;');
    if (look) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
        {
          vec3 c = gl_FragColor.rgb;
          if (dead < uWidth.y) c = mix(c, uChar * (0.45 + dot(c, vec3(0.6))), ceil((1.0 - dead / uWidth.y) * 3.0) / 3.0);
          if (dead < uWidth.x) c = dead < uWidth.x * 0.45 ? uHot * 1.5 : uEdge * 1.4;
          if (!gl_FrontFacing) c = uInner;
          gl_FragColor.rgb = mix(c, uHot * 1.4, uWidth.z);
        }`);
    }
  };
  material.customProgramCacheKey = () => `${key}|dead${look ? 1 : 0}`;
  return material;
}

// --- Voxels de una malla ------------------------------------------------------
const cellCache = new WeakMap(); // geometría -> { lado: { cell, off, list } }

/** Voxels que se ven de una malla, con su color. `size`: lado buscado, en unidades de la malla. */
function cellsOf(mesh, size) {
  const geo = mesh.geometry;
  if (!cellCache.has(geo)) cellCache.set(geo, new Map());
  const cache = cellCache.get(geo);
  const id = size.toFixed(4);
  if (cache.has(id)) return cache.get(id);
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uv = geo.attributes.uv;
  // El voxel propio del modelo es el lado más corto: los pedazos son grupos enteros de esos voxels
  let own = Infinity;
  for (let i = 0; i + 3 < pos.count; i += 4) {
    for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) {
      const d = Math.hypot(pos.getX(i + a) - pos.getX(i + b), pos.getY(i + a) - pos.getY(i + b), pos.getZ(i + a) - pos.getZ(i + b));
      if (d > 0.004) own = Math.min(own, d);
    }
  }
  if (!Number.isFinite(own)) own = size;
  const cell = own * Math.max(1, Math.round(size / own));
  const off = [pos.getX(0), pos.getY(0), pos.getZ(0)].map((v) => ((v % own) + own) % own);
  const found = new Map();
  const low = [0, 0, 0];
  const high = [0, 0, 0];
  for (let i = 0; i + 3 < pos.count; i += 4) {
    const n = [nor.getX(i), nor.getY(i), nor.getZ(i)];
    for (let a = 0; a < 3; a++) {
      const v = [0, 1, 2, 3].map((k) => pos.getComponent(i + k, a) - n[a] * cell * 0.02 - off[a]);
      low[a] = Math.floor(Math.min(...v) / cell + 0.01);
      high[a] = Math.max(low[a], Math.ceil(Math.max(...v) / cell - 0.01) - 1);
    }
    for (let x = low[0]; x <= high[0]; x++) for (let y = low[1]; y <= high[1]; y++) for (let z = low[2]; z <= high[2]; z++) {
      const k = `${x},${y},${z}`;
      if (!found.has(k)) found.set(k, { x, y, z, u: uv?.getX(i) ?? 0, v: uv?.getY(i) ?? 0, at: new THREE.Vector3((x + 0.5) * cell + off[0], (y + 0.5) * cell + off[1], (z + 0.5) * cell + off[2]) });
    }
  }
  const out = { cell, off, list: [...found.values()] };
  cache.set(id, out);
  return out;
}

const pixels = new WeakMap(); // textura de paleta -> ImageData
function colorAt(material, u, v, out) {
  const image = material.map?.image;
  if (!image?.getContext) return out.copy(material.emissiveIntensity > 0.5 ? material.emissive : material.color);
  if (!pixels.has(image)) pixels.set(image, image.getContext('2d').getImageData(0, 0, image.width, image.height));
  const { data, width, height } = pixels.get(image);
  const i = (Math.min(height - 1, Math.floor(v * height)) * width + Math.min(width - 1, Math.floor(u * width))) * 4;
  return out.setRGB(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, THREE.SRGBColorSpace);
}

// --- Pedazos --------------------------------------------------------------------
const cube = new THREE.BoxGeometry(1, 1, 1);

function bitsMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute float aGlow;\nvarying float vGlow;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    shader.fragmentShader = `varying float vGlow;\n${shader.fragmentShader}`.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow;');
  };
  return m;
}

/** Movimiento de un pedazo. Cada uno devuelve false cuando termina. `b.age` ya está sumada. */
const MOVES = {
  debris(b, dt, s) {
    if (b.landed && b.age > b.life) { // se hunde en el camino
      b.p.y -= dt * b.size * 2.6;
      return b.p.y > s.floor - b.size;
    }
    b.v.y -= GRAVITY * dt;
    b.p.addScaledVector(b.v, dt);
    const ground = s.floor + b.size * 0.5;
    if (b.p.y < ground) {
      b.p.y = ground;
      b.landed = true;
      b.v.multiply(BOUNCE);
      b.spin *= 0.35;
      if (Math.abs(b.v.y) < 0.5) { b.v.set(0, 0, 0); b.spin = 0; b.turn.set(0, b.turn.y, 0); }
    }
    b.turn.x += b.spin * dt;
    b.turn.z += b.spin * 0.7 * dt;
    b.glow = Math.max(0, b.glow - dt * 2.5);
    return true;
  },
  ash(b, dt) {
    const f = b.age / b.life;
    b.p.x += (b.v.x + Math.sin(b.age * 5 + b.seed * 9) * 0.35) * dt;
    b.p.z += (b.v.z + Math.cos(b.age * 4 + b.seed * 7) * 0.3) * dt;
    b.p.y += (0.45 + b.seed * 0.9) * dt;
    b.turn.y += dt * 2;
    // Brasa, rescoldo y ceniza: tres tonos netos
    const stage = f < 0.3 ? 0 : f < 0.55 ? 1 : 2;
    if (stage !== b.stage) { b.stage = stage; b.color.set(['#ffb02e', '#d8360a', '#3a3535'][stage]); b.glow = [1.6, 0.9, 0][stage]; }
    return f < 1;
  },
  spark(b, dt) {
    const hop = Math.floor(b.age / 0.045);
    if (hop !== b.stage) { // salta de lugar en vez de deslizarse
      b.stage = hop;
      const r = () => hash(hop, b.id, b.salt++) - 0.5;
      b.p.x += b.v.x * 0.05 + r() * 0.24;
      b.p.y += r() * 0.26 + 0.04;
      b.p.z += b.v.z * 0.05 + r() * 0.24;
      b.color.set(hop % 2 ? '#ffffff' : '#35dcff');
      b.glow = 1.8;
    }
    return b.age < b.life;
  },
  mote(b, dt) {
    b.v.y += dt * 1.5;
    b.p.y += (0.15 + b.v.y) * dt;
    b.p.x += Math.sin(b.age * 3 + b.seed * 9) * 0.12 * dt;
    b.color.set(b.age < b.life * 0.5 ? '#fff4c8' : '#ffc83c');
    b.glow = 1.5;
    return b.age < b.life;
  },
  suck(b, dt, s) {
    const f = Math.min(1, b.age / b.life);
    const k = 1 - f * f;
    const a = b.angle + f * f * 5.5;
    b.p.set(s.center.x + Math.cos(a) * b.radius * k, s.center.y + (b.from.y - s.center.y) * k, s.center.z + Math.sin(a) * b.radius * k);
    b.turn.y = a;
    if (f > 0.35 + b.seed * 0.6) { b.color.set('#c22cf0'); b.glow = 1.1; }
    return f < 1;
  },
  soul(b, dt, s) {
    const f = Math.min(1, b.age / b.life);
    const e = f * f * (3 - 2 * f);
    b.p.lerpVectors(b.from, s.target, e);
    b.p.y += Math.sin(f * Math.PI) * 0.55 + Math.sin(f * 11 + b.seed * 2) * 0.07;
    b.p.x += Math.sin(f * 9 + b.seed * 6.3) * 0.1 * Math.sin(f * Math.PI);
    b.color.set(b.seed < 0.35 ? '#c8ffe4' : '#32d882');
    b.glow = 1.5;
    return f < 1;
  },
};
MOVES.blast = MOVES.debris;
const BOUNCE = new THREE.Vector3(0.5, -0.32, 0.5);

/**
 * Mata a un enemigo.
 * @param actor { group, clips, mixer, height } con el grupo sin escalar; height: altura parado, en metros
 * @param from posición de la torreta, en el mundo
 * @param limit máximo de pedazos (en Unity mueren muchos a la vez)
 */
export function createDeath({ actor, kind, parent, from, limit = 120 }) {
  const look = DEATHS[kind];
  const { group, mixer } = actor;
  const clip = actor.clips.find((c) => c.name === 'Death');
  mixer.stopAllAction();
  const action = mixer.clipAction(clip);
  action.setLoop(THREE.LoopOnce);
  action.clampWhenFinished = true;
  action.reset().play();
  mixer.update(0);

  const start = look.at * clip.duration;
  const home = group.position.clone();
  const dir = home.clone().sub(from).setY(0).normalize();
  const swapped = []; // { mesh, material, before } para dejar todo como estaba
  const parts = []; // { root, side } mitades del corte
  const bits = [];
  let queue = []; // voxels que van a soltar un pedazo, por orden
  let shared = null;
  let drawn = null;
  let core = null;
  let t = 0;
  let live = 0;
  const stage = { floor: home.y, center: new THREE.Vector3(), target: from.clone().setY(home.y + 1.1) };

  function begin() {
    group.updateMatrixWorld(true);
    const inverse = group.matrixWorld.clone().invert();
    const meshes = [];
    group.traverse((o) => {
      if (!o.isMesh) return;
      const scale = o.matrixWorld.getMaxScaleOnAxis();
      if (scale > 0.02 && o.visible) meshes.push({ mesh: o, scale, body: new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld) });
    });
    const box = new THREE.Box3();
    for (const m of meshes) {
      m.mesh.geometry.boundingBox ?? m.mesh.geometry.computeBoundingBox();
      box.union(m.mesh.geometry.boundingBox.clone().applyMatrix4(m.body));
    }
    const size = box.getSize(new THREE.Vector3());
    const middle = box.getCenter(new THREE.Vector3());
    // Según su altura parado, no la de la pose: el mismo enemigo suelta siempre pedazos iguales
    const voxel = THREE.MathUtils.clamp((actor.height ?? size.y) * 0.055, 0.065, 0.13);
    stage.center.copy(middle).applyMatrix4(group.matrixWorld);

    // Plano o centro desde el que avanza
    const axis = new THREE.Vector4(0, 1, 0, 0);
    const point = new THREE.Vector4(middle.x, middle.y, middle.z, 1 / (size.length() * 0.5));
    let shape = 0;
    const along = (v) => {
      const reach = Math.abs(v.x) * size.x + Math.abs(v.y) * size.y + Math.abs(v.z) * size.z;
      axis.set(v.x, v.y, v.z, 0).divideScalar(reach);
      axis.w = 0.5 - (middle.x * axis.x + middle.y * axis.y + middle.z * axis.z);
    };
    if (look.order === 'up') along(new THREE.Vector3(0, 1, 0));
    else if (look.order === 'down') along(new THREE.Vector3(0, -1, 0));
    else if (look.order === 'shot' || look.order === 'near') along(dir);
    else if (look.order === 'cut') { shape = 3; axis.set(1, 0, 0, -middle.x); point.w = 2 / size.x; } else {
      shape = look.order === 'in' ? 2 : 1;
      if (look.order === 'head') { point.y = box.min.y + size.y * 0.8; point.w = 1 / (size.y * 0.95); }
      if (look.order === 'feet') { point.y = box.min.y; point.w = 1 / size.length(); }
    }
    const width = new THREE.Vector3(look.edgeW, Math.max(look.charW ?? 0, 0.0001), 0);
    const color = (hex) => ({ value: new THREE.Color(hex) });
    shared = {
      uAxis: { value: axis }, uPoint: { value: point }, uProgress: { value: -1 }, uWidth: { value: width },
      uEdge: color(look.edge), uHot: color(look.hot), uChar: color(look.char ?? '#000000'), uInner: color(look.inner),
    };

    const dress = (mesh, base, own, side) => {
      const uniforms = { ...shared, ...own, uShape: { value: new THREE.Vector3(shape, look.noise, side) } };
      const m = base.clone();
      m.onBeforeCompile = base.onBeforeCompile;
      m.customProgramCacheKey = base.customProgramCacheKey;
      m.side = THREE.DoubleSide;
      patch(m, uniforms, true);
      mesh.material = m;
      mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), uniforms, false);
      // Las luces que se prenden y apagan cambian el material original: se copia
      mesh.onBeforeRender = () => {
        base.tune?.();
        m.color.copy(base.color);
        if (m.emissive) m.emissiveIntensity = base.emissiveIntensity;
      };
    };

    const twin = look.split ? group.clone(true) : null;
    const twins = [];
    twin?.traverse((o) => { if (o.isMesh) twins.push(o); });
    const all = [];
    group.traverse((o) => { if (o.isMesh) all.push(o); });

    const field = new THREE.Vector3();
    for (const { mesh, scale, body } of meshes) {
      const base = mesh.material;
      const { cell, off, list } = cellsOf(mesh, voxel / scale);
      const own = { uBody: { value: body }, uCell: { value: new THREE.Vector4(...off, cell) } };
      swapped.push({ mesh, material: base, before: mesh.onBeforeRender });
      const other = twin && twins[all.indexOf(mesh)];
      dress(mesh, base, own, look.split ? 1 : 0);
      if (other) dress(other, base, own, -1);
      for (const c of list) {
        field.copy(c.at).applyMatrix4(body);
        const plane = field.x * axis.x + field.y * axis.y + field.z * axis.z + axis.w;
        const far = Math.hypot(field.x - point.x, field.y - point.y, field.z - point.z) * point.w;
        const f = THREE.MathUtils.clamp([plane, far, 1 - far, Math.abs(plane) * point.w][shape], 0, 1);
        const d = Math.min(0.999, THREE.MathUtils.lerp(f, hash(c.x, c.y, c.z), look.noise));
        queue.push({ d, c, mesh: other && plane < 0 ? other : mesh, base, size: cell * scale });
      }
    }
    if (twin) {
      parent.add(twin);
      const pivot = middle.clone().setY(box.min.y);
      parts.push({ root: group, side: 1, pivot }, { root: twin, side: -1, pivot });
    }
    // Solo una parte de los voxels suelta un pedazo; el resto se apaga en el borde
    const total = queue.length;
    if (total > limit) queue = queue.map((q, i) => [hash(i, 5, 3), q]).sort((a, b) => a[0] - b[0]).slice(0, limit).map((e) => e[1]);
    queue.sort((a, b) => a.d - b.d);

    drawn = new THREE.InstancedMesh(cube, bitsMaterial(), queue.length);
    drawn.geometry = cube.clone();
    drawn.geometry.setAttribute('aGlow', new THREE.InstancedBufferAttribute(new Float32Array(queue.length), 1));
    drawn.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    drawn.setColorAt(0, new THREE.Color());
    drawn.count = 0;
    drawn.castShadow = drawn.receiveShadow = true;
    drawn.frustumCulled = false;
    parent.add(drawn);
    if (look.core) {
      core = new THREE.Group();
      const dark = new THREE.MeshBasicMaterial({ color: 0x0a0310 });
      const lit = new THREE.MeshBasicMaterial({ color: 0xe066ff });
      const u = voxel * 1.3;
      const add = (mat, w, h, d) => core.add(new THREE.Mesh(new THREE.BoxGeometry(w * u, h * u, d * u), mat));
      add(dark, 3, 1, 1); add(dark, 1, 3, 1); add(dark, 1, 1, 3); add(dark, 2, 2, 2);
      for (const [x, y, z] of [[2.2, 0, 0], [-2.2, 0, 0], [0, 0, 2.2], [0, 0, -2.2]]) {
        const m = new THREE.Mesh(cube, lit);
        m.scale.setScalar(u * 0.7);
        m.position.set(x * u, y * u, z * u);
        core.add(m);
      }
      core.position.copy(stage.center);
      parent.add(core);
    }
    return { total, meshes: meshes.length };
  }

  const spot = new THREE.Vector3();
  function release({ c, mesh, base, size }) {
    spot.copy(c.at);
    mesh.localToWorld(spot);
    const id = bits.length;
    const seed = hash(id, 11, 2);
    const r = (k) => hash(id, k, 7) - 0.5;
    const b = { id, seed, salt: 0, stage: -1, age: 0, size, p: spot.clone(), from: spot.clone(), v: new THREE.Vector3(), turn: new THREE.Euler(), spin: r(1) * 16, glow: 0, color: colorAt(base, c.u, c.v, new THREE.Color()), life: 1 };
    if (look.bits === 'debris') {
      b.v.copy(dir).multiplyScalar(look.force * (0.5 + seed)).add(new THREE.Vector3(r(2) * 1.6, look.lift * (0.4 + seed), r(3) * 1.6));
      b.life = 0.75 + seed * 0.5;
      if (seed < 0.16) { b.color.set(look.edge); b.glow = 1.3; }
    } else if (look.bits === 'blast') {
      b.v.copy(spot).sub(home).setY(0).normalize().multiplyScalar(look.force * (0.3 + seed * 0.9)).add(new THREE.Vector3(r(2) * 1.5, look.lift * (0.35 + hash(id, 4, 1) * 0.75), r(3) * 1.5));
      b.life = 1 + seed * 0.5;
      if (seed < 0.3) { b.color.set(seed < 0.12 ? '#ffb02e' : '#ff6a1a'); b.glow = 1.8; } else if (seed < 0.75) b.color.multiplyScalar(0.3);
    } else if (look.bits === 'ash') {
      b.v.set(r(2) * 0.4, 0, r(3) * 0.4);
      b.size *= 0.8;
      b.life = 0.55 + seed * 0.7;
    } else if (look.bits === 'spark') {
      b.v.set(r(2) * 3, 0, r(3) * 3);
      b.size *= 0.7;
      b.life = 0.16 + seed * 0.32;
    } else if (look.bits === 'mote') {
      b.size *= 0.7;
      b.life = 0.6 + seed * 0.6;
    } else if (look.bits === 'suck') {
      b.radius = Math.hypot(spot.x - stage.center.x, spot.z - stage.center.z);
      b.angle = Math.atan2(spot.z - stage.center.z, spot.x - stage.center.x);
      b.life = 0.3 + seed * 0.2;
      b.size *= 0.85;
    } else if (look.bits === 'soul') {
      b.life = 0.6 + seed * 0.35;
      b.size *= 0.75;
    }
    bits.push(b);
  }

  const matrix = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const one = new THREE.Vector3();
  function draw() {
    const glow = drawn.geometry.attributes.aGlow;
    let n = 0;
    for (const b of bits) {
      if (b.gone) continue;
      drawn.setMatrixAt(n, matrix.compose(b.p, quat.setFromEuler(b.turn), one.setScalar(b.size)));
      drawn.setColorAt(n, b.color);
      glow.setX(n++, b.glow);
    }
    live = drawn.count = n;
    drawn.instanceMatrix.needsUpdate = drawn.instanceColor.needsUpdate = glow.needsUpdate = true;
  }

  const info = { total: 0, meshes: 0 };
  const wait = look.wait ?? 0;
  const lead = look.charW ?? look.edgeW;
  const death = {
    done: false,
    info,
    get live() { return live; },
    get seconds() { return start + wait + look.time; },
    update(dt) {
      if (death.done) return;
      t += dt;
      if (!look.hold || t < start) action.time = Math.min(clip.duration - 0.001, t);
      else action.time = Math.min(clip.duration - 0.001, start);
      mixer.update(0);
      if (look.push) {
        const k = Math.min(1, t / 0.3);
        group.position.copy(home).addScaledVector(dir, look.push * (1 - (1 - k) ** 3));
      }
      if (t < start) return;
      if (!shared) Object.assign(info, begin());
      const since = t - start;
      const k = Math.min(1, Math.max(0, since - wait) / look.time);
      const progress = since < wait ? -lead : THREE.MathUtils.lerp(-lead, 1, k);
      shared.uProgress.value = progress;
      if (look.shake) {
        const n = Math.floor(t * 30);
        const s = k < 1 ? look.shake : 0;
        group.position.set(home.x + (hash(n, 1, 1) - 0.5) * 2 * s, home.y, home.z + (hash(n, 2, 1) - 0.5) * 2 * s);
      }
      if (look.flash) shared.uWidth.value.z = since < 0.26 && Math.floor(since / 0.05) % 2 === 0 ? 0.85 : 0;
      for (const { root, side, pivot } of parts) {
        // Las mitades se separan de golpe y después caen, cada vez más rápido
        const open = 1 - (1 - Math.min(1, since / 0.16)) ** 2;
        const fall = steps(40, Math.min(1, Math.max(0, since - 0.12) / 0.75) ** 2);
        root.rotation.z = -side * (0.05 * open + 1.25 * fall);
        // Gira sobre el borde de afuera de los pies
        const foot = new THREE.Vector3(pivot.x + side * 0.12, pivot.y, 0);
        root.position.copy(home).add(foot).sub(foot.clone().applyEuler(root.rotation));
        root.position.x += side * 0.09 * open;
      }
      if (parts.length) for (const { root } of parts) root.updateMatrixWorld(true);
      else group.updateMatrixWorld(true);
      while (queue.length && queue[0].d <= progress) release(queue.shift());
      for (const b of bits) {
        if (b.gone) continue;
        b.age += dt;
        b.gone = !MOVES[look.bits](b, dt, stage);
      }
      draw();
      if (k >= 1) {
        group.visible = false;
        if (parts[1]) parts[1].root.visible = false;
      }
      if (core) {
        core.rotation.y += dt * 7;
        core.visible = k < 1 || live > 0;
      }
      if (k >= 1 && live === 0 && queue.length === 0) death.done = true;
    },
    /** Deja al enemigo como estaba, listo para otra muerte. */
    dispose() {
      for (const { mesh, material, before } of swapped) {
        mesh.material.dispose();
        mesh.customDepthMaterial?.dispose();
        mesh.customDepthMaterial = undefined;
        mesh.material = material;
        mesh.onBeforeRender = before;
      }
      if (parts[1]) {
        parts[1].root.traverse((o) => { if (o.isMesh) { o.material.dispose(); o.customDepthMaterial?.dispose(); } });
        parent.remove(parts[1].root);
      }
      if (drawn) { parent.remove(drawn); drawn.geometry.dispose(); drawn.material.dispose(); drawn.dispose(); }
      if (core) { parent.remove(core); core.traverse((o) => { if (o.isMesh && o.geometry !== cube) o.geometry.dispose(); o.material?.dispose(); }); }
      group.position.copy(home);
      group.rotation.set(0, 0, 0);
      group.visible = true;
      mixer.stopAllAction();
    },
  };
  return death;
}
