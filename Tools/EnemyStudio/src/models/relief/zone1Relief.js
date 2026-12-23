// Relieve fino de los goblins: malla -> (g, C, lado). Las mallas _L y _R comparten entrada y reciben lado 1 o -1.
import { crack, nicks, rivets, tatter } from './parts.js';

export const GOBLIN_RELIEF = {
  HeadVoxelMesh(g, C) {
    // Colmillos hacia arriba, verrugas, nudo de la vincha y aro
    g.mir(4, 4, 8, 4, 5, 8, C.BONE).fillBox(-2, 2, 8, 3, 2, 8, C.SKIN_DARK);
    g.set(6, 5, 8, C.SKIN_LIGHT).set(-6, 9, 8, C.SKIN_LIGHT);
    g.fillBox(-1, 12, -7, 2, 14, -5, C.RED).mir(2, 9, -7, 3, 11, -6, C.RED_DARK);
    g.fillBox(13, 6, -1, 14, 7, 0, C.GOLD);
    g.mir(14, 10, 1, 15, 11, 1, C.SKIN_DARK);
  },
  TorsoVoxelMesh(g, C) {
    // Costuras, bolsita y rollo sobre la mochila
    for (const y of [6, 8, 10]) g.fillBox(-5, y, 6, -4, y, 6, C.LEATHER_LIGHT);
    g.fillBox(6, 0, 6, 9, 3, 7, C.LEATHER_LIGHT).fillBox(7, 2, 8, 8, 2, 8, C.GOLD);
    g.fillBox(-7, 12, -9, 8, 14, -7, C.LEATHER_LIGHT).mir(4, 12, -10, 5, 14, -7, C.LEATHER_DARK);
  },
  LegMesh: (g, C) => g.fillBox(-3, 6, -3, 4, 6, 4, C.LEATHER_DARK).fillBox(0, 3, 6, 1, 3, 6, C.GOLD),
  ArmMesh: (g, C) => g.mir(1, -15, 4, 2, -14, 4, C.SKIN_DARK),
  SpearVoxelMesh(g, C) {
    for (const z of [18, 21]) g.fillBox(-1, -1, z, 2, 2, z, C.LEATHER_LIGHT);
    g.mir(4, 0, 26, 4, 1, 28, C.STEEL_LIGHT);
  },
};

