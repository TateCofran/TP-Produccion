// Relieve fino de las torretas: material -> malla -> (g, C, lado). Ver VoxelGrid para las coordenadas finas:
// el voxel normal n ocupa 2n y 2n+1, y el eje de simetría pasa entre 0 y 1.
import { hash } from '../../enemies/voxelDetail.js';

/** Cilindro a lo largo de Z repetido a los dos lados. */
const tubes = (g, x, y, z0, z1, r, c, hole) =>
  g.tube('z', x, y, z0, z1, r, c, hole).tube('z', 1 - x, y, z0, z1, r, c, hole);

/** Rueda en cada costado, mirando hacia afuera. */
const wheels = (g, y, z, x0, x1, r, c, teeth = 0) =>
  g.tube('x', y, z, x0, x1, r, c, 0, teeth).tube('x', y, z, 1 - x1, 1 - x0, r, c, 0, teeth);

const clearMir = (g, x0, y0, z0, x1, y1, z1) =>
  g.clearBox(x0, y0, z0, x1, y1, z1).clearBox(1 - x1, y0, z0, 1 - x0, y1, z1);

/** Capiteles, zócalos y clave del arco. `h` es la altura que recibió buildOpenArchBase. No sale de la huella. */
function dressBase(g, h, trim, accent, badge = accent) {
  const top = h * 2;
  g.mir4(9, 4, 9, 14, 5, 14, trim);
  g.mir4(9, top - 5, 9, 14, top - 5, 14, trim);
  // Pomos de las esquinas
  g.mir4(11, top + 2, 11, 14, top + 2, 14, trim);
  g.mir4(12, top + 3, 12, 13, top + 3, 13, accent);
  // Clave del arco en las cuatro caras
  for (const z of [14, -13]) {
    g.fillBox(-2, top - 6, z, 3, top - 3, z, trim).fillBox(0, top - 5, z, 1, top - 4, z, badge);
    g.fillBox(z, top - 6, -2, z, top - 3, 3, trim).fillBox(z, top - 5, 0, z, top - 4, 1, badge);
  }
}

/** Cinturón que sobresale un paso alrededor de una caja. */
const belt = (g, x1, y, z0, z1, c) =>
  g.mir(x1 + 1, y, z0, x1 + 1, y, z1, c).fillBox(-x1, y, z1 + 1, x1 + 1, y, z1 + 1, c);

