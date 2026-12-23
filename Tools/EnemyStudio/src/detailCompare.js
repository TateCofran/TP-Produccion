// prueba-detalle.html: el GLB que hoy está en Unity y el modelo del Studio, lado a lado, con la misma cámara y luz.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MODELS } from './models/registry.js';

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.setScissorTest(true);
document.body.prepend(renderer.domElement);
const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 200);
const controls = new OrbitControls(camera, renderer.domElement);
const loader = new GLTFLoader();

const sides = [0, 1].map(() => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b2230);
  scene.add(new THREE.HemisphereLight(0xe4eeff, 0x2f3545, 1.0));
  const sun = new THREE.DirectionalLight(0xfff5e4, 2.2);
  sun.position.set(8, 16, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 });
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  return { scene, items: [] };
});

const unityPath = (m) =>
  `unity/${m.category}/${m.category === 'Enemies' ? `${encodeURIComponent(m.defaultZone)}/` : ''}${m.id}.glb`;
const triangles = (o) => {
  let n = 0;
  o.traverse((m) => m.isMesh && (n += (m.geometry.index || m.geometry.attributes.position).count / 3));
  return n;
};

/** Opciones del selector: cada grupo entero y después cada modelo. */
const groups = [...new Set(MODELS.map((m) => m.group))];
$('model').innerHTML = groups.map((g) => `<optgroup label="${g}"><option value="group:${g}">${g}: todos</option>${
  MODELS.filter((m) => m.group === g).map((m) => `<option value="${m.id}">${m.label}</option>`).join('')}</optgroup>`).join('');

let version = 0;
async function show(value) {
  const mine = ++version;
  $('status').textContent = 'Cargando…';
  const list = value.startsWith('group:') ? MODELS.filter((m) => m.group === value.slice(6)) : MODELS.filter((m) => m.id === value);
  const loaded = await Promise.all(list.map(async (m) => {
    const old = await loader.loadAsync(unityPath(m)).then((g) => ({ group: g.scene, animations: g.animations }), () => null);
    return [old, m.build()];
  }));
  if (mine !== version) return;
  $('status').textContent = '';

  const cols = Math.ceil(Math.sqrt(list.length * 0.8));
  const boxes = loaded.map(([, now]) => new THREE.Box3().setFromObject(now.group));
  const step = list.length > 1 ? Math.max(1.4, ...boxes.map((b) => Math.max(b.max.x - b.min.x, b.max.z - b.min.z))) * 1.05 : 0;
  sides.forEach((s, i) => {
    s.items.forEach((it) => s.scene.remove(it.holder));
    s.items = loaded.map((pair, k) => {
      const model = pair[i];
      const holder = new THREE.Group();
      holder.position.set(((k % cols) - (cols - 1) / 2) * step, 0, (Math.floor(k / cols) - (Math.ceil(list.length / cols) - 1) / 2) * step);
      s.scene.add(holder);
      if (!model) return { holder };
      holder.add(model.group);
      model.group.traverse((m) => m.isMesh && ((m.castShadow = true), (m.receiveShadow = true)));
      return { holder, model, mixer: new THREE.AnimationMixer(model.group) };
    });
    const n = s.items.reduce((sum, it) => sum + (it.model ? triangles(it.model.group) : 0), 0);
    document.querySelectorAll('.side span')[i].textContent = n ? `${n.toLocaleString('es-AR')} triángulos` : 'todavía no está exportado';
  });

  const names = [...new Set(loaded.flatMap(([, now]) => now.animations.map((c) => c.name)))];
  $('clip').innerHTML = names.map((n) => `<option>${n}</option>`).join('') || '<option>Sin animación</option>';
  $('clip').disabled = !names.length;
  play();

  const all = new THREE.Box3();
  sides[1].items.forEach((it) => all.expandByObject(it.holder));
  const size = all.getSize(new THREE.Vector3());
  const center = all.getCenter(new THREE.Vector3());
  if (list.length === 1 && !Number.isFinite(size.x)) return;
  frame = { center, radius: Math.max(size.length() / 2, 0.4), many: list.length > 1 };
  place();
}

let frame = null;
function place() {
  const far = $('distance').getAttribute('aria-pressed') === 'true';
  // Zoom más cercano de GameScene: altura 10, 45° y FOV 60. Los modelos entran a Unity a la mitad, así que acá es 20
  camera.fov = far ? 60 : 45;
  const dir = far ? new THREE.Vector3(0, 1, 1) : new THREE.Vector3(0.5, frame.many ? 0.95 : 0.5, 1);
  const dist = far ? Math.hypot(20, 20) : (frame.radius / Math.tan(THREE.MathUtils.degToRad(22.5))) * (frame.many ? 0.85 : 1.12);
  controls.target.copy(frame.center);
  camera.position.copy(frame.center).addScaledVector(dir.normalize(), dist);
}

function play() {
  for (const s of sides) {
    for (const it of s.items) {
      if (!it.mixer) continue;
      it.mixer.stopAllAction();
      const clip = it.model.animations.find((c) => c.name === $('clip').value) ?? it.model.animations[0];
      if (clip) it.mixer.clipAction(clip).reset().play();
    }
  }
}

const select = $('model');
const move = (d) => {
  select.selectedIndex = (select.selectedIndex + d + select.options.length) % select.options.length;
  show(select.value);
};
select.addEventListener('change', () => show(select.value));
$('prev').addEventListener('click', () => move(-1));
$('next').addEventListener('click', () => move(1));
$('clip').addEventListener('change', play);
$('play').addEventListener('click', play);
$('distance').addEventListener('click', () => {
  $('distance').setAttribute('aria-pressed', $('distance').getAttribute('aria-pressed') !== 'true');
  place();
});
select.value = new URLSearchParams(location.search).get('ver') ?? 'group:Torretas';
if (!select.value) select.selectedIndex = 0;
show(select.value);

window.__compare = { sides, show, camera, controls };
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, clock.getDelta());
  controls.update();
  const w = innerWidth;
  const h = innerHeight;
  const size = renderer.getSize(new THREE.Vector2());
  if (size.x !== w || size.y !== h) renderer.setSize(w, h);
  camera.aspect = w / 2 / h;
  camera.updateProjectionMatrix();
  sides.forEach((s, i) => {
    s.items.forEach((it) => it.mixer?.update(dt));
    renderer.setViewport((i * w) / 2, 0, w / 2, h);
    renderer.setScissor((i * w) / 2, 0, w / 2, h);
    renderer.render(s.scene, camera);
  });
});
