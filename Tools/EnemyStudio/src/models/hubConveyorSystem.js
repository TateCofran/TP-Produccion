import * as THREE from 'three';
import { enableShadows, makeGlowMaterial } from '../enemies/animHelpers.js';
import { VoxelGrid, createVoxelPaletteMaterial } from '../enemies/voxelBuilder.js';

const PALETTE = [
  '#2c3442', // 0: Hierro oscuro
  '#454f62', // 1: Acero medio
  '#6c788e', // 2: Acero claro
  '#c99636', // 3: Bronce / latón
  '#e8c454', // 4: Oro brillante
  '#1b2029', // 5: Banda cinta oscura
  '#2c3342', // 6: Banda cinta clara
  '#3b5438', // 7: Pasto tile
  '#c7bfb0', // 8: Camino adoquín
  '#e03628', // 9: Lava / Fire rojo
  '#66d0ff', // 10: Hielo / Tesla cian
  '#ffd933', // 11: Stun / Oro amarillo
  '#9e45d9', // 12: Anti-heal púrpura
  '#7a5234', // 13: Madera torreta
  '#ece2c8', // 14: Mármol / Purifier
  '#ff8a24', // 15: Brasa naranja
];

const K = {
  IRON_D: 0, IRON_M: 1, IRON_L: 2, BRASS: 3, GOLD: 4,
  BELT_D: 5, BELT_L: 6,
  GRASS: 7, ROAD: 8, RED: 9, CYAN: 10, YELLOW: 11, PURPLE: 12,
  WOOD: 13, MARBLE: 14, EMBER: 15,
};

let sharedConvMat = null;
function getConvMat() {
  if (!sharedConvMat) {
    sharedConvMat = createVoxelPaletteMaterial('Mat_HubConveyorVoxel', PALETTE, {
      roughness: 0.8,
      metalness: 0.22,
    });
    sharedConvMat.material.userData.shared = true;
  }
  return sharedConvMat;
}

function buildTransitTile(kind) {
  const { material, colorCount } = getConvMat();
  const g = new VoxelGrid();
  const road =
    kind === 'dps' ? K.RED :
    kind === 'slow' ? K.CYAN :
    kind === 'stun' ? K.YELLOW :
    kind === 'curse' ? K.PURPLE : K.ROAD;
  const side = kind === 'dps' ? K.IRON_D : kind === 'slow' ? K.MARBLE : K.GRASS;

  g.fillBox(-4, 0, -4, 3, 0, 3, K.IRON_D);
  for (let x = -4; x <= 3; x++) {
    for (let z = -4; z <= 3; z++) {
      g.set(x, 1, z, (x >= -2 && x <= 1) ? road : side);
    }
  }
  g.set(-3, 2, -3, road);
  g.set(2, 2, 2, road);
  return g.buildMesh(`TransitTile_${kind}`, material, 0.11, [0, 0, 0], colorCount);
}

