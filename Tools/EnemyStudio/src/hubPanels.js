// Paneles Progression y Collection del Hub, armados con los datos reales de gameData.js
import {
  CHOICES, COLLECTION, COLLECTION_MIN, EFFECTS, MAX_ACCOUNT_LEVEL, REALMS, TILES, TURRETS,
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
  let portals = []; // el portal de los dos reinos, en cada panel
  const mountPortal = (root) => {
    portals = portals.filter((p) => p.canvas.isConnected);
    const canvas = root.querySelector('canvas');
    portals.push({ canvas, draw: createPortal(canvas) });
  };
  let added = null; // recién activada: cae en la cinta
  let warning = ''; // por qué no se pudo apagar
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

  /** Ficha de la pieza señalada, entre los dos estantes. */
  function detail() {
    const f = COLLECTION[focus.kind][focus.id];
    const type = focus.kind === 'tiles' ? 'tile' : 'turret';
    const near = type === 'turret' && (f.synergy.tile.length > 3 ? 'any effect' : f.synergy.tile.map((e) => ({ dps: 'damage', antiHeal: 'anti-heal' })[e] || e).join(' or '));
    return `<div class="hl-big">${art(type, focus.id)}</div><strong>${f.name}</strong><span>${describe({ ...f, type })}</span>${
      type === 'turret' ? `<span class="aff ${f.affinity || ''}">${f.affinity ? `+30% in ${REALMS[f.affinity].name}` : 'Same in both realms'}</span><span>Next to ${near} tiles: ${f.synergy.text}</span>` : ''}`;
  }

  const typeOf = (kind) => (kind === 'tiles' ? 'tile' : 'turret');
  /** Lo activado, con lo último que se desbloqueó primero, y cuántas no entran. */
  function onBelt(kind, max) {
    const ids = [...account[kind]].reverse();
    const shown = ids.length > max ? ids.slice(0, max - 1) : ids;
    return { shown, more: ids.length - shown.length };
  }

  function renderLoadout() {
    account = loadAccount();
    const lane = (kind, realm) => {
      const { shown, more } = onBelt(kind, 7);
      const total = account[kind].length + account.off[kind].length;
      const slots = shown.map((id) => `<span class="hl-slot ${id === added ? 'new' : ''}">${art(typeOf(kind), id)}</span>`);
      if (more) slots.push(`<span class="hl-slot more">+${more}</span>`);
      // La más nueva es la que está más cerca del portal
      if (realm === 'mortal') slots.reverse();
      const chance = Math.min(100, Math.round((CHOICES / account[kind].length) * 100));
      return `<section class="hl-lane hub-half ${realm}"><header><h3>${kind === 'tiles' ? 'Tiles' : 'Turrets'}</h3><span>${account[kind].length} of ${total} on</span>
          ${account.off[kind].length ? `<button class="hl-all" data-all="${kind}">Turn all on</button>` : ''}</header>
        <p class="hl-chance">Each one appears in <b>${chance}%</b> of choices</p>
        <div class="hl-slots">${slots.join('')}</div><div class="ui-belt"></div></section>`;
    };
    const shelf = (kind) => `<div class="hl-shelf" tabindex="-1">${Object.entries(COLLECTION[kind]).map(([id, d]) => {
      const type = typeOf(kind);
      if (d.unlock > account.level) {
        return `<div class="hl-item locked" title="${d.name}: unlocks at Lv ${d.unlock}"><span class="hl-crate">${icon('lock')}Lv ${d.unlock}</span></div>`;
      }
      // Marca: efecto del tile o reino en el que la torreta pega más
      const mark = type === 'tile' ? d.effect !== 'basic' && [EFFECTS[d.effect].color, effectIcon(d.effect)] : d.affinity && [`var(--${d.affinity})`, icon('up')];
      const on = account[kind].includes(id);
      const tag = !on ? 'Off' : d.unlock === account.level && d.unlock > 1 ? 'New' : '';
      return `<button class="hl-item" data-kind="${kind}" data-id="${id}" aria-pressed="${on}">${mark ? `<span class="hl-kind" style="--kind:${mark[0]}">${mark[1]}</span>` : ''}
        ${tag ? `<em class="hl-tag ${tag.toLowerCase()}">${tag}</em>` : ''}<span class="hl-art">${art(type, id)}</span><span>${d.name}</span></button>`;
    }).join('')}</div>`;

    const scrolls = [...loadoutEl.querySelectorAll('.hl-shelf')].map((p) => p.scrollTop);
    const again = document.activeElement?.closest?.('#hub-loadout-panel [data-id]')?.dataset.id;
    loadoutEl.innerHTML = `
      <div class="hl-top">${lane('tiles', 'mortal')}<div class="hl-portal"><canvas aria-hidden="true"></canvas></div>${lane('turrets', 'shadow')}</div>
      <div class="hl-body">${shelf('tiles')}
        <div class="hl-side"><div class="hl-detail">${detail()}</div>
          <span class="hl-status ${warning ? 'error' : ''}" role="status">${warning || 'Click a piece to turn it on or off. New unlocks start on.'}</span></div>
        ${shelf('turrets')}</div>`;
    added = null;
    warning = '';
    mountPortal(loadoutEl);
    loadoutEl.querySelectorAll('.hl-shelf').forEach((p, i) => (p.scrollTop = scrolls[i] || 0));
    if (again) loadoutEl.querySelector(`.hl-item[data-id="${again}"]`)?.focus();
    fillThumbs(loadoutEl);
  }

  // Se guarda al tocar: no hay nada que confirmar
  loadoutEl.addEventListener('click', (ev) => {
    const all = ev.target.closest('[data-all]');
    const btn = ev.target.closest('.hl-item[data-id]');
    if (!all && !btn) return;
    const off = { ...account.off };
    if (all) off[all.dataset.all] = [];
    else {
      const { kind, id } = btn.dataset;
      focus = { kind, id };
      if (off[kind].includes(id)) {
        off[kind] = off[kind].filter((x) => x !== id);
        added = id;
      } else if (account[kind].length > COLLECTION_MIN) off[kind] = [...off[kind], id];
      else warning = `Keep at least ${COLLECTION_MIN} ${kind} on.`;
    }
    saveAccount({ ...account, off });
    renderLoadout();
    onSaved?.();
  });
  loadoutEl.addEventListener('pointerover', (ev) => {
    const btn = ev.target.closest('.hl-item[data-id]');
    if (!btn || (focus.id === btn.dataset.id && focus.kind === btn.dataset.kind)) return;
    focus = { kind: btn.dataset.kind, id: btn.dataset.id };
    const d = loadoutEl.querySelector('.hl-detail');
    d.innerHTML = detail();
    fillThumbs(d);
  });

  /** Lo que puede salir en la partida, visible antes de tocar Play. */
  function renderStrip(el) {
    account = loadAccount();
    const list = (kind, type) => {
      const { shown, more } = onBelt(kind, 5);
      return `<ul aria-label="${kind}">${shown.map((id) => `<li title="${COLLECTION[kind][id].name}">${art(type, id)}</li>`).join('')}${more ? `<li class="more">+${more}</li>` : ''}<div class="ui-belt"></div></ul>`;
    };
    el.innerHTML = `${list('tiles', 'tile')}<button class="ui-btn" data-open="loadout">Collection</button>${list('turrets', 'turret')}`;
    fillThumbs(el);
  }

  return {
    /** Gira el portal del panel visible. */
    update(time) {
      for (const p of portals) if (p.canvas.offsetParent) p.draw('both', 1, time);
    },
    renderProgression,
    renderStrip,
    renderLoadout,
    getLevel: () => loadAccount().level,
    setLevel(level) {
      account = saveAccount({ ...loadAccount(), level });
      renderProgression();
      renderLoadout();
    },
  };
}
