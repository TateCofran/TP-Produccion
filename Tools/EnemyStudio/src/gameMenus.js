// Pausa, opciones y resultado: un solo panel a la vez sobre la partida o el hub.
import { MAX_ACCOUNT_LEVEL, REALMS, loadAccount, xpForNext } from './gameData.js';
import { essenceIcon, fillThumbs, icon } from './uiKit.js';

const KEY = 'voxelStudio.options';
const DEFAULTS = { music: 70, sfx: 80, mode: 'Fullscreen', resolution: '1920 x 1080', calm: false };
export const options = { ...DEFAULTS };
try {
  Object.assign(options, JSON.parse(localStorage.getItem(KEY) || '{}'));
} catch { /* se usan los valores iniciales */ }

export function createGameMenus() {
  const el = Object.assign(document.createElement('div'), { className: 'game-ui gm-overlay hidden', lang: 'en' });
  document.body.append(el);
  let actions = {};
  let onEscape = null;

  function show(html, handlers, escape) {
    el.innerHTML = html;
    actions = handlers;
    onEscape = escape;
    el.classList.remove('hidden');
    el.querySelector('.primary, button')?.focus({ preventScroll: true });
    fillThumbs(el);
  }
  function close() {
    el.classList.add('hidden');
    el.innerHTML = '';
    onEscape = null;
  }

  el.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-act]');
    if (btn) actions[btn.dataset.act]?.();
  });
  el.addEventListener('input', ({ target }) => {
    const key = target.name;
    if (!key) return;
    options[key] = target.type === 'checkbox' ? target.checked : target.type === 'range' ? Number(target.value) : target.value;
    if (target.type === 'range') {
      target.style.setProperty('--v', target.value);
      target.nextElementSibling.textContent = target.value;
    }
    localStorage.setItem(KEY, JSON.stringify(options));
  });
  // Antes que el resto: Escape cierra el menú y no llega a la partida
  window.addEventListener('keydown', (ev) => {
    if (!onEscape || ev.key !== 'Escape') return;
    ev.stopImmediatePropagation();
    onEscape();
  }, true);

  function openOptions(back = close) {
    const range = (key, name, glyph) => `<label class="gm-field">${icon(glyph)}<span>${name}</span>
      <input type="range" name="${key}" min="0" max="100" step="5" value="${options[key]}" style="--v:${options[key]}" /><output>${options[key]}</output></label>`;
    const select = (key, name, list) => `<label class="gm-field">${icon('screen')}<span>${name}</span>
      <select name="${key}">${list.map((o) => `<option ${o === options[key] ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`;
    show(`<section class="ui-panel gm-box gm-options" role="dialog" aria-modal="true" aria-label="Options"><h2>Options</h2>
      ${range('music', 'Music', 'sound')}${range('sfx', 'Sound effects', 'sound')}
      ${select('mode', 'Display mode', ['Fullscreen', 'Borderless', 'Windowed'])}
      ${select('resolution', 'Resolution', ['1280 x 720', '1600 x 900', '1920 x 1080', '2560 x 1440'])}
      <label class="gm-field">${icon('eye')}<span>Reduce flashes</span><input type="checkbox" name="calm" ${options.calm ? 'checked' : ''} /></label>
      <button class="ui-btn" data-act="back">Back</button></section>`, { back }, back);
  }

  function openPause({ onResume, onExit }) {
    const again = () => openPause({ onResume, onExit });
    const resume = () => {
      close();
      onResume();
    };
    show(`<section class="ui-panel gm-box" role="dialog" aria-modal="true" aria-label="Paused"><h2>Paused</h2><div class="gm-list">
      <button class="ui-btn primary big" data-act="resume">Resume</button>
      <button class="ui-btn big" data-act="options">Options</button>
      <button class="ui-btn big" data-act="exit">Exit to menu</button></div></section>`,
    { resume, options: () => openOptions(again), exit: () => { close(); onExit(); } }, resume);
  }

  /** stats: { wave, total, time, kills, essence: { mortal, shadow } } */
  function openResult({ win, stats, onRetry, onExit }) {
    const level = loadAccount().level;
    const need = xpForNext(level);
    const xp = (realm) => {
      const gain = Math.floor(stats.essence[realm]);
      const maxed = level >= MAX_ACCOUNT_LEVEL;
      return `<div class="${realm}"><h3>${essenceIcon(realm)}${REALMS[realm].name}<b>+${gain} XP</b></h3>
        <div class="ui-bar"><i style="--v:${maxed ? 100 : Math.min(100, (gain / need) * 100)}"></i></div>
        <p>${maxed ? 'Max level' : `Lv ${level}, ${need} XP to level up`}</p></div>`;
    };
    const mins = `${Math.floor(stats.time / 60)}:${String(Math.floor(stats.time % 60)).padStart(2, '0')}`;
    const run = (fn) => () => {
      close();
      fn();
    };
    show(`<section class="ui-panel gm-box gm-result ${win ? 'win' : 'lose'}" role="dialog" aria-modal="true" aria-label="Result">
      <h2>${win ? 'Victory' : 'The core has fallen'}</h2>
      <p class="gm-sub">Wave ${stats.wave} of ${stats.total}</p>
      <div class="gm-xp">${xp('mortal')}${xp('shadow')}</div>
      <dl class="gm-facts">
        <div><dt>Time</dt><dd>${mins}</dd></div><div><dt>Kills</dt><dd>${stats.kills}</dd></div><div><dt>Waves</dt><dd>${stats.waves}</dd></div>
      </dl>
      <div class="gm-actions"><button class="ui-btn primary big" data-act="retry">Retry</button><button class="ui-btn big" data-act="exit">Main menu</button></div></section>`,
    { retry: run(onRetry), exit: run(onExit) }, null);
  }

  return { openPause, openOptions, openResult, close, get isOpen() { return !el.classList.contains('hidden'); } };
}
