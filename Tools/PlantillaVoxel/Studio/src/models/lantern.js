// Ejemplo de objeto: una pieza fija, otra que emite luz y un clip propio.
import { makeKit, steps, wave } from '../core/enemyKit.js';

const PALETTE = {
  hex: ['#6d7078', '#7a4e2b', '#3c4048'],
  kinds: 'stone wood metal',
};
const C = { STONE: 0, WOOD: 1, IRON: 2 };

export function buildLantern() {
  const kit = makeKit('Lantern', 0.05, PALETTE);
  const flame = kit.glow('Flame', 0xffe08a, 0xff8a1f, 2.4);

  kit.mesh('PostMesh', null, (g) => {
    g.fillBox(-4, 0, -4, 4, 1, 4, C.STONE).fillBox(-3, 2, -3, 3, 3, 3, C.STONE);
    g.fillBox(-1, 4, -1, 1, 26, 1, C.WOOD);
    g.fillBox(-1, 24, 2, 1, 25, 8, C.WOOD);
  });
  const lamp = kit.node('Lamp', null, [0, 23, 7]);
  kit.mesh('LampMesh', lamp, (g) => {
    g.fillBox(0, -1, 0, 0, 0, 0, C.IRON);
    g.fillBox(-2, -2, -2, 2, -2, 2, C.IRON).fillBox(-2, -8, -2, 2, -8, 2, C.IRON);
    for (const x of [-2, 2]) for (const z of [-2, 2]) g.fillBox(x, -7, z, x, -3, z, C.IRON);
  });
  kit.lit('FlameMesh', lamp, flame, (g) => g.fillBox(-1, 0, -1, 1, 2, 1, 0).set(0, 3, 0, 0), { at: [0, -7, 0] });

  // El farol se hamaca; flicker hace respirar la llama
  kit.clip('Idle', 2.4, [kit.rot('Lamp', steps(12, 2.4), wave(12, 6).map((a) => [a, 0, a * 0.5]))]);
  return kit.flicker(['FlameMesh'], 0.15).done();
}
