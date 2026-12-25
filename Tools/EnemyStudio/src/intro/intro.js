// Vista "Intro": la película del comienzo del juego. film(t) arma el cuadro completo de cualquier segundo.
// Los textos de la película van en inglés, como en el juego.
import * as THREE from 'three';
import { drawLogo } from '../voxelUi.js';
import { realmGround, setZoneGround, zoneGround } from '../models/realmGround.js';
import { BREAK, OPEN, TOUCH, createHeartSet } from './heartSet.js';
import { RISES, createChasmSet } from './chasmSet.js';
import { SWITCH, createLandSet } from './landSet.js';
import { clamp, during, keyed, ramp, rnd } from './stagecraft.js';

export const LENGTH = 45;
const SHOTS = [
  { at: 0, name: 'Un solo mundo', text: 'Cada reino trae su esencia al núcleo que los une.' },
  { at: 8.2, name: 'El rey', text: 'Los constructores paran: su guardián viene por el cristal.' },
  { at: 16, name: 'La grieta', text: 'Quiere los dos reinos. El núcleo se raja y lo parte con el mundo.' },
  { at: 23, name: 'Los que salen', text: 'De la grieta salen la niebla y los jefes de las cinco zonas.' },
  { at: 31, name: 'Camino y torretas', text: 'Los reinos quedan encimados: en uno se arma el camino y en el otro, las torretas.' },
  { at: 39, name: 'Resistir', text: 'El camino se pierde en la niebla. Título.' },
];
const CAPTIONS = [
  [1.3, 7.3, 'Two realms. One heart.'],
  [11.7, 15.8, 'Its guardian wanted both.'],
  [25, 29.7, 'From the crack, they came.'],
  [32.6, 35.1, 'Build the road.'],
  [35.8, 38.7, 'Raise the turrets.'],
  [41.9, LENGTH - 0.2, 'Hold the core.'],
];
/** Cada corte: desde qué segundo, y claves de posición, punto de mira y lente. */
const CUTS = [
  { at: 0, pos: [[0, [1.6, 3.5, 7.6]], [4.4, [5.2, 5, 12.5]]], look: [[0, [0, 2.7, 0]], [4.4, [0, 1.7, 1]]], fov: 42 },
  { at: 4.4, pos: [[4.4, [1.5, 11.5, 18.5]], [8.2, [0.5, 9.4, 16.5]]], look: [[4.4, [0.3, 0.4, 2.5]], [8.2, [0.2, 0.9, 2]]], fov: 46 },
  { at: 8.2, pos: [[8.2, [-3.7, 1.7, 6.9]], [11.2, [-3, 1.5, 6.5]]], look: [[8.2, [0.5, 1.7, 0]], [11.2, [0.6, 3.2, -2]]], fov: 46 },
  { at: 11.2, pos: [[11.2, [7.4, 3.6, 6.6]], [16, [6.6, 4.1, 4.9]]], look: [[11.2, [0.6, 3, -3.6]], [16, [0, 3.9, -1.4]]], fov: 48 },
  { at: 16, pos: [[16, [5.2, 4.7, 3.4]], [BREAK, [4, 4.9, 2.7]]], look: [[16, [0, 4, -1.3]], [BREAK, [0, 4.1, -1.3]]], fov: 44 },
  { at: BREAK, pos: [[BREAK, [0.6, 5, 10.5]], [OPEN[0], [0.4, 6, 12.5]]], look: [[BREAK, [0, 3, 0]], [OPEN[0], [0, 2.4, 0]]], fov: 44 },
  { at: OPEN[0], pos: [[OPEN[0], [0, 12.5, 17.5]], [23, [0, 15.5, 19]]], look: [[OPEN[0], [0, 0.6, 0]], [23, [0, -0.6, -0.5]]], fov: 46 },
  { at: 23, pos: [[23, [0, 7.5, 16]], [25.4, [0, 1.9, 18.4]], [31, [0, 2.3, 17]]], look: [[23, [0, -1.4, 0]], [25.4, [0, 2.7, 0]], [31, [0, 3.5, 0]]], fov: 45 },
  { at: 31, pos: [[31, [-4.6, 7.4, -9.5]], [35, [-3.4, 10.5, -9.5]]], look: [[31, [0, 1.4, 1.5]], [35, [0, 0.4, 9]]], fov: 45 },
  { at: 35, pos: [[35, [7.6, 6.4, 0.4]], [39, [6.6, 5.6, 2.4]]], look: [[35, [0, 0.8, 7.5]], [39, [0, 1, 14]]], fov: 46 },
  { at: 39, pos: [[39, [6.6, 5.6, 2.4]], [44, [0, 33, -21]]], look: [[39, [0, 1, 14]], [44, [0, 0, 7]]], fov: 46 },
];
/** Luz por tramo: fondo, cielo, piso, fuerza, sol, fuerza, contraluz, fuerza. */
const LIGHTS = [
  { t: 0, sky: '#26304a', hemi: ['#e6ecff', '#3a3050', 0.95], sun: ['#fff0d8', 2.1], rim: ['#a07cff', 0.8] },
  { t: 8.6, sky: '#26304a', hemi: ['#e6ecff', '#3a3050', 0.95], sun: ['#fff0d8', 2.1], rim: ['#a07cff', 0.8] },
  { t: 11, sky: '#1d1c38', hemi: ['#b9b4ea', '#2a2244', 0.8], sun: ['#f0dcff', 1.6], rim: ['#ffd98a', 1.9] },
  { t: 17, sky: '#15122c', hemi: ['#a8a2e0', '#221a3c', 0.7], sun: ['#e4d2ff', 1.4], rim: ['#ffd98a', 1.7] },
  { t: 19.6, sky: '#1b0f33', hemi: ['#c6b2f4', '#3a1a58', 0.75], sun: ['#e6d0ff', 1.35], rim: ['#d05cff', 1.5] },
  { t: 22.99, sky: '#170b2c', hemi: ['#b9a2ea', '#3a1a58', 0.65], sun: ['#dcc4ff', 1.1], rim: ['#d05cff', 1.5] },
  { t: 23, sky: '#241a3e', hemi: ['#8c7ec4', '#3a1a58', 0.34], sun: ['#b7a2f0', 0.22], rim: ['#b48cff', 1.6] },
  { t: 30.9, sky: '#241a3e', hemi: ['#8c7ec4', '#3a1a58', 0.34], sun: ['#b7a2f0', 0.22], rim: ['#b48cff', 1.6] },
  { t: 31, sky: '#1c2734', hemi: ['#d4e2f4', '#2f3545', 0.5], sun: ['#ffeccc', 1.0], rim: ['#7aa8ff', 0.8] },
  { t: 33, sky: '#1f2b38', hemi: ['#e4eeff', '#2f3545', 0.9], sun: ['#fff5e4', 2.0], rim: ['#7aa8ff', 0.8] },
  { t: SWITCH, sky: '#1f2b38', hemi: ['#e4eeff', '#2f3545', 0.9], sun: ['#fff5e4', 2.0], rim: ['#7aa8ff', 0.8] },
  { t: SWITCH + 0.8, sky: '#1d1428', hemi: ['#dccbf0', '#38204a', 0.85], sun: ['#e6cfff', 1.9], rim: ['#ff6a90', 1.1] },
  { t: LENGTH, sky: '#1d1428', hemi: ['#dccbf0', '#38204a', 0.75], sun: ['#e6cfff', 1.6], rim: ['#ff6a90', 1.1] },
];
const QUAKES = [[TOUCH + 0.6, BREAK, 0.025], [BREAK, BREAK + 0.7, 0.16], [OPEN[0], OPEN[1] + 0.3, 0.11], ...RISES.map((r) => [r.at + 0.3, r.at + 1, r.tall * 0.014]), [33.4, 33.65, 0.07], [34.3, 34.55, 0.05]];

