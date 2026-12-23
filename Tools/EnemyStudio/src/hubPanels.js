// Paneles Progression y Loadout del Hub, armados con los datos reales de gameData.js
import {
  EFFECTS, LOADOUT_MAX, LOADOUT_MIN, LOADOUT_TABLES, MAX_ACCOUNT_LEVEL, REALMS, TILES, TURRETS,
  loadAccount, saveAccount, tileCellCount, unlocksAt, xpForNext,
} from './gameData.js';
import { createPortal } from './voxelUi.js';
import { effectIcon, fillThumbs, icon, modIcon, thumb, tileArt } from './uiKit.js';

const art = (type, id) => {
  if (type === 'tile') return tileArt(TILES[id]);
  if (type === 'turret') return thumb(id, TURRETS[id].name);
  return `<span class="hp-mod-art">${modIcon(id)}</span>`;
};

const turretFacts = (t) =>
  [t.damage && `Damage ${t.damage}`, `Range ${t.range}`, t.rate && `Rate ${t.rate}/s`].filter(Boolean).join(', ');
const describe = (item) => {
  if (item.type === 'modifier') return item.text;
  if (item.type === 'turret') return turretFacts(item);
  return `${EFFECTS[item.effect].label}${item.alt ? ` and ${EFFECTS[item.alt].label.toLowerCase()}` : ''}, ${tileCellCount(item)} cells`;
};