function buildTransitTurret(variant) {
  const { material, colorCount } = getConvMat();
  const g = new VoxelGrid();
  g.fillBox(-3, 0, -3, 3, 1, 3, K.IRON_D);
  g.fillBox(-2, 2, -2, 2, 3, 2, K.ROAD);

  if (variant === 'fire') {
    g.fillBox(-2, 4, -2, 2, 7, 2, K.IRON_D);
    g.fillBox(-1, 5, -1, 1, 8, 1, K.RED);
    g.fillBox(0, 6, 2, 0, 7, 5, K.EMBER);
  } else if (variant === 'tesla') {
    g.fillBox(-2, 4, -2, 2, 5, 2, K.IRON_L);
    g.fillBox(-1, 6, -1, 1, 9, 1, K.GOLD);
    g.fillBox(-2, 7, -2, 2, 7, 2, K.CYAN);
    g.fillBox(-1, 10, -1, 1, 11, 1, K.CYAN);
  } else if (variant === 'mortar') {
    g.fillBox(-3, 4, -2, 3, 6, 2, K.WOOD);
    g.fillBox(-2, 6, -2, 2, 9, 2, K.IRON_D);
    g.fillBox(-2, 9, -2, 2, 9, 2, K.GOLD);
  } else if (variant === 'sniper') {
    g.fillBox(-2, 4, -2, 2, 6, 2, K.WOOD);
    g.fillBox(-1, 6, -1, 1, 7, 2, K.IRON_L);
    g.fillBox(0, 6, 2, 0, 7, 7, K.IRON_L);
    g.set(0, 8, 3, K.CYAN);
  } else if (variant === 'purifier') {
    g.fillBox(-2, 4, -2, 2, 8, 2, K.MARBLE);
    g.fillBox(-1, 9, -1, 1, 11, 1, K.GOLD);
    g.fillBox(-2, 10, 0, 2, 10, 0, K.GOLD);
  } else {
    g.fillBox(-2, 4, -2, 2, 6, 2, K.IRON_L);
    g.fillBox(-1, 5, 2, 1, 6, 6, K.IRON_D);
    g.set(0, 7, 0, K.CYAN);
  }
  return g.buildMesh(`TransitTurret_${variant}`, material, 0.095, [0.5, 0, 0.5], colorCount);
}

// ============================================================================
// SEGMENTO DE TUBO TRANSPARENTE STRICTAMENTE ORTOGONAL + CAJAS DE CODO 90°!
// ============================================================================
function buildOrthogonalTubeSegment(a, b, radius, glassMat, ringMat, glowMat) {
  const seg = new THREE.Group();
  const dir = new THREE.Vector3().subVectors(b, a);
  const fullLen = dir.length();
  // Recortamos 'radius' en ambos extremos donde va la Caja de Codo 90° -> CERO superposición!
  const len = fullLen - radius * 2;
  if (len <= 0.08) return seg;

  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  seg.position.copy(mid);
  seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());

  const wallT = 0.05;
  const sideW = radius * 2;
  const panelGeo = new THREE.BoxGeometry(sideW, len, wallT);
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const p = new THREE.Mesh(panelGeo, glassMat);
    p.position.set(Math.sin(ang) * radius, 0, Math.cos(ang) * radius);
    p.rotation.y = ang;
    seg.add(p);
  }

  // 4 rieles metálicos voxel en las aristas
  const railGeo = new THREE.BoxGeometry(0.11, len, 0.11);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const r = new THREE.Mesh(railGeo, ringMat);
      r.position.set(sx * radius, 0, sz * radius);
      seg.add(r);
    }
  }

  // Anillos de bronce espaciados limpiamente cada 2.8m
  const count = Math.max(1, Math.floor(len / 2.8));
  const ringBarGeo = new THREE.BoxGeometry(sideW + 0.22, 0.16, 0.16);
  const glowStripGeo = new THREE.BoxGeometry(sideW + 0.14, 0.06, 0.08);
  for (let k = 0; k <= count; k++) {
    const y = -len * 0.5 + (k / count) * len;
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const rb = new THREE.Mesh(ringBarGeo, ringMat);
      rb.position.set(Math.sin(ang) * (radius + 0.05), y, Math.cos(ang) * (radius + 0.05));
      rb.rotation.y = ang;
      seg.add(rb);
      if (k % 2 === 1) {
        const gs = new THREE.Mesh(glowStripGeo, glowMat);
        gs.position.set(Math.sin(ang) * (radius + 0.08), y, Math.cos(ang) * (radius + 0.08));
        gs.rotation.y = ang;
        seg.add(gs);
      }
    }
  }
  return seg;
}

/**
 * Caja de codo 90° limpia (marco cúbico de bronce + vidrio interior) para unir tramos ortogonales
 */