const fmt = (t) => `0:${String(Math.floor(t)).padStart(2, '0')}.${Math.floor((t % 1) * 10)}`;

export function createIntro({ scene, camera, controls, renderer, lights }) {
  const stage = new THREE.Group();
  stage.visible = false;
  scene.add(stage);
  const background = new THREE.Color();
  const fog = new THREE.Fog(0x000000, 30, 70);
  const [a, b] = [new THREE.Color(), new THREE.Color()];
  // Cielo: el color del fondo en el horizonte, más oscuro arriba, con estrellas cuadradas
  const sky = new THREE.Mesh(new THREE.SphereGeometry(110, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uLow: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vDir; uniform vec3 uLow;
      void main() {
        vec3 d = normalize(vDir);
        float up = smoothstep(0.02, 0.6, d.y);
        vec2 at = vec2(atan(d.x, d.z) * 46.0, d.y * 60.0);
        vec2 cell = floor(at);
        float r = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        vec2 in4 = abs(fract(at) - 0.5);
        float star = step(0.975, r) * step(max(in4.x, in4.y), 0.09 + 0.1 * fract(r * 91.0)) * smoothstep(0.05, 0.3, d.y);
        gl_FragColor = vec4(uLow * (1.0 - 0.6 * up) + star * vec3(0.5, 0.45, 0.65), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  stage.add(sky);
  let sets = null;
  let saved = null;
  let t = 0;
  let playing = true;
  let speed = 1;
  let free = false;

  // --- Película: textos, franjas y fundidos ---
  const film = document.createElement('div');
  film.id = 'intro-film';
  film.className = 'hidden';
  film.lang = 'en';
  film.innerHTML = '<div class="if-veil"></div><i class="if-bar"></i><i class="if-bar low"></i><canvas class="if-logo" role="img" aria-label="Shadow Realms"></canvas><p class="if-line"></p>';
  document.body.appendChild(film);
  const [veil, logo, line] = ['.if-veil', '.if-logo', '.if-line'].map((s) => film.querySelector(s));
  drawLogo(logo);

  // --- Controles ---
  const bar = document.createElement('section');
  bar.id = 'intro-bar';
  bar.className = 'hidden';
  bar.setAttribute('aria-label', 'Controles de la intro');
  bar.innerHTML = `
    <div class="ib-row">
      <button type="button" data-act="play" class="ib-play"></button>
      <button type="button" data-act="restart">Desde el principio</button>
      <span class="ib-time"></span>
      <label>Velocidad <select><option value="0.25">0,25</option><option value="0.5">0,5</option><option value="1" selected>1</option><option value="2">2</option></select></label>
      <button type="button" data-act="free" aria-pressed="false" title="Suelta la cámara para mirar la escena desde cualquier lado">Cámara libre</button>
      <span class="ib-note"></span>
    </div>
    <input class="ib-scrub" type="range" min="0" max="${LENGTH}" step="0.01" value="0" aria-label="Segundo de la intro" />
    <div class="ib-shots">${SHOTS.map((s, i) => `<button type="button" data-shot="${i}" style="flex:${(SHOTS[i + 1]?.at ?? LENGTH) - s.at} 1 0">${s.name}</button>`).join('')}</div>`;
  document.body.appendChild(bar);
  const [playBtn, timeEl, scrub, note, freeBtn] = ['.ib-play', '.ib-time', '.ib-scrub', '.ib-note', '[data-act="free"]'].map((s) => bar.querySelector(s));
  const shotBtns = [...bar.querySelectorAll('[data-shot]')];
  const shotAt = (time) => SHOTS.reduce((n, s, i) => (time >= s.at ? i : n), 0);
  const seek = (time) => { t = clamp(time, 0, LENGTH); };
  const togglePlay = () => { if (!playing && t >= LENGTH) t = 0; playing = !playing; };
  const setFree = (on) => {
    free = on;
    controls.enabled = on;
    freeBtn.classList.toggle('active', on);
    freeBtn.setAttribute('aria-pressed', on);
  };
  bar.addEventListener('click', (ev) => {
    const d = ev.target.closest('button')?.dataset;
    if (!d) return;
    if (d.shot) seek(SHOTS[d.shot].at + 0.001);
    else if (d.act === 'play') togglePlay();
    else if (d.act === 'restart') { t = 0; playing = true; } else if (d.act === 'free') setFree(!free);
  });
  scrub.addEventListener('input', () => { playing = false; seek(+scrub.value); });
  bar.querySelector('select').addEventListener('change', (ev) => { speed = +ev.target.value; });

  // --- Un cuadro ---
  function light(time) {
    let i = 0;
    while (i < LIGHTS.length - 2 && LIGHTS[i + 1].t <= time) i++;
    const [p, n] = [LIGHTS[i], LIGHTS[i + 1]];
    const f = ramp(time, p.t, n.t);
    const mix = (out, x, y) => out.copy(a.set(x)).lerp(b.set(y), f);
    const { hemiLight, sunLight, rimLight } = lights;
    mix(background, p.sky, n.sky);
    mix(hemiLight.color, p.hemi[0], n.hemi[0]);
    mix(hemiLight.groundColor, p.hemi[1], n.hemi[1]);
    hemiLight.intensity = THREE.MathUtils.lerp(p.hemi[2], n.hemi[2], f);
    mix(sunLight.color, p.sun[0], n.sun[0]);
    sunLight.intensity = THREE.MathUtils.lerp(p.sun[1], n.sun[1], f);
    mix(rimLight.color, p.rim[0], n.rim[0]);
    rimLight.intensity = THREE.MathUtils.lerp(p.rim[1], n.rim[1], f);
    if (time >= 23 && time < 31) {
      const { power, boss } = sets.chasm.flashAt(time);
      background.lerp(boss.color, power * 0.2);
      rimLight.color.lerp(boss.color, power);
      rimLight.intensity += power * 3;
    }
    fog.color.copy(background);
    const wide = ramp(time, 39, 44);
    const opened = ramp(time, BREAK, OPEN[0]) * (time < 23); // más lejos, para ver caer al rey
    fog.near = (time < 23 ? 19 + opened * 7 : 26) + wide * 40;
    fog.far = (time < 23 ? 36 + opened * 14 : 52) + wide * 60;
    sky.material.uniforms.uLow.value.copy(background);
    sky.position.copy(camera.position);
  }
  function shoot(time) {
    const cut = CUTS.reduce((c, n) => (time >= n.at ? n : c), CUTS[0]);
    camera.position.set(...keyed(time, cut.pos));
    controls.target.set(...keyed(time, cut.look));
    // En pantallas angostas abre la lente para no perder los costados
    const fov = clamp(cut.fov * Math.max(1, 1.6 / camera.aspect), 30, 80);
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    const power = QUAKES.reduce((sum, [from, to, p]) => sum + (time > from && time < to ? p * (1 - (time - from) / (to - from) * 0.8) : 0), 0);
    if (power) {
      const k = Math.floor(time * 30);
      const shake = [0, 1, 2].map((n) => (rnd(k, n) - 0.5) * 2 * power);
      camera.position.x += shake[0];
      camera.position.y += shake[1];
      controls.target.x += shake[2] * 0.6;
    }
    camera.lookAt(controls.target);
  }
  function overlay(time) {
    const cap = CAPTIONS.find(([from, to]) => time >= from && time <= to);
    line.style.opacity = cap ? during(time, cap[0], cap[1], 0.5) : 0;
    if (cap && line.textContent !== cap[2]) line.textContent = cap[2];
    const title = ramp(time, 40.9, 41.7);
    logo.style.opacity = title;
    film.classList.toggle('titled', title > 0);
    const fades = [ // [fuerza, color]
      [1 - ramp(time, 0, 0.9), '#07060d'],
      [0.85 * (time >= BREAK ? 1 - ramp(time, BREAK, BREAK + 0.45) : 0), '#f4e6ff'],
      [time < 23 ? ramp(time, 22.6, 23) : 1 - ramp(time, 23, 23.5), '#0b0716'],
      [time < 31 ? ramp(time, 30.3, 31) : 1 - ramp(time, 31, 31.6), '#1a1530'],
    ];
    const top = fades.reduce((m, f) => (f[0] > m[0] ? f : m));
    veil.style.opacity = top[0];
    veil.style.background = top[1];
  }
  function draw() {
    const set = t < 23 ? 'heart' : t < 31 ? 'chasm' : 'land';
    for (const [name, s] of Object.entries(sets)) s.root.visible = name === set;
    realmGround.uTime.value = t;
    if (!free) shoot(t);
    light(t); // después de la cámara: el cielo la sigue
    sets[set].seek(t, background);
    overlay(t);
    scrub.value = t;
    timeEl.textContent = `${fmt(t)} / ${fmt(LENGTH)}`;
    playBtn.textContent = playing ? 'Pausar' : t >= LENGTH ? 'Ver de nuevo' : 'Reproducir';
    const now = shotAt(t);
    note.textContent = SHOTS[now].text;
    shotBtns.forEach((el, i) => el.classList.toggle('active', i === now));
  }
  function build() {
    sets = { heart: createHeartSet(), chasm: createChasmSet(), land: createLandSet() };
    for (const s of Object.values(sets)) stage.add(s.root);
    // Compila los materiales de cada escena antes de empezar, así los cortes no se traban
    for (const name of Object.keys(sets)) {
      for (const [n, s] of Object.entries(sets)) s.root.visible = n === name;
      renderer.compile(scene, camera);
    }
  }

  return {
    enter() {
      if (saved) return;
      const { hemiLight, sunLight, rimLight } = lights;
      const cam = sunLight.shadow.camera;
      saved = {
        hemi: [hemiLight.color.clone(), hemiLight.groundColor.clone(), hemiLight.intensity], sun: [sunLight.color.clone(), sunLight.intensity, sunLight.position.clone()],
        rim: [rimLight.color.clone(), rimLight.intensity], background: scene.background, fog: scene.fog, fov: camera.fov, span: cam.right,
      };
      sunLight.position.set(-9, 22, 13);
      [cam.left, cam.right, cam.top, cam.bottom] = [-26, 26, 26, -26];
      cam.updateProjectionMatrix();
      scene.background = background;
      scene.fog = fog;
      setZoneGround(0, null);
      setZoneGround(1, null);
      zoneGround.uWave.value.set(0, 0, 0);
      zoneGround.uWaveGlow.value.setRGB(0, 0, 0);
      realmGround.uOrigin.value.set(0, 0);
      stage.visible = true;
      film.classList.remove('hidden');
      bar.classList.remove('hidden');
      if (!sets) build();
      setFree(false);
      t = 0;
      playing = true;
      draw();
    },
    exit() {
      if (!saved) return;
      stage.visible = false;
      film.classList.add('hidden');
      bar.classList.add('hidden');
      const { hemiLight, sunLight, rimLight } = lights;
      hemiLight.color.copy(saved.hemi[0]);
      hemiLight.groundColor.copy(saved.hemi[1]);
      hemiLight.intensity = saved.hemi[2];
      sunLight.color.copy(saved.sun[0]);
      sunLight.intensity = saved.sun[1];
      sunLight.position.copy(saved.sun[2]);
      rimLight.color.copy(saved.rim[0]);
      rimLight.intensity = saved.rim[1];
      const cam = sunLight.shadow.camera;
      [cam.left, cam.right, cam.top, cam.bottom] = [-saved.span, saved.span, saved.span, -saved.span];
      cam.updateProjectionMatrix();
      camera.fov = saved.fov;
      camera.updateProjectionMatrix();
      scene.background = saved.background;
      scene.fog = saved.fog;
      controls.enabled = true;
      saved = null;
    },
    update(dt) {
      if (playing) {
        t = Math.min(LENGTH, t + dt * speed);
        if (t >= LENGTH) playing = false;
      }
      draw();
    },
    handleKeyDown(ev) {
      if (ev.target.closest?.('button') && (ev.key === ' ' || ev.key === 'Enter')) return;
      const now = shotAt(t);
      if (ev.key === ' ') togglePlay();
      else if (ev.key === 'ArrowRight') seek(SHOTS[now + 1]?.at ?? LENGTH);
      else if (ev.key === 'ArrowLeft') seek(t - SHOTS[now].at > 1 || !now ? SHOTS[now].at : SHOTS[now - 1].at);
      else return;
      ev.preventDefault();
    },
    /** Para probar desde la consola: salta a un segundo y se queda quieta. Con `pos` y `look`, mira desde ahí. */
    show(time, pos, look) {
      playing = false;
      seek(time);
      setFree(Boolean(pos));
      if (pos) {
        camera.position.set(...pos);
        controls.target.set(...look);
        camera.lookAt(controls.target);
      }
      draw();
      renderer.render(scene, camera);
    },
    get time() { return t; },
    get sets() { return sets; },
  };
}
