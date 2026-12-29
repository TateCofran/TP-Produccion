import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import GUI from 'lil-gui';
import { realmGround } from './models/realmGround.js';
import { MODELS } from './models/registry.js';
import { installMaterials } from './voxelUi.js';
import { createGameUISimulator } from './uiPreview.js';
import { createHubEntranceSimulator } from './hubPreview.js';
import { createVfxEditorController } from './vfxEditorUI.js';
import { createSynergyLab } from './synergyLab.js';
import { createZonesLab } from './zonesLab.js';
import { createDeathLab } from './deathLab.js';
import { createIntro } from './intro/intro.js';
import { POWERS, powerClip } from './powers.js';
import { createCast } from './powerCast.js';

// --- DOM ---
const viewport = document.getElementById('viewport');
const totalCountEl = document.getElementById('total-count');
const btnModeGrid = document.getElementById('btn-mode-grid');
const btnModeSingle = document.getElementById('btn-mode-single');
const btnModeGame = document.getElementById('btn-mode-game');
const btnModeHub = document.getElementById('btn-mode-hub');
const btnModeVfx = document.getElementById('btn-mode-vfx');
const btnModeSynergy = document.getElementById('btn-mode-synergy');
const btnModeZones = document.getElementById('btn-mode-zones');
const btnModeDeaths = document.getElementById('btn-mode-deaths');
const btnModeIntro = document.getElementById('btn-mode-intro');
const gridFiltersEl = document.getElementById('grid-filters');

const hudEl = document.getElementById('hud');
const toolbarEl = document.getElementById('toolbar');
const hudSingleEl = document.getElementById('hud-single');
const hudGridEl = document.getElementById('hud-grid');
const actionsSingleEl = document.getElementById('actions-single');
const actionsGridEl = document.getElementById('actions-grid');

const modelSelect = document.getElementById('model-select');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const zoneRow = document.getElementById('zone-row');
const zoneSelect = document.getElementById('zone-select');
const turretDestRow = document.getElementById('turret-dest-row');
const tileDestRow = document.getElementById('tile-dest-row');
const impactDestRow = document.getElementById('impact-dest-row');
const abilityDestRow = document.getElementById('ability-dest-row');
const worldDestRow = document.getElementById('world-dest-row');

const statTris = document.getElementById('stat-tris');
const statMeshes = document.getElementById('stat-meshes');
const statMats = document.getElementById('stat-mats');
const statSize = document.getElementById('stat-size');
const statGround = document.getElementById('stat-ground');
const statClips = document.getElementById('stat-clips');
const glbReportEl = document.getElementById('glb-report');

const gridStatCount = document.getElementById('grid-stat-count');
const gridStatTris = document.getElementById('grid-stat-tris');
const gridHoverCard = document.getElementById('grid-hover-card');

const btnTestGlb = document.getElementById('btn-test-glb');
const btnExportUnity = document.getElementById('btn-export-unity');
const btnDownloadGlb = document.getElementById('btn-download-glb');
const gridAnimSelect = document.getElementById('grid-anim-select');
const btnGridAnim = document.getElementById('btn-grid-anim');
const btnExportAll = document.getElementById('btn-export-all');
const realmGroup = document.getElementById('realm-group');
const btnRealm = document.getElementById('btn-realm');
const toastEl = document.getElementById('toast');

totalCountEl.textContent = String(MODELS.length);

let toastTimer = null;
function showToast(message, type = 'ok', duration = 3400) {
  toastEl.textContent = message;
  toastEl.className = `toast ${type}`;
  clearTimeout(toastTimer);
  if (duration > 0) {
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), duration);
  }
}

// --- Escena, Cámara y Renderer ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x141822);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.05, 260);
camera.position.set(0, 14, 22);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.outputColorSpace = THREE.SRGBColorSpace;
viewport.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;

// --- Iluminación ---
const hemiLight = new THREE.HemisphereLight(0xe4eeff, 0x2f3545, 0.95);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff5e4, 2.05);
sunLight.position.set(12, 22, 16);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 1;
sunLight.shadow.camera.far = 75;
sunLight.shadow.camera.left = -22;
sunLight.shadow.camera.right = 22;
sunLight.shadow.camera.top = 22;
sunLight.shadow.camera.bottom = -22;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

const rimLight = new THREE.DirectionalLight(0x7aa8ff, 0.65);
rimLight.position.set(-14, 10, -16);
scene.add(rimLight);

// --- Grupos raíz por modo ---
const singleStage = new THREE.Group();
const gridStage = new THREE.Group();
scene.add(singleStage, gridStage);

installMaterials();

// Simulador 3D + Recreación interactiva de UI del juego Shadow Realms
const gameSim = createGameUISimulator({
  scene,
  camera,
  controls,
  lights: { hemiLight, sunLight, rimLight },
  showToast,
  onExitToMenu: () => {
    setViewMode('hub');
    hubSim.goToPlay();
  },
});

// Recreación Voxel de la Entrada (Main Title -> Puertas -> Hub Interior)
const hubSim = createHubEntranceSimulator({
  scene,
  camera,
  controls,
  lights: { hemiLight, sunLight, rimLight },
  showToast,
  onLaunchGameMode: () => setViewMode('game'),
});

// Piso y referencias del modo Individual
const singleFloor = new THREE.Mesh(
  new THREE.CircleGeometry(10, 48),
  new THREE.MeshStandardMaterial({ color: 0x1d2330, roughness: 0.95, metalness: 0.0 })
);
singleFloor.rotation.x = -Math.PI / 2;
singleFloor.receiveShadow = true;
singleStage.add(singleFloor);

const gridHelper = new THREE.GridHelper(10, 10, 0x4f8cff, 0x2a3345);
gridHelper.position.y = 0.002;
singleStage.add(gridHelper);

const axesHelper = new THREE.AxesHelper(1.2);
axesHelper.position.y = 0.005;
singleStage.add(axesHelper);

const forwardArrow = new THREE.ArrowHelper(
  new THREE.Vector3(0, 0, 1),
  new THREE.Vector3(0, 0.015, 0),
  1.35,
  0x4f8cff,
  0.22,
  0.14
);
singleStage.add(forwardArrow);

const humanRef = new THREE.Group();
const refCapsule = new THREE.Mesh(
  new THREE.CapsuleGeometry(0.24, 1.32, 6, 12),
  new THREE.MeshStandardMaterial({
    color: 0x8ea4c8,
    transparent: true,
    opacity: 0.28,
    roughness: 0.6,
    depthWrite: false,
  })
);
refCapsule.position.set(-1.45, 0.9, 0);
humanRef.add(refCapsule);
singleStage.add(humanRef);

// Piso amplio del modo Grilla
const gridFloor = new THREE.Mesh(
  new THREE.PlaneGeometry(120, 120),
  new THREE.MeshStandardMaterial({ color: 0x171c26, roughness: 0.96, metalness: 0.0 })
);
gridFloor.rotation.x = -Math.PI / 2;
gridFloor.position.y = -0.005;
gridFloor.receiveShadow = true;
gridStage.add(gridFloor);

