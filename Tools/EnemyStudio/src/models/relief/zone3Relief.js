// Relieve fino de los demonios y vampiros: malla -> (g, C, lado).
import { hash } from '../../enemies/voxelDetail.js';
import { crack, nicks, rivets, tatter } from './parts.js';

export const ZONE3_RELIEF = {
  Mat_VampiroVoxel: {
    HeadMesh(g, C) {
      // Mechones canosos, cejas filosas, ojeras y aro
      g.mir(4, 13, 8, 4, 15, 8, C.STEEL_D).mir(8, 6, -5, 8, 11, -3, C.STEEL_D);
      g.mir(6, 10, 8, 8, 11, 9, C.BLACK).mir(4, 5, 8, 5, 5, 8, C.PALE_D);
      g.mir(3, -1, 9, 3, -1, 9, C.WHITE).fillBox(9, 4, -1, 9, 5, 0, C.GOLD);
    },
    TorsoMesh(g, C) {
      // Bordado del chaleco, cadena del reloj y nervaduras del cuello
      for (const y of [8, 12, 16, 20]) g.mir(7, y, 8, 7, y, 8, C.GOLD);
      for (let i = 0; i < 5; i++) g.set(3 + i, 7 - Math.round(Math.sin((i / 4) * Math.PI) * 2), 8, C.GOLD);
      for (const y of [16, 18, 20]) g.fillBox(-1, y, 10, 2, y, 10, C.WHITE);
      g.mir(10, 35, -6, 11, 35, -5, C.GOLD).mir(4, 27, -3, 4, 32, -3, C.CRIMSON_D);
    },
    VampireCapeMesh(g, C) {
      tatter(g, -10, 11, -36, -2, 1, 6, 4);
      for (const x of [5, 10]) g.mir(x, -28, -3, x, 0, -3, C.DARK_PURP);
      g.fillBox(-10, 0, -3, 11, 1, -3, C.GOLD);
    },
    LegMesh: (g, C) => g.fillBox(-1, 7, 4, 2, 8, 4, C.CRIMSON).fillBox(-2, 1, 8, 3, 1, 8, C.STEEL_D),
    ArmMesh: (g, C) => g.fillBox(-3, -12, -3, 4, -12, 4, C.GOLD).fillBox(-1, -20, 4, -1, -19, 4, C.PALE_D),
    RapierMesh(g, C) {
      g.fillBox(-4, -4, 7, -3, 5, 8, C.GOLD).fillBox(4, -4, 7, 5, 5, 8, C.GOLD).mir(1, -5, 7, 3, -5, 8, C.GOLD);
      g.fillBox(-1, -1, -4, 2, 2, -4, C.GOLD).fillBox(-1, -1, -1, 2, 2, -1, C.GOLD);
    },
  },

  Mat_PesadillaVoxel: {
    ShadowBodyMesh(g, C) {
      // Venas encendidas desde el núcleo, púas del lomo y jirones de sombra
      crack(g, [[6, 14, 7], [8, 11, 5], [9, 6, 5]], C.MAGENTA);
      crack(g, [[-5, 14, 7], [-7, 11, 5], [-8, 6, 5]], C.MAGENTA);
      crack(g, [[3, 1, 5], [1, -4, 5], [3, -9, 5]], C.MAGENTA);
      g.mir(9, 20, -3, 10, 23, -2, C.VIOLET).mir(12, 17, 0, 14, 18, 1, C.DARK_PURP);
      for (const [x, y, z] of [[7, -9, -5], [5, -13, -9], [8, -4, 3], [3, -17, -13]]) g.mir(x, y, z, x + 1, y + 2, z + 1, C.VIOLET);
    },
    NightmareHeadMesh(g, C) {
      // Dientes, ceño y cuernos con estrías
      for (const x of [1, 3, 5]) g.mir(x, 1, 8, x, 3, 8, C.WHITE);
      g.mir(2, 11, 8, 6, 12, 8, C.DARK_PURP).mir(4, 0, 6, 6, 1, 8, C.DARK_PURP);
      crack(g, [[2, 13, 6], [4, 13, 1], [3, 13, -4]], C.MAGENTA);
      for (const y of [17, 20]) g.mir(9, y, -5, 14, y, 0, C.MAGENTA);
      g.mir(9, 12, 0, 12, 12, 2, C.VIOLET);
    },
    ArmMesh(g, C) {
      crack(g, [[1, 0, 3], [0, -6, 3], [2, -12, 3]], C.MAGENTA);
      g.fillBox(-1, -8, -5, 2, -7, -3, C.VIOLET).fillBox(0, -8, -7, 1, -7, -6, C.MAGENTA);
      for (const x of [-2, 0, 3]) g.fillBox(x, -19, 10, x, -18, 12, C.WHITE);
    },
  },

  Mat_OjoMalignoVoxel: {
    EyeSocketMesh(g, C) {
      // Dientes en los párpados, venas y púas
      for (const x of [2, 5, 8]) g.mir(x, 4, 11, x, 5, 11, C.WHITE).mir(x, 3, 11, x, 3, 11, C.WHITE).mir(x, -4, 11, x, -3, 11, C.WHITE);
      for (const s of [1, -1]) {
        const m = (x) => (s > 0 ? x : 1 - x);
        crack(g, [[m(10), 3, 2], [m(9), 6, -2], [m(8), 9, 0]], C.CRIMSON);
        crack(g, [[m(10), -1, 1], [m(9), -5, 2], [m(6), -8, 0]], C.CRIMSON);
      }
      g.mir(11, 2, -5, 13, 3, -4, C.CRIMSON).mir(14, 3, -5, 14, 3, -5, C.WHITE);
      g.mir(4, 11, -5, 5, 14, -4, C.CRIMSON).fillBox(0, 14, 0, 1, 16, 1, C.CRIMSON).fillBox(0, 17, 0, 1, 17, 1, C.WHITE);
      g.fillBox(0, 4, -15, 1, 6, -13, C.CRIMSON);
    },
    EyeballWhiteMesh(g, C) {
      for (const s of [1, -1]) {
        const m = (x) => (s > 0 ? x : 1 - x);
        crack(g, [[m(6), 2, 0], [m(5), 3, 2], [m(4), 2, 4]], C.CRIMSON);
        crack(g, [[m(6), -2, 1], [m(5), -2, 3], [m(4), -3, 4]], C.CRIMSON);
      }
    },
  },

  Mat_ProgenitorVoxel: {
    HeadMesh(g, C) {
      // Corona con rubíes, cejas y mechones
      g.fillBox(-9, 12, 9, 10, 12, 10, C.GOLD);
      rivets(g, [[4, 14], [8, 18]], 10, C.RED_L);
      g.mir(6, 24, 8, 7, 25, 9, C.RED_L).fillBox(0, 26, 8, 1, 27, 9, C.RED_L);
      g.mir(3, 10, 8, 7, 11, 8, C.BLACK).mir(4, 6, 8, 5, 6, 8, C.PALE_D).mir(7, 0, -4, 8, 11, 1, C.BLACK);
    },
    TorsoMesh(g, C) {
      tatter(g, -4, 5, -10, 8, 9, 2, 3);
      g.mir(4, 12, 10, 5, 21, 10, C.GOLD);
      for (const y of [7, 10, 13]) g.mir(6, y, 10, 9, y, 10, C.CRIMSON);
      for (const x of [2, 6, 10]) g.mir(x, 32, -7, x, 34, -6, C.GOLD);
      rivets(g, [[8, 21], [8, 17]], 10, C.RED_L);
    },
    WingMesh(g, C, s) {
      // Garras en el borde y nervios que bajan por la membrana
      for (const i of [3, 6, 9, 12]) {
        for (let y = -14; y < 12; y++) if (g.has(s * i * 2, y, 0) && g.has(s * i * 2, y + 3, 0)) g.set(s * i * 2, y, 2, C.BLACK).set(s * i * 2, y, -1, C.BLACK);
        g.fillBox(s * i * 2, -16, 0, s * i * 2, -15, 1, C.WHITE);
      }
    },
    LegMesh: (g, C) => g.fillBox(-4, 19, 6, 5, 19, 7, C.GOLD).fillBox(-4, 5, -4, 5, 5, 6, C.GOLD),
    ArmMesh: (g, C) => g.fillBox(-3, -12, -3, 4, -11, 4, C.GOLD).fillBox(-4, 3, 8, 5, 3, 8, C.GOLD).fillBox(0, 1, 8, 1, 2, 8, C.RED_L),
    BloodSwordHilt: (g, C) => g.mir(8, -1, 4, 9, 2, 7, C.GOLD).fillBox(-2, -2, 4, 3, 3, 7, C.GOLD).fillBox(0, 4, 5, 1, 4, 6, C.RED_L),
  },

  Mat_AngelCaidoVoxel: {
    AngelBodyMesh(g, C) {
      // Escamas, faldón roto y aureola grabada en el pecho
      tatter(g, -4, 5, -14, 8, 9, 5, 7);
      for (const y of [12, 15, 18]) for (const x of [4, 7]) g.mir(x, y, 10, x + 1, y, 10, C.STEEL_L);
      rivets(g, [[6, 9], [9, 9]], 10, C.RED_L);
      for (const x of [4, 8, 11]) g.mir(x, 34, -3, x, 34, 4, C.GOLD_D);
    },
    AngelWingMesh(g, C, s) {
      // Plumas: hileras escalonadas con la punta clara
      for (let i = 2; i <= 30; i++) {
        const x = i * s;
        for (let y = -20; y < 28; y++) {
          if (!g.has(x, y, 0)) continue;
          const row = y - Math.round(hash(i >> 2, 3, 3) * 3);
          if (i % 4 === 0) g.set(x, y, 0, C.DARK_PURP);
          if (((row % 7) + 7) % 7 === 0 && g.has(x, y - 2, 0)) g.set(x, y, g.has(x, y, 3) ? 3 : 1, i % 2 ? C.VIOLET : C.DARK_PURP);
        }
      }
    },
    AngelHeadMesh(g, C) {
      // Lágrimas de sangre, grieta y corona de espinas
      g.mir(3, 3, 9, 3, 7, 10, C.CRIMSON).fillBox(-1, 4, 10, 2, 4, 10, C.BLACK);
      g.fillBox(-6, 14, 8, 7, 14, 8, C.GOLD_D);
      for (const x of [3, 6]) g.mir(x, 17, 5, x, 20, 5, C.GOLD);
    },
    ArmMesh: (g, C) => { for (const y of [-6, -10]) g.paint(-3, y, -3, 4, y, 4, C.GOLD); g.fillBox(-1, -14, 6, 2, -12, 6, C.CRIMSON); },
    EmpSpearShaft: (g, C) => { for (const z of [-12, -4, 4, 12]) g.fillBox(-1, -1, z, 2, 2, z + 1, C.GOLD_D); nicks(g, [[7, 26]]); },
  },
};
