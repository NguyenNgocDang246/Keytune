import { trace } from './trace.js';

const LOG_ROWS = 40;
const NONE = [];

// Debug panel under the main controls: state, test actions and recent events.
// actions: [{ label, run(), pressed?(), group? }], one row per group; the selected mode's own `debug` comes after them.
export function mountPanel(engine, actions) {
  const root = document.createElement('details');
  root.className = 'debug';
  root.open = true;
  root.innerHTML = '<summary>Debug</summary><dl></dl><div class="debug-actions"></div><ol></ol>';
  document.querySelector('.app').appendChild(root);
  const [stateEl, actionsEl, logEl] = [root.querySelector('dl'), root.querySelector('.debug-actions'), root.querySelector('ol')];
  let shown = [], actionsFor = null, loggedCount = -1;

  const modeDebug = () => engine.modes[engine.type].debug ?? {};

  // A mode may hand out a different list (e.g. per preset): rebuild whenever it does.
  function buildActions() {
    const modeActions = modeDebug().actions ?? NONE;
    if (actionsFor === modeActions) return;
    actionsFor = modeActions;
    const rows = new Map();
    shown = [...actions, ...modeActions].map((a) => {
      const b = document.createElement('button');
      b.textContent = a.label;
      b.addEventListener('click', () => { a.run(); render(); });
      if (!rows.has(a.group)) rows.set(a.group, []);
      rows.get(a.group).push(b);
      return { action: a, button: b };
    });
    actionsEl.replaceChildren(...[...rows].map(([group, buttons]) => {
      const row = document.createElement('div'), chips = document.createElement('div');
      row.className = 'row';
      chips.className = 'chips';
      chips.append(...buttons);
      if (group) {
        const label = document.createElement('span');
        label.className = 'label';
        label.textContent = group;
        row.append(label);
      }
      row.append(chips);
      return row;
    }));
  }

  function renderState() {
    const { intensity } = engine.stats;
    const rows = {
      Sound: `${engine.type} · ${engine.preset}`,
      Audio: engine.audioState,
      Intensity: intensity.toFixed(2),
      ...modeDebug().state?.(),
    };
    stateEl.replaceChildren(...Object.entries(rows).flatMap(([k, v]) => {
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = k;
      dd.textContent = v;
      return [dt, dd];
    }));
  }

  function renderLog() {
    if (loggedCount === trace.count) return;
    loggedCount = trace.count;
    logEl.replaceChildren(...trace.events.slice(-LOG_ROWS).reverse().map((e) => {
      const li = document.createElement('li');
      li.innerHTML = '<time></time><span class="tag"></span><span></span>';
      const [time, tag, text] = li.children;
      time.textContent = e.at.toFixed(1);
      tag.textContent = e.tag;
      text.textContent = e.text;
      return li;
    }));
  }

  function render() {
    if (!root.open) return;
    buildActions();
    for (const { action, button } of shown) {
      if (action.pressed) button.setAttribute('aria-pressed', String(!!action.pressed()));
    }
    renderState();
    renderLog();
  }

  root.addEventListener('toggle', render);
  render();
  setInterval(render, 200);
}
