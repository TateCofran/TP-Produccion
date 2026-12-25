// Destrucción de los santuarios (clip Destroy). La malla se parte en bloques macizos y cada uno vuela, gira y cae sobre los que ya cayeron:
// un mapa de alturas guarda la pila, así ninguno atraviesa a otro. Los constructores se van en un haz antes del derrumbe.
import * as THREE from 'three';
import { hash } from '../enemies/voxelDetail.js';
import { VoxelGrid, refine } from '../enemies/voxelBuilder.js';
import { makeGlowMaterial, scaleTrack } from '../enemies/animHelpers.js';

export const RUIN_SECONDS = 3.2;
export const CREW_OUT = 0.6;
const G = 125; // voxels por segundo al cuadrado: 1 g a la escala del juego
const OFF = 0.001;
const FPS = 30;
const D = RUIN_SECONDS;
const UP = new THREE.Vector3(0, 1, 0);
const RAD = Math.PI / 180;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ramp = (t, a, b) => { const f = clamp((t - a) / (b - a)); return f * f * (3 - 2 * f); };
const vec = (a) => new THREE.Vector3(...a);

/**
 * Cómo se rompe cada uno. piece(c, h, chunk) => { t0: se suelta, up: impulso, out: cuánto se aleja, pre(t): dónde está antes de soltarse }.
 * c: centro en voxels. h: azar fijo de 0 a 1. extra(k): pistas propias. off: { nodo: segundo en el que se apaga }.
 */
