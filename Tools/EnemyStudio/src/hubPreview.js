import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { buildShadowRealmsHubDiorama } from './models/hubVoxel.js';
import { MAX_ACCOUNT_LEVEL } from './gameData.js';
import { createHubPanels } from './hubPanels.js';
import { fillIcons } from './uiKit.js';
import { drawLogo } from './voxelUi.js';
import { createGameMenus } from './gameMenus.js';
import { exportHubToUnity } from './hubExport.js';

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

const CAM_VIEWS = {
  title: {
    // Lo bastante lejos para que entren enteros los dos guardianes (11 m) y la puerta
    pos: new THREE.Vector3(0, 4.6, 21.5),
    target: new THREE.Vector3(0, 6.6, 2.2),
  },
  gateMid: {
    pos: new THREE.Vector3(0, 2.1, 4.2),
    target: new THREE.Vector3(0, 2.1, -6.5),
  },
  gatePass: {
    pos: new THREE.Vector3(0, 2.2, -1.6),
    target: new THREE.Vector3(0, 2.4, -12.0),
  },
  play: {
    pos: new THREE.Vector3(0, 6.2, -1.8),
    target: new THREE.Vector3(0, 2.7, -13.2),
  },
  progression: {
    pos: new THREE.Vector3(-42.0, 7.6, 3.2),
    target: new THREE.Vector3(-42.0, 1.5, -12.0),
  },
  loadout: {
    pos: new THREE.Vector3(42.0, 7.8, 3.6),
    target: new THREE.Vector3(42.0, 1.5, -11.6),
  },
};

