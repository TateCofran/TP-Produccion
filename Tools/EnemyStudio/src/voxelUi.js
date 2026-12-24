// Materiales de la UI del juego. Todo se dibuja por código con los mismos bloques que los modelos:
// losas de piedra, cubos de cristal y de brasa, íconos de píxel, tiles isométricos y el portal del cambio de reino.
// Cada marco es un PNG de 9 cortes: sirve igual como border-image acá que como Sprite "Sliced" en Unity.
import { hash } from './enemies/voxelDetail.js';

/** Lado de un bloque de la UI, en píxeles CSS. */
export const U = 3;

const TAU = Math.PI * 2;
const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

/** Aclara (k > 0) u oscurece (k < 0) un color #rrggbb. */
export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const to = k > 0 ? 255 : 0;
  const ch = (s) => Math.round(((n >> s) & 255) + (to - ((n >> s) & 255)) * Math.abs(k));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

export const TONES = {
  mortal: '#4fa3ff', shadow: '#ff4d6d', threat: '#e5383b', core: '#55dcf5', gold: '#ffc733', ink: '#f3efe2', good: '#8fd64f', dim: '#3a3950',
};

// --- Marcos ---
const TILE = 24; // la textura del centro se repite cada 24 bloques
const EDGE = 5;

/**
 * Losa con esquinas escalonadas, canto claro arriba y espesor abajo.
 * base: color; bricks: hiladas de ladrillo; rim: filete de color; inset: hundida; depth: espesor.
 */
function slab({ base, bricks = false, rim = null, inset = false, depth = 2, noise = 0.05 }) {
  const n = EDGE * 2 + TILE;
  const c = canvasOf(n * U, n * U);
  const g = c.getContext('2d');
  const put = (x, y, color) => {
    g.fillStyle = color;
    g.fillRect(x * U, y * U, U, U);
  };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = Math.min(x, n - 1 - x);
      const dy = Math.min(y, n - 1 - y);
      if (dx + dy < 2) continue; // esquina escalonada
      const outer = dx === 0 || dy === 0 || dx + dy === 2;
      const tx = (((x - EDGE) % TILE) + TILE) % TILE;
      const ty = (((y - EDGE) % TILE) + TILE) % TILE;
      let k = (hash(tx, ty, 7) - 0.5) * noise;
      if (bricks) {
        const row = Math.floor(ty / 6);
        const bx = (tx + (row % 2) * 6) % TILE;
        k += (hash(Math.floor(bx / 12), row, 3) - 0.5) * 0.06;
        if (ty % 6 === 5 || bx % 12 === 11) k -= 0.16;
        else if (ty % 6 === 0) k += 0.025;
      }
      if (inset) {
        if (y <= 1) k -= 0.45;
        else if (y >= n - 1 && !outer) k += 0.1;
        if (outer) k = -0.55;
      } else {
        if (y >= n - depth) k = -0.52;
        else if (y === n - depth - 1) k -= 0.14;
        else if (y === 0 || (dx + dy === 2 && y < n / 2)) k = 0.3;
        else if (dx === 0) k = x === 0 ? 0.14 : -0.22;
      }
      let color = shade(base, k);
      if (rim && !(y >= n - depth) && (dx === 1 || y === 1 || y === n - depth - 1) && dx >= 1 && y >= 1 && dx + dy >= 3) {
        color = shade(rim, (hash(x, y, 5) - 0.5) * 0.24 - (y > n / 2 ? 0.12 : 0));
      }
      put(x, y, color);
    }
  }
  return c;
}

