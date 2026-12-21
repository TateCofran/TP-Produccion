import { buildCrystalGolem } from './sampleGolem.js';
import { buildGoblinScout } from './sampleGoblin.js';

/**
 * Registro central de enemigos.
 * Para agregar un enemigo nuevo:
 *  1. Creá tu archivo en src/enemies/miEnemigo.js exportando una función que devuelva { group, animations, joints }.
 *  2. Importalo acá y agregalo al array ENEMIES.
 */
export const ENEMIES = [
  {
    id: 'GolemCristal',
    label: 'Gólem de Cristal (Ejemplo)',
    defaultZone: 'Zona 1',
    build: buildCrystalGolem,
  },
  {
    id: 'GoblinExplorador',
    label: 'Goblin Explorador (Voxel)',
    defaultZone: 'Zona 1',
    build: buildGoblinScout,
  },
];
