// Armado corto de modelos con partes: nodos, mallas voxel y piezas con luz. Medidas en voxels normales.
import * as THREE from 'three';
import { makeGlowMaterial, positionTrack, rotationTrack, scaleTrack, addAbilityReleaseNode, enableShadows, makeAbilityReleaseTrack } from './animHelpers.js';
import { VoxelGrid, createVoxelPaletteMaterial } from './voxelBuilder.js';

/**
 * @param palette { hex: [...], kinds: '...' }
 * @returns node / mesh / lit para armar, y pos / rot / scl / clip para animar
 */
export function makeKit(id, V, palette, { roughness = 0.78, metalness = 0.14 } = {}) {
  const root = new THREE.Group();
  root.name = `${id}_Root`;
  const { material, colorCount } = createVoxelPaletteMaterial(`Mat_${id}Voxel`, palette.hex, { roughness, metalness, kinds: palette.kinds });
  const rest = {};
  const clips = [];
  const deg = THREE.MathUtils.radToDeg;
  const euler = new THREE.Euler();

  const kit = {
    root, V, rest, colorCount,
    node(name, parent, [x, y, z]) {
      const n = new THREE.Group();
      n.name = name;
      n.position.set(x * V, y * V, z * V);
      rest[name] = [x, y, z];
      (parent ?? root).add(n);
      return n;
    },
    /** draw(g) en voxels normales; relief(g) opcional, en resolución fina. El origen queda en el centro del voxel (0, 0, 0). */
    mesh(name, parent, draw, { pivot = [0.5, 0, 0.5], relief } = {}) {
      const g = new VoxelGrid();
      draw(g);
      const m = g.buildMesh(name, material, V, pivot, colorCount, relief ? { relief } : {});
      (parent ?? root).add(m);
      return m;
    },
    // Base oscura y emisión del color puro: con más fuerza el tono se lava a blanco
    glow: (name, color, emissive = color, power = 2) => makeGlowMaterial(`Mat_${id}${name}`, new THREE.Color(emissive).multiplyScalar(0.35), new THREE.Color(emissive).lerp(new THREE.Color(color), 0.3), power * 0.52),
    /**
     * Hace que un material de luz se encienda y se apague: la fuerza (0 a 1) es la posición x del nodo `Light_<name>`, que animan los clips.
     * cold: color apagado. fade: además se vuelve transparente. hold: no obedece al apagado general (`root.dim`).
     */
    dim(mat, name, { cold = 0x2b2830, fade = false, hold = false } = {}) {
      const light = root.getObjectByName(`Light_${name}`) ?? kit.node(`Light_${name}`, null, [0, 0, 0]);
      const full = { color: mat.color.clone(), power: mat.emissiveIntensity, opacity: mat.opacity };
      const off = new THREE.Color(cold);
      if (fade) Object.assign(mat, { transparent: true, depthWrite: false });
      mat.tune = () => {
        const p = Math.max(0, light.position.x * (hold ? 1 : root.dim ?? 1));
        mat.emissiveIntensity = full.power * p;
        mat.color.lerpColors(off, full.color, Math.min(1, p));
        if (fade) mat.opacity = full.opacity * Math.min(1, p);
      };
      return mat;
    },
    power: (name, times, values) => positionTrack(`Light_${name}`, times, values.map((v) => [v, 0, 0])),
    /** Pieza que emite luz. `size` es el lado de sus voxels respecto de V. */
    lit(name, parent, mat, draw, { pivot = [0.5, 0, 0.5], size = 1, at = [0, 0, 0] } = {}) {
      const g = new VoxelGrid();
      draw(g);
      const m = g.buildMesh(name, mat, V * size, pivot, 1);
      m.position.set(at[0] * V, at[1] * V, at[2] * V);
      if (mat.tune) m.onBeforeRender = mat.tune;
      rest[name] = at;
      (parent ?? root).add(m);
      return m;
    },
    /** Posiciones relativas al reposo del nodo, en voxels. */
    pos: (name, times, offsets) => positionTrack(name, times, offsets.map((o) => o.map((v, i) => (rest[name][i] + v) * V))),
    rot: rotationTrack,
    scl: scaleTrack,
    /**
     * Pistas muestreadas de una función del tiempo: fn(t) => { p, r, s, yaw }, con p en voxels respecto del padre y r en grados.
     * Sirve para lo que no se puede escribir a mano: recorridos, partículas, objetos que pasan de mano en mano.
     */
    bake(name, dur, fn, fps = 15) {
      const n = Math.max(1, Math.round(dur * fps));
      const times = steps(n, dur);
      const list = times.map((t) => fn(t));
      const tracks = [];
      if (list[0].p) tracks.push(positionTrack(name, times, list.map((o) => o.p.map((v) => Math.min(90, Math.max(-60, v)) * V)))); // las piezas escondidas no se van lejos
      // yaw: gira primero el objeto entero; r inclina en su propio marco
      const tilt = new THREE.Euler();
      const turned = ({ r, yaw }) => { tilt.set(...[r[0], yaw, r[2]].map(THREE.MathUtils.degToRad), 'YXZ').reorder('XYZ'); return [deg(tilt.x), deg(tilt.y), deg(tilt.z)]; };
      if (list[0].q) tracks.push(rotationTrack(name, times, list.map(({ q }) => { euler.setFromQuaternion(q); return [deg(euler.x), deg(euler.y), deg(euler.z)]; })));
      else if (list[0].r) tracks.push(rotationTrack(name, times, list.map((o) => (o.yaw === undefined ? o.r : turned(o)))));
      if (list[0].s !== undefined) tracks.push(scaleTrack(name, times, list.map((o) => o.s)));
      return tracks.map((t) => t.optimize());
    },
    clip(name, duration, tracks, release) {
      if (release) {
        addAbilityReleaseNode(root);
        tracks.push(makeAbilityReleaseTrack(release, duration));
      }
      clips.push(new THREE.AnimationClip(name, duration, tracks));
      return kit;
    },
    /**
     * Ciclo de caminata: fn(w) con w de 0 a 2π => { Nodo: [rx, ry, rz] | { p, r, s } }. p es relativo al reposo, en voxels.
     */
    gait(name, dur, fn) {
      const at = (t) => fn((t / dur) * Math.PI * 2);
      return kit.clip(name, dur, Object.keys(at(0)).flatMap((n) => kit.bake(n, dur, (t) => {
        const v = at(t)[n];
        const { p, r, s } = Array.isArray(v) ? { r: v } : v;
        return { p: p && p.map((c, i) => c + rest[n][i]), r, s };
      }, 30)));
    },
    /**
     * Acción con poses clave: [[t, { Nodo: [rx, ry, rz] | { p, r, s } }, 'hit'?], ...]. Un nodo que no se nombra sigue su camino hasta la próxima vez.
     * 'hit' cae acelerando. ride (0 a 1): cuánto acompañan las piernas al torso, para saltar, girar o caer enteros. home: pose de partida; con back, también de llegada.
     */
    act(name, dur, keys, { release, home = {}, back = Boolean(release) } = {}) {
      const lanes = {};
      const put = (t, pose, hit) => { for (const [n, v] of Object.entries(pose)) for (const [c, a] of Object.entries(n === 'ride' ? { v: [v] } : Array.isArray(v) ? { r: v } : v)) (lanes[`${n}|${c}`] ??= []).push({ t, hit, ...(typeof a === 'number' && c === 's' ? [a, a, a] : a) }); };
      for (const [t, pose, mode] of keys) put(t, pose, mode === 'hit');
      const start = (lane) => { const [n, c] = lane.split('|'); const v = home[n]; const own = Array.isArray(v) ? { r: v }[c] : v?.[c]; return own ?? (c === 's' ? [1, 1, 1] : [0, 0, 0]); };
      const read = {};
      for (const [lane, list] of Object.entries(lanes)) {
        const from = start(lane);
        if (list[0].t > 0) list.unshift({ t: 0, ...from });
        const end = list[list.length - 1];
        if (end.t < dur - 1e-6) list.push({ ...end, ...(back ? from : {}), t: dur, hit: false });
        const f = [0, 1, 2].map((c) => (list[0][c] === undefined ? null : curve(list, c)));
        read[lane] = (t) => { let i = 0; while (i < list.length - 2 && list[i + 1].t < t) i++; const u = Math.min(1, Math.max(0, (t - list[i].t) / (list[i + 1].t - list[i].t))); return f.map((g) => g?.(i, u)); };
      }
      const get = (n, c, t) => read[`${n}|${c}`]?.(t);
      const quatOf = (r) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r ?? [0, 0, 0]).map(THREE.MathUtils.degToRad)));
      const nodes = new Set(Object.keys(lanes).map((l) => l.split('|')[0]).filter((n) => n !== 'ride'));
      const legs = read['ride|v'] ? ['Leg_L', 'Leg_R'] : [];
      legs.forEach((n) => nodes.add(n));
      const tracks = [...nodes].flatMap((n) => kit.bake(n, dur, (t) => {
        const [p, r, s] = ['p', 'r', 's'].map((c) => get(n, c, t));
        if (!legs.includes(n)) return { p: p?.map((v, i) => v + rest[n][i]), r, s };
        // La pierna en el marco del torso: la cadera gira y se mueve con él
        const f = get('ride', 'v', t)[0];
        const qT = quatOf(get('Torso', 'r', t));
        const hip = new THREE.Vector3(...rest[n].map((v, i) => v - rest.Torso[i] + (p?.[i] ?? 0))).applyQuaternion(qT).add(new THREE.Vector3(...rest.Torso.map((v, i) => v + (get('Torso', 'p', t)?.[i] ?? 0))));
        const alone = new THREE.Vector3(...rest[n].map((v, i) => v + (p?.[i] ?? 0)));
        return { p: alone.lerp(hip, f).toArray(), q: quatOf(r).slerp(qT.multiply(quatOf(r)), f) };
      }, 30));
      return kit.clip(name, dur, tracks, release);
    },
    /** Suma los clips de otro generador (los de reposo y ataque de los bípedos). */
    adopt(list) { clips.push(...list); return kit; },
    /** Fuego que respira en todos los clips que no lo animan a propósito. */
    flicker(names, amp = 0.25) {
      for (const c of clips) names.forEach((n, j) => { if (!c.tracks.some((t) => t.name === `${n}.scale`)) c.tracks.push(scaleTrack(n, steps(8, c.duration), Array.from({ length: 9 }, (_, i) => [1, i % 8 ? 1 + Math.sin(i * 2.4 + j * 1.7) * amp : 1, 1]))); });
      return kit;
    },
    done(joints = []) {
      const order = ['Idle', 'Run', 'Walk', 'Attack', 'Ability', 'Split', 'Death'];
      if (clips.some((c) => c.name === 'Death')) clips.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
      if (joints.includes('Torso')) addAbilityReleaseNode(root); // los clips de bípedo lo animan
      enableShadows(root);
      return { group: root, animations: clips, joints };
    },
  };
  return kit;
}

