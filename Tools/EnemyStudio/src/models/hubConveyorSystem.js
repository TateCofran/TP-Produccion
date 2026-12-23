import * as THREE from 'three';
import { enableShadows, makeGlowMaterial } from '../enemies/animHelpers.js';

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
function buildElbowJunction(pos, radius, glassMat, ringMat, glowMat, openings) {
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
  // Vidrio en las caras cerradas; por las abiertas entran y salen las piezas
  for (const n of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const normal = new THREE.Vector3(...n);
    if (openings.some((o) => o.dot(normal) > 0.9)) continue;
    const pane = new THREE.Mesh(new THREE.BoxGeometry(...n.map((c) => (c ? 0.05 : radius * 2))), glassMat);
    pane.position.copy(normal).multiplyScalar(radius);
    box.add(pane);
  }

  // Pequeños nodos luminosos en las esquinas del codo
  const nodeGeo = new THREE.BoxGeometry(0.26, 0.26, 0.26);
  for (const sx of [-h, h]) {
    const n = new THREE.Mesh(nodeGeo, glowMat);
    n.position.set(sx, h, h);
    box.add(n);
  }
  return box;
}

/** `open` = metros sin baranda en cada punta, donde se cargan o se agarran las piezas. */
function buildConveyorBeltStructure(startPos, endPos, width, frameMat, slatMat, accentMat, open = [0, 0]) {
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
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, len - open[0] - open[1]), accentMat);
    rail.position.set(sx * (width * 0.5 + 0.05), 0.02, (open[0] - open[1]) / 2);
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
  const hCurb = 0.8; // Bajo: los constructores (1.25 m) tienen que poder tirar piezas por encima

  // Brocal cuadrado monumental (y = 0..0.8m) con 4 paredes dejando el hueco central abierto!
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

  // Pozo real: el piso de la sala tiene el hueco abierto (ver buildLargeWingHall) y el conducto
  // se ve hacia abajo hasta perderse en un fondo oscuro.
  const shaft = new THREE.Mesh(
    new THREE.BoxGeometry(outer + 0.1, 11, outer + 0.1),
    new THREE.MeshStandardMaterial({ color: 0x14243a, roughness: 0.95, side: THREE.BackSide })
  );
  shaft.position.y = -6.0;
  chute.add(shaft);
  const shaftBottom = new THREE.Mesh(
    new THREE.PlaneGeometry(outer, outer),
    new THREE.MeshBasicMaterial({ color: 0x05070e })
  );
  shaftBottom.rotation.x = -Math.PI / 2;
  shaftBottom.position.y = -11.4;
  chute.add(shaftBottom);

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

/** Hueco oscuro en un muro: la pieza entra y sale de ahí en vez de atravesar la pared. */
function buildWallHole(pos, size) {
  const hole = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ color: 0x04060b }));
  hole.position.copy(pos);
  return hole;
}

const BELT_Y = 1.1; // a la altura de los bancos (0.6 m sobre el piso)
const REST_Y = BELT_Y + 0.05;
const BELT_SPEED = 1.2;
const TUBE_SPEED = 5.4;
const GAP = 1.05; // separación mínima entre piezas
const MAX_RIDERS = 9;

/**
 * Un recorrido de cinta (o cinta -> tubo -> cinta). Las piezas entran por un extremo, hacen fila y esperan
 * al final hasta que alguien las toma. Si la fila se llena, no entra ninguna más.
 */
function createLine({ pathFor, inLen, outLen, entry, rest = 0.4, belts }) {
  const riders = []; // de la primera a la última
  const sample = (r) => {
    let d = r.dist;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const len = r.pts[i].distanceTo(r.pts[i + 1]);
      if (d <= len || i === r.pts.length - 2) return r.item.position.lerpVectors(r.pts[i], r.pts[i + 1], Math.min(1, d / len));
      d -= len;
    }
    return r.item.position;
  };
  const line = {
    riders,
    canEnter: () => !riders.length || (riders.length < MAX_RIDERS && riders[riders.length - 1].dist > entry + GAP),
    enter(item) {
      const pts = pathFor(item.userData.height);
      const total = pts.reduce((sum, p, i) => sum + (i ? p.distanceTo(pts[i - 1]) : 0), 0);
      riders.push({ item, pts, total, dist: entry, speed: 0 });
    },
    ready: () => riders.length > 0 && riders[0].dist >= riders[0].total - rest - 0.01,
    front: () => riders[0]?.item,
    take: () => riders.shift().item,
    update(dt) {
      const waiting = line.ready();
      let ahead = -GAP; // la primera no tiene a nadie delante
      for (const r of riders) {
        const outAt = r.total - outLen;
        const inTube = outLen > 0 && r.dist > inLen && r.dist < outAt - 0.6;
        r.speed += THREE.MathUtils.clamp((inTube ? TUBE_SPEED : BELT_SPEED) - r.speed, -12 * dt, 6 * dt);
        let limit = Math.min(r.total - rest, r.total - ahead - GAP);
        if (waiting) limit = Math.min(limit, Math.max(outAt, r.dist)); // con una pieza esperando, la cinta de salida frena
        const next = Math.max(r.dist, Math.min(limit, r.dist + r.speed * dt));
        if (next === r.dist) r.speed = 0;
        const before = r.item.position.clone();
        r.dist = next;
        const pos = sample(r);
        const dx = pos.x - before.x;
        const dz = pos.z - before.z;
        if (r.item.userData.turns && Math.hypot(dx, dz) > 0.004) {
          const diff = Math.atan2(dx, dz) - r.item.rotation.y;
          r.item.rotation.y += (diff - Math.PI * 2 * Math.round(diff / (Math.PI * 2))) * Math.min(1, dt * 7);
        }
        ahead = r.total - r.dist;
      }
      belts.forEach((b, i) => {
        if (i === belts.length - 1 && waiting) return;
        b.run = (b.run || 0) + dt * BELT_SPEED;
        const step = b.len / b.slats.length;
        b.slats.forEach((slat, n) => (slat.position.z = -b.len * 0.5 + n * step + (b.run % step)));
      });
    },
  };
  return line;
}

