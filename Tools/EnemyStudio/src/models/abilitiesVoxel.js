import * as THREE from 'three';
import {
  V,
  addReleaseNode,
  finalizeVfx,
  flashScaleTrack,
  getVfxGlow,
  loopRiseTracks,
  makeVoxelBox,
  makeVoxelCross,
  makeVoxelRing,
  makeZigzagBolt,
  positionTrack,
  ringExpandTracks,
  rotationTrack,
  scaleTrack,
  shardArcTracks,
} from './vfxHelpers.js';

// ============================================================================
// FAMILIA EMP / AMARILLO ELÉCTRICO (#ffe438)
// ============================================================================

// 1. EMPBlast (Play 1.10 s, radio 20 unidades: el del prefab de Fallen Angel, cubre casi todo el mapa)
//    Domo rebajado: a 20 de radio, una media esfera taparía la cámara. Las piezas crecen con el radio para leerse.
export function buildEMPBlast() {
  const root = new THREE.Group();
  root.name = 'EMPBlast_Root';
  const dur = 1.10;
  const R = 20.0; // Radio real de DisableTowersEMP en el prefab de Fallen Angel
  const tracks = [addReleaseNode(root, 0.08, dur)];

  const empMat = getVfxGlow('Mat_EmpYellow', 0xffe438, 0xf2b400, 2.5);
  const brightMat = getVfxGlow('Mat_EmpWhite', 0xfff8c8, 0xffe44a, 2.9);
  const domeMat = getVfxGlow('Mat_EmpDome', 0xffe042, 0xd89800, 1.9, { opacity: 0.68 });

  root.add(makeVoxelBox('EmpFlash', 14, 14, 14, brightMat));
  tracks.push(flashScaleTrack('EmpFlash', 0.05, 0.18, dur, 1.5));

  // Frente de onda en el piso: llega exactamente al radio que desactiva torretas
  const floorRing = makeVoxelRing('EmpFloorRing', 84, R, 15, empMat, 'xz', 5);
  floorRing.position.y = 0.1;
  root.add(floorRing);
  tracks.push(...ringExpandTracks('EmpFloorRing', 0.04, 0.96, dur, 0.04, 1.0));

  // Tres anillos elevados que forman un domo bajo
  const dome = new THREE.Group();
  dome.name = 'EmpDome';
  for (const lv of [{ r: 0.94, y: 1.2, count: 56, sz: 11 }, { r: 0.76, y: 2.5, count: 40, sz: 11 }, { r: 0.48, y: 3.4, count: 24, sz: 11 }]) {
    const geo = new THREE.BoxGeometry(lv.sz * V, lv.sz * V, lv.sz * V);
    for (let i = 0; i < lv.count; i++) {
      const a = (i / lv.count) * Math.PI * 2;
      const m = new THREE.Mesh(geo, i % 2 === 0 ? domeMat : empMat);
      m.position.set(Math.cos(a) * lv.r * R, lv.y, Math.sin(a) * lv.r * R);
      m.rotation.y = -a;
      dome.add(m);
    }
  }
  root.add(dome);
  tracks.push(
    scaleTrack('EmpDome', [0, 0.05, 0.55, 0.86, 1.04, dur], [
      [0.001, 0.001, 0.001], [0.05, 0.4, 0.05], [0.78, 1.0, 0.78], [0.97, 0.5, 0.97], [1.0, 0.001, 1.0], [0.001, 0.001, 0.001],
    ]),
    rotationTrack('EmpDome', [0, 1.04, dur], [[0, 0, 0], [0, 25, 0], [0, 25, 0]])
  );

  // 6 rayos por el piso que corren desde el jefe hacia el borde y parpadean
  for (let i = 0; i < 6; i++) {
    const name = `EmpRay_${i}`;
    const bolt = makeZigzagBolt(`${name}_Bolt`, 13, 24, 0.5, brightMat, i + 2);
    bolt.scale.set(9, 5, 1); // El zigzag se ensancha a la escala del efecto
    const b = new THREE.Group();
    b.name = name;
    b.add(bolt);
    b.position.y = 0.4;
    b.rotation.y = (i / 6) * Math.PI * 2 + 0.35;
    root.add(b);
    const o = (i % 3) * 0.03;
    tracks.push(scaleTrack(name, [0, 0.06 + o, 0.22 + o, 0.34 + o, 0.42 + o, 0.62 + o, 0.76 + o, dur], [
      [0.001, 0.001, 0.001], [1, 1, 0.12], [1, 1, 0.6], [0.2, 0.2, 0.75], [1.1, 1.1, 0.9], [0.9, 0.9, 1], [0.001, 0.001, 1], [0.001, 0.001, 0.001],
    ]));
  }

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

// 2. TurretDisabled (Loop ~1.00 s, liviano): chispas grises cortocircuitadas + humito + símbolo "sin energía" parpadeando!
export function buildTurretDisabled() {
  const root = new THREE.Group();
  root.name = 'TurretDisabled_Root';
  const dur = 1.00;
  const tracks = [];

  const sparkGray = getVfxGlow('Mat_DisGray', 0xc8d0de, 0x8090a8, 1.4);
  const sparkY = getVfxGlow('Mat_DisYellow', 0xffe438, 0xe8a800, 2.3);
  const smokeMat = getVfxGlow('Mat_DisSmoke', 0x454a56, 0x1a1d24, 0.15);
  const redSlash = getVfxGlow('Mat_DisRed', 0xff3b48, 0xd41424, 2.4);

  // Símbolo flotante "sin energía" (rayo amarillo + barra roja diagonal) parpadeando arriba
  const icon = new THREE.Group();
  icon.name = 'NoPowerIcon';
  icon.position.set(0, 16 * V, 0);
  const boltTop = new THREE.Mesh(new THREE.BoxGeometry(1.4 * V, 2.2 * V, 0.7 * V), sparkY);
  boltTop.position.set(0.5 * V, 1.0 * V, 0);
  const boltBot = new THREE.Mesh(new THREE.BoxGeometry(1.4 * V, 2.2 * V, 0.7 * V), sparkY);
  boltBot.position.set(-0.5 * V, -1.0 * V, 0);
  const slash = new THREE.Mesh(new THREE.BoxGeometry(5.6 * V, 0.85 * V, 0.9 * V), redSlash);
  slash.rotation.z = -0.78;
  icon.add(boltTop, boltBot, slash);
  root.add(icon);

  tracks.push(
    scaleTrack('NoPowerIcon', [0, 0.25, 0.35, 0.5, 0.75, 0.85, dur], [1.0, 1.05, 0.001, 0.001, 1.05, 1.0, 1.0]),
    rotationTrack('NoPowerIcon', [0, 0.5, dur], [[0, 0, 0], [0, 180, 0], [0, 360, 0]])
  );

  // 4 chispas grises/amarillas cortocircuitadas alrededor de la torreta
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const name = `ShortSpark_${i}`;
    root.add(makeVoxelBox(name, 0.95, 0.95, 0.95, i % 2 === 0 ? sparkGray : sparkY));
    tracks.push(...loopRiseTracks(name, {
      duration: dur,
      phase: i * 0.25,
      basePos: [Math.cos(a) * 6 * V, 6 * V, Math.sin(a) * 6 * V],
      riseY: 6 * V,
      driftX: Math.cos(a) * 3.5 * V,
      driftZ: Math.sin(a) * 3.5 * V,
      peakScale: 1.0,
    }));
  }

  // 2 cubitos de humo gris subiendo
  for (let i = 0; i < 2; i++) {
    const name = `ShortSmoke_${i}`;
    root.add(makeVoxelBox(name, 2.2, 2.2, 2.2, smokeMat));
    tracks.push(...loopRiseTracks(name, {
      duration: dur,
      phase: i * 0.5,
      basePos: [(i === 0 ? -2.2 : 2.2) * V, 8 * V, 0],
      riseY: 12 * V,
      peakScale: 1.05,
    }));
  }

  return finalizeVfx(root, [new THREE.AnimationClip('Loop', dur, tracks)]);
}

