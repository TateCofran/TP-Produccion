// Motor de las salas del Hub: constructores con tareas encadenadas y piezas que existen una sola vez.
// Cada tarea es un generador: `yield` espera un paso, `yield*` hace una acción completa (caminar, tomar, dejar).
import * as THREE from 'three';

const FLOOR = 0.5;
const CELL = 0.2;
const CARRY = 0.5;
const BODY = 0.34; // radio con el que un constructor esquiva muebles
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const ease = (k) => k * k * (3 - 2 * k);
const wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

export const POSES = {
  idle: { torso: 0.02, armL: 0, armR: 0, head: 0 },
  wait: { torso: 0, armL: -0.25, armR: -0.25, head: -0.12 },
  carry: { torso: -0.06, armL: -1.5, armR: -1.5, head: -0.05 },
  low: { torso: 0.45, armL: -1.1, armR: -1.1, head: 0.15, crouch: 0.2 },
  reach: { torso: 0.14, armL: -1.62, armR: -1.62, head: 0.12 },
  high: { torso: -0.08, armL: -2.45, armR: -2.45, head: -0.3 },
  push: { torso: 0.12, armL: -1.7, armR: -1.7, head: 0.15 },
  work: { torso: 0.1, armL: -1.6, armR: -2.05, head: 0.26, hammer: 0.75 },
  write: { torso: 0.04, armL: -1.4, armR: -1.6, head: 0.24 },
  look: { torso: 0.02, armL: -0.9, armR: -0.4, head: -0.15 },
};

/** Al agacharse baja el cuerpo, no los pies: las piernas suben dentro del torso lo mismo que bajó. */
export function plantFeet(w, crouch) {
  for (const leg of [w.legL, w.legR]) {
    leg.userData.y ??= leg.position.y;
    leg.position.y = leg.userData.y + crouch;
  }
}

/** Sala con muebles (rectángulos) y tarimas a las que se puede subir. */
export function createRoom({ x0, x1, z0, z1, solid, steps = [] }) {
  const nx = Math.round((x1 - x0) / CELL);
  const nz = Math.round((z1 - z0) / CELL);
  const hits = (x, z, r) => solid.some((s) => x > s[0] - r && x < s[1] + r && z > s[2] - r && z < s[3] + r);
  const inside = (x, z) => x > x0 + 0.3 && x < x1 - 0.3 && z > z0 + 0.3 && z < z1 - 0.3;

  /** Camino más corto que rodea los muebles. `free(x, z)` dice si se puede pisar. */
  function path(from, to, free) {
    const id = (i, j) => j * nx + i;
    const cell = (p) => [clamp(Math.floor((p.x - x0) / CELL), 0, nx - 1), clamp(Math.floor((p.z - z0) / CELL), 0, nz - 1)];
    const center = (n) => ({ x: x0 + ((n % nx) + 0.5) * CELL, z: z0 + (Math.floor(n / nx) + 0.5) * CELL });
    const near = (p) => {
      const [ci, cj] = cell(p);
      let best = -1;
      let bestD = 1e9;
      for (let j = Math.max(0, cj - 6); j <= Math.min(nz - 1, cj + 6); j++) {
        for (let i = Math.max(0, ci - 6); i <= Math.min(nx - 1, ci + 6); i++) {
          const c = center(id(i, j));
          const d = Math.hypot(c.x - p.x, c.z - p.z);
          if (d < bestD && free(c.x, c.z)) [best, bestD] = [id(i, j), d];
        }
      }
      return best;
    };
    const start = near(from);
    const goal = near(to);
    if (start < 0 || goal < 0) return null;
    const cost = new Float32Array(nx * nz).fill(1e9);
    const prev = new Int32Array(nx * nz).fill(-1);
    const g = center(goal);
    const open = [[0, start]];
    cost[start] = 0;
    while (open.length) {
      let b = 0;
      for (let k = 1; k < open.length; k++) if (open[k][0] < open[b][0]) b = k;
      const [, n] = open.splice(b, 1)[0];
      if (n === goal) break;
      const i = n % nx;
      const j = Math.floor(n / nx);
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          const a = i + di;
          const c = j + dj;
          if ((!di && !dj) || a < 0 || c < 0 || a >= nx || c >= nz) continue;
          const m = id(a, c);
          const v = cost[n] + Math.hypot(di, dj);
          if (v >= cost[m]) continue;
          const p = center(m);
          if (!free(p.x, p.z)) continue;
          cost[m] = v;
          prev[m] = n;
          open.push([v + Math.hypot(p.x - g.x, p.z - g.z) / CELL, m]);
        }
      }
    }
    if (prev[goal] < 0 && goal !== start) return null;
    const pts = [{ x: to.x, z: to.z }];
    for (let n = goal; n >= 0; n = prev[n]) pts.push(center(n));
    pts.push({ x: from.x, z: from.z });
    pts.reverse();
    // Estira el camino: saltea los puntos intermedios que se ven en línea recta
    const sees = (a, b) => {
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      for (let s = 0.1; s < d; s += 0.1) if (!free(lerp(a.x, b.x, s / d), lerp(a.z, b.z, s / d))) return false;
      return true;
    };
    const out = [];
    for (let i = 0; i < pts.length - 1; ) {
      let j = pts.length - 1;
      while (j > i + 1 && !sees(pts[i], pts[j])) j--;
      out.push(pts[j]);
      i = j;
    }
    return out;
  }

  // El borde se adelanta un paso para que el pie suba antes de tocar el escalón
  const groundAt = (x, z) => steps.reduce((h, s) => (x > s[0] - 0.2 && x < s[1] + 0.2 && z > s[2] - 0.2 && z < s[3] + 0.2 ? Math.max(h, s[4]) : h), 0);
  return { path, hits, inside, groundAt, solid, crew: [] };
}

