const NONE = [];

// actions: [{ label, run(), pressed?(), group? }], one row per group; the engine's own `debug` comes after them.
export function mountPanel(engine, actions) {
  const root = document.createElement('details');
  root.className = 'debug';
  root.open = true;
  root.innerHTML = '<summary>Debug</summary><dl></dl><div class="debug-actions"></div>';
  document.querySelector('.app').appendChild(root);
  const [stateEl, actionsEl] = [root.querySelector('dl'), root.querySelector('.debug-actions')];
  let shown = [], actionsFor = null;

  const engineDebug = () => engine.debug;

  // The engine hands out a different list per preset: rebuild whenever it does.
  function buildActions() {
    const engineActions = engineDebug().actions ?? NONE;
    if (actionsFor === engineActions) return;
    actionsFor = engineActions;
    const rows = new Map();
    shown = [...actions, ...engineActions].map((a) => {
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
    const rows = {
      Preset: engine.preset ?? '–',
      Audio: engine.audioState,
      Intensity: engine.intensity.toFixed(2),
      ...engineDebug().state?.(),
    };
    stateEl.replaceChildren(...Object.entries(rows).flatMap(([k, v]) => {
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = k;
      dd.textContent = v;
      return [dt, dd];
    }));
  }

  function render() {
    if (!root.open) return;
    buildActions();
    for (const { action, button } of shown) {
      if (action.pressed) button.setAttribute('aria-pressed', String(!!action.pressed()));
    }
    renderState();
  }

  root.addEventListener('toggle', render);
  render();
  setInterval(render, 200);
}
