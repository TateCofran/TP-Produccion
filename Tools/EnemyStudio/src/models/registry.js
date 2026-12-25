import * as zone4 from './enemiesZone4.js';
import * as zone5 from './enemiesZone5.js';
import * as powerFx from './powerFx.js';
import * as shrines from './shrinesVoxel.js';
import * as props from './zoneProps.js';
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
  buildCellGrassFlowers,
  buildCellGrassRocks,
  buildCellGrassDirt,
  buildCellGrassTall,
  buildCellGrassMushrooms,
  buildCellGrassClover,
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
import {
  buildBallistaImpact,
  buildBasicImpact,
  buildEnergyPulse,
  buildFireBurn,
  buildFireImpact,
  buildGuillotineHeavyImpact,
  buildGuillotineImpact,
  buildMortarImpact,
  buildMortarMarker,
  buildPurifierHit,
  buildPurifierImpact,
  buildPurifierShieldBreak,
  buildReaperImpact,
  buildReaperKill,
  buildRiftCannonImpact1,
  buildRiftCannonImpact2,
  buildRiftCannonImpact3,
  buildSniperCritImpact,
  buildSniperImpact,
  buildTeslaImpact,
  buildTeslaShock,
  buildWarBannerPulse,
  buildWardenPulse,
} from './impactsVoxel.js';
import {
  buildDeathSpawn,
  buildEMPBlast,
  buildHealAuraPulse,
  buildHealReceived,
  buildLinkedShieldActive,
  buildLinkedShieldSpawn,
  buildRevive,
  buildSelfHeal,
  buildShieldActive,
  buildShieldAuraPulse,
  buildShieldBreak,
  buildShieldLink,
  buildShieldUp,
  buildSoulDrain,
  buildSpeedAuraPulse,
  buildSpeedBuff,
  buildSprint,
  buildSummonPortal,
  buildTurretDestroyed,
  buildTurretDisabled,
} from './abilitiesVoxel.js';

