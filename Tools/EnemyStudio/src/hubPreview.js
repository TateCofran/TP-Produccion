import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { buildShadowRealmsHubDiorama } from './models/hubVoxel.js';

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

const CAM_VIEWS = {
  title: {
    pos: new THREE.Vector3(0, 5.1, 13.6),
    target: new THREE.Vector3(0, 6.2, 2.2),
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
    pos: new THREE.Vector3(-42.0, 5.6, -2.4),
    target: new THREE.Vector3(-42.0, 1.4, -12.2),
  },
  loadout: {
    pos: new THREE.Vector3(42.0, 5.9, -1.8),
    target: new THREE.Vector3(42.0, 1.4, -12.8),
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
  const btnLoadoutSave = document.getElementById('hub-loadout-save');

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

    lights.hemiLight.color.setHex(interiorBlend > 0.5 ? 0xaec4e8 : 0xe8f4ff);
    lights.hemiLight.groundColor.setHex(interiorBlend > 0.5 ? 0x1a1e28 : 0x5c4738);
    lights.hemiLight.intensity = THREE.MathUtils.lerp(1.15, 0.72, interiorBlend);

    lights.sunLight.color.setHex(interiorBlend > 0.5 ? 0xffe4c4 : 0xfff5e0);
    lights.sunLight.intensity = THREE.MathUtils.lerp(2.25, 1.05, interiorBlend);
    lights.sunLight.position.set(14, 24, 18);

    lights.rimLight.color.setHex(interiorBlend > 0.5 ? 0x55d8ff : 0x7cb8ff);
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
    hubProgPanel.classList.toggle('hidden', hideAllContent || state.stage !== 'progression');
    hubLoadoutPanel.classList.toggle('hidden', hideAllContent || state.stage !== 'loadout');

    btnTabProg.classList.toggle('active', state.stage === 'progression');
    btnTabPlay.classList.toggle('active', state.stage === 'play');
    btnTabLoadout.classList.toggle('active', state.stage === 'loadout');

    btnFreeCam.classList.toggle('active', state.freeCam);
    btnFreeCam.textContent = state.freeCam ? '🎥 Cámara Libre (ON)' : '🎥 Cámara Libre';
    btnToggleUi.classList.toggle('active', state.uiHidden);
    btnToggleUi.textContent = state.uiHidden ? '👁 Mostrar UI' : '👁 Ocultar UI';
  }

  function goToTitle(snap = true) {
    state.stage = 'title';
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
    showToast('🚪 Abriendo las puertas de la fortaleza hacia el Hub...', 'ok', 2200);
  }

  function setHubTab(tab) {
    const prevStage = state.stage;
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

  // --- Eventos UI ---
  btnStart.addEventListener('click', startEntranceSequence);
  btnExitTitle.addEventListener('click', () => showToast('Salir del juego (demo Main Title)', 'ok', 1800));

  btnTabProg.addEventListener('click', () => setHubTab('progression'));
  btnTabPlay.addEventListener('click', () => setHubTab('play'));
  btnTabLoadout.addEventListener('click', () => setHubTab('loadout'));
  btnHubBackTitle.addEventListener('click', () => goToTitle(true));
  btnHubSettings.addEventListener('click', () => showToast('⚙️ Opciones de audio y pantalla (demo)', 'ok', 1800));
  btnHubTutorial.addEventListener('click', () => showToast('📖 Tutorial: Cambiá entre Mundo Normal (Tiles) y Otro Mundo (Torretas)', 'ok', 2800));
  btnHubPlayNow.addEventListener('click', () => {
    if (onLaunchGameMode) onLaunchGameMode();
  });
  btnLoadoutSave.addEventListener('click', () => {
    showToast('✅ Loadout guardado (3/5 Tiles · 3/5 Turrets)', 'ok', 2000);
    setHubTab('play');
  });

  // Botones interactivos del Loadout (marcar/desmarcar los desbloqueados)
  document.querySelectorAll('#hub-loadout-panel .hl-slot.unlocked').forEach((slot) => {
    slot.addEventListener('click', () => {
      slot.classList.toggle('equipped');
    });
  });

  // Controles de cámara / exportación abajo a la izquierda
  btnReplayIntro.addEventListener('click', () => goToTitle(true));
  btnWatchCenter.addEventListener('click', () => {
    state.uiHidden = true;
    setHubTab('play');
    showToast('🏛 Santuario del Abismo: Cristal colgando de cadenas sobre el vacío', 'ok', 2600);
  });
  btnWatchLeft.addEventListener('click', () => {
    state.uiHidden = true;
    setHubTab('progression');
    showToast('🔨 Gran Sala Izquierda: 6 constructores creando Tiles y Torretas', 'ok', 2600);
  });
  btnWatchRight.addEventListener('click', () => {
    state.uiHidden = true;
    setHubTab('loadout');
    showToast('📦 Gran Sala Derecha: Estantería de Torretas + Apilado de Tiles entre varios', 'ok', 2800);
  });
  btnFreeCam.addEventListener('click', () => {
    state.freeCam = !state.freeCam;
    if (state.freeCam) {
      showToast('🎥 Cámara libre activada: arrastrá para orbitar y rueda para acercar', 'ok', 2400);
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
        showToast(`📦 Descargado ShadowRealms_TitleAndHub_Voxel.glb (${(res.byteLength / 1024).toFixed(0)} KB)`, 'ok', 3200);
      },
      (err) => showToast(`Error exportando Hub: ${err.message}`, 'error', 3500),
      { binary: true }
    );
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
    const { gateLeftPivot, gateRightPivot, obelisk, motes, clouds, hubCyanLight, workers, conveyors, holoSpinLeft, holoSpinRight } = diorama.parts;
    obelisk.position.y = 2.65 + Math.sin(state.time * 1.4) * 0.14;
    obelisk.rotation.y += dt * 0.34;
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
    if (workers) workers.update(dt);
    if (conveyors) conveyors.update(dt);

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

    // Aplicar ángulo de apertura a las dos puertas dobles de madera (abren hacia adentro del Hub!)
    const maxAngle = THREE.MathUtils.degToRad(108);
    gateLeftPivot.rotation.y = state.gateOpen * maxAngle;
    gateRightPivot.rotation.y = -state.gateOpen * maxAngle;
  }

  return {
    enter,
    exit,
    update,
    get isActive() {
      return state.active;
    },
  };
}
