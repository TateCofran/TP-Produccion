import * as THREE from 'three';

/**
 * Crea un QuaternionKeyframeTrack a partir de ángulos Euler en grados.
 */
export function rotationTrack(nodeName, times, eulersDeg) {
  const values = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();

  for (const [rx, ry, rz] of eulersDeg) {
    e.set(
      THREE.MathUtils.degToRad(rx),
      THREE.MathUtils.degToRad(ry),
      THREE.MathUtils.degToRad(rz),
      'XYZ'
    );
    q.setFromEuler(e);
    // Mismo signo que la clave anterior: así gira por el lado corto en cualquier motor
    const n = values.length;
    if (n && q.x * values[n - 4] + q.y * values[n - 3] + q.z * values[n - 2] + q.w * values[n - 1] < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    values.push(q.x, q.y, q.z, q.w);
  }

  return new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, values);
}

/**
 * Crea un VectorKeyframeTrack para posición local.
 */
export function positionTrack(nodeName, times, positions) {
  return new THREE.VectorKeyframeTrack(`${nodeName}.position`, times, positions.flat());
}

/**
 * Crea un VectorKeyframeTrack para escala local (100% compatible con glTF 2.0 / Unity).
 */
export function scaleTrack(nodeName, times, scales) {
  const flat = [];
  for (const s of scales) {
    if (typeof s === 'number') flat.push(s, s, s);
    else flat.push(s[0], s[1], s[2]);
  }
  return new THREE.VectorKeyframeTrack(`${nodeName}.scale`, times, flat);
}

/**
 * Agrega un nodo vacío "Release" al root del enemigo (escala inicial 0.001).
 * Unity lee el salto 0 -> 1 en el clip Ability para lanzar el efecto sincronizado al gesto.
 */
export function addAbilityReleaseNode(root) {
  let node = root.getObjectByName('Release');
  if (!node) {
    node = new THREE.Group();
    node.name = 'Release';
    node.scale.setScalar(0.001);
    root.add(node);
  }
  return node;
}

/**
 * Crea el track de escala del nodo "Release" (salto 0.001 -> 1 en releaseTime).
 */
export function makeAbilityReleaseTrack(releaseTime, duration) {
  const tPre = Math.max(0.005, releaseTime - 0.015);
  const tHit = Math.max(tPre + 0.005, releaseTime);
  const tHold = Math.min(duration - 0.01, tHit + 0.06);
  return scaleTrack('Release', [0, tPre, tHit, tHold, duration], [0.001, 0.001, 1, 1, 0.001]);
}

/**
 * Habilita sombras en todas las mallas de un grupo.
 */
export function enableShadows(root) {
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
}

/**
 * Crea un material emisivo reutilizable (ojos, cristales, runas, fuego, proyectiles).
 */
export function makeGlowMaterial(name, color, emissive = color, intensity = 1.5) {
  return new THREE.MeshStandardMaterial({
    name,
    color,
    emissive,
    emissiveIntensity: intensity,
    roughness: 0.22,
    metalness: 0.05,
  });
}

/**
 * Genera clips pulidos (Idle, Walk/Run, Attack, Ability, Death) para enemigos bípedos
 * con nodos Torso, Head, Arm_L, Arm_R, Leg_L, Leg_R.
 */
