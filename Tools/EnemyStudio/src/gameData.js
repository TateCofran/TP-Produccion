// Datos reales del juego para las pantallas de UI del estudio (HUD, Progression y Loadout).
// Fuente: Assets/Scriptable Object/{Turrets,Tiles,Enemies,Wave,Modifiers,Progression,Synergy} y EffectPaletteSO.
// Si cambia el balance en Unity, este es el único archivo que hay que tocar acá.

export const REALMS = {
  mortal: { name: 'Mortal Realm', essence: 'Mortal Essence', builds: 'tile' },
  shadow: { name: 'Shadow Realm', essence: 'Shadow Essence', builds: 'turret' },
};

export const AFFINITY_BONUS = 0.3;
export const OFFWORLD_PENALTY = 0.2;
export const CORE_MAX_HP = 10;
export const SWITCH_COOLDOWN = 10;
export const BAR_SPEED = 10; // % por segundo en el mundo activo (ShiftingWorldMechanic)
export const BAR_PASSIVE = 0.25; // fracción que carga el otro mundo
export const LANE_BONUS = 0.1;
export const CHARGE_PER_ESSENCE = 0.4; // % de barra
export const MODIFIER_INTERVAL = 5;
export const LEGENDARY_WAVES = [10, 20];
export const COLLECTION_MIN = 3; // piezas activadas que quedan como mínimo
export const CHOICES = 3; // cartas por elección, sin modificadores

export const levelMultiplier = (level) => 1 + 0.35 * Math.log2(level);

// DupeProgression.cs: 2 copias para Lv 2 y después x1,5 redondeado hacia arriba
export function addCopy(p) {
  p.copies++;
  if (p.copies < p.needed) return false;
  p.level++;
  p.copies = 0;
  p.needed = Math.ceil(p.needed * 1.5);
  return true;
}
export const newProgress = (level = 1, copies = 0) => {
  const p = { level: 1, copies: 0, needed: 2 };
  while (p.level < level) addCopy(p);
  p.copies = copies;
  return p;
};

// damage / range (celdas) / rate (disparos por segundo). affinity: 'mortal' | 'shadow' | null
export const TURRETS = {
  BasicTurret: { name: 'Basic', damage: 7, range: 2, rate: 1, affinity: 'mortal', unlock: 1, synergy: { tile: ['dps'], text: '+15% fire rate' } },
  FireTurret: { name: 'Fire', damage: 4, range: 3, rate: 1, affinity: 'shadow', unlock: 1, synergy: { tile: ['dps'], text: '+50% burn' } },
  TeslaTurret: { name: 'Tesla', damage: 4, range: 5, rate: 1, affinity: 'shadow', unlock: 1, synergy: { tile: ['stun'], text: '+30% damage to stunned' } },
  SniperTurret: { name: 'Sniper', damage: 17, range: 10, rate: 0.4, affinity: 'mortal', unlock: 2, synergy: { tile: ['slow'], text: '+30% damage' } },
  MortarTurret: { name: 'Mortar', damage: 14, range: 9, rate: 0.35, affinity: 'mortal', unlock: 3, synergy: { tile: ['slow', 'stun'], text: '+25% radius' } },
  BallistaTurret: { name: 'Ballista', damage: 10, range: 11, rate: 0.5, affinity: null, unlock: 4, synergy: { tile: ['slow'], text: '+25% damage' } },
  EnergyTurret: { name: 'Energy', damage: 2, range: 2, rate: 1, affinity: null, unlock: 5, synergy: { tile: ['dps', 'slow', 'stun', 'antiHeal'], text: '+20% energy' } },
  WarBannerTurret: { name: 'War Banner', damage: 0, range: 2.5, rate: 0, affinity: null, unlock: 6, synergy: { tile: ['dps', 'slow', 'stun', 'antiHeal'], text: '+1 cell of range' } },
  GuillotineTurret: { name: 'Guillotine', damage: 8, range: 5, rate: 0.25, affinity: 'shadow', unlock: 7, synergy: { tile: ['stun'], text: 'x1.5 health damage' } },
  PurifierTurret: { name: 'Purifier', damage: 8, range: 7, rate: 5, affinity: 'mortal', unlock: 8, synergy: { tile: ['antiHeal'], text: '+50% damage' } },
  RiftCannonTurret: { name: 'Rift Cannon', damage: 6, range: 7, rate: 1, affinity: 'shadow', unlock: 9, synergy: { tile: ['dps', 'slow', 'stun', 'antiHeal'], text: 'x1.5 charge' } },
};