export function createHubEntranceSimulator({ scene, camera, controls, lights, showToast, onLaunchGameMode }) {
  const hubStage = new THREE.Group();
  hubStage.name = 'ShadowRealms_HubStage';
  hubStage.visible = false;
  scene.add(hubStage);

  // Referencias DOM del overlay
  const overlay = document.getElementById('hub-ui-overlay');
  const titleScreen = document.getElementById('hub-title-screen');
  const hubTopNav = document.getElementById('hub-top-nav');
  const hubPlayActions = document.getElementById('hub-play-actions');
  const hubProgPanel = document.getElementById('hub-progression-panel');
  const hubLoadoutPanel = document.getElementById('hub-loadout-panel');

  const btnStart = document.getElementById('hub-btn-start');
  const btnExitTitle = document.getElementById('hub-btn-exit-title');
  const btnTabProg = document.getElementById('hub-tab-progression');
  const btnTabPlay = document.getElementById('hub-tab-play');
  const btnTabLoadout = document.getElementById('hub-tab-loadout');
  const btnHubSettings = document.getElementById('hub-btn-settings');
  const btnHubBackTitle = document.getElementById('hub-btn-back-title');
  const btnHubTutorial = document.getElementById('hub-btn-tutorial');
  const btnHubPlayNow = document.getElementById('hub-btn-play-now');

  const btnReplayIntro = document.getElementById('hub-ctrl-replay');
  const btnWatchCenter = document.getElementById('hub-ctrl-center');
  const btnWatchLeft = document.getElementById('hub-ctrl-leftwing');
  const btnWatchRight = document.getElementById('hub-ctrl-rightwing');
  const btnFreeCam = document.getElementById('hub-ctrl-freecam');
  const btnToggleUi = document.getElementById('hub-ctrl-hideui');
  const btnDownloadHub = document.getElementById('hub-ctrl-export');

  const state = {
    built: false,
    active: false,
    stage: 'title', // 'title' | 'entering' | 'play' | 'progression' | 'loadout'
    freeCam: false,
    uiHidden: false,
    introProgress: 0,
    gateOpen: 0, // 0 = cerrado, 1 = abierto
    time: 0,
    camGoalPos: CAM_VIEWS.title.pos.clone(),
    camGoalTarget: CAM_VIEWS.title.target.clone(),
  };

  let diorama = null;
  let savedEnv = null;

  const skyExterior = new THREE.Color(0x2e82c8);
  const skyInterior = new THREE.Color(0x161b26);
  const tmpColor = new THREE.Color();
  const tmpLight = new THREE.Color();

  function ensureBuilt() {
    if (state.built) return;
    state.built = true;
    diorama = buildShadowRealmsHubDiorama();
    hubStage.add(diorama.group);
  }

  function applyAtmosphere(interiorBlend) {
    if (!state.active) return;
    tmpColor.copy(skyExterior).lerp(skyInterior, interiorBlend);
    scene.background.copy(tmpColor);

    lights.hemiLight.color.setHex(0xe8f4ff).lerp(tmpLight.setHex(0xaec4e8), interiorBlend);
    lights.hemiLight.groundColor.setHex(0x5c4738).lerp(tmpLight.setHex(0x1a1e28), interiorBlend);
    lights.hemiLight.intensity = THREE.MathUtils.lerp(1.15, 0.72, interiorBlend);

    lights.sunLight.color.setHex(0xfff5e0).lerp(tmpLight.setHex(0xffe4c4), interiorBlend);
    lights.sunLight.intensity = THREE.MathUtils.lerp(2.25, 1.05, interiorBlend);
    lights.sunLight.position.set(14, 24, 18);

    lights.rimLight.color.setHex(0x7cb8ff).lerp(tmpLight.setHex(0x55d8ff), interiorBlend);
    lights.rimLight.intensity = THREE.MathUtils.lerp(0.55, 0.85, interiorBlend);
  }

  function syncUI() {
    const hideAllContent = state.uiHidden;
    const isTitle = state.stage === 'title';
    const isEntering = state.stage === 'entering';
    const isInHub = !isTitle && !isEntering;

    titleScreen.classList.toggle('hidden', hideAllContent || !isTitle);
    hubTopNav.classList.toggle('hidden', hideAllContent || !isInHub);
    hubPlayActions.classList.toggle('hidden', hideAllContent || state.stage !== 'play');
    if (state.stage === 'play') panels.renderStrip(strip);
    hubProgPanel.classList.toggle('hidden', hideAllContent || state.stage !== 'progression');
    hubLoadoutPanel.classList.toggle('hidden', hideAllContent || state.stage !== 'loadout');

    btnTabProg.classList.toggle('active', state.stage === 'progression');
    btnTabPlay.classList.toggle('active', state.stage === 'play');
    btnTabLoadout.classList.toggle('active', state.stage === 'loadout');

    btnFreeCam.classList.toggle('active', state.freeCam);
    btnToggleUi.classList.toggle('active', state.uiHidden);
    btnToggleUi.textContent = state.uiHidden ? 'Mostrar UI' : 'Ocultar UI';
  }

  function goToTitle(snap = true) {
    state.stage = 'title';
    state.uiHidden = false;
    state.freeCam = false;
    state.introProgress = 0;
    state.gateOpen = 0;
    state.camGoalPos.copy(CAM_VIEWS.title.pos);
    state.camGoalTarget.copy(CAM_VIEWS.title.target);
    if (snap) {
      camera.position.copy(CAM_VIEWS.title.pos);
      controls.target.copy(CAM_VIEWS.title.target);
      controls.update();
    }
    applyAtmosphere(0);
    syncUI();
  }

  function startEntranceSequence() {
    state.stage = 'entering';
    state.freeCam = false;
    state.introProgress = 0;
    syncUI();
      }

  function setHubTab(tab) {
    if (tab !== 'play') document.getElementById('hub-tools').open = false; // no tapa los paneles
    const prevStage = state.stage;
    if (tab === 'progression') panels.renderProgression();
    if (tab === 'loadout') panels.renderLoadout();
    state.stage = tab;
    state.freeCam = false;
    state.gateOpen = 1;
    const preset = CAM_VIEWS[tab] || CAM_VIEWS.play;
    state.camGoalPos.copy(preset.pos);
    state.camGoalTarget.copy(preset.target);

    // Como las 3 salas gigantes están aisladas entre sí, arrancamos la transición desde el umbral
    // de la sala elegida con un suave zoom-in (sin atravesar muros!).
    if (prevStage !== tab) {
      camera.position.set(preset.pos.x, preset.pos.y + 0.9, preset.pos.z + 2.6);
      controls.target.copy(preset.target);
      controls.update();
    }
    applyAtmosphere(1);
    syncUI();
  }

  // --- Paneles con datos reales (gameData.js) ---
  const panels = createHubPanels({
    progressionEl: hubProgPanel,
    loadoutEl: hubLoadoutPanel,
    onSaved: () => showToast('Loadout guardado: la Simulación ya lo usa', 'ok', 2200),
  });
  btnHubSettings.dataset.icon = 'gear';
  btnHubBackTitle.dataset.icon = 'exit';
  fillIcons(overlay);
  drawLogo(document.getElementById('hub-logo'));
  const menus = createGameMenus();
  const strip = document.getElementById('hub-loadout-strip');
  strip.addEventListener('click', (ev) => ev.target.closest('[data-open]') && setHubTab('loadout'));
  document.getElementById('hub-ctrl-clean').addEventListener('click', () => document.body.classList.add('clean-ui'));
  const levelSelect = document.getElementById('hub-ctrl-level');
  levelSelect.innerHTML = Array.from({ length: MAX_ACCOUNT_LEVEL }, (_, i) => `<option>${i + 1}</option>`).join('');
  levelSelect.value = String(panels.getLevel());
  levelSelect.addEventListener('change', () => panels.setLevel(Number(levelSelect.value)));

  // --- Eventos UI ---
  btnStart.addEventListener('click', startEntranceSequence);
  btnExitTitle.addEventListener('click', () => showToast('Salir del juego (demo Main Title)', 'ok', 1800));

  btnTabProg.addEventListener('click', () => setHubTab('progression'));
  btnTabPlay.addEventListener('click', () => setHubTab('play'));
  btnTabLoadout.addEventListener('click', () => setHubTab('loadout'));
  btnHubBackTitle.addEventListener('click', () => goToTitle(true));
  btnHubSettings.addEventListener('click', () => menus.openOptions());
  btnHubTutorial.addEventListener('click', () => showToast('El tutorial no está en esta demo', 'ok', 2800));
  btnHubPlayNow.addEventListener('click', () => {
    if (onLaunchGameMode) onLaunchGameMode();
  });
  // Controles de cámara / exportación abajo a la izquierda
  btnReplayIntro.addEventListener('click', () => goToTitle(true));
  btnWatchCenter.addEventListener('click', () => {
    state.uiHidden = true;
    setHubTab('play');
      });
  btnWatchLeft.addEventListener('click', () => {
    state.uiHidden = true;
    setHubTab('progression');
      });
  btnWatchRight.addEventListener('click', () => {
    state.uiHidden = true;
    setHubTab('loadout');
      });
  btnFreeCam.addEventListener('click', () => {
    state.freeCam = !state.freeCam;
    if (state.freeCam) {
      showToast('Cámara libre activada: arrastrá para orbitar y rueda para acercar', 'ok', 2400);
    }
    syncUI();
  });
  btnToggleUi.addEventListener('click', () => {
    state.uiHidden = !state.uiHidden;
    syncUI();
  });

  btnDownloadHub.addEventListener('click', () => {
    if (!diorama) return;
    const exporter = new GLTFExporter();
    exporter.parse(
      diorama.group,
      (res) => {
        if (!(res instanceof ArrayBuffer)) return;
        const blob = new Blob([res], { type: 'model/gltf-binary' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'ShadowRealms_TitleAndHub_Voxel.glb';
        a.click();
        URL.revokeObjectURL(url);
        showToast(`Descargado ShadowRealms_TitleAndHub_Voxel.glb (${(res.byteLength / 1024).toFixed(0)} KB)`, 'ok', 3200);
      },
      (err) => showToast(`Error exportando Hub: ${err.message}`, 'error', 3500),
      { binary: true }
    );
  });

  document.getElementById('hub-ctrl-unity').addEventListener('click', async () => {
    try {
      const { path, bytes } = await exportHubToUnity();
      showToast(`Exportado ${path} (${(bytes / 1024).toFixed(0)} KB)`, 'ok', 3200);
    } catch (err) {
      showToast(`Error exportando a Unity: ${err.message}`, 'error', 3500);
    }
  });

  // --- Ciclo de vida desde main.js ---
  function enter() {
    ensureBuilt();
    if (!state.active) {
      savedEnv = {
        bgHex: scene.background.getHex(),
        hemiColor: lights.hemiLight.color.getHex(),
        hemiGround: lights.hemiLight.groundColor.getHex(),
        hemiIntensity: lights.hemiLight.intensity,
        sunColor: lights.sunLight.color.getHex(),
        sunIntensity: lights.sunLight.intensity,
        sunPos: lights.sunLight.position.clone(),
        rimColor: lights.rimLight.color.getHex(),
        rimIntensity: lights.rimLight.intensity,
      };
    }
    state.active = true;
    hubStage.visible = true;
    overlay.classList.remove('hidden');
    goToTitle(true);
  }

  function exit() {
    if (!state.active) return;
    state.active = false;
    menus.close();
    hubStage.visible = false;
    overlay.classList.add('hidden');
    if (savedEnv) {
      scene.background.setHex(savedEnv.bgHex);
      lights.hemiLight.color.setHex(savedEnv.hemiColor);
      lights.hemiLight.groundColor.setHex(savedEnv.hemiGround);
      lights.hemiLight.intensity = savedEnv.hemiIntensity;
      lights.sunLight.color.setHex(savedEnv.sunColor);
      lights.sunLight.intensity = savedEnv.sunIntensity;
      lights.sunLight.position.copy(savedEnv.sunPos);
      lights.rimLight.color.setHex(savedEnv.rimColor);
      lights.rimLight.intensity = savedEnv.rimIntensity;
    }
  }

  function update(dt) {
    if (!state.active || !diorama) return;
    state.time += dt;

    // 1) Animación ambiente continua (Cristal colgante, hologramas de comando, nubes, constructores y tubos!)
    const { gateLeftPivot, gateRightPivot, obelisk, chains, motes, clouds, hubCyanLight, workers, conveyors, holoSpinLeft, holoSpinRight, sideHalls } = diorama.parts;
    obelisk.position.y = 2.65 + Math.sin(state.time * 1.4) * 0.14;
    // Cuelga de 4 cadenas: se balancea, no puede dar vueltas enteras
    obelisk.rotation.y = Math.sin(state.time * 0.45) * 0.2;
    chains.update(obelisk);
    motes.rotation.y -= dt * 0.65;
    motes.position.y = 2.8 + Math.sin(state.time * 2.1) * 0.14;
    hubCyanLight.intensity = 7.2 + Math.sin(state.time * 3.0) * 1.1;
    clouds.position.x = Math.sin(state.time * 0.12) * 2.4;
    if (holoSpinLeft) {
      holoSpinLeft.rotation.y += dt * 0.9;
      holoSpinLeft.position.y = 1.75 + Math.sin(state.time * 2.2) * 0.08;
    }
    if (holoSpinRight) {
      holoSpinRight.rotation.y -= dt * 0.85;
      holoSpinRight.position.y = 1.75 + Math.cos(state.time * 2.2) * 0.08;
    }
    if (workers) workers.update(dt); // también mueve cintas y tubos

    // Desde afuera no se ven las salas laterales ni los tubos que las unen
    const outside = state.stage === 'title' || (state.stage === 'entering' && state.introProgress < 0.5);
    for (const g of [...sideHalls, workers.group, conveyors.group]) g.visible = !outside || state.freeCam;

    // 2) Secuencia cinematográfica de entrada (Main Title -> Puertas Abiertas -> Hub Central)
    if (state.stage === 'entering') {
      const duration = 3.4;
      state.introProgress = Math.min(1, state.introProgress + dt / duration);
      const p = state.introProgress;

      // Puertas se abren hacia el interior en el primer 45%
      state.gateOpen = easeInOutCubic(THREE.MathUtils.clamp(p / 0.48, 0, 1));

      // Trayectoria suave en 3 tramos: Title -> GateMid -> GatePass -> HubPlay
      if (p < 0.35) {
        const k = easeInOutCubic(p / 0.35);
        camera.position.lerpVectors(CAM_VIEWS.title.pos, CAM_VIEWS.gateMid.pos, k);
        controls.target.lerpVectors(CAM_VIEWS.title.target, CAM_VIEWS.gateMid.target, k);
        applyAtmosphere(k * 0.25);
      } else if (p < 0.70) {
        const k = easeInOutCubic((p - 0.35) / 0.35);
        camera.position.lerpVectors(CAM_VIEWS.gateMid.pos, CAM_VIEWS.gatePass.pos, k);
        controls.target.lerpVectors(CAM_VIEWS.gateMid.target, CAM_VIEWS.gatePass.target, k);
        applyAtmosphere(0.25 + k * 0.65);
      } else {
        const k = easeInOutCubic((p - 0.70) / 0.30);
        camera.position.lerpVectors(CAM_VIEWS.gatePass.pos, CAM_VIEWS.play.pos, k);
        controls.target.lerpVectors(CAM_VIEWS.gatePass.target, CAM_VIEWS.play.target, k);
        applyAtmosphere(0.9 + k * 0.1);
      }

      if (p >= 1) {
        state.stage = 'play';
        state.camGoalPos.copy(CAM_VIEWS.play.pos);
        state.camGoalTarget.copy(CAM_VIEWS.play.target);
        applyAtmosphere(1);
        syncUI();
      }
    } else if (!state.freeCam) {
      // Respiración sutil de cámara en Main Title o transición suave entre tabs del Hub
      const lerpAlpha = Math.min(1, dt * 4.2);
      const targetPos = state.camGoalPos.clone();
      if (state.stage === 'title') {
        targetPos.x += Math.sin(state.time * 0.4) * 0.22;
        targetPos.y += Math.cos(state.time * 0.55) * 0.1;
      }
      camera.position.lerp(targetPos, lerpAlpha);
      controls.target.lerp(state.camGoalTarget, lerpAlpha);
    }

    panels.update(state.time);

    // Aplicar ángulo de apertura a las dos puertas dobles de madera (abren hacia adentro del Hub!)
    const maxAngle = THREE.MathUtils.degToRad(108);
    gateLeftPivot.rotation.y = state.gateOpen * maxAngle;
    gateRightPivot.rotation.y = -state.gateOpen * maxAngle;
  }

  return {
    enter,
    /** Vuelve de una partida: directo a la sala central, sin repetir la entrada. */
    goToPlay: () => setHubTab('play'),
    exit,
    update,
    get isActive() {
      return state.active;
    },
  };
}
