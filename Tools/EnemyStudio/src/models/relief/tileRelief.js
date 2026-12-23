// Relieve fino de los tiles, por nombre de malla. (g, C) => ... sobre la grilla de 32x32 (celdas de -16 a 15)

/** Farol sobre pedestal, en vez de un cubo dorado. (x, z) es la esquina mínima, ocupa 4x4. */
function lantern(g, C, x, z) {
  g.clearBox(x - 1, 6, z - 1, x + 4, 13, z + 4);
  g.fillBox(x, 6, z, x + 3, 6, z + 3, C.CURB);
  g.fillBox(x + 1, 7, z + 1, x + 2, 8, z + 2, C.CURB_L);
  g.fillBox(x, 9, z, x + 3, 9, z + 3, C.CURB);
  g.fillBox(x, 10, z, x + 3, 12, z + 3, C.GOLD);
  g.fillBox(x + 1, 13, z + 1, x + 2, 13, z + 2, C.CURB);
}

export const TILE_RELIEF = {
  TileBasicStraightMesh(g, C) {
    lantern(g, C, -13, -11);
    lantern(g, C, 9, 7);
  },
  TileBasicForkMesh(g, C) {
    // Cartel con dos flechas talladas
    g.fillBox(-6, 11, 11, 5, 14, 11, C.ROAD_L);
    for (const s of [0, 1]) {
      const m = (x) => (s ? 1 - x : x) - 1;
      for (const [x, y] of [[3, 12], [4, 12], [5, 12], [3, 13], [4, 13], [5, 13], [5, 14], [5, 11], [6, 12], [6, 13]]) g.set(m(x), y, 12, C.CURB);
    }
  },
  TileBasicCrossMesh(g, C) {
    // Roseta del cruce y remates de los hitos
    for (let x = -5; x <= 4; x++) {
      for (let z = -5; z <= 4; z++) {
        const d = Math.hypot(x + 0.5, z + 0.5);
        if (d < 5) g.fillBox(x, 4, z, x, 5, z, d < 1.6 ? C.CURB : d < 3.2 ? C.GOLD : C.CURB);
      }
    }
    for (const x of [-12, 10]) for (const z of [-12, 10]) g.fillBox(x - 1, 10, z - 1, x + 2, 10, z + 2, C.CURB_L).fillBox(x, 11, z, x + 1, 11, z + 1, C.GOLD);
  },
  CoreBaseMesh(g, C) {
    // Obeliscos con zócalo, capitel y banda dorada; sello en la tarima
    for (const x of [-12, 10]) {
      for (const z of [-12, 10]) {
        g.fillBox(x - 1, 8, z - 1, x + 2, 9, z + 2, C.CURB_L);
        g.fillBox(x - 1, 18, z - 1, x + 2, 18, z + 2, C.GOLD);
        g.fillBox(x - 1, 14, z - 1, x + 2, 14, z + 2, C.GOLD);
      }
    }
    for (let x = -8; x <= 7; x++) {
      for (let z = -8; z <= 7; z++) {
        const d = Math.hypot(x + 0.5, z + 0.5);
        if (d > 4 && d < 5.4) g.set(x, 9, z, C.MARBLE);
      }
    }
    for (let i = -11; i <= 10; i += 3) for (const e of [-12, 11]) g.set(i, 7, e, C.GOLD).set(e, 7, i, C.GOLD);
  },
  PortalArchMesh(g, C) {
    // Sillares salientes en los pilares, colmillos bajo el dintel y escalones gastados
    for (const y of [12, 19, 25]) {
      g.fillBox(-13, y, -9, -7, y, -1, C.ROCK).fillBox(6, y, -9, 12, y, -1, C.ROCK);
    }
    for (const x of [-6, -2, 1, 5]) g.fillBox(x, 26, -3, x, 27, -3, C.PURPLE).set(x, 25, -3, C.MAGENTA);
    for (const x of [-11, -5, 4, 10]) g.fillBox(x, 34, -7, x, 36, -5, C.OBS);
  },
};
