// Ejemplo de personaje: mira hacia +Z, con los pies en y = 0. Copialo para empezar uno nuevo.
// Las medidas van en voxels. Los nodos Torso, Head, Arm_L/R y Leg_L/R son los que anima makeBipedClips.
import { makeKit } from '../core/enemyKit.js';
import { makeBipedClips } from '../core/animHelpers.js';
import { rivets } from '../core/relief.js';

const V = 0.05; // lado de un voxel en metros

// Cada color dice de qué está hecho: eso define su grano (ver GRAIN en core/voxelDetail.js)
const PALETTE = {
  hex: ['#4f6f96', '#2f4563', '#a9b7c8', '#5d6a7c', '#6b4527', '#d9a93a', '#1b202b'],
  kinds: 'cloth cloth metal metal leather metal -',
};
const C = { CLOTH: 0, CLOTH_DARK: 1, STEEL: 2, STEEL_DARK: 3, LEATHER: 4, GOLD: 5, DARK: 6 };

export function buildGuardian() {
  const kit = makeKit('Guardian', V, PALETTE);
  const eyes = kit.glow('Eyes', 0xa8f0ff, 0x2fc4ff);

  const torso = kit.node('Torso', null, [0, 8, 0]);
  kit.mesh('TorsoMesh', torso, (g) => {
    g.fillBox(-3, 0, -2, 3, 1, 2, C.LEATHER); // cinturón
    g.fillBox(-1, 0, 2, 1, 1, 2, C.GOLD);
    g.fillBox(-3, 2, -2, 3, 7, 2, C.STEEL); // peto
    g.fillBox(-1, 2, 3, 1, 6, 3, C.STEEL_DARK);
    g.fillBox(-3, -2, -2, 3, -1, 2, C.CLOTH); // faldón
    g.fillBox(-3, -3, -3, 3, 7, -3, C.CLOTH_DARK); // capa
  }, { relief: (g) => rivets(g, [[5, 6], [5, 13]], 6, C.GOLD) });

  const head = kit.node('Head', torso, [0, 8, 0]);
  kit.mesh('HeadMesh', head, (g) => {
    g.fillBox(-3, 0, -3, 3, 6, 3, C.STEEL);
    g.fillBox(-2, 2, 3, 2, 3, 3, C.DARK); // visera
    g.fillBox(0, 4, 4, 0, 7, 4, C.GOLD);
    g.fillBox(0, 7, -4, 0, 8, 3, C.CLOTH); // cresta
  });
  // size 0.5: voxels a la mitad. `at` sí va en voxels normales
  kit.lit('EyesMesh', head, eyes, (g) => g.fillBox(-3, 0, 0, -2, 1, 0, 0).fillBox(2, 0, 0, 3, 1, 0, 0), { size: 0.5, at: [0, 2.5, 3.6], pivot: [0.5, 0, 0.5] });

  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const leg = kit.node(`Leg_${side}`, null, [s * 2, 8, 0]);
    kit.mesh(`LegMesh_${side}`, leg, (g) => {
      g.fillBox(-1, -8, -1, 1, -6, 2, C.LEATHER);
      g.fillBox(-1, -5, -1, 1, -1, 1, C.STEEL_DARK);
    });
    const arm = kit.node(`Arm_${side}`, torso, [s * 5, 6.5, 0]);
    kit.mesh(`ArmMesh_${side}`, arm, (g) => {
      g.fillBox(-1, -1, -2, 1, 1, 2, C.STEEL); // hombrera
      g.fillBox(-1, -4, -1, 1, -2, 1, C.CLOTH);
      g.fillBox(-1, -7, -1, 1, -5, 1, C.LEATHER);
    });
    if (side === 'R') {
      const hand = kit.node('WeaponSocket_R', arm, [0, -6, 0]);
      kit.mesh('SwordMesh', hand, (g) => {
        g.fillBox(0, 0, -2, 0, 0, 2, C.LEATHER);
        g.fillBox(-2, 0, 3, 2, 0, 3, C.GOLD);
        g.fillBox(-1, 0, 4, 1, 0, 14, C.STEEL).fillBox(0, 0, 15, 0, 0, 16, C.STEEL);
      }, { pivot: [0.5, 0.5, 0.5] });
    }
  }

  kit.adopt(makeBipedClips({ torsoY: 8 * V, walkName: 'Walk', leanForward: 6, abilityStyle: 'roar' }));
  return kit.done(['Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R']);
}