const STYLES = {
  // La presión sube por la chimenea y el horno revienta
  ShrineForge: {
    main: ['ForgeMesh'], center: [0, 0, -10], off: { ForgeFire: 0.98, ChimneyFire: 0.98 },
    piece(c, h) {
      const oven = Math.abs(c.x) < 11 && c.z < -3;
      if (oven && c.y > 18) return { t0: 0.98 + (c.y - 18) * 0.012, up: 12 + h * 14, out: 3 + h * 5 };
      return oven ? { t0: 0.95 + h * 0.05, up: 34 + h * 34, out: 9 + h * 9 } : { t0: 1 + Math.hypot(c.x, c.z + 10) * 0.008, up: 16 + h * 14, out: 2 };
    },
    extra: (k) => [
      k.power('Coal', [0, 0.3, 0.6, 0.95, 1.1, 2.6, D], [0.32, 0.7, 0.9, 1.7, 0.9, 0, 0]), k.power('Mouth', [0, 0.3, 0.95, 1.1, D], [0.12, 0.6, 1.5, 0, 0]),
      ...k.bake('ForgeFire', D, (t) => ({ p: [0, 6.6 - 5.4 * (1 - ramp(t, 0.15, 0.7)), -8.2] }), FPS), ...k.bake('ChimneyFire', D, (t) => ({ p: [0, 31 - 6.5 * (1 - ramp(t, 0.4, 0.8)), -9.5] }), FPS),
      ...many(14).flatMap((i) => k.bake(`Spark_${i}`, D, (t) => { const u = clamp((t - 0.95) / (0.7 + (i % 4) * 0.12)); const a = i * 2.4; const r = u * (12 + (i % 5) * 3); return { p: [Math.cos(a) * r, 11 + u * (34 + (i % 3) * 9) - u * u * 44, -8 + Math.sin(a) * r], r: [u * 400, u * 300, 0], s: u > 0 && u < 1 ? 0.9 : OFF }; }, FPS)),
    ],
  },
  // La base cede y los pisos caen uno sobre otro, con el techo arriba de todo
  ShrineWatchtower: {
    main: ['TowerMesh'], follow: { Beam: 'Eye' },
    piece(c, h) {
      if (Math.max(Math.abs(c.x), Math.abs(c.z)) > 10.5 && c.y < 16) return { t0: 1.05 + h * 0.3, up: 10, out: 2 };
      if (c.y < 15) return { t0: 0.72 + h * 0.06, up: 12 + h * 12, out: 8 + h * 4 };
      const crash = 12 + h * 5;
      const fall = Math.sqrt((2 * (c.y - crash)) / G);
      return { t0: 0.75 + fall, up: 8 + h * 20, out: 5 + h * 8, pre: (t) => ({ p: [c.x, c.y - 0.5 * G * Math.max(0, t - 0.75) ** 2, c.z] }) };
    },
  },
  // La cripta se abre por la mitad, las almas salen y el cuervo se va
  ShrineGraveyard: {
    main: ['CryptMesh'], center: [0, 0, -7], own: ['Crow'],
    piece(c, h) {
      if (Math.abs(c.x) > 10 || c.z > 0.5) return { t0: 0.85 + h * 0.55, up: 7 + h * 6, out: 2 };
      const s = c.x < 0 ? -1 : 1;
      const angle = (t) => 58 * clamp((t - 0.5) / 1.05) ** 2 * -s * RAD;
      const hinge = new THREE.Vector3(s * 8, 4, c.z);
      return { t0: 1 + (1 - clamp((c.y - 4) / 30)) * 0.4, up: 5, out: 7 + h * 5, toward: [s, 0, 0], pre: (t) => { const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), angle(t)); return { p: c.clone().sub(hinge).applyQuaternion(q).add(hinge).toArray(), q }; } };
    },
    extra: (k) => [
      k.power('Crypt', [0, 0.45, 1, 1.5, D], [0, 0, 1.5, 0, 0]),
      ...many(8).flatMap((i) => k.bake(`Wisp_${i}`, D, (t) => { const u = clamp((t - 0.7 - i * 0.11) / 1.5); const a = i * 2.4 + u * 5; return { p: [Math.cos(a) * (2 + u * 7), 7 + u * u * 46, -7 + Math.sin(a) * (2 + u * 5)], r: [0, u * 400, 0], s: u > 0 && u < 1 ? 0.9 * Math.min(1, u * 8, (1 - u) * 8) : OFF }; }, FPS)),
      ...k.bake('Crow', D, (t) => { const u = clamp((t - 0.35) / (D - 0.35)); return { p: [u * 46, 34 + Math.sin(Math.min(1, u * 6) * Math.PI) * 1.5 + u ** 1.3 * 34, -2 + u * u * 40], r: [-12 * ramp(u, 0, 0.1), 55 * ramp(u, 0, 0.15), 0] }; }, FPS),
      ...[1, -1].flatMap((s) => k.bake(`CrowWing_${s > 0 ? 'L' : 'R'}`, D, (t) => ({ r: [0, 0, s * (t < 0.3 ? -70 : t > D - 0.35 ? 8 : Math.sin(t * 24) * 48)] }), FPS)),
    ],
  },
  // Se eleva, estalla en silencio, queda colgado del aire y cae todo junto
  ShrineObelisk: {
    main: ['ObeliskBase', 'Needle_LMesh', 'Needle_RMesh'], off: { ObeliskSeamGlow: 1.08, ObeliskStarGlow: 1.08, PulseGlow: 0.1 },
    piece(c, h, chunk) {
      if (chunk?.source === 'ObeliskBase') return { t0: 1.95 + h * 0.15, up: 8 + h * 8, out: 3 };
      const needle = Boolean(chunk);
      const s = Math.sign(c.x) || 1;
      const a = h * 9;
      const spin = new THREE.Vector3(Math.cos(a), 0.4, Math.sin(a)).normalize();
      const high = needle || c.y > 14;
      if (!high) return { t0: 1.9 + h * 0.2, up: 8, out: 2 };
      return {
        t0: 1.75 + h * 0.16, up: 0, out: 3,
        pre(t) {
          const rise = 5 * ramp(t, 0.15, 0.95);
          if (!needle) return { p: [c.x, c.y + rise, c.z], q: new THREE.Quaternion().setFromAxisAngle(UP, Math.PI * 4 * ramp(t, 0.1, 1.75)) };
          const f = 1 - (1 - clamp((t - 1) / 0.45)) ** 3;
          const r = f * (5 + h * 5);
          return { p: [c.x + (s * 0.7 + Math.cos(a) * 0.6) * r, c.y + rise + f * (h - 0.4) * 8 + Math.sin(t * 5 + a) * 0.4 * f, c.z + Math.sin(a) * r], q: new THREE.Quaternion().setFromAxisAngle(spin, f * (0.5 + h) + Math.max(0, t - 1) * 0.5) };
        },
      };
    },
    extra: (k) => [k.power('Seam', [0, 0.2, 0.95, 1.07, D], [0, 0, 2.4, 2.4, 0])],
  },
  // Los ojos se abren de golpe y el techo se hunde hacia la boca
  BossLair: {
    main: ['LairMesh'], floor: 1, grain: 9, shell: 3, center: [0, 0, 2], off: { LairEyesGlow: 0.8 },
    base(g, rock, light) { for (let x = -22; x <= 22; x++) for (let z = -22; z <= 14; z++) if (Math.hypot(x, z + 4) < 21.5 && !g.has(x, 0, z)) g.set(x, 0, z, hash(x >> 1, 1, z >> 1) < 0.3 ? light : rock); },
    piece(c, h) {
      if (c.z > 11) return { t0: 0.95 + h * 0.4, up: 9, out: 2 };
      return { t0: 0.7 + (Math.hypot(c.x, c.z - 4) / 24) * 0.65 + h * 0.1, up: h * 6, out: c.y > 16 ? 7 : -3 };
    },
    extra: (k) => [k.power('Eyes', [0, 0.15, 0.3, 0.6, 0.75, D], [1, 1, 2.2, 2.2, 0, 0])],
  },
};
const many = (n) => Array.from({ length: n }, (_, i) => i);