export function createHubPanels({ progressionEl, loadoutEl, onSaved }) {
  let account = loadAccount();
  let draft = null; // selección sin guardar
  let portals = []; // el portal de los dos reinos, en cada panel
  const mountPortal = (root) => {
    portals = portals.filter((p) => p.canvas.isConnected);
    const canvas = root.querySelector('canvas');
    portals.push({ canvas, draw: createPortal(canvas) });
  };
  let added = null; // recién puesta en la cinta
  let focus = { kind: 'turrets', id: 'BasicTurret' };

  function renderProgression() {
    account = loadAccount();
    const lv = account.level;
    const maxed = lv >= MAX_ACCOUNT_LEVEL;
    const need = xpForNext(lv);
    const have = Math.round(need * 0.45); // XP de muestra
    const head = (realm) => `
      <header class="hub-half ${realm}"><h3>${REALMS[realm].name}</h3>
        <p>${maxed ? 'Max level' : `<b>Lv ${lv}</b> ${have} / ${need} XP`}</p></header>`;
    const items = (realm, l) => `
      <ul class="hp-items hub-half ${realm}">${unlocksAt(realm, l).map((it) => `
        <li class="hp-item ${it.legendary ? 'legendary' : ''}" title="${describe(it)}"><span class="hp-art">${art(it.type, it.id)}</span><span>${it.name}</span></li>`).join('')}</ul>`;
    const rows = [];
    // De arriba hacia abajo: el último nivel es el piso más alto
    for (let l = MAX_ACCOUNT_LEVEL; l >= 2; l--) {
      const fill = l <= lv ? 100 : l === lv + 1 ? 45 : 0;
      rows.push(`<li class="hp-row ${l === lv + 1 ? 'next' : l > lv ? 'locked' : ''}">${items('mortal', l)}
        <div class="hp-spine"><span class="mortal"><i style="--v:${fill}"></i></span><span class="shadow"><i style="--v:${fill}"></i></span><strong aria-label="Level ${l}">${l}</strong></div>
        ${items('shadow', l)}</li>`);
    }
    progressionEl.innerHTML = `<div class="hp-head">${head('mortal')}<canvas aria-hidden="true"></canvas>${head('shadow')}</div>
      <ol class="hp-rows" tabindex="0" aria-label="Unlocks by level">${rows.join('')}</ol>`;
    mountPortal(progressionEl);
    // Arranca con el próximo nivel a la vista; el panel puede estar todavía oculto
    requestAnimationFrame(() => {
      const list = progressionEl.querySelector('.hp-rows');
      const next = list.querySelector('.next') || list.firstElementChild;
      list.scrollTop = next.offsetTop - list.offsetTop - (list.clientHeight - next.clientHeight) / 2;
    });
    fillThumbs(progressionEl);
  }

  const isDirty = () => ['tiles', 'turrets'].some((k) => [...draft[k]].sort().join() !== [...account[k]].sort().join());

  /** Ficha de la pieza señalada, entre los dos estantes. */
  function detail() {
    const f = LOADOUT_TABLES[focus.kind][focus.id];
    const type = focus.kind === 'tiles' ? 'tile' : 'turret';
    const near = type === 'turret' && (f.synergy.tile.length > 3 ? 'any effect' : f.synergy.tile.map((e) => ({ dps: 'damage', antiHeal: 'anti-heal' })[e] || e).join(' or '));
    return `<div class="hl-big">${art(type, focus.id)}</div><strong>${f.name}</strong><span>${describe({ ...f, type })}</span>${
      type === 'turret' ? `<span class="aff ${f.affinity || ''}">${f.affinity ? `+30% in ${REALMS[f.affinity].name}` : 'Same in both realms'}</span><span>Next to ${near} tiles: ${f.synergy.text}</span>` : ''}`;
  }

  function renderLoadout() {
    if (!draft) {
      account = loadAccount();
      draft = { tiles: [...account.tiles], turrets: [...account.turrets] };
    }
    const typeOf = (kind) => (kind === 'tiles' ? 'tile' : 'turret');
    const lane = (kind, realm) => {
      const chosen = draft[kind];
      const slots = Array.from({ length: LOADOUT_MAX }, (_, i) => {
        const id = chosen[i];
        return id
          ? `<button class="hl-slot ${id === added ? 'new' : ''}" data-kind="${kind}" data-id="${id}" aria-label="Remove ${LOADOUT_TABLES[kind][id].name}">${art(typeOf(kind), id)}</button>`
          : '<span class="hl-slot empty"></span>';
      });
      // La primera elegida es la que está más cerca del portal
      if (realm === 'mortal') slots.reverse();
      return `<section class="hl-lane hub-half ${realm}"><header><h3>${kind === 'tiles' ? 'Tiles' : 'Turrets'}</h3><span>${chosen.length} / ${LOADOUT_MAX}</span></header>
        <div class="hl-slots">${slots.join('')}</div><div class="ui-belt"></div></section>`;
    };
    const shelf = (kind) => `<div class="hl-shelf" tabindex="-1">${Object.entries(LOADOUT_TABLES[kind]).map(([id, d]) => {
      const type = typeOf(kind);
      if (d.unlock > account.level) {
        return `<div class="hl-item locked" title="${d.name}: unlocks at Lv ${d.unlock}"><span class="hl-crate">${icon('lock')}Lv ${d.unlock}</span></div>`;
      }
      // Marca: efecto del tile o reino en el que la torreta pega más
      const mark = type === 'tile' ? d.effect !== 'basic' && [EFFECTS[d.effect].color, effectIcon(d.effect)] : d.affinity && [`var(--${d.affinity})`, icon('up')];
      return `<button class="hl-item" data-kind="${kind}" data-id="${id}" aria-pressed="${draft[kind].includes(id)}">${mark ? `<span class="hl-kind" style="--kind:${mark[0]}">${mark[1]}</span>` : ''}
        <span class="hl-art">${art(type, id)}</span><span>${d.name}</span></button>`;
    }).join('')}</div>`;
    const short = ['tiles', 'turrets'].filter((k) => draft[k].length < LOADOUT_MIN);
    const status = short.length ? `Choose at least ${LOADOUT_MIN} ${short.join(' and ')}.` : isDirty() ? 'Unsaved changes' : 'Saved';

    const scrolls = [...loadoutEl.querySelectorAll('.hl-shelf')].map((p) => p.scrollTop);
    const active = document.activeElement?.closest?.('#hub-loadout-panel [data-id]');
    const again = active && `.${active.classList[0]}[data-id="${active.dataset.id}"]`;
    loadoutEl.innerHTML = `
      <div class="hl-top">${lane('tiles', 'mortal')}<div class="hl-portal"><canvas aria-hidden="true"></canvas></div>${lane('turrets', 'shadow')}</div>
      <div class="hl-body">${shelf('tiles')}
        <div class="hl-side"><div class="hl-detail">${detail()}</div>
          <span class="hl-status ${short.length ? 'error' : ''}" role="status">${status}</span>
          <button class="ui-btn primary" id="hub-loadout-save" ${short.length || !isDirty() ? 'disabled' : ''}>Save</button></div>
        ${shelf('turrets')}</div>`;
    added = null;
    mountPortal(loadoutEl);
    loadoutEl.querySelectorAll('.hl-shelf').forEach((p, i) => (p.scrollTop = scrolls[i] || 0));
    if (again) loadoutEl.querySelector(again)?.focus();
    fillThumbs(loadoutEl);
  }

  loadoutEl.addEventListener('click', (ev) => {
    if (ev.target.closest('#hub-loadout-save')) {
      account = saveAccount({ ...account, ...draft });
      draft = null;
      renderLoadout();
      onSaved?.();
      return;
    }
    const btn = ev.target.closest('[data-id]');
    if (!btn) return;
    const { kind, id } = btn.dataset;
    const list = draft[kind];
    if (list.includes(id)) draft[kind] = list.filter((x) => x !== id);
    else if (list.length < LOADOUT_MAX) {
      list.push(id);
      added = id;
    }
    else loadoutEl.dataset.full = kind;
    focus = { kind, id };
    const wasFull = loadoutEl.dataset.full;
    delete loadoutEl.dataset.full;
    renderLoadout();
    if (wasFull) {
      const s = loadoutEl.querySelector('.hl-status');
      s.textContent = `Only ${LOADOUT_MAX} ${wasFull}. Remove one first.`;
      s.classList.add('error');
    }
  });
  loadoutEl.addEventListener('pointerover', (ev) => {
    const btn = ev.target.closest('.hl-item[data-id]');
    if (!btn || (focus.id === btn.dataset.id && focus.kind === btn.dataset.kind)) return;
    focus = { kind: btn.dataset.kind, id: btn.dataset.id };
    const d = loadoutEl.querySelector('.hl-detail');
    d.innerHTML = detail();
    fillThumbs(d);
  });

  /** Lo que se lleva a la partida, visible antes de tocar Play. */
  function renderStrip(el) {
    const acc = loadAccount();
    const list = (kind, type) => `<ul aria-label="${kind}">${Array.from({ length: LOADOUT_MAX }, (_, i) => {
      const id = acc[kind][i];
      return id ? `<li title="${LOADOUT_TABLES[kind][id].name}">${art(type, id)}</li>` : '<li class="empty"></li>';
    }).join('')}<div class="ui-belt"></div></ul>`;
    el.innerHTML = `${list('tiles', 'tile')}<button class="ui-btn" data-open="loadout">Change</button>${list('turrets', 'turret')}`;
    fillThumbs(el);
  }

  return {
    /** Gira el portal del panel visible. */
    update(time) {
      for (const p of portals) if (p.canvas.offsetParent) p.draw('both', 1, time);
    },
    renderProgression,
    renderStrip,
    renderLoadout() {
      draft = null;
      renderLoadout();
    },
    getLevel: () => loadAccount().level,
    setLevel(level) {
      account = saveAccount({ ...loadAccount(), level });
      draft = null;
      renderProgression();
      renderLoadout();
    },
  };
}
