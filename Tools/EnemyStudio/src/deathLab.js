// Vista "Muertes": un enemigo, un ataque y cómo se deshace. Compara con el juego de hoy o muestra los diez ataques a la vez.
import * as THREE from 'three';
import { MODELS } from './models/registry.js';
import { DEATHS, createDeath } from './deathFx.js';

const CELL = 2;
const GROUND = 0.375;
const WALK = 0.7; // segundos caminando antes del golpe
const REST = 0.7; // segundos vacío antes de repetir
const STORE = 'voxelStudio.deathLab';
const KINDS = Object.keys(DEATHS);
const ENEMIES = MODELS.filter((m) => m.category === 'Enemies');
const entry = (id) => MODELS.find((m) => m.id === id);
const pause = () => new Promise((done) => setTimeout(done));

export function createDeathLab({ scene, camera, controls, canvas, disposeObject }) {
  const stage = new THREE.Group();
  stage.visible = false;
  scene.add(stage);
  const board = new THREE.Group();
  stage.add(board);
  const tags = document.createElement('div');
  tags.id = 'deaths-tags';
  tags.className = 'hidden';
  document.body.appendChild(tags);

  const state = { enemy: 'GoblinMinion', kind: 'fire', view: 'one', speed: 1, ...read() };
  let paused = false;
  let job = 0;
  let slots = []; // { kind, today, at, enemy, turret, impact, death, phase, t, tag }
  let built = '';

  function read() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE)) ?? {};
      return { ...(entry(s.enemy)?.category === 'Enemies' && { enemy: s.enemy }), ...(DEATHS[s.kind] && { kind: s.kind }), ...(['one', 'compare', 'all'].includes(s.view) && { view: s.view }) };
    } catch {
      return {}; // guardado ilegible: arranca de cero
    }
  }

  // --- Armado -------------------------------------------------------------
  function model(id, at, parent = board) {
    const { group, animations } = entry(id).build();
    group.position.copy(at);
    parent.add(group);
    return { group, clips: animations, mixer: new THREE.AnimationMixer(group) };
  }

  function clear() {
    for (const s of slots) {
      s.death?.dispose();
      s.impact?.mixer.stopAllAction();
    }
    slots = [];
    tags.replaceChildren();
    for (const child of [...board.children]) {
      board.remove(child);
      disposeObject(child);
    }
  }

  function ground(cols, rows, x0, z0, road) {
    for (let x = 0; x < cols; x++) for (let z = 0; z < rows; z++) model(road(x, z) ? 'CellPathBasic_Full' : 'CellGrass_Full', new THREE.Vector3(x0 + x * CELL, 0, z0 + z * CELL));
  }

  /** El enemigo camina hacia la cámara y la torreta le tira desde la izquierda. */
  function addSlot(kind, at, today) {
    const look = DEATHS[kind];
    const enemy = model(state.enemy, at);
    const turret = model(look.turret, at.clone().add(new THREE.Vector3(-CELL, 0, 0)));
    turret.group.rotation.y = Math.PI / 2;
    const idle = turret.clips.find((c) => c.name === 'Idle');
    if (idle) turret.mixer.clipAction(idle).play();
    const impact = model(look.impact, at);
    impact.group.visible = false;
    const tag = document.createElement('span');
    tag.textContent = today ? 'Como está hoy' : state.view === 'all' ? look.name : `Propuesta: ${look.title.toLowerCase()}`;
    tags.appendChild(tag);
    const box = new THREE.Box3().setFromObject(enemy.group);
    enemy.height = box.max.y - at.y;
    const slot = { kind, today, at, enemy, turret, impact, tag, death: null, phase: '', t: 0, height: enemy.height };
    slots.push(slot);
    revive(slot);
  }

  async function rebuild() {
    const key = `${state.enemy}|${state.view}|${state.view === 'all' ? '' : state.kind}`;
    if (key === built) return replay();
    built = key;
    const mine = ++job;
    clear();
    if (state.view === 'all') {
      // Cada columna: torreta y camino. Dos filas de cinco
      ground(10, 6, -9, -6, (x) => x % 2 === 1);
      for (const [i, kind] of KINDS.entries()) {
        await pause();
        if (mine !== job) return;
        addSlot(kind, new THREE.Vector3(-7 + (i % 5) * 4, GROUND, i < 5 ? -3 : 2), false);
      }
      replay();
    } else {
      const two = state.view === 'compare';
      ground(5, 6, two ? -5 : -4, -6, (x) => (two ? x === 1 || x === 4 : x === 2));
      if (two) addSlot(state.kind, new THREE.Vector3(-3, GROUND, 0), true);
      addSlot(state.kind, new THREE.Vector3(two ? 3 : 0, GROUND, 0), false);
    }
    frame();
  }

  function frame() {
    const tall = Math.max(1.4, ...slots.map((s) => s.height));
    const [span, target] = state.view === 'all' ? [15.5, 0.4] : state.view === 'compare' ? [6.4 + tall * 1.6, tall * 0.5] : [4.6 + tall * 1.9, tall * 0.5];
    const far = Math.max(1, 1.5 / camera.aspect);
    // Corrido hacia la derecha, para que el panel no tape al enemigo
    const x = -span * (state.view === 'all' ? 0.08 : 0.1);
    camera.position.set(x + (state.view === 'one' ? span * 0.22 : 0), GROUND + target + span * (state.view === 'all' ? 0.95 : 0.5) * far, span * (state.view === 'all' ? 0.9 : 0.86) * far);
    controls.target.set(x, GROUND + target, 0);
    controls.update();
  }

  // --- Reproducción -----------------------------------------------------------
  function revive(slot) {
    slot.death?.dispose();
    slot.death = null;
    slot.phase = 'walk';
    slot.t = 0;
    slot.impact.group.visible = false;
    const { group, clips, mixer } = slot.enemy;
    group.visible = true;
    group.position.copy(slot.at);
    mixer.stopAllAction();
    const walk = clips.find((c) => c.name === 'Walk') ?? clips.find((c) => c.name === 'Idle');
    mixer.clipAction(walk).reset().setLoop(THREE.LoopRepeat).play();
    slot.tag.classList.remove('gain');
  }

  function kill(slot) {
    slot.phase = 'die';
    slot.t = 0;
    const { impact, enemy, turret, at } = slot;
    impact.group.visible = true;
    impact.group.position.copy(at);
    if (!/Mortar|Rift/.test(DEATHS[slot.kind].impact)) impact.group.position.y += Math.min(1.1, slot.height * 0.5);
    impact.group.rotation.y = Math.PI / 2;
    impact.mixer.stopAllAction();
    const play = impact.clips[0];
    const action = impact.mixer.clipAction(play).reset().setLoop(THREE.LoopOnce);
    action.play();
    slot.impactEnd = play.duration;
    const shot = turret.clips.find((c) => /Shoot|Attack|Fire|Cast/.test(c.name));
    if (shot) turret.mixer.clipAction(shot).reset().setLoop(THREE.LoopOnce).play();
    if (slot.today) {
      // Como en Unity: la animación entera y después se apaga el objeto
      const clip = enemy.clips.find((c) => c.name === 'Death');
      enemy.mixer.stopAllAction();
      const a = enemy.mixer.clipAction(clip).reset().setLoop(THREE.LoopOnce);
      a.clampWhenFinished = true;
      a.play();
      slot.end = clip.duration;
    } else slot.death = createDeath({ actor: enemy, kind: slot.kind, parent: board, from: turret.group.position });
  }

  function replay() {
    slots.forEach(revive);
  }

  function advance(slot, dt) {
    slot.t += dt;
    slot.turret.mixer.update(dt);
    if (slot.phase === 'walk') {
      slot.enemy.mixer.update(dt);
      if (slot.t >= WALK) kill(slot);
      return;
    }
    if (slot.impact.group.visible) {
      if (slot.t < slot.impactEnd) slot.impact.mixer.update(dt);
      else slot.impact.group.visible = false;
    }
    if (slot.phase === 'rest') return;
    let done;
    if (slot.today) {
      slot.enemy.mixer.update(dt);
      done = slot.t >= slot.end;
      if (done) slot.enemy.group.visible = false;
    } else {
      slot.death.update(dt);
      done = slot.death.done;
    }
    if (done) {
      slot.phase = 'rest';
      slot.t = 0;
    }
  }

  function moveTags() {
    const rect = canvas.getBoundingClientRect();
    const v = new THREE.Vector3();
    for (const s of slots) {
      v.copy(s.at);
      v.y += s.height + 0.45;
      v.project(camera);
      s.tag.style.transform = `translate(${Math.round(rect.left + (v.x + 1) * 0.5 * rect.width - s.tag.offsetWidth / 2)}px, ${Math.round(rect.top + (1 - v.y) * 0.5 * rect.height - s.tag.offsetHeight)}px)`;
    }
  }

  // --- Panel --------------------------------------------------------------
  const panel = document.createElement('aside');
  panel.id = 'deaths-lab';
  panel.className = 'hidden';
  const button = (attrs, text) => `<button type="button" ${attrs}>${text}</button>`;
  const groups = [...new Set(ENEMIES.map((m) => m.group))];
  panel.innerHTML = `
    <h2>Muertes</h2>
    <div class="sl-list">${button('data-view="one"', 'De cerca')}${button('data-view="compare"', 'Comparar con hoy')}${button('data-view="all"', 'Los diez ataques a la vez')}</div>
    <h3>Enemigo</h3>
    <select aria-label="Enemigo">${groups.map((g) => `<optgroup label="${g}">${ENEMIES.filter((m) => m.group === g).map((m) => `<option value="${m.id}">${m.label}</option>`).join('')}</optgroup>`).join('')}</select>
    <h3>Lo mata</h3>
    <div class="sl-two">${KINDS.map((k) => button(`data-kind="${k}"`, `<i style="background:${DEATHS[k].color}"></i>${DEATHS[k].name}`)).join('')}</div>
    <p class="dl-what"></p>
    <h3>Velocidad</h3>
    <div class="sl-two">${button('data-speed="1"', 'Normal')}${button('data-speed="0.25"', 'Lenta')}</div>
    <h3>Reproducción</h3>
    <div class="sl-two">${button('data-do="again"', 'Matar de nuevo')}${button('data-do="pause"', 'Pausa')}</div>`;
  document.body.appendChild(panel);
  const select = panel.querySelector('select');
  const what = panel.querySelector('.dl-what');

  function refresh() {
    const mark = (sel, on) => panel.querySelectorAll(sel).forEach((b) => {
      b.classList.toggle('active', on(b.dataset));
      b.setAttribute('aria-pressed', on(b.dataset));
    });
    mark('[data-view]', (d) => d.view === state.view);
    mark('[data-kind]', (d) => state.view !== 'all' && d.kind === state.kind);
    mark('[data-speed]', (d) => Number(d.speed) === state.speed);
    mark('[data-do="pause"]', () => paused);
    select.value = state.enemy;
    const look = DEATHS[state.kind];
    what.innerHTML = state.view === 'all' ? 'Elegí un ataque para verlo de cerca.' : `<b>${look.title}.</b> ${look.text}`;
    localStorage.setItem(STORE, JSON.stringify({ enemy: state.enemy, kind: state.kind, view: state.view }));
  }

  panel.addEventListener('click', (ev) => {
    const d = ev.target.closest('button')?.dataset;
    if (!d) return;
    if (d.do === 'pause') paused = !paused;
    else paused = false;
    if (d.view) state.view = d.view;
    if (d.kind) {
      state.kind = d.kind;
      if (state.view === 'all') state.view = 'one';
    }
    if (d.speed) state.speed = Number(d.speed);
    else if (d.do !== 'pause') rebuild();
    refresh();
  });
  select.addEventListener('change', () => {
    state.enemy = select.value;
    rebuild();
    refresh();
  });

  function step(dt) {
    for (const s of slots) advance(s, dt);
    // Repiten todos juntos, cuando terminó el último
    if (slots.length && slots.every((s) => s.phase === 'rest' && s.t >= REST)) replay();
  }

  return {
    state,
    enter() {
      stage.visible = true;
      panel.classList.remove('hidden');
      tags.classList.remove('hidden');
      refresh();
      rebuild();
      if (slots.length) frame();
    },
    exit() {
      stage.visible = false;
      panel.classList.add('hidden');
      tags.classList.add('hidden');
      job++;
      if (slots.length < (state.view === 'all' ? KINDS.length : 1)) built = ''; // quedó a medio armar
    },
    update(dt) {
      if (!paused) step(dt * state.speed);
      moveTags();
    },
    /** Para probar: arma una combinación, la frena y la lleva hasta el segundo pedido desde el golpe. */
    async show(options, seconds) {
      Object.assign(state, options);
      paused = true;
      await rebuild();
      refresh();
      replay();
      for (let t = 0; t < WALK + seconds; t += 1 / 60) step(1 / 60);
      return slots.map((s) => ({ kind: s.kind, phase: s.phase, live: s.death?.live, seconds: s.death?.seconds, ...s.death?.info }));
    },
    get slots() { return slots; },
  };
}