/** Definición de cada marco. Los nombres son los archivos que se exportan a Unity. */
export const FRAMES = {
  Slab: { base: '#1d1b28', bricks: true },
  SlabGold: { base: '#1d1b28', bricks: true, rim: '#ffc733' },
  SlabMortal: { base: '#1d1b28', bricks: true, rim: '#4fa3ff' },
  SlabShadow: { base: '#1d1b28', bricks: true, rim: '#ff4d6d' },
  Block: { base: '#34324a' },
  BlockHover: { base: '#46435f' },
  BlockGold: { base: '#34324a', rim: '#ffc733' },
  BlockMortal: { base: '#34324a', rim: '#4fa3ff' },
  BlockShadow: { base: '#34324a', rim: '#ff4d6d' },
  BlockLocked: { base: '#1a1824', depth: 1 },
  Crate: { base: '#4a3627', rim: '#7a5a38', noise: 0.16 },
  Bone: { base: '#f3efe2', depth: 1, noise: 0.04 },
  Gold: { base: '#ffc733', noise: 0.1 },
  GoldHover: { base: '#ffd766', noise: 0.08 },
  Well: { base: '#0f0e17', inset: true },
};

const cubeRow = (hex, seed = 1) => {
  // Cuatro cubos distintos, para que la hilera no se vea calcada
  const s = 4;
  const c = canvasOf(s * 4 * U, s * U);
  const g = c.getContext('2d');
  for (let i = 0; i < 4; i++) {
    const tone = (hash(i, seed, 11) - 0.5) * 0.24;
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const k = x === s - 1 ? -0.55 : y === 0 ? 0.42 : x === 0 ? 0.2 : y === s - 1 ? -0.28 : tone;
        g.fillStyle = shade(hex, k);
        g.fillRect((i * s + x) * U, y * U, U, U);
      }
    }
  }
  return c;
};

/** Tira de w x h bloques pintada con color(x, y); null deja el bloque vacío. */
function strip(w, h, color) {
  const c = canvasOf(w * U, h * U);
  const g = c.getContext('2d');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = color(x, y);
      if (!k) continue;
      g.fillStyle = k;
      g.fillRect(x * U, y * U, U, U);
    }
  }
  return c;
}
/** La cinta de las salas: arriba la goma con marcas (se mueve), abajo el canto naranja con rodillos (fijo). */
const beltTop = () => strip(24, 3, (x, y) => shade('#3b3a4c', y === 0 ? ((x + 24) % 8 < 2 ? 0.5 : 0.14) : (x + y) % 8 < 2 ? 0.28 : -0.25));
const beltBase = () =>
  strip(24, 5, (x, y) => {
    if (y === 0) return shade('#d98a2b', x % 12 < 1 ? -0.35 : 0.08);
    const r = Math.hypot((x % 12) - 5.5, y - 2.5);
    return r < 0.8 ? '#d98a2b' : r < 2.2 ? shade('#56536f', y < 3 ? 0.18 : -0.1) : y === 4 ? '#0b0a12' : shade('#1d1b28', -0.2);
  });
const plank = () => strip(24, 4, (x, y) => shade('#7a5a38', y === 0 ? 0.25 : y === 3 ? -0.6 : (x % 12 === 11 ? -0.4 : 0) + (hash(x, y, 12) - 0.5) * 0.18 - y * 0.08));
/** Cristal del núcleo: un rombo alto con una cara clara y otra en sombra. */
const crystal = (hex) =>
  strip(6, 9, (x, y) => {
    const half = Math.min(3, y < 4 ? y + 1 : 9 - y);
    const dx = x - 2.5;
    if (Math.abs(dx) > half) return null;
    return shade(hex, Math.abs(dx) > half - 1 || y === 0 ? -0.6 : dx < 0 ? 0.35 - y * 0.03 : -0.12 - y * 0.03);
  });