function buildElbowJunction(pos, radius, glassMat, ringMat, glowMat) {
  const box = new THREE.Group();
  box.position.copy(pos);
  const s = radius * 2 + 0.12;
  const t = 0.16;

  // 12 aristas del cubo de codo (jaula voxel limpia con vidrio transparente dentro!)
  const edgeX = new THREE.BoxGeometry(s, t, t);
  const edgeY = new THREE.BoxGeometry(t, s, t);
  const edgeZ = new THREE.BoxGeometry(t, t, s);
  const h = radius + 0.02;

  for (const a of [-h, h]) {
    for (const b of [-h, h]) {
      const ex = new THREE.Mesh(edgeX, ringMat); ex.position.set(0, a, b);
      const ey = new THREE.Mesh(edgeY, ringMat); ey.position.set(a, 0, b);
      const ez = new THREE.Mesh(edgeZ, ringMat); ez.position.set(a, b, 0);
      box.add(ex, ey, ez);
    }
  }
  // Cubo de vidrio interior
  const innerGlass = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.96, radius * 1.96, radius * 1.96), glassMat);
  box.add(innerGlass);

  // Pequeños nodos luminosos en las esquinas del codo
  const nodeGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
  for (const sx of [-h, h]) {
    const n = new THREE.Mesh(nodeGeo, glowMat);
    n.position.set(sx, h, h);
    box.add(n);
  }
  return box;
}

function buildConveyorBeltStructure(startPos, endPos, width, frameMat, slatMat, accentMat) {
  const belt = new THREE.Group();
  const dir = new THREE.Vector3().subVectors(endPos, startPos);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(startPos, endPos).multiplyScalar(0.5);
  belt.position.copy(mid);
  belt.rotation.y = Math.atan2(dir.x, dir.z);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.20, len), frameMat);
  deck.position.y = -0.10;
  belt.add(deck);

  for (const sx of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, len), accentMat);
    rail.position.set(sx * (width * 0.5 + 0.05), 0.02, 0);
    belt.add(rail);
  }

  const legH = Math.max(0.2, startPos.y - 0.5);
  const legCount = Math.max(2, Math.ceil(len / 2.2));
  for (let i = 0; i <= legCount; i++) {
    const z = -len * 0.5 + (i / legCount) * len;
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, legH, 0.14), frameMat);
      leg.position.set(sx * (width * 0.45), -legH * 0.5 - 0.1, z);
      belt.add(leg);
    }
  }

  const slats = [];
  const slatCount = Math.max(4, Math.floor(len / 0.45));
  const slatGeo = new THREE.BoxGeometry(width - 0.08, 0.05, 0.18);
  for (let i = 0; i < slatCount; i++) {
    const s = new THREE.Mesh(slatGeo, slatMat);
    s.position.y = 0.025;
    belt.add(s);
    slats.push(s);
  }

  return { group: belt, slats, len };
}

/**
 * TUBO GIGANTE VERTICAL HACIA ABAJO EN LA SALA DERECHA (Despacho en tandas al campo de batalla!)
 * Situado en el centro-sur de la Sala Derecha: brocal elevado de bronce/piedra + pozo profundo
 * con paredes transparentes bajando -11m debajo del piso y anillo luminoso de succión!
 */