export const TURRET_RELIEF = {
  Mat_BasicTurretVoxel: {
    BaseMesh: (g, C) => dressBase(g, 10, C.IRON, C.BLUE),
    HeadMesh(g, C) {
      // Tambores laterales redondos con insignia
      clearMir(g, 10, 2, -6, 11, 9, 5);
      wheels(g, 5.5, -0.5, 10, 11, 4.6, C.IRON);
      wheels(g, 5.5, -0.5, 12, 12, 2.6, C.BLUE);
      belt(g, 9, 1, -10, 9, C.COPPER);
      // Placas de la cara, junto al cañón
      g.mir(5, 2, 10, 8, 9, 10, C.STEEL_L);
      g.mir(6, 7, 11, 7, 7, 11, C.BLUE);
      // Techo con cumbrera
      g.clearBox(-6, 13, -8, 7, 13, 7);
      g.fillBox(-4, 13, -7, 5, 13, 6, C.COPPER).fillBox(-1, 14, -6, 2, 14, 0, C.IRON);
    },
    BarrelMesh(g, C) {
      g.clearBox(-10, -10, -4, 10, 10, 24);
      g.tube('z', 0.5, 0.5, 0, 7, 3.6, C.IRON);
      g.tube('z', 0.5, 0.5, 2, 2, 4.2, C.COPPER).tube('z', 0.5, 0.5, 6, 6, 4.2, C.COPPER);
      g.tube('z', 0.5, 0.5, 8, 15, 2.3, C.STEEL_L);
      g.tube('z', 0.5, 0.5, 16, 17, 3.2, C.COPPER).tube('z', 0.5, 0.5, 18, 19, 3.6, C.COPPER, 1.7);
    },
  },

  Mat_FireTurretVoxel: {
    BaseMesh: (g, C) => dressBase(g, 10, C.COPPER, C.FIRE),
    HeadMesh(g, C) {
      // Tanques de combustible redondos, con zunchos
      clearMir(g, 10, 2, -6, 13, 9, 5);
      tubes(g, 11.5, 5.5, -6, 5, 3.6, C.COPPER);
      tubes(g, 11.5, 5.5, -7, 6, 2.4, C.COPPER);
      for (const z of [-4, 3]) tubes(g, 11.5, 5.5, z, z, 4.2, C.IRON);
      // Chimeneas acampanadas con brasa
      g.mir(5, 16, -11, 10, 18, -6, C.IRON);
      clearMir(g, 7, 18, -9, 8, 18, -8);
      g.mir(7, 17, -9, 8, 17, -8, C.FIRE);
      // Boca del horno detrás de una reja
      g.mir(5, 2, 10, 8, 9, 10, C.COPPER);
      g.mir(6, 3, 10, 7, 8, 10, C.FIRE);
      for (const y of [4, 7]) g.mir(5, y, 11, 8, y, 11, C.IRON);
      g.clearBox(-6, 13, -8, 7, 13, 7).fillBox(-4, 13, -6, 5, 13, 5, C.COPPER);
    },
    NozzlesMesh(g, C) {
      clearMir(g, 4, -4, -2, 9, 5, 18);
      tubes(g, 5.5, 0.5, 0, 11, 2.3, C.IRON);
      tubes(g, 5.5, 0.5, 4, 5, 2.9, C.COPPER);
      tubes(g, 5.5, 0.5, 11, 12, 2.9, C.COPPER);
      tubes(g, 5.5, 0.5, 13, 15, 3.6, C.COPPER, 1.7);
    },
  },

  Mat_TeslaTurretVoxel: {
    BaseMesh(g, C) {
      dressBase(g, 10, C.COPPER, C.BLUE);
      // Aisladores
      for (const y of [24, 27]) g.mir4(11, y, 11, 14, y, 14, C.STEEL_L);
      g.mir4(11, 30, 11, 14, 31, 14, C.STEEL_L);
    },
    DynamoMesh(g, C) {
      clearMir(g, 4, -2, -8, 9, 5, 9);
      g.clearBox(-1, -2, -8, 2, 3, -3).clearBox(-1, -2, 4, 2, 3, 9);
      g.tube('y', 0.5, 0.5, -1, 2, 6.8, C.COPPER, 0, 8);
      g.tube('y', 0.5, 0.5, -2, 3, 3.4, C.STEEL_L);
    },
    CoilMesh(g, C) {
      // Bobinas redondas, más chicas hacia arriba, separadas por aisladores
      g.clearBox(-12, 0, -12, 13, 29, 13);
      g.tube('y', 0.5, 0.5, 0, 29, 2.3, C.STEEL_D);
      [[3, 8.6], [9, 8], [15, 7.2], [21, 6.2]].forEach(([y, r]) => {
        g.tube('y', 0.5, 0.5, y, y + 2, r, C.COPPER, r - 2.8);
        g.tube('y', 0.5, 0.5, y + 1, y + 1, r - 1, C.IRON);
        g.tube('y', 0.5, 0.5, y + 4, y + 4, 3.6, C.STEEL_L);
      });
      g.tube('y', 0.5, 0.5, 28, 29, 4.2, C.COPPER);
    },
  },

  Mat_SniperTurretVoxel: {
    BaseMesh(g, C) {
      dressBase(g, 12, C.STEEL_D, C.BLUE);
      // La escalera pasa a tener peldaños
      for (let y = 2; y <= 25; y++) if (y % 4 > 1) g.clearBox(-14, y, -1, -14, y, 2);
    },
    RadarMesh(g, C) {
      g.clearBox(-6, 4, 2, 7, 10, 5);
      g.tube('z', 0.5, 6.5, 2, 2, 4.6, C.STEEL_D).tube('z', 0.5, 6.5, 3, 3, 4.6, C.STEEL_L, 3.4);
      g.fillBox(0, 6, 3, 1, 7, 5, C.BLUE);
    },
    HeadMesh(g, C) {
      belt(g, 7, 1, -10, 7, C.STEEL_L);
      // Mantelete en ángulo alrededor del cañón
      g.mir(3, 1, 8, 7, 9, 9, C.STEEL_D).mir(4, 2, 10, 6, 8, 10, C.BLUE);
      g.mir(8, 3, -6, 8, 6, 4, C.IRON);
      g.fillBox(-1, 18, -11, 2, 19, -8, C.BLUE);
    },
    SniperBarrelMesh(g, C) {
      g.clearBox(-6, -6, 0, 6, 8, 40);
      g.fillBox(-2, -2, 0, 3, 3, 13, C.IRON).mir(4, -1, 3, 4, 1, 10, C.STEEL_D);
      g.tube('z', 0.5, 0.5, 14, 31, 1.7, C.STEEL_L);
      for (const z of [14, 21, 27]) g.tube('z', 0.5, 0.5, z, z + 1, 2.4, C.COPPER);
      // Freno de boca con ranuras
      g.tube('z', 0.5, 0.5, 31, 37, 3.2, C.IRON);
      for (const z of [33, 35]) clearMir(g, 2, -3, z, 4, 4, z);
      g.clearBox(0, 0, 36, 1, 1, 37);
      // Mira
      g.tube('z', 0.5, 5.5, 0, 12, 1.7, C.IRON);
      g.tube('z', 0.5, 5.5, 0, 1, 2.6, C.COPPER).tube('z', 0.5, 5.5, 10, 12, 2.6, C.COPPER, 1.2);
    },
  },

  Mat_EnergyTurretVoxel: {
    BaseMesh(g, C) {
      dressBase(g, 9, C.GOLD, C.BLUE);
      // Pilones con capitel y runa encendida
      g.mir4(9, 20, 9, 12, 21, 12, C.GOLD);
      g.mir4(9, 32, 9, 12, 33, 12, C.GOLD);
      g.mir4(10, 24, 12, 11, 29, 12, C.BLUE).mir4(12, 24, 10, 12, 29, 11, C.BLUE);
    },
  },

  Mat_BallistaTurretVoxel: {
    BaseMesh: (g, C) => dressBase(g, 10, C.IRON, C.COPPER, C.STEEL_L),
    BallistaFrameMesh(g, C) {
      // Arco curvo y grueso, con zunchos y puntas de hierro
      clearMir(g, 6, 2, -7, 24, 6, 13);
      for (let x = 6; x <= 23; x++) {
        const t = (x - 6) / 17;
        const z = Math.round(11 - 10 * t ** 1.7);
        const half = t < 0.7 ? 2 : 1;
        const c = t > 0.86 || x % 6 === 0 ? C.IRON : C.WOOD_L;
        g.mir(x, t < 0.7 ? 1 : 2, z - half, x, t < 0.7 ? 6 : 5, z + half, c);
      }
      // Cuerda
      for (let x = 3; x <= 22; x++) {
        const z = Math.round(-6 + (x - 3) * 0.37);
        g.mir(x, 5, z, x, 5, z, C.MARBLE);
      }
      g.fillBox(-6, 0, 10, 7, 7, 15, C.IRON).fillBox(-2, 2, 16, 3, 6, 16, C.COPPER);
      // Tornos para tensar
      wheels(g, 3, -10, 6, 7, 3.6, C.COPPER, 8);
      wheels(g, 3, -10, 8, 9, 1.5, C.IRON);
    },
  },

  Mat_MortarTurretVoxel: {
    BaseMesh: (g, C) => dressBase(g, 10, C.IRON, C.COPPER),
    MountMesh(g, C) {
      // Cureña con ruedas dentadas y muñones
      belt(g, 9, 1, -10, 9, C.COPPER);
      clearMir(g, 6, 6, -4, 9, 13, 5);
      wheels(g, 8.5, 0.5, 8, 9, 5.4, C.IRON, 10);
      wheels(g, 8.5, 0.5, 10, 11, 2.4, C.COPPER);
    },
    MortarTubeMesh(g, C) {
      g.clearBox(-10, -10, -10, 11, 11, 18);
      g.tube('z', 0.5, 0.5, -7, -6, 4.4, C.IRON).tube('z', 0.5, 0.5, -5, 11, 6.8, C.IRON);
      for (const z of [-2, 5]) g.tube('z', 0.5, 0.5, z, z + 1, 7.5, C.COPPER);
      g.tube('z', 0.5, 0.5, 12, 15, 7.8, C.COPPER, 4.4);
      g.clearBox(-2, -2, 9, 3, 3, 12);
    },
  },

  Mat_RiftCannonVoxel: {
    BaseMesh: (g, C) => dressBase(g, 10, C.IRON, C.VIOLET),
    RiftChassisMesh(g, C) {
      belt(g, 9, 1, -10, 5, C.STEEL_D);
      // Techo de cristal facetado con agujas
      g.clearBox(-7, 12, -9, 8, 13, 4);
      g.fillBox(-4, 12, -7, 5, 12, 2, C.VIOLET).fillBox(-2, 13, -6, 3, 14, 0, C.VIOLET);
      g.mir(4, 12, -9, 6, 17, -7, C.VIOLET).mir(5, 18, -8, 5, 20, -8, C.VIOLET);
      g.mir(7, 12, -5, 8, 14, -4, C.VIOLET);
      // Cristales sobre los rieles y garras en la punta
      for (const [z, h] of [[9, 1], [14, 3], [19, 2]]) {
        g.mir(6, 8, z, 9, 8, z + 2, C.STEEL_D).mir(7, 9, z, 8, 9 + h, z + 1, C.VIOLET);
      }
      g.mir(6, 8, 23, 9, 9, 25, C.STEEL_L).mir(5, 9, 24, 5, 9, 25, C.STEEL_L);
      g.mir(6, 0, 23, 9, 1, 25, C.STEEL_L);
    },
  },

  Mat_WarBannerVoxel: {
    BannerStandMesh(g, C) {
      dressBase(g, 8, C.IRON, C.GOLD, C.RED);
      // Braseros
      g.mir(9, 20, 9, 12, 21, 12, C.IRON);
      // Asta con anillos y punta de lanza
      for (const y of [24, 36, 46]) g.fillBox(-1, y, -1, 2, y + 1, 2, C.GOLD);
      g.clearBox(-3, 54, -3, 4, 60, 4);
      g.fillBox(-2, 54, -1, 3, 55, 2, C.GOLD).fillBox(-2, 56, 0, 3, 58, 1, C.STEEL_L);
      g.fillBox(-1, 59, 0, 2, 60, 1, C.STEEL_L).fillBox(0, 61, 0, 1, 62, 1, C.STEEL_L);
      g.mir(11, 49, 1, 12, 52, 4, C.GOLD);
    },
    BannerClothMesh(g, C) {
      // Bordes dorados, flecos rotos y escudo en relieve
      g.paint(-8, -22, 0, -8, -1, 1, C.GOLD).paint(9, -22, 0, 9, -1, 1, C.GOLD);
      for (let x = -8; x <= 9; x++) {
        const cut = Math.floor(hash(x >> 1, 21, 3) * 4);
        if (cut) g.clearBox(x, -22, 0, x, -22 + cut - 1, 1);
      }
      for (let x = -5; x <= 6; x++) {
        for (let y = -17; y <= -4; y++) {
          const d = Math.abs(x - 0.5) + Math.abs(y + 10.5) * 0.8;
          if (d <= 6 && d > 4.6) g.set(x, y, 2, C.GOLD);
        }
      }
      g.fillBox(0, -14, 2, 1, -7, 2, C.GOLD).fillBox(-2, -10, 2, 3, -9, 2, C.GOLD);
    },
  },

  Mat_PurifierVoxel: {
    SanctuaryChurchMesh(g, C) {
      dressBase(g, 11, C.GOLD, C.GOLD, C.BLUE);
      // Columnas con basa, collarino y capitel
      g.mir4(7, 24, 7, 10, 25, 10, C.GOLD);
      g.mir4(7, 31, 7, 10, 31, 10, C.GOLD);
      g.mir4(7, 37, 7, 10, 39, 10, C.GOLD);
      // Vitrales a los lados de la clave
      for (const z of [14, -13]) {
        g.mir(5, 17, z, 7, 19, z, C.BLUE);
        g.fillBox(z, 17, 5, z, 19, 7, C.BLUE).fillBox(z, 17, -6, z, 19, -4, C.BLUE);
      }
    },
    PurifierRingMesh(g, C) {
      // Aro redondo con rayos de sol
      g.clearBox(-12, -2, -12, 13, 4, 13);
      g.tube('y', 0.5, 0.5, 0, 1, 9, C.GOLD, 7);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        for (let r = 9; r <= 11; r++) {
          const x = Math.round(0.5 + Math.cos(a) * r - 0.5);
          const z = Math.round(0.5 + Math.sin(a) * r - 0.5);
          g.fillBox(x, 0, z, x + 1, 1, z + 1, C.GOLD);
        }
      }
    },
  },

  Mat_GuillotineVoxel: {
    FrameMesh(g, C) {
      dressBase(g, 8, C.IRON, C.RED);
      for (const y of [20, 32, 44]) g.mir(9, y, -3, 12, y + 1, 4, C.IRON);
      // Escuadras bajo el travesaño y calavera
      for (let i = 0; i < 5; i++) g.mir(9 - i, 47 + i, -1, 9 - i, 51, 2, C.WOOD_D);
      g.fillBox(-2, 53, 6, 3, 56, 6, C.MARBLE).fillBox(-1, 52, 6, 2, 52, 6, C.MARBLE);
      g.mir(2, 54, 6, 2, 55, 6, C.RED);
      // Hueco para el cuello
      g.clearBox(-1, 20, -4, 2, 21, 5);
    },
    GuillotineBladeMesh(g, C) {
      // Filo recto en diagonal, con bisel
      g.clearBox(-9, -8, -3, 10, 3, 4);
      for (let x = -8; x <= 9; x++) {
        const y = Math.round(-7 + (x + 8) * 0.4);
        g.fillBox(x, y, 0, x, 3, 1, C.STEEL_L).fillBox(x, y, 0, x, y + 1, 1, C.MARBLE);
      }
      g.mir(5, 5, 4, 6, 8, 4, C.RED).fillBox(-2, 6, 4, 3, 7, 4, C.STEEL_D);
    },
    Counterweight(g, C) {
      g.fillBox(0, 3, -1, 7, 3, 6, C.STEEL_L).fillBox(3, 6, 2, 4, 7, 3, C.COPPER);
    },
  },

  Mat_ReaperTurretVoxel: {
    CryptBaseMesh: (g, C) => dressBase(g, 10, C.STEEL_D, C.GREEN),
    ReaperBodyMesh(g, C) {
      // Ruedo roto
      for (let i = -8; i <= 9; i++) {
        const front = Math.floor(hash(i >> 1, 31, 1) * 4);
        const back = Math.floor(hash(i >> 1, 31, 2) * 4);
        if (front) g.clearBox(i, 0, 6, i, front, 7);
        if (back) g.clearBox(i, 0, -6, i, back, -5);
      }
      // Faja con cadena y broche
      g.mir(10, 5, -6, 10, 6, 7, C.STEEL_D).fillBox(-8, 5, 8, 9, 6, 8, C.STEEL_D);
      g.fillBox(-1, 4, 9, 2, 7, 9, C.GREEN);
      // Hombreras con púas de hueso
      g.mir(8, 19, -5, 12, 21, 6, C.STEEL_D).mir(11, 24, 0, 11, 26, 1, C.GREEN);
      // Capucha profunda, con pico
      g.mir(6, 20, 8, 7, 31, 9, C.STEEL_D).fillBox(-5, 30, 8, 6, 33, 9, C.STEEL_D);
      // Costuras de la túnica
      for (const x of [6, 9]) g.paint(x, 0, -6, x, 17, 7, C.STONE_D).paint(1 - x, 0, -6, 1 - x, 17, 7, C.STONE_D);
      g.fillBox(-3, 34, 0, 4, 35, 7, C.IRON);
      // Calavera: nariz, dientes y cuencas
      g.paint(-4, 25, 3, 5, 28, 3, C.STONE_D).fillBox(-4, 24, 4, 5, 24, 4, C.MARBLE);
      g.fillBox(0, 25, 4, 1, 28, 4, C.MARBLE).fillBox(-4, 29, 4, 5, 29, 4, C.MARBLE);
      for (const x of [-2, 0, 2, 4]) g.paint(x - 1, 22, 3, x - 1, 23, 3, C.IRON);
    },
    DeathScytheMesh(g, C) {
      // Hoja curva: acero arriba, filo espectral abajo
      g.clearBox(-2, 5, 6, 3, 27, 34);
      for (let z = 6; z <= 31; z++) {
        const t = (z - 6) / 25;
        const top = Math.round(25 - 18 * t * t);
        const low = top - Math.round(8 * (1 - t));
        g.fillBox(0, low, z, 1, top, z, C.STEEL_L).fillBox(0, low, z, 1, Math.min(top, low + 2), z, C.GREEN);
        if (z % 6 === 0 && t < 0.8) g.fillBox(0, top + 1, z, 1, top + 1, z + 1, C.STEEL_L);
      }
      g.fillBox(-1, 17, 3, 2, 26, 6, C.STEEL_D);
      for (const y of [-26, -16, 8]) g.fillBox(-1, y, 3, 2, y + 1, 6, C.MARBLE);
    },
  },

  Mat_WardenTurretVoxel: {
    MonolithMesh(g, C) {
      dressBase(g, 10, C.STEEL_D, C.GOLD, C.BLUE);
      // Antenas con anillos
      for (const y of [25, 29]) g.mir4(9, y, 9, 12, y, 12, C.GOLD);
      g.mir4(9, 33, 9, 12, 33, 12, C.STEEL_L);
      // Estandartes en punta, colgados de una barra
      for (const [z, out] of [[13, 14], [-12, -13]]) {
        g.clearBox(-2, 14, out, 3, 17, out);
        g.fillBox(-3, 6, z, 4, 17, z, C.BLUE).fillBox(-1, 4, z, 2, 5, z, C.BLUE);
        g.fillBox(-5, 18, out, 6, 18, out, C.GOLD);
        for (let y = 7; y <= 15; y++) {
          const w = y > 11 ? 2 : Math.max(0, y - 8);
          g.mir(1, y, out, 1 + w, y, out, C.GOLD);
        }
        g.fillBox(0, 11, out, 1, 14, out, C.BLUE);
      }
    },
  },
};