/** Publica marcos y cubos como variables CSS (--f-Slab, --cube-mortal…). */
export function installMaterials(root = document.documentElement) {
  for (const [name, spec] of Object.entries(FRAMES)) root.style.setProperty(`--f-${name}`, `url(${slab(spec).toDataURL()})`);
  for (const [name, c] of Object.entries({ 'belt-top': beltTop(), 'belt-base': beltBase(), plank: plank() })) root.style.setProperty(`--${name}`, `url(${c.toDataURL()})`);
  for (const name of ['core', 'dim', 'threat', 'gold']) root.style.setProperty(`--crystal-${name}`, `url(${crystal(TONES[name]).toDataURL()})`);
  for (const [name, hex] of Object.entries(TONES)) root.style.setProperty(`--cube-${name}`, `url(${cubeRow(hex).toDataURL()})`);
}

// --- Íconos de 11x11: '#' lleno, '+' a media luz ---
const GLYPHS = {
  pause: '...........|.###...###.|.###...###.|.###...###.|.###...###.|.###...###.|.###...###.|.###...###.|.###...###.|.###...###.|...........',
  play: '...........|..##.......|..####.....|..######...|..########.|..#########|..########.|..######...|..####.....|..##.......|...........',
  swap: '......#....|......##...|.########..|.#########.|......##...|......#....|...#.......|..##.......|.#########.|..########.|...##......',
  core: '.....#.....|....###....|...##+##...|..##+++##..|.##+++++##.|.#########.|.##+++++##.|..##+++##..|...##+##...|....###....|.....#.....',
  close: '...........|.##.....##.|.###...###.|..###.###..|...#####...|....###....|...#####...|..###.###..|.###...###.|.##.....##.|...........',
  lock: '...........|...#####...|..##...##..|..##...##..|..##...##..|.#########.|.####+####.|.####+####.|.####+####.|.#########.|...........',
  gear: '....###....|.##.###.##.|.#########.|..###+###..|####+++####|###+...+###|####+++####|..###+###..|.#########.|.##.###.##.|....###....',
  exit: '#######....|#.....#....|#..........|#......#...|#......##..|#..#######.|#......##..|#......#...|#..........|#.....#....|#######....',
  skull: '...#####...|..#######..|.#########.|.##..#..##.|.##..#..##.|.#########.|..###.###..|...#####...|...#.#.#...|...#.#.#...|...........',
  sword: '.........##|........###|.......###.|......###..|.....###...|.#..###....|.##.##.....|..###......|..####.....|.##..##....|##.........',
  range: '....###....|..##...##..|.#.......#.|.#..###..#.|#..##.##..#|#..#...#..#|#..##.##..#|.#..###..#.|.#.......#.|..##...##..|....###....',
  bolt: '......##...|.....###...|....###....|...###.....|..#######..|..#######..|.....###...|....###....|...###.....|...##......|..#........',
  fire: '.....#.....|....##.....|....###..#.|.#.#####.#.|.#########.|.####+####.|.###+++###.|.##+++++##.|.##+++++##.|..##+++##..|...#####...',
  snow: '.....#.....|..#..#..#..|...#.#.#...|....###....|.#..###..#.|###########|.#..###..#.|....###....|...#.#.#...|..#..#..#..|.....#.....',
  shield: '.#########.|.##+++++##.|.##+++++##.|.##+++++##.|.##+++++##.|.##+++++##.|..##+++##..|..##+++##..|...##+##...|....###....|.....#.....',
  poison: '...........|....##.....|...####....|...####....|..######.#.|..######.##|.###+##....|.##++##..#.|.##+###.##.|..#####.##.|...###.....',
  clock: '...#####...|..##...##..|.##..#..##.|##...#...##|#....#....#|#....###..#|#.........#|##.......##|.##.....##.|..##...##..|...#####...',
  cards: '...........|.######....|.#....#....|.#.#######.|.#.#+++++#.|.#.#+++++#.|.#.#+++++#.|.###+++++#.|...#+++++#.|...#######.|...........',
  up: '.....#.....|....###....|...#####...|..#######..|.#########.|....###....|....###....|....###....|....###....|....###....|...........',
  down: '...........|....###....|....###....|....###....|....###....|....###....|.#########.|..#######..|...#####...|....###....|.....#.....',
  eye: '...........|...........|...#####...|.###...###.|##..###..##|#..##+##..#|##..###..##|.###...###.|...#####...|...........|...........',
  crown: '...........|.#...#...#.|.#...#...#.|.##.###.##.|.#########.|.#########.|.#########.|...........|.#########.|.#########.|...........',
  boot: '...####....|...####....|...####....|...####....|...#####...|...#######.|...########|.##########|.##########|...........|.##.##.##..',
  fog: '...........|....####...|..#######..|.#########.|###########|...........|.+++++++++.|...........|..+++++++..|...........|...........',
  tile: '.....#.....|...#####...|.####+####.|####+++####|.####+####.|+.#####.+..|++..#..++..|.+++.+++...|...+++.....|...........|...........',
  turret: '.........##|......#####|..#######..|..#####....|...###.....|..#####....|.#########.|.##.....##.|.##.....##.|.#########.|###########',
  fork: '...........|.###...###.|.##.....##.|.#.#...#.#.|....#.#....|.....#.....|.....#.....|.....#.....|.....#.....|.....#.....|...........',
  target: '.....#.....|.....#.....|...#####...|..#..#..#..|..#.....#..|####.#.####|..#.....#..|..#..#..#..|...#####...|.....#.....|.....#.....',
  sound: '.....#.....|....##..#..|...###...#.|######.#..#|######..#.#|######..#.#|######..#.#|######.#..#|...###...#.|....##..#..|.....#.....',
  screen: '###########|#+++++++++#|#+++++++++#|#+++++++++#|#+++++++++#|#+++++++++#|###########|.....#.....|....###....|..#######..|...........',
  check: '...........|.........##|........###|.......###.|......###..|##...###...|###.###....|.#####.....|..###......|...#.......|...........',
};

