// Tiles que se unen y sinergia con torretas. Prueba del estudio: todavía no se exporta a Unity.
//
// Todo sale de datos de la celda (qué lados conectan, cuántas hay juntas, qué hay al lado), nunca de su
// posición en el mapa: así en Unity alcanza con un juego fijo de piezas por efecto.
import * as THREE from 'three';
import { VoxelGrid } from '../enemies/voxelBuilder.js';
import { createToneTexture, hash } from '../enemies/voxelDetail.js';
import { enableShadows } from '../enemies/animHelpers.js';
import { buildTerrain, terrainMesh } from './tileTerrain.js';
import { TILE_COLORS as C, TILE_SOIL, TILE_THEMES, getTileMat } from './tilesVoxel.js';
import { TC, TURRET_PALETTE } from './turretsCore.js';
import { AROUND, SIDES } from '../synergyRules.js';

const FINE = 0.0625; // medio voxel
const TOP = 5; // y de la superficie, en resolución fina

export const ELEMENTS = {
  dps: { glow: 0xff7a1f, deep: 0xb81800, power: 2.1, speed: 2.2, trim: '#ff8a24', trim2: '#d93333' },
  slow: { glow: 0x7fe0ff, deep: 0x1b94e8, power: 1.2, speed: 1.1, trim: '#73ccff', trim2: '#dceeff' },
  stun: { glow: 0xf4f7ff, deep: 0xa9bcff, power: 2.2, speed: 7, trim: '#e8f0ff', trim2: '#b87836' },
  antiHeal: { glow: 0x9ae05c, deep: 0x4d9a20, power: 1.5, speed: 1.4, trim: '#7bc043', trim2: '#35591f' },
};

// ---------------------------------------------------------------------------
// Brillo que corre. 'flow' recorre el mapa de celda en celda; 'pull' va de los bordes hacia la torreta
// ---------------------------------------------------------------------------
export const flowTime = { value: 0 };
const glowCache = new Map();

const rgb = (hex) => new THREE.Color(hex).toArray().map((v) => v.toFixed(4)).join(', ');

