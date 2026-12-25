// Prepara la entrada y las salas para Unity: junta lo que no se mueve en una malla por material y sala,
// y deja con nombre propio todo lo que anima el código de Unity (HubStage, HubConveyors, HubHalls).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { buildShadowRealmsHubDiorama } from './models/hubVoxel.js';

const RIG_PARTS = ['Body', 'Torso', 'Head', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R'];

/** Junta mallas por material. `space` es el objeto en cuyas coordenadas quedan los vértices. */
function mergeMeshes(meshes, space, prefix) {
  const out = new THREE.Group();
  out.name = prefix;
  const inverse = space.matrixWorld.clone().invert();
  const byMaterial = new Map();
  for (const m of meshes) {
    const mat = [].concat(m.material)[0];
    const key = [mat.type, mat.color?.getHex(), mat.emissive?.getHex(), mat.emissiveIntensity, mat.roughness, mat.metalness, mat.opacity, mat.side, mat.map?.uuid].join();
    if (!byMaterial.has(key)) byMaterial.set(key, { mat, geos: [] });
    const g = m.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', mat.map ? 'uv' : ''].includes(name)) g.deleteAttribute(name);
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, m.matrixWorld));
    byMaterial.get(key).geos.push(g.index ? g : g.setIndex([...Array(g.attributes.position.count).keys()]));
  }
  let i = 0;
  for (const { mat, geos } of byMaterial.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
    mesh.name = `${prefix}_${i++}`;
    out.add(mesh);
  }
  return out;
}

const meshesOf = (root) => {
  const list = [];
  root.traverse((o) => o.isMesh && list.push(o));
  return list;
};

/** Copia con las mismas transformaciones, sin hijos invisibles ni datos del Studio. */
function part(src, name) {
  const g = mergeMeshes(meshesOf(src), src, name);
  src.matrixWorld.decompose(g.position, g.quaternion, g.scale);
  return g;
}