/** Interpolación que pasa por todas las poses sin frenar en cada una y sin pasarse de largo. */
export function curve(keys, ch) {
  const n = keys.length;
  const v = keys.map((k) => k[ch]);
  const h = keys.slice(1).map((k, i) => Math.max(0.001, k.t - keys[i].t));
  const d = h.map((w, i) => (v[i + 1] - v[i]) / w);
  const m = v.map((_, i) => {
    if (i === 0 || i === n - 1 || keys[i].hit || d[i - 1] * d[i] <= 0) return 0;
    const [a, b] = [2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]];
    return (a + b) / (a / d[i - 1] + b / d[i]);
  });
  return (i, f) => {
    const k = keys[i + 1];
    if (k.lin) return v[i] + (v[i + 1] - v[i]) * f;
    if (k.hit) return v[i] + (v[i + 1] - v[i]) * f ** 2.4; // cae cada vez más rápido
    const [f2, f3] = [f * f, f * f * f];
    return v[i] * (2 * f3 - 3 * f2 + 1) + m[i] * h[i] * (f3 - 2 * f2 + f) + v[i + 1] * (3 * f2 - 2 * f3) + m[i + 1] * h[i] * (f3 - f2);
  };
}

/**
 * Un paso: el pie apoyado va de adelante hacia atrás y vuelve por el aire. w: fase; duty: parte del ciclo apoyado.
 * Devuelve [ángulo (negativo = adelante), altura].
 */
export const foot = (w, amp, lift, duty = 0.5) => {
  const f = (((w / (Math.PI * 2)) % 1) + 1) % 1;
  if (f < duty) return [amp * ((2 * f) / duty - 1), 0];
  const g = (f - duty) / (1 - duty);
  return [amp * (1 - 2 * g * g * (3 - 2 * g)), Math.sin(g * Math.PI) * lift];
};
/** Vaivén: n valores de seno repartidos en un ciclo, con desfase. */
export const wave = (n, amp, phase = 0) => Array.from({ length: n + 1 }, (_, i) => Math.sin((i / n) * Math.PI * 2 + phase) * amp);
export const steps = (n, dur) => Array.from({ length: n + 1 }, (_, i) => (i / n) * dur);
