// Tomas 5 y 6: los dos reinos quedaron encimados en el mismo suelo. Camino en uno, torretas en el otro, y afuera la niebla.
import * as THREE from 'three';
import { makeKit } from '../enemies/enemyKit.js';
import { createFogOfWar } from '../fogOfWar.js';
import { setCoreState } from '../models/coreVoxel.js';
import { W } from '../models/hubWorkers.js';
import { addTool, addWorker, carry, walk } from '../models/shrineCrew.js';
import { CELL, GROUND, actor, buildModel, clamp, during, glowMat, grassAt, lerp, makeBits, makeRealm, paveLand, ramp, rnd } from './stagecraft.js';

export const START = 31;
const U = 4;
const END = 45;
const TILES = [{ z: 10, land: 33.4 }, { z: 20, land: 34.3 }]; // dos tiles de 5x5 celdas, uno detrás del otro
export const SWITCH = 35.3; // cambio de reino
const TURRETS = [{ id: 'BasicTurret', x: 4, z: 8, at: 36.2 }, { id: 'FireTurret', x: -4, z: 12, at: 36.8 }, { id: 'TeslaTurret', x: 4, z: 16, at: 37.4 }];
const GOBLINS = [{ x: -0.35, at: 37, die: 39.7 }, { x: 0.4, at: 37.7, die: 40.6 }, { x: 0, at: 38.6, die: 41.7 }, { x: -0.3, at: 39.8, die: 43 }, { x: 0.35, at: 41, die: 99 }];
const SPEED = 2.9;

