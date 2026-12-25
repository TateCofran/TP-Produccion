// Herramientas de la intro. Todo se calcula a partir del segundo: nada guarda estado, así la película se puede pausar y retroceder.
import * as THREE from 'three';
import { MODELS } from '../models/registry.js';
import { VoxelGrid, createVoxelPaletteMaterial } from '../enemies/voxelBuilder.js';
import { hash } from '../enemies/voxelDetail.js';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, f) => a + (b - a) * f;
export const smooth = (f) => f * f * (3 - 2 * f);
/** 0 antes de a, 1 después de b, suave en el medio. */
export const ramp = (t, a, b) => smooth(clamp((t - a) / (b - a)));
/** Sube en a y baja en b. */
export const during = (t, a, b, fade = 0.4) => ramp(t, a, a + fade) * (1 - ramp(t, b - fade, b));
/** Valor entre claves: [[t, v], ...]. v puede ser número o lista. */
export function keyed(t, keys) {
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] <= t) i++;
  const [a, b] = [keys[i], keys[i + 1] ?? keys[i]];
  const f = a === b ? 0 : ramp(t, a[0], b[0]);
  return Array.isArray(a[1]) ? a[1].map((v, n) => lerp(v, b[1][n], f)) : lerp(a[1], b[1], f);
}
export const buildModel = (id) => MODELS.find((m) => m.id === id).build();
export const GROUND = 0.375;
export const CELL = 2;

/** Modelo con sus clips. pose(clip, segundo) lo deja en ese instante; con una segunda animación, las mezcla. */
export function actor(built) {
  const mixer = new THREE.AnimationMixer(built.group);
  const actions = new Map(built.animations.map((c) => [c.name, mixer.clipAction(c)]));
  actions.forEach((a) => { a.play(); a.setEffectiveWeight(0); });
  return {
    group: built.group,
    has: (name) => actions.has(name),
    length: (name) => actions.get(name).getClip().duration,
    pose(...list) { // [clip, segundo, peso = 1, en bucle = true]
      actions.forEach((a) => a.setEffectiveWeight(0));
      for (const [name, t, weight = 1, loop = true] of list) {
        const a = actions.get(name);
        const d = a.getClip().duration;
        a.setEffectiveWeight(weight);
        a.time = loop ? ((t % d) + d) % d : clamp(t, 0, d - 0.001);
      }
      mixer.update(0);
    },
  };
}

/**
 * Cada pedazo de tierra tiene su propio reino y se puede mover: copia los materiales del suelo y les da sus uniforms.
 * realm.uRealm: 0 Mortal, 1 Shadow · realm.uSweep: (x, z, radio) hasta donde llegó el otro reino · realm.uOrigin: compensa el movimiento
 */
export function makeRealm(shadow = 0) {
  const realm = { uRealm: { value: shadow }, uSweep: { value: new THREE.Vector3(0, 0, 0) }, uOrigin: { value: new THREE.Vector2() } };
  const copies = new Map();
  realm.dress = (root) => root.traverse((o) => {
    if (!o.isMesh || !String(o.material.onBeforeCompile).includes('realmGround')) return;
    if (!copies.has(o.material)) {
      const from = o.material;
      const m = from.clone();
      m.onBeforeCompile = (shader, renderer) => {
        from.onBeforeCompile(shader, renderer);
        Object.assign(shader.uniforms, realm);
        shader.fragmentShader = shader.fragmentShader
          .replace('uniform float uShadow;', 'uniform float uShadow;\nuniform float uRealm;\nuniform vec3 uSweep;')
          .replace('float realm = uShadow;', 'float sweepFar = distance((zBlock + 0.5) * BLOCK, uSweep.xy) + gHash(vec3(zBlock.x, 6.0, zBlock.y)) * 0.8;\nfloat realm = sweepFar < uSweep.z ? 1.0 - uRealm : uRealm;')
          .replace('gGlow += uWaveGlow', 'if (uSweep.z > 0.0) gGlow += vec3(1.1, 0.25, 0.6) * (1.0 - smoothstep(0.0, 0.7, abs(sweepFar - uSweep.z)));\ngGlow += uWaveGlow');
      };
      m.customProgramCacheKey = () => `intro-${from.customProgramCacheKey()}`;
      copies.set(from, m);
    }
    o.material = copies.get(o.material);
  });
  return realm;
}