// 3. TurretDestroyed (Play ~1.00 s): la torreta se rompe en bloques + polvo + nube gris + Release!
export function buildTurretDestroyed() {
  const root = new THREE.Group();
  root.name = 'TurretDestroyed_Root';
  const dur = 1.00;
  const tracks = [addReleaseNode(root, 0.05, dur)];

  const flashMat = getVfxGlow('Mat_DestFlash', 0xffd27a, 0xff7a1a, 2.5);
  const blockLight = getVfxGlow('Mat_DestSteel', 0x8d99ae, 0x3a404c, 0.2);
  const blockDark = getVfxGlow('Mat_DestStone', 0x4a505e, 0x1e222a, 0.15);
  const smokeMat = getVfxGlow('Mat_DestSmoke', 0x5c6370, 0x242830, 0.15);

  root.add(makeVoxelBox('DestroyFlash', 5.5, 5.5, 5.5, flashMat));
  tracks.push(flashScaleTrack('DestroyFlash', 0.04, 0.12, dur, 1.35));

  // 14 bloques de escombros de torreta estallando en arcos con gravedad
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const name = `Block_${i}`;
    const sz = 1.4 + (i % 3) * 0.5;
    root.add(makeVoxelBox(name, sz, sz, sz, i % 2 === 0 ? blockLight : blockDark));
    tracks.push(...shardArcTracks(name, {
      startT: 0.04,
      endT: 0.82 + (i % 3) * 0.05,
      duration: dur,
      startPos: [Math.cos(a) * 2.5 * V, (3 + (i % 4) * 2) * V, Math.sin(a) * 2.5 * V],
      vel: [Math.cos(a) * (1.2 + (i % 3) * 0.5), 2.5 + (i % 4) * 0.55, Math.sin(a) * (1.2 + (i % 3) * 0.5)],
      gravity: -8.8,
      spinDeg: [320, 240, 280],
      peakScale: 1.0,
    }));
  }

  // Onda de polvo en el piso
  const dust = makeVoxelRing('DestroyDust', 14, 14 * V, 2.0, smokeMat, 'xz', 0.9);
  dust.position.y = 0.04;
  root.add(dust);
  tracks.push(...ringExpandTracks('DestroyDust', 0.06, 0.65, dur, 0.2, 1.25));

  // Nube gris subiendo
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const name = `Cloud_${i}`;
    root.add(makeVoxelBox(name, 3.6, 3.2, 3.6, smokeMat));
    const t0 = 0.10 + (i % 2) * 0.05;
    tracks.push(
      positionTrack(name, [0, t0, dur], [
        [Math.cos(a) * 2 * V, 3 * V, Math.sin(a) * 2 * V],
        [Math.cos(a) * 3 * V, 4 * V, Math.sin(a) * 3 * V],
        [Math.cos(a) * 7 * V, 18 * V, Math.sin(a) * 7 * V],
      ]),
      scaleTrack(name, [0, t0, t0 + 0.18, dur - 0.1, dur], [0.001, 0.001, 1.2, 0.7, 0.001])
    );
  }

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

// ============================================================================
// FAMILIA CURACIÓN / VERDE (#32e868)
// ============================================================================

