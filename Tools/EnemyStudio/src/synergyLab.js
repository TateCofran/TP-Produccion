// Vista "Sinergias": un tablero para probar cómo se unen los tiles con efecto y cómo cambia una torreta al lado.
import * as THREE from 'three';
import { MODELS } from './models/registry.js';
import { realmGround } from './models/realmGround.js';
import { ELEMENTS, applySynergy, buildClash, buildEffectCell, buildGroundCell, flowTime } from './models/tileSynergy.js';
import { AROUND, BONUS_CELLS, CLASHES, SIDES, TIER_BONUS, bonusOf, bonusTierOf, clashOf, clashesOf, sourcesOf, strong, tierOf, turretTier, zonesOf } from './synergyRules.js';
import { EFFECTS, TURRETS } from './gameData.js';

const COLS = 13;
const ROWS = 9;
const CELL = 2;
const STORE = 'voxelStudio.synergyBoard';
const SYMBOLS = { '.': null, '#': 'basic', d: 'dps', s: 'slow', t: 'stun', h: 'antiHeal' };
const SYMBOL_OF = Object.fromEntries(Object.entries(SYMBOLS).map(([k, v]) => [v, k]));
const NAMES = { basic: 'Camino', dps: 'Daño (lava)', slow: 'Hielo', stun: 'Rayo', antiHeal: 'Veneno' };
const TODAY = { basic: 'CellPathBasic_Full', dps: 'CellPathDps_Full', slow: 'CellPathSlow_Full', stun: 'CellPathStun_Full', antiHeal: 'CellPathAntiHeal_Full' };

// Torretas: [columna, fila, id]
const EXAMPLES = {
  mapa: {
    label: 'Mapa de partida',
    rows: ['..#####......', '..#...#..tttt', '..d...#..t...', '..d...#..t...', '..dddd#sss...', '......#......', '..hhh.#......', '..h.###......', '..#..........'],
    turrets: [[3, 3, 'FireTurret'], [4, 5, 'BasicTurret'], [8, 3, 'SniperTurret'], [10, 2, 'TeslaTurret'], [8, 5, 'BallistaTurret'], [3, 7, 'PurifierTurret'], [11, 5, 'MortarTurret'], [0, 1, 'WarBannerTurret']],
  },
  tamanos: {
    label: 'El tamaño importa',
    rows: ['.............', '.d.dd.dddddd.', '.............', '.s.ss.ssssss.', '.............', '.t.tt.tttttt.', '.............', '.h.hh.hhhhhh.', '.............'],
    turrets: [['BasicTurret', 2], ['SniperTurret', 4], ['TeslaTurret', 6], ['PurifierTurret', 8]].flatMap(([id, z]) => [1, 4, 9].map((x) => [x, z, id])),
  },
  choques: {
    label: 'Choques de elementos',
    rows: ['.............', '.dddss.ttsss.', '.............', '.............', '.ddhhh.ttthh.', '.............', '...sssss.....', '...ddddd.....', '.............'],
    turrets: [[2, 2, 'FireTurret'], [11, 2, 'SniperTurret'], [5, 5, 'PurifierTurret'], [7, 5, 'TeslaTurret'], [6, 8, 'BasicTurret']],
  },
  torretas: {
    label: 'Las 11 torretas',
    rows: ['.............', 'ddddd.sssssss', '.............', '.............', 'ttttt.hhhhhhh', '.............', '.............', '##dddsssttthh', '.............'],
    turrets: [[1, 2, 'BasicTurret'], [3, 2, 'FireTurret'], [7, 2, 'SniperTurret'], [9, 2, 'BallistaTurret'], [11, 2, 'MortarTurret'], [0, 5, 'TeslaTurret'], [2, 5, 'GuillotineTurret'], [9, 5, 'PurifierTurret'], [3, 8, 'EnergyTurret'], [6, 8, 'RiftCannonTurret'], [9, 8, 'WarBannerTurret']],
  },
};

const wait = () => new Promise((r) => setTimeout(r));