export function buildHubForUnity() {
  const { group, parts } = buildShadowRealmsHubDiorama();
  group.updateMatrixWorld(true);
  const root = new THREE.Group();
  root.name = 'Hub';
  const moving = new Set();
  const take = (src, name) => {
    root.add(part(src, name));
    src.traverse((o) => moving.add(o));
  };

  take(parts.gateLeftPivot, 'Gate_L');
  take(parts.gateRightPivot, 'Gate_R');
  take(parts.obelisk, 'Obelisk');
  take(parts.motes, 'Motes');
  parts.wellMotes.forEach((m) => { m.rotation.set(0, 0, 0); m.updateMatrixWorld(true); take(m, m.name); });
  take(parts.clouds, 'Clouds');
  take(parts.holoSpinLeft, 'Holo_L');
  take(parts.holoSpinRight, 'Holo_R');
  take(group.getObjectByName('DispatchPulseRing'), 'DispatchRing');
  parts.chains.group.children.forEach((link, i) => take(link, `Link_${String(i).padStart(2, '0')}`));

  // Tablillas de cada cinta: avanzan juntas, módulo la separación entre una y otra
  const belts = new Map();
  parts.conveyors.group.traverse((o) => {
    if (o.isMesh && o.material.color.getHex() === 0x202633) belts.set(o.parent, [...(belts.get(o.parent) || []), o]);
  });
  const steps = [];
  [...belts].forEach(([belt, slats], i) => {
    const len = belt.children[0].geometry.parameters.depth;
    const step = len / slats.length;
    steps.push(Number(step.toFixed(4)));
    slats.forEach((s, n) => {
      s.position.z = -len / 2 + n * step;
      s.updateMatrixWorld(true);
      moving.add(s);
    });
    const g = mergeMeshes(slats, belt, `Slats_${i}`);
    belt.matrixWorld.decompose(g.position, g.quaternion, g.scale);
    root.add(g);
  });

  // Taller: lo que se mueve o aparece
  const stations = parts.workers.group.getObjectByName('LeftHall_Stations');
  ['ValveWheel', 'EssenceStream', 'ForgeSparks', 'TileSparks'].forEach((name, i) => {
    const o = stations.children[i + 1];
    o.scale.setScalar(1);
    o.updateMatrixWorld(true);
    take(o, name);
  });

  // Constructores y piezas
  const pieces = new THREE.Group();
  pieces.name = 'Pieces';
  root.add(pieces);
  const seen = new Set();
  const rigs = [];
  parts.workers.group.traverse((o) => {
    if (o.getObjectByName?.('Torso') && o.children[0]?.name === 'Body') rigs.push(o);
  });
  for (const o of [...parts.workers.group.children]) {
    if (!o.userData.type) continue;
    o.traverse((c) => moving.add(c));
    const id = o.userData.id.replace(/:$/, '').replace(':', '_');
    if (seen.has(id)) continue;
    seen.add(id);
    const { fill } = o.userData;
    if (fill) fill.visible = true;
    o.position.set(0, 0, 0);
    o.rotation.set(0, 0, 0);
    o.scale.setScalar(1);
    if (fill) fill.scale.setScalar(1);
    o.updateMatrixWorld(true);
    const g = mergeMeshes(meshesOf(o).filter((m) => m !== fill), o, id);
    if (fill) {
      const f = part(fill, 'Fill');
      g.add(f);
    }
    pieces.add(g);
  }
  for (const r of rigs) {
    r.traverse((o) => moving.add(o));
    const copy = r.clone(true);
    copy.position.set(0, 0, 0);
    copy.rotation.set(0, 0, 0);
    copy.traverse((o) => {
      o.userData = {};
      if (RIG_PARTS.includes(o.name)) o.rotation.set(0, 0, 0);
      if (o.isMesh) o.geometry = o.geometry.clone();
    });
    // La postura guardada corre las piernas al agacharse: vuelven a su altura original
    r.traverse((o) => {
      if (o.userData.y !== undefined) copy.getObjectByName(o.name).position.y = o.userData.y;
    });
    copy.getObjectByName('Body').position.y = 0;
    root.add(copy);
  }

  // Lo quieto, por sala
  const zones = { Exterior: [], Center: [], Left: [], Right: [] };
  const center = new THREE.Vector3();
  for (const m of meshesOf(group)) {
    if (moving.has(m)) continue;
    m.geometry.computeBoundingBox();
    m.geometry.boundingBox.getCenter(center).applyMatrix4(m.matrixWorld);
    zones[center.x < -28 ? 'Left' : center.x > 28 ? 'Right' : center.z > -1.2 ? 'Exterior' : 'Center'].push(m);
  }
  const lights = [];
  group.traverse((o) => {
    if (!o.isPointLight) return;
    const p = o.getWorldPosition(new THREE.Vector3());
    const n = new THREE.Object3D();
    n.position.copy(p);
    n.name = `Light_${o.color.getHexString()}_${Math.round(o.intensity * 10)}_${o.distance}_${lights.length}`;
    lights.push(n.name);
    root.add(n);
  });
  for (const [name, meshes] of Object.entries(zones)) root.add(mergeMeshes(meshes, root, `Static_${name}`));

  let tris = 0;
  let count = 0;
  root.traverse((o) => {
    if (o.isMesh) {
      tris += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3;
      count++;
    }
  });
  return { root, info: { steps, tris, meshes: count, pieces: [...seen], rigs: rigs.map((r) => r.name), lights, zones: Object.fromEntries(Object.entries(zones).map(([k, v]) => [k, v.length])) } };
}

export async function exportHubToUnity() {
  const { root, info } = buildHubForUnity();
  const glb = await new GLTFExporter().parseAsync(root, { binary: true });
  const res = await fetch('/api/export?name=Hub&category=Hub', { method: 'POST', body: glb });
  if (!res.ok) throw new Error((await res.json()).error);
  return { ...(await res.json()), info };
}
