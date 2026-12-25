// Niebla de guerra voxel. Una InstancedMesh con una pieza por celda (como FogOfWarSystem en Unity) y un mapa
// chico (un texel por celda) que le dice al shader qué está despejado, dónde hay recompensa y qué celda se apunta.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const COLS = 8; // columnas de niebla por lado de celda
const CLEAR_TIME = 1.15;
const SWEEP_SPEED = 26; // m/s con que el cambio de mundo recorre la niebla
const MAX_PULSES = 4;

export const FOG_REWARDS = {
  freeCopy: { name: 'Free copy', color: 0xffd45c, art: ['.#####.', '.#...#.', 'ooooo#.', 'o+++o#.', 'o+++o#.', 'o+++o..', 'ooooo..'] },
  barSurge: { name: 'Bar surge', color: 0xffd45c, art: ['...##..', '..##...', '.##....', '.#####.', '...##..', '..##...', '..#....'] },
  modifier: { name: 'Extra modifier pick', color: 0xffd45c, art: ['...#...', '..#+#..', '.#+++#.', '#+++++#', '.#+++#.', '..#+#..', '...#...'] },
};
const CURSED = 0xff3b47;

const NOISE = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uGrid;   // celdas en x, z
  uniform float uCell;
  uniform float uTime;
  uniform vec3 uWorld;  // desde, hacia (0 Mortal, 1 Shadow), radio del barrido
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
  }
  vec4 mapAt(vec2 xz) { return texture2D(uMap, (xz / uCell + uGrid * 0.5) / uGrid); }
  float worldAt(vec2 xz) { return mix(uWorld.y, uWorld.x, smoothstep(uWorld.z - 2.5, uWorld.z, length(xz))); }
  /** 0 en el centro, 1 en el límite de la niebla: ahí se funde con el fondo. */
  float farAt(vec2 xz) { vec2 q = abs(xz) / (uGrid * uCell * 0.5); return smoothstep(0.62, 0.98, length(pow(q, vec2(3.0)))); }
`;

const FOG_VERT = /* glsl */ `
  attribute vec2 aCol;
  uniform vec4 uPulse[${MAX_PULSES}]; // x, z, edad, fuerza
  uniform float uVeil; // 0 = niebla sólida; 1, 2 = velos translúcidos por encima
  varying float vTop, vRise, vHash, vWorld, vFar, vSide;
  varying vec3 vGlow; // recompensa, maldita, destello al despejar
  varying vec2 vUv2;
  varying float vMist;
  ${NOISE}
  void main() {
    vec2 cell = instanceMatrix[3].xz;
    vec2 col = cell + aCol;
    vec4 own = mapAt(cell);   // esta celda
    vec4 soft = mapAt(col);   // mezclado con las vecinas
    float rnd = hash(floor(col * 4.0) + 71.0);

    // Nubes grandes que se desplazan con el viento + bucles chicos, en escalones de voxel con paso suave
    vec2 wind = uTime * vec2(0.16, 0.07);
    float big = vnoise(col * 0.33 + wind) * 0.68 + vnoise(col * 0.85 + wind * 1.7 + 9.0) * 0.32;
    float curl = vnoise(col * 1.9 - uTime * vec2(0.12, 0.2));
    big = smoothstep(0.24, 0.92, big);
    float h = 0.2 + 1.35 * big * big + 0.34 * curl * big + 0.08 * rnd;

    for (int i = 0; i < ${MAX_PULSES}; i++) {
      float ring = length(col - uPulse[i].xy) - uPulse[i].z * 7.5;
      h += uPulse[i].w * exp(-ring * ring * 1.6 - uPulse[i].z * 2.4);
    }

    // Recompensa: la niebla gira alrededor de un claro. Maldita: el borde se eriza
    float r = length(aCol) / (uCell * 0.5);
    float hollow = smoothstep(0.95, 0.45, r);
    float zone = max(own.g, own.b);
    float arms = 0.5 + 0.5 * sin(atan(aCol.y, aCol.x) * 3.0 + r * 4.0 - uTime * 2.4);
    h = mix(h, mix(0.55 + 0.45 * arms, 0.16 + 0.12 * arms, hollow), zone * 0.92);
    h += own.b * (1.0 - hollow) * step(0.6, rnd) * (0.45 + 0.3 * sin(uTime * 3.4 + rnd * 40.0));
    h *= 1.0 - 0.6 * own.a;

    // Borde con lo despejado: baja en escalera y queda dentado
    float open = soft.r * (1.0 - own.r);
    h *= 1.0 - 0.78 * smoothstep(0.04, 0.46, open);
    float keep = step(open, 0.36 + 0.13 * rnd);

    float far = farAt(col);
    h *= 1.0 - 0.65 * far;
    float s = h * 8.0;
    h = (floor(s) + smoothstep(0.55, 1.0, fract(s))) / 8.0;

    // Despejar: el hueco se abre desde el centro y empuja los cubos hacia afuera
    float start = r * 0.42 + rnd * 0.26;
    float k = clamp((own.r * 1.16 - start) / 0.3, 0.0, 1.0);
    float swell = sin(min(1.0, own.r * 2.2) * 3.14159) * (1.0 - k);
    h *= 1.0 + 0.5 * swell;
    vec2 away = normalize(aCol + 0.001);
    float size = keep * (1.0 - k * k);
    vec3 p = position;
    p.xz *= size;
    p.y = p.y * (h + uVeil * (0.13 + 0.12 * curl)) * size + k * (0.55 + rnd * 0.5) * (1.0 - k * 0.4);
    p.xz += aCol + away * k * (0.5 + rnd * 0.7);

    vTop = step(0.5, normal.y);
    vSide = abs(normal.x);
    vRise = position.y * clamp(h / 1.5, 0.0, 1.0);
    vHash = rnd;
    vFar = far;
    vWorld = worldAt(col);
    float core = mix(0.72, 1.0, hollow);
    vGlow = vec3(max(own.g * core, soft.g * 0.55), max(own.b * core, soft.b * 0.55), max(smoothstep(0.0, 0.35, k) * 0.9, swell * 0.45));
    vUv2 = uv;
    vMist = smoothstep(0.25, 0.85, vnoise(col * 0.55 + wind * (2.0 + uVeil) + uVeil * 17.0)) * (1.0 - zone * 0.8) * (1.0 - k) * (1.0 - far);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p + instanceMatrix[3].xyz, 1.0);
  }