/** Rectángulos por hilera, para que el SVG quede chico. */
const rects = (rows, ch) =>
  rows.flatMap((row, y) => [...row.matchAll(new RegExp(`\\${ch}+`, 'g'))].map((m) => `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`)).join('');

export function pixelIcon(name, cls = '') {
  const rows = (GLYPHS[name] || GLYPHS.core).split('|');
  return `<svg class="ui-icon ${cls}" viewBox="0 0 11 11" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true"><path d="${rects(rows, '#')}"/><path d="${rects(rows, '+')}" opacity=".5"/></svg>`;
}

/** Dibuja un ícono en un canvas, con contorno oscuro para que se lea sobre el tablero. */
export function drawGlyph(g, name, x, y, px, color) {
  const rows = GLYPHS[name].split('|');
  const each = (fn) => rows.forEach((row, j) => [...row].forEach((c, i) => c !== '.' && fn(i, j, c)));
  g.fillStyle = 'rgba(11,10,18,.85)';
  each((i, j) => g.fillRect(x + i * px - 1.5, y + j * px - 1.5, px + 3, px + 3));
  g.fillStyle = color;
  each((i, j, c) => {
    g.globalAlpha = c === '+' ? 0.55 : 1;
    g.fillRect(x + i * px, y + j * px, px, px);
  });
  g.globalAlpha = 1;
}

/** Cubo de esencia: Mortal es un cristal macizo; Shadow, una brasa hueca. Se distinguen sin color. */
export function essenceCube(realm) {
  const hex = TONES[realm];
  const hollow = realm === 'shadow';
  return `<svg class="ui-icon ui-essence" viewBox="0 0 12 13" aria-hidden="true">
    <path d="M6 0 12 3 6 6 0 3z" fill="${shade(hex, 0.45)}"/><path d="M0 3 6 6v7L0 10z" fill="${hex}"/><path d="M12 3 6 6v7l6-3z" fill="${shade(hex, -0.4)}"/>
    ${hollow ? `<path d="M1.6 5.6 4.4 7v3.1L1.6 8.7z" fill="#1b0a12"/><path d="M10.4 5.6 7.6 7v3.1l2.8-1.4z" fill="#1b0a12"/><path d="M6 1.6 8.8 3 6 4.4 3.2 3z" fill="#1b0a12"/>` : `<path d="M1.4 5.2 2.8 5.9v2L1.4 7.2z" fill="${shade(hex, 0.7)}"/>`}</svg>`;
}

