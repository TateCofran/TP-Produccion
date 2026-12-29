import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { MODELS } from './models/index.js';

const $ = (id) => document.getElementById(id);

// --- Escena: mismas luces y tono para todos los modelos ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x141822);
const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 260);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
$('viewport').appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

scene.add(new THREE.HemisphereLight(0xe4eeff, 0x2f3545, 0.95));
const sun = new THREE.DirectionalLight(0xfff5e4, 2.05);
sun.position.set(6, 11, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0005;
Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
scene.add(sun);
const rim = new THREE.DirectionalLight(0x7aa8ff, 0.65);
rim.position.set(-14, 10, -16);
scene.add(rim);

const floor = new THREE.Mesh(new THREE.CircleGeometry(10, 48), new THREE.MeshStandardMaterial({ color: 0x1d2330, roughness: 0.95 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
const grid = new THREE.GridHelper(10, 10, 0x4f8cff, 0x2a3345); // 1 cuadro = 1 metro
grid.position.y = 0.002;
// La flecha marca +Z, el frente del modelo en Unity
scene.add(floor, grid, new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0.015, 0), 1.35, 0x4f8cff, 0.22, 0.14));

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

// --- Modelo a la vista ---
let entry, model, mixer, box;

function dispose(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    o.material?.map?.dispose();
    o.material?.dispose();
  });
}

function view(name) {
  const size = box.getSize(new THREE.Vector3());
  const middle = box.getCenter(new THREE.Vector3());
  const far = Math.max(size.x, size.y, size.z) * 1.9 + 0.4;
  const dir = { game: [0.6, 0.85, 1], front: [0, 0.15, 1], side: [1, 0.15, 0], top: [0, 1, 0.001] }[name];
  controls.target.copy(middle);
  camera.position.copy(middle).add(new THREE.Vector3(...dir).setLength(far));
}

function play(name) {
  mixer.stopAllAction();
  const clip = model.animations.find((c) => c.name === name);
  if (clip) mixer.clipAction(clip).play();
  sessionStorage.setItem('clip', name);
}

function show(id, keepCamera = false) {
  entry = MODELS.find((m) => m.id === id) ?? MODELS[0];
  if (model) {
    scene.remove(model.group);
    dispose(model.group);
  }
  model = entry.build();
  model.animations ??= [];
  scene.add(model.group);
  mixer = new THREE.AnimationMixer(model.group);
  box = new THREE.Box3().setFromObject(model.group);
  if (!keepCamera) view('game');

  let triangles = 0;
  model.group.traverse((o) => { if (o.isMesh) triangles += o.geometry.index.count / 3; });
  const size = box.getSize(new THREE.Vector3());
  $('info').textContent = `${size.x.toFixed(2)} × ${size.y.toFixed(2)} × ${size.z.toFixed(2)} m · ${Math.round(triangles)} triángulos`;
  $('model').value = entry.id;
  $('clip').replaceChildren(...['(quieto)', ...model.animations.map((c) => c.name)].map((n) => new Option(n)));
  const wanted = sessionStorage.getItem('clip');
  $('clip').value = model.animations.some((c) => c.name === wanted) ? wanted : model.animations[0]?.name ?? '(quieto)';
  play($('clip').value);
  sessionStorage.setItem('model', entry.id);
}

// --- Exportar ---
async function toGlb({ build }) {
  const fresh = build(); // uno nuevo: el de la vista está en medio de una pose
  fresh.group.updateMatrixWorld(true);
  try {
    return await new GLTFExporter().parseAsync(fresh.group, { binary: true, animations: fresh.animations ?? [] });
  } finally {
    dispose(fresh.group);
  }
}

async function save(list) {
  const buttons = [$('export'), $('export-all')];
  buttons.forEach((b) => { b.disabled = true; });
  $('status').className = '';
  try {
    for (const m of list) {
      $('status').textContent = `Guardando ${m.label}...`;
      const url = `/api/export?name=${encodeURIComponent(m.id)}&category=${encodeURIComponent(m.category)}`;
      const res = await fetch(url, { method: 'POST', body: await toGlb(m) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      $('status').textContent = `Guardado: ${data.path} (${Math.round(data.bytes / 1024)} KB)`;
    }
    if (list.length > 1) $('status').textContent = `${list.length} modelos guardados en Unity.`;
  } catch (e) {
    $('status').className = 'error';
    $('status').textContent = `No se pudo guardar: ${e.message}. Revisá que start.ps1 siga abierto.`;
  } finally {
    buttons.forEach((b) => { b.disabled = false; });
  }
}

// --- Panel ---
for (const category of new Set(MODELS.map((m) => m.category))) {
  const group = document.createElement('optgroup');
  group.label = category;
  group.append(...MODELS.filter((m) => m.category === category).map((m) => new Option(m.label, m.id)));
  $('model').append(group);
}
$('model').onchange = (e) => show(e.target.value);
$('clip').onchange = (e) => play(e.target.value);
$('export').onclick = () => save([entry]);
$('export-all').onclick = () => save(MODELS);
document.querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => view(b.dataset.view); });

// Al guardar un archivo se recarga la página y se conserva la cámara
const saved = JSON.parse(sessionStorage.getItem('camera') ?? 'null');
show(sessionStorage.getItem('model'), Boolean(saved));
if (saved) {
  camera.position.fromArray(saved.at);
  controls.target.fromArray(saved.to);
  sessionStorage.removeItem('camera');
}
let version;
setInterval(async () => {
  const now = await fetch('/api/version').then((r) => r.json()).then((d) => d.version, () => version);
  if (version && now !== version) {
    sessionStorage.setItem('camera', JSON.stringify({ at: camera.position.toArray(), to: controls.target.toArray() }));
    location.reload();
  }
  version = now;
}, 1500);

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  mixer.update(clock.getDelta() * Number($('speed').value));
  controls.update();
  renderer.render(scene, camera);
});