// ============================================================================
// SISTEMA COMPLETO: CINTAS + TUBOS ORTOGONALES + POZO DE DESPACHO
// ============================================================================
export function createHubConveyorSystem() {
  const root = new THREE.Group();
  root.name = 'Hub_Conveyors_And_GlassTubes';

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x353f52, roughness: 0.75, metalness: 0.35 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc99636, roughness: 0.5, metalness: 0.48 });
  const slatMat = new THREE.MeshStandardMaterial({ color: 0x202633, roughness: 0.92, metalness: 0.08 });
  const glass = (color) => new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.2, roughness: 0.12, metalness: 0.15, depthWrite: false });
  const cyanGlow = makeGlowMaterial('Mat_TubeGlowCyan', 0x55e8ff, 0x00a8ff, 2.2);
  const amberGlow = makeGlowMaterial('Mat_TubeGlowAmber', 0xff9b36, 0xe85500, 2.2);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // Los tubos viajan a z = -19.1: por delante de los pilares del fondo y por debajo de las vigas del techo.
  const TUBE_Z = -19.1;

  /** Cinta de entrada -> codo -> tubo -> codo -> cinta de salida. La cinta pasa por dentro de los dos codos. */
  function tubeLine({ start, up, down, end, top, radius, glassMat, glow, entry }) {
    const low = BELT_Y + radius - 0.1; // el piso del codo queda justo debajo de la cinta
    const tube = [
      V(up.x, low, up.z), V(up.x, top, up.z), V(up.x, top, TUBE_Z),
      V(down.x, top, TUBE_Z), V(down.x, top, down.z), V(down.x, low, down.z),
    ];
    const dirTo = (a, b) => b.clone().sub(a).setY(b.y - a.y).normalize();
    for (let i = 0; i < 5; i++) root.add(buildOrthogonalTubeSegment(tube[i], tube[i + 1], radius, glassMat, brassMat, glow));
    const flat = (a, b) => V(b.x - a.x, 0, b.z - a.z).normalize();
    tube.forEach((p, i) => {
      const openings = [i ? dirTo(p, tube[i - 1]) : flat(up, start), i < 5 ? dirTo(p, tube[i + 1]) : flat(down, end)];
      root.add(buildElbowJunction(p, radius, glassMat, brassMat, glow, openings));
    });
    for (const p of [up, down]) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.5, BELT_Y - 0.7, radius * 1.5), frameMat);
      base.position.set(p.x, 0.5 + (BELT_Y - 0.7) / 2, p.z);
      root.add(base);
    }
    const past = (from, to) => to.clone().add(flat(from, to).multiplyScalar(radius - 0.1)).setY(BELT_Y);
    const a = start.clone().setY(BELT_Y);
    const z = end.clone().setY(BELT_Y);
    const belts = [
      buildConveyorBeltStructure(a, past(start, up), 1.0, frameMat, slatMat, glow, [1.1, 0]),
      buildConveyorBeltStructure(past(end, down), z, 1.0, frameMat, slatMat, glow, [0, 1.0]),
    ];
    belts.forEach((b) => root.add(b.group));
    // Collares y huecos donde el tubo cruza un muro
    for (const wx of [-29.8, -14.5, 14.5, 29.8]) {
      const side = radius * 2 + 0.7;
      for (const s of [-1, 1]) {
        const h = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.3, side), frameMat);
        h.position.set(wx, top + s * (radius + 0.2), TUBE_Z);
        const v = new THREE.Mesh(new THREE.BoxGeometry(1.35, side, 0.3), frameMat);
        v.position.set(wx, top, TUBE_Z + s * (radius + 0.2));
        root.add(h, v);
      }
      root.add(buildWallHole(V(wx, top, TUBE_Z), [1.3, radius * 2 - 0.02, radius * 2 - 0.02]));
    }
    return createLine({
      belts, entry,
      inLen: start.distanceTo(up),
      outLen: down.distanceTo(end),
      // La base de la pieza va por la cinta y, dentro del tubo, a media altura por debajo del eje
      pathFor: (height) => {
        const y = top - height / 2;
        return [
          start.clone().setY(REST_Y), up.clone().setY(REST_Y), up.clone().setY(y), V(up.x, y, TUBE_Z),
          V(down.x, y, TUBE_Z), down.clone().setY(y), down.clone().setY(REST_Y), end.clone().setY(REST_Y),
        ];
      },
    });
  }

  const TILE = { top: 7.45, radius: 0.86 };
  const TURRET = { top: 5.4, radius: 0.9 };
  const tiles = tubeLine({
    ...TILE, start: V(-43.7, 0, -10.15), up: V(-43.7, 0, -14.2), down: V(52.7, 0, -7.6), end: V(50.6, 0, -7.6),
    glassMat: glass(0xa8e8ff), glow: cyanGlow, entry: 0.55,
  });
  const turrets = tubeLine({
    ...TURRET, start: V(-35.95, 0, -11.3), up: V(-32.8, 0, -11.3), down: V(31.7, 0, -7.8), end: V(35.3, 0, -7.8),
    glassMat: glass(0xffd098), glow: amberGlow, entry: 0.5,
  });

  // Entrada de piedra (Sala Izquierda): sale de la cantera, detrás del muro oeste
  const quarryA = V(-54.4, REST_Y, -10.6);
  const quarryB = V(-51.2, REST_Y, -10.6);
  const quarryBelt = buildConveyorBeltStructure(V(-54.2, BELT_Y, -10.6), V(-51.2, BELT_Y, -10.6), 1.0, frameMat, slatMat, brassMat, [0, 1.0]);
  root.add(quarryBelt.group, buildWallHole(V(-53.85, 1.6, -10.6), [0.2, 1.1, 1.3]));
  for (const [w, h, y, z] of [[0.3, 0.2, 2.25, 0], [0.3, 1.3, 1.6, -0.75], [0.3, 1.3, 1.6, 0.75]]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(w, h, z ? 0.2 : 1.7), brassMat);
    jamb.position.set(-53.75, y, -10.6 + z);
    root.add(jamb);
  }
  const quarry = createLine({ belts: [quarryBelt], entry: 0, inLen: 99, outLen: 0, pathFor: () => [quarryA, quarryB] });

  // Ménsulas en la pared trasera de la Sala Central (entre los condensadores y las consolas)
  for (const sx of [-10, -6.6, 6.6, 10]) {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.2, 5.0), frameMat);
    bracket.position.set(sx, 6.3, -22.6);
    root.add(bracket);
    for (const { top, radius } of [TILE, TURRET]) {
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 2.2), brassMat);
      clamp.position.set(sx, top - radius - 0.2, TUBE_Z - 0.2);
      root.add(clamp);
    }
  }

  // Pozo de despacho (Sala Derecha): lo que cae por acá sale hacia el campo de batalla
  const dropChute = buildGiantDropChute(42.0, -9.6, frameMat, brassMat, cyanGlow);
  root.add(dropChute.group);
  enableShadows(root);

  const falling = [];
  let dropGlow = 0;

  return {
    group: root,
    tiles,
    turrets,
    quarry,
    /** Tira una pieza al pozo desde donde está. `gone` avisa cuando se perdió en el fondo. */
    drop(item, gone) {
      falling.push({ item, gone, t: 0, from: item.position.clone(), spin: item.rotation.y });
    },
    update(dt) {
      tiles.update(dt);
      turrets.update(dt);
      quarry.update(dt);
      let glow = 0;
      for (let i = falling.length - 1; i >= 0; i--) {
        const f = falling[i];
        f.t += dt;
        const y = f.from.y + 3.4 * f.t - 4.9 * f.t * f.t;
        const k = Math.min(1, f.t / 0.5);
        f.item.position.set(THREE.MathUtils.lerp(f.from.x, 42, k), y, THREE.MathUtils.lerp(f.from.z, -9.6, k));
        const roll = Math.max(0, f.t - 0.4); // recién gira cuando pasó el brocal
        f.item.rotation.set(roll * 1.6, f.spin + roll * 2, 0);
        if (y < 1.6) glow = Math.max(glow, Math.min(1, (y + 10.5) / 6));
        if (y > -11.3) continue; // por debajo del fondo del pozo ya no se ve
        falling.splice(i, 1);
        f.item.rotation.set(0, 0, 0);
        f.gone(f.item);
      }
      dropGlow += (glow - dropGlow) * Math.min(1, dt * 7);
      const pulse = 1 + dropGlow * 0.05;
      dropChute.dispatchRing.scale.set(pulse, 1, pulse);
      dropChute.wellLight.intensity = 3.8 + dropGlow * 4.7;
    },
  };
}