function buildGiantDropChute(x, z, frameMat, brassMat, glowMat) {
  const chute = new THREE.Group();
  chute.name = 'RightHall_GiantDropChute';
  chute.position.set(x, 0.5, z);

  const outer = 2.6;
  const wallT = 0.36;
  const hCurb = 1.05;

  // Brocal cuadrado monumental (y = 0..1.05m) con 4 paredes dejando el hueco central abierto!
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const w = new THREE.Mesh(new THREE.BoxGeometry(outer, hCurb, wallT), frameMat);
    w.position.set(Math.sin(ang) * (outer * 0.5 - wallT * 0.5), hCurb * 0.5, Math.cos(ang) * (outer * 0.5 - wallT * 0.5));
    w.rotation.y = ang;
    chute.add(w);

    // Moldura dorada en el borde superior donde los constructores arrojan las piezas
    const rim = new THREE.Mesh(new THREE.BoxGeometry(outer + 0.12, 0.16, wallT + 0.12), brassMat);
    rim.position.set(Math.sin(ang) * (outer * 0.5 - wallT * 0.5), hCurb + 0.06, Math.cos(ang) * (outer * 0.5 - wallT * 0.5));
    rim.rotation.y = ang;
    chute.add(rim);
  }

  // Anillo luminoso interior de despacho (pulsa cuando cae cada tanda!)
  const dispatchRing = new THREE.Group();
  dispatchRing.name = 'DispatchPulseRing';
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(outer - wallT * 2, 0.14, 0.08), glowMat);
    strip.position.set(Math.sin(ang) * (outer * 0.5 - wallT - 0.02), hCurb - 0.14, Math.cos(ang) * (outer * 0.5 - wallT - 0.02));
    strip.rotation.y = ang;
    dispatchRing.add(strip);
  }
  chute.add(dispatchRing);

  // Pozo oscuro central (para tapar el piso de la sala y dar sensación de profundidad real!)
  const voidWell = new THREE.Mesh(
    new THREE.PlaneGeometry(outer - wallT * 2 + 0.05, outer - wallT * 2 + 0.05),
    new THREE.MeshBasicMaterial({ color: 0x05070e })
  );
  voidWell.rotation.x = -Math.PI / 2;
  voidWell.position.y = 0.06;
  chute.add(voidWell);

  // Conducto gigante de vidrio transparente + anillos bajando -10m debajo del piso!
  const chuteGlass = new THREE.MeshStandardMaterial({
    color: 0x7ae4ff,
    transparent: true,
    opacity: 0.22,
    roughness: 0.15,
    depthWrite: false,
  });
  const lowerTube = buildOrthogonalTubeSegment(
    new THREE.Vector3(0, 0.2, 0),
    new THREE.Vector3(0, -10.5, 0),
    1.18,
    chuteGlass,
    brassMat,
    glowMat
  );
  chute.add(lowerTube);

  // Luz interior del pozo iluminando las tandas al caer
  const wellLight = new THREE.PointLight(0x45d8ff, 4.5, 9, 1.4);
  wellLight.position.set(0, 1.1, 0);
  chute.add(wellLight);

  return { group: chute, dispatchRing, wellLight };
}

function buildPolylineSampler(points) {
  const segLens = [];
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const d = points[i].distanceTo(points[i + 1]);
    segLens.push(d);
    total += d;
  }
  return {
    total,
    sample(u) {
      const dist = THREE.MathUtils.clamp(u, 0, 0.9999) * total;
      let acc = 0;
      for (let i = 0; i < segLens.length; i++) {
        if (acc + segLens[i] >= dist || i === segLens.length - 1) {
          const lt = segLens[i] > 0 ? (dist - acc) / segLens[i] : 0;
          const pos = new THREE.Vector3().lerpVectors(points[i], points[i + 1], THREE.MathUtils.clamp(lt, 0, 1));
          const dir = new THREE.Vector3().subVectors(points[i + 1], points[i]).normalize();
          return { pos, dir };
        }
        acc += segLens[i];
      }
      return { pos: points[0].clone(), dir: new THREE.Vector3(1, 0, 0) };
    },
  };
}