export function createLandSet() {
  const root = new THREE.Group();
  const realm = makeRealm(0);
  const home = [];
  for (let x = -4; x <= 4; x++) for (let z = -4; z <= 2; z++) if (Math.max(Math.abs(x), Math.abs(z)) > 2) home.push([x * CELL, z * CELL, grassAt(x * 2, z * 2 + 40)]);
  paveLand(root, home, realm);
  const core = actor(buildModel('TileCore'));
  realm.dress(core.group);
  root.add(core.group);
  const slabs = TILES.map(({ z, land }) => {
    const group = new THREE.Group();
    const cells = [];
    for (let x = -2; x <= 2; x++) for (let k = -2; k <= 2; k++) cells.push([x * CELL, z + k * CELL, x ? grassAt(x * 2 + 60, z + k) : 'CellPathBasic_Full']);
    paveLand(group, cells, realm);
    root.add(group);
    return { group, land, z };
  });

  const crew = makeKit('IntroCrew2', 1 / U, { hex: ['#ffffff'], kinds: '-' });
  root.add(crew.root);
  const m = (x, z, y = GROUND) => ({ x: x * U, y: y * U, z: z * U });
  const pts = (...list) => list.map(([x, z]) => [x * U, z * U]);
  const look = (x, y, z) => [x * U, y * U, z * U];
  const add = (id, x, z, yaw, style) => addWorker(crew, id, { at: [x * U, GROUND * U, z * U], yaw, ...style });
  const keeper = add('Keeper', 1, 3.5, 200, { helmet: W.HELM_Y, beard: W.BEARD_G });
  const smith = add('Smith', -1.3, 4.2, 150, { helmet: W.HELM_R, beard: W.BEARD_R });
  const mate = add('Mate', -3.2, 3.2, 130, { helmet: W.HELM_B, beard: W.BEARD_B, tunic: W.APRON_L });
  addTool(crew, 'Hammer', 'sledge');
  // Llama a los tiles con las dos manos, los baja y después sale a caminar sobre lo que armó
  const CALL = { armR: -158, armL: -158, armRZ: 16, armLZ: -16, torso: -8, swing: 0 };
  const DOWN = { armR: -48, armL: -48, armRZ: 0, armLZ: 0, torso: 14 };
  const kt = START - 0;
  const rk = keeper.act(END - kt, [
    { t: 0, look: look(0, 3, 0), torso: 4 }, { t: 0.7, look: look(0, 3, 0) }, { t: 1.2, look: null, yaw: 0 }, { t: 1.6, ...m(0.9, 4.2), yaw: 0 },
    { t: 1.95, ...CALL }, { t: TILES[0].land - kt, ...DOWN, hit: true }, { t: TILES[0].land - kt + 0.25, ...DOWN }, { t: TILES[1].land - kt - 0.35, ...CALL }, { t: TILES[1].land - kt, ...DOWN, hit: true }, { t: TILES[1].land - kt + 0.3, ...DOWN },
    { t: 4, armR: -30, armL: 4, torso: 0, swing: 1, yaw: 0, look: null }, ...walk(4.05, 5.6, pts([0.9, 4.2], [1.4, 6.4], [2.4, 7]), { swing: 1, torso: 4, armR: 4, armL: 4 }),
    { t: 6.4, yaw: 20, look: look(0, 1.5, 24) }, { t: 9, look: look(0, 1.5, 24), armR: 4 }, { t: 9.5, armR: -140, armRZ: 10 }, { t: END - kt, armR: -140, armRZ: 10, yaw: 10 },
  ]);
  const hit = TURRETS.map((x) => x.at - kt);
  const rs = smith.act(END - kt, [
    { t: 0, look: look(0, 3, 0), armR: -40 }, { t: 1.4, look: look(0, 3, 9), yaw: 20 }, { t: SWITCH - kt, look: null },
    { t: hit[0] - 0.3, armR: -165, torso: -12, yaw: 40, swing: 0, toolR: -120 }, { t: hit[0], armR: -62, torso: 22, toolR: -8, hit: true }, { t: hit[0] + 0.2, armR: -62, torso: 22, toolR: -8 },
    { t: hit[1] - 0.22, armR: -165, torso: -12, yaw: -30, toolR: -120 }, { t: hit[1], armR: -62, torso: 22, toolR: -8, hit: true }, { t: hit[1] + 0.2, armR: -62, torso: 20, toolR: -8 },
    { t: hit[2] - 0.2, armR: -165, torso: -12, yaw: 20, toolR: -120 }, { t: hit[2], armR: -62, torso: 22, toolR: -8, hit: true }, { t: hit[2] + 0.3, armR: -62, torso: 18 },
    { t: 7.6, armR: -30, torso: 0, yaw: 0, look: look(0, 1.5, 24), toolR: 0 }, { t: END - kt, armR: -30, torso: 0, yaw: 0, look: look(0, 1.5, 24) },
  ]);
  const rm = mate.act(END - kt, [
    { t: 0, look: look(0, 3, 0), torso: -4 }, { t: 1.6, look: look(0, 3, 9), yaw: 40 }, { t: 2.6, armL: -110, armLZ: -10, torso: -6 }, { t: 3.4, armL: 4, armLZ: 0, torso: 2 }, { t: 4.5, look: look(0, 1, 0), yaw: 100 }, { t: 5.6, look: look(-4, 1.5, 12), yaw: 10 }, { t: END - kt, look: look(0, 1.5, 24), yaw: 10 },
  ]);
  crew.clip('Play', END - kt, [...[rk, rs, rm].flatMap((r) => r.tracks()), ...carry(crew, 'Hammer', END - kt, [[0, (t) => rs.grip(t)]])]);
  const cast = actor(crew.done());

  const turrets = TURRETS.map((d) => { const a = actor(buildModel(d.id)); a.group.position.set(d.x, GROUND, d.z); root.add(a.group); return { ...d, ...a }; });
  const goblins = GOBLINS.map((d, i) => { const a = actor(buildModel(i % 2 ? 'GoblinSprint' : 'GoblinMinion')); root.add(a.group); return { ...d, ...a }; });
  const placeOf = (g, t) => 25 - (Math.min(t, g.die) - g.at) * SPEED;

  const dust = makeBits(root, 120, new THREE.MeshStandardMaterial({ color: 0x8f8474, roughness: 1 }), (i, t) => {
    const s = slabs[i % 2];
    const u = t - s.land;
    if (u < 0 || u > 0.8) return null;
    const a = rnd(i, 1) * 4 - 2;
    const side = Math.floor(rnd(i, 2) * 4);
    const [dx, dz] = [[1, 0], [-1, 0], [0, 1], [0, -1]][side];
    const go = 5 + u * (2 + rnd(i, 3) * 2.5);
    return { p: [dx * go + (dx ? 0 : a * 2.4), 0.3 + u * (1.5 + rnd(i, 4) * 2) - u * u * 3.4, s.z + dz * go + (dz ? 0 : a * 2.4)], s: 0.12 + rnd(i, 5) * 0.2, spin: u * 5 };
  });
  // Disparos: salen de cada torreta hacia el goblin que está más cerca
  const shots = makeBits(root, 40, glowMat(0xffd27a), (i, t) => {
    const tw = turrets[i % 3];
    const n = i / 3 | 0;
    const u = t - (tw.at + 1.9 + n * 0.62 + (i % 3) * 0.17);
    if (u < 0 || u > 0.22) return null;
    const prey = goblins.find((g) => t > g.at + 0.6 && t < g.die);
    if (!prey) return null;
    const f = u / 0.22;
    return { p: [lerp(tw.x, prey.x, f), lerp(1.7, 0.9, f), lerp(tw.z, placeOf(prey, t), f)], s: 0.17 };
  });
  const fog = createFogOfWar({ parent: root, cellSize: 3, halfX: 19, halfZ: 16, cleared: [] });
  fog.setFlash(0.3);
  const base = { mortal: fog.colors.mortal.map((c) => c.clone()), shadow: fog.colors.shadow.map((c) => c.clone()) };
  fog.root.position.z = 6;
  const spark = new THREE.PointLight(0x9af0ff, 10, 26, 1.3);
  spark.position.set(0, 3.6, 0);
  const second = new THREE.PointLight(0xffb060, 0, 18, 1.4);
  second.position.set(0, 2.6, 13);
  root.add(spark, second);
  /** Segundo en el que se despeja cada celda de niebla. Solo donde hay tierra. */
  const clearsAt = (x, z) => {
    if (Math.abs(x) <= 6 && z >= -6 && z <= 3) return START + 0.1 + Math.hypot(x, z) * 0.09;
    const tile = TILES.find((s) => Math.abs(x) <= 3 && z >= s.z - 5 && z < s.z + 5);
    return tile ? tile.land - 0.65 + Math.abs(z - tile.z) * 0.05 : Infinity;
  };

  return {
    root,
    seek(t, sky) {
      core.pose(['Idle', t]);
      setCoreState(core.group, { damage: 0.56, mortal: lerp(0.12, 0.6, ramp(t, 31.4, 33)) - 0.25 * ramp(t, 33.2, 34.4), shadow: lerp(0.12, 0.7, ramp(t, 33.5, 35.5)) - 0.3 * ramp(t, 36.1, 37.5) });
      realm.uSweep.value.z = t < SWITCH ? 0 : (t - SWITCH) * 26;
      for (const { group, land } of slabs) {
        // Cae a su lugar y asienta un escalón, sin cambiar de tamaño
        const u = t - (land - 0.55);
        group.visible = u > 0;
        const f = clamp(u / 0.55);
        group.position.y = t < land ? 7 * (1 - f * f) : Math.sin(clamp((t - land) / 0.22) * Math.PI) * -0.09;
      }
      cast.pose(['Play', Math.min(t - kt, END - kt - 0.01), 1, false]);
      for (const w of turrets) {
        w.group.visible = t > w.at;
        const u = t - w.at;
        if (u < 1.15) w.pose(['Build', u, 1, false]);
        else if (u < 1.9) w.pose(['Idle', t]);
        else w.pose(['Fire', u - 1.9]);
        const prey = goblins.find((g) => t > g.at + 0.6 && t < g.die);
        const yaw = prey ? Math.atan2(prey.x - w.x, placeOf(prey, t) - w.z) : 0;
        w.group.rotation.y = lerp(0, yaw, ramp(u, 1.3, 1.9));
      }
      for (const g of goblins) {
        g.group.visible = t > g.at && t < g.die + 2.2;
        if (!g.group.visible) continue;
        g.group.position.set(g.x, GROUND - ramp(t, g.die + 1.4, g.die + 2.2) * 1.6, placeOf(g, t));
        g.group.rotation.y = Math.PI;
        if (t < g.die) g.pose([g.has('Run') ? 'Run' : 'Walk', t - g.at]);
        else g.pose(['Death', t - g.die, 1, false]);
      }
      // La niebla se corre por un pulso del núcleo, y después con cada tile
      fog.seek(t, (x, lz) => clamp((t - clearsAt(x, lz + 6)) / 1.1));
      const over = ramp(t, SWITCH, SWITCH + 0.8);
      fog.colors.mortal.forEach((c, i) => c.copy(base.mortal[i]).lerp(base.shadow[i], over).multiplyScalar(0.62));
      fog.setBackground(sky);
      dust(t);
      shots(t);
      const pulse = Math.max(0, 1 - Math.abs(t - START - 0.5) / 0.6) * 60 + during(t, SWITCH - 0.1, SWITCH + 0.7, 0.2) * 70;
      spark.intensity = 9 + pulse + Math.sin(t * 2.2) * 2;
      spark.color.set(t < SWITCH ? 0x9af0ff : 0xff8fb4);
      second.intensity = t > 38 ? 9 + Math.sin(t * 23) * 5 : 0;
    },
  };
}
