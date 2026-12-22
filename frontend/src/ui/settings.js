const KEY = 'keytune.settings.v1';

export function loadSettings() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

export function saveSettings(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch { /* private mode or storage full: ignore */ }
}