export function makeBipedClips({
  torsoY,
  walkName = 'Walk',
  walkPeriod = 0.96,
  leanForward = 10,
  strideDeg = 34,
  armSwing = 30,
  bobHeight = 0.045,
  heavy = false,
  hasLegs = true,
  abilityStyle = 'roar', // 'roar' | 'sprint' | 'shield' | 'summon' | 'revive' | 'lunge'
}) {
  const t = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1.0].map((f) => f * walkPeriod);

  // --- IDLE pulido ---
  const idleTracks = [
    positionTrack('Torso', [0, 0.45, 0.9, 1.35, 1.8], [
      [0, torsoY, 0],
      [0, torsoY + bobHeight * 0.45, 0],
      [0, torsoY + bobHeight * 0.8, 0],
      [0, torsoY + bobHeight * 0.35, 0],
      [0, torsoY, 0],
    ]),
    rotationTrack('Torso', [0, 0.9, 1.8], [
      [1, -2, 0],
      [-2, 2, 0],
      [1, -2, 0],
    ]),
    rotationTrack('Head', [0, 0.45, 0.9, 1.35, 1.8], [
      [0, 0, 0],
      [2, 11, 2],
      [-2, 4, 0],
      [2, -11, -2],
      [0, 0, 0],
    ]),
    rotationTrack('Arm_L', [0, 0.9, 1.8], [
      [2, 0, 7],
      [-6, 0, 12],
      [2, 0, 7],
    ]),
    rotationTrack('Arm_R', [0, 0.9, 1.8], [
      [-12, 0, -7],
      [-20, 0, -11],
      [-12, 0, -7],
    ]),
  ];
  const idleClip = new THREE.AnimationClip('Idle', 1.8, idleTracks);

  // --- WALK / RUN pulido ---
  const moveTracks = [
    positionTrack('Torso', t, [
      [0, torsoY, 0],
      [0, torsoY + bobHeight * 0.7, 0],
      [0, torsoY + bobHeight, 0],
      [0, torsoY + bobHeight * 0.4, 0],
      [0, torsoY, 0],
      [0, torsoY + bobHeight * 0.7, 0],
      [0, torsoY + bobHeight, 0],
      [0, torsoY + bobHeight * 0.4, 0],
      [0, torsoY, 0],
    ]),
    rotationTrack('Torso', [t[0], t[2], t[4], t[6], t[8]], [
      [leanForward, 0, 0],
      [leanForward + 4, -8, 4],
      [leanForward, 0, 0],
      [leanForward + 4, 8, -4],
      [leanForward, 0, 0],
    ]),
    rotationTrack('Head', [t[0], t[2], t[4], t[6], t[8]], [
      [-leanForward * 0.45, 0, 0],
      [-leanForward * 0.45, 6, -2],
      [-leanForward * 0.45, 0, 0],
      [-leanForward * 0.45, -6, 2],
      [-leanForward * 0.45, 0, 0],
    ]),
    rotationTrack('Arm_L', [t[0], t[2], t[4], t[6], t[8]], [
      [0, 0, 9],
      [armSwing, 0, 12],
      [0, 0, 9],
      [-armSwing * 0.9, 0, 12],
      [0, 0, 9],
    ]),
    rotationTrack('Arm_R', [t[0], t[2], t[4], t[6], t[8]], [
      [-14, 0, -9],
      [-14 - armSwing * 0.8, 0, -9],
      [-14, 0, -9],
      [-14 + armSwing * 0.7, 0, -9],
      [-14, 0, -9],
    ]),
  ];

  if (hasLegs) {
    moveTracks.push(
      rotationTrack('Leg_L', [t[0], t[2], t[4], t[6], t[8]], [
        [0, 0, 0],
        [-strideDeg, 0, 0],
        [0, 0, 0],
        [strideDeg * 0.92, 0, 0],
        [0, 0, 0],
      ]),
      rotationTrack('Leg_R', [t[0], t[2], t[4], t[6], t[8]], [
        [0, 0, 0],
        [strideDeg * 0.92, 0, 0],
        [0, 0, 0],
        [-strideDeg, 0, 0],
        [0, 0, 0],
      ])
    );
  }
  const moveClip = new THREE.AnimationClip(walkName, walkPeriod, moveTracks);

  // --- ATTACK pulido ---
  const atkDur = heavy ? 1.1 : 0.78;
  const atkT = [0, 0.24, 0.36, 0.48, 0.72, 1.0].map((f) => f * atkDur);
  const attackClip = new THREE.AnimationClip('Attack', atkDur, [
    positionTrack('Torso', atkT, [
      [0, torsoY, 0],
      [0, torsoY + 0.04, -0.06],
      [0, torsoY - 0.04, 0.12],
      [0, torsoY - 0.03, 0.10],
      [0, torsoY, 0.02],
      [0, torsoY, 0],
    ]),
    rotationTrack('Torso', atkT, [
      [0, 0, 0],
      [heavy ? -18 : -10, -22, 0],
      [heavy ? 28 : 20, 22, 0],
      [heavy ? 24 : 16, 18, 0],
      [6, 4, 0],
      [0, 0, 0],
    ]),
    rotationTrack('Arm_R', atkT, [
      [-12, 0, -8],
      [heavy ? -150 : -125, 0, -18],
      [heavy ? -14 : -38, 0, -4],
      [heavy ? -22 : -44, 0, -4],
      [-18, 0, -8],
      [-12, 0, -8],
    ]),
    rotationTrack('Arm_L', atkT, [
      [0, 0, 8],
      [heavy ? -110 : -35, 0, 18],
      [heavy ? -12 : 30, 0, 14],
      [heavy ? -18 : 22, 0, 12],
      [6, 0, 10],
      [0, 0, 8],
    ]),
  ]);

  // --- ABILITY ---
  const abDur = 1.25;
  const abT = [0, 0.22, 0.48, 0.76, 1.0].map((f) => f * abDur);
  let abTracks;

  if (abilityStyle === 'sprint') {
    abTracks = [
      positionTrack('Torso', abT, [
        [0, torsoY, 0],
        [0, torsoY - 0.08, -0.1],
        [0, torsoY + 0.04, 0.22],
        [0, torsoY, 0.14],
        [0, torsoY, 0],
      ]),
      rotationTrack('Torso', abT, [[0, 0, 0], [34, 0, 0], [40, 0, 0], [24, 0, 0], [0, 0, 0]]),
      rotationTrack('Arm_L', abT, [[0, 0, 10], [45, 0, 22], [65, 0, 25], [30, 0, 15], [0, 0, 10]]),
      rotationTrack('Arm_R', abT, [[-12, 0, -10], [45, 0, -22], [65, 0, -25], [30, 0, -15], [-12, 0, -10]]),
    ];
  } else if (abilityStyle === 'shield') {
    abTracks = [
      positionTrack('Torso', abT, [
        [0, torsoY, 0],
        [0, torsoY - 0.06, -0.04],
        [0, torsoY - 0.08, 0.04],
        [0, torsoY - 0.06, 0.02],
        [0, torsoY, 0],
      ]),
      rotationTrack('Torso', abT, [[0, 0, 0], [10, 16, 0], [12, 22, 0], [8, 12, 0], [0, 0, 0]]),
      rotationTrack('Arm_L', abT, [[0, 0, 8], [-70, -45, 25], [-78, -52, 28], [-60, -35, 20], [0, 0, 8]]),
      rotationTrack('Arm_R', abT, [[-12, 0, -8], [-55, 35, -20], [-65, 42, -24], [-40, 20, -15], [-12, 0, -8]]),
    ];
  } else if (abilityStyle === 'summon') {
    abTracks = [
      positionTrack('Torso', abT, [
        [0, torsoY, 0],
        [0, torsoY + 0.14, 0],
        [0, torsoY - 0.04, 0.06],
        [0, torsoY + 0.08, 0],
        [0, torsoY, 0],
      ]),
      rotationTrack('Torso', abT, [[0, 0, 0], [-14, 0, 0], [18, 0, 0], [-8, 0, 0], [0, 0, 0]]),
      rotationTrack('Arm_L', abT, [[0, 0, 8], [-155, 0, 28], [-120, 0, 35], [-145, 0, 24], [0, 0, 8]]),
      rotationTrack('Arm_R', abT, [[-12, 0, -8], [-155, 0, -28], [-35, 0, -12], [-145, 0, -24], [-12, 0, -8]]),
      rotationTrack('Head', abT, [[0, 0, 0], [-22, 0, 0], [10, 0, 0], [-14, 0, 0], [0, 0, 0]]),
    ];
  } else if (abilityStyle === 'revive') {
    abTracks = [
      positionTrack('Torso', abT, [
        [0, torsoY, 0],
        [0, torsoY * 0.45, 0],
        [0, torsoY * 0.42, 0],
        [0, torsoY + 0.16, 0],
        [0, torsoY, 0],
      ]),
      rotationTrack('Torso', abT, [[0, 0, 0], [32, 0, 0], [28, 0, 0], [-18, 0, 0], [0, 0, 0]]),
      rotationTrack('Arm_L', abT, [[0, 0, 8], [-20, 0, 35], [-30, 0, 45], [-130, 0, 40], [0, 0, 8]]),
      rotationTrack('Arm_R', abT, [[-12, 0, -8], [-20, 0, -35], [-30, 0, -45], [-155, 0, -20], [-12, 0, -8]]),
    ];
  } else {
    abTracks = [
      positionTrack('Torso', abT, [
        [0, torsoY, 0],
        [0, torsoY - 0.06, 0],
        [0, torsoY + 0.1, 0.04],
        [0, torsoY + 0.08, 0.02],
        [0, torsoY, 0],
      ]),
      rotationTrack('Torso', abT, [[0, 0, 0], [12, 0, 0], [-18, 0, 0], [-14, 0, 0], [0, 0, 0]]),
      rotationTrack('Head', abT, [[0, 0, 0], [10, 0, 0], [-28, 0, 0], [-22, 0, 0], [0, 0, 0]]),
      rotationTrack('Arm_L', abT, [[0, 0, 8], [-40, 0, 22], [-145, 0, 38], [-135, 0, 34], [0, 0, 8]]),
      rotationTrack('Arm_R', abT, [[-12, 0, -8], [-40, 0, -22], [-155, 0, -30], [-145, 0, -28], [-12, 0, -8]]),
    ];
  }
  const releaseTime = abilityStyle === 'revive' ? 0.76 * abDur : 0.48 * abDur;
  abTracks.push(makeAbilityReleaseTrack(releaseTime, abDur));
  const abilityClip = new THREE.AnimationClip('Ability', abDur, abTracks);

  // --- DEATH ---
  const dT = [0, 0.22, 0.52, 0.72, 1.35];
  const deathTracks = [
    positionTrack('Torso', dT, [
      [0, torsoY, 0],
      [0, torsoY + 0.06, -0.14],
      [0, Math.max(0.14, torsoY * 0.24), -0.42],
      [0, Math.max(0.12, torsoY * 0.18), -0.48],
      [0, Math.max(0.12, torsoY * 0.18), -0.48],
    ]),
    rotationTrack('Torso', dT, [
      [0, 0, 0],
      [-26, 12, 8],
      [-86, 18, 12],
      [-92, 18, 12],
      [-92, 18, 12],
    ]),
    rotationTrack('Head', dT, [
      [0, 0, 0],
      [-22, -16, 12],
      [14, -24, 18],
      [18, -28, 22],
      [18, -28, 22],
    ]),
    rotationTrack('Arm_L', dT, [
      [0, 0, 8],
      [-85, 0, 52],
      [-25, 0, 78],
      [-15, 0, 85],
      [-15, 0, 85],
    ]),
    rotationTrack('Arm_R', dT, [
      [-12, 0, -8],
      [-95, 0, -48],
      [-35, 0, -76],
      [-20, 0, -82],
      [-20, 0, -82],
    ]),
  ];

  if (hasLegs) {
    deathTracks.push(
      rotationTrack('Leg_L', dT, [[0, 0, 0], [-20, 0, 12], [-76, 0, 22], [-84, 0, 24], [-84, 0, 24]]),
      rotationTrack('Leg_R', dT, [[0, 0, 0], [18, 0, -10], [-72, 0, -18], [-82, 0, -20], [-82, 0, -20]])
    );
  }
  const deathClip = new THREE.AnimationClip('Death', 1.35, deathTracks);

  return [idleClip, moveClip, attackClip, abilityClip, deathClip];
}
