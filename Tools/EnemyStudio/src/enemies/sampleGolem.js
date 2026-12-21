import * as THREE from 'three';
import { enableShadows, positionTrack, rotationTrack } from './animHelpers.js';

/**
 * Ejemplo 1: Gólem de Cristal (~1.95 m de alto, mirando hacia +Z, pies en Y = 0).
 * Sirve como plantilla de enemigo pesado/tanque con pivotes articulados y 3 clips.
 */
export function buildCrystalGolem() {
  const root = new THREE.Group();
  root.name = 'GolemCristal_Root';

  // Materiales PBR compatibles con glTF 2.0 y URP (nombrados para remapear en Unity si querés Toon)
  const matStone = new THREE.MeshStandardMaterial({
    name: 'Mat_GolemStone',
    color: 0x4b5566,
    roughness: 0.88,
    metalness: 0.08,
    flatShading: true,
  });

  const matDarkStone = new THREE.MeshStandardMaterial({
    name: 'Mat_GolemDarkStone',
    color: 0x2c3340,
    roughness: 0.92,
    metalness: 0.12,
    flatShading: true,
  });

  const matCrystal = new THREE.MeshStandardMaterial({
    name: 'Mat_GolemCrystal',
    color: 0x39d5ff,
    emissive: 0x0b5f8a,
    emissiveIntensity: 0.9,
    roughness: 0.2,
    metalness: 0.15,
    flatShading: true,
  });

  const matEye = new THREE.MeshStandardMaterial({
    name: 'Mat_GolemEye',
    color: 0xaef6ff,
    emissive: 0x5be4ff,
    emissiveIntensity: 1.5,
    roughness: 0.15,
    metalness: 0.0,
  });

  // --- Piernas (pivote en la cadera Y = 0.72 para que los pies apoyen en Y = 0) ---
  function createLeg(side) {
    const sign = side === 'L' ? 1 : -1;
    const leg = new THREE.Group();
    leg.name = `Leg_${side}`;
    leg.position.set(sign * 0.27, 0.72, 0);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.34), matDarkStone);
    thigh.name = `Thigh_${side}`;
    thigh.position.y = -0.21;
    leg.add(thigh);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.30, 0.44), matStone);
    foot.name = `Foot_${side}`;
    foot.position.set(0, -0.57, 0.05);
    leg.add(foot);

    return leg;
  }

  const legL = createLeg('L');
  const legR = createLeg('R');
  root.add(legL, legR);

  // --- Torso (pivote en la cintura Y = 0.72) ---
  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 0.72, 0);
  root.add(torso);

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.46), matDarkStone);
  pelvis.name = 'Pelvis';
  pelvis.position.y = 0.12;
  torso.add(pelvis);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.40, 0.76, 6), matStone);
  chest.name = 'Chest';
  chest.position.y = 0.60;
  chest.rotation.y = Math.PI / 6;
  torso.add(chest);

  // Núcleo de cristal en el pecho (frente = +Z)
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), matCrystal);
  core.name = 'CrystalCore';
  core.position.set(0, 0.64, 0.38);
  core.scale.set(0.9, 1.35, 0.7);
  torso.add(core);

  // Cristales en la espalda
  const backShard1 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 5), matCrystal);
  backShard1.name = 'BackShard_1';
  backShard1.position.set(-0.22, 0.96, -0.26);
  backShard1.rotation.set(-0.45, 0.2, 0.3);
  torso.add(backShard1);

  const backShard2 = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.62, 5), matCrystal);
  backShard2.name = 'BackShard_2';
  backShard2.position.set(0.18, 1.02, -0.24);
  backShard2.rotation.set(-0.38, -0.2, -0.28);
  torso.add(backShard2);

  // --- Cabeza (pivote en el cuello) ---
  const head = new THREE.Group();
  head.name = 'Head';
  head.position.set(0, 0.98, 0.08);
  torso.add(head);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.42), matStone);
  skull.name = 'HeadMesh';
  skull.position.y = 0.18;
  head.add(skull);

  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.46), matDarkStone);
  brow.name = 'Brow';
  brow.position.set(0, 0.30, 0.02);
  head.add(brow);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.04), matEye);
  eyeL.name = 'Eye_L';
  eyeL.position.set(0.10, 0.20, 0.21);
  head.add(eyeL);

  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.04), matEye);
  eyeR.name = 'Eye_R';
  eyeR.position.set(-0.10, 0.20, 0.21);
  head.add(eyeR);

  // --- Brazos pesados (pivote en hombros) ---
  function createArm(side) {
    const sign = side === 'L' ? 1 : -1;
    const arm = new THREE.Group();
    arm.name = `Arm_${side}`;
    arm.position.set(sign * 0.66, 0.86, 0);

    const shoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), matDarkStone);
    shoulder.name = `Shoulder_${side}`;
    arm.add(shoulder);

    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.26), matStone);
    upperArm.name = `UpperArm_${side}`;
    upperArm.position.y = -0.28;
    arm.add(upperArm);

    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.38), matStone);
    forearm.name = `Forearm_${side}`;
    forearm.position.set(sign * 0.04, -0.68, 0.05);
    arm.add(forearm);

    const knuckleShard = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.26, 5), matCrystal);
    knuckleShard.name = `ArmCrystal_${side}`;
    knuckleShard.position.set(sign * 0.18, -0.64, 0.08);
    knuckleShard.rotation.z = -sign * 1.1;
    arm.add(knuckleShard);

    return arm;
  }

  const armL = createArm('L');
  const armR = createArm('R');
  torso.add(armL, armR);

  // Socket vacío en la mano derecha por si querés acoplar VFX o armas en Unity
  const weaponSocket = new THREE.Group();
  weaponSocket.name = 'WeaponSocket_R';
  weaponSocket.position.set(-0.04, -0.92, 0.12);
  armR.add(weaponSocket);

  enableShadows(root);

  // --- Clips de animación (se exportan dentro del .glb y se reproducen en Unity) ---
  const idleClip = new THREE.AnimationClip('Idle', 2.0, [
    positionTrack('Torso', [0, 1.0, 2.0], [
      [0, 0.72, 0],
      [0, 0.77, 0],
      [0, 0.72, 0],
    ]),
    rotationTrack('Arm_L', [0, 1.0, 2.0], [
      [0, 0, 4],
      [6, 0, 8],
      [0, 0, 4],
    ]),
    rotationTrack('Arm_R', [0, 1.0, 2.0], [
      [0, 0, -4],
      [6, 0, -8],
      [0, 0, -4],
    ]),
    rotationTrack('Head', [0, 1.0, 2.0], [
      [0, -4, 0],
      [3, 4, 0],
      [0, -4, 0],
    ]),
  ]);

  const walkClip = new THREE.AnimationClip('Walk', 1.2, [
    positionTrack('Torso', [0, 0.3, 0.6, 0.9, 1.2], [
      [0, 0.72, 0],
      [0, 0.78, 0],
      [0, 0.72, 0],
      [0, 0.78, 0],
      [0, 0.72, 0],
    ]),
    rotationTrack('Torso', [0, 0.3, 0.6, 0.9, 1.2], [
      [4, 0, 0],
      [6, -6, 3],
      [4, 0, 0],
      [6, 6, -3],
      [4, 0, 0],
    ]),
    rotationTrack('Leg_L', [0, 0.3, 0.6, 0.9, 1.2], [
      [0, 0, 0],
      [-26, 0, 0],
      [0, 0, 0],
      [24, 0, 0],
      [0, 0, 0],
    ]),
    rotationTrack('Leg_R', [0, 0.3, 0.6, 0.9, 1.2], [
      [0, 0, 0],
      [24, 0, 0],
      [0, 0, 0],
      [-26, 0, 0],
      [0, 0, 0],
    ]),
    rotationTrack('Arm_L', [0, 0.3, 0.6, 0.9, 1.2], [
      [0, 0, 5],
      [22, 0, 6],
      [0, 0, 5],
      [-20, 0, 6],
      [0, 0, 5],
    ]),
    rotationTrack('Arm_R', [0, 0.3, 0.6, 0.9, 1.2], [
      [0, 0, -5],
      [-20, 0, -6],
      [0, 0, -5],
      [22, 0, -6],
      [0, 0, -5],
    ]),
  ]);

  const attackClip = new THREE.AnimationClip('Attack', 1.1, [
    rotationTrack('Torso', [0, 0.35, 0.55, 0.85, 1.1], [
      [0, 0, 0],
      [-18, 0, 0],
      [26, 0, 0],
      [20, 0, 0],
      [0, 0, 0],
    ]),
    rotationTrack('Arm_L', [0, 0.35, 0.55, 0.85, 1.1], [
      [0, 0, 4],
      [-135, 0, 12],
      [-25, 0, 4],
      [-30, 0, 4],
      [0, 0, 4],
    ]),
    rotationTrack('Arm_R', [0, 0.35, 0.55, 0.85, 1.1], [
      [0, 0, -4],
      [-135, 0, -12],
      [-25, 0, -4],
      [-30, 0, -4],
      [0, 0, -4],
    ]),
  ]);

  return {
    group: root,
    animations: [idleClip, walkClip, attackClip],
    joints: ['Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R'],
  };
}