export const ZONE1_RELIEF = {
  Mat_GoblinSprintVoxel: {
    HeadMesh(g, C) {
      // Antiparras sobre el gorro, aros, nariz con verruga y costura del gorro
      g.fillBox(-7, 9, 8, 8, 9, 8, C.LEATHER_D);
      for (const x of [1, -4]) g.fillBox(x, 8, 8, x + 3, 11, 9, C.LEATHER_D).fillBox(x + 1, 9, 9, x + 2, 10, 9, C.STEEL_L);
      g.mir(12, 4, -3, 13, 5, -2, C.GOLD).set(2, 3, 10, C.SKIN);
      g.paint(0, 11, -5, 1, 11, 7, C.RED).mir(4, 2, 8, 5, 3, 8, C.BONE);
    },
    TorsoMesh(g, C) {
      // Bandolera con cuchillos y vendas
      for (let i = 0; i < 9; i++) g.fillBox(-5 + i, 4 + i, 4, -4 + i, 4 + i, 4, C.LEATHER_L);
      for (const i of [2, 5]) g.fillBox(-5 + i, 3 + i, 5, -5 + i, 6 + i, 5, C.STEEL_L);
      g.mir(5, 0, -2, 6, 3, 2, C.LEATHER);
    },
    LegMesh: (g, C) => g.paint(-3, 8, -3, 2, 8, 4, C.BONE).paint(-3, 10, -3, 2, 10, 4, C.BONE).fillBox(-2, 1, 6, 1, 1, 6, C.STEEL_D),
    ArmMesh(g, C) {
      g.paint(-3, -5, -3, 2, -5, 2, C.BONE).paint(-3, -3, -3, 2, -3, 2, C.BONE);
      g.clearBox(-2, -9, 12, -1, -9, 15).fillBox(-3, -10, 6, 0, -8, 6, C.GOLD);
    },
  },

  Mat_BigGoblinVoxel: {
    HeadMesh(g, C) {
      // Rodete con púa, arrugas del ceño, fosas nasales y cicatriz
      g.fillBox(-2, 12, -4, 3, 13, 1, C.CHARCOAL).fillBox(-1, 14, -3, 2, 16, 0, C.CHARCOAL).fillBox(-2, 14, -4, 3, 14, 1, C.BONE);
      g.mir(2, 10, 8, 6, 10, 9, C.OGRE).mir(1, 4, 10, 1, 4, 10, C.CHARCOAL);
      crack(g, [[6, 11, 7], [6, 5, 7], [7, 2, 7]], C.SKIN_L);
      g.mir(4, 6, 10, 5, 6, 10, C.BONE);
    },
    TorsoMesh(g, C) {
      // Ombligo, costurón, púas de hombro y tachas del cinturón
      g.fillBox(0, 7, 10, 1, 8, 10, C.OGRE_D);
      crack(g, [[-6, 11, 9], [-2, 9, 9], [-5, 6, 9]], C.OGRE_D);
      for (const x of [5, 8]) g.mir(x, 18, -1, x + 1, 19, 0, C.BONE).mir(x, 20, -1, x, 20, -1, C.BONE);
      rivets(g, [[5, 1], [7, 1], [9, 1]], 8, C.GOLD);
      g.mir(7, 8, 8, 8, 9, 8, C.OGRE_D);
    },
    LegMesh: (g, C) => { for (const x of [-4, 0, 4]) g.fillBox(x, 0, 8, x + 1, 1, 8, C.BONE); },
    ArmMesh: (g, C) => g.fillBox(-3, -9, 4, 3, -9, 4, C.STEEL_L).fillBox(-3, -12, -2, 3, -12, -2, C.OGRE_D),
    ClubMesh(g, C) {
      // Garrote con raíces y zunchos
      g.tube('z', 0.5, 0.5, 14, 15, 3.6, C.STEEL_D).tube('z', 0.5, 0.5, 20, 21, 3.6, C.STEEL_D);
      for (const z of [-3, 0, 3]) g.fillBox(-1, -1, z, 2, 2, z, C.LEATHER_L);
      crack(g, [[-2, 3, 12], [0, 3, 19], [2, 3, 23]], C.LEATHER_D);
    },
  },

  Mat_MiniBossGoblinVoxel: {
    HeadMesh(g, C) {
      // Yelmo con ribete, remaches y ranuras; anillos en los cuernos
      g.mir(2, 8, 10, 10, 8, 10, C.GOLD);
      rivets(g, [[4, 14], [8, 14], [8, 11]], 10, C.STEEL_L);
      g.mir(12, 13, 1, 15, 13, 4, C.STEEL_D).fillBox(-2, 18, -9, 3, 20, 5, C.RED).fillBox(-1, 21, -7, 2, 21, 3, C.RED);
    },
    TorsoMesh(g, C) {
      rivets(g, [[9, 20], [9, 14], [9, 8]], 12, C.GOLD);
      // Tabardo rasgado, tachas y cadenas
      tatter(g, -4, 5, -6, 8, 9, 3, 5);
      for (const x of [6, 9, 12]) g.mir(x, 3, 10, x, 4, 10, C.GOLD);
      for (let i = 0; i < 6; i++) g.mir(5 + i, 2 - Math.round(Math.sin((i / 5) * Math.PI) * 3), 10, 5 + i, 2 - Math.round(Math.sin((i / 5) * Math.PI) * 3), 10, C.STEEL_L);
      crack(g, [[6, 19, 11], [8, 15, 11], [7, 12, 11]], C.CHARCOAL);
    },
    LegMesh: (g, C) => g.fillBox(-4, 12, -4, 5, 12, 5, C.STEEL_L).fillBox(-4, 3, 10, 5, 3, 10, C.GOLD),
    ArmMesh(g, C) {
      for (const z of [-5, 0, 5]) g.fillBox(-4, 6, z, 5, 6, z, C.STEEL_L);
      g.fillBox(-5, -14, -5, 6, -14, 6, C.GOLD);
    },
    BattleAxeMesh(g, C) {
      nicks(g, [[13, 26], [13, 27], [-11, 24], [-11, 29]]);
      g.tube('z', 0.5, 0.5, 20, 21, 3.6, C.GOLD).tube('z', 0.5, 0.5, 29, 30, 3.6, C.GOLD);
      for (const y of [6, -6]) g.fillBox(-1, y, 24, 2, y + 1, 27, C.BLUE);
      for (const z of [-3, 0, 3, 6]) g.fillBox(-1, -1, z, 2, 2, z, C.LEATHER_L);
    },
  },

  Mat_BossGoblinVoxel: {
    HeadMesh(g, C) {
      // Corona con joyas y puntas, barba trenzada, arrugas y aros
      g.fillBox(-11, 12, -9, 12, 12, 10, C.GOLD).fillBox(-9, 12, -7, 10, 17, 8, C.RED_D);
      rivets(g, [[5, 15], [9, 15]], 10, C.RED);
      g.mir(8, 24, 8, 9, 25, 9, C.RED).fillBox(0, 26, 8, 1, 27, 9, C.RED);
      g.mir(2, -8, 9, 3, -3, 11, C.CHARCOAL).mir(2, -6, 12, 3, -5, 12, C.GOLD);
      g.mir(3, 12, 11, 7, 12, 11, C.OGRE_D).mir(1, 6, 12, 1, 6, 12, C.CHARCOAL);
    },
    TorsoMesh(g, C) {
      // Pectoral con escamas, medallas y piel revuelta
      for (const y of [7, 13, 20]) for (const x of [7, 10]) g.mir(x, y, 12, x + 1, y, 12, C.STEEL_D);
      rivets(g, [[5, 3], [8, 3], [11, 3]], 10, C.RED);
      for (const x of [3, 7, 11, 14]) g.mir(x, 28, 2, x + 1, 28, 5, C.FUR).mir(x, 19, 8, x + 1, 20, 8, C.FUR);
      tatter(g, -6, 7, -8, 8, 9, 2, 9);
    },
    RoyalCapeMesh(g, C) {
      tatter(g, -14, 15, -36, -2, 1, 5, 11);
      // Corona bordada
      g.fillBox(-6, -18, -3, 7, -17, -3, C.GOLD).mir(6, -16, -3, 7, -12, -3, C.GOLD).mir(3, -16, -3, 4, -14, -3, C.GOLD);
      g.paint(-14, -34, -2, -13, 1, 1, C.GOLD).paint(14, -34, -2, 15, 1, 1, C.GOLD);
    },
    LegMesh: (g, C) => { for (const x of [-5, -1, 3]) g.fillBox(x, 0, 10, x + 1, 2, 10, C.GOLD); },
    ArmMesh(g, C) {
      for (const z of [-4, 0, 4]) g.fillBox(-6, 1, z, 7, 1, z, C.STEEL_L);
      g.fillBox(-5, -16, -5, 6, -16, 6, C.GOLD).fillBox(-1, -16, 6, 2, -14, 6, C.RED);
    },
    RoyalAxeMesh(g, C) {
      nicks(g, [[15, 24], [15, 28], [-13, 22], [-13, 30]]);
      for (const y of [8, -8]) g.fillBox(-1, y, 21, 2, y + 1, 28, C.GOLD);
      for (const z of [-3, 1, 5, 9]) g.fillBox(-1, -1, z, 2, 2, z, C.GOLD);
    },
  },
};