export function createSynergyLab({ scene, camera, controls, canvas, disposeObject }) {
  const stage = new THREE.Group();
  stage.visible = false;
  scene.add(stage);
  const hover = new THREE.Mesh(new THREE.BoxGeometry(CELL, 0.06, CELL), new THREE.MeshBasicMaterial({ color: 0xffd54a, transparent: true, opacity: 0.35, depthWrite: false }));
  hover.visible = false;
  stage.add(hover);
  // Marcos de la vista previa: la zona que se formaría y las torretas que cambian
  const frame = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector2(a * 0.98, b * 0.98)));
  frame.holes.push(new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([a, b]) => new THREE.Vector2(a * 0.86, b * 0.86))));
  const frameGeo = new THREE.ExtrudeGeometry(frame, { depth: 0.08, bevelEnabled: false }).rotateX(-Math.PI / 2);
  const marks = new THREE.InstancedMesh(frameGeo, new THREE.MeshBasicMaterial({ transparent: true }), COLS * ROWS);
  marks.count = 0;
  marks.frustumCulled = false;
  stage.add(marks);
  const tags = document.createElement('div');
  tags.id = 'synergy-tags';
  tags.className = 'hidden';
  document.body.appendChild(tags);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.375);
  const hit = new THREE.Vector3();

  let tiles = []; // [z][x] => efecto o null
  let turrets = new Map(); // 'x,z' => id
  let brush = 'dps';
  let fresh = true; // false = como está hoy
  let shadow = false;
  let time = 0;
  let job = 0;
  let under; // última celda por la que pasó el mouse
  const cells = new Map(); // 'x,z' => { key, group, tick }
  const models = new Map(); // 'x,z' => { key, group, mixer, tick }
  const seams = new Map(); // 'x,z,dir' => { key, group, tick }
  let labels = []; // { el, at: Vector3 }
  let aim = null; // [x, z] bajo el mouse
  let ghost = null; // tile levantado que se está por colocar

  // --- Reglas -------------------------------------------------------------
  const at = (x, z) => tiles[z]?.[x] ?? null;
  const posOf = (x, z, y) => new THREE.Vector3((x - (COLS - 1) / 2) * CELL, y, (z - (ROWS - 1) / 2) * CELL);

  /** Para dibujar el canal: si un efecto está de costado, no se dibuja además en diagonal. */
  function linksOf(x, z, id) {
    const found = sourcesOf(tiles, x, z, id);
    const straight = found.filter((l) => l.dir.length === 1);
    return found.filter((l) => l.dir.length === 1 || !straight.some((s) => s.effect === l.effect)).map(({ dir, effect }) => ({ dir, effect }));
  }

  /** Qué lados siguen con el mismo efecto y en cuáles hay un choque. */
  const sidesOf = (board, x, z) => {
    const near = (k) => board[z + SIDES[k][1]]?.[x + SIDES[k][0]];
    const pick = (f) => Object.fromEntries(Object.keys(SIDES).map((k) => [k, f(near(k))]));
    return { same: pick((e) => e === board[z][x]), clash: pick((e) => clashOf(board[z][x], e)) };
  };

  // --- Armado -------------------------------------------------------------
  function drop(map, key) {
    const old = map.get(key);
    if (!old) return;
    stage.remove(old.group);
    disposeObject(old.group);
    map.delete(key);
  }

  const place = (group, x, z, y = 0) => {
    group.position.set((x - (COLS - 1) / 2) * CELL, y, (z - (ROWS - 1) / 2) * CELL);
    stage.add(group);
  };

  function original(id) {
    const built = MODELS.find((m) => m.id === id).build();
    const mixer = new THREE.AnimationMixer(built.group);
    const idle = built.animations.find((a) => a.name === 'Idle');
    if (idle) mixer.clipAction(idle).play();
    return { group: built.group, mixer };
  }

  /** Solo rehace las celdas que cambiaron. De a tandas, para no congelar la pantalla. */
  async function rebuild() {
    const mine = ++job;
    const zones = zonesOf(tiles);
    const tierAt = (x, z) => tierOf(zones.get(`${x},${z}`)?.cells.length ?? 0);
    preview();
    let spent = performance.now();
    const breathe = async () => {
      if (performance.now() - spent < 30) return true;
      await wait();
      spent = performance.now();
      return mine === job;
    };
    for (let z = 0; z < ROWS; z++) {
      for (let x = 0; x < COLS; x++) {
        const pos = `${x},${z}`;
        const effect = at(x, z);
        const id = turrets.get(pos);
        const links = id ? linksOf(x, z, id) : [];
        let key;
        let make;
        if (effect) {
          const tier = tierAt(x, z);
          const { same, clash } = sidesOf(tiles, x, z);
          key = fresh && strong(effect) ? `${effect}${tier}${JSON.stringify([same, clash])}` : `old${effect}`;
          make = () => (fresh && strong(effect) ? { group: buildEffectCell(effect, same, tier, clash) } : original(TODAY[effect]));
        } else {
          const around = {};
          if (fresh) {
            for (const [dir, [dx, dz]] of Object.entries(AROUND)) {
              const near = at(x + dx, z + dz);
              if (strong(near)) around[dir] = { effect: near, tier: tierAt(x + dx, z + dz) };
            }
          }
          const plain = !Object.keys(around).length;
          key = `ground${JSON.stringify(around)}${fresh ? JSON.stringify(links) : ''}`;
          make = () => (plain ? original('CellGrass_Full') : { group: buildGroundCell(around, links) });
        }
        if (cells.get(pos)?.key !== key) {
          drop(cells, pos);
          const made = make();
          place(made.group, x, z);
          cells.set(pos, { key, ...made, tick: made.group.userData.motes });
          if (!(await breathe())) return;
        }

        const effects = [...new Set(links.map((l) => l.effect))];
        const tier = id ? Math.max(0, turretTier(tiles, zones, x, z, id)) : 0;
        const turretKey = id && `${id}${fresh ? effects.join() + tier : ''}`;
        if (models.get(pos)?.key !== turretKey) {
          drop(models, pos);
          if (id) {
            const made = original(id);
            place(made.group, x, z, 0.375);
            models.set(pos, { key: turretKey, ...made, tick: fresh && effects.length ? applySynergy(made.group, effects, tier) : null });
            if (!(await breathe())) return;
          }
        }
      }
    }
    const wanted = new Map(fresh ? clashesOf(tiles).map((c) => [`${c.x},${c.z},${c.dir}`, c]) : []);
    for (const pos of [...seams.keys()]) if (seams.get(pos).key !== wanted.get(pos)?.kind) drop(seams, pos);
    for (const [pos, { x, z, dir, kind }] of wanted) {
      if (seams.has(pos)) continue;
      const { root, tick } = buildClash(kind);
      place(root, x + SIDES[dir][0] / 2, z + SIDES[dir][1] / 2);
      if (dir === 'S') root.rotation.y = Math.PI / 2;
      seams.set(pos, { key: kind, group: root, tick });
      if (!(await breathe())) return;
    }
  }

  // --- Carteles y vista previa ----------------------------------------------
  function dropGhost() {
    if (!ghost) return;
    stage.remove(ghost.group);
    disposeObject(ghost.group);
    if (ghost.covers) ghost.covers.visible = true;
    ghost = null;
  }

  /** Lo que pasaría con un clic en la celda. También lo usa el clic, así la vista previa nunca promete otra cosa. */
  function boardAfter([x, z]) {
    const pos = `${x},${z}`;
    const next = { tiles: tiles.map((r) => [...r]), turrets: new Map(turrets) };
    if (TURRETS[brush]) {
      // Repetir la misma torreta la saca
      if (turrets.get(pos) === brush) next.turrets.delete(pos);
      else {
        next.turrets.set(pos, brush);
        next.tiles[z][x] = null;
      }
    } else {
      next.turrets.delete(pos);
      next.tiles[z][x] = brush === 'erase' || tiles[z][x] === brush ? null : brush;
    }
    return next;
  }

  /** Rehace los carteles y, si hay una celda apuntada, compara el tablero de ahora con el de después del clic. */
  function preview() {
    const zones = zonesOf(tiles);
    const looking = fresh && aim;
    const after = looking ? boardAfter(aim) : { tiles, turrets };
    const nextZones = looking ? zonesOf(after.tiles) : zones;
    const list = [];
    const boxes = new Map(); // 'x,z' => color del marco
    dropGhost();

    if (looking) {
      const [x, z] = aim;
      const effect = after.tiles[z][x];
      const zone = nextZones.get(`${x},${z}`);
      if (zone) {
        for (const [a, b] of zone.cells) boxes.set(`${a},${b}`, ELEMENTS[effect].glow);
        const n = zone.cells.length;
        list.push({ at: posOf(x, z, 1.1), text: `${NAMES[effect]}: ${n} ${n === 1 ? 'celda' : 'celdas'}, bono x${TIER_BONUS[bonusTierOf(n)]}`, kind: 'zone' });
        const { same, clash } = sidesOf(after.tiles, x, z);
        const group = buildEffectCell(effect, same, tierOf(n), clash);
        group.position.copy(posOf(x, z, 0.3));
        stage.add(group);
        ghost = { group, tick: group.userData.motes, covers: models.get(`${x},${z}`)?.group };
        if (ghost.covers) ghost.covers.visible = false; // el tile reemplaza a la torreta
      }
    }

    for (const pos of new Set([...turrets.keys(), ...after.turrets.keys()])) {
      const [x, z] = pos.split(',').map(Number);
      const id = after.turrets.get(pos);
      if (!id) continue; // la torreta se saca
      const before = turrets.get(pos) === id ? turretTier(tiles, zones, x, z, id) : -1;
      const now = turretTier(after.tiles, nextZones, x, z, id);
      const shown = (tier) => bonusOf(id, fresh ? tier : 0);
      const spot = { at: posOf(x, z, 2.3) };
      if (now === before) {
        if (now >= 0) list.push({ ...spot, text: `${shown(now).amount} ${shown(now).what}`, kind: looking ? 'dim' : '' });
        continue;
      }
      const from = before >= 0 ? `${shown(before).amount} → ` : '';
      const text = now >= 0 ? `${from}${shown(now).amount} ${shown(now).what}` : `Pierde ${shown(before).amount} ${shown(before).what}`;
      list.push({ ...spot, text, kind: now > before ? 'gain' : 'loss' });
      boxes.set(pos, now > before ? 0xffffff : 0x7d8794);
    }

    if (fresh) {
      // Un cartel por encuentro entre dos zonas, en el medio del borde
      const old = new Set(clashesOf(tiles).map((c) => `${c.x},${c.z},${c.dir},${c.kind}`));
      const meets = new Map();
      for (const c of clashesOf(after.tiles)) {
        const a = nextZones.get(`${c.x},${c.z}`);
        const b = nextZones.get(`${c.x + SIDES[c.dir][0]},${c.z + SIDES[c.dir][1]}`);
        const found = [...meets.values()].find((m) => (m.a === a && m.b === b) || (m.a === b && m.b === a));
        const meet = found ?? { a, b, kind: c.kind, spots: [], isNew: true };
        meet.spots.push(posOf(c.x + SIDES[c.dir][0] / 2, c.z + SIDES[c.dir][1] / 2, 1.7));
        meet.isNew &&= !old.has(`${c.x},${c.z},${c.dir},${c.kind}`);
        meets.set(meet, meet);
      }
      const told = new Set(); // la explicación va una sola vez por tipo
      for (const m of meets.values()) {
        const mid = m.spots.reduce((s, v) => s.add(v), new THREE.Vector3()).divideScalar(m.spots.length);
        list.push({ at: mid, text: CLASHES[m.kind].name + (m.isNew && looking && !told.has(m.kind) ? `: ${CLASHES[m.kind].text}` : ''), kind: m.isNew ? 'gain' : looking ? 'clash dim' : 'clash' });
        if (m.isNew) told.add(m.kind);
      }
    }

    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    marks.count = 0;
    for (const [pos, hex] of boxes) {
      const [x, z] = pos.split(',').map(Number);
      marks.setMatrixAt(marks.count, matrix.setPosition(posOf(x, z, 0.4)));
      marks.setColorAt(marks.count++, color.set(hex));
    }
    marks.instanceMatrix.needsUpdate = true;
    if (marks.instanceColor) marks.instanceColor.needsUpdate = true;

    tags.replaceChildren();
    labels = list.map(({ at: spot, text, kind }) => {
      const el = document.createElement('span');
      el.className = kind;
      el.textContent = text;
      tags.appendChild(el);
      return { el, at: spot, w: el.offsetWidth, h: el.offsetHeight };
    });
    // Los importantes eligen lugar primero
    const rank = (l) => ['zone', 'gain', 'loss'].includes(l.el.className) ? 0 : 1;
    labels.sort((a, b) => rank(a) - rank(b));
  }

  function moveTags() {
    const box = canvas.getBoundingClientRect();
    const v = new THREE.Vector3();
    const taken = [];
    for (const { el, at: spot, w, h } of labels) {
      v.copy(spot).project(camera);
      const left = Math.round(box.left + (v.x + 1) * 0.5 * box.width - w / 2);
      let top = Math.round(box.top + (1 - v.y) * 0.5 * box.height - h);
      // Si pisa a otro, sube hasta quedar libre
      for (let tries = 0; tries < taken.length; tries++) {
        const other = taken.find((o) => left < o.left + o.w && o.left < left + w && top < o.top + h && o.top < top + h);
        if (!other) break;
        top = other.top - h - 2;
      }
      taken.push({ left, top, w });
      el.style.transform = `translate(${left}px, ${top}px)`;
    }
  }

  const lookAt = (cell) => {
    aim = cell;
    preview();
  };

  function save() {
    localStorage.setItem(STORE, JSON.stringify({ rows: tiles.map((r) => r.map((e) => SYMBOL_OF[e]).join('')), turrets: [...turrets].map(([k, id]) => [...k.split(',').map(Number), id]) }));
  }

  function load({ rows, turrets: list }) {
    tiles = rows.map((r) => [...r].map((c) => SYMBOLS[c]));
    turrets = new Map(list.map(([x, z, id]) => [`${x},${z}`, id]));
    save();
    rebuild();
  }

  // --- Panel --------------------------------------------------------------
  const panel = document.createElement('aside');
  panel.id = 'synergy-lab';
  panel.className = 'hidden';
  const button = (attrs, text) => `<button ${attrs}>${text}</button>`;
  panel.innerHTML = `
    <h2>Sinergias</h2>
    <div class="sl-two" data-group="version">
      ${button('data-version="today"', 'Como está hoy')}${button('data-version="new"', 'Propuesta')}
    </div>
    <h3>Ejemplos</h3>
    <div class="sl-list">${Object.entries(EXAMPLES).map(([k, e]) => button(`data-example="${k}"`, e.label)).join('')}</div>
    <h3>Pintar tiles</h3>
    <div class="sl-two">
      ${Object.entries(NAMES).map(([k, n]) => button(`data-brush="${k}"`, `<i style="background:${EFFECTS[k].color}"></i>${n}`)).join('')}
      ${button('data-brush="erase"', '<i></i>Borrar')}
    </div>
    <h3>Poner torretas</h3>
    <select aria-label="Torreta">${Object.entries(TURRETS).map(([id, t]) => `<option value="${id}">${t.name}</option>`).join('')}</select>
    <p class="sl-info"></p>
    <h3>Choques</h3>
    <ul>${Object.values(CLASHES).map((c) => `<li><b>${c.name}</b> (${c.pair.map((e) => NAMES[e].replace(/ .*/, '')).join(' + ')}): ${c.text}</li>`).join('')}</ul>
    <h3>Reino</h3>
    <div class="sl-two">${button('data-realm="0"', 'Mortal')}${button('data-realm="1"', 'Shadow')}</div>
    <p class="sl-help">Pasá el mouse por una celda para ver qué cambiaría y hacé clic para colocar. Arrastrar gira la cámara.</p>`;
  document.body.appendChild(panel);
  panel.addEventListener('pointerenter', () => {
    hover.visible = false;
    under = undefined;
    lookAt(null);
  });
  const select = panel.querySelector('select');
  const info = panel.querySelector('.sl-info');

  const effectList = (id) => {
    const wanted = TURRETS[id]?.synergy?.tile ?? [];
    return wanted.length > 3 ? 'cualquier tile con efecto' : wanted.map((e) => NAMES[e]).join(' o ');
  };
  function refreshPanel() {
    const mark = (sel, on) => panel.querySelectorAll(sel).forEach((b) => {
      b.classList.toggle('active', on(b));
      b.setAttribute('aria-pressed', on(b));
    });
    mark('[data-version]', (b) => (b.dataset.version === 'new') === fresh);
    mark('[data-brush]', (b) => b.dataset.brush === brush);
    mark('[data-realm]', (b) => (b.dataset.realm === '1') === shadow);
    select.classList.toggle('active', Boolean(TURRETS[brush]));
    const [one, few, many] = [0, 1, 2].map((tier) => bonusOf(select.value, tier));
    info.innerHTML = `Sinergia con ${effectList(select.value)}: ${one.what}<br>Menos de ${BONUS_CELLS[1]} celdas ${one.amount}<br>Desde ${BONUS_CELLS[1]} ${few.amount}<br>Desde ${BONUS_CELLS[2]} ${many.amount}`;
  }
  panel.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.version) {
      fresh = d.version === 'new';
      rebuild();
    } else if (d.example) load(EXAMPLES[d.example]);
    else if (d.brush) brush = d.brush;
    else if (d.realm) {
      shadow = d.realm === '1';
      realmGround.uShadow.value = shadow ? 1 : 0;
    }
    refreshPanel();
  });
  select.addEventListener('change', () => {
    brush = select.value;
    refreshPanel();
  });
  select.addEventListener('click', () => {
    brush = select.value;
    refreshPanel();
  });

  function cellUnder(raycaster) {
    if (!raycaster.ray.intersectPlane(plane, hit)) return null;
    const x = Math.round(hit.x / CELL + (COLS - 1) / 2);
    const z = Math.round(hit.z / CELL + (ROWS - 1) / 2);
    return x >= 0 && x < COLS && z >= 0 && z < ROWS ? [x, z] : null;
  }

  return {
    enter() {
      stage.visible = true;
      panel.classList.remove('hidden');
      tags.classList.remove('hidden');
      realmGround.uShadow.value = shadow ? 1 : 0;
      realmGround.uOrigin.value.set(0, 0);
      // Corrido hacia la derecha, para que el panel no tape el tablero
      const far = Math.max(1, 1.75 / camera.aspect); // en una ventana angosta se aleja, para que entre entero
      camera.position.set(-2.2 * far, 15 * far, 0.6 + 16.4 * far);
      controls.target.set(-2.2 * far, 0, 0.6);
      controls.update();
      if (!tiles.length) {
        let saved = null;
        try {
          saved = JSON.parse(localStorage.getItem(STORE));
        } catch {
          // Tablero guardado ilegible: se usa el ejemplo
        }
        load(saved?.rows?.length === ROWS ? saved : EXAMPLES.mapa);
      }
      refreshPanel();
    },
    exit() {
      stage.visible = false;
      panel.classList.add('hidden');
      tags.classList.add('hidden');
      lookAt(null);
    },
    update(dt) {
      time += dt;
      flowTime.value = time;
      for (const c of [...cells.values(), ...models.values(), ...seams.values()]) {
        c.mixer?.update(dt);
        c.tick?.(time);
      }
      if (ghost) {
        ghost.tick(time);
        ghost.group.position.y = 0.3 + Math.sin(time * 4) * 0.06;
      }
      marks.material.opacity = 0.75 + Math.sin(time * 5) * 0.25;
      moveTags();
    },
    handlePointerMove(raycaster) {
      const c = cellUnder(raycaster);
      if (c?.join() !== under) {
        under = c?.join();
        lookAt(c);
      }
      hover.visible = Boolean(c) && !ghost;
      if (c) hover.position.set((c[0] - (COLS - 1) / 2) * CELL, 0.4, (c[1] - (ROWS - 1) / 2) * CELL);
    },
    handleClick(raycaster) {
      const c = cellUnder(raycaster);
      if (!c) return;
      ({ tiles, turrets } = boardAfter(c));
      aim = null; // sin vista previa hasta cambiar de celda: el próximo clic acá lo sacaría
      save();
      rebuild();
    },
    get busy() {
      return cells.size < COLS * ROWS;
    },
  };
}