/** Puntos de la superficie de un objeto suelto, en voxels y desde su centro. */
function surface(object, c, V) {
  const out = [];
  const tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  object.traverse((o) => {
    if (!o.isMesh) return;
    const { index, attributes: { position } } = o.geometry;
    for (let i = 0; i < index.count; i += 3) {
      tri.forEach((v, j) => v.fromBufferAttribute(position, index.getX(i + j)).applyMatrix4(o.matrixWorld).divideScalar(V).sub(c));
      const n = Math.max(1, Math.ceil(Math.max(tri[0].distanceTo(tri[1]), tri[1].distanceTo(tri[2]), tri[2].distanceTo(tri[0]))));
      for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) out.push(new THREE.Vector3().addScaledVector(tri[0], a / n).addScaledVector(tri[1], b / n).addScaledVector(tri[2], (n - a - b) / n));
    }
  });
  return out;
}

/** Columnas que ocupa un bloque ya girado: qué tan abajo y qué tan arriba llega en cada una. */
function footprint(points, axis, angle) {
  const q = new THREE.Quaternion().setFromAxisAngle(axis, angle);
  const columns = new Map();
  const v = new THREE.Vector3();
  for (const p of points) {
    v.copy(p).applyQuaternion(q);
    const [x, z] = [Math.round(v.x), Math.round(v.z)];
    const key = x * 1000 + z;
    const col = columns.get(key);
    if (!col) columns.set(key, { x, z, low: v.y - 0.25, high: v.y + 0.25 });
    else { col.low = Math.min(col.low, v.y - 0.25); col.high = Math.max(col.high, v.y + 0.25); }
  }
  const list = [...columns.values()];
  const top = (f) => list.reduce((m, c) => Math.max(m, f(c)), -Infinity);
  return { columns: list, x: top((c) => Math.abs(c.x)), z: top((c) => Math.abs(c.z)), high: top((c) => c.high), low: -top((c) => -c.low) };
}

