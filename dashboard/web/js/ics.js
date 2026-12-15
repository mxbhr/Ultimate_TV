// Minimal iCalendar (.ics) parser with recurrence support for the common cases:
// FREQ=DAILY/WEEKLY/MONTHLY/YEARLY with INTERVAL, COUNT, UNTIL, BYDAY (weekly) and EXDATE.

const DAY = 86400000;
const WEEKDAYS = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

function unfold(text) {
  return text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n');
}

function unescape(v) {
  return v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
}

// Returns { date: Date, allDay: boolean }
export function parseDate(value, params = {}) {
  const v = value.trim();
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s, z] = m;
  if (h === undefined || params.VALUE === 'DATE') {
    return { date: new Date(+y, +mo - 1, +d), allDay: true };
  }
  if (z) return { date: new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +(s || 0))), allDay: false };
  // TZID or floating time: treated as the device's local time.
  return { date: new Date(+y, +mo - 1, +d, +h, +mi, +(s || 0)), allDay: false };
}

function parseLine(line) {
  const colon = line.indexOf(':');
  if (colon < 0) return null;
  const head = line.slice(0, colon);
  const value = line.slice(colon + 1);
  const [name, ...rest] = head.split(';');
  const params = {};
  for (const p of rest) {
    const [k, val] = p.split('=');
    if (k) params[k.toUpperCase()] = (val || '').replace(/^"|"$/g, '');
  }
  return { name: name.toUpperCase(), params, value };
}

export function parseICS(text) {
  const events = [];
  let ev = null;
  for (const raw of unfold(text)) {
    if (raw === 'BEGIN:VEVENT') { ev = { exdates: [] }; continue; }
    if (raw === 'END:VEVENT') { if (ev && ev.start) events.push(ev); ev = null; continue; }
    if (!ev) continue;
    const l = parseLine(raw);
    if (!l) continue;
    switch (l.name) {
      case 'SUMMARY': ev.title = unescape(l.value); break;
      case 'LOCATION': ev.location = unescape(l.value); break;
      case 'DTSTART': Object.assign(ev, { start: parseDate(l.value, l.params) }); break;
      case 'DTEND': ev.end = parseDate(l.value, l.params); break;
      case 'RRULE': ev.rrule = Object.fromEntries(l.value.split(';').map((p) => p.split('='))); break;
      case 'EXDATE':
        for (const v of l.value.split(',')) {
          const d = parseDate(v, l.params);
          if (d) ev.exdates.push(d.date.getTime());
        }
        break;
      case 'STATUS': ev.cancelled = l.value.trim() === 'CANCELLED'; break;
    }
  }
  return events.filter((e) => !e.cancelled);
}

function addMonths(date, n) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + n);
  return d;
}

// All occurrences of the events between `from` and `to`.
export function expand(events, from, to) {
  const out = [];
  for (const ev of events) {
    const start = ev.start.date;
    const duration = ev.end ? ev.end.date - start : (ev.start.allDay ? DAY : 0);
    const push = (s) => {
      if (ev.exdates.includes(s.getTime())) return;
      const e = new Date(s.getTime() + duration);
      if (e > from && s < to) {
        out.push({ title: ev.title || '(sans titre)', location: ev.location, start: s, end: e, allDay: ev.start.allDay });
      }
    };

    const r = ev.rrule;
    if (!r) { push(start); continue; }

    const interval = +(r.INTERVAL || 1);
    const count = r.COUNT ? +r.COUNT : Infinity;
    const until = r.UNTIL ? parseDate(r.UNTIL).date : null;
    const limit = until && until < to ? until : to;
    let n = 0;

    if (r.FREQ === 'WEEKLY') {
      const days = r.BYDAY
        ? r.BYDAY.split(',').map((d) => WEEKDAYS[d.slice(-2)]).filter((d) => d !== undefined).sort()
        : [start.getDay()];
      const weekStart = new Date(start);
      weekStart.setDate(start.getDate() - start.getDay());
      for (let w = 0; w < 1000 && n < count; w++) {
        for (const wd of days) {
          const s = new Date(weekStart);
          s.setDate(weekStart.getDate() + w * 7 * interval + wd);
          if (s < start) continue;
          if (s > limit || n >= count) { w = 1000; break; }
          n++;
          push(s);
        }
      }
      continue;
    }

    for (let i = 0; i < 2000 && n < count; i++) {
      let s;
      if (r.FREQ === 'DAILY') { s = new Date(start); s.setDate(start.getDate() + i * interval); }
      else if (r.FREQ === 'MONTHLY') s = addMonths(start, i * interval);
      else if (r.FREQ === 'YEARLY') s = addMonths(start, i * interval * 12);
      else { push(start); break; }
      if (s > limit) break;
      n++;
      push(s);
    }
  }
  return out.sort((a, b) => a.start - b.start);
}