const gridFloorLines = new THREE.GridHelper(96, 48, 0x2a364c, 0x202736);
gridFloorLines.position.y = 0.001;
gridStage.add(gridFloorLines);

const gridModelsContainer = new THREE.Group();
gridStage.add(gridModelsContainer);

// --- Estado global ---
const exporter = new GLTFExporter();
const gltfLoader = new GLTFLoader();
const clock = new THREE.Clock();
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

// Editor Visual de VFX Voxel
const vfxEditor = createVfxEditorController({
  scene,
  camera,
  controls,
  exporter,
  gltfLoader,
  showToast,
  disposeObject,
});

const synergyLab = createSynergyLab({ scene, camera, controls, canvas: renderer.domElement, disposeObject });
const zonesLab = createZonesLab({ scene, camera, controls, canvas: renderer.domElement, lights: { hemiLight, sunLight, rimLight } });
window.zonesLab = zonesLab;
const deathLab = createDeathLab({ scene, camera, controls, canvas: renderer.domElement, disposeObject });
window.deathLab = deathLab;
const intro = createIntro({ scene, camera, controls, renderer, lights: { hemiLight, sunLight, rimLight } });
window.intro = intro;

let viewMode = localStorage.getItem('voxelStudio.viewMode') || 'grid';
let activeGridFilter = localStorage.getItem('voxelStudio.gridFilter') || 'all';
let gridAnimMode = 'idle';
let gridAnimate = true;

let shadowRealm = false; // reino con el que se ven los tiles en Grilla e Individual

// Estado Vista Individual
let currentEntry = null;
let currentModel = null;
let currentClips = [];
let currentJointNames = [];
let restTransforms = new Map();
let mixer = null;
let activeAction = null;
let boxHelper = null;

// Preview GLB lado a lado
let glbPreviewGroup = null;
let glbPreviewMixer = null;
let glbPreviewAction = null;
let glbPreviewPedestal = null;

// Estado Vista Grilla
let gridItems = []; // { entry, cellGroup, modelGroup, mixer, pedestalMat, baseColor, hitbox, tris }
let hoveredGridItem = null;
let pointerDownPos = { x: 0, y: 0 };

const state = {
  showGrid: true,
  showAxes: true,
  showHumanRef: true,
  showBoundingBox: false,
  wireframe: false,
  autoRotate: false,
  background: 'Oscuro',
  sunAngle: 42,
  sunElevation: 58,
  sunIntensity: 2.05,
  hemiIntensity: 0.95,
  clip: 'Ninguna',
  playing: true,
  speed: 1.0,
  autoReload: true,
};

// --- GUI (lil-gui) ---
const gui = new GUI({ title: 'Inspector' });

const fVisual = gui.addFolder('Visualización');
fVisual.add(state, 'showGrid').name('Grilla 1m').onChange((v) => {
  gridHelper.visible = v;
  gridFloorLines.visible = v;
});
fVisual.add(state, 'showAxes').name('Ejes / Frente +Z').onChange((v) => {
  axesHelper.visible = v;
  forwardArrow.visible = v;
});
fVisual.add(state, 'showHumanRef').name('Referencia 1.8m').onChange((v) => (humanRef.visible = v));
fVisual.add(state, 'showBoundingBox').name('Bounding Box').onChange((v) => {
  if (boxHelper) boxHelper.visible = v;
});
fVisual.add(state, 'wireframe').name('Wireframe').onChange(applyWireframe);
fVisual.add(state, 'autoRotate').name('Girar cámara').onChange((v) => (controls.autoRotate = v));
fVisual.add(state, 'background', ['Oscuro', 'Gris neutro', 'Claro']).name('Fondo').onChange((mode) => {
  const colors = { Oscuro: 0x141822, 'Gris neutro': 0x3b4252, Claro: 0xcbd5e1 };
  scene.background.setHex(colors[mode]);
});

const fLight = gui.addFolder('Iluminación');
function updateSunPosition() {
  const az = THREE.MathUtils.degToRad(state.sunAngle);
  const el = THREE.MathUtils.degToRad(state.sunElevation);
  const r = 26;
  sunLight.position.set(
    r * Math.cos(el) * Math.sin(az),
    r * Math.sin(el),
    r * Math.cos(el) * Math.cos(az)
  );
}
updateSunPosition();
fLight.add(state, 'sunAngle', 0, 360, 1).name('Ángulo sol').onChange(updateSunPosition);
fLight.add(state, 'sunElevation', 15, 88, 1).name('Altura sol').onChange(updateSunPosition);
fLight.add(state, 'sunIntensity', 0, 4, 0.05).name('Intensidad sol').onChange((v) => (sunLight.intensity = v));
fLight.add(state, 'hemiIntensity', 0, 2.5, 0.05).name('Luz ambiente').onChange((v) => (hemiLight.intensity = v));
fLight.close();

let fAnim = gui.addFolder('Animaciones');
let clipController = null;
let fJoints = gui.addFolder('Articulaciones (Pose manual)');

// --- Helpers de limpieza, métricas y placas ---
function disposeObject(obj) {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.geometry?.dispose();
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => {
        if (!m || m.userData?.shared) return;
        if (m.map) m.map.dispose();
        m.dispose?.();
      });
    }
  });
}

function applyWireframe(enabled) {
  const roots = [currentModel, glbPreviewGroup, ...gridItems.map((i) => i.modelGroup)].filter(Boolean);
  for (const root of roots) {
    root.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if ('wireframe' in m) m.wireframe = enabled;
        });
      }
    });
  }
}

function analyzeModel(root, clips) {
  let triangles = 0;
  let meshes = 0;
  const materials = new Set();
  let hasNegativeScale = false;

  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (obj.scale.x < 0 || obj.scale.y < 0 || obj.scale.z < 0) hasNegativeScale = true;
    if (obj.isMesh) {
      meshes++;
      const geo = obj.geometry;
      if (geo.index) triangles += geo.index.count / 3;
      else if (geo.attributes.position) triangles += geo.attributes.position.count / 3;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => m && materials.add(m));
    }
  });

  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  box.getSize(size);

  return {
    triangles: Math.round(triangles),
    meshes,
    materials: materials.size,
    size,
    minY: box.min.y,
    box,
    clips: clips.length,
    hasNegativeScale,
  };
}

function createFloorPlaque(title, subtitle, accentHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(14, 18, 26, 0.92)';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accentHex || '#4f8cff';
  ctx.fillRect(0, 0, 512, 10);

  ctx.fillStyle = '#eef3fa';
  ctx.font = 'bold 40px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 56);

  ctx.fillStyle = '#9aa8c2';
  ctx.font = '600 24px "Segoe UI", sans-serif';
  ctx.fillText(subtitle, 256, 100);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 0.58),
    new THREE.MeshBasicMaterial({ map: tex })
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

function createRowBanner(text, accentHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(18, 24, 36, 0.85)';
  ctx.fillRect(0, 0, 640, 96);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 14, 96);

  ctx.fillStyle = '#e8eef8';
  ctx.font = 'bold 42px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 34, 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 0.64),
    new THREE.MeshBasicMaterial({ map: tex })
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

