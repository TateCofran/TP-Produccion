// Relieve fino de los no-muertos: malla -> (g, C, lado).
import { crack, nicks, rivets, tatter } from './parts.js';

export const ZONE2_RELIEF = {
  Mat_EsqueletoVoxel: {
    HeadMesh(g, C) {
      // Grieta, abolladura del casco, ribete con remaches y dientes sueltos
      crack(g, [[4, 12, 9], [5, 10, 9], [3, 9, 9]], C.DARK);
      crack(g, [[-6, 11, 7], [-7, 7, 4], [-6, 5, 1]], C.BONE_D);
      g.mir(7, 12, -4, 7, 12, -3, C.STEEL_L).mir(7, 12, 1, 7, 12, 2, C.STEEL_L);
      g.fillBox(0, 16, -3, 1, 17, 1, C.RUST);
      for (const x of [2, 4]) g.mir(x, 0, 7, x, 1, 7, C.DARK);
    },
    TorsoMesh(g, C) {
      // Vértebras, costillas separadas y trapo colgando del cinturón
      for (const y of [7, 11, 15, 19]) g.fillBox(-1, y, -3, 2, y, -2, C.BONE);
      g.clearBox(-7, 12, 4, -5, 13, 5);
      g.fillBox(-5, -4, 5, 1, 4, 5, C.PURPLE_D);
      tatter(g, -5, 1, -4, 5, 5, 5, 3);
      g.fillBox(0, 4, 6, 1, 5, 6, C.GOLD);
    },
    LegMesh: (g, C) => g.mir(1, 0, 8, 1, 0, 8, C.BONE_D).fillBox(-1, 20, -1, 2, 21, 2, C.BONE_L),
    ArmMesh: (g, C) => g.fillBox(-1, -17, -1, 2, -16, 2, C.BONE_L).fillBox(0, -19, 1, 0, -18, 2, C.BONE).fillBox(-1, 0, -1, 2, 1, 2, C.BONE_L),
    RustSwordMesh(g, C) {
      nicks(g, [[1, 12], [0, 17], [1, 24]]);
      g.fillBox(-1, -1, -5, 2, 2, -5, C.RUST).paint(0, 0, 9, 1, 0, 11, C.RUST);
    },
  },

  Mat_CalaveraVoxel: {
    SkullWraithMesh(g, C) {
      // Grietas, dientes marcados, ceño y cuernos con anillos
      crack(g, [[5, 13, 4], [6, 11, 9], [4, 9, 9]], C.DARK);
      crack(g, [[-8, 10, 2], [-8, 6, 5], [-7, 4, 8]], C.BONE_D);
      for (const x of [2, 5]) g.mir(x, -2, 9, x, -1, 9, C.DARK);
      g.mir(3, 12, 10, 8, 12, 11, C.BONE_L).mir(3, 7, 10, 7, 8, 11, C.BONE);
      g.mir(12, 13, -5, 14, 13, -1, C.GOLD);
    },
    JawMesh: (g, C) => { for (const x of [2, 5]) g.mir(x, 0, 9, x, 1, 9, C.DARK).mir(x, -4, 8, x, -3, 9, C.BONE_D); },
    RibWingMesh: (g, C, s) => g.fillBox(s * 15, 6, -7, s * 16, 6, -6, C.BONE).fillBox(s * 3, 5, -1, s * 7, 5, 0, C.BONE_D),
  },

  Mat_MagoEsqueletoVoxel: {
    RobeMesh(g, C) {
      // Ruedo roto con guarda, runas, cadena de frascos y broche
      for (const z of [8, -8]) tatter(g, -9, 10, 0, z, z + 1, 3, z + 20);
      g.paint(-10, 4, -8, 11, 4, 9, C.PURPLE_L);
      for (const y of [6, 11, 15]) g.mir(3, y, 10, 4, y + 1, 10, C.CYAN);
      g.fillBox(-1, 19, 9, 2, 22, 9, C.PURPLE_L).fillBox(0, 20, 10, 1, 21, 10, C.CYAN);
      g.fillBox(7, 14, 9, 9, 18, 10, C.NECRO).fillBox(7, 19, 9, 9, 19, 10, C.WOOD);
      g.mir(9, 36, -4, 12, 36, 3, C.GOLD);
    },
    HoodHeadMesh(g, C) {
      crack(g, [[3, 10, 5], [2, 8, 5]], C.DARK);
      for (const x of [2, 4]) g.mir(x, 2, 5, x, 3, 5, C.DARK);
      g.mir(9, 4, 9, 9, 12, 9, C.GOLD).fillBox(-1, 15, 10, 2, 16, 10, C.PURPLE_L);
    },
    HoodTipMesh: (g, C) => g.fillBox(-6, 1, -4, 7, 1, 5, C.GOLD).fillBox(0, 11, -14, 1, 11, -13, C.GOLD),
    ArmMesh: (g, C) => { tatter(g, -4, 1, -14, 0, 0, 2, 8); g.paint(-2, -4, -2, 3, -4, 3, C.PURPLE_L); },
    StaffMesh(g, C) {
      for (const y of [-10, 10, 20]) g.fillBox(-1, y, -1, 2, y, 2, C.GOLD);
      g.fillBox(0, 44, 0, 1, 46, 1, C.GOLD).mir(6, 42, 0, 7, 44, 1, C.GOLD);
    },
    TomeMesh: (g, C) => { for (const z of [-3, -1, 1, 3]) g.fillBox(-4, 2, z, -2, 2, z, C.DARK).fillBox(3, 2, z, 4, 2, z, C.DARK); },
  },

  Mat_CaballeroNegroVoxel: {
    HelmMesh(g, C) {
      // Rejilla del visor, remaches y pluma con nervios
      for (const x of [2, 4]) g.mir(x, 1, 12, x, 5, 12, C.STEEL_D);
      rivets(g, [[8, 14], [5, 14]], 9, C.STEEL_L);
      g.mir(9, 2, -4, 9, 3, 7, C.GOLD).fillBox(0, 27, -12, 1, 28, -2, C.CRIMSON);
      for (const z of [-13, -9, -5]) g.clearBox(-2, 26, z, 3, 27, z);
    },
    TorsoMesh(g, C) {
      tatter(g, -10, 11, -18, -8, -5, 6, 13);
      tatter(g, -4, 5, -10, 8, 9, 3, 6);
      rivets(g, [[8, 22], [8, 14], [8, 7]], 10, C.STEEL_L);
      for (const y of [11, 15]) g.mir(3, y, 10, 7, y, 10, C.BLACK);
      g.mir(7, 0, 8, 10, 1, 8, C.GOLD);
    },
    LegMesh: (g, C) => g.fillBox(-4, 20, 6, 5, 20, 6, C.GOLD).fillBox(-2, 9, 6, 3, 9, 6, C.STEEL_L).fillBox(-4, 5, -4, 5, 5, 6, C.GOLD),
    ArmMesh: (g, C) => { for (const y of [-8, -13, -18]) g.paint(-2, y, -2, 3, y, 3, C.GOLD); },
    GreatswordMesh(g, C) {
      for (const z of [-9, -6]) g.fillBox(-1, -1, z, 2, 2, z, C.GOLD);
      nicks(g, [[7, 36], [7, 48], [-6, 30], [-6, 44]]);
    },
  },

  Mat_NigromanteVoxel: {
    NecroRobeMesh(g, C) {
      // Ruedo roto, runas verdes, calaveras en el cinturón y cadena
      for (const z of [10, -10]) tatter(g, -11, 12, 0, z, z + 1, 4, z + 30);
      for (const [x, y] of [[7, 5], [9, 9], [8, 13]]) g.mir(x, y, 12, x + 1, y + 1, 12, C.NECRO);
      g.mir(6, 20, 12, 9, 24, 13, C.BONE_L).mir(7, 22, 14, 7, 23, 14, C.DARK).mir(9, 22, 14, 9, 23, 14, C.DARK);
      g.fillBox(-2, 21, 12, 3, 24, 13, C.GOLD).fillBox(0, 22, 14, 1, 23, 14, C.NECRO);
      for (let y = 38; y < 48; y += 3) g.mir(6, y, -7, 12, y, -7, C.PURPLE);
      for (const x of [3, 8, 12]) g.mir(x, 42, -2, x + 1, 43, 5, C.GOLD);
    },
    NecroSkullMesh(g, C) {
      crack(g, [[-5, 11, 7], [-4, 7, 7], [-6, 3, 6]], C.BONE_D);
      for (const x of [2, 4]) g.mir(x, 0, 9, x, 1, 9, C.DARK);
      g.mir(3, 10, 8, 7, 10, 8, C.BONE);
      rivets(g, [[5, 14], [8, 14]], 10, C.NECRO);
      g.mir(10, 16, -1, 13, 16, 2, C.GOLD).mir(13, 23, -1, 16, 23, 2, C.GOLD);
    },
    ArmMesh: (g, C) => g.paint(-2, -7, -2, 3, -7, 3, C.NECRO).fillBox(-1, 6, -1, 2, 8, 2, C.BONE_L),
    NecroStaffMesh(g, C) {
      for (const y of [-12, 10, 24]) g.fillBox(-1, y, -1, 2, y + 1, 2, C.BONE);
      g.fillBox(-1, 32, 3, 2, 34, 4, C.BONE_L).set(-1, 33, 4, C.DARK).set(2, 33, 4, C.DARK);
      g.mir(7, 41, -1, 10, 41, 2, C.GOLD);
    },
  },
};