// ============================================================================
// SISTEMA COMPLETO: CINTAS LIMPIAS + TUBOS 90° ORTOGONALES + TUBO GIGANTE HACIA ABAJO!
// ============================================================================
export function createHubConveyorSystem() {
  const root = new THREE.Group();
  root.name = 'Hub_Conveyors_And_GlassTubes';

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x353f52, roughness: 0.75, metalness: 0.35 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc99636, roughness: 0.5, metalness: 0.48 });
  const slatMat = new THREE.MeshStandardMaterial({ color: 0x202633, roughness: 0.92, metalness: 0.08 });

  const tileGlassMat = new THREE.MeshStandardMaterial({
    color: 0xa8e8ff,
    transparent: true,
    opacity: 0.24,
    roughness: 0.12,
    metalness: 0.15,
    depthWrite: false,
  });
  const turretGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffd098,
    transparent: true,
    opacity: 0.24,
    roughness: 0.12,
    metalness: 0.15,
    depthWrite: false,
  });

  const cyanGlow = makeGlowMaterial('Mat_TubeGlowCyan', 0x55e8ff, 0x00a8ff, 2.2);
  const amberGlow = makeGlowMaterial('Mat_TubeGlowAmber', 0xff9b36, 0xe85500, 2.2);

  // ==========================================================================
  // LÍNEA 1 — TILES (100% ÁNGULOS RECTOS 90°! CERO COLISIONES CON TANQUES!)
  //   0->1: Cinta recta corta al lado del banco de tallado (NO cruza tanques ni alquimista!)
  //   1->2: Subida vertical EXACTA 90° por encima de toda la sala (y = 1.35 -> 7.8)
  //   2->3: Tramo horizontal EXACTO 90° en -Z a altura de techo (z = -14.2 -> -19.8)
  //   3->4: Gran recta EXACTA 90° en +X cruzando Sala Izq -> FONDO SALA CENTRAL -> Sala Der!
  //   4->5: Tramo horizontal EXACTO 90° en +Z en techo Sala Der (z = -19.8 -> -7.6)
  //   5->6: Bajada vertical EXACTA 90° hasta la tarima de recepción de Tiles (y = 7.8 -> 1.35)
  //   6->7: Cinta recta corta de entrega sobre la tarima de Tiles
  // ==========================================================================
  const tilePathPoints = [
    new THREE.Vector3(-44.4, 1.35, -10.7),
    new THREE.Vector3(-44.4, 1.35, -14.2),
    new THREE.Vector3(-44.4, 7.80, -14.2),
    new THREE.Vector3(-44.4, 7.80, -19.8),
    new THREE.Vector3( 49.4, 7.80, -19.8),
    new THREE.Vector3( 49.4, 7.80,  -7.6),
    new THREE.Vector3( 49.4, 1.35,  -7.6),
    new THREE.Vector3( 46.8, 1.35,  -7.6),
  ];

  // ==========================================================================
  // LÍNEA 2 — TORRETAS (100% ÁNGULOS RECTOS 90°! CERO COLISIONES CON HORNO!)
  //   0->1: Cinta recta corta desde el banco de forja hacia +X (delante del horno!)
  //   1->2: Subida vertical EXACTA 90° (y = 1.35 -> 4.8)
  //   2->3: Tramo horizontal EXACTO 90° en -Z pasando al costado libre del horno (x = -33.2)
  //   3->4: Gran recta EXACTA 90° en +X cruzando FONDO SALA CENTRAL (y = 4.8, z = -19.8) -> Sala Der!
  //   4->5: Tramo horizontal EXACTO 90° en +Z sobre el sector Torretas (x = +34.4)
  //   5->6: Bajada vertical EXACTA 90° hasta la tarima de recepción de Torretas
  //   6->7: Cinta recta corta de entrega sobre la tarima de Torretas
  // ==========================================================================
  const turretPathPoints = [
    new THREE.Vector3(-37.4, 1.35, -10.8),
    new THREE.Vector3(-32.8, 1.35, -10.8),
    new THREE.Vector3(-32.8, 4.80, -10.8),
    new THREE.Vector3(-32.8, 4.80, -19.8),
    new THREE.Vector3( 34.4, 4.80, -19.8),
    new THREE.Vector3( 34.4, 4.80,  -7.8),
    new THREE.Vector3( 34.4, 1.35,  -7.8),
    new THREE.Vector3( 36.2, 1.35,  -7.8),
  ];

  // 1) Cintas rectas limpias (sin ángulos rectos superpuestos!)
  const animatedBelts = [];
  const addBelt = (pA, pB, w, accent) => {
    const b = buildConveyorBeltStructure(pA, pB, w, frameMat, slatMat, accent);
    root.add(b.group);
    animatedBelts.push(b);
  };
  addBelt(tilePathPoints[0], tilePathPoints[1], 1.15, cyanGlow);
  addBelt(tilePathPoints[6], tilePathPoints[7], 1.15, cyanGlow);
  addBelt(turretPathPoints[0], turretPathPoints[1], 1.15, amberGlow);
  addBelt(turretPathPoints[6], turretPathPoints[7], 1.15, amberGlow);

  // 2) Tubos transparentes STRICTAMENTE ORTOGONALES (tramos 1..6) + Cajas de Codo 90° en cada esquina!
  const tileR = 0.86;
  for (let i = 1; i < 6; i++) {
    root.add(buildOrthogonalTubeSegment(tilePathPoints[i], tilePathPoints[i + 1], tileR, tileGlassMat, brassMat, cyanGlow));
  }
  for (let i = 1; i <= 6; i++) {
    root.add(buildElbowJunction(tilePathPoints[i], tileR, tileGlassMat, brassMat, cyanGlow));
  }

  const turretR = 0.90;
  for (let i = 1; i < 6; i++) {
    root.add(buildOrthogonalTubeSegment(turretPathPoints[i], turretPathPoints[i + 1], turretR, turretGlassMat, brassMat, amberGlow));
  }
  for (let i = 1; i <= 6; i++) {
    root.add(buildElbowJunction(turretPathPoints[i], turretR, turretGlassMat, brassMat, amberGlow));
  }

  // Ménsulas en la pared trasera de la Sala Central sosteniendo ambos tubos a z = -19.8!
  for (const sx of [-10, -4, 4, 10]) {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.2, 5.2), frameMat);
    bracket.position.set(sx, 6.3, -22.6);
    root.add(bracket);
    const clampTop = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.35, 2.2), brassMat);
    clampTop.position.set(sx, 7.8, -20.6);
    const clampBot = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.35, 2.2), brassMat);
    clampBot.position.set(sx, 4.8, -20.6);
    root.add(clampTop, clampBot);
  }

  // 3) TUBO GIGANTE VERTICAL HACIA ABAJO EN LA SALA DERECHA (x = +42.0, z = -9.6)
  //    donde los constructores tiran las tandas de Tiles y Torretas hacia el campo de batalla!
  const dropChute = buildGiantDropChute(42.0, -9.6, frameMat, brassMat, cyanGlow);
  root.add(dropChute.group);

  // Tandas de piezas cayendo en cascada hacia abajo por el Tubo Gigante!
  const batchItems = [
    { mesh: buildTransitTile('slow'),      offsetX: -0.42, offsetZ: -0.25, delay: 0.00 },
    { mesh: buildTransitTurret('basic'),   offsetX:  0.42, offsetZ: -0.20, delay: 0.06 },
    { mesh: buildTransitTile('dps'),       offsetX:  0.00, offsetZ:  0.38, delay: 0.12 },
    { mesh: buildTransitTurret('fire'),    offsetX: -0.36, offsetZ:  0.32, delay: 0.18 },
    { mesh: buildTransitTile('stun'),      offsetX:  0.36, offsetZ: -0.34, delay: 0.24 },
  ];
  for (const bi of batchItems) root.add(bi.mesh);

  // 4) Cargas continuas viajando por las cintas y tubos ortogonales
  const tileSampler = buildPolylineSampler(tilePathPoints);
  const turretSampler = buildPolylineSampler(turretPathPoints);

  const tileKinds = ['slow', 'dps', 'stun', 'basic', 'curse', 'slow', 'dps', 'stun', 'basic', 'curse'];
  const tilePackets = tileKinds.map((kind, i) => {
    const mesh = buildTransitTile(kind);
    root.add(mesh);
    return { mesh, phase: i / tileKinds.length };
  });

  const turretKinds = ['basic', 'fire', 'tesla', 'sniper', 'mortar', 'purifier', 'basic', 'fire', 'tesla', 'mortar'];
  const turretPackets = turretKinds.map((variant, i) => {
    const mesh = buildTransitTurret(variant);
    root.add(mesh);
    return { mesh, phase: i / turretKinds.length };
  });

  enableShadows(root);

  let elapsed = 0;

  function update(dt) {
    elapsed += dt;

    // Listones móviles de las 4 cintas cortas
    for (const b of animatedBelts) {
      const n = b.slats.length;
      const step = b.len / n;
      const shift = (elapsed * 1.65) % step;
      for (let i = 0; i < n; i++) {
        b.slats[i].position.z = -b.len * 0.5 + i * step + shift;
      }
    }

    // 10 Tiles viajando por el circuito ortogonal de Tiles
    const tileCycleSec = 26.0;
    for (const pkt of tilePackets) {
      const u = ((elapsed / tileCycleSec) + pkt.phase) % 1.0;
      const { pos, dir } = tileSampler.sample(u);
      pkt.mesh.position.copy(pos);
      if (pos.y > 2.0) {
        pkt.mesh.rotation.y = elapsed * 0.8 + pkt.phase * 6.28;
      } else {
        pkt.mesh.rotation.y = Math.atan2(dir.x, dir.z);
      }
      const edgeScale = Math.min(1, u * 28, (1 - u) * 28);
      pkt.mesh.scale.setScalar(Math.max(0.001, edgeScale));
    }

    // 10 Torretas viajando por el circuito ortogonal de Torretas
    const turretCycleSec = 28.0;
    for (const pkt of turretPackets) {
      const u = ((elapsed / turretCycleSec) + pkt.phase) % 1.0;
      const { pos, dir } = turretSampler.sample(u);
      pkt.mesh.position.copy(pos);
      if (pos.y > 2.0) {
        pkt.mesh.position.y -= 0.28;
        pkt.mesh.rotation.y = -elapsed * 0.7 + pkt.phase * 6.28;
      } else {
        pkt.mesh.rotation.y = Math.atan2(dir.x, dir.z);
      }
      const edgeScale = Math.min(1, u * 28, (1 - u) * 28);
      pkt.mesh.scale.setScalar(Math.max(0.001, edgeScale));
    }

    // TANDAS CAYENDO EN CASCADA POR EL TUBO GIGANTE HACIA ABAJO (cada 5.5s sale una tanda completa!)
    const batchDur = 5.5;
    const batchPhase = (elapsed / batchDur) % 1.0;
    let anyDropping = false;

    for (const bi of batchItems) {
      // Cada pieza de la tanda entra al tubo en batchPhase = 0.42 + delay y cae durante 0.34 del ciclo!
      const localT = (batchPhase - (0.42 + bi.delay));
      if (localT >= 0 && localT <= 0.36) {
        anyDropping = true;
        const k = localT / 0.36; // 0..1 caída acelerada (gravedad k*k!)
        bi.mesh.visible = true;
        const startY = 1.95;
        const endY = -9.5;
        bi.mesh.position.set(
          42.0 + bi.offsetX * (1 - k * 0.35),
          THREE.MathUtils.lerp(startY, endY, k * k),
          -9.6 + bi.offsetZ * (1 - k * 0.35)
        );
        bi.mesh.rotation.y = elapsed * 3.5 + bi.delay * 12;
        bi.mesh.rotation.x = k * 1.4;
        const s = Math.min(1, k * 8, (1 - k) * 6);
        bi.mesh.scale.setScalar(Math.max(0.001, s));
      } else {
        bi.mesh.visible = false;
      }
    }

    // Pulso luminoso del anillo del Tubo Gigante mientras cae la tanda!
    const pulse = anyDropping ? 1.0 + Math.sin(elapsed * 16) * 0.08 : 1.0;
    dropChute.dispatchRing.scale.set(pulse, 1, pulse);
    dropChute.wellLight.intensity = anyDropping ? 8.5 : 3.8;
  }

  return { group: root, update };
}
