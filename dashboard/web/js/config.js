// Configuration. On the TV, config.json is pushed to the app's folder by
// scripts/dashboard.sh. In a browser, it is read from web/config.json.
// Without one, the dashboard runs in demo mode.

export const DEFAULTS = {
  city: 'Strasbourg',
  latitude: 48.5734,
  longitude: 7.7521,
  photoSeconds: 45,
  calendars: [],          // [{ name, url, color }]
  cts: null,              // { token, stops: [{ ref, name }] }
  night: { from: '23:30', to: '07:00', dim: 0.75 },
  photos: [],             // optional image URLs, used when no photo is on the stick
};

export async function loadConfig() {
  const bridge = window.UltimateTV;
  if (bridge && bridge.config) {
    const raw = bridge.config();
    if (raw) return merge(JSON.parse(raw));
  }
  try {
    const r = await fetch('config.json', { cache: 'no-store' });
    if (r.ok) return merge(await r.json());
  } catch { /* no config file */ }
  return { ...DEFAULTS, demo: true };
}

function merge(user) {
  return {
    ...DEFAULTS,
    ...user,
    night: { ...DEFAULTS.night, ...(user.night || {}) },
  };
}
