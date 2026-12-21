import {
  buildBigGoblin,
  buildBossGoblin,
  buildGoblinMinion,
  buildGoblinSprint,
  buildMiniBossGoblin,
} from './enemiesZone1.js';
import {
  buildCaballeroNegro,
  buildCalavera,
  buildEsqueleto,
  buildMagoEsqueleto,
  buildNigromante,
} from './enemiesZone2.js';
import {
  buildAngelCaido,
  buildOjoMaligno,
  buildPesadilla,
  buildProgenitor,
  buildVampiro,
} from './enemiesZone3.js';
import {
  buildBallistaTurret,
  buildBasicTurret,
  buildEnergyTurret,
  buildFireTurret,
  buildMortarTurret,
  buildSniperTurret,
  buildTeslaTurret,
} from './turretsCore.js';
import {
  buildGuillotineTurret,
  buildPurifierTurret,
  buildReaperTurret,
  buildRiftCannonTurret,
  buildWarBannerTurret,
  buildWardenTurret,
} from './turretsSpecial.js';
import {
  buildCellGrassFull,
  buildCellPathAntiHealFull,
  buildCellPathBasicFull,
  buildCellPathDpsFull,
  buildCellPathHybridFull,
  buildCellPathSlowFull,
  buildCellPathStunFull,
  buildTileAntiHeal,
  buildTileBasicCorner,
  buildTileBasicCross,
  buildTileBasicFork,
  buildTileBasicStraight,
  buildTileCore,
  buildTileDps,
  buildTileGrass,
  buildTileHybridSlowDps,
  buildTilePortal,
  buildTileSlow,
  buildTileStun,
} from './tilesVoxel.js';

/**
 * Catálogo completo de los 40 modelos Voxel del proyecto Shadow Realms:
 *  - 15 Enemigos (Zona 1, Zona 2, Zona 3)
 *  - 13 Torretas (Database.asset)
 *  - 12 Tiles modulares 2m x 2m (Grass, Caminos, Efectos, Core, Portal)
 */