/** @param kit { k, sources (cómo se dibujó cada malla), crew, fires, smoke (color del polvo), rock: [oscuro, claro], glow } */
export function addRuin(id, built, { k, sources, crew, fires, smoke, rock, glow }) {
  const style = STYLES[id];
  const { V, root } = k;
  const floor = style.floor ?? 4;
  const center = vec(style.center ?? [0, 0, 0]);
  const idle = built.animations.find((c) => c.name === 'Idle');

  // --- La pose de la que se parte: el primer instante de Idle ---
  const mixer = new THREE.AnimationMixer(root);
  mixer.clipAction(idle).play();
  mixer.update(0);
  root.updateMatrixWorld(true);
  const pose = new Map(root.children.map((o) => {
    const box = new THREE.Box3().setFromObject(o);
    if (style.follow?.[o.name]) box.setFromObject(root.getObjectByName(style.follow[o.name]));
    return [o, { p: o.position.clone().divideScalar(V), q: o.quaternion.clone(), s: o.scale.x, c: box.getCenter(new THREE.Vector3()).divideScalar(V), half: box.getSize(new THREE.Vector3()).divideScalar(V * 2) }];
  }));

  // --- Bloques ---
  const ruins = new THREE.Group();
  ruins.name = 'Ruins';
  const chunks = [];
  const hollow = [];
  const mains = style.main.map((name) => root.getObjectByName(name));
  for (const mesh of mains) {
    const { draw, pivot, relief } = sources[mesh.name];
    const coarse = new VoxelGrid();
    draw(coarse);
    if (style.base) style.base(coarse, ...rock);
    // La roca se parte en cáscaras: por dentro no hace falta que sea maciza
    if (style.shell) for (const { x, y, z, c } of [...coarse.cells.values()]) {
      const r = Math.hypot(x, z + 5) || 1;
      if (y > 0 && rock.includes(c) && coarse.has(x, y + style.shell, z) && coarse.has(Math.round(x + (x / r) * style.shell), y, Math.round(z + ((z + 5) / r) * style.shell))) hollow.push([x, y, z]);
    }
    hollow.splice(0).forEach((p) => coarse.clear(...p));
    const fine = refine(coarse, mesh.material, relief);
    const at = mesh.parent === root ? new THREE.Vector3() : mesh.parent.position.clone().divideScalar(V);
    const shift = at.sub(vec(pivot)); // de celda a voxels del santuario
    const seeds = [];
    const grain = style.grain ?? 7;
    const cells = [...coarse.cells.values()].filter((c) => c.y + shift.y >= floor).sort((a, b) => hash(a.x, a.y, a.z) - hash(b.x, b.y, b.z));
    for (const c of cells) if (seeds.every((s) => (s.x - c.x) ** 2 + (s.y - c.y) ** 2 + (s.z - c.z) ** 2 > grain * grain)) seeds.push({ x: c.x, y: c.y, z: c.z, grid: new VoxelGrid(true) });
    const base = new VoxelGrid(true);
    for (const c of fine.cells.values()) {
      const [x, y, z] = [c.x / 2, c.y / 2, c.z / 2];
      let to = base;
      if (y + shift.y >= floor - 0.01) {
        let best = Infinity;
        for (const s of seeds) { const d = (s.x - x) ** 2 + (s.y - y) ** 2 + (s.z - z) ** 2; if (d < best) { best = d; to = s.grid; } }
      }
      to.set(c.x, c.y, c.z, c.c);
    }
    const colors = mesh.material.map.image.width ? k.colorCount : 1;
    const add = (grid, name, c) => { const m = grid.buildMesh(name, mesh.material, V, c.clone().sub(shift).toArray(), colors); m.position.copy(c).multiplyScalar(V); m.scale.setScalar(OFF); ruins.add(m); return m; };
    if (base.cells.size) add(base, `RuinBase_${mesh.name}`, new THREE.Vector3());
    for (const { grid } of seeds) {
      if (grid.cells.size < 12) continue;
      const box = new THREE.Box3();
      for (const c of grid.cells.values()) box.expandByPoint(new THREE.Vector3(c.x / 2, c.y / 2, c.z / 2)).expandByPoint(new THREE.Vector3(c.x / 2 + 0.5, c.y / 2 + 0.5, c.z / 2 + 0.5));
      box.translate(shift);
      const c = box.getCenter(new THREE.Vector3());
      const name = `Ruin_${chunks.length}`;
      add(grid, name, c);
      const points = [...grid.cells.values()].map((v) => new THREE.Vector3(v.x / 2 + 0.25, v.y / 2 + 0.25, v.z / 2 + 0.25).add(shift).sub(c));
      chunks.push({ name, source: mesh.name, c, half: box.getSize(new THREE.Vector3()).multiplyScalar(0.5), p0: c.clone(), q0: new THREE.Quaternion(), points, chunk: true });
    }
  }
  root.add(ruins);

  // --- Lo que ya estaba suelto: herramientas, puertas, aros, banderas ---
  const own = new Map(); // nodo -> pistas
  const hide = (name, t = 0) => own.set(`${name}.scale`, [scaleTrack(name, t > 0.02 ? [0, t - 0.01, t, D] : [0, D], t > 0.02 ? [1, 1, OFF, OFF] : [OFF, OFF])]);
  const loose = [];
  const riders = [];
  const workers = new Set(crew.map((w) => w.id));
  const flames = new Set(fires.map((f) => f.node.name));
  const palette = mains[0].material;
  for (const [o, s] of pose) {
    const skip = o.name.startsWith('Light_') || o.name.startsWith('RuneSet') || workers.has(o.name) || style.own?.includes(o.name) || s.s < 0.01;
    if (skip) continue;
    if (mains.some((m) => m === o || m.parent === o) || s.c.y < floor - 0.5) { hide(o.name); continue; }
    if (/^(Zzz|Smoke|Steam)_/.test(o.name)) { hide(o.name); continue; }
    const item = { name: o.name, c: s.c, half: s.half, p0: s.p, q0: s.q };
    if (style.off?.[o.name] && !flames.has(o.name)) { hide(o.name, style.off[o.name]); continue; }
    if (flames.has(o.name) || (o.isMesh && o.material !== palette)) riders.push(item);
    else loose.push({ ...item, points: surface(o, s.c, V) });
  }

  // --- Caída: primero lo que ya apoya en el piso, después el resto por orden ---
  const N = 72;
  const heights = new Float32Array(N * N);
  const cell = (x, z) => clamp(Math.round(x) + N / 2, 0, N - 1) * N + clamp(Math.round(z) + N / 2, 0, N - 1);
  if (floor > 1) for (let x = -22; x <= 22; x++) for (let z = -22; z <= 22; z++) { const [a, b] = [Math.abs(x), Math.abs(z)]; heights[cell(x, z)] = a + b <= 25 && a <= 18 && b <= 18 ? 4 : a + b <= 31 ? 2 : 0; }
  else heights.fill(1);
  const all = [...chunks, ...loose].map((it, i) => {
    const h = hash(i, 17, Math.round(it.c.y));
    const still = it.chunk && it.c.y - it.half.y < floor + 1 && it.c.y < floor + 5;
    return { ...it, h, still, ...style.piece(it.c, h, it.chunk ? it : null) };
  });
  for (const it of all) if (it.still) for (const v of it.points) { const i = cell(v.x + it.c.x, v.z + it.c.z); heights[i] = Math.max(heights[i], v.y + 0.25 + it.c.y); }
  const landings = [];
  for (const it of all.filter((v) => !v.still).sort((a, b) => a.t0 - b.t0)) {
    const start = it.pre?.(it.t0) ?? { p: it.c.toArray() };
    it.from = vec(start.p);
    it.turned = start.q ?? new THREE.Quaternion();
    const d = it.toward ? vec(it.toward) : new THREE.Vector3(it.c.x - center.x, 0, it.c.z - center.z);
    if (d.length() < 0.5) d.set(Math.cos(it.h * 40), 0, Math.sin(it.h * 40));
    d.normalize();
    // Rueda hacia donde va y termina apoyado en una cara
    const sideways = Math.abs(d.x) > Math.abs(d.z);
    const axis = sideways ? new THREE.Vector3(0, 0, -Math.sign(d.x)) : new THREE.Vector3(Math.sign(d.z), 0, 0);
    const flat = Math.max(it.half.x, it.half.z) > it.half.y * 4; // un aro o una tapa caen de plano
    const fewest = flat ? 0 : it.from.y > floor + 14 || it.up > 25 ? 1 : 0;
    // Prueba lugares y caras de apoyo con la forma real del bloque, y se queda con el hueco más bajo
    let best = null;
    for (const turns of flat ? [0] : [fewest, fewest + 1]) {
      const foot = footprint(it.points, axis, turns * 90 * RAD);
      const limit = [Math.max(0, 22 - foot.x), Math.max(0, 22 - foot.z)];
      for (let j = 0; j < 70; j++) {
        const reach = 3 + j * 0.3;
        const x = Math.round(clamp(it.from.x + d.x * it.out + (hash(j, it.h * 999, 1) - 0.5) * 2 * reach, -limit[0], limit[0]));
        const z = Math.round(clamp(it.from.z + d.z * it.out + (hash(j, it.h * 999, 2) - 0.5) * 2 * reach, -limit[1], limit[1]));
        let y = -Infinity;
        for (const f of foot.columns) y = Math.max(y, heights[cell(x + f.x, z + f.z)] - f.low);
        let gap = 0;
        for (const f of foot.columns) gap += y + f.low - heights[cell(x + f.x, z + f.z)];
        const score = y + foot.high + (gap / foot.columns.length) * 0.8 + Math.hypot(x - it.from.x, z - it.from.z) * 0.12;
        if (!best || score < best.score) best = { x, y, z, turns, foot, score };
      }
    }
    it.to = new THREE.Vector3(best.x, best.y, best.z);
    for (const f of best.foot.columns) { const i = cell(best.x + f.x, best.z + f.z); heights[i] = Math.max(heights[i], best.y + f.high); }
    const drop = it.from.y - it.to.y;
    it.v = Math.max(it.up, drop < 0 ? Math.sqrt(-2 * G * drop) + 4 : 0);
    it.air = Math.max(0.05, (it.v + Math.sqrt(it.v * it.v + 2 * G * drop)) / G);
    it.axis = axis;
    it.angle = best.turns * 90 * RAD;
    it.yaw = flat ? 0 : (it.h - 0.5) * 8 * RAD;
    it.end = it.t0 + it.air;
    it.hop = Math.min(1.6, it.air * 2.2);
    landings.push({ t: it.end, at: it.to.clone().setY(best.y + best.foot.low), size: it.half.x * it.half.y * it.half.z });
  }
  /** Centro y giro de una pieza en cada momento. */
  const track = (it) => (t) => {
    if (it.still || t < it.t0) {
      if (it.pre) return { p: vec(it.pre(t).p), q: it.pre(t).q ?? new THREE.Quaternion() };
      const a = 0.16 * ramp(t, 0.1, 0.7) * (it.still ? 1 - ramp(t, 1.2, 1.9) : 1);
      return { p: it.c.clone().add(new THREE.Vector3(Math.sin(t * 71 + it.h * 30) * a, 0, Math.cos(t * 63 + it.h * 50) * a)), q: new THREE.Quaternion() };
    }
    const s = Math.min(it.air, t - it.t0);
    const u = s / it.air;
    const p = it.from.clone().lerp(it.to, u).setY(it.from.y + it.v * s - 0.5 * G * s * s);
    if (t >= it.end) { const b = clamp((t - it.end) / 0.2); p.copy(it.to).y += 4 * b * (1 - b) * it.hop; }
    const q = new THREE.Quaternion().setFromAxisAngle(UP, it.yaw * u).multiply(new THREE.Quaternion().setFromAxisAngle(it.axis, it.angle * u)).multiply(it.turned.clone().slerp(new THREE.Quaternion(), u));
    return { p, q };
  };
  const show = (name) => scaleTrack(name, [0, D], [1, 1]);
  const attach = (item, motion, c) => k.bake(item.name, D, (t) => { const m = motion(t); return { p: item.p0.clone().sub(c).applyQuaternion(m.q).add(m.p).toArray(), q: m.q.clone().multiply(item.q0) }; }, FPS);
  const tracks = [];
  for (const o of ruins.children) tracks.push(show(o.name));
  for (const it of all) tracks.push(...attach(it, track(it), it.c));
  // La luz de un farol o el fuego de una antorcha acompañan al bloque que los sostiene
  for (const r of riders) {
    const host = all.filter((v) => v.chunk).reduce((a, b) => (b.c.distanceTo(r.c) - b.half.length() * 0.4 < a.c.distanceTo(r.c) - a.half.length() * 0.4 ? b : a));
    const fire = flames.has(r.name);
    if (!own.has(`${r.name}.scale`)) {
      if (fire) hide(r.name, style.off?.[r.name] ?? (host.still ? 1.2 : host.end));
      else if (Math.max(r.half.x, r.half.y) > 3) hide(r.name, Math.max(0.3, host.t0));
    }
    if (!style.off?.[r.name]) tracks.push(...attach(r, track(host), host.c));
  }
  for (const f of fires) tracks.push(...f(D));
  tracks.push(...(style.extra?.(k) ?? []));

  // --- Los constructores miran arriba, levantan los brazos y se van en un haz de luz ---
  const warp = makeGlowMaterial(`Mat_${id}Warp`, glow[0], glow[1], 1.5);
  crew.forEach((w, n) => {
    const s = pose.get(root.getObjectByName(w.id));
    const yaw = 2 * Math.atan2(s.q.y, s.q.w) / RAD;
    const stand = { x: s.p.x, y: s.p.y, z: s.p.z, yaw, swing: 0 };
    const act = w.act(D, [{ t: 0, ...stand }, { t: 0.14, ...stand, crouch: 1.4, torso: 12 }, { t: 0.36, ...stand, crouch: 0, torso: -10, head: -16, armL: -158, armR: -158, armLZ: -14, armRZ: 14 }, { t: 0.6, ...stand, torso: -10, head: -22, armL: -172, armR: -172, armLZ: -6, armRZ: 6 }, { t: D, ...stand, torso: -10, head: -22, armL: -172, armR: -172 }]);
    tracks.push(...act.tracks());
    hide(w.id, CREW_OUT);
    for (const i of many(8)) {
      const name = `Warp_${n}_${i}`;
      const m = new VoxelGrid().set(0, 0, 0, 0).buildMesh(name, warp, V, [0.5, 0.5, 0.5], 1);
      m.scale.setScalar(OFF);
      ruins.add(m);
      tracks.push(...k.bake(name, D, (t) => { const u = clamp((t - 0.28 - i * 0.03) / 0.5); const a = i * 0.785 + u * 4; return { p: [s.p.x + Math.cos(a) * 3, s.p.y + u * 22, s.p.z + Math.sin(a) * 3], s: u > 0 && u < 1 ? 0.6 * Math.min(1, u * 9, (1 - u) * 9) : OFF }; }, FPS));
    }
  });

  // --- Polvo donde pegan los bloques más grandes ---
  const hits = landings.sort((a, b) => b.size - a.size).slice(0, 9);
  for (const i of many(27)) {
    const hit = hits[i % hits.length];
    const name = `Dust_${i}`;
    const m = new VoxelGrid().set(0, 0, 0, smoke).buildMesh(name, palette, V, [0.5, 0.5, 0.5], k.colorCount);
    m.scale.setScalar(OFF);
    ruins.add(m);
    const a = i * 2.4;
    const far = 4 + (i % 4) * 2.2;
    tracks.push(...k.bake(name, D, (t) => { const u = clamp((t - hit.t) / Math.min(0.95, D - hit.t)); const r = far * (1 - (1 - u) ** 3); return { p: [hit.at.x + Math.cos(a) * r, hit.at.y + 1 + u * (4 + (i % 3) * 2), hit.at.z + Math.sin(a) * r], r: [u * 160, a * 40, u * 90], s: u > 0 && u < 1 ? 2.3 * Math.min(1, u * 7) * (1 - u) ** 0.5 + OFF : OFF }; }, FPS));
  }
  ruins.traverse((o) => { o.castShadow = o.receiveShadow = Boolean(o.isMesh); });

  // Lo que nadie nombró se queda como en Idle
  for (const [, list] of own) { const at = tracks.findIndex((t) => t.name === list[0].name); if (at >= 0) tracks.splice(at, 1); tracks.push(...list); }
  const named = new Set(tracks.map((t) => t.name));
  for (const t of idle.tracks) {
    if (named.has(t.name)) continue;
    const size = t.getValueSize();
    const first = [...t.values.slice(0, size)];
    tracks.push(new t.constructor(t.name, [0, D], [...first, ...first]));
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(root);
  built.animations.push(new THREE.AnimationClip('Destroy', D, tracks));
  built.ruin = { chunks: chunks.length, loose: loose.length, end: Math.max(...landings.map((l) => l.t)) };
  return built;
}