`;

const FOG_FRAG = /* glsl */ `
  uniform vec3 uMortal[4];
  uniform vec3 uShadow[4];
  uniform vec3 uBack;
  uniform vec3 uGold;
  uniform vec3 uCurse;
  uniform float uTime;
  varying float vTop, vRise, vHash, vWorld, vFar, vSide;
  varying vec3 vGlow;
  varying vec2 vUv2;
  varying float vMist;
  uniform float uVeil;
  uniform float uFlash;
  vec3 ramp(vec3 c[4], float t) {
    vec3 a = mix(c[0], c[1], smoothstep(0.0, 0.3, t));
    a = mix(a, c[2], smoothstep(0.3, 0.6, t));
    return mix(a, c[3], smoothstep(0.6, 0.95, t));
  }
  void main() {
    if (uVeil > 0.5 && vMist < 0.02) discard;
    float t = floor(vRise * 9.0 + 0.5) / 9.0 + (vHash - 0.5) * 0.1;
    vec3 col = mix(ramp(uMortal, t), ramp(uShadow, t), vWorld);
    col *= vTop > 0.5 ? 1.0 : mix(0.9, 0.8, vSide);
    // Filo claro de cada cubo, arriba
    vec2 e = step(vec2(0.1), vUv2) * step(vUv2, vec2(0.9));
    col *= vTop > 0.5 ? mix(1.07, 1.0, e.x * e.y) : 1.0;

    float beat = 0.82 + 0.18 * sin(uTime * 2.0);
    col = mix(col, uGold * (0.7 + 0.5 * vRise + 0.25 * vTop), clamp(vGlow.x * beat, 0.0, 0.85));
    float angry = 0.75 + 0.25 * sin(uTime * 4.2 + vHash * 6.0);
    col = mix(col, uCurse * (0.55 + 0.6 * vRise + 0.2 * vTop), clamp(vGlow.y * angry, 0.0, 0.85));
    vec3 flash = mix(vec3(0.78, 0.95, 1.0), vec3(1.0, 0.72, 0.84), vWorld);
    col = mix(col, flash * 1.25, clamp(vGlow.z * uFlash, 0.0, 1.0));

    col = mix(col, uBack, vFar);
    if (uVeil > 0.5) col = mix(col, mix(uMortal[3], uShadow[3], vWorld), 0.45);
    gl_FragColor = vec4(col, uVeil > 0.5 ? vMist * 0.42 : 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Jirones: placas translúcidas que cruzan por arriba y se deshacen sobre lo despejado
const WISP_VERT = /* glsl */ `
  attribute vec4 aWisp; // x, z, alto, tamaño
  varying float vA, vWorld;
  ${NOISE}
  void main() {
    vec2 size = uGrid * uCell;
    vec2 xz = mod(aWisp.xy + uTime * vec2(0.42, 0.18) + size * 0.5, size) - size * 0.5;
    vec4 m = mapAt(xz);
    float gone = max(smoothstep(0.02, 0.4, m.r), max(max(m.g, m.b), m.a));
    float breathe = 0.7 + 0.3 * sin(uTime * 0.6 + aWisp.z * 30.0);
    float s = aWisp.w * breathe * (1.0 - gone);
    vA = (1.0 - gone) * (1.0 - farAt(xz)) * 0.34;
    vWorld = worldAt(xz);
    vec3 p = position * vec3(s, 0.1 * step(0.02, s), s * 0.55);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p + vec3(xz.x, aWisp.z + 0.06 * sin(uTime * 0.8 + aWisp.x), xz.y), 1.0);
  }
`;
const WISP_FRAG = /* glsl */ `
  uniform vec3 uMortal[4];
  uniform vec3 uShadow[4];
  varying float vA, vWorld;
  void main() {
    if (vA < 0.01) discard;
    gl_FragColor = vec4(mix(uMortal[3], uShadow[3], vWorld), vA);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const palette = (list) => list.map((c) => new THREE.Color(c));

function columnGeometry(cell, onlyTop = false) {
  const w = cell / COLS;
  const parts = [];
  for (let x = 0; x < COLS; x++) {
    for (let z = 0; z < COLS; z++) {
      const g = new THREE.BoxGeometry(w, 1, w).translate(0, 0.5, 0);
      // Caras del BoxGeometry: +x -x +y -y +z -z. La de abajo nunca se ve
      const idx = [...g.index.array];
      idx.splice(18, 6);
      g.setIndex(onlyTop ? idx.slice(12, 18) : idx);
      const col = [(x + 0.5) * w - cell / 2, (z + 0.5) * w - cell / 2];
      g.setAttribute('aCol', new THREE.Float32BufferAttribute(Array.from({ length: 24 }, () => col).flat(), 2));
      parts.push(g);
    }
  }
  return mergeGeometries(parts);
}

/** Ícono voxel de la recompensa, a partir de un dibujo de 7x7. */
function buildItem(reward, cursed) {
  const base = new THREE.Color(cursed ? CURSED : reward.color);
  const tones = { '#': base, o: base.clone().offsetHSL(0, 0, 0.12), '+': base.clone().lerp(new THREE.Color(0xffffff), 0.7) };
  const px = [];
  reward.art.forEach((row, y) => [...row].forEach((c, x) => c !== '.' && px.push([x - 3, 3 - y, c])));
  const S = 0.12;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(S, S, S * 1.6), new THREE.MeshBasicMaterial({ toneMapped: false }), px.length);
  const m = new THREE.Matrix4();
  px.forEach(([x, y, c], i) => {
    mesh.setMatrixAt(i, m.makeTranslation(x * S, y * S, c === '+' ? -S * 0.2 : 0));
    mesh.setColorAt(i, tones[c]);
  });
  return mesh;
}

export function createFogOfWar({ parent, cellSize, halfX, halfZ, cleared, y = -0.2 }) {
  const NX = halfX * 2 + 1;
  const NZ = halfZ * 2 + 1;
  const root = new THREE.Group();
  root.name = 'FogOfWar';
  parent.add(root);

  const key = (gx, gz) => `${gx},${gz}`;
  const start = new Set(cleared.map(([gx, gz]) => key(gx, gz)));
  const data = new Uint8Array(NX * NZ * 4);
  const map = new THREE.DataTexture(data, NX, NZ);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  const cells = new Map(); // { gx, gz, i, clear, clearing, reward }
  const pulses = Array.from({ length: MAX_PULSES }, () => new THREE.Vector4(0, 0, 99, 0));
  let nextPulse = 0;
  let hovered = null;
  let world = 0;

  const uniforms = {
    uMap: { value: map },
    uGrid: { value: new THREE.Vector2(NX, NZ) },
    uCell: { value: cellSize },
    uTime: { value: 0 },
    uWorld: { value: new THREE.Vector3(0, 0, 999) },
    uPulse: { value: pulses },
    uMortal: { value: palette(['#26323f', '#4d6070', '#8496a3', '#bccad2']) },
    uShadow: { value: palette(['#271c30', '#523f5c', '#8d7590', '#c9b2c8']) },
    uGold: { value: new THREE.Color(0xffc23d) },
    uCurse: { value: new THREE.Color(0xff2f3d) },
    uBack: { value: new THREE.Color() },
    uFlash: { value: 1 }, // destello al despejar
  };

  const spots = [];
  for (let gz = -halfZ; gz <= halfZ; gz++) {
    for (let gx = -halfX; gx <= halfX; gx++) {
      const c = { gx, gz, i: ((gz + halfZ) * NX + gx + halfX) * 4, clear: start.has(key(gx, gz)) ? 1 : 0, clearing: false, hover: 0, reward: null };
      cells.set(key(gx, gz), c);
      if (!c.clear) spots.push(c);
    }
  }
  const at = (gx, gz) => cells.get(key(gx, gz));

  const fog = new THREE.InstancedMesh(
    columnGeometry(cellSize),
    new THREE.ShaderMaterial({ uniforms: { ...uniforms, uVeil: { value: 0 } }, vertexShader: FOG_VERT, fragmentShader: FOG_FRAG }),
    spots.length
  );
  const m4 = new THREE.Matrix4();
  spots.forEach((c, i) => fog.setMatrixAt(i, m4.makeTranslation(c.gx * cellSize, y, c.gz * cellSize)));
  fog.frustumCulled = false;
  root.add(fog);
  const veilGeo = columnGeometry(cellSize, true);
  for (const level of [1, 2]) {
    const veil = new THREE.InstancedMesh(
      veilGeo,
      new THREE.ShaderMaterial({ uniforms: { ...uniforms, uVeil: { value: level } }, vertexShader: FOG_VERT, fragmentShader: FOG_FRAG, transparent: true, depthWrite: false }),
      spots.length
    );
    veil.instanceMatrix = fog.instanceMatrix;
    veil.frustumCulled = false;
    veil.renderOrder = level;
    root.add(veil);
  }

  // Jirones agrupados de a cinco para que se lean como nubes y no como placas sueltas
  const wisps = new THREE.InstancedBufferGeometry().copy(new THREE.BoxGeometry(1, 1, 1));
  const seeds = [];
  for (let n = 0; n < 34; n++) {
    const cx = Math.random() * NX * cellSize;
    const cz = Math.random() * NZ * cellSize;
    const h = 1.0 + Math.random() * 0.7;
    for (let k = 0; k < 5; k++) seeds.push(cx + (Math.random() - 0.5) * 2.2, cz + (Math.random() - 0.5) * 1.1, h + k * 0.07, 0.6 + Math.random() * 1.1);
  }
  wisps.setAttribute('aWisp', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 4));
  const wispMesh = new THREE.Mesh(
    wisps,
    new THREE.ShaderMaterial({ uniforms, vertexShader: WISP_VERT, fragmentShader: WISP_FRAG, transparent: true, depthWrite: false })
  );
  wispMesh.frustumCulled = false;
  wispMesh.position.y = y;
  root.add(wispMesh);

  // Cubos sueltos: jirones que salen volando al despejar, chispas de las zonas y estallido al reclamar
  const BITS = 220;
  const bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), BITS);
  bits.frustumCulled = false;
  root.add(bits);
  const live = Array.from({ length: BITS }, () => ({ life: 0, max: 1, pos: new THREE.Vector3(), vel: new THREE.Vector3(), size: 0, drag: 0, lift: 0 }));
  let nextBit = 0;
  const tint = new THREE.Color();
  for (let i = 0; i < BITS; i++) {
    bits.setMatrixAt(i, m4.makeScale(0, 0, 0));
    bits.setColorAt(i, tint);
  }
  function emit(color, pos, vel, size, life, drag = 1.6, lift = 0) {
    const i = nextBit++ % BITS;
    const b = live[i];
    b.pos.copy(pos);
    b.vel.copy(vel);
    Object.assign(b, { life, max: life, size, drag, lift });
    bits.setColorAt(i, tint.set(color));
    bits.instanceColor.needsUpdate = true;
  }
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const rand = (a, b) => a + Math.random() * (b - a);

  function pulse(gx, gz, strength) {
    pulses[nextPulse++ % MAX_PULSES].set(gx * cellSize, gz * cellSize, 0, strength);
  }

  function writeCell(c) {
    data[c.i] = c.clear * 255;
    data[c.i + 1] = c.reward && !c.reward.cursed ? c.reward.k * 255 : 0;
    data[c.i + 2] = c.reward?.cursed ? c.reward.k * 255 : 0;
    data[c.i + 3] = c.hover * 255;
    map.needsUpdate = true;
  }

  const beamGeo = new THREE.BoxGeometry(0.5, 1, 0.5).translate(0, 0.5, 0);
  const fading = []; // recompensas reclamadas que todavía se están yendo

  function addReward(gx, gz, type, cursed = false) {
    const c = at(gx, gz);
    if (!c || c.clear || c.clearing || c.reward) return false;
    const group = new THREE.Group();
    const item = buildItem(FOG_REWARDS[type], cursed);
    const beam = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({ color: cursed ? CURSED : 0xffcf5a, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    group.add(item, beam);
    group.position.set(gx * cellSize, y, gz * cellSize);
    root.add(group);
    c.reward = { type, cursed, k: 0, group, item, beam, next: 0, claimed: 0 };
    pulse(gx, gz, 0.5);
    return true;
  }

  function dropReward(r) {
    root.remove(r.group);
    r.item.geometry.dispose();
    r.item.material.dispose();
    r.item.dispose();
    r.beam.material.dispose();
  }

  /** Despeja una celda. Devuelve la recompensa que había ({ type, cursed }) o null. */
  function reveal(gx, gz) {
    const c = at(gx, gz);
    if (!c || c.clear || c.clearing) return null;
    c.clearing = true;
    const x = gx * cellSize;
    const z = gz * cellSize;
    const colors = world ? uniforms.uShadow.value : uniforms.uMortal.value;
    pulse(gx, gz, 0.95);
    for (let i = 0; i < 34; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = rand(0.3, 1);
      emit(colors[2 + (i % 2)], v1.set(x + Math.cos(a) * r, y + rand(0.3, 1), z + Math.sin(a) * r),
        v2.set(Math.cos(a) * rand(1.4, 3.4), rand(0.5, 1.9), Math.sin(a) * rand(1.4, 3.4)), rand(0.09, 0.24), rand(0.7, 1.3), 2.2);
    }
    const r = c.reward;
    if (!r) return null;
    c.reward = null;
    r.claimed = 0.0001;
    fading.push(r);
    const color = r.cursed ? CURSED : FOG_REWARDS[r.type].color;
    for (let i = 0; i < 42; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = rand(1.2, 4);
      emit(i % 4 ? color : 0xffffff, v1.set(x, y + 1.5, z), v2.set(Math.cos(a) * s, rand(1.5, 5), Math.sin(a) * s), rand(0.07, 0.17), rand(0.7, 1.4), 1.2, -6);
    }
    return { type: r.type, cursed: r.cursed };
  }

  function reset() {
    for (const c of cells.values()) {
      if (c.reward) dropReward(c.reward);
      Object.assign(c, { reward: null, clearing: false, clear: start.has(key(c.gx, c.gz)) ? 1 : 0, hover: 0 });
      writeCell(c);
    }
    fading.splice(0).forEach(dropReward);
    hovered = null;
  }

  function setWorld(isShadow, instant = false) {
    const to = isShadow ? 1 : 0;
    uniforms.uWorld.value.set(instant ? to : world, to, instant ? 999 : 0);
    world = to;
  }

  function update(dt) {
    uniforms.uTime.value += dt;
    uniforms.uWorld.value.z += dt * SWEEP_SPEED;
    for (const p of pulses) p.z += dt;

    for (const c of cells.values()) {
      const wantHover = c === hovered ? 1 : 0;
      if (!c.clearing && !c.reward && c.hover === wantHover) continue;
      c.hover += THREE.MathUtils.clamp(wantHover - c.hover, -dt * 6, dt * 6);
      if (c.clearing) {
        c.clear = Math.min(1, c.clear + dt / CLEAR_TIME);
        if (c.clear === 1) c.clearing = false;
      }
      const r = c.reward;
      if (r) {
        r.k = Math.min(1, r.k + dt * 1.6);
        const t = uniforms.uTime.value + c.gx;
        const grow = 1 + 0.3 * c.hover;
        r.item.position.y = 1.5 + Math.sin(t * 1.8) * 0.1;
        r.item.rotation.set(-0.35, Math.sin(t * (r.cursed ? 2.3 : 1.1)) * 0.6, 0); // se hamaca sin quedar nunca de canto
        r.item.scale.setScalar(r.k * grow);
        r.beam.scale.set(grow, 4.2 * r.k, grow);
        r.beam.material.opacity = (0.09 + 0.04 * Math.sin(t * 2)) * grow;
        r.next -= dt;
        if (r.next <= 0) {
          r.next = r.cursed ? 0.12 : 0.18;
          const a = Math.random() * Math.PI * 2;
          const d = rand(0.3, 0.85);
          emit(r.cursed ? CURSED : 0xffdf86, v1.set(c.gx * cellSize + Math.cos(a) * d, y + 0.35, c.gz * cellSize + Math.sin(a) * d),
            v2.set(-Math.sin(a) * 0.5, rand(0.6, 1.2), Math.cos(a) * 0.5), rand(0.05, 0.1), rand(1, 1.7), 0.3);
        }
      }
      writeCell(c);
    }

    // Reclamada: el ícono salta y se achica, y el haz se dispara y se afina
    for (let i = fading.length - 1; i >= 0; i--) {
      const r = fading[i];
      r.claimed += dt / 0.9;
      const k = Math.min(1, r.claimed);
      r.item.position.y = 1.5 + 1.9 * (1 - (1 - k) ** 3);
      r.item.rotation.y += dt * 12;
      r.item.scale.setScalar(1.35 * (1 - k ** 4) + 0.001);
      r.beam.scale.set(2.2 * (1 - k) + 0.001, 4.2 + 6 * Math.min(1, k * 3), 2.2 * (1 - k) + 0.001);
      r.beam.material.opacity = 0.6 * (1 - k);
      if (k < 1) continue;
      dropReward(r);
      fading.splice(i, 1);
    }

    let moved = false;
    for (let i = 0; i < BITS; i++) {
      const b = live[i];
      if (b.life <= 0) continue;
      moved = true;
      b.life -= dt;
      b.vel.multiplyScalar(Math.max(0, 1 - b.drag * dt));
      b.vel.y += b.lift * dt;
      b.pos.addScaledVector(b.vel, dt);
      const s = b.life > 0 ? b.size * Math.min(1, (b.life / b.max) * 1.8) : 0;
      m4.makeScale(s, s, s).setPosition(b.pos);
      bits.setMatrixAt(i, m4);
    }
    if (moved) bits.instanceMatrix.needsUpdate = true;
  }

  for (const c of cells.values()) writeCell(c);

  /** Pone la niebla en un instante exacto: clearAt(x, z) => 0 a 1. Para la intro, que se puede retroceder. */
  function seek(time, clearAt) {
    uniforms.uTime.value = time;
    for (const c of cells.values()) {
      c.clear = clearAt(c.gx * cellSize, c.gz * cellSize);
      writeCell(c);
    }
  }

  return {
    seek,
    colors: { mortal: uniforms.uMortal.value, shadow: uniforms.uShadow.value },
    root,
    update,
    reveal,
    reset,
    addReward,
    setWorld,
    setFlash: (power) => (uniforms.uFlash.value = power),
    setBackground: (color) => uniforms.uBack.value.copy(color),
    setHover: (cell) => (hovered = cell ? at(cell.gx, cell.gz) : null),
    isFogged: (gx, gz) => {
      const c = at(gx, gz);
      return Boolean(c && !c.clear && !c.clearing);
    },
    rewardAt: (gx, gz) => at(gx, gz)?.reward || null,
    cells,
  };
}