// ============================================================================
// VISTA GRILLA (TODOS LOS MODELOS)
// ============================================================================
function getFilteredModels(filter) {
  if (filter === 'all') return MODELS;
  if (filter === 'Enemies') return MODELS.filter((m) => m.category === 'Enemies');
  return MODELS.filter((m) => m.group === filter);
}

function clearGridStage() {
  for (const item of gridItems) {
    disposeObject(item.cellGroup);
  }
  while (gridModelsContainer.children.length > 0) {
    const child = gridModelsContainer.children[0];
    gridModelsContainer.remove(child);
    disposeObject(child);
  }
  gridItems = [];
  hoveredGridItem = null;
  gridHoverCard.classList.add('hidden');
}

function buildGridShowcase(filter = activeGridFilter) {
  clearGridStage();
  activeGridFilter = filter;
  localStorage.setItem('voxelStudio.gridFilter', filter);

  const list = getFilteredModels(filter);
  const cellSpacingX = 3.35;
  const rowSpacingZ = 4.35;

  // Organizar en filas lógicas por grupo cuando hay múltiples grupos
  const rowDefs = [];
  if (filter === 'all') {
    rowDefs.push(
      { title: 'ZONA 1 — HORDA GOBLIN', accent: '#62b846', items: MODELS.filter((m) => m.group === 'Zona 1') },
      { title: 'ZONA 2 — LEGIÓN NO-MUERTA', accent: '#7c4dcc', items: MODELS.filter((m) => m.group === 'Zona 2') },
      { title: 'ZONA 3 — VAMPIROS Y PESADILLAS', accent: '#e03552', items: MODELS.filter((m) => m.group === 'Zona 3') },
      { title: 'ZONA 4 — FORJA DE CENIZA', accent: '#ff7a1f', items: MODELS.filter((m) => m.group === 'Zona 4') },
      { title: 'ZONA 5 — LA GRIETA Y JEFE FINAL', accent: '#59e6e0', items: MODELS.filter((m) => m.group === 'Zona 5' || m.group === 'Final') },
      { title: 'TORRETAS — BÁSICAS Y ASEDIO', accent: '#45b8ff', items: MODELS.filter((m) => m.group === 'Torretas').slice(0, 7) },
      { title: 'TORRETAS — ESPECIALES Y SOPORTE', accent: '#ffd54a', items: MODELS.filter((m) => m.group === 'Torretas').slice(7) },
      { title: 'TILES — CAMINOS Y PASTO', accent: '#c7bfb0', items: MODELS.filter((m) => m.group === 'Tiles').slice(0, 6) },
      { title: 'TILES — EFECTOS, CORE Y PORTAL', accent: '#73ccff', items: MODELS.filter((m) => m.group === 'Tiles').slice(6, 12) },
      { title: 'CELDAS 1x1 CONTINUAS (UNITY)', accent: '#62b846', items: MODELS.filter((m) => m.group === 'Tiles').slice(12) },
      { title: 'IMPACTOS — BÁSICAS Y ELEMENTALES', accent: '#ff7b24', items: MODELS.filter((m) => m.group === 'Impactos').slice(0, 8) },
      { title: 'IMPACTOS — ASEDIO Y RIFT', accent: '#e048ff', items: MODELS.filter((m) => m.group === 'Impactos').slice(8, 16) },
      { title: 'IMPACTOS — EJECUCIÓN Y AURAS', accent: '#42ff96', items: MODELS.filter((m) => m.group === 'Impactos').slice(16) },
      { title: 'HABILIDADES — EMP Y CURACIÓN', accent: '#3ae87b', items: MODELS.filter((m) => m.group === 'Habilidades').slice(0, 7) },
      { title: 'HABILIDADES — ESCUDOS Y VÍNCULOS', accent: '#3dd4ff', items: MODELS.filter((m) => m.group === 'Habilidades').slice(7, 14) },
      { title: 'HABILIDADES — REVIVIR, SUMMON Y VELOCIDAD', accent: '#c95aff', items: MODELS.filter((m) => m.group === 'Habilidades').slice(14, 20) },
      { title: 'HABILIDADES — ZONA 4', accent: '#ff7a1f', items: MODELS.filter((m) => m.group === 'Habilidades').slice(20, 25) },
      { title: 'HABILIDADES — ZONA 5 Y JEFE FINAL', accent: '#59e6e0', items: MODELS.filter((m) => m.group === 'Habilidades').slice(25) },
      { title: 'SANTUARIOS Y GUARIDA', accent: '#ffd54a', items: MODELS.filter((m) => m.group === 'Santuarios') },
      { title: 'DECORADO DE ZONAS', accent: '#8f8abf', items: MODELS.filter((m) => m.group === 'Decorado') }
    );
  } else if (filter === 'Enemies') {
    rowDefs.push(
      { title: 'ZONA 1 — HORDA GOBLIN', accent: '#62b846', items: MODELS.filter((m) => m.group === 'Zona 1') },
      { title: 'ZONA 2 — LEGIÓN NO-MUERTA', accent: '#7c4dcc', items: MODELS.filter((m) => m.group === 'Zona 2') },
      { title: 'ZONA 3 — VAMPIROS Y PESADILLAS', accent: '#e03552', items: MODELS.filter((m) => m.group === 'Zona 3') },
      { title: 'ZONA 4 — FORJA DE CENIZA', accent: '#ff7a1f', items: MODELS.filter((m) => m.group === 'Zona 4') },
      { title: 'ZONA 5 — LA GRIETA Y JEFE FINAL', accent: '#59e6e0', items: MODELS.filter((m) => m.group === 'Zona 5' || m.group === 'Final') }
    );
  } else if (filter === 'Torretas') {
    rowDefs.push(
      { title: 'TORRETAS — BÁSICAS Y ASEDIO', accent: '#45b8ff', items: list.slice(0, 7) },
      { title: 'TORRETAS — ESPECIALES Y SOPORTE', accent: '#ffd54a', items: list.slice(7) }
    );
  } else if (filter === 'Tiles') {
    rowDefs.push(
      { title: 'TILES — CAMINOS Y PASTO', accent: '#c7bfb0', items: list.slice(0, 6) },
      { title: 'TILES — EFECTOS, CORE Y PORTAL', accent: '#73ccff', items: list.slice(6, 12) },
      { title: 'CELDAS 1x1 CONTINUAS (UNITY)', accent: '#62b846', items: list.slice(12) }
    );
  } else if (filter === 'Impactos') {
    rowDefs.push(
      { title: 'IMPACTOS — BASIC, SNIPER, FIRE, TESLA, BALLISTA', accent: '#ff7b24', items: list.slice(0, 8) },
      { title: 'IMPACTOS — MORTAR, RIFT CANNON, PURIFIER', accent: '#e048ff', items: list.slice(8, 16) },
      { title: 'IMPACTOS — GUILLOTINE, REAPER Y PULSOS', accent: '#42ff96', items: list.slice(16) }
    );
  } else if (filter === 'Habilidades') {
    rowDefs.push(
      { title: 'HABILIDADES — EMP, TORRETAS Y CURACIÓN', accent: '#3ae87b', items: list.slice(0, 7) },
      { title: 'HABILIDADES — ESCUDOS Y VÍNCULOS', accent: '#3dd4ff', items: list.slice(7, 14) },
      { title: 'HABILIDADES — REVIVIR, INVOCACIÓN Y VELOCIDAD', accent: '#c95aff', items: list.slice(14, 20) },
      { title: 'HABILIDADES — ZONA 4', accent: '#ff7a1f', items: list.slice(20, 25) },
      { title: 'HABILIDADES — ZONA 5 Y JEFE FINAL', accent: '#59e6e0', items: list.slice(25) }
    );
  } else {
    rowDefs.push({ title: filter.toUpperCase(), accent: '#4f8cff', items: list });
  }

  let totalTris = 0;
  const totalRows = rowDefs.length;
  const startZ = -((totalRows - 1) * rowSpacingZ) / 2;

  rowDefs.forEach((row, rIdx) => {
    const z = startZ + rIdx * rowSpacingZ;
    const cols = row.items.length;
    const startX = -((cols - 1) * cellSpacingX) / 2;

    // Cartel de cabecera a la izquierda de cada fila
    const banner = createRowBanner(row.title, row.accent);
    banner.position.set(startX - 3.9, 0.012, z);
    gridModelsContainer.add(banner);

    row.items.forEach((entry, cIdx) => {
      const x = startX + cIdx * cellSpacingX;
      const cellGroup = new THREE.Group();
      cellGroup.position.set(x, 0, z);

      // Pedestal / baldosa interactiva
      const baseColor = new THREE.Color(0x232b3b);
      const pedestalMat = new THREE.MeshStandardMaterial({
        color: baseColor.clone(),
        roughness: 0.85,
        metalness: 0.1,
      });
      const pedestal = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 2.6), pedestalMat);
      pedestal.position.y = -0.04;
      pedestal.receiveShadow = true;
      cellGroup.add(pedestal);

      // Borde de acento del grupo
      const borderMat = new THREE.MeshBasicMaterial({ color: entry.accent || '#4f8cff' });
      const borderFront = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.03, 0.06), borderMat);
      borderFront.position.set(0, 0.005, 1.3);
      cellGroup.add(borderFront);

      // Placa con nombre delante del pedestal
      const plaque = createFloorPlaque(entry.label, entry.group, entry.accent);
      plaque.position.set(0, 0.012, 1.66);
      cellGroup.add(plaque);

      // Modelo Voxel (AoEs grandes se reducen solo visualmente en la celda de grilla; el GLB exporta 1:1)
      const built = entry.build();
      const modelGroup = built.group;
      if (entry.gridScale) {
        const previewWrap = new THREE.Group();
        previewWrap.scale.setScalar(entry.gridScale);
        previewWrap.add(modelGroup);
        cellGroup.add(previewWrap);
      } else {
        cellGroup.add(modelGroup);
      }

      const metrics = analyzeModel(modelGroup, built.animations || []);
      totalTris += metrics.triangles;

      // Hitbox invisible para clic / hover cómodo sobre toda la celda
      const hitH = Math.min(3.4, Math.max(1.8, metrics.size.y + 0.4));
      const hitbox = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, hitH, 2.8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitbox.position.set(0, hitH / 2, 0.2);
      cellGroup.add(hitbox);

      // Animación en grilla (almacenamos clips y transforms de reposo para alternar entre Idle / Fire / Build / Death!)
      const restMap = new Map();
      modelGroup.traverse((o) => {
        if (o.name) {
          restMap.set(o.name, {
            position: o.position.clone(),
            quaternion: o.quaternion.clone(),
            scale: o.scale.clone(),
          });
        }
      });

      const itemMixer = new THREE.AnimationMixer(modelGroup);
      const itemClips = built.animations || [];

      const item = {
        entry,
        cellGroup,
        modelGroup,
        mixer: itemMixer,
        clips: itemClips,
        restMap,
        activeAction: null,
        phase: cIdx * 0.31 + rIdx * 0.45,
        pedestalMat,
        baseColor,
        hitbox,
        tris: metrics.triangles,
        size: metrics.size,
      };
      hitbox.userData.gridItem = item;
      applyGridItemAnim(item, gridAnimMode);

      gridModelsContainer.add(cellGroup);
      gridItems.push(item);
    });
  });

  gridStatCount.textContent = `${list.length} / ${MODELS.length}`;
  gridStatTris.textContent = totalTris.toLocaleString('es-AR');

  applyWireframe(state.wireframe);
  frameGridCamera();
}