export function flowMaterial(effect, mode = 'flow') {
  const key = effect + mode;
  if (glowCache.has(key)) return glowCache.get(key);
  const e = ELEMENTS[effect];
  const mat = new THREE.MeshStandardMaterial({ name: `Mat_Flow_${key}`, color: e.glow, emissive: e.deep, emissiveIntensity: e.power, roughness: 0.4 });
  mat.userData.shared = true;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFlow = flowTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFlow;')
      .replace('#include <project_vertex>', `#include <project_vertex>\nvFlow = ${mode === 'pull' ? 'position' : '(modelMatrix * vec4(transformed, 1.0)).xyz'};`);
    // En bloques y a escalones, como el resto del arte
    const way = mode === 'pull' ? 'max(abs(at.x), abs(at.y)) * 7.0' : 'dot(at, vec2(2.1, 1.3))';
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFlow;\nuniform float uFlow;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec2 at = floor(vFlow.xz * 8.0) / 8.0;
        float w = floor((0.5 + 0.5 * sin(${way} + uFlow * ${e.speed.toFixed(1)})) * 4.0) / 4.0;
        // Bloques más fríos y más calientes, para que no sea una mancha lisa
        float n = fract(sin(dot(floor(vFlow.xz * 5.333), vec2(12.99, 78.23))) * 43758.5);
        float heat = clamp(w * 0.75 + n * 0.45 - 0.1, 0.0, 1.0);
        diffuseColor.rgb = mix(vec3(${rgb(e.deep)}), vec3(${rgb(e.glow)}), heat);
        totalEmissiveRadiance = diffuseColor.rgb * (0.25 + ${e.power.toFixed(2)} * 0.55 * heat);`);
  };
  mat.customProgramCacheKey = () => key;
  glowCache.set(key, mat);
  return mat;
}

function addGlow(root, name, grid, effect, mode) {
  if (!grid.cells.size) return;
  const mesh = new THREE.Mesh(grid.buildGeometry(FINE), flowMaterial(effect, mode));
  mesh.name = name;
  root.add(mesh);
}

const clear = (g, x, z, from) => {
  for (let y = from; y <= TOP + 3; y++) g.clear(x, y, z);
};

// ---------------------------------------------------------------------------
// Camino con efecto
// ---------------------------------------------------------------------------
/** Medio ancho del cauce al llegar al vecino, y radio del centro, por tamaño del grupo. */
const HALF = [0, 5, 8.5];
const POOL = [6.5, 8, 11];
/** Hacia un choque el cauce mide siempre igual, así los dos elementos se encuentran aunque las zonas sean de distinto tamaño. */
const CLASH_HALF = 6;

/** Distancia al cauce: negativa adentro. En el borde de la celda no tiene ruido, así empalma con la de al lado. */
function channel(x, z, sides, tier, clash) {
  const px = x + 0.5;
  const pz = z + 0.5;
  const wobble = (hash(x >> 1, 41, z >> 1) - 0.5) * 3;
  let d = Math.hypot(px, pz) - POOL[tier] + wobble;
  for (const [key, [sx, sz]] of Object.entries(SIDES)) {
    if (!sides[key]) continue;
    const along = px * sx + pz * sz;
    if (along < 0) continue;
    const across = Math.abs(sx ? pz : px);
    d = Math.min(d, across - (clash[key] ? CLASH_HALF : HALF[tier]) + wobble * Math.max(0, 1 - along / 11));
  }
  return d;
}

/**
 * @param sides { N, S, E, W } vecinos con el mismo efecto
 * @param tier ver tierOf
 * @param clash { N, S, E, W } lados donde choca con otro elemento (ver CLASHES)
 */
export function buildEffectCell(effect, same, tier, clash = {}) {
  const sides = Object.fromEntries(Object.keys(SIDES).map((k) => [k, Boolean(same[k] || clash[k])]));
  const root = new THREE.Group();
  root.name = `Cell_${effect}`;
  const { material, colorCount } = getTileMat();
  const e = effect;
  const dist = (x, z) => channel(x, z, sides, tier, clash);
  const lines = e === 'stun';

  const g = buildTerrain({
    road: () => true,
    theme: TILE_THEMES[e],
    soil: TILE_SOIL,
    paint: (x, z) => {
      const d = dist(x, z);
      if (e === 'slow') return d < 0 ? C.ICE_L : d < 1.6 ? C.SNOW : undefined;
      if (e === 'stun') return d < 0 ? C.OBS : d < 1.4 ? C.COPPER : undefined;
      if (e === 'antiHeal') return d < 1.6 ? C.TOXIC_D : undefined;
      return d < 1.8 ? C.OBS : undefined;
    },
  });

  // El cauce va hundido un voxel fino y brilla en el fondo
  const glow = new VoxelGrid(true);
  for (let x = -16; x <= 15; x++) {
    for (let z = -16; z <= 15; z++) {
      const d = dist(x, z);
      if (d >= 0) continue;
      const lump = hash(x >> 2, 43, z >> 2);
      if (lines) {
        if (rail(x, z, sides, tier)) {
          clear(g, x, z, TOP - 1);
          glow.set(x, TOP - 1, z, 0);
        }
      } else if (e === 'slow') {
        // Placas grandes trabadas, con la junta encendida. A algunas les falta un lado, así no parece un piso de ladrillos
        const row = Math.floor((z + 16) / 8);
        const col = Math.floor((x + 16 + (row % 2) * 6) / 11);
        const across = (z + 16) % 8 === 7 && hash(col, 44, row) > 0.3;
        const down = (x + 16 + (row % 2) * 6) % 11 === 10 && hash(col, 45, row) > 0.25;
        if ((across || down) && d < -1.5) {
          clear(g, x, z, TOP - 1);
          glow.set(x, TOP - 1, z, 0);
        }
      } else if (d < -3 && lump > 0.9 && tier > 0) {
        g.set(x, TOP, z, e === 'dps' ? C.ROCK : C.TOXIC_D); // costra que flota
      } else {
        clear(g, x, z, TOP - 1);
        glow.set(x, TOP - 1, z, 0);
      }
    }
  }
  edges(g, e, sides, tier);
  root.add(g.buildMesh('EffectCellMesh', material, FINE * 2, [0, 0, 0], colorCount, terrainMesh([C.ROAD_L, C.ROAD_M])));
  addGlow(root, 'Channel', glow, e, 'flow');
  root.userData.motes = motes(root, e, sides, tier);
  enableShadows(root);
  root.getObjectByName('Channel').castShadow = false;
  return root;
}

/** Rieles eléctricos: una línea por brazo, y desde 4 celdas dos más a los costados. */
function rail(x, z, sides, tier) {
  const px = x + 0.5;
  const pz = z + 0.5;
  const r = Math.max(Math.abs(px), Math.abs(pz));
  if (r > 3 && r < 5) return true; // plaqueta del centro
  if (r <= 3) return r < 1;
  for (const [key, [sx, sz]] of Object.entries(SIDES)) {
    if (!sides[key] || px * sx + pz * sz < 4) continue;
    const across = Math.abs(sx ? pz : px);
    if (across < 1 || (tier === 2 && across > 5 && across < 7)) return true;
  }
  return false;
}

/** Adornos del borde: solo donde el grupo termina. Entre celdas unidas no queda nada que las separe. */
function edges(g, effect, sides, tier) {
  const tall = [0, 1, 3][tier];
  for (const [sx, nx] of [[-1, 'W'], [1, 'E']]) {
    for (const [sz, nz] of [[-1, 'N'], [1, 'S']]) {
      if (sides[nx] || sides[nz]) continue;
      corner(g, effect, sx, sz, tall);
    }
  }
  // Lados largos: una hilera baja que deja libre el paso del medio
  for (const [key, [sx, sz]] of Object.entries(SIDES)) {
    if (sides[key] || tier === 0) continue;
    for (let t = -15; t <= 14; t++) {
      if (Math.abs(t + 0.5) < 8) continue;
      const h = hash(t >> 1, key.charCodeAt(0), 47);
      if (h < 0.42) continue;
      const deep = effect === 'slow' ? 2 : 1;
      for (let i = 0; i < deep; i++) {
        const o = (sx || sz) > 0 ? 14 - i : -15 + i;
        const [x, z] = sx ? [o, t] : [t, o];
        const up = 1 + Math.round((h - 0.42) * 2.4 * (tall + 0.6)) - i;
        const [a, b] = { dps: [C.OBS, C.EMBER], slow: [C.SNOW, C.ICE_L], stun: [C.COPPER, C.STUN], antiHeal: [C.TOXIC_D, C.TOXIC] }[effect];
        if (up > 0) g.fillBox(x, TOP + 1, z, x, TOP + up, z, a);
        if (up > 2 && i === 0) g.set(x, TOP + up, z, b);
      }
    }
  }
}

function corner(g, effect, sx, sz, tall) {
  const at = (i, j, y0, y1, c) => {
    const x = sx > 0 ? 14 - i : -15 + i;
    const z = sz > 0 ? 14 - j : -15 + j;
    g.fillBox(x, TOP + y0, z, x, TOP + y1, z, c);
  };
  const box = (i0, j0, i1, j1, y0, y1, c) => {
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) at(i, j, y0, y1, c);
  };
  if (effect === 'dps') {
    // Chimenea volcánica
    box(0, 0, 3, 3, 1, 2 + tall, C.OBS);
    box(1, 1, 2, 2, 3 + tall, 3 + tall, C.LAVA);
    at(0, 0, 3 + tall, 4 + tall, C.OBS);
    at(3, 1, 3 + tall, 3 + tall, C.OBS);
    at(4, 1, 1, 1 + tall, C.ROCK);
  } else if (effect === 'slow') {
    // Racimo de cristales
    box(0, 0, 2, 2, 1, 4 + tall * 2, C.ICE_D);
    box(1, 1, 1, 1, 5 + tall * 2, 6 + tall * 2, C.ICE_L);
    box(3, 0, 4, 1, 1, 2 + tall, C.ICE_L);
    box(0, 3, 1, 4, 1, 3 + tall, C.ICE_L);
    at(3, 3, 1, 1, C.SNOW);
  } else if (effect === 'stun') {
    // Bobina
    box(0, 0, 3, 3, 1, 1, C.OBS);
    box(1, 1, 2, 2, 2, 6 + tall * 2, C.COPPER);
    box(0, 0, 3, 3, 4 + tall, 4 + tall, C.OBS);
    box(1, 1, 2, 2, 7 + tall * 2, 8 + tall * 2, C.STUN);
  } else {
    // Espinas torcidas
    box(0, 0, 1, 1, 1, 3 + tall * 2, C.TOXIC_D);
    box(1, 1, 2, 2, 3 + tall, 5 + tall * 2, C.TOXIC_D);
    at(2, 2, 6 + tall * 2, 7 + tall * 2, C.TOXIC);
    box(3, 0, 3, 0, 1, 3 + tall, C.TOXIC_D);
    at(0, 3, 1, 2 + tall, C.TOXIC_D);
  }
}

// ---------------------------------------------------------------------------
// Partículas: cubos que suben, caen o saltan. Más y más grandes cuando el grupo crece
// ---------------------------------------------------------------------------
const moteGeo = new THREE.BoxGeometry(1, 1, 1);
const moteMats = {};
const moteMat = (effect) =>
  (moteMats[effect] ||= Object.assign(
    new THREE.MeshStandardMaterial({ name: `Mat_Mote_${effect}`, color: ELEMENTS[effect].glow, emissive: ELEMENTS[effect].deep, emissiveIntensity: ELEMENTS[effect].power }),
    { userData: { shared: true } }
  ));

/** Devuelve la función que las mueve. */
function motes(root, effect, sides, tier) {
  const count = effect === 'stun' ? [2, 3, 4][tier] : [3, 6, 11][tier];
  const list = [];
  const open = Object.entries(SIDES).filter(([k]) => sides[k]).map(([, v]) => v);
  const half = HALF[tier] || 4;
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(moteGeo, moteMat(effect));
    const r = (n) => hash(i, 51 + n, tier);
    const [sx, sz] = open.length && r(0) > 0.3 ? open[i % open.length] : [0, 0];
    const along = r(1) * 14;
    const off = (r(2) - 0.5) * 2 * half;
    m.userData = { x: (sx * along + (sx ? 0 : off)) * FINE, z: (sz * along + (sz ? 0 : off)) * FINE, phase: r(3), size: (0.045 + r(4) * 0.04) * (1 + tier * 0.25), high: 0.45 + r(5) * (0.35 + tier * 0.3) };
    root.add(m);
    list.push(m);
  }
  const base = (TOP + 0.5) * FINE;
  return (time) => {
    for (const m of list) {
      const d = m.userData;
      const speed = { dps: 0.55, slow: 0.22, stun: 0.9, antiHeal: 0.35 }[effect];
      const k = (time * speed + d.phase) % 1;
      if (effect === 'stun') {
        // Chispa que salta de lugar
        const n = Math.floor(time * speed + d.phase);
        const on = k < 0.22;
        m.scale.set(on ? d.size * 0.8 : 0.001, on ? d.high * (1 - k * 3) : 0.001, on ? d.size * 0.8 : 0.001);
        m.position.set(d.x + (hash(n, 61, 1) - 0.5) * 0.3, base + d.high * 0.4, d.z + (hash(n, 62, 1) - 0.5) * 0.3);
        continue;
      }
      const up = effect === 'slow' ? 1 - k : k;
      const s = d.size * Math.min(1, k * 6) * (effect === 'slow' ? Math.min(1, (1 - k) * 6) : 1 - k * 0.8);
      m.scale.setScalar(Math.max(0.001, s));
      m.position.set(d.x + Math.sin(time + d.phase * 9) * 0.05, base + up * d.high * (effect === 'slow' ? 1.6 : 1), d.z);
    }
  };
}

// ---------------------------------------------------------------------------
// Pasto: lo que rodea a un grupo se contagia, y si hay una torreta con sinergia le llega un canal
// ---------------------------------------------------------------------------
const SPILL = [2.5, 6, 11]; // hasta dónde llega el efecto sobre el pasto, en voxels finos
const SPILL_COLORS = {
  dps: [C.ROCK, C.OBS, C.DIRT],
  slow: [C.SNOW, C.ICE_L, C.SNOW],
  stun: [C.ROCK, C.OBS, C.GRASS_D],
  antiHeal: [C.TOXIC_D, C.GRASS_D, C.ROCK],
};

/**
 * @param around { N: { effect, tier }, ... } celdas con efecto alrededor (8 direcciones)
 * @param links [{ dir, effect }] de dónde sale cada sinergia activa de la torreta de esta celda
 */
export function buildGroundCell(around, links = []) {
  const root = new THREE.Group();
  root.name = 'Cell_Ground';
  const { material, colorCount } = getTileMat();

  /** Efecto que llega más adentro en este punto, y cuánto le falta para terminar. */
  const reach = (x, z) => {
    let best = null;
    for (const [dir, { effect, tier }] of Object.entries(around)) {
      const [sx, sz] = AROUND[dir];
      const dx = sx ? 16 - (x + 0.5) * sx : 0;
      const dz = sz ? 16 - (z + 0.5) * sz : 0;
      const d = Math.hypot(dx, dz);
      const t = sx && sz ? 0 : Math.abs(sx ? z + 0.5 : x + 0.5);
      const ragged = (hash(x >> 1, 71, z >> 1) - 0.5) * SPILL[tier] * 0.7 * Math.max(0, 1 - t / 16);
      const left = SPILL[tier] + ragged - d;
      if (left > 0 && (!best || left > best.left)) best = { effect, tier, left };
    }
    return best;
  };

  const g = buildTerrain({
    theme: TILE_THEMES.basic,
    soil: TILE_SOIL,
    plants: { colors: { blade: C.BLADE, leaf: C.GRASS_L, dark: C.GRASS_D }, density: 0.3, allowed: (x, z) => !reach(x, z) && !(links.length && Math.max(Math.abs(x), Math.abs(z)) < 13) },
    paint: (x, z) => {
      const r = reach(x, z);
      if (!r) return undefined;
      const h = hash(x >> 1, 73, z >> 1);
      if (r.left < 1.5 && h < 0.5) return undefined; // borde deshecho
      const [a, b, c] = SPILL_COLORS[r.effect];
      return h < 0.55 ? a : h < 0.85 ? b : c;
    },
  });

  const glows = {};
  const glowAt = (effect, mode) => (glows[effect + mode] ||= { effect, mode, grid: new VoxelGrid(true) }).grid;
  const sink = (x, z, effect, mode) => {
    clear(g, x, z, TOP - 1);
    glowAt(effect, mode).set(x, TOP - 1, z, 0);
  };

  // Restos del efecto sobre el pasto
  for (let x = -15; x <= 14; x++) {
    for (let z = -15; z <= 14; z++) {
      const r = reach(x, z);
      if (!r || r.tier === 0) continue;
      const h = hash(x, 75, z);
      if (r.effect === 'dps') {
        if (hash(x >> 1, 76, z >> 1) < 0.1 && r.left > 2) sink(x, z, 'dps', 'flow');
        else if (h < 0.012) g.fillBox(x, TOP + 1, z, x, TOP + 2, z, C.OBS);
      } else if (r.effect === 'slow') {
        if (h < 0.03) g.fillBox(x, TOP + 1, z, x, TOP + 1 + Math.round(h * 70), z, C.ICE_L);
        else if (hash(x >> 1, 77, z >> 1) < 0.14) g.set(x, TOP + 1, z, C.SNOW);
      } else if (r.effect === 'stun') {
        // Quemaduras en zigzag
        const zig = (x + (z >> 1) * 3 + ((z & 3) < 2 ? 0 : 2)) % 11;
        if (zig === 0 && r.left > 1.5) sink(x, z, 'stun', 'flow');
      } else if (h < 0.028) {
        g.fillBox(x, TOP + 1, z, x, TOP + 2 + Math.round(h * 60), z, C.TOXIC_D);
        if (h < 0.012) g.set(x, TOP + 3 + Math.round(h * 60), z, C.TOXIC);
      }
    }
  }

  if (links.length) {
    // Canal desde la celda vecina hasta un marco alrededor de la torreta
    const onLink = (x, z, dir) => {
      const [sx, sz] = AROUND[dir];
      const px = (x + 0.5) * (sx || 1);
      const pz = (z + 0.5) * (sz || 1);
      if (sx && sz) return px > 9 && pz > 9 && Math.abs(px - pz) < 2.6;
      return sx ? px > 9 && Math.abs(pz) < 2.6 : pz > 9 && Math.abs(px) < 2.6;
    };
    const turns = [...new Set(links.map((l) => l.effect))];
    for (let x = -16; x <= 15; x++) {
      for (let z = -16; z <= 15; z++) {
        const r = Math.max(Math.abs(x + 0.5), Math.abs(z + 0.5));
        const link = links.find((l) => onLink(x, z, l.dir));
        // Con dos efectos, cada uno enciende la mitad del marco
        const ringEffect = turns[Math.floor(((Math.atan2(z + 0.5, x + 0.5) / Math.PI + 1) * turns.length) % turns.length)];
        if (link) sink(x, z, link.effect, 'pull');
        else if (r > 9.9 && r < 11.9) sink(x, z, ringEffect, 'pull');
        else if (r <= 12.9) {
          clear(g, x, z, TOP + 1);
          g.fillBox(x, 4, z, x, TOP, z, r > 11.9 || (r > 8.9 && r < 9.9) ? C.OBS : C.CURB);
          if (r > 11.9 && Math.abs(Math.abs(x + 0.5) - Math.abs(z + 0.5)) < 2) g.set(x, TOP + 1, z, C.CURB_L);
        }
      }
    }
  }

  root.add(g.buildMesh('GroundCellMesh', material, FINE * 2, [0, 0, 0], colorCount, terrainMesh([C.ROAD_L, C.ROAD_M])));
  for (const { effect, mode, grid } of Object.values(glows)) addGlow(root, `Ground_${effect}_${mode}`, grid, effect, mode);
  enableShadows(root);
  return root;
}

// ---------------------------------------------------------------------------
// Torreta con sinergia: adornos en las cuatro esquinas y las partes de metal y luz del color del tile
// ---------------------------------------------------------------------------
/** Tiñe la torreta. El primer efecto manda; el segundo toma el oro. */
function dyeTurret(turret, effects) {
  const main = ELEMENTS[effects[0]];
  const second = ELEMENTS[effects[1] ?? effects[0]];
  const palette = [...TURRET_PALETTE];
  palette[TC.COPPER] = palette[TC.BLUE] = palette[TC.FIRE] = main.trim;
  palette[TC.GOLD] = effects[1] ? second.trim : main.trim2;
  const map = createToneTexture(palette);
  const done = new Map();
  turret.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
    if (!done.has(o.material)) {
      const m = o.material.clone();
      if (m.map && m.name.includes('Crew')) return;
      if (m.map) {
        m.map = map;
      } else {
        m.color?.set(main.glow);
        m.emissive?.set(main.deep);
      }
      done.set(o.material, m);
    }
    o.material = done.get(o.material);
  });
}

/** Adornos: se apoyan en las esquinas de la base (0,5 m del centro). Devuelve el grupo y su animación. */
function buildAdornments(effects) {
  const root = new THREE.Group();
  root.name = 'Synergy';
  const { material, colorCount } = getTileMat();
  const g = new VoxelGrid(true);
  const live = [];
  const piece = (effect, x, y, z, w, h, d) => {
    const m = new THREE.Mesh(moteGeo, moteMat(effect));
    m.position.set(x * FINE, y * FINE, z * FINE);
    m.scale.set(w * FINE, h * FINE, d * FINE);
    m.userData.size = m.scale.clone();
    m.userData.home = m.position.clone();
    root.add(m);
    return m;
  };
  [[-1, -1], [1, 1], [1, -1], [-1, 1]].forEach(([sx, sz], i) => {
    const effect = effects[i % effects.length];
    const seed = i * 1.7;
    const mir = (v, s) => (s > 0 ? v : -1 - v);
    const box = (x0, y0, z0, x1, y1, z1, c) => g.fillBox(mir(x0, sx), y0, mir(z0, sz), mir(x1, sx), y1, mir(z1, sz), c);
    const cx = (v) => (v + 0.5) * sx;
    const cz = (v) => (v + 0.5) * sz;
    if (effect === 'dps') {
      // Brasero de obsidiana con fuego
      box(8, 0, 8, 11, 1, 11, C.OBS);
      box(9, 2, 9, 10, 8, 10, C.ROCK);
      box(8, 9, 8, 11, 10, 11, C.OBS);
      box(9, 10, 9, 10, 10, 10, C.LAVA);
      for (let k = 0; k < 3; k++) {
        const f = piece(effect, cx(9.5) + (k - 1) * 0.9, 12.5 + k * 0.6, cz(9.5), 2.4 - k * 0.5, 4 - k, 2.4 - k * 0.5);
        live.push((t) => {
          const s = 0.75 + 0.45 * Math.abs(Math.sin(t * (6 + k) + seed + k));
          f.scale.set(f.userData.size.x, f.userData.size.y * s, f.userData.size.z);
          f.position.y = f.userData.home.y + (s - 1) * f.userData.size.y * 0.5;
        });
      }
    } else if (effect === 'slow') {
      // Cristales que trepan por la base
      box(8, 0, 8, 11, 7, 11, C.ICE_D);
      box(8, 8, 8, 10, 12, 10, C.ICE_L);
      box(8, 13, 8, 9, 16, 9, C.SNOW);
      box(12, 0, 7, 13, 4, 8, C.ICE_L);
      box(7, 0, 12, 8, 6, 13, C.ICE_L);
      const orb = piece(effect, cx(9), 20, cz(9), 1.8, 3.4, 1.8);
      live.push((t) => {
        orb.position.y = orb.userData.home.y + Math.sin(t * 1.6 + seed) * 0.08;
        orb.rotation.y = t + seed;
      });
    } else if (effect === 'stun') {
      // Bobina de cobre
      box(8, 0, 8, 11, 1, 11, C.OBS);
      box(9, 2, 9, 10, 14, 10, C.COPPER);
      for (const y of [4, 7, 10]) box(8, y, 8, 11, y, 11, C.COPPER);
      box(8, 15, 8, 11, 17, 11, C.STUN);
      // Arco hasta la bobina de al lado
      const flip = sx * sz > 0;
      const arc = piece(effect, flip ? 0 : cx(9.5), 16.5, flip ? cz(9.5) : 0, flip ? 18 : 0.7, 0.7, flip ? 0.7 : 18);
      live.push((t) => {
        const n = Math.floor(t * 9 + i * 5);
        const on = hash(n >> 1, 81, i) < 0.3;
        arc.visible = on;
        arc.position.y = arc.userData.home.y + (hash(n, 82, i) - 0.5) * 0.12;
      });
    } else {
      // Raíces con bulbos que laten
      box(8, 0, 8, 11, 2, 11, C.TOXIC_D);
      box(9, 3, 9, 10, 9, 10, C.TOXIC_D);
      box(7, 8, 8, 9, 11, 9, C.TOXIC_D);
      box(12, 0, 8, 13, 2, 9, C.TOXIC_D);
      box(8, 0, 12, 9, 4, 13, C.TOXIC_D);
      const bulb = piece(effect, cx(8.5), 13.5, cz(8.5), 3.4, 3.8, 3.4);
      const small = piece(effect, cx(8.5), 5.8, cz(12.5), 2, 2.2, 2);
      live.push((t) => {
        bulb.scale.copy(bulb.userData.size).multiplyScalar(0.9 + 0.18 * Math.sin(t * 2.4 + seed));
        small.scale.copy(small.userData.size).multiplyScalar(0.9 + 0.2 * Math.sin(t * 2.4 + seed + 2));
      });
    }
  });
  root.add(g.buildMesh('AdornmentsMesh', material, FINE * 2, [0, 0, 0], colorCount));
  enableShadows(root);
  return { root, tick: (t) => live.forEach((f) => f(t)) };
}

/** @param tier tamaño de la zona: suma cubos que giran alrededor (0, 2 o 4), para leer el nivel del bono de lejos */
export function applySynergy(turret, effects, tier = 0) {
  dyeTurret(turret, effects);
  const { root, tick } = buildAdornments(effects);
  const orbit = new THREE.Group();
  for (let i = 0; i < tier * 2; i++) {
    const cube = new THREE.Mesh(moteGeo, moteMat(effects[i % effects.length]));
    const angle = (i / (tier * 2)) * Math.PI * 2;
    cube.position.set(Math.cos(angle) * 0.95, 0, Math.sin(angle) * 0.95);
    cube.rotation.y = -angle;
    cube.scale.setScalar(0.15);
    orbit.add(cube);
  }
  root.add(orbit);
  turret.add(root);
  return (t) => {
    tick(t);
    orbit.rotation.y = t * 0.9;
    orbit.position.y = 0.75 + Math.sin(t * 1.8) * 0.08;
  };
}

// ---------------------------------------------------------------------------
// Choque de dos elementos: una pieza que se apoya sobre el borde entre las celdas. Cada una tiene su silueta
// ---------------------------------------------------------------------------
const steamMat = new THREE.MeshStandardMaterial({ name: 'Mat_Steam', color: 0xe9eef2, emissive: 0x8a97a3, emissiveIntensity: 0.5, roughness: 1 });
steamMat.userData.shared = true;

/** El borde corre a lo largo de z. Para un borde horizontal, girar el grupo 90°. */
export function buildClash(kind) {
  const root = new THREE.Group();
  root.name = `Clash_${kind}`;
  const { material, colorCount } = getTileMat();
  const g = new VoxelGrid(true);
  const live = [];
  const floor = (TOP + 1) * FINE;
  const cube = (mat) => {
    const m = new THREE.Mesh(moteGeo, mat);
    root.add(m);
    return m;
  };
  // Costura: placas trabadas a lo largo del encuentro
  const [plate, plateTop] = { steam: [C.OBS, C.ROCK], chain: [C.ICE_D, C.ICE_L], burst: [C.OBS, C.TOXIC_D], cut: [C.OBS, C.COPPER] }[kind];
  for (let i = 0; i < 6; i++) {
    const wide = 1 + (i % 2);
    g.fillBox(-1 - wide, TOP, -12 + i * 4, wide, TOP + 1, -10 + i * 4, i % 2 ? plate : plateTop);
  }

  if (kind === 'steam') {
    // Columnas de vapor que se ensanchan al subir
    for (let i = 0; i < 9; i++) {
      const puff = cube(steamMat);
      const lane = (i % 3) - 1;
      live.push((t) => {
        const k = (t * 0.42 + i / 9) % 1;
        puff.scale.setScalar(Math.max(0.001, 0.34 * Math.min(1, k * 2.2) * Math.min(1, (1 - k) * 2.5)));
        puff.position.set(Math.sin(k * 4 + i) * 0.12, floor + 0.1 + k * 1.25, lane * 0.5 + Math.sin(i * 2.4) * 0.08);
        puff.rotation.y = k * 1.5 + i;
      });
    }
  } else if (kind === 'chain') {
    // Agujas de hielo con punta encendida y un rayo que salta de una a otra
    const tall = [9, 15, 11];
    tall.forEach((h, i) => {
      const z = -10 + i * 9;
      g.fillBox(-2, TOP + 1, z - 1, 1, TOP + h - 3, z + 2, C.ICE_D);
      g.fillBox(-1, TOP + h - 2, z, 0, TOP + h, z + 1, C.ICE_L);
      g.fillBox(-1, TOP + h + 1, z, 0, TOP + h + 2, z + 1, C.STUN);
    });
    for (let i = 0; i < 2; i++) {
      const parts = [0, 1, 2].map(() => cube(moteMat('stun')));
      live.push((t) => {
        const n = Math.floor(t * 10 + i * 4);
        const on = hash(n >> 1, 91, i) < 0.5;
        const from = [0, (TOP + tall[i] + 2) * FINE, (-9 + i * 9) * FINE];
        const to = [0, (TOP + tall[i + 1] + 2) * FINE, (i * 9) * FINE];
        parts.forEach((p, j) => {
          p.visible = on;
          const m = (j + 0.5) / 3;
          p.position.set((hash(n, 92, j + i * 3) - 0.5) * 0.3, from[1] + (to[1] - from[1]) * m + (hash(n, 93, j) - 0.5) * 0.15, from[2] + (to[2] - from[2]) * m);
          p.scale.set(0.09, 0.09, 0.24);
        });
      });
    }
    // Y otro que cruza de un elemento al otro, por si el borde se ve de punta
    const cross = [0, 1, 2, 3].map(() => cube(moteMat('stun')));
    live.push((t) => {
      const n = Math.floor(t * 9);
      cross.forEach((p, j) => {
        p.visible = hash(n >> 2, 94, 1) < 0.7;
        p.position.set((j - 1.5) * 0.36, floor + 0.55 + (hash(n, 95, j) - 0.5) * 0.4, (hash(n, 96, j) - 0.5) * 0.25);
        p.scale.set(0.38, 0.09, 0.09);
      });
    });
  } else if (kind === 'burst') {
    // Burbujas que se hinchan y revientan en brasas
    for (let i = 0; i < 3; i++) {
      const bubble = cube(moteMat('antiHeal'));
      const sparks = Array.from({ length: 6 }, () => cube(moteMat('dps')));
      const z = (i - 1) * 0.52;
      live.push((t) => {
        const k = (t * 0.45 + i * 0.37) % 1;
        const grow = Math.min(1, k / 0.7);
        const s = k < 0.7 ? 0.12 + 0.36 * grow + Math.sin(t * 14) * 0.02 * grow : 0.001;
        bubble.scale.setScalar(s);
        bubble.position.set(0, floor + 0.06 + s / 2, z);
        const out = Math.max(0, (k - 0.7) / 0.3);
        sparks.forEach((p, j) => {
          const a = (j / 6) * Math.PI * 2 + i;
          p.scale.setScalar(out > 0 ? Math.max(0.001, 0.15 * (1 - out)) : 0.001);
          p.position.set(Math.cos(a) * out * 0.6, floor + 0.25 + Math.sin(out * Math.PI) * 0.6, z + Math.sin(a) * out * 0.6);
        });
      });
    }
  } else {
    // Dos espinas con bobina y un marco que se abre desde el centro
    for (const z of [-11, 8]) {
      g.fillBox(-2, TOP + 1, z, 1, TOP + 3, z + 3, C.TOXIC_D);
      g.fillBox(-1, TOP + 4, z + 1, 0, TOP + 9, z + 2, C.TOXIC);
      g.fillBox(-2, TOP + 7, z, 1, TOP + 7, z + 3, C.COPPER);
      g.fillBox(-1, TOP + 10, z + 1, 0, TOP + 11, z + 2, C.STUN);
    }
    for (let ring = 0; ring < 2; ring++) {
      const bars = Array.from({ length: 4 }, () => cube(moteMat(ring ? 'stun' : 'antiHeal')));
      live.push((t) => {
        const k = (t * 0.55 + ring * 0.5) % 1;
        const r = 0.1 + k * 0.85;
        const thick = Math.max(0.001, 0.1 * (1 - k));
        bars.forEach((b, j) => {
          const s = j % 2 ? 1 : -1;
          b.position.set(j < 2 ? s * r : 0, floor + 0.12, j < 2 ? 0 : s * r);
          b.scale.set(j < 2 ? thick : r * 2, thick, j < 2 ? r * 2 : thick);
        });
      });
    }
  }
  root.add(g.buildMesh('ClashMesh', material, FINE * 2, [0, 0, 0], colorCount));
  enableShadows(root);
  return { root, tick: (t) => live.forEach((f) => f(t)) };
}
