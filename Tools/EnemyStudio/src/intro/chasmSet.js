// Toma 4: del fondo de la grieta sale la niebla, y con ella los jefes de las cinco zonas.
import * as THREE from 'three';
import { createFogOfWar } from '../fogOfWar.js';
import { ZONES } from '../zones.js';
import { CELL, GROUND, actor, addCliffs, buildModel, clamp, glowMat, grassAt, lerp, makeBits, makeRealm, paveLand, ramp, rnd } from './stagecraft.js';

export const START = 23;
/** Uno por zona, en orden: de afuera hacia el centro, y el último es el más grande. */
export const RISES = [
  { zone: 0, x: -7.9, z: 4.8, tall: 4.3, at: 24.3 },
  { zone: 1, x: 7.9, z: 4.8, tall: 4.6, at: 25.4 },
  { zone: 2, x: -4.1, z: 3.2, tall: 5.2, at: 26.5 },
  { zone: 3, x: 4.2, z: 3.2, tall: 5.2, at: 27.6 },
  { zone: 4, x: 0, z: 1.2, tall: 7.4, at: 28.7 },
];

export function createChasmSet() {
  const root = new THREE.Group();
  for (const side of [1, -1]) {
    const realm = makeRealm(side > 0 ? 0 : 1);
    const cells = [];
    const edge = [];
    for (let x = 1; x < 34; x += CELL) for (const z of [4, 6, 8, 10, 12, 14, -4, -6, -8, -10]) {
      cells.push([side * x, z, grassAt(x, z)]);
      if (Math.abs(z) === 4) edge.push([side * x, z]);
    }
    paveLand(root, cells, realm);
    addCliffs(root, edge, side > 0 ? '#ffffff' : '#a893cf');
  }
  const bosses = RISES.map((r) => {
    const a = actor(buildModel(ZONES[r.zone].boss));
    a.pose(['Idle', 0]);
    const size = new THREE.Box3().setFromObject(a.group).getSize(new THREE.Vector3());
    a.group.scale.setScalar(r.tall / size.y);
    root.add(a.group);
    return { ...r, ...a, color: new THREE.Color(ZONES[r.zone].accent) };
  });
  const fog = createFogOfWar({ parent: root, cellSize: CELL, halfX: 15, halfZ: 8, cleared: [] });
  const base = { mortal: fog.colors.mortal.map((c) => c.clone()), shadow: fog.colors.shadow.map((c) => c.clone()) };
  const night = ['#0b0914', '#1a1430', '#352a55', '#5d4d86'].map((c) => new THREE.Color(c));
  fog.setFlash(0);
  const embers = makeBits(root, 160, glowMat(0xc05cff), (i, t) => {
    const life = ((t * (0.25 + rnd(i, 1) * 0.3) + rnd(i, 2)) % 1);
    return { p: [(rnd(i, 3) - 0.5) * 34, -2 + life * 9, (rnd(i, 4) - 0.5) * 5 + Math.sin(t + i) * 0.3], s: (0.05 + rnd(i, 5) * 0.09) * Math.sin(life * Math.PI) };
  });
  const flash = new THREE.PointLight(0xffffff, 0, 30, 1.1);
  const spare = new THREE.PointLight(0xc05cff, 26, 30, 1.2);
  spare.position.set(0, -1, 0);
  root.add(flash, spare);
  const tint = new THREE.Color();

  /** Destello con el color de la zona cuando asoma cada uno. */
  const flashAt = (t) => {
    let best = { power: 0, boss: bosses[0] };
    for (const boss of bosses) {
      const u = t - boss.at - 0.45;
      const power = u < 0 ? 0 : Math.max(0, 1 - u / 0.9) * (0.75 + 0.25 * Math.sin(u * 50));
      if (power > best.power) best = { power, boss };
    }
    return best;
  };
  return {
    root,
    flashAt,
    seek(t, sky) {
      const { power, boss: lit } = flashAt(t);
      for (const b of bosses) {
        const u = t - b.at;
        b.group.visible = u > 0;
        if (u <= 0) continue;
        const up = 1 - (1 - clamp(u / 1.1)) ** 3;
        const step = ramp(u, 0.9, 2.6);
        const walk = b.has('Walk') ? 'Walk' : 'Run';
        const moving = step * (1 - ramp(u, 2.3, 2.8));
        b.pose(['Idle', t, 1 - moving], [walk, u, moving]);
        b.group.position.set(b.x, lerp(-b.tall - 0.6, GROUND, up), lerp(0, b.z, step));
        b.group.rotation.y = -Math.atan2(b.x, 14) * step;
      }
      // Sale de la grieta, se derrama y al final tapa todo
      fog.root.position.y = lerp(-6, 0, ramp(t, START, START + 1.5)) + ramp(t, 29.9, 31) * 1.2;
      fog.seek(t, (x, z) => {
        const reached = START + 1 + Math.max(0, Math.abs(z) - 2) * 0.62 + Math.sin(x * 0.7) * 0.5;
        return Math.abs(z) < 3 ? 0 : 1 - clamp((t - reached) / 0.9);
      });
      fog.colors.mortal.forEach((c, i) => c.copy(night[i]).lerp(base.mortal[i], 0.16).lerp(tint.copy(lit.color), power * i * 0.13));
      fog.colors.shadow.forEach((c, i) => c.copy(fog.colors.mortal[i]));
      fog.setBackground(sky);
      flash.color.copy(lit.color);
      flash.position.set(lit.x * 0.9, lit.tall * 0.8 + 1, -3.4);
      flash.intensity = power * 260;
      embers(t);
    },
  };
}
