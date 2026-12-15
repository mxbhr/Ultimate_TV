// HTTP helpers. In the Android app, requests go through the native bridge
// (no CORS limits, so private calendar links and the CTS API work).
// In a desktop browser, they fall back to fetch().

const pending = new Map();
let seq = 0;

window.__nativeHttpDone = (id, status, body) => {
  const p = pending.get(id);
  if (!p) return;
  pending.delete(id);
  if (status >= 200 && status < 300) p.resolve(body);
  else p.reject(new Error(`HTTP ${status}: ${String(body).slice(0, 120)}`));
};

export function getText(url, { auth = '' } = {}) {
  url = url.replace(/^webcal:\/\//i, 'https://');
  const bridge = window.UltimateTV;
  if (bridge && bridge.fetch) {
    return new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      bridge.fetch(id, url, auth);
      setTimeout(() => {
        if (pending.delete(id)) reject(new Error('timeout'));
      }, 20000);
    });
  }
  return fetch(url, { headers: auth ? { Authorization: auth } : {} }).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.text();
  });
}

export async function getJSON(url, opts) {
  return JSON.parse(await getText(url, opts));
}