/** Suelo de celdas iguales a las del juego, una malla instanciada por tipo. cells: [[x, z, idDeCelda], ...] en metros. */
export function paveLand(parent, cells, realm) {
  const groups = new Map();
  for (const [x, z, id] of cells) {
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(new THREE.Vector3(x, 0, z));
  }
  const m4 = new THREE.Matrix4();
  for (const [id, list] of groups) {
    const { group } = buildModel(id);
    group.updateMatrixWorld(true);
    group.traverse((o) => {
      if (!o.isMesh) return;
      const mesh = new THREE.InstancedMesh(o.geometry, o.material, list.length);
      list.forEach((p, i) => mesh.setMatrixAt(i, m4.makeTranslation(p).multiply(o.matrixWorld)));
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      parent.add(mesh);
      realm.dress(mesh);
    });
  }
}
const GRASS = ['CellGrass_Full', 'CellGrass_Full', 'CellGrass_Tall', 'CellGrass_Clover', 'CellGrass_Rocks', 'CellGrass_Dirt', 'CellGrass_Flowers'];
export const grassAt = (x, z) => GRASS[Math.floor(hash(Math.round(x), 21, Math.round(z)) * GRASS.length)];

/** Pared de tierra que queda a la vista cuando el piso se abre. Tres moldes, uno por profundidad. */
let rockMat = null;
export function addCliffs(parent, spots, tint = '#ffffff') {
  rockMat ??= createVoxelPaletteMaterial('Mat_IntroRock', ['#4d3b2e', '#3a2c24', '#665242', '#2a2126', '#7a6a5c'], { kinds: 'stone stone stone stone stone', roughness: 0.95 });
  const material = rockMat.material.clone();
  material.color.set(tint);
  const m4 = new THREE.Matrix4();
  for (const kind of [0, 1, 2]) {
    const list = spots.filter(([x, z]) => Math.floor(hash(Math.round(x * 3), 8, Math.round(z * 3)) * 3) === kind);
    if (!list.length) continue;
    const g = new VoxelGrid();
    for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) {
      const depth = 15 + kind * 4 + Math.floor(hash(x >> 1, kind, z >> 1) * 7);
      const inside = x > 0 && x < 7 && z > 0 && z < 7;
      for (let y = 1; y <= depth; y++) {
        if (!inside && hash(x >> 1, y >> 1, (z >> 1) + kind * 9) < 0.16 + y * 0.012) continue; // muescas: se come más abajo
        g.set(x, -y, z, y < 3 ? 0 : Math.floor(hash(x >> 1, y >> 1, z >> 1) * 5));
      }
    }
    const mold = g.buildMesh('Cliff', rockMat.material, 0.25, [4, 0, 4], rockMat.colorCount);
    const mesh = new THREE.InstancedMesh(mold.geometry, material, list.length);
    list.forEach(([x, z], i) => mesh.setMatrixAt(i, m4.makeTranslation(x, 0.02, z)));
    mesh.frustumCulled = false;
    parent.add(mesh);
  }
}

/**
 * Bloques sueltos. each(i, t) => { p: [x, y, z], s, spin } | null. Un solo dibujo para todos.
 */
export function makeBits(parent, count, material, each) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, count);
  mesh.frustumCulled = false;
  parent.add(mesh);
  const [m4, q, p, s, e] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Euler()];
  return (t) => {
    let live = 0;
    for (let i = 0; i < count; i++) {
      const b = each(i, t);
      if (!b || b.s <= 0.002) continue;
      mesh.setMatrixAt(live++, m4.compose(p.set(...b.p), q.setFromEuler(e.set(b.spin ?? 0, (b.spin ?? 0) * 0.7, 0)), s.setScalar(b.s)));
    }
    mesh.count = live;
    mesh.instanceMatrix.needsUpdate = true;
  };
}
export const rnd = (i, n) => hash(i, n, 77);
export const glowMat = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
