const LEFT_CODES = new Set([
  'Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5',
  'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG',
  'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB',
]);

// KeyboardEvent-style key/code → {type, char, zone, t}; null for keys that don't count (Shift, arrows, F1…).
export function normalizeKey(key, code, t) {
  if (!key || key === 'Process' || key === 'Unidentified') key = keyFromCode(code);
  if (!key) return null;

  let type;
  if (key === 'Enter') type = 'enter';
  else if (key === 'Backspace' || key === 'Delete') type = 'backspace';
  else if (key === ' ') type = 'space';
  else if (key.length !== 1) return null;
  else if ('.!?…'.includes(key)) type = 'end';
  else if (',;:'.includes(key)) type = 'pause';
  else if (/\p{L}/u.test(key)) type = 'letter';
  else if (/\d/.test(key)) type = 'digit';
  else type = 'symbol';
  return { type, char: key, zone: LEFT_CODES.has(code) ? 'left' : 'right', t };
}

// While an IME is composing, key = "Process": derive it from code.
function keyFromCode(code) {
  if (/^Key[A-Z]$/.test(code)) return code.slice(3).toLowerCase();
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (code === 'Space') return ' ';
  return null;
}
