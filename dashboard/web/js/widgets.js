import { getJSON, getText } from './net.js';
import { parseICS, expand } from './ics.js';
import { weatherIcon, weatherLabel } from './icons.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hhmm = (d) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

// ---------------------------------------------------------------- Weather

export async function renderWeather(el, cfg) {
  const url = 'https://api.open-meteo.com/v1/forecast'
    + `?latitude=${cfg.latitude}&longitude=${cfg.longitude}`
    + '&current=temperature_2m,apparent_temperature,weather_code,is_day'
    + '&hourly=temperature_2m,weather_code,precipitation_probability,is_day'
    + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
    + '&timezone=auto&forecast_days=4';
  const w = await getJSON(url);
  const c = w.current;

  const now = Date.now();
  const firstHour = w.hourly.time.findIndex((t) => new Date(t).getTime() > now);
  const hours = [];
  for (let i = firstHour; i < w.hourly.time.length && hours.length < 5; i += 3) {
    hours.push({
      t: new Date(w.hourly.time[i]).getHours() + 'h',
      code: w.hourly.weather_code[i],
      day: w.hourly.is_day[i] === 1,
      temp: Math.round(w.hourly.temperature_2m[i]),
      rain: w.hourly.precipitation_probability[i],
    });
  }
  const days = w.daily.time.slice(1, 4).map((t, k) => ({
    t: new Date(t).toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', ''),
    code: w.daily.weather_code[k + 1],
    max: Math.round(w.daily.temperature_2m_max[k + 1]),
    min: Math.round(w.daily.temperature_2m_min[k + 1]),
    rain: w.daily.precipitation_probability_max[k + 1],
  }));

  const rain = (p) => `<div class="rain">${p >= 30 ? p + ' %' : ''}</div>`;
  el.innerHTML = `
    <h2>${esc(cfg.city)}</h2>
    <div class="now">
      ${weatherIcon(c.weather_code, c.is_day === 1)}
      <div>
        <div class="temp">${Math.round(c.temperature_2m)}°</div>
        <div class="desc">${weatherLabel(c.weather_code)} · ressenti ${Math.round(c.apparent_temperature)}°</div>
      </div>
    </div>
    <div class="hours">${hours.map((h) => `
      <div class="slot"><div class="t">${h.t}</div>${weatherIcon(h.code, h.day)}<div class="v">${h.temp}°</div>${rain(h.rain)}</div>`).join('')}
    </div>
    <div class="days">${days.map((d) => `
      <div class="slot"><div class="t">${d.t}</div>${weatherIcon(d.code)}<div class="v">${d.max}°<span class="lo">${d.min}°</span></div>${rain(d.rain)}</div>`).join('')}
    </div>`;
  el.hidden = false;
}

// ---------------------------------------------------------------- Agenda

export async function loadEvents(cfg) {
  const from = startOfDay(new Date());
  const to = new Date(from.getTime() + 4 * 86400000);
  const all = [];
  await Promise.all(cfg.calendars.map(async (cal, i) => {
    try {
      const events = expand(parseICS(await getText(cal.url)), from, to);
      for (const e of events) all.push({ ...e, color: cal.color || ['#8ec5ff', '#f5a97f', '#a6da95', '#c6a0f6'][i % 4] });
    } catch (err) {
      console.warn('Calendar failed:', cal.name, err.message);
    }
  }));
  return all.filter((e) => e.end > new Date()).sort((a, b) => a.start - b.start);
}

export function renderAgenda(el, events) {
  const today = startOfDay(new Date()).getTime();
  const label = (d) => {
    const diff = Math.round((startOfDay(d).getTime() - today) / 86400000);
    if (diff <= 0) return "Aujourd'hui";
    if (diff === 1) return 'Demain';
    return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' });
  };

  let html = '<h2>Agenda</h2>';
  if (!events.length) {
    html += '<div class="empty">Rien de prévu ces prochains jours.</div>';
  } else {
    let current = '';
    for (const e of events.slice(0, 5)) {
      const l = label(e.start < new Date() ? new Date() : e.start);
      if (l !== current) { html += `<div class="day-label">${esc(l)}</div>`; current = l; }
      const when = e.allDay ? 'Journée' : (e.start < new Date() ? 'En cours' : hhmm(e.start));
      html += `<div class="event"><span class="dot" style="background:${esc(e.color)}"></span>
        <span class="when">${when}</span><span class="what">${esc(e.title)}</span></div>`;
    }
  }
  el.innerHTML = html;
  el.hidden = false;
}

// ---------------------------------------------------------------- Transit (CTS Strasbourg, SIRI-lite)

const LINE_COLORS = { A: '#e3001b', B: '#00a7e1', C: '#f29400', D: '#00963f', E: '#8f73b3', F: '#9ac31c', G: '#f6be00', H: '#a6005b' };
const text = (v) => (Array.isArray(v) ? text(v[0]) : v && typeof v === 'object' ? (v.value ?? '') : (v ?? ''));

export async function loadDepartures(cfg) {
  const auth = 'Basic ' + btoa(cfg.cts.token + ':');
  return Promise.all(cfg.cts.stops.map(async (stop) => {
    const url = 'https://api.cts-strasbourg.eu/v1/siri/2.0/stop-monitoring'
      + `?MonitoringRef=${encodeURIComponent(stop.ref)}&MaximumStopVisits=4&VehicleMode=undefined`;
    const data = await getJSON(url, { auth });
    const visits = data?.ServiceDelivery?.StopMonitoringDelivery?.[0]?.MonitoredStopVisit || [];
    return {
      name: stop.name,
      departures: visits.map((v) => {
        const j = v.MonitoredVehicleJourney || {};
        const call = j.MonitoredCall || {};
        return {
          line: text(j.PublishedLineName) || text(j.LineRef),
          dest: text(j.DestinationName),
          time: new Date(call.ExpectedDepartureTime || call.ExpectedArrivalTime || call.AimedDepartureTime),
        };
      }),
    };
  }));
}

export function renderTransit(el, stops) {
  const now = Date.now();
  let html = '<h2>Prochains départs</h2>';
  for (const s of stops) {
    html += `<div class="stop">${esc(s.name)}</div>`;
    const deps = s.departures.filter((d) => d.time.getTime() > now - 30000).slice(0, 3);
    if (!deps.length) html += '<div class="empty">Aucun passage prévu</div>';
    for (const d of deps) {
      const m = Math.max(0, Math.round((d.time.getTime() - now) / 60000));
      const color = LINE_COLORS[d.line] || '#5e6673';
      html += `<div class="dep"><span class="line" style="background:${color}">${esc(d.line)}</span>
        <span class="dest">${esc(d.dest)}</span>
        <span class="mins">${m === 0 ? 'à quai' : `${m}<small>min</small>`}</span></div>`;
    }
  }
  el.innerHTML = html;
  el.hidden = false;
}
