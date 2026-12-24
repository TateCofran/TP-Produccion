// Piezas compartidas de la UI del juego: íconos, tiles y miniaturas de los modelos voxel reales.
import * as THREE from 'three';
import { MODELS } from './models/registry.js';
import { essenceCube, isoTile, pixelIcon } from './voxelUi.js';

export const icon = pixelIcon;
export const essenceIcon = essenceCube;

/** Dibujo isométrico del TileLayout real: mismo recorrido, mismos materiales. */
export const tileArt = (tile) => `<img class="ui-thumb" src="${isoTile(tile)}" alt="${tile.name}" />`;

const MOD_GLYPHS = {
  N01: 'clock', N02: 'cards', N04: 'fire', N05: 'snow', N06: 'bolt', N03: 'swap', N10: 'boot', N14: 'cards', N07: 'poison', N08: 'skull', N11: 'fog', N12: 'eye', N15: 'swap',
  O01: 'clock', O02: 'cards', O03: 'sword', O04: 'bolt', O05: 'eye', O11: 'skull', O13: 'core', O09: 'bolt', O06: 'fire', O07: 'bolt', O08: 'target', O12: 'crown', O14: 'sword', O15: 'skull',
  LN1: 'tile', LN2: 'fog', LN3: 'tile', LO1: 'crown', LO2: 'swap', LO3: 'turret',
  N16: 'fire', N17: 'snow', N18: 'bolt', N19: 'fork', LN4: 'fork', O16: 'target', O17: 'turret', O18: 'turret', LO4: 'crown',
};
export const modIcon = (id) => pixelIcon(MOD_GLYPHS[id]);
const EFFECT_GLYPHS = { basic: 'tile', dps: 'fire', slow: 'snow', stun: 'bolt', antiHeal: 'poison' };
export const effectIcon = (effect) => pixelIcon(EFFECT_GLYPHS[effect]);
/** Completa los huecos [data-icon] y [data-essence] del HTML. */
export function fillIcons(root) {
  root.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = pixelIcon(el.dataset.icon)));
  root.querySelectorAll('[data-essence]').forEach((el) => (el.innerHTML = essenceCube(el.dataset.essence)));
}

export const thumb = (id, alt = '') => `<img class="ui-thumb" data-thumb="${id}" alt="${alt}" />`;

// --- Miniaturas: un único renderer chico; cada modelo se dibuja una vez y queda en caché ---
const SIZE = 160;
const cache = new Map();
const queue = [];
let rig = null;
let running = false;

function renderThumb(id) {
  const entry = MODELS.find((m) => m.id === id);
  if (!entry) return '';
  if (!rig) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(SIZE, SIZE, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xeaf2ff, 0x4a4658, 1.7));
    const sun = new THREE.DirectionalLight(0xfff2dc, 2.8);
    sun.position.set(3, 5, 4);
    scene.add(sun);
    rig = { renderer, scene, camera: new THREE.PerspectiveCamera(28, 1, 0.1, 100) };
  }
  const { renderer, scene, camera } = rig;
  const { group, animations } = entry.build();
  const idle = animations?.find((c) => c.name === 'Idle');
  if (idle) {
    const mixer = new THREE.AnimationMixer(group);
    mixer.clipAction(idle).play();
    mixer.update(0.01);
  }
  scene.add(group);
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const center = box.getCenter(new THREE.Vector3());
  const radius = box.getSize(new THREE.Vector3()).length() / 2;
  const dist = (radius / Math.sin(THREE.MathUtils.degToRad(14))) * 0.86;
  camera.position.copy(center).add(new THREE.Vector3(0.55, 0.42, 1).normalize().multiplyScalar(dist));
  camera.lookAt(center);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(group);
  group.traverse((o) => o.geometry?.dispose());
  return url;
}

function pump() {
  const id = queue.shift();
  if (!id) {
    running = false;
    return;
  }
  const url = renderThumb(id);
  cache.set(id, url);
  if (url) document.querySelectorAll(`img[data-thumb="${id}"]`).forEach((img) => (img.src = url));
  setTimeout(pump, 0); // de a una por vuelta, para no trabar el cuadro
}

/** Completa las <img data-thumb> dentro de root (las que falten se dibujan en segundo plano). */
export function fillThumbs(root) {
  root.querySelectorAll('img[data-thumb]').forEach((img) => {
    const id = img.dataset.thumb;
    if (cache.get(id)) {
      if (img.src !== cache.get(id)) img.src = cache.get(id);
    } else if (!cache.has(id) && !queue.includes(id)) queue.push(id);
  });
  if (!running && queue.length) {
    running = true;
    setTimeout(pump, 0);
  }
}
