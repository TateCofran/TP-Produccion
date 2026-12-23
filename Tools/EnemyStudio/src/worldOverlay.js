// Lo que la UI dibuja sobre el tablero: vida y estados de los enemigos, esencias en vuelo,
// flechas de reino sobre las torretas y estallidos de cubos. Un solo canvas, sin tocar el DOM por enemigo.
import * as THREE from 'three';
import { TONES, drawGlyph, shade } from './voxelUi.js';

const STATUS = { slow: ['snow', '#7fdcff'], stun: ['bolt', '#fff3a8'], dps: ['fire', '#ff8a2a'], antiHeal: ['poison', '#9ae04f'] };
const FLY = 0.75;
const v = new THREE.Vector3();

export function createWorldOverlay(canvas, camera) {
  const g = canvas.getContext('2d');
  const orbs = [];
  const cubes = [];
  const texts = [];
  const waves = [];
  let arrows = 0;

  const project = (pos, y) => {
    v.set(pos.x, y, pos.z).project(camera);
    return [Math.round((v.x * 0.5 + 0.5) * innerWidth), Math.round((-v.y * 0.5 + 0.5) * innerHeight)];
  };
  /** Cubo chico con luz arriba y sombra a la derecha, como los de las barras. */
  const cube = (x, y, s, hex) => {
    g.fillStyle = '#0b0a12';
    g.fillRect(x - 2, y - 2, s + 4, s + 4);
    g.fillStyle = hex;
    g.fillRect(x, y, s, s);
    g.fillStyle = shade(hex, 0.45);
    g.fillRect(x, y, s, s / 3);
    g.fillStyle = shade(hex, -0.4);
    g.fillRect(x + s * 0.7, y, s * 0.3, s);
  };

  return {
    /** Una esencia sale del enemigo y vuela hasta el contador de su reino. */
    fly(pos, realm, target, onArrive) {
      const [x, y] = project(pos, 1.2);
      const to = target.getBoundingClientRect();
      orbs.push({ x, y, tx: to.left + to.width / 2, ty: to.top + to.height / 2, t: 0, realm, onArrive });
    },
    burst(pos, hex, count = 14) {
      const [x, y] = project(pos, 1.6);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        cubes.push({ x, y, vx: Math.cos(a) * (70 + (i % 3) * 45), vy: Math.sin(a) * 80 - 130, t: 0, s: 5 + (i % 3) * 2, hex });
      }
    },
    /** Golpe al núcleo: número, esquirlas de cristal y onda roja en el piso. */
    coreHit(pos, amount) {
      this.burst(pos, TONES.core, 18);
      const [x, y] = project(pos, 2.6);
      texts.push({ x, y, t: 0, text: `-${amount}` });
      waves.push({ pos, t: 0 });
    },
    showArrows: (seconds) => (arrows = seconds),
    clear() {
      orbs.length = cubes.length = texts.length = waves.length = 0;
      arrows = 0;
    },
    /** turretState(t): 'bonus' | 'penalty' | 'neutral' en el reino que se quiere mostrar; hold: mantener las flechas. */
    draw(dt, { enemies, turrets, effectOf, turretState, hold, leader }) {
      const dpr = Math.min(2, devicePixelRatio || 1);
      if (canvas.width !== innerWidth * dpr || canvas.height !== innerHeight * dpr) {
        canvas.width = innerWidth * dpr;
        canvas.height = innerHeight * dpr;
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, innerWidth, innerHeight);

      for (const e of enemies) {
        const effect = effectOf(e);
        const hurt = e.hp < e.maxHp;
        if (e.data.boss === 'boss' || (!hurt && !effect)) continue;
        const [x, y] = project(e.group.position, e.data.boss ? 2.6 : 2);
        const n = e.data.boss ? 8 : 5;
        const w = n * 7 + 1;
        if (hurt) {
          g.fillStyle = '#0b0a12';
          g.fillRect(x - w / 2 - 2, y - 2, w + 4, 10);
          const on = Math.ceil((Math.max(0, e.hp) / e.maxHp) * n);
          for (let i = 0; i < n; i++) {
            g.fillStyle = i < on ? TONES.threat : '#3a3950';
            g.fillRect(x - w / 2 + 1 + i * 7, y, 6, 6);
            if (i < on) {
              g.fillStyle = '#ff8b87';
              g.fillRect(x - w / 2 + 1 + i * 7, y, 6, 2);
            }
          }
        }
        if (effect) drawGlyph(g, STATUS[effect][0], x - 8, y - (hurt ? 23 : 12), 1.5, STATUS[effect][1]);
      }

      arrows = Math.max(0, arrows - dt);
      if (arrows > 0 || hold) {
        const bob = Math.floor((performance.now() / 180) % 2) * 3;
        for (const t of turrets) {
          const state = t.removed ? 'neutral' : turretState(t);
          if (state === 'neutral') continue;
          const [x, y] = project(t.group.position, 3.1);
          drawGlyph(g, state === 'bonus' ? 'up' : 'down', x - 14, y - 14 - (state === 'bonus' ? bob : -bob), 2.5, state === 'bonus' ? TONES.good : '#ffa24d');
        }
      }

      // Corona sobre la torreta que más daño hizo en este reino
      if (leader && !leader.removed && !(arrows > 0 || hold)) {
        const [x, y] = project(leader.group.position, 1.9);
        drawGlyph(g, 'crown', x - 11, y - 14, 2, TONES.gold);
      }

      for (let i = waves.length - 1; i >= 0; i--) {
        const w = waves[i];
        w.t += dt / 0.6;
        if (w.t >= 1) {
          waves.splice(i, 1);
          continue;
        }
        const r = 0.6 + w.t * 3.4;
        const s = Math.round(9 * (1 - w.t)) + 2;
        for (let k = 0; k < 28; k++) {
          const a = (k / 28) * Math.PI * 2;
          const [x, y] = project({ x: w.pos.x + Math.cos(a) * r, z: w.pos.z + Math.sin(a) * r }, 0.35);
          cube(x - s / 2, y - s / 2, s, TONES.threat);
        }
      }

      for (let i = orbs.length - 1; i >= 0; i--) {
        const o = orbs[i];
        o.t += dt / FLY;
        if (o.t >= 1) {
          orbs.splice(i, 1);
          o.onArrive?.();
          continue;
        }
        for (let k = 2; k >= 0; k--) {
          const p = Math.max(0, o.t - k * 0.045);
          const q = p * p * (3 - 2 * p);
          const x = o.x + (o.tx - o.x) * q;
          const y = o.y + (o.ty - o.y) * q - Math.sin(p * Math.PI) * 70;
          cube(Math.round(x) - 5, Math.round(y) - 5, 10 - k * 3, TONES[o.realm]);
        }
      }
      for (let i = cubes.length - 1; i >= 0; i--) {
        const c = cubes[i];
        c.t += dt;
        if (c.t > 0.8) {
          cubes.splice(i, 1);
          continue;
        }
        const s = c.s * (1 - c.t / 0.9);
        cube(Math.round(c.x + c.vx * c.t), Math.round(c.y + c.vy * c.t + 260 * c.t * c.t), s, c.hex);
      }
      g.textAlign = 'center';
      g.lineJoin = 'miter';
      for (let i = texts.length - 1; i >= 0; i--) {
        const t = texts[i];
        t.t += dt;
        if (t.t > 1.3) {
          texts.splice(i, 1);
          continue;
        }
        const pop = t.t < 0.12 ? 1.5 - t.t * 4 : 1;
        g.font = `${Math.round(46 * pop)}px "Jersey 15", Inter, sans-serif`;
        g.globalAlpha = Math.min(1, (1.3 - t.t) * 2.5);
        g.lineWidth = 8;
        g.strokeStyle = '#0b0a12';
        g.strokeText(t.text, t.x, t.y - t.t * 40);
        g.fillStyle = '#ff7f81';
        g.fillText(t.text, t.x, t.y - t.t * 40);
        g.globalAlpha = 1;
      }
    },
  };
}