export const TARGETING = ['Close Enemy', 'Far Enemy', 'More health', 'Less Health'];

export const EFFECTS = {
  basic: { label: 'Path only', color: '#b9ad95' },
  dps: { label: '5 damage per second', color: '#ff7a1a' },
  slow: { label: 'Slows 35%', color: '#3fd0ff' },
  stun: { label: 'Stuns 0.5 s', color: '#e8f0ff' },
  antiHeal: { label: 'Blocks healing', color: '#7bc043' },
};

// cells: TileLayout de 5x5, de arriba hacia abajo; '#' es camino. alt = segundo efecto de los híbridos (celdas 'o'); 'x' = camino sin efecto
const I = '..#../..#../..#../..#../..#..';
const L = '...../...../###../..#../..#..';
const T = '..#../..#../###../..#../..#..';
const X = '..#../..#../#####/..#../..#..';
export const TILES = {
  Up: { name: 'Straight', effect: 'basic', cells: I, unlock: 1 },
  Left: { name: 'Curve', effect: 'basic', cells: L, unlock: 1 },
  UpDPS: { name: 'Straight Damage', effect: 'dps', cells: I, unlock: 1 },
  UpSlow: { name: 'Straight Slow', effect: 'slow', cells: I, unlock: 2 },
  UpLeft: { name: 'T-Junction', effect: 'basic', cells: T, unlock: 2 },
  LeftDPS: { name: 'Curve Damage', effect: 'dps', cells: L, unlock: 3 },
  UpStun: { name: 'Straight Stun', effect: 'stun', cells: I, unlock: 3 },
  Serpent: { name: 'Serpent', effect: 'basic', cells: '..#../..###/....#/..###/..#..', unlock: 4 },
  LeftSlow: { name: 'Curve Slow', effect: 'slow', cells: L, unlock: 4 },
  ForkY: { name: 'Fork Y', effect: 'basic', cells: '...../...../##.##/.###./..#..', unlock: 5 },
  LeftStun: { name: 'Curve Stun', effect: 'stun', cells: L, unlock: 5 },
  DeadEnd: { name: 'Dead End', effect: 'basic', cells: '...../...../..#../..#../..#..', unlock: 6 },
  ForkT: { name: 'Fork', effect: 'basic', cells: '...../...../#####/..#../..#..', unlock: 6 },
  // Se coloca sobre un tile ya puesto: solo agrega la rama de la derecha
  Graft: { name: 'Graft', effect: 'basic', graft: true, cells: '..#../..#../..###/..#../..#..', unlock: 6 },
  HybridSlowDps: { name: 'Slow + Damage', effect: 'dps', alt: 'slow', cells: '..#../..#../..#../..o../..o..', unlock: 7 },
  UpLeftDPS: { name: 'T Damage', effect: 'dps', cells: T, unlock: 7 },
  UpLeftSlow: { name: 'T Slow', effect: 'slow', cells: T, unlock: 7 },
  HybridStunDps: { name: 'Stun + Damage', effect: 'dps', alt: 'stun', cells: '...../...../###../..#../..o..', unlock: 8 },
  UpLeftStun: { name: 'T Stun', effect: 'stun', cells: T, unlock: 8 },
  LeftAntiHeal: { name: 'Curve Anti-heal', effect: 'antiHeal', cells: L, unlock: 8 },
  Ring: { name: 'Ring', effect: 'basic', cells: '...../.###./##.##/.###./..#..', unlock: 9 },
  Cross: { name: 'Cross', effect: 'basic', cells: X, unlock: 9 },
  CrossDPS: { name: 'Cross Damage', effect: 'dps', cells: X, unlock: 9 },
  ForkFireIce: { name: 'Fork Fire Ice', effect: 'dps', alt: 'slow', cells: '...../...../##xoo/..x../..x..', unlock: 10 },
  CrossSlow: { name: 'Cross Slow', effect: 'slow', cells: X, unlock: 10 },
  CrossStun: { name: 'Cross Stun', effect: 'stun', cells: X, unlock: 10 },
};
/** Suma un carril: tiene más de una salida, o es un injerto. */
export const opensLane = (t) => {
  const r = t.cells.split('/');
  return Boolean(t.graft) || [r[0][2], r[2][0], r[2][4]].filter((c) => c !== '.').length > 1;
};
export const tileCellCount = (t) => (t.cells.match(/[#ox]/g) || []).length;

// realm: mundo al que pertenece. unlock 0 = disponible desde el comienzo.
// fx: lo que la simulación aplica de verdad (los que no lo tienen se muestran, pero no se ofrecen).
export const MODIFIERS = {
  N01: { name: 'Fast Builder', text: 'The tile bar fills 20% faster.', realm: 'mortal', unlock: 0, fx: { tileBar: 0.2 } },
  N02: { name: 'Wide Choice', text: 'One more tile option every time the tile bar fills.', realm: 'mortal', unlock: 0, fx: { tileOptions: 1 } },
  N04: { name: 'Burning Ground', text: 'Damage tiles deal 25% more damage.', realm: 'mortal', unlock: 0, fx: { tileDps: 0.25 } },
  N05: { name: 'Frozen Ground', text: 'Slow tiles slow 15% more.', realm: 'mortal', unlock: 2, fx: { tileSlow: 0.15 } },
  N06: { name: 'Shock Stones', text: 'Stun tiles stun for 0.3 more seconds.', realm: 'mortal', unlock: 3, fx: { tileStun: 0.3 } },
  N03: { name: 'Reroll', text: 'Reroll the tile options once per selection.', realm: 'mortal', unlock: 4 },
  N10: { name: 'Heavy Soil', text: 'All enemies move 8% slower.', realm: 'mortal', unlock: 5, fx: { enemySpeed: -0.08 } },
  N14: { name: 'Narrow Path', text: 'One less tile option, but the tile bar fills 35% faster.', realm: 'mortal', unlock: 6, fx: { tileOptions: -1, tileBar: 0.35 } },
  N07: { name: 'Toxic Trail', text: 'Basic path tiles deal 1 damage per hit.', realm: 'mortal', unlock: 7 },
  N08: { name: 'Lingering Curse', text: 'Slow and stun last 1 more second after leaving the tile.', realm: 'mortal', unlock: 8 },
  N11: { name: 'Fog Harvest', text: 'Each revealed fog tile grants 1 Mortal Essence.', realm: 'mortal', unlock: 8, fx: { fogEssence: 1 } },
  N12: { name: 'Pathfinder', text: 'Reward zones are always visible. Free copy rewards give 1 extra copy.', realm: 'mortal', unlock: 9 },
  N15: { name: 'Shift Charge', text: 'Switching to the Mortal Realm charges the tile bar by 15.', realm: 'mortal', unlock: 10, fx: { shiftCharge: 15 } },
  O01: { name: 'Fast Forge', text: 'The turret bar fills 20% faster.', realm: 'shadow', unlock: 0, fx: { turretBar: 0.2 } },
  O02: { name: 'Armory', text: 'One more turret option every time the turret bar fills.', realm: 'shadow', unlock: 0, fx: { turretOptions: 1 } },
  O03: { name: 'Sharpened', text: 'Turrets deal 15% more damage.', realm: 'shadow', unlock: 0, fx: { damage: 0.15 } },
  O04: { name: 'Overclock', text: 'Turrets fire 15% faster.', realm: 'shadow', unlock: 0, fx: { rate: 0.15 } },
  O05: { name: 'Eagle Eye', text: 'Turrets have 15% more range.', realm: 'shadow', unlock: 2, fx: { range: 0.15 } },
  O11: { name: 'Executioner', text: 'Turrets deal 50% more damage to enemies below 25% health.', realm: 'shadow', unlock: 3, fx: { execute: 0.5 } },
  O13: { name: 'Essence Reaper', text: 'Gain 25% more Shadow Essence.', realm: 'shadow', unlock: 4, fx: { shadowEssence: 0.25 } },
  O09: { name: 'Power Grid', text: 'Energy turrets generate 30% more energy.', realm: 'shadow', unlock: 5 },
  O06: { name: 'Wildfire', text: 'When a burning enemy dies, the burn spreads to the closest enemy.', realm: 'shadow', unlock: 6 },
  O07: { name: 'Chain Lightning', text: 'Tesla turrets hit one more enemy.', realm: 'shadow', unlock: 7 },
  O08: { name: 'Deadeye', text: 'Every 4th Sniper shot deals double damage.', realm: 'shadow', unlock: 8 },
  O12: { name: 'Boss Hunter', text: 'Turrets deal 30% more damage to mini bosses and bosses.', realm: 'shadow', unlock: 8, fx: { boss: 0.3 } },
  O14: { name: 'Blood Price', text: 'Turrets deal 40% more damage, but the core loses 3 max health.', realm: 'shadow', unlock: 9, fx: { damage: 0.4, coreMax: -3 } },
  O15: { name: 'Horde Bounty', text: '30% more enemies, but essences per kill are doubled.', realm: 'shadow', unlock: 10 },
  // Más chances de que salga algo: cada punto suma una vez el peso normal (2 = sale con peso triple)
  N16: { name: 'Scorched Path', text: 'Damage tiles are 3 times as likely to be offered.', realm: 'mortal', unlock: 3, fx: { oddsDps: 2 } },
  N17: { name: 'Frozen Path', text: 'Slow tiles are 3 times as likely to be offered.', realm: 'mortal', unlock: 4, fx: { oddsSlow: 2 } },
  N18: { name: 'Shocking Path', text: 'Stun tiles are 3 times as likely to be offered.', realm: 'mortal', unlock: 5, fx: { oddsStun: 2 } },
  N19: { name: 'Crossroads', text: 'Tiles that open a new lane are 3 times as likely to be offered.', realm: 'mortal', unlock: 6, fx: { oddsFork: 2 } },
  O16: { name: 'Specialist', text: 'Your highest level turret is 3 times as likely to be offered.', realm: 'shadow', unlock: 3, fx: { oddsBest: 2 } },
  O17: { name: 'Mortal Arms', text: 'Turrets of the Mortal Realm are 3 times as likely to be offered.', realm: 'shadow', unlock: 4, fx: { oddsMortal: 2 } },
  O18: { name: 'Shadow Arms', text: 'Turrets of the Shadow Realm are 3 times as likely to be offered.', realm: 'shadow', unlock: 5, fx: { oddsShadow: 2 } },
  LN1: { name: 'Unified Ground', text: 'Tiles with the same effect count as duplicates of each other.', realm: 'mortal', unlock: 7, legendary: true },
  LN2: { name: 'Cartographer', text: 'Fog is revealed 2 tiles around the whole path. Reward zones are always visible and Free copy rewards give 1 extra copy.', realm: 'mortal', unlock: 9, legendary: true },
  LN3: { name: 'Primal Ground', text: 'Tiles apply their normal and their flipped effect in both worlds.', realm: 'mortal', unlock: 10, legendary: true },
  LN4: { name: 'Endless Roads', text: 'One tile option always opens a new lane.', realm: 'mortal', unlock: 8, legendary: true, fx: { alwaysFork: 1 } },
  LO1: { name: 'Worldless', text: 'Turrets always get their affinity bonus and never their off-world penalty.', realm: 'shadow', unlock: 7, legendary: true, fx: { worldless: 1 } },
  LO2: { name: 'Rift Walker', text: 'The world switch cooldown is 80% shorter.', realm: 'shadow', unlock: 9, legendary: true, fx: { cooldown: -0.8 } },
  LO3: { name: 'Arsenal', text: 'Every turret you place adds 1 copy to every placed turret type.', realm: 'shadow', unlock: 10, legendary: true },
  LO4: { name: 'Signature', text: 'One turret option is always your highest level turret.', realm: 'shadow', unlock: 8, legendary: true, fx: { signature: 1 } },
};

// Lo que la carta dice de un vistazo: [número, qué mejora]. con: lo que cuesta. more: lo que no entra en el número.
// on: a qué piezas del jugador afecta ('turrets', un tipo de torreta o un efecto de tile).
export const MODIFIER_HERO = {
  N01: { hero: ['+20%', 'Tile bar speed'] },
  N02: { hero: ['+1', 'Tile option per choice'] },
  N03: { hero: ['1x', 'Reroll per tile choice'] },
  N04: { hero: ['+25%', 'Damage tile power'], on: 'dps' },
  N05: { hero: ['+15%', 'Slow tile power'], on: 'slow' },
  N06: { hero: ['+0.3s', 'Stun tile duration'], on: 'stun' },
  N07: { hero: ['+1', 'Damage per hit on basic paths'], on: 'basic' },
  N08: { hero: ['+1s', 'Slow and stun after leaving the tile'] },
  N10: { hero: ['-8%', 'Enemy speed'] },
  N11: { hero: ['+1', 'Mortal Essence per fog tile'] },
  N12: { hero: ['+1', 'Copy from Free copy zones'], more: 'Reward zones are always visible' },
  N14: { hero: ['+35%', 'Tile bar speed'], con: '-1 tile option' },
  N15: { hero: ['+15', 'Tile bar when entering Mortal'] },
  O01: { hero: ['+20%', 'Turret bar speed'] },
  O02: { hero: ['+1', 'Turret option per choice'] },
  O03: { hero: ['+15%', 'Turret damage'], on: 'turrets' },
  O04: { hero: ['+15%', 'Turret fire rate'], on: 'turrets' },
  O05: { hero: ['+15%', 'Turret range'], on: 'turrets' },
  O06: { hero: ['', 'Burn spreads when its target dies'], on: 'FireTurret' },
  O07: { hero: ['+1', 'Tesla target'], on: 'TeslaTurret' },
  O08: { hero: ['x2', 'Damage every 4th Sniper shot'], on: 'SniperTurret' },
  O09: { hero: ['+30%', 'Energy from energy turrets'] },
  O11: { hero: ['+50%', 'Damage below 25% health'], on: 'turrets' },
  O12: { hero: ['+30%', 'Damage to bosses and mini bosses'], on: 'turrets' },
  O13: { hero: ['+25%', 'Shadow Essence'] },
  O14: { hero: ['+40%', 'Turret damage'], con: '-3 core max health', on: 'turrets' },
  O15: { hero: ['x2', 'Essence per kill'], con: '+30% enemies' },
  N16: { hero: ['x3', 'Chance of damage tiles'], on: 'dps' },
  N17: { hero: ['x3', 'Chance of slow tiles'], on: 'slow' },
  N18: { hero: ['x3', 'Chance of stun tiles'], on: 'stun' },
  N19: { hero: ['x3', 'Chance of fork tiles'], on: 'fork' },
  O16: { hero: ['x3', 'Chance of your highest level turret'], on: 'best' },
  O17: { hero: ['x3', 'Chance of Mortal turrets'], on: 'mortal' },
  O18: { hero: ['x3', 'Chance of Shadow turrets'], on: 'shadow' },
  LN1: { hero: ['', 'Tiles with the same effect level up together'] },
  LN2: { hero: ['2', 'Tiles of fog cleared around the path'], more: 'Zones always visible, +1 free copy' },
  LN3: { hero: ['', 'Tiles use both effects in both realms'] },
  LN4: { hero: ['1', 'Tile option always opens a new lane'], on: 'fork' },
  LO1: { hero: ['+30%', 'Affinity bonus in both realms'], more: 'No off-world penalty', on: 'turrets' },
  LO2: { hero: ['-80%', 'Realm switch cooldown'] },
  LO3: { hero: ['+1', 'Copy of every placed turret type'], more: 'Each time you place a turret', on: 'turrets' },
  LO4: { hero: ['1', 'Turret option is always your highest level turret'], on: 'best' },
};

// speed en celdas por segundo
export const ENEMIES = {
  GoblinMinion: { name: 'Minion', hp: 20, speed: 1, core: 1, essence: 1 },
  GoblinSprint: { name: 'Sprint', hp: 15, speed: 2, core: 1, essence: 1 },
  BigGoblin: { name: 'Big Goblin', hp: 100, speed: 0.5, core: 3, essence: 3 },
  MiniBossGoblin: { name: 'MiniBoss Goblin', hp: 250, speed: 0.8, core: 5, essence: 15, boss: 'mini' },
  BossGoblin: { name: 'Boss Goblin', hp: 2500, speed: 0.5, core: 100, essence: 50, boss: 'boss' },
};

export const TOTAL_WAVES = 30;
export const ZONE_1 = {
  name: 'Zone 1',
  faction: 'Goblins',
  waves: [
    { GoblinMinion: 10 },
    { GoblinSprint: 1, GoblinMinion: 10, BigGoblin: 1 },
    { GoblinSprint: 10 },
    { GoblinSprint: 3, GoblinMinion: 10 },
    { GoblinMinion: 13, MiniBossGoblin: 1 },
    { BigGoblin: 6, GoblinMinion: 12 },
    { BigGoblin: 4, GoblinMinion: 13, GoblinSprint: 4 },
    { GoblinSprint: 18, GoblinMinion: 2 },
    { BigGoblin: 2, MiniBossGoblin: 1, GoblinMinion: 10, GoblinSprint: 6 },
    { GoblinSprint: 7, GoblinMinion: 18, BigGoblin: 10, BossGoblin: 1 },
  ],
};

export const MAX_ACCOUNT_LEVEL = 10;
export const xpForNext = (level) => 20 * level * level; // 20, 80, 180, 320, 500...

/** Todo lo que se desbloquea en un nivel de cuenta para un mundo. */
export function unlocksAt(realm, level) {
  const items = [];
  const add = (type, table) => {
    for (const [id, d] of Object.entries(table)) {
      if (d.unlock === level && (type !== 'modifier' || d.realm === realm)) items.push({ type, id, ...d });
    }
  };
  if (realm === 'mortal') add('tile', TILES);
  else add('turret', TURRETS);
  add('modifier', MODIFIERS);
  return items;
}

/** Entre n cartas distintas, la probabilidad de que salga al menos una de las buscadas. items: [{ w, hit }] */
export function chanceOf(items, n) {
  const groups = new Map(); // las no buscadas, agrupadas por peso
  let hits = 0;
  for (const { w, hit } of items) hit ? (hits += w) : groups.set(w, (groups.get(w) || 0) + 1);
  const none = (left) => {
    if (!left) return 1;
    let total = hits;
    for (const [w, count] of groups) total += w * count;
    if (!total) return 1;
    let p = 0;
    for (const [w, count] of [...groups]) {
      if (!count) continue;
      groups.set(w, count - 1);
      p += ((w * count) / total) * none(left - 1);
      groups.set(w, count);
    }
    return p;
  };
  return hits ? 1 - none(Math.min(n, items.length)) : 0;
}

// --- Cuenta de prueba (nivel y colección), compartida entre el Hub y la Simulación ---
// Todo lo desbloqueado está activado; se guarda solo lo que el jugador apagó.
const KEY = 'voxelStudio.account';
const DEFAULT_ACCOUNT = { level: 4 };
export const COLLECTION = { tiles: TILES, turrets: TURRETS };

function sanitize(acc) {
  const level = Math.min(MAX_ACCOUNT_LEVEL, Math.max(1, Number(acc.level) || 1));
  const clean = { level, off: {} };
  for (const [kind, table] of Object.entries(COLLECTION)) {
    const open = Object.keys(table).filter((id) => table[id].unlock <= level);
    const off = Array.isArray(acc.off?.[kind]) ? open.filter((id) => acc.off[kind].includes(id)) : [];
    // Al bajar de nivel pueden quedar muy pocas: se vuelven a activar las primeras
    while (open.length - off.length < COLLECTION_MIN) off.shift();
    clean.off[kind] = off;
    clean[kind] = open.filter((id) => !off.includes(id));
  }
  return clean;
}
export function loadAccount() {
  try {
    return sanitize({ ...DEFAULT_ACCOUNT, ...JSON.parse(localStorage.getItem(KEY) || '{}') });
  } catch {
    return sanitize(DEFAULT_ACCOUNT);
  }
}
export function saveAccount(acc) {
  const clean = sanitize(acc);
  localStorage.setItem(KEY, JSON.stringify({ level: clean.level, off: clean.off }));
  return clean;
}