export function createCrewSim() {
  const sim = { now: 0, dt: 0, agents: [], tweens: [], everyItem: new Set() };

  /**
   * Lleva una pieza de un lugar a otro. `to` puede ser una función si el destino se mueve.
   * Con `over` primero sube (o baja) a esa altura, cruza en horizontal y recién ahí apoya: así no atraviesa bordes.
   */
  sim.move = (item, to, dur, { over = null, yaw = null } = {}) => {
    const from = item.position.clone();
    const yaw0 = item.rotation.y;
    let t = 0;
    const part = (u, a, b) => ease(clamp((u - a) / (b - a), 0, 1));
    const tween = {
      done: false,
      step(dt) {
        t += dt;
        const u = Math.min(1, t / dur);
        const target = typeof to === 'function' ? to() : to;
        const k = over === null ? ease(u) : part(u, 0.25, 0.8);
        item.position.lerpVectors(from, target, k);
        if (over !== null) item.position.y = u < 0.5 ? lerp(from.y, over, part(u, 0, 0.28)) : lerp(over, target.y, part(u, 0.76, 1));
        if (yaw !== null) item.rotation.y = yaw0 + wrap((typeof yaw === 'function' ? yaw() : yaw) - yaw0) * ease(u);
        tween.done = t >= dur;
      },
    };
    sim.tweens.push(tween);
    return tween;
  };

  class Base {
    constructor(room, x, z) {
      this.room = room;
      this.x = x;
      this.z = z;
      this.y = room.groundAt(x, z);
      this.item = null;
      this.grab = null;
      this.lift = CARRY; // altura de la pieza en las manos, desde donde pisa
      this.liftGoal = CARRY;
      this.armUp = 0; // brazos más altos, para agarrar por encima de una baranda
      this.speed = 1.35;
      this.walking = 0;
      this.stuck = 0;
      this.pose = { ...POSES.idle, crouch: 0, hammer: 0, turn: 0 };
      this.goal = POSES.idle;
      this.script = null;
      room.crew.push(this);
      sim.agents.push(this);
    }
    *wait(t) {
      const end = sim.now + t;
      while (sim.now < end) yield;
    }
    *until(test, pose = POSES.wait) {
      if (test()) return;
      const before = this.goal;
      if (!this.item) this.goal = pose;
      while (!test()) yield;
      this.goal = before;
    }
    *act(pose, t) {
      this.goal = pose;
      yield* this.wait(t);
    }
    /** Pose según la altura de donde se toma o se deja. */
    poseFor(y) {
      const h = y - FLOOR - this.y;
      return h < 0.35 ? POSES.low : h > 1 ? POSES.high : POSES.reach;
    }
    /** Baja la carga a la altura cómoda para caminar. */
    rest() {
      this.liftGoal = CARRY;
      this.goal = POSES.carry;
    }
    /** Sube o baja la carga hasta `h`, medido desde donde pisa. */
    *hoist(h) {
      this.liftGoal = h;
      this.goal = h > 0.95 ? POSES.high : POSES.carry;
      while (Math.abs(this.lift - h) > 0.01) yield;
    }
    /**
     * Toma una pieza. `release` se llama cuando se despega de donde estaba (por ejemplo, la cinta);
     * `over` es la altura a la que sale, por si hay un borde en el medio.
     */
    *take(item, release, over = item.position.y + 0.05) {
      this.goal = this.poseFor(item.position.y);
      yield* this.wait(0.4);
      release?.();
      this.lift = this.liftGoal = Math.max(0.35, over - FLOOR - this.y);
      this.grab = sim.move(item, () => this.hand(item), 0.8, { over, yaw: () => this.itemYaw() });
      yield* this.wait(0.3);
      this.goal = this.lift > 0.95 ? POSES.high : POSES.carry;
      while (!this.grab.done) yield;
      this.grab = null;
      this.item = item;
    }
    /** Apoya la carga en `pos`: la lleva a esa altura, la desliza hacia adentro y la suelta. */
    *put(pos, { yaw = null, dur = 0.8 } = {}) {
      yield* this.hoist(Math.max(0.35, pos.y + 0.05 - FLOOR - this.y));
      this.goal = this.poseFor(pos.y);
      const { item } = this;
      this.item = null;
      const t = sim.move(item, pos, dur, { over: pos.y + 0.05, yaw });
      while (!t.done) yield;
      this.liftGoal = CARRY;
      this.goal = POSES.idle;
      yield* this.wait(0.15);
      return item;
    }
    free(x, z) {
      return this.room.inside(x, z) && !this.room.hits(x, z, BODY);
    }
    /** Alguien quieto o que viene de frente. El de menor número tiene prioridad. */
    blocker(dx, dz) {
      return this.room.crew.find((o) => {
        if (o === this || o.pair || this.pair) return false;
        const ox = o.x - this.x;
        const oz = o.z - this.z;
        const d = Math.hypot(ox, oz);
        return d < 0.72 && (ox * dx + oz * dz) / (d || 1) > 0.35 && (!o.walking || sim.agents.indexOf(o) < sim.agents.indexOf(this));
      });
    }
    *go(x, z, yaw = null) {
      const target = { x, z };
      const plan = (avoid) =>
        this.room.path(this, target, (px, pz) =>
          this.free(px, pz) && !(avoid && this.room.crew.some((o) => o !== this && !o.pair && Math.hypot(o.x - px, o.z - pz) < 0.6 && Math.hypot(x - px, z - pz) > 0.3)));
      let gone = 0;
      let pts = plan(true) || plan(false) || [target];
      if (!this.item) this.goal = POSES.idle;
      while (pts.length) {
        const p = pts[0];
        const dx = p.x - this.x;
        const dz = p.z - this.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.03) {
          pts.shift();
          continue;
        }
        const heading = Math.atan2(dx, dz);
        this.face(heading, 9);
        const aligned = this.pair ? 1 : clamp(1.25 - Math.abs(wrap(heading - this.yaw)), 0, 1);
        if (this.blocker(dx / d, dz / d)) {
          this.walking = 0;
          this.stuck += sim.dt;
          if (this.stuck > 0.7) {
            pts = plan(true) || pts;
            this.stuck = 0;
          }
          yield;
          continue;
        }
        const s = Math.min(d, this.speed * aligned * sim.dt);
        this.x += (dx / d) * s;
        this.z += (dz / d) * s;
        gone += s;
        if (this.item && gone > 0.4) this.rest();
        this.walking = aligned;
        yield;
      }
      this.walking = 0;
      if (yaw !== null) yield* this.turn(yaw);
    }
    /** Pasos cortos sin girar: a lo largo de un banco o para arrimarse. */
    *step(x, z, speed = 0.8) {
      while (Math.hypot(x - this.x, z - this.z) > 0.01) {
        const dx = x - this.x;
        const dz = z - this.z;
        const d = Math.hypot(dx, dz);
        const s = Math.min(d, speed * sim.dt);
        this.x += (dx / d) * s;
        this.z += (dz / d) * s;
        this.walking = 0.6;
        yield;
      }
      this.walking = 0;
    }
    ease() {
      const k = 1 - Math.exp(-sim.dt * 9);
      for (const key of Object.keys(this.pose)) this.pose[key] += ((this.goal[key] ?? 0) - this.pose[key]) * k;
      this.lift += clamp(this.liftGoal - this.lift, -1.3 * sim.dt, 1.3 * sim.dt);
      this.y += clamp(this.room.groundAt(this.x, this.z) - this.y, -2 * sim.dt, 2 * sim.dt);
      this.stride = (this.stride ?? 0) + sim.dt * 9 * (this.walking ? 1 : 0);
      this.gait = (this.gait ?? 0) + (this.walking - (this.gait ?? 0)) * Math.min(1, sim.dt * 10);
    }
    dress(w, x, z, yaw, side = 1) {
      const p = this.pose;
      const holding = this.item || this.grab ? 1 : 0;
      const up = p.armL < -0.9 ? this.armUp : 0;
      const swing = Math.sin(this.stride) * 0.58 * this.gait * side;
      const hit = p.hammer > 0.1 ? Math.sin(sim.now * 11.5 + this.x) * 0.65 * p.hammer : 0;
      w.root.position.set(x, FLOOR + this.y, z);
      w.root.rotation.y = yaw;
      w.body.position.y = Math.abs(Math.sin(this.stride)) * 0.036 * this.gait - p.crouch;
      plantFeet(w, p.crouch);
      w.legL.rotation.x = swing;
      w.legR.rotation.x = -swing;
      w.torso.rotation.x = p.torso + hit * 0.14;
      w.head.rotation.x = p.head;
      w.head.rotation.y = p.turn;
      w.armL.rotation.x = p.armL - up - swing * 0.6 * (1 - holding);
      w.armR.rotation.x = p.armR - up + swing * 0.6 * (1 - holding) + hit;
      w.armL.rotation.z = 0.14 * holding;
      w.armR.rotation.z = -0.14 * holding;
    }
    run(fn) {
      this.script = fn(this);
      return this;
    }
  }

  class Agent extends Base {
    constructor(room, builder, x, z, yaw = 0) {
      super(room, x, z);
      this.builder = builder;
      this.yaw = yaw;
    }
    face(yaw, rate) {
      this.yaw += clamp(wrap(yaw - this.yaw), -rate * sim.dt, rate * sim.dt);
    }
    *turn(yaw) {
      while (Math.abs(wrap(yaw - this.yaw)) > 0.02) {
        this.face(yaw, 7);
        yield;
      }
    }
    itemYaw() {
      return this.yaw;
    }
    hand(item) {
      const r = 0.17 + (item.userData.half ?? 0.2);
      return new THREE.Vector3(this.x + Math.sin(this.yaw) * r, FLOOR + this.y + this.lift - this.pose.crouch, this.z + Math.cos(this.yaw) * r);
    }
    draw() {
      this.dress(this.builder, this.x, this.z, this.yaw);
    }
  }

  /** Dos constructores que cargan una pieza entre los dos, uno a cada lado sobre el eje Z. */
  class Pair extends Base {
    constructor(room, builders, x, z) {
      super(room, x, z);
      this.pair = true;
      this.builders = builders;
      this.spread = 0.92;
      this.armUp = 0.3;
      this.speed = 1.25;
      this.side = 0; // cuánto giran hacia donde caminan
      this.sideGoal = 0;
    }
    free(x, z) {
      return [-this.spread, 0, this.spread].every((o) => this.room.inside(x, z + o) && !this.room.hits(x, z + o, o ? BODY : 0.5));
    }
    face(heading) {
      this.sideGoal = Math.sin(heading) * 0.9;
    }
    *turn() {
      this.sideGoal = 0;
      yield;
    }
    *step(x, z, speed) {
      this.sideGoal = 0;
      yield* super.step(x, z, speed);
    }
    itemYaw() {
      return 0;
    }
    hand() {
      return new THREE.Vector3(this.x, FLOOR + this.y + this.lift - this.pose.crouch, this.z);
    }
    draw() {
      this.side += (this.sideGoal - this.side) * Math.min(1, sim.dt * 7);
      this.dress(this.builders[0], this.x, this.z - this.spread, this.side, 1);
      this.dress(this.builders[1], this.x, this.z + this.spread, Math.PI - this.side, -1);
    }
  }
  sim.Agent = Agent;
  sim.Pair = Pair;

  sim.step = (dt) => {
    sim.dt = dt;
    sim.now += dt;
    for (const a of sim.agents) a.script?.next();
    for (const a of sim.agents) a.ease();
    for (const t of sim.tweens) t.step(dt);
    sim.tweens = sim.tweens.filter((t) => !t.done);
    for (const a of sim.agents) {
      if (!a.item) continue;
      a.item.position.copy(a.hand(a.item));
      a.item.rotation.y = a.itemYaw();
    }
  };
  sim.draw = () => sim.agents.forEach((a) => a.draw());
  return sim;
}
