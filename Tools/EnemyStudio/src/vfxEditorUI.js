import * as THREE from 'three';
import {
  BUILTIN_VFX_TEMPLATES,
  LAYER_TYPES,
  buildVfxFromSpec,
  cloneSpec,
  createDefaultLayer,
} from './vfxEditorEngine.js';
import { buildGoblinMinion } from './models/enemiesZone1.js';
import { buildCaballeroNegro } from './models/enemiesZone2.js';
import { buildBasicTurret } from './models/turretsCore.js';

const LOCAL_STORAGE_KEY = 'voxelStudio.customVfxPresets.v1';

/**
 * Controlador completo de la pestaña "✨ Editor VFX" en EnemyStudio:
 *  - Escena 3D dedicada con referencias fantasma (enemigo / caballero / torreta), grilla 1m y flecha +Z
 *  - Gestión de capas en vivo + inspector paramétrico con sliders y color pickers
 *  - Timeline interactivo con scrubber, cámara lenta y marcador visual del nodo Release
 *  - Guardado persistente de presets JSON en disco (/api/vfx-presets) + Exportación directa .glb a Unity
 */
export function createVfxEditorController({
  scene,
  camera,
  controls,
  exporter,
  gltfLoader,
  showToast,
  disposeObject,
}) {
  // --- Escena 3D propia ---
  const stage = new THREE.Group();
  stage.name = 'VfxEditorStage';
  stage.visible = false;
  scene.add(stage);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(10, 48),
    new THREE.MeshStandardMaterial({ color: 0x161b26, roughness: 0.95, metalness: 0.0 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.004;
  floor.receiveShadow = true;
  stage.add(floor);

  const grid = new THREE.GridHelper(12, 12, 0x4f8cff, 0x263044);
  grid.position.y = 0.001;
  stage.add(grid);

  const axes = new THREE.AxesHelper(1.1);
  axes.position.y = 0.005;
  stage.add(axes);

  // Flecha +Z indicando de dónde viene el proyectil (rebote sale hacia -Z)
  const zArrow = new THREE.ArrowHelper(
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(0, 0.015, 0),
    1.25,
    0x45b8ff,
    0.2,
    0.13
  );
  stage.add(zArrow);

  // Indicador visual del instante Release (NO se exporta al .glb)
  const releaseRingMat = new THREE.MeshBasicMaterial({
    color: 0xffd54a,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const releaseRing = new THREE.Mesh(new THREE.RingGeometry(0.85, 0.96, 36), releaseRingMat);
  releaseRing.rotation.x = -Math.PI / 2;
  releaseRing.position.y = 0.012;
  stage.add(releaseRing);

  const refContainer = new THREE.Group();
  stage.add(refContainer);

  const modelContainer = new THREE.Group();
  stage.add(modelContainer);

  const glbPreviewContainer = new THREE.Group();
  stage.add(glbPreviewContainer);

  // --- Estado ---
  let active = false;
  let spec = cloneSpec(BUILTIN_VFX_TEMPLATES[1].spec); // Arranca en BasicImpact para ver algo vivo al instante!
  let selectedLayerId = spec.layers[0]?.id || null;
  let savedPresets = []; // Array de specs guardados en disco / localStorage

  let currentModel = null;
  let currentClip = null;
  let mixer = null;
  let action = null;

  let glbPreviewGroup = null;
  let glbPreviewMixer = null;
  let glbPreviewAction = null;

  let playing = true;
  let speed = 1.0;
  let currentTime = 0;
  let refMode = 'none';
  let isScrubbing = false;

  // --- DOM ---
  const overlayEl = document.getElementById('vfx-editor-overlay');
  const presetSelect = document.getElementById('ve-preset-select');
  const btnNew = document.getElementById('ve-btn-new');
  const btnSavePreset = document.getElementById('ve-btn-save-preset');
  const btnDeletePreset = document.getElementById('ve-btn-delete-preset');
  const btnExportJson = document.getElementById('ve-btn-export-json');
  const btnImportJson = document.getElementById('ve-btn-import-json');
  const fileImportJson = document.getElementById('ve-file-import-json');

  const inputName = document.getElementById('ve-name');
  const selectCategory = document.getElementById('ve-category');
  const selectClipType = document.getElementById('ve-clip-type');
  const inputDuration = document.getElementById('ve-duration');
  const labelDuration = document.getElementById('ve-duration-val');
  const checkRelease = document.getElementById('ve-use-release');
  const rowReleaseTime = document.getElementById('ve-release-row');
  const inputReleaseTime = document.getElementById('ve-release-time');
  const labelReleaseTime = document.getElementById('ve-release-val');
  const selectRef = document.getElementById('ve-ref-select');

  const layerListEl = document.getElementById('ve-layer-list');
  const addLayerBtns = document.querySelectorAll('#ve-add-layers button[data-add-layer]');
  const inspectorTitleEl = document.getElementById('ve-inspector-title');
  const inspectorBodyEl = document.getElementById('ve-inspector-body');

  const btnPlay = document.getElementById('ve-btn-play');
  const btnRewind = document.getElementById('ve-btn-rewind');
  const timelineRange = document.getElementById('ve-timeline');
  const releaseMarkerEl = document.getElementById('ve-release-marker');
  const timeReadoutEl = document.getElementById('ve-time-readout');
  const speedBtns = document.querySelectorAll('#vfx-editor-overlay button[data-ve-speed]');
  const camBtns = document.querySelectorAll('#vfx-editor-overlay button[data-ve-cam]');

  const statsEl = document.getElementById('ve-stats');
  const btnTestGlb = document.getElementById('ve-btn-test-glb');
  const btnExportUnity = document.getElementById('ve-btn-export-unity');
  const btnDownloadGlb = document.getElementById('ve-btn-download-glb');

  // --- Utilidades ---
  function clearContainer(container) {
    while (container.children.length > 0) {
      const c = container.children[0];
      container.remove(c);
      disposeObject(c);
    }
  }

  function makeGhostMaterial() {
    return new THREE.MeshStandardMaterial({
      color: 0x7aa2d8,
      transparent: true,
      opacity: 0.28,
      roughness: 0.7,
      metalness: 0.0,
      depthWrite: false,
    });
  }

  function setReferenceModel(mode) {
    refMode = mode;
    clearContainer(refContainer);
    if (mode === 'none') return;

    let built = null;
    if (mode === 'enemy') built = buildGoblinMinion();
    else if (mode === 'knight') built = buildCaballeroNegro();
    else if (mode === 'turret') built = buildBasicTurret();
    if (!built) return;

    const ghostMat = makeGhostMaterial();
    built.group.traverse((o) => {
      if (o.isMesh) {
        o.material = ghostMat;
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
    refContainer.add(built.group);
  }

  function clearGlbPreview() {
    clearContainer(glbPreviewContainer);
    glbPreviewGroup = null;
    glbPreviewMixer = null;
    glbPreviewAction = null;
    btnTestGlb.classList.remove('active');
  }

  function computeMaxRadius() {
    let r = 1.1;
    for (const l of spec.layers || []) {
      if (!l.enabled) continue;
      if (l.type === 'ring' || l.type === 'dome') r = Math.max(r, Number(l.radius) || 1);
      if (l.type === 'shards') r = Math.max(r, (Number(l.speed) || 1) * 0.7);
    }
    return r;
  }

  function setCameraPreset(preset = 'frame') {
    const r = computeMaxRadius();
    const dist = Math.max(2.6, r * 2.15);
    const ty = r > 3 ? 0.5 : 0.45;
    controls.target.set(0, ty, 0);

    switch (preset) {
      case 'front':
        camera.position.set(0, ty + dist * 0.18, dist);
        break;
      case 'side':
        camera.position.set(dist, ty + dist * 0.22, 0);
        break;
      case 'top':
        camera.position.set(0, dist * 1.35, 0.05);
        break;
      case 'frame':
      default:
        camera.position.set(dist * 0.65, ty + dist * 0.52, dist * 0.9);
        break;
    }
    controls.update();
  }

  function countStats(root, clips) {
    let tris = 0;
    let meshes = 0;
    root.traverse((o) => {
      if (o.isMesh) {
        meshes++;
        const g = o.geometry;
        if (g.index) tris += g.index.count / 3;
        else if (g.attributes.position) tris += g.attributes.position.count / 3;
      }
    });
    return { tris: Math.round(tris), meshes, clips: clips.length };
  }

  function rebuildPreview(preserveTime = true) {
    const prevT = currentTime;
    clearContainer(modelContainer);
    clearGlbPreview();

    const built = buildVfxFromSpec(spec);
    currentModel = built.group;
    currentClip = built.animations[0] || null;
    modelContainer.add(currentModel);

    mixer = new THREE.AnimationMixer(currentModel);
    action = null;
    if (currentClip) {
      action = mixer.clipAction(currentClip);
      action.reset().play();
      const targetT = preserveTime ? prevT % currentClip.duration : 0;
      currentTime = targetT;
      action.time = targetT;
      mixer.update(0);
    }

    const st = countStats(currentModel, built.animations);
    const destFolder = spec.category === 'Abilities' ? 'Abilities' : 'Impacts';
    statsEl.textContent = `${st.tris} tris · ${st.meshes} meshes · ${spec.clipType} · Assets/Models/${destFolder}/${spec.name || 'CustomVfx'}.glb`;
    updateTimelineUI();
  }

  function updateTimelineUI() {
    const dur = Math.max(0.15, Number(spec.duration) || 0.6);
    timelineRange.max = String(dur);
    timelineRange.value = String(Math.min(dur, currentTime));
    timeReadoutEl.textContent = `${currentTime.toFixed(2)}s / ${dur.toFixed(2)}s`;

    if (spec.useRelease && spec.clipType !== 'Loop') {
      const pct = Math.max(0, Math.min(100, ((Number(spec.releaseTime) || 0) / dur) * 100));
      releaseMarkerEl.style.left = `${pct}%`;
      releaseMarkerEl.classList.remove('hidden');
    } else {
      releaseMarkerEl.classList.add('hidden');
    }
  }

  function updateReleaseIndicator() {
    if (!spec.useRelease || spec.clipType === 'Loop') {
      releaseRingMat.opacity = 0;
      return;
    }
    const relT = Number(spec.releaseTime) || 0;
    const delta = currentTime - relT;
    if (delta >= 0 && delta <= 0.1) {
      const k = 1 - delta / 0.1;
      releaseRingMat.opacity = k * 0.85;
      const sc = 0.8 + (1 - k) * 0.55;
      releaseRing.scale.setScalar(sc);
    } else {
      releaseRingMat.opacity = 0;
    }
  }

  // --- Sync UI Global ---
  function syncGlobalControls() {
    inputName.value = spec.name || 'CustomVfx';
    selectCategory.value = spec.category === 'Abilities' ? 'Abilities' : 'Impacts';
    selectClipType.value = spec.clipType === 'Loop' ? 'Loop' : 'Play';
    const dur = Number(spec.duration) || 0.6;
    inputDuration.value = String(dur);
    labelDuration.textContent = `${dur.toFixed(2)}s`;

    const isLoop = spec.clipType === 'Loop';
    checkRelease.checked = Boolean(spec.useRelease) && !isLoop;
    checkRelease.disabled = isLoop;
    rowReleaseTime.classList.toggle('hidden', isLoop || !checkRelease.checked);

    inputReleaseTime.max = String(Math.max(0.05, dur - 0.02));
    const rel = Math.min(dur - 0.02, Math.max(0.01, Number(spec.releaseTime) || 0.04));
    spec.releaseTime = rel;
    inputReleaseTime.value = String(rel);
    labelReleaseTime.textContent = `${rel.toFixed(2)}s`;
  }

  // --- Render lista de capas ---
  function renderLayerList() {
    layerListEl.innerHTML = '';
    if (!spec.layers || spec.layers.length === 0) {
      layerListEl.innerHTML = `<div class="ve-empty">Sin capas todavía.<br/>Usá los botones de abajo para sumar Flash, Núcleo, Esquirlas, Ondas, etc.</div>`;
      return;
    }

    spec.layers.forEach((layer, idx) => {
      const def = LAYER_TYPES[layer.type] || { icon: '◆', label: layer.type };
      const row = document.createElement('div');
      row.className = `ve-layer-item${layer.id === selectedLayerId ? ' active' : ''}${layer.enabled === false ? ' muted' : ''}`;
      row.innerHTML = `
        <button class="ve-l-eye" title="Mostrar / ocultar capa">${layer.enabled === false ? '○' : '👁'}</button>
        <span class="ve-l-icon">${def.icon}</span>
        <span class="ve-l-name">${layer.name || def.label}</span>
        <span class="ve-l-swatch" style="background:${layer.color || '#45b8ff'}"></span>
        <button class="ve-l-dup" title="Duplicar capa">⧉</button>
        <button class="ve-l-del" title="Eliminar capa">✕</button>
      `;

      row.addEventListener('click', (ev) => {
        if (ev.target.closest('button')) return;
        selectedLayerId = layer.id;
        renderLayerList();
        renderLayerInspector();
      });

      row.querySelector('.ve-l-eye').addEventListener('click', () => {
        layer.enabled = layer.enabled === false;
        renderLayerList();
        rebuildPreview(true);
      });

      row.querySelector('.ve-l-dup').addEventListener('click', () => {
        const copy = cloneSpec(layer);
        copy.id = `${layer.type}_${Math.random().toString(36).slice(2, 7)}`;
        copy.name = `${layer.name || def.label} (copia)`;
        if ('seed' in copy) copy.seed = (Number(copy.seed) || 1) + 7;
        spec.layers.splice(idx + 1, 0, copy);
        selectedLayerId = copy.id;
        renderLayerList();
        renderLayerInspector();
        rebuildPreview(true);
      });

      row.querySelector('.ve-l-del').addEventListener('click', () => {
        spec.layers.splice(idx, 1);
        if (selectedLayerId === layer.id) {
          selectedLayerId = spec.layers[Math.min(idx, spec.layers.length - 1)]?.id || null;
        }
        renderLayerList();
        renderLayerInspector();
        rebuildPreview(true);
      });

      layerListEl.appendChild(row);
    });
  }

  // --- Helpers de controles del Inspector ---
  function addTextRow(container, label, value, onChange) {
    const div = document.createElement('div');
    div.className = 've-field';
    div.innerHTML = `<label>${label}</label><input type="text" value="${String(value || '').replace(/"/g, '&quot;')}" />`;
    div.querySelector('input').addEventListener('input', (e) => {
      onChange(e.target.value);
      renderLayerList();
    });
    container.appendChild(div);
  }

  function addSelectRow(container, label, value, options, onChange) {
    const div = document.createElement('div');
    div.className = 've-field';
    const optsHtml = options
      .map(([v, txt]) => `<option value="${v}"${v === value ? ' selected' : ''}>${txt}</option>`)
      .join('');
    div.innerHTML = `<label>${label}</label><select>${optsHtml}</select>`;
    div.querySelector('select').addEventListener('change', (e) => {
      onChange(e.target.value);
      rebuildPreview(true);
      renderLayerInspector();
    });
    container.appendChild(div);
  }

  function addColorRow(container, label, value, onChange) {
    const div = document.createElement('div');
    div.className = 've-field ve-color-field';
    const safeHex = /^#[0-9a-fA-F]{6}$/.test(value || '') ? value : '#45b8ff';
    div.innerHTML = `
      <label>${label}</label>
      <div class="ve-color-wrap">
        <input type="color" value="${safeHex}" />
        <span>${safeHex.toUpperCase()}</span>
      </div>
    `;
    const inp = div.querySelector('input');
    const span = div.querySelector('span');
    inp.addEventListener('input', (e) => {
      span.textContent = e.target.value.toUpperCase();
      onChange(e.target.value);
      renderLayerList();
      rebuildPreview(true);
    });
    container.appendChild(div);
  }

  function addSliderRow(container, label, value, min, max, step, unit, onChange) {
    const div = document.createElement('div');
    div.className = 've-field ve-slider-field';
    const decimals = step < 0.05 ? 2 : step < 1 ? 1 : 0;
    const num = Number(value ?? min);
    div.innerHTML = `
      <div class="ve-slider-head">
        <label>${label}</label>
        <span class="ve-val">${num.toFixed(decimals)}${unit}</span>
      </div>
      <input type="range" min="${min}" max="${max}" step="${step}" value="${num}" />
    `;
    const inp = div.querySelector('input');
    const valEl = div.querySelector('.ve-val');
    inp.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      valEl.textContent = `${v.toFixed(decimals)}${unit}`;
      onChange(v);
      rebuildPreview(true);
    });
    container.appendChild(div);
  }

  function addToggleRow(container, label, checked, onChange) {
    const div = document.createElement('div');
    div.className = 've-field ve-toggle-field';
    div.innerHTML = `<label><input type="checkbox"${checked ? ' checked' : ''} /> ${label}</label>`;
    div.querySelector('input').addEventListener('change', (e) => {
      onChange(e.target.checked);
      rebuildPreview(true);
    });
    container.appendChild(div);
  }

  function renderLayerInspector() {
    const layer = (spec.layers || []).find((l) => l.id === selectedLayerId);
    inspectorBodyEl.innerHTML = '';
    if (!layer) {
      inspectorTitleEl.textContent = 'Sin capa seleccionada';
      inspectorBodyEl.innerHTML = `<div class="ve-empty">Elegí una capa a la izquierda para editar sus parámetros.</div>`;
      return;
    }

    const def = LAYER_TYPES[layer.type] || { icon: '◆', label: layer.type };
    inspectorTitleEl.textContent = `${def.icon} ${def.label}`;
    const dur = Number(spec.duration) || 0.6;
    const isLoop = spec.clipType === 'Loop';

    addTextRow(inspectorBodyEl, 'Nombre de capa', layer.name, (v) => (layer.name = v));
    addColorRow(inspectorBodyEl, 'Color principal', layer.color, (v) => (layer.color = v));

    if (layer.type === 'core' && (layer.shape === 'fireball3' || layer.shape === 'slash')) {
      addColorRow(inspectorBodyEl, 'Color secundario', layer.color2 || '#ff6a1a', (v) => (layer.color2 = v));
      if (layer.shape === 'fireball3') {
        addColorRow(inspectorBodyEl, 'Color exterior', layer.color3 || '#d92418', (v) => (layer.color3 = v));
      }
    }
    if (layer.type === 'shards' || layer.type === 'loopParticles') {
      addColorRow(inspectorBodyEl, 'Color secundario', layer.color2 || '#9aa6b8', (v) => (layer.color2 = v));
    }

    addSliderRow(inspectorBodyEl, 'Brillo emisivo', layer.intensity ?? 1.8, 0.0, 3.5, 0.1, '', (v) => (layer.intensity = v));

    // Parámetros por tipo
    if (layer.type === 'flash') {
      addSliderRow(inspectorBodyEl, 'Tamaño (voxels)', layer.sizeV, 0.5, 10, 0.2, ' V', (v) => (layer.sizeV = v));
      addSliderRow(inspectorBodyEl, 'Estirado en Z', layer.stretchZ, 0.4, 8, 0.2, '×', (v) => (layer.stretchZ = v));
      addSliderRow(inspectorBodyEl, 'Escala pico', layer.peakScale, 0.4, 3.0, 0.05, '×', (v) => (layer.peakScale = v));
      addSliderRow(inspectorBodyEl, 'Altura Y', layer.offsetY, 0, 2.0, 0.05, 'm', (v) => (layer.offsetY = v));
    } else if (layer.type === 'core') {
      addSelectRow(inspectorBodyEl, 'Forma', layer.shape, [
        ['cross3d', 'Cruz 3D (Basic)'],
        ['cube', 'Cubo sólido'],
        ['fireball3', 'Bola de fuego 3 capas'],
        ['implosion', 'Implosión → Estallido (Rift)'],
        ['slash', 'Corte horizontal (Guillotine)'],
      ], (v) => (layer.shape = v));
      addSliderRow(inspectorBodyEl, 'Tamaño (voxels)', layer.sizeV, 0.8, 8, 0.2, ' V', (v) => (layer.sizeV = v));
      addSliderRow(inspectorBodyEl, 'Escala pico', layer.peakScale, 0.5, 3.0, 0.05, '×', (v) => (layer.peakScale = v));
      addSliderRow(inspectorBodyEl, 'Giro total', layer.spinDeg ?? 0, -540, 540, 15, '°', (v) => (layer.spinDeg = v));
      addSliderRow(inspectorBodyEl, 'Altura Y', layer.offsetY, 0, 2.0, 0.05, 'm', (v) => (layer.offsetY = v));
    } else if (layer.type === 'shards') {
      addSelectRow(inspectorBodyEl, 'Dirección', layer.direction, [
        ['reboundZ', 'Rebote hacia -Z (Estándar)'],
        ['pierceZ', 'Perforación hacia +Z (Sniper)'],
        ['radial', 'Explosión 360° (Fire/Mortar)'],
        ['upward', 'Ascendente (Alma/Energía)'],
      ], (v) => (layer.direction = v));
      addSliderRow(inspectorBodyEl, 'Cantidad', layer.count, 1, 24, 1, '', (v) => (layer.count = v));
      addSliderRow(inspectorBodyEl, 'Tamaño voxel', layer.voxelSize, 0.4, 3.0, 0.1, ' V', (v) => (layer.voxelSize = v));
      addSliderRow(inspectorBodyEl, 'Alargado en Z', layer.stretchZ, 0.5, 4.5, 0.1, '×', (v) => (layer.stretchZ = v));
      addSliderRow(inspectorBodyEl, 'Velocidad', layer.speed, 0.2, 5.0, 0.1, '', (v) => (layer.speed = v));
      addSliderRow(inspectorBodyEl, 'Dispersión', layer.spread, 0.1, 2.2, 0.05, '', (v) => (layer.spread = v));
      addSliderRow(inspectorBodyEl, 'Gravedad (- cae / + flota)', layer.gravity, -18, 10, 0.5, '', (v) => (layer.gravity = v));
      addSliderRow(inspectorBodyEl, 'Altura inicial Y', layer.offsetY, 0, 2.0, 0.05, 'm', (v) => (layer.offsetY = v));
    } else if (layer.type === 'ring') {
      addSelectRow(inspectorBodyEl, 'Plano', layer.plane, [
        ['XZ', 'Horizontal en el piso (XZ)'],
        ['XY', 'Vertical entrada bala (XY)'],
      ], (v) => (layer.plane = v));
      addSliderRow(inspectorBodyEl, 'Radio real (m)', layer.radius, 0.2, 6.5, 0.05, 'm', (v) => (layer.radius = v));
      addSliderRow(inspectorBodyEl, 'Bloques en aro', layer.count, 4, 32, 1, '', (v) => (layer.count = v));
      addSliderRow(inspectorBodyEl, 'Grosor voxel', layer.voxelSize, 0.4, 3.5, 0.1, ' V', (v) => (layer.voxelSize = v));
      addSliderRow(inspectorBodyEl, 'Escala inicio', layer.startScale, 0.05, 1.5, 0.05, '×', (v) => (layer.startScale = v));
      addSliderRow(inspectorBodyEl, 'Escala final', layer.endScale, 0.2, 2.0, 0.05, '×', (v) => (layer.endScale = v));
      addSliderRow(inspectorBodyEl, 'Altura Y', layer.offsetY, 0, 2.0, 0.05, 'm', (v) => (layer.offsetY = v));
      addSliderRow(inspectorBodyEl, 'Rotación', layer.spinDeg ?? 0, -360, 360, 15, '°', (v) => (layer.spinDeg = v));
      addToggleRow(inspectorBodyEl, 'Modo pulso (MortarMarker)', Boolean(layer.pulse), (v) => (layer.pulse = v));
    } else if (layer.type === 'smoke') {
      addSelectRow(inspectorBodyEl, 'Modo', layer.mode, [
        ['rising', 'Humo ascendente'],
        ['crater', 'Cráter / marca en el piso'],
      ], (v) => (layer.mode = v));
      addSliderRow(inspectorBodyEl, 'Cantidad', layer.count, 1, 16, 1, '', (v) => (layer.count = v));
      addSliderRow(inspectorBodyEl, 'Tamaño voxel', layer.voxelSize, 0.6, 5.0, 0.2, ' V', (v) => (layer.voxelSize = v));
      addSliderRow(inspectorBodyEl, 'Radio dispersión', layer.radius, 0.1, 2.5, 0.05, 'm', (v) => (layer.radius = v));
      if (layer.mode !== 'crater') {
        addSliderRow(inspectorBodyEl, 'Altura subida', layer.riseY, 0.2, 3.0, 0.05, 'm', (v) => (layer.riseY = v));
      }
      addSliderRow(inspectorBodyEl, 'Altura base Y', layer.offsetY, 0, 1.5, 0.02, 'm', (v) => (layer.offsetY = v));
    } else if (layer.type === 'lightning') {
      addSelectRow(inspectorBodyEl, 'Tipo de rayo', layer.mode, [
        ['radial', 'Mini rayos radiales (Tesla)'],
        ['beamZ', 'Rayo estirable 0 → +Z'],
      ], (v) => (layer.mode = v));
      addSliderRow(inspectorBodyEl, 'Cantidad', layer.count, 1, 8, 1, '', (v) => (layer.count = v));
      if (layer.mode !== 'beamZ') {
        addSliderRow(inspectorBodyEl, 'Largo (voxels)', layer.lengthV, 3, 18, 1, ' V', (v) => (layer.lengthV = v));
      }
      addSliderRow(inspectorBodyEl, 'Altura Y', layer.offsetY, 0, 2.0, 0.05, 'm', (v) => (layer.offsetY = v));
      addToggleRow(inspectorBodyEl, 'Parpadeo (1→0→1)', layer.flicker !== false, (v) => (layer.flicker = v));
    } else if (layer.type === 'loopParticles') {
      addSelectRow(inspectorBodyEl, 'Forma partícula', layer.shape, [
        ['flame', 'Llamitas (FireBurn)'],
        ['cross', 'Cruces (Heal / Purifier)'],
        ['arrow', 'Flechas hacia arriba (Speed)'],
        ['spiral', 'Espiral ascendente (SelfHeal)'],
        ['beamZ', 'Flujo estirable 0 → +Z (SoulDrain)'],
        ['spark', 'Chispas / brasas'],
      ], (v) => (layer.shape = v));
      addSliderRow(inspectorBodyEl, 'Cantidad', layer.count, 2, 14, 1, '', (v) => (layer.count = v));
      addSliderRow(inspectorBodyEl, 'Huella (voxels)', layer.footprintV, 2, 16, 0.5, ' V', (v) => (layer.footprintV = v));
      addSliderRow(inspectorBodyEl, 'Tamaño voxel', layer.voxelSize, 0.4, 2.8, 0.1, ' V', (v) => (layer.voxelSize = v));
      addSliderRow(inspectorBodyEl, 'Altura subida', layer.riseY, 0.1, 2.4, 0.05, 'm', (v) => (layer.riseY = v));
      addSliderRow(inspectorBodyEl, 'Altura base Y', layer.offsetY, 0, 1.5, 0.05, 'm', (v) => (layer.offsetY = v));
    } else if (layer.type === 'dome') {
      addSelectRow(inspectorBodyEl, 'Comportamiento', layer.mode, [
        ['loop', 'Escudo girando (Loop)'],
        ['buildUp', 'Armado de abajo a arriba (ShieldUp)'],
        ['break', 'Estallido (ShieldBreak)'],
        ['pulseOut', 'Expansión radial (EMPBlast)'],
      ], (v) => (layer.mode = v));
      addSliderRow(inspectorBodyEl, 'Radio (m)', layer.radius, 0.25, 6.5, 0.05, 'm', (v) => (layer.radius = v));
      addSliderRow(inspectorBodyEl, 'Altura (m)', layer.height, 0.4, 4.5, 0.05, 'm', (v) => (layer.height = v));
      addSliderRow(inspectorBodyEl, 'Anillos altura', layer.rings, 2, 5, 1, '', (v) => (layer.rings = v));
      addSliderRow(inspectorBodyEl, 'Lados (6=hex)', layer.segments ?? 8, 6, 16, 1, '', (v) => (layer.segments = v));
      addSliderRow(inspectorBodyEl, 'Opacidad', layer.opacity ?? 0.75, 0.2, 1.0, 0.05, '', (v) => (layer.opacity = v));
    }

    // Timing de capa (en modo Play)
    if (!isLoop) {
      const sep = document.createElement('div');
      sep.className = 've-section-label';
      sep.textContent = 'Timing de la capa';
      inspectorBodyEl.appendChild(sep);

      addSliderRow(inspectorBodyEl, 'Inicio', layer.startT ?? 0, 0, Math.max(0.05, dur - 0.04), 0.01, 's', (v) => (layer.startT = v));
      if (layer.type === 'flash' || layer.type === 'core') {
        addSliderRow(inspectorBodyEl, 'Pico máximo', layer.peakT ?? dur * 0.25, 0.01, Math.max(0.05, dur - 0.02), 0.01, 's', (v) => (layer.peakT = v));
      }
      addSliderRow(inspectorBodyEl, 'Fin (desaparece)', layer.endT ?? dur, 0.03, dur, 0.01, 's', (v) => (layer.endT = v));
    }

    // Botón Seed aleatoria si aplica
    if ('seed' in layer) {
      const btnSeed = document.createElement('button');
      btnSeed.className = 've-seed-btn';
      btnSeed.textContent = `🎲 Variar patrón aleatorio (Seed: ${layer.seed})`;
      btnSeed.addEventListener('click', () => {
        layer.seed = Math.floor(Math.random() * 999) + 1;
        btnSeed.textContent = `🎲 Variar patrón aleatorio (Seed: ${layer.seed})`;
        rebuildPreview(true);
      });
      inspectorBodyEl.appendChild(btnSeed);
    }
  }

  // --- Presets (Disco + localStorage + Built-in) ---
  function loadLocalPresets() {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveLocalPresets(list) {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(list));
    } catch {}
  }

  async function refreshPresetsList() {
    const localList = loadLocalPresets();
    let diskList = [];
    try {
      const res = await fetch('/api/vfx-presets', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.presets)) diskList = data.presets;
      }
    } catch {}

    // Combinar disco + local sin duplicados (disco gana)
    const map = new Map();
    for (const p of localList) if (p?.name) map.set(p.name, p);
    for (const p of diskList) if (p?.name) map.set(p.name, p);
    savedPresets = Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));

    presetSelect.innerHTML = '';

    if (savedPresets.length > 0) {
      const ogSaved = document.createElement('optgroup');
      ogSaved.label = `💾 Mis Presets Guardados (${savedPresets.length})`;
      savedPresets.forEach((p) => {
        const opt = document.createElement('option');
        opt.value = `saved:${p.name}`;
        opt.textContent = `${p.name} (${p.category || 'Impacts'})`;
        ogSaved.appendChild(opt);
      });
      presetSelect.appendChild(ogSaved);
    }

    const ogBuilt = document.createElement('optgroup');
    ogBuilt.label = `✨ Plantillas Base (${BUILTIN_VFX_TEMPLATES.length})`;
    BUILTIN_VFX_TEMPLATES.forEach((tpl) => {
      const opt = document.createElement('option');
      opt.value = `tpl:${tpl.id}`;
      opt.textContent = tpl.label;
      ogBuilt.appendChild(opt);
    });
    presetSelect.appendChild(ogBuilt);
  }

  function loadSpec(newSpec, frameCam = true) {
    spec = cloneSpec(newSpec);
    selectedLayerId = spec.layers?.[0]?.id || null;
    syncGlobalControls();
    renderLayerList();
    renderLayerInspector();
    rebuildPreview(false);
    if (frameCam) setCameraPreset('frame');
  }

  async function saveCurrentPreset() {
    const safeName = (spec.name || '').replace(/[^a-zA-Z0-9_\-]/g, '');
    if (!safeName) {
      showToast('Poné un nombre válido al efecto antes de guardar.', 'error');
      return;
    }
    spec.name = safeName;
    syncGlobalControls();

    // Guardar en localStorage siempre
    const nextLocal = loadLocalPresets().filter((p) => p.name !== safeName);
    nextLocal.push(cloneSpec(spec));
    saveLocalPresets(nextLocal);

    // Intentar guardar en disco via start.ps1
    let savedToDisk = false;
    try {
      const res = await fetch(`/api/vfx-presets?name=${encodeURIComponent(safeName)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(spec, null, 2),
      });
      savedToDisk = res.ok;
    } catch {}

    await refreshPresetsList();
    presetSelect.value = `saved:${safeName}`;

    if (savedToDisk) {
      showToast(`Preset guardado en disco: presets/vfx/${safeName}.json`);
    } else {
      showToast(`Preset guardado en navegador. Reiniciá Abrir_EnemyStudio.bat para guardar también en disco.`, 'ok', 4500);
    }
  }

  async function deleteCurrentPreset() {
    const safeName = (spec.name || '').replace(/[^a-zA-Z0-9_\-]/g, '');
    if (!safeName) return;

    const nextLocal = loadLocalPresets().filter((p) => p.name !== safeName);
    saveLocalPresets(nextLocal);

    try {
      await fetch(`/api/vfx-presets?name=${encodeURIComponent(safeName)}`, { method: 'DELETE' });
    } catch {}

    await refreshPresetsList();
    showToast(`Preset "${safeName}" eliminado.`);
  }

  // --- Exportación GLB + Test GLB ---
  function buildCurrentGlbBuffer() {
    return new Promise((resolve, reject) => {
      const fresh = buildVfxFromSpec(spec);
      fresh.group.updateMatrixWorld(true);
      exporter.parse(
        fresh.group,
        (result) => {
          disposeObject(fresh.group);
          if (result instanceof ArrayBuffer) resolve({ buffer: result, clips: fresh.animations.length });
          else reject(new Error('El exportador no devolvió GLB binario.'));
        },
        (err) => {
          disposeObject(fresh.group);
          reject(err);
        },
        { binary: true, animations: fresh.animations }
      );
    });
  }

  async function toggleGlbTest() {
    if (glbPreviewGroup) {
      clearGlbPreview();
      return;
    }
    try {
      const { buffer } = await buildCurrentGlbBuffer();
      const gltf = await new Promise((resolve, reject) => gltfLoader.parse(buffer, '', resolve, reject));
      glbPreviewGroup = gltf.scene;
      const offsetX = Math.max(2.2, computeMaxRadius() * 1.9);
      glbPreviewGroup.position.set(offsetX, 0, 0);
      glbPreviewContainer.add(glbPreviewGroup);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.6, 0.72, 32),
        new THREE.MeshBasicMaterial({ color: 0x38d39f, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(offsetX, 0.01, 0);
      glbPreviewContainer.add(ring);

      glbPreviewMixer = new THREE.AnimationMixer(glbPreviewGroup);
      if (gltf.animations?.[0]) {
        glbPreviewAction = glbPreviewMixer.clipAction(gltf.animations[0]);
        glbPreviewAction.reset().play();
        glbPreviewAction.time = currentTime % gltf.animations[0].duration;
        glbPreviewMixer.update(0);
      }

      btnTestGlb.classList.add('active');
      const kb = (buffer.byteLength / 1024).toFixed(1);
      showToast(`GLB verificado (${kb} KB · ${gltf.animations.length} clip) — comparalo a la derecha (aro verde)`);
    } catch (err) {
      console.error(err);
      showToast(`Error probando GLB: ${err.message}`, 'error', 4500);
    }
  }

  async function exportToUnity() {
    const safeName = (spec.name || 'CustomVfx').replace(/[^a-zA-Z0-9_\-]/g, '');
    if (!safeName) {
      showToast('Poné un nombre válido al efecto.', 'error');
      return;
    }
    try {
      const { buffer } = await buildCurrentGlbBuffer();
      const cat = spec.category === 'Abilities' ? 'Abilities' : 'Impacts';
      const res = await fetch(`/api/export?name=${encodeURIComponent(safeName)}&category=${encodeURIComponent(cat)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: buffer,
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP ${res.status}`);
      }
      const data = await res.json();
      const kb = (data.bytes / 1024).toFixed(1);
      showToast(`Guardado en Unity: ${data.path} (${kb} KB)`);
    } catch (err) {
      console.error(err);
      showToast(`Error al exportar (${err.message}). Reiniciá Abrir_EnemyStudio.bat si lo tenías abierto.`, 'error', 5000);
    }
  }

  async function downloadGlb() {
    const safeName = (spec.name || 'CustomVfx').replace(/[^a-zA-Z0-9_\-]/g, '') || 'CustomVfx';
    try {
      const { buffer } = await buildCurrentGlbBuffer();
      const blob = new Blob([buffer], { type: 'model/gltf-binary' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeName}.glb`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Descargado ${safeName}.glb (${(buffer.byteLength / 1024).toFixed(1)} KB)`);
    } catch (err) {
      showToast(`Error descargando GLB: ${err.message}`, 'error');
    }
  }

  // --- Eventos UI ---
  presetSelect.addEventListener('change', () => {
    const val = presetSelect.value;
    if (val.startsWith('saved:')) {
      const name = val.slice(6);
      const found = savedPresets.find((p) => p.name === name);
      if (found) loadSpec(found, true);
    } else if (val.startsWith('tpl:')) {
      const id = val.slice(4);
      const found = BUILTIN_VFX_TEMPLATES.find((t) => t.id === id);
      if (found) loadSpec(found.spec, true);
    }
  });

  btnNew.addEventListener('click', () => {
    loadSpec(BUILTIN_VFX_TEMPLATES[0].spec, true);
    presetSelect.value = 'tpl:Blank';
    showToast('Efecto vacío listo — agregá capas abajo a la izquierda.');
  });

  btnSavePreset.addEventListener('click', saveCurrentPreset);
  btnDeletePreset.addEventListener('click', deleteCurrentPreset);

  btnExportJson.addEventListener('click', () => {
    const safeName = (spec.name || 'CustomVfx').replace(/[^a-zA-Z0-9_\-]/g, '') || 'CustomVfx';
    const blob = new Blob([JSON.stringify(spec, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}.vfx.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exportado ${safeName}.vfx.json`);
  });

  btnImportJson.addEventListener('click', () => fileImportJson.click());
  fileImportJson.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.layers)) {
        throw new Error('JSON de VFX inválido (falta array layers)');
      }
      loadSpec(parsed, true);
      showToast(`Importado preset: ${parsed.name || file.name}`);
    } catch (err) {
      showToast(`Error importando JSON: ${err.message}`, 'error', 4500);
    } finally {
      fileImportJson.value = '';
    }
  });

  inputName.addEventListener('input', () => {
    spec.name = inputName.value.replace(/[^a-zA-Z0-9_\-]/g, '');
    rebuildPreview(true);
  });

  selectCategory.addEventListener('change', () => {
    spec.category = selectCategory.value;
    rebuildPreview(true);
  });

  selectClipType.addEventListener('change', () => {
    spec.clipType = selectClipType.value;
    if (spec.clipType === 'Loop') spec.useRelease = false;
    syncGlobalControls();
    renderLayerInspector();
    rebuildPreview(false);
  });

  inputDuration.addEventListener('input', () => {
    const dur = parseFloat(inputDuration.value);
    spec.duration = dur;
    labelDuration.textContent = `${dur.toFixed(2)}s`;
    syncGlobalControls();
    renderLayerInspector();
    rebuildPreview(true);
  });

  checkRelease.addEventListener('change', () => {
    spec.useRelease = checkRelease.checked;
    syncGlobalControls();
    rebuildPreview(true);
  });

  inputReleaseTime.addEventListener('input', () => {
    spec.releaseTime = parseFloat(inputReleaseTime.value);
    labelReleaseTime.textContent = `${spec.releaseTime.toFixed(2)}s`;
    rebuildPreview(true);
  });

  selectRef.addEventListener('change', () => {
    setReferenceModel(selectRef.value);
  });

  addLayerBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.addLayer;
      const newLayer = createDefaultLayer(type);
      const dur = Number(spec.duration) || 0.6;
      if ('endT' in newLayer) newLayer.endT = Math.min(dur, newLayer.endT);
      if ('peakT' in newLayer) newLayer.peakT = Math.min(newLayer.endT - 0.01, newLayer.peakT);
      spec.layers.push(newLayer);
      selectedLayerId = newLayer.id;
      renderLayerList();
      renderLayerInspector();
      rebuildPreview(false);
    });
  });

  btnPlay.addEventListener('click', () => {
    playing = !playing;
    btnPlay.textContent = playing ? '⏸ Pausa' : '▶ Play';
    btnPlay.classList.toggle('active', playing);
  });

  btnRewind.addEventListener('click', () => {
    currentTime = 0;
    if (action && mixer) {
      action.time = 0;
      mixer.update(0);
    }
    if (glbPreviewAction && glbPreviewMixer) {
      glbPreviewAction.time = 0;
      glbPreviewMixer.update(0);
    }
    updateTimelineUI();
    updateReleaseIndicator();
  });

  timelineRange.addEventListener('pointerdown', () => (isScrubbing = true));
  timelineRange.addEventListener('pointerup', () => (isScrubbing = false));
  timelineRange.addEventListener('input', () => {
    const t = parseFloat(timelineRange.value);
    currentTime = t;
    if (action && mixer && currentClip) {
      action.time = Math.min(currentClip.duration - 0.0001, Math.max(0, t));
      mixer.update(0);
    }
    if (glbPreviewAction && glbPreviewMixer && currentClip) {
      glbPreviewAction.time = Math.min(currentClip.duration - 0.0001, Math.max(0, t));
      glbPreviewMixer.update(0);
    }
    updateTimelineUI();
    updateReleaseIndicator();
  });

  speedBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      speed = parseFloat(btn.dataset.veSpeed) || 1;
      speedBtns.forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  camBtns.forEach((btn) => {
    btn.addEventListener('click', () => setCameraPreset(btn.dataset.veCam));
  });

  btnTestGlb.addEventListener('click', toggleGlbTest);
  btnExportUnity.addEventListener('click', exportToUnity);
  btnDownloadGlb.addEventListener('click', downloadGlb);

  // --- Ciclo de vida del modo ---
  async function enter() {
    active = true;
    stage.visible = true;
    overlayEl.classList.remove('hidden');
    await refreshPresetsList();
    syncGlobalControls();
    renderLayerList();
    renderLayerInspector();
    rebuildPreview(false);
    setReferenceModel(selectRef.value || 'none');
    setCameraPreset('frame');
  }

  function exit() {
    active = false;
    stage.visible = false;
    overlayEl.classList.add('hidden');
    clearGlbPreview();
  }

  function update(dt) {
    if (!active) return;
    if (playing && !isScrubbing && currentClip && mixer && action) {
      const scaled = dt * speed;
      currentTime = (currentTime + scaled) % currentClip.duration;
      action.time = currentTime;
      mixer.update(0);
      if (glbPreviewAction && glbPreviewMixer) {
        glbPreviewAction.time = currentTime;
        glbPreviewMixer.update(0);
      }
      updateTimelineUI();
    }
    updateReleaseIndicator();
  }

  return { enter, exit, update };
}
