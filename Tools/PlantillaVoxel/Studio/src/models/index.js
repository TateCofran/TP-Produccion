// Lista de modelos del Studio. Para sumar uno: importalo y agregá una línea.
// id: nombre del .glb y del prefab. category: carpeta dentro de Assets/Models/ y Assets/Prefabs/Voxel/.
import { buildGuardian } from './guardian.js';
import { buildLantern } from './lantern.js';

export const MODELS = [
  { id: 'Guardian', label: 'Guardián (ejemplo)', category: 'Characters', build: buildGuardian },
  { id: 'Lantern', label: 'Farol (ejemplo)', category: 'Props', build: buildLantern },
];
