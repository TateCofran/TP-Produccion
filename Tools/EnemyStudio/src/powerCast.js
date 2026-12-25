// Reproduce una habilidad completa: animación del enemigo, efecto y estado que deja. La usan la vista individual y el tablero.
import * as THREE from 'three';
import { POWERS, clipTime, powerClip, travelled } from './powers.js';

/**
 * @param actor { group, clips, mixer }
 * @param fx { group, animations } del efecto de esta habilidad
 * @param treadmill true: el enemigo no se mueve y el efecto se corre hacia atrás (vista individual)
 * @param onHit (i, radio) en cada golpe
 */
export function createCast({ id, actor, fx, parent, treadmill = false, onHit }) {
  const power = POWERS[id];
  const clip = actor.clips.find((c) => c.name === powerClip(power));
  const total = clip.duration + (power.hold?.for ?? 0);
  const [play, loop, end] = ['Play', 'Loop', 'End'].map((n) => fx.animations.find((c) => c.name === n));
  const keep = loop ? power.keep : 0;
  const length = play.duration + keep + (end?.duration ?? 0);
  const mixer = new THREE.AnimationMixer(fx.group);
  const start = actor.group.position.clone();
  let t = 0;
  let hits = 0;
  let now = null;
  let action = null;

  fx.group.position.copy(start);
  fx.group.rotation.y = actor.group.rotation.y;
  parent.add(fx.group);
  actor.mixer.stopAllAction();
  const body = actor.mixer.clipAction(clip);
  body.setLoop(THREE.LoopOnce);
  body.clampWhenFinished = true;
  body.reset().play();
  actor.action = body;

  const pose = (which, time) => {
    if (now !== which) {
      mixer.stopAllAction();
      now = which;
      action = mixer.clipAction(which).reset().play();
    }
    action.time = which === loop ? time % which.duration : Math.min(which.duration - 0.001, time);
    mixer.update(0);
  };
  const cast = {
    power,
    /** La animación del enemigo sigue en curso. */
    busy: true,
    done: false,
    get moved() { return travelled(power, t); },
    get hidden() { return Boolean(power.hold?.hidden && cast.busy && t > power.hold.at + 0.03 && t < power.hold.at + power.hold.for); },
    update(dt) {
      if (cast.done) return;
      t += dt;
      if (cast.busy) {
        body.time = Math.min(clip.duration - 0.001, clipTime(power, t));
        if (t >= total) cast.busy = false;
      }
      while (hits < power.hits.length && t >= power.hits[hits][0]) {
        onHit?.(hits, power.hits[hits][1]);
        hits++;
      }
      if (treadmill) fx.group.position.z = start.z - cast.moved;
      if (t < play.duration) pose(play, t);
      else if (t < play.duration + keep) {
        pose(loop, t - play.duration);
        if (!power.hold) { fx.group.position.copy(actor.group.position); fx.group.rotation.y = actor.group.rotation.y; } // lo lleva puesto
      } else if (t < length) pose(end, t - play.duration - keep);
      else cast.stop();
    },
    stop() {
      if (cast.done) return;
      cast.done = true;
      mixer.stopAllAction();
      parent.remove(fx.group);
    },
  };
  cast.update(0);
  return cast;
}
