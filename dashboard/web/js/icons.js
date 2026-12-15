// Weather icons (inline SVG, no network needed) and WMO weather codes.

const S = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';

const sun = `<circle cx="12" cy="12" r="4.2" ${S} stroke="#ffd36b"/><g ${S} stroke="#ffd36b"><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></g>`;
const moon = `<path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z" ${S} stroke="#cfd8ff"/>`;
const cloud = `<path d="M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 9.6 4.5 4.5 0 0 0 7 18.5z" ${S}/>`;
const smallSun = `<circle cx="8" cy="8" r="3" ${S} stroke="#ffd36b"/><path d="M8 2.5v1M2.5 8h1M4.1 4.1l.7.7M11.9 4.1l-.7.7" ${S} stroke="#ffd36b"/>`;
const cloudLow = `<path d="M8.5 20h9a3.6 3.6 0 0 0 .5-7.15 5 5 0 0 0-9.6-.9A4 4 0 0 0 8.5 20z" ${S}/>`;
const rain = `<path d="M8.5 20.5l-1 2M12.5 20.5l-1 2M16.5 20.5l-1 2" ${S} stroke="#8ec5ff"/>`;
const snow = `<path d="M8.5 21.5h.01M12.5 22.5h.01M16.5 21.5h.01" ${S} stroke-width="2.4"/>`;
const bolt = `<path d="M12.5 17l-2 3.5h3l-2 3" ${S} stroke="#ffd36b"/>`;
const fog = `<path d="M4 9h16M6 13h12M4 17h16" ${S}/>`;
const cloudUp = `<path d="M7 16h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 7.1 4.5 4.5 0 0 0 7 16z" ${S}/>`;

const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;

// WMO code -> [label, kind]
const CODES = {
  0: ['Ciel dégagé', 'clear'], 1: ['Plutôt dégagé', 'clear'], 2: ['Partiellement nuageux', 'partly'],
  3: ['Couvert', 'cloud'], 45: ['Brouillard', 'fog'], 48: ['Brouillard givrant', 'fog'],
  51: ['Bruine légère', 'rain'], 53: ['Bruine', 'rain'], 55: ['Bruine dense', 'rain'],
  56: ['Bruine verglaçante', 'rain'], 57: ['Bruine verglaçante', 'rain'],
  61: ['Pluie faible', 'rain'], 63: ['Pluie', 'rain'], 65: ['Forte pluie', 'rain'],
  66: ['Pluie verglaçante', 'rain'], 67: ['Pluie verglaçante', 'rain'],
  71: ['Neige faible', 'snow'], 73: ['Neige', 'snow'], 75: ['Forte neige', 'snow'], 77: ['Grains de neige', 'snow'],
  80: ['Averses', 'rain'], 81: ['Averses', 'rain'], 82: ['Fortes averses', 'rain'],
  85: ['Averses de neige', 'snow'], 86: ['Averses de neige', 'snow'],
  95: ['Orage', 'storm'], 96: ['Orage et grêle', 'storm'], 99: ['Orage et grêle', 'storm'],
};

export function weatherLabel(code) {
  return (CODES[code] || ['—'])[0];
}

export function weatherIcon(code, isDay = true) {
  const kind = (CODES[code] || [null, 'cloud'])[1];
  switch (kind) {
    case 'clear': return svg(isDay ? sun : moon);
    case 'partly': return svg((isDay ? smallSun : '') + cloudLow);
    case 'fog': return svg(fog);
    case 'rain': return svg(cloudUp + rain);
    case 'snow': return svg(cloudUp + snow);
    case 'storm': return svg(cloudUp + bolt);
    default: return svg(cloud);
  }
}
