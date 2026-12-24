const NONE = [];

// Debug panel under the main controls: sound state and test actions.
// actions: [{ label, run(), pressed?(), group? }], one row per group; the selected mode's own `debug` comes after them.
export function mountPanel(engine, actions) {
  const root = document.createElement('details');
  root.className = 'debug';
  root.open = true;
  root.innerHTML = '<summary>Debug</summary><dl></dl><div class="debug-actions"></div>';
  document.querySelector('.app').appendChild(root);
  const [stateEl, actionsEl] = [root.querySelector('dl'), root.querySelector('.debug-actions')];
  let shown = [], actionsFor = null;

  const modeDebug = () => engine.modeDebug;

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
    const rows = {
      Sound: `${engine.type} · ${engine.preset}`,
      Audio: engine.audioState,
      Intensity: engine.intensity.toFixed(2),
      ...modeDebug().state?.(),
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