/**
 * Catálogo completo de los 127 modelos Voxel del proyecto Shadow Realms:
 *  - 26 Enemigos (Zonas 1 a 5 y jefe final)
 *  - 13 Torretas (Database.asset)
 *  - 19 Tiles (12 modulares 2m×2m + 7 celdas 1×1 continuas)
 *  - 23 Impactos y estados de torretas (Assets/Models/Impacts/)
 *  - 32 Habilidades y estados de enemigos (Assets/Models/Abilities/)
 *  - 5 Santuarios (Assets/Models/Shrines/) y 15 decorados de zona (Assets/Models/Props/)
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

  // --- ZONA 4: Forja de ceniza ---
  { id: 'Diablillo', label: 'Diablillo', category: 'Enemies', group: 'Zona 4', defaultZone: 'Zona 4', accent: '#ff9a40', build: zone4.buildDiablillo },
  { id: 'SabuesoBrasas', label: 'Sabueso de Brasas', category: 'Enemies', group: 'Zona 4', defaultZone: 'Zona 4', accent: '#ff7a1f', build: zone4.buildSabuesoBrasas },
  { id: 'BrutoMagma', label: 'Bruto de Magma', category: 'Enemies', group: 'Zona 4', defaultZone: 'Zona 4', accent: '#ff5a1f', build: zone4.buildBrutoMagma },
  { id: 'VerdugoHierro', label: 'Verdugo de Hierro', category: 'Enemies', group: 'Zona 4', defaultZone: 'Zona 4', accent: '#cf8f3a', build: zone4.buildVerdugoHierro },
  { id: 'ReyForjador', label: 'Rey Forjador (Boss)', category: 'Enemies', group: 'Zona 4', defaultZone: 'Zona 4', accent: '#ffb03a', build: zone4.buildReyForjador },

  // --- ZONA 5: La Grieta ---
  { id: 'Acechante', label: 'Acechante', category: 'Enemies', group: 'Zona 5', defaultZone: 'Zona 5', accent: '#e04bc8', build: zone5.buildAcechante },
  { id: 'MedusaVacio', label: 'Medusa del Vacío', category: 'Enemies', group: 'Zona 5', defaultZone: 'Zona 5', accent: '#59e6e0', build: zone5.buildMedusaVacio },
  { id: 'CentinelaCristal', label: 'Centinela de Cristal', category: 'Enemies', group: 'Zona 5', defaultZone: 'Zona 5', accent: '#8ffcf6', build: zone5.buildCentinelaCristal },
  { id: 'HeraldoGrieta', label: 'Heraldo de la Grieta', category: 'Enemies', group: 'Zona 5', defaultZone: 'Zona 5', accent: '#d8ac4c', build: zone5.buildHeraldoGrieta },
  { id: 'Devorador', label: 'Devorador (Boss)', category: 'Enemies', group: 'Zona 5', defaultZone: 'Zona 5', accent: '#c05cff', build: zone5.buildDevorador },

  // --- JEFE FINAL ---
  { id: 'ReyEscindido', label: 'Rey Escindido (Final)', category: 'Enemies', group: 'Final', defaultZone: 'Final', accent: '#ffe08a', build: zone5.buildReyEscindido },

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
  { id: 'TilePath_Stun',          label: 'Tile Stun (Rayo)',   category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#e8f0ff', build: buildTileStun },
  { id: 'TilePath_AntiHeal',      label: 'Tile Anti-Heal',     category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#7bc043', build: buildTileAntiHeal },
  { id: 'TilePath_HybridSlowDps', label: 'Tile Híbrido (Ice+DPS)', category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#ff7b4a', build: buildTileHybridSlowDps },
  { id: 'TileCore',               label: 'Núcleo (tile propio)', category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#55e4ff', gridScale: 0.21, build: buildTileCore },
  { id: 'TilePortal',             label: 'Tile Portal (Spawn)',category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#d83bff', build: buildTilePortal },

  // --- CELDAS 1x1 CONTINUAS PARA GRILLA DE UNITY (13) ---
  { id: 'CellGrass_Full',         label: 'Celda Pasto 1x1',    category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#4c6644', build: buildCellGrassFull },
  { id: 'CellGrass_Flowers', label: 'Celda Pasto · Flores', category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#f0eee8', build: buildCellGrassFlowers },
  { id: 'CellGrass_Rocks', label: 'Celda Pasto · Piedras', category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#8b8172', build: buildCellGrassRocks },
  { id: 'CellGrass_Dirt', label: 'Celda Pasto · Tierra', category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#5f4a37', build: buildCellGrassDirt },
  { id: 'CellGrass_Tall', label: 'Celda Pasto · Pasto alto', category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#6d9150', build: buildCellGrassTall },
  { id: 'CellGrass_Mushrooms', label: 'Celda Pasto · Hongos', category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#d93333', build: buildCellGrassMushrooms },
  { id: 'CellGrass_Clover', label: 'Celda Pasto · Trébol', category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#4c6644', build: buildCellGrassClover },
  { id: 'CellPathBasic_Full',     label: 'Celda Camino 1x1',   category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#c7bfb0', build: buildCellPathBasicFull },
  { id: 'CellPathDps_Full',       label: 'Celda DPS 1x1',      category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#d93333', build: buildCellPathDpsFull },
  { id: 'CellPathSlow_Full',      label: 'Celda Slow 1x1',     category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#73ccff', build: buildCellPathSlowFull },
  { id: 'CellPathStun_Full',      label: 'Celda Stun 1x1',     category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#e8f0ff', build: buildCellPathStunFull },
  { id: 'CellPathAntiHeal_Full',  label: 'Celda Anti-Heal 1x1',category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#7bc043', build: buildCellPathAntiHealFull },
  { id: 'CellPathHybrid_Full',    label: 'Celda Exposure 1x1', category: 'Tiles', group: 'Tiles', defaultZone: '', accent: '#d832a8', build: buildCellPathHybridFull },

  // --- IMPACTOS Y ESTADOS DE TORRETAS (23) -> Assets/Models/Impacts/ ---
  { id: 'BasicImpact',            label: 'Basic Impact',       category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#45b8ff', build: buildBasicImpact },
  { id: 'SniperImpact',           label: 'Sniper Impact',      category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#45d4ff', build: buildSniperImpact },
  { id: 'SniperCritImpact',       label: 'Sniper Crit Impact', category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#7ceeff', build: buildSniperCritImpact },
  { id: 'FireImpact',             label: 'Fire Impact',        category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#ff6a1a', build: buildFireImpact },
  { id: 'FireBurn',               label: 'Fire Burn (Loop)',   category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#ffd23f', build: buildFireBurn },
  { id: 'TeslaImpact',            label: 'Tesla Impact',       category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#55f0ff', build: buildTeslaImpact },
  { id: 'TeslaShock',             label: 'Tesla Shock (Loop)', category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#80f8ff', build: buildTeslaShock },
  { id: 'BallistaImpact',         label: 'Ballista Impact',    category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#b8763e', build: buildBallistaImpact },
  { id: 'MortarImpact',           label: 'Mortar Impact (r=1.5)', category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#ff7b24', gridScale: 0.68, previewRadius: 2.1, build: buildMortarImpact },
  { id: 'MortarMarker',           label: 'Mortar Marker (Loop)',  category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#ff9632', gridScale: 0.68, previewRadius: 2.1, build: buildMortarMarker },
  { id: 'RiftCannonImpact_1',     label: 'Rift Impact T1',     category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#e048ff', build: buildRiftCannonImpact1 },
  { id: 'RiftCannonImpact_2',     label: 'Rift Impact T2',     category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#eb6eff', build: buildRiftCannonImpact2 },
  { id: 'RiftCannonImpact_3',     label: 'Rift Impact T3',     category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#f599ff', build: buildRiftCannonImpact3 },
  { id: 'PurifierImpact',         label: 'Purifier Impact',    category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#ffe678', build: buildPurifierImpact },
  { id: 'PurifierHit',            label: 'Purifier Hit (Loop)',category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#ffd84d', build: buildPurifierHit },
  { id: 'PurifierShieldBreak',    label: 'Purifier ShieldBreak',category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#fff0a6', build: buildPurifierShieldBreak },
  { id: 'GuillotineImpact',       label: 'Guillotine Impact',  category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#ff3b48', build: buildGuillotineImpact },
  { id: 'GuillotineHeavyImpact',  label: 'Guillotine Heavy',   category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#d91c2b', build: buildGuillotineHeavyImpact },
  { id: 'ReaperImpact',           label: 'Reaper Impact',      category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#32d882', build: buildReaperImpact },
  { id: 'ReaperKill',             label: 'Reaper Kill (Alma)', category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#42ff96', build: buildReaperKill },
  { id: 'EnergyPulse',            label: 'Energy Pulse',       category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#ffd54a', build: buildEnergyPulse },
  { id: 'WarBannerPulse',         label: 'War Banner Pulse (r=2.5)', category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#ffbf40', gridScale: 0.45, previewRadius: 2.8, build: buildWarBannerPulse },
  { id: 'WardenPulse',            label: 'Warden Pulse (r=2.5)', category: 'Impacts', group: 'Impactos', defaultZone: '', accent: '#55d8ff', gridScale: 0.45, previewRadius: 2.8, build: buildWardenPulse },

  // --- HABILIDADES Y ESTADOS DE ENEMIGOS (32) -> Assets/Models/Abilities/ ---
  { id: 'EMPBlast',               label: 'EMP Blast (r=20)',      category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#ffe135', gridScale: 0.06, previewRadius: 18, build: buildEMPBlast },
  { id: 'TurretDisabled',         label: 'Turret Disabled (Loop)',category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#ffd84a', build: buildTurretDisabled },
  { id: 'TurretDestroyed',        label: 'Turret Destroyed',      category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#ff7034', build: buildTurretDestroyed },
  { id: 'HealAuraPulse',          label: 'Heal Aura (r=5)',       category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#3ae87b', gridScale: 0.24, previewRadius: 5.0, build: buildHealAuraPulse },
  { id: 'HealReceived',           label: 'Heal Received',         category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#52ff96', build: buildHealReceived },
  { id: 'SelfHeal',               label: 'Self Heal',             category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#38e67a', build: buildSelfHeal },
  { id: 'SoulDrain',              label: 'Soul Drain (0→+Z)',     category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#45ff98', build: buildSoulDrain },
  { id: 'ShieldAuraPulse',        label: 'Shield Aura (r=5)',     category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#3dd4ff', gridScale: 0.24, previewRadius: 5.0, build: buildShieldAuraPulse },
  { id: 'ShieldActive',           label: 'Shield Active (Loop)',  category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#52e0ff', build: buildShieldActive },
  { id: 'ShieldUp',               label: 'Shield Up',             category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#6be8ff', build: buildShieldUp },
  { id: 'ShieldBreak',            label: 'Shield Break',          category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#99f2ff', build: buildShieldBreak },
  { id: 'LinkedShieldSpawn',      label: 'Linked Shield Spawn',   category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#36c9ff', build: buildLinkedShieldSpawn },
  { id: 'LinkedShieldActive',     label: 'Linked Shield (Loop)',  category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#48dcff', build: buildLinkedShieldActive },
  { id: 'ShieldLink',             label: 'Shield Link (0→+Z)',    category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#60e6ff', build: buildShieldLink },
  { id: 'Revive',                 label: 'Revive (2nd Life)',     category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#fff08a', build: buildRevive },
  { id: 'SummonPortal',           label: 'Summon Portal',         category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#b84dff', build: buildSummonPortal },
  { id: 'DeathSpawn',             label: 'Death Spawn',           category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#c95aff', build: buildDeathSpawn },
  { id: 'Sprint',                 label: 'Sprint (Loop)',         category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#fff4a8', build: buildSprint },
  { id: 'SpeedAuraPulse',         label: 'Speed Aura (r=5)',      category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#ffe66d', gridScale: 0.24, previewRadius: 5.0, build: buildSpeedAuraPulse },
  { id: 'SpeedBuff',              label: 'Speed Buff (Loop)',     category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#fff099', build: buildSpeedBuff },

  // Zonas 4 y 5 y jefe final: van con la animación de cada enemigo (src/powers.js)
  { id: 'EmberLeap', label: 'Ember Leap (Diablillo)', category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#ff9a40', gridScale: 0.28, previewRadius: 3, build: powerFx.buildEmberLeap },
  { id: 'PackHowl', label: 'Pack Howl (Sabueso, r=5)', category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#ff7a1f', gridScale: 0.24, previewRadius: 5, build: powerFx.buildPackHowl },
  { id: 'MagmaShell', label: 'Magma Shell (Bruto)', category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#ff5a1f', gridScale: 0.6, previewRadius: 2, build: powerFx.buildMagmaShell },
  { id: 'ExecutionerWhirl', label: 'Executioner\'s Whirl (Verdugo)', category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#cf8f3a', gridScale: 0.3, previewRadius: 5, build: powerFx.buildExecutionerWhirl },
  { id: 'AnvilQuake', label: 'Anvil Quake (Rey Forjador, r=10)', category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#ffb03a', gridScale: 0.12, previewRadius: 10, build: powerFx.buildAnvilQuake },
  { id: 'RiftStep', label: 'Rift Step (Acechante)', category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#e04bc8', gridScale: 0.24, previewRadius: 3.5, build: powerFx.buildRiftStep },
  { id: 'VoidBloom', label: 'Void Bloom (Medusa, r=5)', category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#32d882', gridScale: 0.24, previewRadius: 5, build: powerFx.buildVoidBloom },
  { id: 'CrystalBulwark', label: 'Crystal Bulwark (Centinela)', category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#8ffcf6', gridScale: 0.6, previewRadius: 2, build: powerFx.buildCrystalBulwark },
  { id: 'RiftGate', label: 'Rift Gate (Heraldo)', category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#d8ac4c', gridScale: 0.4, previewRadius: 4, build: powerFx.buildRiftGate },
  { id: 'VoidMaw', label: 'Void Maw (Devorador, r=10)', category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#c05cff', gridScale: 0.16, previewRadius: 8, build: powerFx.buildVoidMaw },
  { id: 'RangeDrained', label: 'Range Drained (Loop)', category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#a05cff', gridScale: 0.6, previewRadius: 2, build: powerFx.buildRangeDrained },
  { id: 'SunderedCrown', label: 'Sundered Crown (Rey Escindido)', category: 'Abilities', group: 'Habilidades', defaultZone: '', accent: '#ffe08a', gridScale: 0.24, previewRadius: 5, build: powerFx.buildSunderedCrown },

  // --- SANTUARIOS Y GUARIDA (3x3 celdas) -> Assets/Models/Shrines/ ---
  { id: 'ShrineForge', label: 'Santuario · Forja', category: 'Shrines', group: 'Santuarios', defaultZone: '', accent: '#ff8a2a', gridScale: 0.4, build: shrines.buildShrineForge },
  { id: 'ShrineWatchtower', label: 'Santuario · Torre de vigía', category: 'Shrines', group: 'Santuarios', defaultZone: '', accent: '#5cd8ff', gridScale: 0.4, build: shrines.buildShrineWatchtower },
  { id: 'ShrineGraveyard', label: 'Santuario · Cementerio', category: 'Shrines', group: 'Santuarios', defaultZone: '', accent: '#4dffa0', gridScale: 0.4, build: shrines.buildShrineGraveyard },
  { id: 'ShrineObelisk', label: 'Santuario · Obelisco', category: 'Shrines', group: 'Santuarios', defaultZone: '', accent: '#c07cff', gridScale: 0.4, build: shrines.buildShrineObelisk },
  { id: 'BossLair', label: 'Guarida del jefe', category: 'Shrines', group: 'Santuarios', defaultZone: '', accent: '#ff4a4a', gridScale: 0.4, build: shrines.buildBossLair },

  // --- DECORADO POR ZONA -> Assets/Models/Props/ ---
  { id: 'PropGoblinTotem', label: 'Tótem goblin (Z1)', category: 'Props', group: 'Decorado', defaultZone: '', accent: '#62b846', build: props.buildPropGoblinTotem },
  { id: 'PropStump', label: 'Tocón con hacha (Z1)', category: 'Props', group: 'Decorado', defaultZone: '', accent: '#62b846', build: props.buildPropStump },
  { id: 'PropSpikes', label: 'Empalizada (Z1)', category: 'Props', group: 'Decorado', defaultZone: '', accent: '#62b846', build: props.buildPropSpikes },
  { id: 'PropTombstone', label: 'Lápida (Z2)', category: 'Props', group: 'Decorado', defaultZone: '', accent: '#7c4dcc', build: props.buildPropTombstone },
  { id: 'PropDeadTree', label: 'Árbol seco (Z2)', category: 'Props', group: 'Decorado', defaultZone: '', accent: '#7c4dcc', build: props.buildPropDeadTree },
  { id: 'PropBones', label: 'Costillar (Z2)', category: 'Props', group: 'Decorado', defaultZone: '', accent: '#7c4dcc', build: props.buildPropBones },
  { id: 'PropRoseBush', label: 'Rosal (Z3)', category: 'Props', group: 'Decorado', defaultZone: '', accent: '#e03552', build: props.buildPropRoseBush },
  { id: 'PropCandelabra', label: 'Candelabro (Z3)', category: 'Props', group: 'Decorado', defaultZone: '', accent: '#e03552', build: props.buildPropCandelabra },
  { id: 'PropGothicSpire', label: 'Aguja gótica (Z3)', category: 'Props', group: 'Decorado', defaultZone: '', accent: '#e03552', build: props.buildPropGothicSpire },
  { id: 'PropBasalt', label: 'Columnas de basalto (Z4)', category: 'Props', group: 'Decorado', defaultZone: '', accent: '#ff7a1f', build: props.buildPropBasalt },
  { id: 'PropFireVent', label: 'Respiradero (Z4)', category: 'Props', group: 'Decorado', defaultZone: '', accent: '#ff7a1f', build: props.buildPropFireVent },
  { id: 'PropChainPost', label: 'Poste con jaula (Z4)', category: 'Props', group: 'Decorado', defaultZone: '', accent: '#ff7a1f', build: props.buildPropChainPost },
  { id: 'PropCrystals', label: 'Cristales (Z5)', category: 'Props', group: 'Decorado', defaultZone: '', accent: '#59e6e0', build: props.buildPropCrystals },
  { id: 'PropFloatingRock', label: 'Rocas flotantes (Z5)', category: 'Props', group: 'Decorado', defaultZone: '', accent: '#59e6e0', build: props.buildPropFloatingRock },
  { id: 'PropRiftEye', label: 'Ojo de la Grieta (Z5)', category: 'Props', group: 'Decorado', defaultZone: '', accent: '#59e6e0', build: props.buildPropRiftEye },
];
