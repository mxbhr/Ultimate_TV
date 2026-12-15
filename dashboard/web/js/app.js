import { loadConfig } from './config.js';
import { renderWeather, loadEvents, renderAgenda, loadDepartures, renderTransit } from './widgets.js';
import { demoEvents, demoDepartures, demoPhotos } from './demo.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
if (params.get('mode') === 'screensaver') document.body.classList.add('saver');

// Run a task now and every `ms`, without letting one failure stop the dashboard.
function every(ms, task) {
  const run = () => task().catch((err) => console.warn(err.message));
  run();
  return setInterval(run, ms);
}

// ---------------------------------------------------------------- Clock and night dimming

function minutesOf(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function tick(cfg) {
  const now = new Date();
  $('clock').textContent = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  $('date').textContent = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  const m = now.getHours() * 60 + now.getMinutes();
  const from = minutesOf(cfg.night.from);
  const to = minutesOf(cfg.night.to);
  const isNight = from > to ? (m >= from || m < to) : (m >= from && m < to);
  $('night').style.opacity = isNight ? cfg.night.dim : 0;
}

// ---------------------------------------------------------------- Photos

function photoList(cfg) {
  const bridge = window.UltimateTV;
  if (bridge && bridge.photos) {
    const names = JSON.parse(bridge.photos() || '[]');
    if (names.length) return names.map((n) => '/photos/' + encodeURIComponent(n));
  }
  if (cfg.photos.length) return cfg.photos;
  return demoPhotos;
}

function startPhotos(cfg) {
  const layers = document.querySelectorAll('.photo');
  let list = photoList(cfg);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  let index = -1;
  let front = 0;
  let timer;

  const show = (step) => {
    if (!list.length) return;
    index = (index + step + list.length) % list.length;
    const url = list[index];
    const img = new Image();
    img.onload = () => {
      const next = layers[1 - front];
      next.style.backgroundImage = `url("${url}")`;
      next.classList.add('on');
      layers[front].classList.remove('on');
      front = 1 - front;
    };
    img.src = url;
  };

  const restart = () => {
    clearInterval(timer);
    timer = setInterval(() => show(1), cfg.photoSeconds * 1000);
  };

  show(1);
  restart();

  // Remote: left / right to browse photos.
  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { show(1); restart(); }
    if (e.key === 'ArrowLeft') { show(-1); restart(); }
  });
  // New photos pushed to the stick are picked up every hour.
  setInterval(() => { list = photoList(cfg); }, 3600000);
}

// ---------------------------------------------------------------- Start

async function main() {
  const cfg = await loadConfig();
  if (cfg.demo) $('badge').hidden = false;
  
  tick(cfg);
  setInterval(() => tick(cfg), 1000);
  startPhotos(cfg);
  
  every(15 * 60000, () => renderWeather($('weather'), cfg));
  
  if (cfg.demo) {
    setInterval(() => renderAgenda($('agenda'), demoEvents()), 60000);
    renderAgenda($('agenda'), demoEvents());
    const deps = demoDepartures();
    renderTransit($('transit'), deps);
    setInterval(() => renderTransit($('transit'), deps), 20000);
  } else {
    if (cfg.calendars.length) {
      let events = [];
      every(10 * 60000, async () => { events = await loadEvents(cfg); renderAgenda($('agenda'), events); });
      setInterval(() => renderAgenda($('agenda'), events), 60000);
    }
    if (cfg.cts && cfg.cts.token && cfg.cts.stops?.length) {
      every(30000, async () => renderTransit($('transit'), await loadDepartures(cfg)));
    }
  }
  }

main();