function applyGridItemAnim(item, mode) {
  if (item.activeAction) {
    item.activeAction.stop();
    item.activeAction = null;
  }
  item.modelGroup.traverse((o) => {
    const r = item.restMap.get(o.name);
    if (r) {
      o.position.copy(r.position);
      o.quaternion.copy(r.quaternion);
      o.scale.copy(r.scale);
    }
  });

  const clips = item.clips;
  if (!clips || clips.length === 0) return;

  const findBy = (names) => {
    for (const n of names) {
      const c = clips.find((cl) => cl.name === n);
      if (c) return c;
    }
    return clips[0];
  };

  let chosen = null;
  if (mode === 'idle') chosen = findBy(['Idle', 'Loop', 'Play']);
  else if (mode === 'action') chosen = findBy(['Fire', 'Run', 'Walk', 'Active', 'Attack', 'Play', 'Loop', 'Idle']);
  else if (mode === 'special') chosen = findBy(['Build', 'Ability', 'Activate', 'Attack', 'Play', 'Loop', 'Idle']);
  else if (mode === 'end') chosen = findBy(['Destroy', 'Death', 'End', 'Play', 'Loop', 'Idle']);

  if (chosen) {
    const act = item.mixer.clipAction(chosen);
    act.reset();
    act.time = (mode === 'idle' || mode === 'action') && chosen.duration > 0 ? (item.phase % chosen.duration) : 0;
    act.play();
    item.activeAction = act;
  }
}

function frameGridCamera(preset = 'frame') {
  const box = new THREE.Box3().setFromObject(gridModelsContainer);
  if (box.isEmpty()) return;
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);

  const span = Math.max(size.x, size.z, 6);
  const dist = span * 0.85;
  controls.target.set(center.x, 0.7, center.z);

  switch (preset) {
    case 'front':
      camera.position.set(center.x, Math.max(4, span * 0.28), center.z + dist * 1.15);
      break;
    case 'back':
      camera.position.set(center.x, Math.max(4, span * 0.28), center.z - dist * 1.15);
      break;
    case 'side':
      camera.position.set(center.x + dist * 1.15, Math.max(4, span * 0.3), center.z);
      break;
    case 'top':
      camera.position.set(center.x, span * 1.18, center.z + 0.05);
      break;
    case 'game':
      camera.position.set(center.x + dist * 0.55, span * 0.78, center.z + dist * 0.85);
      break;
    case 'frame':
    default:
      camera.position.set(center.x, Math.max(6.5, span * 0.58), center.z + dist * 0.92);
      break;
  }
  controls.update();
}