// 4. HealAuraPulse (Play ~0.85 s, radio 5 unidades!)
export function buildHealAuraPulse() {
  const root = new THREE.Group();
  root.name = 'HealAuraPulse_Root';
  const dur = 0.85;
  const R = 5.0; // Radio real de HealAura!
  const tracks = [addReleaseNode(root, 0.10, dur)];

  const greenMat = getVfxGlow('Mat_HealGreen', 0x32e868, 0x0eb844, 2.4);
  const brightMat = getVfxGlow('Mat_HealBright', 0xb8ffd0, 0x42ff82, 2.7);

  const ring = makeVoxelRing('HealRing', 24, R, 2.4, greenMat, 'xz', 1.0);
  ring.position.y = 0.08;
  root.add(ring);
  tracks.push(...ringExpandTracks('HealRing', 0.04, 0.78, dur, 0.1, 1.0));

  // 6 cruces verdes expandiéndose en el borde del anillo
  const crosses = new THREE.Group();
  crosses.name = 'HealRingCrosses';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const c = makeVoxelCross(`HC_${i}`, 4.5, 1.2, brightMat, '2d');
    c.position.set(Math.cos(a) * R * 0.85, 0.45, Math.sin(a) * R * 0.85);
    c.rotation.y = -a + Math.PI / 2;
    crosses.add(c);
  }
  root.add(crosses);
  tracks.push(
    scaleTrack('HealRingCrosses', [0, 0.06, 0.55, 0.80, dur], [0.001, 0.15, 1.0, 0.001, 0.001]),
    rotationTrack('HealRingCrosses', [0, 0.80, dur], [[0, 0, 0], [0, 35, 0], [0, 35, 0]])
  );

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

// 5. HealReceived (Play ~0.70 s): cruces verdes que suben y brillan sobre el aliado curado
export function buildHealReceived() {
  const root = new THREE.Group();
  root.name = 'HealReceived_Root';
  const dur = 0.70;
  const tracks = [addReleaseNode(root, 0.08, dur)];

  const greenMat = getVfxGlow('Mat_HealRecG', 0x32e868, 0x10b844, 2.5);
  const brightMat = getVfxGlow('Mat_HealRecB', 0xc8ffdc, 0x45ff88, 2.8);

  const baseRing = makeVoxelRing('HealFootRing', 10, 6.5 * V, 0.9, greenMat, 'xz', 0.5);
  baseRing.position.y = 0.04;
  root.add(baseRing);
  tracks.push(...ringExpandTracks('HealFootRing', 0.02, 0.48, dur, 0.3, 1.15));

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const name = `HealCross_${i}`;
    root.add(makeVoxelCross(name, 3.0, 0.85, i % 2 === 0 ? brightMat : greenMat, '2d'));
    const t0 = Math.max(0.01, i * 0.06); // glTF exige tiempos crecientes: nunca repetir la clave 0
    tracks.push(
      positionTrack(name, [0, t0, dur], [
        [Math.cos(a) * 4.2 * V, 2 * V, Math.sin(a) * 4.2 * V],
        [Math.cos(a) * 4.2 * V, 2 * V, Math.sin(a) * 4.2 * V],
        [Math.cos(a) * 5.0 * V, 18 * V, Math.sin(a) * 5.0 * V],
      ]),
      scaleTrack(name, [0, t0, t0 + 0.10, dur - 0.10, dur], [0.001, 0.001, 1.15, 0.85, 0.001]),
      rotationTrack(name, [0, dur], [[0, 0, 0], [0, 120, 0]])
    );
  }

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

// 6. SelfHeal (Play ~0.85 s): espiral de voxels verdes subiendo alrededor del enemigo
export function buildSelfHeal() {
  const root = new THREE.Group();
  root.name = 'SelfHeal_Root';
  const dur = 0.85;
  const tracks = [addReleaseNode(root, 0.14, dur)];

  const greenMat = getVfxGlow('Mat_SelfHealG', 0x32e868, 0x0eb844, 2.5);
  const brightMat = getVfxGlow('Mat_SelfHealB', 0xc8ffdc, 0x45ff88, 2.8);

  const spiral = new THREE.Group();
  spiral.name = 'HealSpiral';
  for (let i = 0; i < 12; i++) {
    const f = i / 11;
    const a = f * Math.PI * 4;
    const r = (5.8 - f * 1.8) * V;
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.1 * V, 1.1 * V, 1.1 * V), i % 3 === 0 ? brightMat : greenMat);
    m.position.set(Math.cos(a) * r, f * 14 * V, Math.sin(a) * r);
    spiral.add(m);
  }
  root.add(spiral);

  tracks.push(
    positionTrack('HealSpiral', [0, dur], [[0, 0, 0], [0, 8 * V, 0]]),
    rotationTrack('HealSpiral', [0, 0.42, dur], [[0, 0, 0], [0, 180, 0], [0, 360, 0]]),
    scaleTrack('HealSpiral', [0, 0.14, 0.65, dur], [0.001, 1.1, 0.95, 0.001])
  );

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