// --- Tile isométrico a partir de su TileLayout real ---
const GRASS = ['#3f5a33', '#476439', '#38512e', '#4f6d3f'];
const GROUND = {
  basic: ['#c7bfb0', '#b5ac9b', '#d3ccbf', '#a89f8e'],
  dps: ['#33232a', '#41292c', '#2a1c22', '#4b2f2c'],
  slow: ['#8fd9f5', '#b9ecfb', '#6cc3ea', '#dff7ff'],
  stun: ['#4a4a5c', '#5a5a70', '#3e3e4e', '#66667e'],
  antiHeal: ['#4c5a34', '#5b6b3a', '#40492c', '#6b7d40'],
};
const HOT = { dps: ['#ff7a1a', '#ffb02e'], stun: ['#fff3a8', '#e8f0ff'], antiHeal: ['#9ae04f', '#7bc043'] };
const tileCache = new Map();

export function isoTile(tile) {
  if (tileCache.has(tile)) return tileCache.get(tile);
  const S = 3; // columnas por celda
  const N = 5 * S;
  const HW = 8; // media diagonal de una columna, en píxeles
  const HH = 4;
  const Z = 3; // píxeles por nivel de altura
  const c = canvasOf(N * HW * 2, N * HH * 2 + 40);
  const g = c.getContext('2d');
  const rows = tile.cells.split('/');
  const quad = (color, pts) => {
    g.fillStyle = g.strokeStyle = color;
    g.lineWidth = 0.6;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
    g.stroke();
  };
  for (let z = 0; z < N; z++) {
    for (let x = 0; x < N; x++) {
      const ch = rows[Math.floor(z / S)][Math.floor(x / S)];
      const r = hash(x, z, 5);
      const r2 = hash(z, x, 9);
      let h;
      let hex;
      if (ch === '.') {
        hex = GRASS[Math.floor(r * 4)];
        h = 4 + (r2 > 0.82 ? 1 : 0);
        if (r2 > 0.965) [hex, h] = ['#f3efe2', 5];
      } else {
        const effect = ch === 'o' ? tile.alt : ch === 'x' ? 'basic' : tile.effect;
        hex = GROUND[effect][Math.floor(r * 4)];
        h = 2 + (r2 > 0.7 ? 1 : 0);
        if (HOT[effect] && r > 0.62) hex = HOT[effect][r2 > 0.5 ? 1 : 0];
        if (effect === 'slow' && r > 0.88) h = 5 + Math.floor(r2 * 4); // cristales
        if (effect === 'stun' && r > 0.94) h = 7;
        if (effect === 'dps' && r > 0.95) h = 5;
      }
      const cx = (x - z) * HW + (N * HW);
      const cy = (x + z) * HH + 26 + HH - h * Z;
      const d = h * Z + 8;
      quad(shade(hex, 0.1), [[cx, cy - HH], [cx + HW, cy], [cx, cy + HH], [cx - HW, cy]]);
      // Las caras solo se ven donde baja el terreno o en el borde: se dibujan siempre y las tapa la columna de adelante
      quad(shade(hex, -0.2), [[cx - HW, cy], [cx, cy + HH], [cx, cy + HH + d], [cx - HW, cy + d]]);
      quad(shade(hex, -0.42), [[cx + HW, cy], [cx, cy + HH], [cx, cy + HH + d], [cx + HW, cy + d]]);
    }
  }
  const url = c.toDataURL();
  tileCache.set(tile, url);
  return url;
}

