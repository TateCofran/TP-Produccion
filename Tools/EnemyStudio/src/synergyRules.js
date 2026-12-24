// Reglas de la propuesta de sinergias: zonas, choques y bonos. Sin nada de dibujo, así se pueden probar solas.
// Un tablero es { tiles: [z][x] => efecto o null, turrets: Map('x,z' => id) }.
import { TURRETS } from './gameData.js';

export const SIDES = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
export const AROUND = { ...SIDES, NE: [1, -1], NW: [-1, -1], SE: [1, 1], SW: [-1, 1] };

/** Tamaño para el dibujo: 0 = suelto, 1 = de 2 a 3 celdas, 2 = 4 o más. */
export const tierOf = (cells) => (cells >= 4 ? 2 : cells >= 2 ? 1 : 0);

/** Tamaño para el bono. Un tile recto trae 5 celdas: hacen falta dos y cuatro. */
export const BONUS_CELLS = [1, 10, 20];
export const bonusTierOf = (cells) => (cells >= BONUS_CELLS[2] ? 2 : cells >= BONUS_CELLS[1] ? 1 : 0);

/** Cuánto vale el bono por tamaño. Las torretas que aceptan cualquier efecto tienen un tope más bajo. */
export const TIER_BONUS = [1, 1.5, 2];
export const TIER_BONUS_ANY = [1, 1.25, 1.5];

export const CLASHES = {
  steam: { name: 'Vapor', pair: ['dps', 'slow'], text: 'reciben más daño por un momento' },
  chain: { name: 'Descarga', pair: ['stun', 'slow'], text: 'el aturdimiento salta a otro enemigo' },
  burst: { name: 'Estallido', pair: ['dps', 'antiHeal'], text: 'el que muere encima explota' },
  cut: { name: 'Corte', pair: ['stun', 'antiHeal'], text: 'los de cerca tampoco se curan' },
};

export const strong = (effect) => Boolean(effect) && effect !== 'basic';
export const clashOf = (a, b) => Object.keys(CLASHES).find((k) => CLASHES[k].pair.includes(a) && CLASHES[k].pair.includes(b) && a !== b) ?? null;

const at = (tiles, x, z) => tiles[z]?.[x] ?? null;

/** 'x,z' => { effect, cells }. Las celdas de una zona comparten el mismo objeto. Se unen por el lado, no en diagonal. */
export function zonesOf(tiles) {
  const zones = new Map();
  tiles.forEach((row, z) => row.forEach((effect, x) => {
    if (!strong(effect) || zones.has(`${x},${z}`)) return;
    const zone = { effect, cells: [[x, z]] };
    zones.set(`${x},${z}`, zone);
    for (const [a, b] of zone.cells) {
      for (const [dx, dz] of Object.values(SIDES)) {
        const key = `${a + dx},${b + dz}`;
        if (at(tiles, a + dx, b + dz) !== effect || zones.has(key)) continue;
        zones.set(key, zone);
        zone.cells.push([a + dx, b + dz]);
      }
    }
  }));
  return zones;
}

/** Bordes donde se tocan dos efectos que reaccionan. Cada borde sale una sola vez, desde la celda de la izquierda o de arriba. */
export function clashesOf(tiles) {
  const list = [];
  tiles.forEach((row, z) => row.forEach((effect, x) => {
    for (const dir of ['E', 'S']) {
      const kind = clashOf(effect, at(tiles, x + SIDES[dir][0], z + SIDES[dir][1]));
      if (kind) list.push({ x, z, dir, kind });
    }
  }));
  return list;
}

/** Igual que SynergyService: cuentan las 8 celdas de alrededor. */
export function sourcesOf(tiles, x, z, id) {
  const wanted = TURRETS[id]?.synergy?.tile ?? [];
  return Object.entries(AROUND)
    .map(([dir, [dx, dz]]) => ({ dir, x: x + dx, z: z + dz, effect: at(tiles, x + dx, z + dz) }))
    .filter((s) => wanted.includes(s.effect));
}

/** Tamaño de la zona más grande que toca la torreta, o -1 si no tiene sinergia. No se suman zonas. */
export function turretTier(tiles, zones, x, z, id) {
  return sourcesOf(tiles, x, z, id).reduce((best, s) => Math.max(best, bonusTierOf(zones.get(`${s.x},${s.z}`).cells.length)), -1);
}

/** { amount: '+23%', what: 'fire rate' } */
export function bonusOf(id, tier) {
  const { tile, text } = TURRETS[id].synergy;
  const times = (tile.length > 3 ? TIER_BONUS_ANY : TIER_BONUS)[tier];
  const [, sign, number, percent, what] = text.match(/^([+x])([\d.]+)(%?)\s+(.*)$/);
  const base = Number(number);
  const value = sign === 'x' ? 1 + (base - 1) * times : base * times;
  return { amount: `${sign}${percent ? Math.round(value) : Number(value.toFixed(2))}${percent}`, what };
}