// 7. SoulDrain (Play ~0.65 s, inicio en origen (0,0,0) -> final en +Z = +1.0 para estirar en Unity!)
export function buildSoulDrain() {
  const root = new THREE.Group();
  root.name = 'SoulDrain_Root';
  const dur = 0.65;
  const tracks = [addReleaseNode(root, 0.48, dur)]; // Release al llegar el alma al enemigo (+Z)!

  const greenMat = getVfxGlow('Mat_DrainG', 0x38ff88, 0x0ec458, 2.5);
  const brightMat = getVfxGlow('Mat_DrainB', 0xd2ffe6, 0x55ffa4, 2.9);

  // 8 voxels viajando en corriente desde z = 0 hasta z = +1.0 (longitud unitaria estirable!)
  for (let i = 0; i < 8; i++) {
    const name = `SoulVoxel_${i}`;
    root.add(makeVoxelBox(name, 1.1, 1.1, 1.6, i % 2 === 0 ? brightMat : greenMat));
    const t0 = Math.max(0.01, i * 0.035); // glTF exige tiempos crecientes: nunca repetir la clave 0
    const t1 = Math.min(dur - 0.02, t0 + 0.36);
    const midA = i * 1.15;
    const rad = 1.6 * V;
    tracks.push(
      positionTrack(name, [0, t0, (t0 + t1) * 0.5, t1, dur], [
        [0, 0, 0],
        [0, 0, 0],
        [Math.cos(midA) * rad, Math.sin(midA) * rad + 0.06, 0.5],
        [0, 0, 1.0],
        [0, 0, 1.0],
      ]),
      scaleTrack(name, [0, t0, t0 + 0.06, t1 - 0.05, t1, dur], [0.001, 0.001, 1.15, 0.9, 0.001, 0.001])
    );
  }

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

// ============================================================================
// FAMILIA ESCUDO / AZUL-CIAN (#38b8ff)
// ============================================================================

// 8. ShieldAuraPulse (Play ~0.85 s, radio 5 unidades)
export function buildShieldAuraPulse() {
  const root = new THREE.Group();
  root.name = 'ShieldAuraPulse_Root';
  const dur = 0.85;
  const R = 5.0; // Radio real de ShieldAura en el prefab de Skeleton Mage
  const tracks = [addReleaseNode(root, 0.10, dur)];

  const blueMat = getVfxGlow('Mat_ShAuraBlue', 0x38b8ff, 0x0c7ce8, 2.4);
  const brightMat = getVfxGlow('Mat_ShAuraBright', 0xc8f0ff, 0x55d4ff, 2.7);

  const ring = makeVoxelRing('ShieldPulseRing', 24, R, 2.6, blueMat, 'xz', 1.1);
  ring.position.y = 0.08;
  const hexNodes = makeVoxelRing('ShieldHexMarkers', 6, R, 3.2, brightMat, 'xz', 2.4);
  hexNodes.position.y = 0.22;
  root.add(ring, hexNodes);

  tracks.push(
    ...ringExpandTracks('ShieldPulseRing', 0.04, 0.78, dur, 0.08, 1.0),
    ...ringExpandTracks('ShieldHexMarkers', 0.04, 0.78, dur, 0.08, 1.0),
    rotationTrack('ShieldHexMarkers', [0, 0.78, dur], [[0, 0, 0], [0, 40, 0], [0, 40, 0]])
  );

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

// 9. ShieldActive (Loop ~1.20 s + End ~0.45 s): cúpula hexagonal translúcida liviana (~18 placas)
export function buildShieldActive() {
  const root = new THREE.Group();
  root.name = 'ShieldActive_Root';
  const loopDur = 1.20;
  const endDur = 0.45;

  const domeMat = getVfxGlow('Mat_ShActiveDome', 0x45c4ff, 0x1088e8, 1.8, { opacity: 0.48 });
  const rimMat = getVfxGlow('Mat_ShActiveRim', 0x9ce8ff, 0x38b8ff, 2.4, { opacity: 0.8 });

  const shell = new THREE.Group();
  shell.name = 'HexDome';
  const r = 8.5 * V;
  const panelNames = [];

  // 2 anillos hexagonales (6 paneles bajos + 6 altos) + corona superior = 13 piezas livianas!
  const rings = [
    { count: 6, rad: r, y: 6 * V, h: 5.5, tilt: 0 },
    { count: 6, rad: r * 0.76, y: 12.2 * V, h: 4.5, tilt: 0.48 },
  ];
  rings.forEach((rg, rIdx) => {
    for (let i = 0; i < rg.count; i++) {
      const a = (i / rg.count) * Math.PI * 2 + rIdx * (Math.PI / 6);
      const name = `HexPanel_${rIdx}_${i}`;
      const p = new THREE.Group();
      p.name = name;
      p.position.set(Math.cos(a) * rg.rad, rg.y, Math.sin(a) * rg.rad);
      p.rotation.y = -a + Math.PI / 2;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(5.6 * V, rg.h * V, 0.55 * V), domeMat);
      plate.rotation.x = rg.tilt;
      const edge = new THREE.Mesh(new THREE.BoxGeometry(5.8 * V, 0.5 * V, 0.65 * V), rimMat);
      edge.position.y = (rg.h * 0.5) * V;
      p.add(plate, edge);
      shell.add(p);
      panelNames.push({ name, pos: p.position.clone(), a });
    }
  });
  const cap = makeVoxelBox('HexCap', 6.5, 0.65, 6.5, rimMat);
  cap.position.y = 15.8 * V;
  shell.add(cap);
  root.add(shell);

  // Clip Loop: rotación suave + respiración sin salto
  const loopTracks = [
    rotationTrack('HexDome', [0, 0.6, loopDur], [[0, 0, 0], [0, 60, 0], [0, 120, 0]]),
    scaleTrack('HexDome', [0, 0.6, loopDur], [0.97, 1.03, 0.97]),
  ];

  // Clip End: la cúpula estalla en fragmentos hacia afuera!
  const endTracks = [addReleaseNode(root, 0.03, endDur)];
  panelNames.forEach((pn, idx) => {
    endTracks.push(...shardArcTracks(pn.name, {
      startT: 0.01,
      endT: endDur - 0.03,
      duration: endDur,
      startPos: [pn.pos.x, pn.pos.y, pn.pos.z],
      vel: [Math.cos(pn.a) * 2.4, 1.2 + (idx % 3) * 0.4, Math.sin(pn.a) * 2.4],
      gravity: -7.2,
      spinDeg: [240, 180, 220],
      peakScale: 1.0,
    }));
  });
  endTracks.push(...shardArcTracks('HexCap', {
    startT: 0.01,
    endT: endDur - 0.03,
    duration: endDur,
    startPos: [0, 15.8 * V, 0],
    vel: [0, 2.2, 0],
    gravity: -6.5,
    spinDeg: [180, 320, 120],
    peakScale: 1.0,
  }));

  return finalizeVfx(root, [
    new THREE.AnimationClip('Loop', loopDur, loopTracks),
    new THREE.AnimationClip('End', endDur, endTracks),
  ]);
}

// 10. ShieldUp (Play ~0.50 s): la cúpula se arma voxel por voxel de abajo hacia arriba!
export function buildShieldUp() {
  const root = new THREE.Group();
  root.name = 'ShieldUp_Root';
  const dur = 0.50;
  const tracks = [addReleaseNode(root, 0.34, dur)];

  const blueMat = getVfxGlow('Mat_ShUpBlue', 0x45c4ff, 0x1088e8, 2.1, { opacity: 0.72 });
  const rimMat = getVfxGlow('Mat_ShUpRim', 0xb8f2ff, 0x45d4ff, 2.6);

  const r1 = makeVoxelRing('BuildTier_0', 8, 8.5 * V, 2.4, blueMat, 'xz', 3.4);
  r1.position.y = 3.5 * V;
  const r2 = makeVoxelRing('BuildTier_1', 8, 7.6 * V, 2.2, blueMat, 'xz', 3.4);
  r2.position.y = 8.5 * V;
  const r3 = makeVoxelRing('BuildTier_2', 6, 5.2 * V, 2.2, rimMat, 'xz', 2.8);
  r3.position.y = 13.0 * V;
  const cap = makeVoxelBox('BuildCap', 5.2, 1.0, 5.2, rimMat);
  cap.position.y = 15.6 * V;
  root.add(r1, r2, r3, cap);

  tracks.push(
    scaleTrack('BuildTier_0', [0, 0.08, 0.38, dur], [0.001, 1.05, 1.0, 0.001]),
    scaleTrack('BuildTier_1', [0, 0.08, 0.18, 0.40, dur], [0.001, 0.001, 1.05, 1.0, 0.001]),
    scaleTrack('BuildTier_2', [0, 0.18, 0.28, 0.42, dur], [0.001, 0.001, 1.05, 1.0, 0.001]),
    scaleTrack('BuildCap',    [0, 0.28, 0.36, 0.44, dur], [0.001, 0.001, 1.15, 1.0, 0.001])
  );

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

// 11. ShieldBreak (Play + End ~0.48 s): estallido dedicado de escudo en 12 fragmentos
export function buildShieldBreak() {
  const root = new THREE.Group();
  root.name = 'ShieldBreak_Root';
  const dur = 0.48;
  const tracks = [addReleaseNode(root, 0.03, dur)];

  const flashMat = getVfxGlow('Mat_ShBrkFlash', 0xd8f8ff, 0x66e0ff, 2.8);
  const shardMat = getVfxGlow('Mat_ShBrkCyan', 0x45c4ff, 0x1080e0, 2.0, { opacity: 0.8 });

  root.add(makeVoxelBox('BreakFlash', 6, 6, 6, flashMat));
  tracks.push(flashScaleTrack('BreakFlash', 0.03, 0.10, dur, 1.35));

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const h = (i % 3) * 4.5 * V + 3 * V;
    const name = `BreakFrag_${i}`;
    root.add(makeVoxelBox(name, 2.4, 2.0, 0.55, i % 3 === 0 ? flashMat : shardMat));
    tracks.push(...shardArcTracks(name, {
      startT: 0.02,
      endT: dur - 0.03,
      duration: dur,
      startPos: [Math.cos(a) * 7.5 * V, h, Math.sin(a) * 7.5 * V],
      vel: [Math.cos(a) * 2.5, 1.3 + (i % 3) * 0.45, Math.sin(a) * 2.5],
      gravity: -7.8,
      spinDeg: [280, 220, 300],
      peakScale: 1.0,
    }));
  }

  return finalizeVfx(root, [
    new THREE.AnimationClip('Play', dur, tracks),
    new THREE.AnimationClip('End', dur, tracks),
  ]);
}

// 12, 13, 14. LINKED SHIELD (LinkedShieldSpawn, LinkedShieldActive, ShieldLink estirable +Z!)
export function buildLinkedShieldSpawn() {
  const root = new THREE.Group();
  root.name = 'LinkedShieldSpawn_Root';
  const dur = 0.70;
  const tracks = [addReleaseNode(root, 0.25, dur)];

  const cyanMat = getVfxGlow('Mat_LinkSpCyan', 0x48e4ff, 0x0c98e8, 2.5);
  const violetMat = getVfxGlow('Mat_LinkSpViol', 0xb85cff, 0x7018d8, 2.2);

  const ring = makeVoxelRing('GenRing', 12, 9 * V, 1.2, cyanMat, 'xz', 0.65);
  ring.position.y = 0.04;
  const beam = makeVoxelBox('GenBeam', 3.2, 24, 3.2, cyanMat);
  beam.position.y = 12 * V;
  const crystal = makeVoxelCross('GenCrystal', 4.5, 1.6, violetMat, '3d');
  root.add(ring, beam, crystal);

  tracks.push(
    ...ringExpandTracks('GenRing', 0.02, 0.62, dur, 0.15, 1.15),
    scaleTrack('GenBeam', [0, 0.06, 0.24, 0.42, dur], [[0.2, 1, 0.2], [1.2, 1, 1.2], [0.8, 1, 0.8], [0.001, 0.001, 0.001], [0.001, 0.001, 0.001]]),
    positionTrack('GenCrystal', [0, 0.25, 0.55, dur], [[0, 0, 0], [0, 9 * V, 0], [0, 12 * V, 0], [0, 12 * V, 0]]),
    rotationTrack('GenCrystal', [0, dur], [[0, 0, 0], [0, 270, 0]]),
    scaleTrack('GenCrystal', [0, 0.14, 0.28, 0.58, dur], [0.001, 0.9, 1.25, 0.9, 0.001])
  );

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

export function buildLinkedShieldActive() {
  const root = new THREE.Group();
  root.name = 'LinkedShieldActive_Root';
  const dur = 1.20;

  const cyanMat = getVfxGlow('Mat_LinkActC', 0x48e4ff, 0x0c98e8, 2.3);
  const violetMat = getVfxGlow('Mat_LinkActV', 0xc26eff, 0x7b1ee0, 2.2);

  // 2 anillos inclinados livianos (~16 voxels) rotando en sentidos opuestos
  const r1 = makeVoxelRing('LinkOrbit_1', 8, 9 * V, 1.1, cyanMat, 'xz', 1.1);
  r1.position.y = 8.5 * V;
  r1.rotation.x = 0.45;
  const r2 = makeVoxelRing('LinkOrbit_2', 8, 9 * V, 1.1, violetMat, 'xz', 1.1);
  r2.position.y = 8.5 * V;
  r2.rotation.z = -0.45;
  root.add(r1, r2);

  const tracks = [
    rotationTrack('LinkOrbit_1', [0, 0.6, dur], [[26, 0, 0], [26, 180, 0], [26, 360, 0]]),
    rotationTrack('LinkOrbit_2', [0, 0.6, dur], [[0, 0, -26], [0, -180, -26], [0, -360, -26]]),
  ];

  return finalizeVfx(root, [new THREE.AnimationClip('Loop', dur, tracks)]);
}

export function buildShieldLink() {
  const root = new THREE.Group();
  root.name = 'ShieldLink_Root';
  const dur = 0.80;
  const tracks = [];

  const cyanMat = getVfxGlow('Mat_ShLinkC', 0x55eeff, 0x10a0ff, 2.5);
  const brightMat = getVfxGlow('Mat_ShLinkW', 0xe4faff, 0x7ae8ff, 2.8);

  // Rayo voxel de longitud 1.0 a lo largo de +Z (origen (0,0,0) -> final (0,0,+1.0) para estirar!)
  const beamCore = new THREE.Group();
  beamCore.name = 'LinkCore';
  const coreMesh = new THREE.Mesh(new THREE.BoxGeometry(1.1 * V, 1.1 * V, 1.0), cyanMat);
  coreMesh.position.z = 0.5;
  beamCore.add(coreMesh);
  root.add(beamCore);
  tracks.push(scaleTrack('LinkCore', [0, 0.4, dur], [[0.85, 0.85, 1], [1.2, 1.2, 1], [0.85, 0.85, 1]]));

  // 6 pulsos de energía viajando de z=0 hacia z=+1 en loop perfecto sin salto!
  for (let i = 0; i < 6; i++) {
    const name = `LinkPulse_${i}`;
    root.add(makeVoxelBox(name, 1.7, 1.7, 1.4, i % 2 === 0 ? brightMat : cyanMat));
    const samples = 8;
    const pTimes = [];
    const pVals = [];
    const sVals = [];
    const ph = i / 6;
    for (let s = 0; s <= samples; s++) {
      const f = s / samples;
      pTimes.push(f * dur);
      const p = ((f === 1 ? 0 : f) + ph) % 1.0;
      pVals.push([0, 0, p]);
      let sc = 1.0;
      if (p < 0.12) sc = THREE.MathUtils.lerp(0.001, 1.1, p / 0.12);
      else if (p > 0.85) sc = THREE.MathUtils.lerp(1.1, 0.001, (p - 0.85) / 0.15);
      sVals.push(Math.max(0.001, sc));
    }
    tracks.push(positionTrack(name, pTimes, pVals), scaleTrack(name, pTimes, sVals));
  }

  return finalizeVfx(root, [new THREE.AnimationClip('Loop', dur, tracks)]);
}

// ============================================================================
// FAMILIA REVIVIR & INVOCACIÓN (DORADO-BLANCO / VIOLETA #b838ff)
// ============================================================================

// 15. Revive (Play ~1.10 s): voxels se juntan desde el piso + columna de luz + anillo + Release en t=0.65s!
export function buildRevive() {
  const root = new THREE.Group();
  root.name = 'Revive_Root';
  const dur = 1.10;
  const releaseT = 0.65; // Marca exacta de cuándo vuelve a estar "vivo"!
  const tracks = [addReleaseNode(root, releaseT, dur)];

  const goldMat = getVfxGlow('Mat_RevGold', 0xffe878, 0xffb824, 2.6);
  const whiteMat = getVfxGlow('Mat_RevWhite', 0xffffff, 0xfff0b0, 3.0);

  // 10 voxels dispersos en el piso que SE REÚNEN hacia el centro del cuerpo!
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const name = `GatherVox_${i}`;
    root.add(makeVoxelBox(name, 1.3, 1.3, 1.3, i % 2 === 0 ? goldMat : whiteMat));
    tracks.push(
      positionTrack(name, [0, 0.45, releaseT, dur], [
        [Math.cos(a) * 14 * V, 0.8 * V, Math.sin(a) * 14 * V],
        [Math.cos(a) * 5 * V, (4 + (i % 4) * 3) * V, Math.sin(a) * 5 * V],
        [0, 8 * V, 0],
        [0, 8 * V, 0],
      ]),
      scaleTrack(name, [0, 0.1, releaseT, releaseT + 0.08, dur], [0.001, 1.1, 1.2, 0.001, 0.001]),
      rotationTrack(name, [0, releaseT, dur], [[0, 0, 0], [180, 270, 90], [180, 270, 90]])
    );
  }

  // Columna de luz ascendente en el instante del Release
  const pillar = makeVoxelBox('RevivePillar', 6.5, 32, 6.5, whiteMat);
  pillar.position.y = 16 * V;
  root.add(pillar);
  tracks.push(
    scaleTrack('RevivePillar', [0, releaseT - 0.08, releaseT, releaseT + 0.25, dur], [
      [0.001, 0.001, 0.001], [0.001, 0.001, 0.001], [1.25, 1.0, 1.25], [0.6, 1.15, 0.6], [0.001, 0.001, 0.001],
    ])
  );

  // Anillo expansivo dorado en el piso
  const ring = makeVoxelRing('ReviveRing', 16, 16 * V, 1.5, goldMat, 'xz', 0.8);
  ring.position.y = 0.05;
  root.add(ring);
  tracks.push(...ringExpandTracks('ReviveRing', releaseT - 0.05, dur - 0.04, dur, 0.15, 1.2));

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

// 16. SummonPortal (Play ~0.90 s): círculo violeta que se abre + voxels subiendo + Release al aparecer minion!
export function buildSummonPortal() {
  const root = new THREE.Group();
  root.name = 'SummonPortal_Root';
  const dur = 0.90;
  const releaseT = 0.45;
  const tracks = [addReleaseNode(root, releaseT, dur)];

  const violetMat = getVfxGlow('Mat_SumViol', 0xc242ff, 0x8214e8, 2.5);
  const brightMat = getVfxGlow('Mat_SumBright', 0xf4c4ff, 0xd85cff, 2.8);

  // Círculo violeta en el piso (radio ~0.75) que se abre, gira y luego se cierra
  const ring = makeVoxelRing('PortalCircle', 14, 0.72, 1.35, violetMat, 'xz', 0.6);
  ring.position.y = 0.04;
  const innerDisc = makeVoxelBox('PortalDisc', 14, 0.35, 14, getVfxGlow('Mat_SumDisc', 0x5c1098, 0x380664, 1.6, { opacity: 0.75 }));
  innerDisc.position.y = 0.02;
  root.add(ring, innerDisc);

  tracks.push(
    scaleTrack('PortalCircle', [0, 0.20, 0.68, dur], [0.001, 1.05, 1.0, 0.001]),
    rotationTrack('PortalCircle', [0, 0.45, dur], [[0, 0, 0], [0, 120, 0], [0, 240, 0]]),
    scaleTrack('PortalDisc', [0, 0.22, 0.66, dur], [0.001, 1.0, 0.95, 0.001])
  );

  // 8 voxels subiendo en vórtice desde el portal
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const name = `SummonMote_${i}`;
    root.add(makeVoxelBox(name, 1.05, 1.4, 1.05, i % 2 === 0 ? brightMat : violetMat));
    tracks.push(...shardArcTracks(name, {
      startT: 0.14 + (i % 3) * 0.05,
      endT: dur - 0.04,
      duration: dur,
      startPos: [Math.cos(a) * 0.45, 0.05, Math.sin(a) * 0.45],
      vel: [Math.cos(a) * 0.35, 1.6 + (i % 3) * 0.3, Math.sin(a) * 0.35],
      gravity: +1.2,
      spinDeg: [90, 240, 90],
      peakScale: 1.0,
    }));
  }

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

// 17. DeathSpawn (Play ~0.85 s): núcleo oscuro/violeta se parte en 4 pedazos de donde salen nuevos minions!
export function buildDeathSpawn() {
  const root = new THREE.Group();
  root.name = 'DeathSpawn_Root';
  const dur = 0.85;
  const releaseT = 0.36;
  const tracks = [addReleaseNode(root, releaseT, dur)];

  const darkMat = getVfxGlow('Mat_DSDark', 0x452068, 0x240c3d, 1.2);
  const violetMat = getVfxGlow('Mat_DSViol', 0xd84dff, 0x9918f0, 2.6);

  // 4 cuadrantes del cuerpo que se parten hacia afuera!
  const dirs = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  dirs.forEach(([sx, sz], i) => {
    const name = `SplitChunk_${i}`;
    root.add(makeVoxelBox(name, 3.2, 3.4, 3.2, darkMat));
    tracks.push(...shardArcTracks(name, {
      startT: 0.04,
      endT: 0.70,
      duration: dur,
      startPos: [sx * 1.4 * V, 4 * V, sz * 1.4 * V],
      vel: [sx * 1.65, 1.8, sz * 1.65],
      gravity: -7.5,
      spinDeg: [sx * 240, 180, sz * 220],
      peakScale: 1.05,
    }));
  });

  // 4 chispas de invocación brotando al partirse
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.5;
    const name = `SpawnPop_${i}`;
    root.add(makeVoxelCross(name, 3.6, 1.0, violetMat, '3d'));
    tracks.push(...shardArcTracks(name, {
      startT: releaseT - 0.06,
      endT: dur - 0.04,
      duration: dur,
      startPos: [Math.cos(a) * 4 * V, 3 * V, Math.sin(a) * 4 * V],
      vel: [Math.cos(a) * 1.2, 1.5, Math.sin(a) * 1.2],
      gravity: +0.8,
      spinDeg: [180, 240, 120],
      peakScale: 1.1,
    }));
  }

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

// ============================================================================
// FAMILIA VELOCIDAD / BLANCO-AMARILLO (#ffe866)
// ============================================================================

// 18. Sprint (Loop ~0.65 s, liviano): líneas de velocidad hacia -Z + polvo pies + ojos brillantes!
export function buildSprint() {
  const root = new THREE.Group();
  root.name = 'Sprint_Root';
  const dur = 0.65;
  const tracks = [];

  const whiteMat = getVfxGlow('Mat_SprintW', 0xffffff, 0xfff0aa, 2.7);
  const yellowMat = getVfxGlow('Mat_SprintY', 0xffe85c, 0xffb800, 2.5);
  const dustMat = getVfxGlow('Mat_SprintDust', 0xc8bfa8, 0x6e6656, 0.3);

  // 5 líneas de velocidad voxel viajando rápido hacia -Z
  const lines = [
    [-4.8, 10, 0.0], [4.8, 9, 0.2], [-3.8, 5, 0.4], [4.0, 12, 0.6], [0, 14, 0.8],
  ];
  lines.forEach(([x, y, ph], i) => {
    const name = `SpeedLine_${i}`;
    root.add(makeVoxelBox(name, 0.55, 0.55, 4.2, i % 2 === 0 ? whiteMat : yellowMat));
    const samples = 8;
    const times = [];
    const pos = [];
    const scales = [];
    for (let s = 0; s <= samples; s++) {
      const f = s / samples;
      times.push(f * dur);
      const p = ((f === 1 ? 0 : f) + ph) % 1.0;
      pos.push([x * V, y * V, (3.5 - p * 15) * V]);
      let sc = 1.0;
      if (p < 0.15) sc = THREE.MathUtils.lerp(0.001, 1.0, p / 0.15);
      else if (p > 0.78) sc = THREE.MathUtils.lerp(1.0, 0.001, (p - 0.78) / 0.22);
      scales.push(Math.max(0.001, sc));
    }
    tracks.push(positionTrack(name, times, pos), scaleTrack(name, times, scales));
  });

  // 3 cubos de polvo levantándose en los pies hacia -Z
  for (let i = 0; i < 3; i++) {
    const name = `FootDust_${i}`;
    root.add(makeVoxelBox(name, 1.5, 1.5, 1.5, dustMat));
    tracks.push(...loopRiseTracks(name, {
      duration: dur,
      phase: i / 3,
      basePos: [(i - 1) * 2.2 * V, 0.8 * V, -2 * V],
      riseY: 3.5 * V,
      driftZ: -7.5 * V,
      peakScale: 1.0,
    }));
  }

  // 2 destellos de ojos brillantes
  const eyes = new THREE.Group();
  eyes.name = 'SprintEyes';
  const eL = new THREE.Mesh(new THREE.BoxGeometry(0.9 * V, 0.6 * V, 0.9 * V), yellowMat);
  eL.position.set(-1.5 * V, 13.5 * V, 3.8 * V);
  const eR = new THREE.Mesh(new THREE.BoxGeometry(0.9 * V, 0.6 * V, 0.9 * V), yellowMat);
  eR.position.set(1.5 * V, 13.5 * V, 3.8 * V);
  eyes.add(eL, eR);
  root.add(eyes);
  tracks.push(scaleTrack('SprintEyes', [0, 0.325, dur], [0.85, 1.25, 0.85]));

  return finalizeVfx(root, [new THREE.AnimationClip('Loop', dur, tracks)]);
}

// 19. SpeedAuraPulse (Play ~0.75 s, radio 5 unidades!)
export function buildSpeedAuraPulse() {
  const root = new THREE.Group();
  root.name = 'SpeedAuraPulse_Root';
  const dur = 0.75;
  const R = 5.0;
  const tracks = [addReleaseNode(root, 0.08, dur)];

  const yellowMat = getVfxGlow('Mat_SpdAuraY', 0xffe85c, 0xffb800, 2.5);
  const whiteMat = getVfxGlow('Mat_SpdAuraW', 0xffffff, 0xfff0aa, 2.8);

  const ring = makeVoxelRing('SpeedRing', 20, R, 2.2, yellowMat, 'xz', 0.9);
  ring.position.y = 0.08;
  const inner = makeVoxelRing('SpeedRingInner', 12, R * 0.72, 1.6, whiteMat, 'xz', 0.7);
  inner.position.y = 0.14;
  root.add(ring, inner);

  tracks.push(
    ...ringExpandTracks('SpeedRing', 0.03, 0.68, dur, 0.1, 1.0),
    ...ringExpandTracks('SpeedRingInner', 0.06, 0.56, dur, 0.1, 1.0),
    rotationTrack('SpeedRingInner', [0, 0.56, dur], [[0, 0, 0], [0, 90, 0], [0, 90, 0]])
  );

  return finalizeVfx(root, [new THREE.AnimationClip('Play', dur, tracks)]);
}

// 20. SpeedBuff (Loop ~0.80 s, liviano): 4 flechas voxel amarillas/blancas subiendo alrededor del aliado!
export function buildSpeedBuff() {
  const root = new THREE.Group();
  root.name = 'SpeedBuff_Root';
  const dur = 0.80;
  const tracks = [];

  const yellowMat = getVfxGlow('Mat_SpdBuffY', 0xffe85c, 0xffb800, 2.5);
  const whiteMat = getVfxGlow('Mat_SpdBuffW', 0xffffff, 0xfff0aa, 2.7);

  const makeArrow = (name, mat) => {
    const g = new THREE.Group();
    g.name = name;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.0 * V, 1.0 * V, 0.7 * V), mat);
    tip.position.y = 1.2 * V;
    const mid = new THREE.Mesh(new THREE.BoxGeometry(2.4 * V, 0.8 * V, 0.7 * V), mat);
    mid.position.y = 0.3 * V;
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.9 * V, 1.6 * V, 0.7 * V), mat);
    stem.position.y = -0.8 * V;
    g.add(tip, mid, stem);
    return g;
  };

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const name = `SpeedArrow_${i}`;
    const arr = makeArrow(name, i % 2 === 0 ? yellowMat : whiteMat);
    arr.rotation.y = -a + Math.PI / 2;
    root.add(arr);
    tracks.push(...loopRiseTracks(name, {
      duration: dur,
      phase: i * 0.25,
      basePos: [Math.cos(a) * 5.2 * V, 2 * V, Math.sin(a) * 5.2 * V],
      riseY: 13 * V,
      peakScale: 1.0,
    }));
  }

  return finalizeVfx(root, [new THREE.AnimationClip('Loop', dur, tracks)]);
}