// --- Logo ---
const LETTERS = {
  S: '.####|##...|##...|.###.|...##|...##|####.', H: '##.##|##.##|##.##|#####|##.##|##.##|##.##', A: '.###.|##.##|##.##|#####|##.##|##.##|##.##',
  D: '####.|##.##|##.##|##.##|##.##|##.##|####.', O: '.###.|##.##|##.##|##.##|##.##|##.##|.###.', W: '#...#|#...#|#...#|#.#.#|#.#.#|#####|.#.#.',
  R: '####.|##.##|##.##|####.|##.#.|##.##|##.##', E: '#####|##...|##...|####.|##...|##...|#####', L: '##...|##...|##...|##...|##...|##...|#####',
  M: '#...#|##.##|#####|#.#.#|#...#|#...#|#...#',
};

/** Letras de bloques con espesor: SHADOW arde por el costado, REALMS es de cristal. */
export function drawLogo(canvas) {
  const B = 13; // lado del bloque
  const D = 9; // espesor hacia abajo
  const words = [['SHADOW', '#ff4d6d'], ['REALMS', '#4fa3ff']];
  const width = 6 * 6 - 1;
  canvas.width = (width * 2 + 4) * B + D;
  canvas.height = 7 * B + D + 10;
  const g = canvas.getContext('2d');
  words.forEach(([word, side], w) => {
    [...word].forEach((letter, i) => {
      LETTERS[letter].split('|').forEach((row, y) => {
        [...row].forEach((c, x) => {
          if (c !== '#') return;
          const px = (w * (width + 4) + i * 6 + x) * B;
          const py = y * B;
          for (let d = D; d > 0; d--) {
            g.fillStyle = d === D ? '#0b0a12' : shade(side, -0.12 - (d / D) * 0.5 + (hash(x + i * 7, y, w) - 0.5) * 0.2);
            g.fillRect(px + d * 0.35, py + d, B, B + (d === D ? 4 : 0));
          }
        });
      });
      LETTERS[letter].split('|').forEach((row, y) => {
        [...row].forEach((c, x) => {
          if (c !== '#') return;
          const px = (w * (width + 4) + i * 6 + x) * B;
          const py = y * B;
          g.fillStyle = shade('#ece4d2', (hash(x + i * 5, y, w + 3) - 0.62) * 0.2);
          g.fillRect(px, py, B, B);
          g.fillStyle = 'rgba(255,255,255,.55)';
          g.fillRect(px, py, B, 2);
          g.fillStyle = 'rgba(60,48,40,.22)';
          g.fillRect(px, py + B - 2, B, 2);
        });
      });
    });
  });
}

// --- Portal del cambio de reino ---
const P = 40;
export function createPortal(canvas) {
  canvas.width = canvas.height = P;
  const g = canvas.getContext('2d');
  const cells = [];
  for (let y = 0; y < P; y++) {
    for (let x = 0; x < P; x++) {
      const dx = x - P / 2 + 0.5;
      const dy = y - P / 2 + 0.5;
      const r = Math.hypot(dx, dy);
      if (r < 19.8) cells.push({ x, y, r, a: (Math.atan2(dx, -dy) + TAU) % TAU, h: hash(x, y, 2) });
    }
  }
  /** charge: 0 a 1; el aro se enciende por bloques. */
  // realm 'both': media rueda de cada reino, para el hub
  return (realm, charge, time) => {
    const step = Math.floor(time * 8); // a pasos, como los efectos
    g.clearRect(0, 0, P, P);
    for (const { x, y, r, a, h } of cells) {
      const tone = TONES[realm === 'both' ? (x < P / 2 ? 'mortal' : 'shadow') : realm];
      if (r > 18.6) g.fillStyle = '#0b0a12';
      else if (r > 14.2) {
        const block = Math.floor((a / TAU) * 24);
        const seam = ((a / TAU) * 24) % 1 < 0.14;
        const lit = (block + 0.5) / 24 <= charge;
        g.fillStyle = seam ? '#0b0a12' : lit ? shade(tone, (hash(block, 1, 4) - 0.5) * 0.3 + (r > 17.4 ? 0.3 : r < 15.3 ? -0.3 : 0)) : shade('#34324a', (h - 0.5) * 0.2 - (r < 15.3 ? 0.3 : 0));
      } else {
        // Remolino oscuro: se aclara hacia el aro para que el texto del centro se lea
        const swirl = Math.sin(a * 3 + r * 0.7 - step * 0.45) + (h - 0.5) * 0.9;
        const k = -0.9 + Math.max(0, (r - 7) / 7) * (swirl > 0.35 ? 0.42 : 0.1);
        g.fillStyle = shade(tone, Math.min(-0.42, k));
      }
      g.fillRect(x, y, 1, 1);
    }
  };
}