// ============================================================================
// VISTA INDIVIDUAL (INSPECTOR + TEST GLB)
// ============================================================================
function updateStatsHUD(metrics) {
  statTris.textContent = metrics.triangles.toLocaleString('es-AR');
  statMeshes.textContent = String(metrics.meshes);
  statMats.textContent = String(metrics.materials);
  statSize.textContent = `${metrics.size.x.toFixed(2)} × ${metrics.size.y.toFixed(2)} × ${metrics.size.z.toFixed(2)}`;
  statClips.textContent = String(metrics.clips);

  const groundDelta = Math.abs(metrics.minY);
  statGround.textContent = `${metrics.minY >= 0 ? '+' : ''}${metrics.minY.toFixed(2)}m`;
  statGround.className = `stat-value ${groundDelta <= 0.03 ? 'ok' : 'warn'}`;
}

function captureRestTransforms(root) {
  restTransforms.clear();
  root.traverse((obj) => {
    if (obj.name) {
      restTransforms.set(obj.name, {
        position: obj.position.clone(),
        quaternion: obj.quaternion.clone(),
        scale: obj.scale.clone(),
      });
    }
  });
}

function restoreRestTransforms(root) {
  root?.traverse((obj) => {
    const rest = restTransforms.get(obj.name);
    if (rest) {
      obj.position.copy(rest.position);
      obj.quaternion.copy(rest.quaternion);
      obj.scale.copy(rest.scale);
    }
  });
}

/**
 * Un enemigo con habilidad muestra también su efecto: la usa, vuelve al reposo hasta que el efecto termina y repite.
 */
let powerShow = null; // { fx, cast, rest }
function stopPower() {
  if (!powerShow) return;
  powerShow.cast?.stop();
  disposeObject(powerShow.fx.group);
  powerShow = null;
  if (currentModel) currentModel.visible = true;
  mixer?.stopAllAction();
}
function startPower() {
  powerShow = { fx: MODELS.find((m) => m.id === POWERS[currentEntry.id].fx).build(), cast: null, rest: 0 };
}
function movePower(dt) {
  const show = powerShow;
  const actor = { group: currentModel, clips: currentClips, mixer };
  if (!show.cast || (show.cast.done && !show.cast.busy && (show.rest -= dt) <= 0)) {
    show.cast = createCast({ id: currentEntry.id, actor, fx: show.fx, parent: singleStage, treadmill: true });
    show.idle = false;
    show.rest = 0.5;
  }
  show.cast.update(dt);
  currentModel.visible = !show.cast.hidden;
  if (!show.cast.busy && !show.idle) {
    show.idle = true;
    mixer.stopAllAction();
    mixer.clipAction(currentClips.find((c) => c.name === 'Idle')).reset().play();
  }
  mixer.update(show.cast.busy ? 0 : dt);
}

function playClipByName(name) {
  stopPower();
  if (activeAction) {
    activeAction.stop();
    activeAction = null;
  }
  if (glbPreviewAction) {
    glbPreviewAction.stop();
    glbPreviewAction = null;
  }

  restoreRestTransforms(currentModel);
  if (name === 'Ninguna') return;

  const clip = currentClips.find((c) => c.name === name);
  if (clip && mixer && POWERS[currentEntry.id] && powerClip(POWERS[currentEntry.id]) === name) startPower();
  else if (clip && mixer) {
    activeAction = mixer.clipAction(clip);
    activeAction.reset().play();
  }

  if (glbPreviewMixer && glbPreviewGroup?.userData.clips) {
    const previewClip = glbPreviewGroup.userData.clips.find((c) => c.name === name);
    if (previewClip) {
      glbPreviewAction = glbPreviewMixer.clipAction(previewClip);
      glbPreviewAction.reset().play();
    }
  }
}

function rebuildAnimationUI() {
  fAnim.destroy();
  fAnim = gui.addFolder('Animaciones');

  const clipNames = ['Ninguna', ...currentClips.map((c) => c.name)];
  state.clip = currentClips.length > 0 ? currentClips[0].name : 'Ninguna';

  clipController = fAnim.add(state, 'clip', clipNames).name('Clip').onChange(playClipByName);
  fAnim.add(state, 'playing').name('Reproducir');
  fAnim.add(state, 'speed', 0.1, 2.5, 0.05).name('Velocidad');
  fAnim.add({
    reset: () => {
      state.clip = 'Ninguna';
      clipController.updateDisplay();
      playClipByName('Ninguna');
      rebuildJointsUI();
    },
  }, 'reset').name('Resetear Pose');
}

function rebuildJointsUI() {
  fJoints.destroy();
  fJoints = gui.addFolder('Articulaciones (Pose manual)');
  if (!currentModel) {
    fJoints.close();
    return;
  }

  const jointObjs = currentJointNames
    .map((name) => currentModel.getObjectByName(name))
    .filter(Boolean);

  if (jointObjs.length === 0) {
    fJoints.close();
    return;
  }

  for (const joint of jointObjs) {
    const sub = fJoints.addFolder(joint.name);
    const rotDeg = {
      x: Math.round(THREE.MathUtils.radToDeg(joint.rotation.x)),
      y: Math.round(THREE.MathUtils.radToDeg(joint.rotation.y)),
      z: Math.round(THREE.MathUtils.radToDeg(joint.rotation.z)),
    };
    const apply = () => {
      if (state.clip !== 'Ninguna') {
        state.clip = 'Ninguna';
        clipController?.updateDisplay();
        playClipByName('Ninguna');
      }
      joint.rotation.set(
        THREE.MathUtils.degToRad(rotDeg.x),
        THREE.MathUtils.degToRad(rotDeg.y),
        THREE.MathUtils.degToRad(rotDeg.z)
      );
    };
    sub.add(rotDeg, 'x', -180, 180, 1).name('Rot X°').onChange(apply);
    sub.add(rotDeg, 'y', -180, 180, 1).name('Rot Y°').onChange(apply);
    sub.add(rotDeg, 'z', -180, 180, 1).name('Rot Z°').onChange(apply);
    sub.close();
  }
  fJoints.close();
}

function clearGlbPreview() {
  if (glbPreviewGroup) {
    singleStage.remove(glbPreviewGroup);
    disposeObject(glbPreviewGroup);
    glbPreviewGroup = null;
  }
  if (glbPreviewPedestal) {
    singleStage.remove(glbPreviewPedestal);
    disposeObject(glbPreviewPedestal);
    glbPreviewPedestal = null;
  }
  glbPreviewMixer = null;
  glbPreviewAction = null;
  glbReportEl.classList.add('hidden');
  btnTestGlb.classList.remove('active');
}

function buildExportBuffer(entry) {
  return new Promise((resolve, reject) => {
    const fresh = entry.build();
    const freshGroup = fresh.group;
    const freshClips = fresh.animations || [];
    freshGroup.updateMatrixWorld(true);

    exporter.parse(
      freshGroup,
      (result) => {
        disposeObject(freshGroup);
        if (result instanceof ArrayBuffer) {
          resolve({ buffer: result, clipCount: freshClips.length });
        } else {
          reject(new Error('El exportador no devolvió binario GLB.'));
        }
      },
      (err) => {
        disposeObject(freshGroup);
        reject(err);
      },
      { binary: true, animations: freshClips }
    );
  });
}

