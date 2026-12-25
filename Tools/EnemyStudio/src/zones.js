// Las cinco zonas de la partida y la arena final: paleta del suelo, luz, enemigos y decorado.
// La estética cambia al derrotar al jefe de cada zona. Los nombres en inglés son los del juego.
import { Color } from 'three';

/**
 * ground: [oscuro, medio, claro] del pasto en Mortal (sin ground = pasto original)
 * stone: tinte de la piedra del camino · veil: tinte del suelo seco en Shadow · deep: luz del fondo de las grietas
 * sky: fondo · hemi: [cielo, piso, intensidad] · sun: [color, intensidad] · rim: contraluz
 * motes: partículas del aire. rise = velocidad vertical, drift = cuánto se mueven de costado
 */
export const ZONES = [
  {
    id: 'Zona 1', name: 'Goblin Woods', label: 'Bosque goblin', waves: '1–10', accent: '#62b846',
    stone: '#ffffff', veil: '#ffffff', deep: '#a159fa',
    sky: '#17202a', hemi: ['#e4eeff', '#2f3545', 0.95], sun: ['#fff5e4', 2.05], rim: '#7aa8ff',
    motes: { color: '#d9ff8a', rise: 0.12, drift: 0.7, size: 0.06 },
    enemies: ['GoblinMinion', 'GoblinSprint', 'BigGoblin', 'MiniBossGoblin'], boss: 'BossGoblin', bossName: 'Orc King',
    props: ['PropGoblinTotem', 'PropStump', 'PropSpikes'],
  },
  {
    id: 'Zona 2', name: 'The Boneyard', label: 'Cementerio', waves: '11–20', accent: '#7c4dcc',
    ground: ['#2b3234', '#4d5856', '#7b8780'], stone: '#c3d2da', veil: '#b9d9d6', deep: '#3fe0c0',
    sky: '#121a1e', hemi: ['#c2dbe2', '#28333a', 0.9], sun: ['#d5e6f0', 1.7], rim: '#59d6c4',
    motes: { color: '#8ff0dc', rise: 0.2, drift: 0.35, size: 0.055 },
    enemies: ['Esqueleto', 'Calavera', 'MagoEsqueleto', 'CaballeroNegro'], boss: 'Nigromante', bossName: 'Necromancer',
    props: ['PropTombstone', 'PropDeadTree', 'PropBones'],
  },
  {
    id: 'Zona 3', name: 'Crimson Court', label: 'Corte carmesí', waves: '21–30', accent: '#e03552',
    ground: ['#2a1620', '#4e2836', '#7a4350'], stone: '#dcb6bd', veil: '#f0b0c4', deep: '#ff2f55',
    sky: '#1c0f18', hemi: ['#f0c8d4', '#38202c', 0.85], sun: ['#ffcdb4', 1.85], rim: '#ff5a78',
    motes: { color: '#e8415c', rise: -0.35, drift: 1.1, size: 0.075 },
    enemies: ['Vampiro', 'Pesadilla', 'OjoMaligno', 'Progenitor'], boss: 'AngelCaido', bossName: 'Fallen Angel',
    props: ['PropRoseBush', 'PropCandelabra', 'PropGothicSpire'],
  },
  {
    id: 'Zona 4', name: 'The Cinder Forge', label: 'Forja de ceniza', waves: '31–40', accent: '#ff7a1f',
    ground: ['#1b1817', '#3a312c', '#65564b'], stone: '#a3948a', veil: '#e8bb98', deep: '#ff6a18',
    sky: '#1a110c', hemi: ['#ffd9b8', '#3a2115', 0.8], sun: ['#ffc48a', 2.0], rim: '#ff6a1f',
    motes: { color: '#ff8a2a', rise: 0.9, drift: 0.5, size: 0.06 },
    enemies: ['Diablillo', 'SabuesoBrasas', 'BrutoMagma', 'VerdugoHierro'], boss: 'ReyForjador', bossName: 'Forge Tyrant',
    props: ['PropBasalt', 'PropFireVent', 'PropChainPost'],
  },
  {
    id: 'Zona 5', name: 'The Rift', label: 'La Grieta', waves: '41–50', accent: '#59e6e0',
    ground: ['#4b4570', '#77719e', '#aaa5cc'], stone: '#d3c8ff', veil: '#c0b4ff', deep: '#e04bc8',
    sky: '#120e26', hemi: ['#d9d2ff', '#2c2450', 0.9], sun: ['#dcd6ff', 1.75], rim: '#59e6e0',
    motes: { color: '#9ffcf4', rise: 0.45, drift: 0.25, size: 0.1 },
    enemies: ['Acechante', 'MedusaVacio', 'CentinelaCristal', 'HeraldoGrieta'], boss: 'Devorador', bossName: 'The Devourer',
    props: ['PropCrystals', 'PropFloatingRock', 'PropRiftEye'],
  },
  {
    // Los dos reinos chocan: la mitad del tablero queda en Mortal y la otra en Shadow
    id: 'Final', name: 'Between 2 Worlds', label: 'Arena final', waves: 'Final', accent: '#ffe08a', split: true,
    ground: ['#4a4a38', '#7e7c5a', '#b8b384'], stone: '#fff0cf', veil: '#b8a0ff', deep: '#ff3b6b',
    sky: '#0d0a18', hemi: ['#fff0d8', '#2a1c48', 0.95], sun: ['#ffe9c0', 2.1], rim: '#a05cff',
    motes: { color: '#ffe9a8', rise: 0.6, drift: 0.9, size: 0.09 },
    enemies: [], boss: 'ReyEscindido', bossName: 'The Sundered King',
    props: ['PropCrystals', 'PropFloatingRock', 'PropGothicSpire'],
  },
];

export const lin = (hex) => new Color(hex);

/** Santuarios: efecto permanente a su alrededor. reach = distancia en celdas desde el centro. */
export const SHRINES = [
  { id: 'ShrineForge', name: 'Forge', label: 'Forja', accent: '#ff8a2a', reach: 4.5, turret: '+50% damage', text: 'Las torretas cercanas hacen +50 % de daño.' },
  { id: 'ShrineWatchtower', name: 'Watchtower', label: 'Torre de vigía', accent: '#5cd8ff', reach: 4.5, turret: '+30% range', text: 'Las torretas cercanas ganan 30 % de alcance y se despeja la niebla.' },
  { id: 'ShrineGraveyard', name: 'Graveyard', label: 'Cementerio', accent: '#4dffa0', reach: 4.5, here: 'Enemies killed here: x2 essence', text: 'Los enemigos que mueren cerca dan el doble de esencias.' },
  { id: 'ShrineObelisk', name: 'Obelisk', label: 'Obelisco', accent: '#c07cff', reach: 4.5, turret: 'Bonus in both realms', text: 'Las torretas cercanas usan su bono de reino en los dos mundos.' },
];
export const LAIR = { id: 'BossLair', name: 'Boss lair', label: 'Guarida del jefe', accent: '#ff4a4a', boss: '-25% health', text: 'Si el camino llega antes que el jefe, aparece con 25 % menos de vida.' };