export const MODELS = [
  // --- ZONA 1: Horda Goblin ---
  { id: 'GoblinMinion',   label: 'Goblin Minion',    category: 'Enemies', group: 'Zona 1', defaultZone: 'Zona 1', accent: '#62b846', build: buildGoblinMinion },
  { id: 'GoblinSprint',   label: 'Goblin Sprint',    category: 'Enemies', group: 'Zona 1', defaultZone: 'Zona 1', accent: '#f2a629', build: buildGoblinSprint },
  { id: 'BigGoblin',      label: 'Big Goblin',       category: 'Enemies', group: 'Zona 1', defaultZone: 'Zona 1', accent: '#4c8038', build: buildBigGoblin },
  { id: 'MiniBossGoblin', label: 'Mini-Boss Goblin', category: 'Enemies', group: 'Zona 1', defaultZone: 'Zona 1', accent: '#3ad6ff', build: buildMiniBossGoblin },
  { id: 'BossGoblin',     label: 'Rey Orco (Boss)',  category: 'Enemies', group: 'Zona 1', defaultZone: 'Zona 1', accent: '#e04238', build: buildBossGoblin },

  // --- ZONA 2: Legión No-Muerta ---
  { id: 'Esqueleto',      label: 'Esqueleto',        category: 'Enemies', group: 'Zona 2', defaultZone: 'Zona 2', accent: '#d8d0bc', build: buildEsqueleto },
  { id: 'Calavera',       label: 'Calavera',         category: 'Enemies', group: 'Zona 2', defaultZone: 'Zona 2', accent: '#45ffaa', build: buildCalavera },
  { id: 'MagoEsqueleto',  label: 'Mago Esqueleto',   category: 'Enemies', group: 'Zona 2', defaultZone: 'Zona 2', accent: '#7c4dcc', build: buildMagoEsqueleto },
  { id: 'CaballeroNegro', label: 'Caballero Negro',  category: 'Enemies', group: 'Zona 2', defaultZone: 'Zona 2', accent: '#d4a83a', build: buildCaballeroNegro },
  { id: 'Nigromante',     label: 'Nigromante (Boss)',category: 'Enemies', group: 'Zona 2', defaultZone: 'Zona 2', accent: '#42ff7a', build: buildNigromante },

  // --- ZONA 3: Vampiros & Pesadillas ---
  { id: 'Vampiro',        label: 'Vampiro',          category: 'Enemies', group: 'Zona 3', defaultZone: 'Zona 3', accent: '#c42434', build: buildVampiro },
  { id: 'Pesadilla',      label: 'Pesadilla',        category: 'Enemies', group: 'Zona 3', defaultZone: 'Zona 3', accent: '#d938ff', build: buildPesadilla },
  { id: 'OjoMaligno',     label: 'Ojo Maligno',      category: 'Enemies', group: 'Zona 3', defaultZone: 'Zona 3', accent: '#ff5238', build: buildOjoMaligno },
  { id: 'Progenitor',     label: 'Progenitor',       category: 'Enemies', group: 'Zona 3', defaultZone: 'Zona 3', accent: '#ff2b45', build: buildProgenitor },
  { id: 'AngelCaido',     label: 'Ángel Caído (Boss)',category: 'Enemies', group: 'Zona 3', defaultZone: 'Zona 3', accent: '#ff3b6b', build: buildAngelCaido },

  // --- TORRETAS (13) ---
  { id: 'BasicTurret',      label: 'Basic Turret',      category: 'Turrets', group: 'Torretas', defaultZone: '', accent: '#45b8ff', build: buildBasicTurret },
  { id: 'FireTurret',       label: 'Fire Turret',       category: 'Turrets', group: 'Torretas', defaultZone: '', accent: '#ff6a1a', build: buildFireTurret },
  { id: 'TeslaTurret',      label: 'Tesla Turret',      category: 'Turrets', group: 'Torretas', defaultZone: '', accent: '#55f0ff', build: buildTeslaTurret },
  { id: 'SniperTurret',     label: 'Sniper Turret',     category: 'Turrets', group: 'Torretas', defaultZone: '', accent: '#45d4ff', build: buildSniperTurret },
  { id: 'EnergyTurret',     label: 'Energy Generator',  category: 'Turrets', group: 'Torretas', defaultZone: '', accent: '#ffd54a', build: buildEnergyTurret },
  { id: 'BallistaTurret',   label: 'Ballista',          category: 'Turrets', group: 'Torretas', defaultZone: '', accent: '#b8763e', build: buildBallistaTurret },
  { id: 'MortarTurret',     label: 'Mortar',            category: 'Turrets', group: 'Torretas', defaultZone: '', accent: '#8e99a8', build: buildMortarTurret },
  { id: 'RiftCannonTurret', label: 'Rift Cannon',       category: 'Turrets', group: 'Torretas', defaultZone: '', accent: '#e048ff', build: buildRiftCannonTurret },
  { id: 'WarBannerTurret',  label: 'War Banner',        category: 'Turrets', group: 'Torretas', defaultZone: '', accent: '#d9363e', build: buildWarBannerTurret },
  { id: 'PurifierTurret',   label: 'Purifier',          category: 'Turrets', group: 'Torretas', defaultZone: '', accent: '#ffe678', build: buildPurifierTurret },
  { id: 'GuillotineTurret', label: 'Guillotine',        category: 'Turrets', group: 'Torretas', defaultZone: '', accent: '#c9d4e3', build: buildGuillotineTurret },
  { id: 'ReaperTurret',     label: 'Reaper',            category: 'Turrets', group: 'Torretas', defaultZone: '', accent: '#42ff96', build: buildReaperTurret },
  { id: 'WardenTurret',     label: 'Warden',            category: 'Turrets', group: 'Torretas', defaultZone: '', accent: '#55d8ff', build: buildWardenTurret },

  // --- TILES MODULARES 2m × 2m (12) ---
  { id: 'TileGrass',              label: 'Tile Pasto (Slot)',  category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#4c6644', build: buildTileGrass },
  { id: 'TilePathBasic_Straight', label: 'Camino Recto',       category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#c7bfb0', build: buildTileBasicStraight },
  { id: 'TilePathBasic_Corner',   label: 'Camino Curva',       category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#b8ae9e', build: buildTileBasicCorner },
  { id: 'TilePathBasic_ForkT',    label: 'Camino Bifurcación', category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#b8ae9e', build: buildTileBasicFork },
  { id: 'TilePathBasic_Cross',    label: 'Camino Cruce (+)',   category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#d6c79c', build: buildTileBasicCross },
  { id: 'TilePath_DPS',           label: 'Tile DPS (Lava)',    category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#d93333', build: buildTileDps },
  { id: 'TilePath_Slow',          label: 'Tile Slow (Hielo)',  category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#73ccff', build: buildTileSlow },
  { id: 'TilePath_Stun',          label: 'Tile Stun (Rayo)',   category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#ffd933', build: buildTileStun },
  { id: 'TilePath_AntiHeal',      label: 'Tile Anti-Heal',     category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#9945d9', build: buildTileAntiHeal },
  { id: 'TilePath_HybridSlowDps', label: 'Tile Híbrido (Ice+DPS)', category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#ff7b4a', build: buildTileHybridSlowDps },
  { id: 'TileCore',               label: 'Tile Núcleo (Core)', category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#55e4ff', build: buildTileCore },
  { id: 'TilePortal',             label: 'Tile Portal (Spawn)',category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#d83bff', build: buildTilePortal },

  // --- CELDAS 1x1 CONTINUAS PARA GRILLA DE UNITY (7) ---
  { id: 'CellGrass_Full',         label: 'Celda Pasto 1x1',    category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#4c6644', build: buildCellGrassFull },
  { id: 'CellPathBasic_Full',     label: 'Celda Camino 1x1',   category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#c7bfb0', build: buildCellPathBasicFull },
  { id: 'CellPathDps_Full',       label: 'Celda DPS 1x1',      category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#d93333', build: buildCellPathDpsFull },
  { id: 'CellPathSlow_Full',      label: 'Celda Slow 1x1',     category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#73ccff', build: buildCellPathSlowFull },
  { id: 'CellPathStun_Full',      label: 'Celda Stun 1x1',     category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#ffd933', build: buildCellPathStunFull },
  { id: 'CellPathAntiHeal_Full',  label: 'Celda Anti-Heal 1x1',category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#9945d9', build: buildCellPathAntiHealFull },
  { id: 'CellPathHybrid_Full',    label: 'Celda Exposure 1x1', category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#d832a8', build: buildCellPathHybridFull },
];