async function toggleGlbPreview() {
  if (glbPreviewGroup) {
    clearGlbPreview();
    return;
  }
  if (!currentEntry) return;

  try {
    const { buffer } = await buildExportBuffer(currentEntry);
    const gltf = await new Promise((resolve, reject) => {
      gltfLoader.parse(buffer, '', resolve, reject);
    });

    glbPreviewGroup = gltf.scene;
    glbPreviewGroup.userData.clips = gltf.animations || [];

    const origMetrics = analyzeModel(currentModel, currentClips);
    const offsetX = Math.max(1.9, origMetrics.size.x + 1.0);
    glbPreviewGroup.position.set(offsetX, 0, 0);
    glbPreviewGroup.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    singleStage.add(glbPreviewGroup);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.78, 32),
      new THREE.MeshBasicMaterial({ color: 0x38d39f, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(offsetX, 0.008, 0);
    glbPreviewPedestal = ring;
    singleStage.add(ring);

    glbPreviewMixer = new THREE.AnimationMixer(glbPreviewGroup);
    if (state.clip !== 'Ninguna') {
      const clip = gltf.animations.find((c) => c.name === state.clip);
      if (clip) {
        glbPreviewAction = glbPreviewMixer.clipAction(clip);
        glbPreviewAction.play();
        if (activeAction) glbPreviewAction.time = activeAction.time;
      }
    }

    applyWireframe(state.wireframe);

    const reimported = analyzeModel(glbPreviewGroup, gltf.animations || []);
    const kb = (buffer.byteLength / 1024).toFixed(1);
    const warnings = [];
    if (reimported.hasNegativeScale) warnings.push('Escala negativa detectada');

    glbReportEl.innerHTML = `
      <strong>Test GLB (derecha, aro verde):</strong><br/>
      Peso: <b>${kb} KB</b> · Meshes: <b>${reimported.meshes}</b> · Clips: <b>${reimported.clips}</b>
      ${warnings.length ? `<br/><span style="color:#f5b942">Aviso: ${warnings.join(' · ')}</span>` : '<br/>Listo para Unity (glTF 2.0 OK)'}
    `;
    glbReportEl.classList.remove('hidden');
    btnTestGlb.classList.add('active');
    showToast(`GLB verificado (${kb} KB) — comparalo a la derecha`);
  } catch (err) {
    console.error(err);
    showToast(`Error probando GLB: ${err.message}`, 'error', 4500);
  }
}

async function sendEntryToUnity(entry, overrideZone = null) {
  const { buffer } = await buildExportBuffer(entry);
  const zone = entry.category === 'Enemies' ? (overrideZone ?? entry.defaultZone ?? '') : '';
  const url = `/api/export?name=${encodeURIComponent(entry.id)}&category=${encodeURIComponent(entry.category)}&zone=${encodeURIComponent(zone)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: buffer,
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `HTTP ${res.status}`);
  }
  return res.json();
}

async function exportCurrentToUnity() {
  if (!currentEntry) return;
  try {
    const data = await sendEntryToUnity(currentEntry, zoneSelect.value);
    const kb = (data.bytes / 1024).toFixed(1);
    showToast(`Guardado en Unity: ${data.path} (${kb} KB)`);
  } catch (err) {
    console.error(err);
    showToast(`Error al guardar (${err.message}). Verificá que start.ps1 esté abierto.`, 'error', 4500);
  }
}

async function exportVisibleGridToUnity() {
  const list = getFilteredModels(activeGridFilter);
  if (list.length === 0) return;

  btnExportAll.disabled = true;
  let okCount = 0;
  let totalBytes = 0;

  try {
    for (let i = 0; i < list.length; i++) {
      const entry = list[i];
      showToast(`Exportando ${i + 1}/${list.length}: ${entry.label}...`, 'ok', 0);
      const data = await sendEntryToUnity(entry);
      okCount++;
      totalBytes += data.bytes;
    }
    const kb = (totalBytes / 1024).toFixed(0);
    showToast(`¡${okCount} modelos exportados a Unity! (${kb} KB totales)`, 'ok', 4500);
  } catch (err) {
    console.error(err);
    showToast(`Exportación detenida (${okCount}/${list.length}): ${err.message}`, 'error', 5000);
  } finally {
    btnExportAll.disabled = false;
  }
}

async function downloadGlb() {
  if (!currentEntry) return;
  try {
    const { buffer } = await buildExportBuffer(currentEntry);
    const blob = new Blob([buffer], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentEntry.id}.glb`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Descargado ${currentEntry.id}.glb (${(buffer.byteLength / 1024).toFixed(1)} KB)`);
  } catch (err) {
    console.error(err);
    showToast(`Error exportando GLB: ${err.message}`, 'error', 4500);
  }
}

function loadSingleModel(modelId, frameCam = true) {
  const entry = MODELS.find((m) => m.id === modelId) || MODELS[0];
  if (!entry) return;

  clearGlbPreview();
  stopPower();
  if (currentModel) {
    singleStage.remove(currentModel);
    disposeObject(currentModel);
  }
  if (boxHelper) {
    singleStage.remove(boxHelper);
    boxHelper.dispose();
  }

  currentEntry = entry;
  modelSelect.value = entry.id;
  localStorage.setItem('voxelStudio.selectedId', entry.id);

  zoneRow.classList.toggle('hidden', entry.category !== 'Enemies');
  turretDestRow.classList.toggle('hidden', entry.category !== 'Turrets');
  tileDestRow.classList.toggle('hidden', entry.category !== 'Tiles');
  impactDestRow.classList.toggle('hidden', entry.category !== 'Impacts');
  abilityDestRow.classList.toggle('hidden', entry.category !== 'Abilities');
  worldDestRow.classList.toggle('hidden', entry.category !== 'Shrines' && entry.category !== 'Props');
  worldDestRow.querySelector('.dest-pill').textContent = `Assets/Models/${entry.category}/`;
  if (entry.category === 'Enemies') {
    zoneSelect.value = entry.defaultZone || '';
  }

  const built = entry.build();
  currentModel = built.group;
  currentClips = built.animations || [];
  currentJointNames = built.joints || [];

  singleStage.add(currentModel);
  captureRestTransforms(currentModel);

  boxHelper = new THREE.BoxHelper(currentModel, 0xf5b942);
  boxHelper.visible = state.showBoundingBox;
  singleStage.add(boxHelper);

  mixer = new THREE.AnimationMixer(currentModel);
  activeAction = null;

  const metrics = analyzeModel(currentModel, currentClips);
  updateStatsHUD(metrics);
  applyWireframe(state.wireframe);

  rebuildAnimationUI();
  rebuildJointsUI();
  playClipByName(state.clip);

  if (frameCam && viewMode === 'single') {
    setSingleCameraPreset('frame');
  }
  refreshRealm();
}

function setSingleCameraPreset(preset) {
  if (!currentModel) return;
  const box = new THREE.Box3().setFromObject(currentModel);
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);

  const radius = Math.max(size.x, size.y, size.z, currentEntry?.previewRadius || 1.0);
  const dist = radius * 2.15;
  if (currentEntry?.category === 'Impacts' || currentEntry?.category === 'Abilities') {
    controls.target.set(0, Math.max(0.35, center.y), 0);
  } else {
    controls.target.copy(center);
  }

  switch (preset) {
    case 'front':
      camera.position.set(center.x, center.y, center.z + dist);
      break;
    case 'back':
      camera.position.set(center.x, center.y, center.z - dist);
      break;
    case 'side':
      camera.position.set(center.x + dist, center.y, center.z);
      break;
    case 'top':
      camera.position.set(center.x, center.y + dist * 1.35, center.z + 0.01);
      break;
    case 'game':
      camera.position.set(center.x + dist * 0.9, center.y + dist * 1.45, center.z + dist * 1.15);
      break;
    case 'frame':
    default:
      camera.position.set(center.x + dist * 0.65, center.y + dist * 0.45, center.z + dist * 0.95);
      break;
  }
  controls.update();
}

// ============================================================================
// CAMBIO DE MODO (GRILLA <-> INDIVIDUAL <-> SIMULACIÓN + UI <-> ENTRADA + HUB)
// ============================================================================
/** El botón de reino solo aparece si hay tiles a la vista. La simulación maneja el suyo. */
function refreshRealm() {
  const single = viewMode === 'single';
  const has = single ? currentEntry?.category === 'Tiles' : viewMode === 'grid' && gridItems.some((i) => i.entry.category === 'Tiles');
  realmGroup.classList.toggle('hidden', !has);
  btnRealm.textContent = `Reino: ${shadowRealm ? 'Shadow' : 'Mortal'}`;
  btnRealm.classList.toggle('active', shadowRealm);
  btnRealm.setAttribute('aria-pressed', shadowRealm);
  if (viewMode === 'game' || viewMode === 'synergy' || viewMode === 'zones' || viewMode === 'deaths' || viewMode === 'intro') return;
  realmGround.uShadow.value = has && shadowRealm ? 1 : 0;
  // Una celda sola queda sobre un tramo del mapa que tiene grietas
  realmGround.uOrigin.value.set(single ? -5 : 0, single ? 4 : 0);
}

function setViewMode(mode, focusModelId = null) {
  if (!['grid', 'single', 'game', 'hub', 'vfx', 'synergy', 'zones', 'deaths', 'intro'].includes(mode)) mode = 'grid';
  if (viewMode === 'game' && mode !== 'game') {
    gameSim.exit();
  }
  if (viewMode === 'hub' && mode !== 'hub') {
    hubSim.exit();
  }
  if (viewMode === 'vfx' && mode !== 'vfx') {
    vfxEditor.exit();
  }
  if (viewMode === 'synergy' && mode !== 'synergy') {
    synergyLab.exit();
  }
  if (viewMode === 'zones' && mode !== 'zones') {
    zonesLab.exit();
  }
  if (viewMode === 'deaths' && mode !== 'deaths') {
    deathLab.exit();
  }
  if (viewMode === 'intro' && mode !== 'intro') {
    intro.exit();
  }

  viewMode = mode;
  localStorage.setItem('voxelStudio.viewMode', mode);

  const isGrid = mode === 'grid';
  const isSingle = mode === 'single';
  const isGame = mode === 'game';
  const isHub = mode === 'hub';
  const isVfx = mode === 'vfx';
  const isSynergy = mode === 'synergy';
  const isZones = mode === 'zones';
  const isDeaths = mode === 'deaths';
  const isIntro = mode === 'intro';
  const isFullSim = isGame || isHub || isVfx || isSynergy || isZones || isDeaths || isIntro;

  singleStage.visible = isSingle;
  gridStage.visible = isGrid;

  btnModeGrid.classList.toggle('active', isGrid);
  btnModeSingle.classList.toggle('active', isSingle);
  btnModeGame.classList.toggle('active', isGame);
  btnModeHub.classList.toggle('active', isHub);
  btnModeVfx.classList.toggle('active', isVfx);
  btnModeSynergy.classList.toggle('active', isSynergy);
  btnModeZones.classList.toggle('active', isZones);
  btnModeDeaths.classList.toggle('active', isDeaths);
  btnModeIntro.classList.toggle('active', isIntro);
  gridFiltersEl.classList.toggle('hidden', !isGrid);

  hudEl.classList.toggle('hidden', isFullSim);
  toolbarEl.classList.toggle('hidden', isFullSim);
  gui.domElement.style.display = isFullSim ? 'none' : '';

  hudSingleEl.classList.toggle('hidden', !isSingle);
  hudGridEl.classList.toggle('hidden', !isGrid);
  actionsSingleEl.classList.toggle('hidden', !isSingle);
  actionsGridEl.classList.toggle('hidden', !isGrid);

  if (isIntro) {
    intro.enter();
  } else if (isDeaths) {
    deathLab.enter();
  } else if (isZones) {
    zonesLab.enter();
  } else if (isSynergy) {
    synergyLab.enter();
  } else if (isVfx) {
    vfxEditor.enter();
  } else if (isHub) {
    hubSim.enter();
  } else if (isGame) {
    gameSim.enter();
  } else if (isGrid) {
    fAnim.hide();
    fJoints.hide();
    buildGridShowcase(activeGridFilter);
  } else {
    fAnim.show();
    fJoints.show();
    if (focusModelId) {
      loadSingleModel(focusModelId, true);
    } else if (!currentModel) {
      loadSingleModel(modelSelect.value, true);
    } else {
      setSingleCameraPreset('frame');
    }
  }
  refreshRealm();
}

// ============================================================================
// INTERACCIÓN EN GRILLA (HOVER + CLIC PARA INSPECCIONAR)
// ============================================================================
function updatePointer(ev) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
}

renderer.domElement.addEventListener('pointermove', (ev) => {
  if (viewMode !== 'grid' && viewMode !== 'game' && viewMode !== 'synergy' && viewMode !== 'zones') return;
  updatePointer(ev);
  raycaster.setFromCamera(pointer, camera);
  if (viewMode === 'game') {
    gameSim.handlePointerMove(raycaster);
    return;
  }
  if (viewMode === 'synergy') {
    synergyLab.handlePointerMove(raycaster);
    return;
  }
  if (viewMode === 'zones') {
    zonesLab.handlePointerMove(raycaster);
    return;
  }

  const hitboxes = gridItems.map((i) => i.hitbox);
  const hits = raycaster.intersectObjects(hitboxes, false);
  const nextHover = hits.length > 0 ? hits[0].object.userData.gridItem : null;

  if (hoveredGridItem !== nextHover) {
    if (hoveredGridItem) {
      hoveredGridItem.pedestalMat.color.copy(hoveredGridItem.baseColor);
    }
    hoveredGridItem = nextHover;
    if (hoveredGridItem) {
      hoveredGridItem.pedestalMat.color.setHex(0x36496b);
      renderer.domElement.style.cursor = 'pointer';
      const e = hoveredGridItem.entry;
      gridHoverCard.innerHTML = `
        <strong>${e.label}</strong><br/>
        <span class="hover-sub">${e.group} · ${hoveredGridItem.tris.toLocaleString('es-AR')} tris · ${hoveredGridItem.size.y.toFixed(2)}m alto</span><br/>
        <span style="color:#8db7ff;font-size:11px">Clic para inspeccionar en detalle →</span>
      `;
      gridHoverCard.classList.remove('hidden');
    } else {
      renderer.domElement.style.cursor = 'default';
      gridHoverCard.classList.add('hidden');
    }
  }
});

renderer.domElement.addEventListener('pointerdown', (ev) => {
  pointerDownPos = { x: ev.clientX, y: ev.clientY };
});

renderer.domElement.addEventListener('pointerup', (ev) => {
  const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
  if (dist > 6) return; // Fue arrastre de OrbitControls, no clic

  if (viewMode === 'game') {
    updatePointer(ev);
    raycaster.setFromCamera(pointer, camera);
    gameSim.handleClick(raycaster);
    return;
  }

  if (viewMode === 'synergy') {
    updatePointer(ev);
    raycaster.setFromCamera(pointer, camera);
    synergyLab.handleClick(raycaster);
    return;
  }

  if (viewMode === 'zones') {
    updatePointer(ev);
    raycaster.setFromCamera(pointer, camera);
    zonesLab.handleClick(raycaster);
    return;
  }

  if (viewMode !== 'grid') return;

  updatePointer(ev);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(gridItems.map((i) => i.hitbox), false);
  if (hits.length > 0) {
    const clicked = hits[0].object.userData.gridItem;
    renderer.domElement.style.cursor = 'default';
    setViewMode('single', clicked.entry.id);
  }
});

// ============================================================================
// INICIALIZACIÓN DE SELECTORES, BOTONES Y ATAJOS
// ============================================================================
const groupsOrder = ['Zona 1', 'Zona 2', 'Zona 3', 'Zona 4', 'Zona 5', 'Final', 'Torretas', 'Tiles', 'Impactos', 'Habilidades', 'Santuarios', 'Decorado'];
for (const gName of groupsOrder) {
  const optGroup = document.createElement('optgroup');
  optGroup.label = gName;
  MODELS.filter((m) => m.group === gName).forEach((m) => {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = m.label;
    optGroup.appendChild(opt);
  });
  modelSelect.appendChild(optGroup);
}

const savedId = localStorage.getItem('voxelStudio.selectedId');
const initialId = MODELS.some((m) => m.id === savedId) ? savedId : MODELS[0].id;
modelSelect.value = initialId;
modelSelect.addEventListener('change', () => loadSingleModel(modelSelect.value, true));

function stepModel(delta) {
  const idx = MODELS.findIndex((m) => m.id === (currentEntry?.id || modelSelect.value));
  const nextIdx = (idx + delta + MODELS.length) % MODELS.length;
  loadSingleModel(MODELS[nextIdx].id, true);
}

btnPrev.addEventListener('click', () => stepModel(-1));
btnNext.addEventListener('click', () => stepModel(1));

window.addEventListener('keydown', (ev) => {
  if (ev.target.tagName === 'SELECT' || ev.target.tagName === 'INPUT') return;
  if (ev.key.toLowerCase() === 'h' && (viewMode === 'game' || viewMode === 'hub' || viewMode === 'synergy' || viewMode === 'zones' || viewMode === 'deaths' || viewMode === 'intro')) {
    document.body.classList.toggle('clean-ui');
    return;
  }
  if (viewMode === 'game') {
    gameSim.handleKeyDown(ev);
    return;
  }
  if (viewMode === 'intro') {
    intro.handleKeyDown(ev);
    return;
  }
  if (viewMode !== 'single') return;
  if (ev.key === 'ArrowLeft') stepModel(-1);
  if (ev.key === 'ArrowRight') stepModel(1);
});

btnModeGrid.addEventListener('click', () => setViewMode('grid'));
btnModeSingle.addEventListener('click', () => setViewMode('single'));
btnModeGame.addEventListener('click', () => setViewMode('game'));
btnModeHub.addEventListener('click', () => setViewMode('hub'));
btnModeVfx.addEventListener('click', () => setViewMode('vfx'));
btnModeSynergy.addEventListener('click', () => setViewMode('synergy'));
btnModeZones.addEventListener('click', () => setViewMode('zones'));
btnModeDeaths.addEventListener('click', () => setViewMode('deaths'));
btnModeIntro.addEventListener('click', () => setViewMode('intro'));

document.querySelectorAll('#grid-filters .pill').forEach((pill) => {
  pill.classList.toggle('active', pill.dataset.filter === activeGridFilter);
  pill.addEventListener('click', () => {
    document.querySelectorAll('#grid-filters .pill').forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    buildGridShowcase(pill.dataset.filter);
    refreshRealm();
  });
});

document.querySelectorAll('#toolbar button[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (viewMode === 'grid') frameGridCamera(btn.dataset.cam);
    else setSingleCameraPreset(btn.dataset.cam);
  });
});

btnTestGlb.addEventListener('click', toggleGlbPreview);
btnExportUnity.addEventListener('click', exportCurrentToUnity);
btnDownloadGlb.addEventListener('click', downloadGlb);
btnExportAll.addEventListener('click', exportVisibleGridToUnity);
btnRealm.addEventListener('click', () => {
  shadowRealm = !shadowRealm;
  refreshRealm();
});

gridAnimSelect.addEventListener('change', () => {
  gridAnimMode = gridAnimSelect.value;
  for (const item of gridItems) {
    applyGridItemAnim(item, gridAnimMode);
  }
});

btnGridAnim.addEventListener('click', () => {
  gridAnimate = !gridAnimate;
  btnGridAnim.textContent = gridAnimate ? 'Play' : 'Pausa';
  btnGridAnim.classList.toggle('active', gridAnimate);
});

// Auto-recarga cuando editás algún archivo en src/
let lastVersion = null;
async function pollVersion() {
  try {
    const res = await fetch('/api/version', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (lastVersion === null) lastVersion = data.version;
    else if (state.autoReload && data.version !== lastVersion) window.location.reload();
  } catch {
    // Ignorar si corre fuera de start.ps1
  }
}
setInterval(pollVersion, 1000);
pollVersion();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Loop principal
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);

  if (viewMode === 'intro') {
    intro.update(dt);
  } else if (viewMode === 'deaths') {
    deathLab.update(dt);
  } else if (viewMode === 'zones') {
    zonesLab.update(dt);
  } else if (viewMode === 'synergy') {
    synergyLab.update(dt);
  } else if (viewMode === 'vfx') {
    vfxEditor.update(dt);
  } else if (viewMode === 'hub') {
    hubSim.update(dt);
  } else if (viewMode === 'game') {
    gameSim.update(dt);
  } else if (viewMode === 'single') {
    if (state.playing) {
      const scaledDt = dt * state.speed;
      if (powerShow) movePower(scaledDt);
      else mixer?.update(scaledDt);
      glbPreviewMixer?.update(scaledDt);
    }
    if (boxHelper && boxHelper.visible) boxHelper.update();
  } else if (gridAnimate) {
    for (const item of gridItems) {
      item.mixer.update(dt);
    }
  }

  if (viewMode !== 'game' && viewMode !== 'intro') realmGround.uTime.value += dt;
  controls.update();
  renderer.render(scene, camera);
}

// Cargar modelo inicial + modo guardado (por defecto Grilla Completa)
loadSingleModel(initialId, false);
setViewMode(viewMode);
animate();