// --- Borde de la pantalla y barrido del cambio de reino, en una grilla de bloques de 8 px ---
const CELL = 8;
export function createRealmEdge(canvas) {
  const g = canvas.getContext('2d');
  let w = 0;
  let h = 0;
  let sweep = null; // { from, x, y, t }
  let drawn = -1; // último rojo dibujado
  let pain = 0; // 1 al recibir el golpe, baja a 0

  function resize() {
    const nw = Math.ceil(innerWidth / CELL);
    const nh = Math.ceil(innerHeight / CELL);
    if (nw === w && nh === h) return;
    canvas.width = w = nw;
    canvas.height = h = nh;
    drawn = -1;
  }

  /** Bloques rojos que entran desde los cuatro bordes; k: cuánto avanzan. */
  function drawPain(k) {
    const reach = 2 + k * 11;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const d = Math.min(x, y, w - 1 - x, h - 1 - y);
        if (d >= reach) {
          if (x < w / 2) x = Math.max(x, w - 1 - Math.ceil(reach)); // salta el centro
          continue;
        }
        if (hash(x, y, 51) < d / reach) continue;
        g.globalAlpha = Math.min(1, k * 1.2) * (1 - (d / reach) * 0.7);
        g.fillStyle = shade(TONES.threat, (hash(x, y, 52) - 0.5) * 0.6);
        g.fillRect(x, y, 1, 1);
      }
    }
    g.globalAlpha = 1;
  }

  return {
    /** Golpe al núcleo: el borde se enrojece y se retira. */
    hurt(force) {
      pain = Math.max(pain, force);
    },
    /** Arranca el barrido desde un punto de la pantalla. */
    sweep(x, y) {
      sweep = { x: x / CELL, y: y / CELL, t: 0 };
    },
    update(realm, dt) {
      resize();
      pain = Math.max(0, pain - dt / 0.9);
      const red = Math.round(pain * 12) / 12;
      if (sweep) {
        sweep.t += dt / 0.75;
        if (sweep.t >= 1) sweep = null;
      }
      if (!sweep && drawn === red) return;
      drawn = sweep ? -1 : red;
      g.clearRect(0, 0, w, h);
      if (red) drawPain(red);
      if (!sweep) return;
      const reach = Math.hypot(Math.max(sweep.x, w - sweep.x), Math.max(sweep.y, h - sweep.y)) + 14;
      const front = sweep.t * reach;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const d = front - Math.hypot(x - sweep.x, y - sweep.y);
          if (d < 0 || d > 12) continue;
          if (hash(x, y, 31) < d / 12) continue; // la cola se deshace en bloques sueltos
          g.globalAlpha = 0.85 * (1 - d / 14) * (1 - sweep.t * 0.35);
          g.fillStyle = shade(TONES[realm], (hash(x, y, 32) - 0.35) * 0.7);
          g.fillRect(x, y, 1, 1);
        }
      }
      g.globalAlpha = 1;
    },
  };
}
