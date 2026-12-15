// Sample data shown when no config is present (preview and first launch).

export function demoEvents() {
  const at = (dayOffset, h, m = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + dayOffset);
    d.setHours(h, m, 0, 0);
    return d;
  };
  const allDay = (dayOffset) => {
    const d = new Date();
    d.setDate(d.getDate() + dayOffset);
    d.setHours(0, 0, 0, 0);
    return d;
  };
  const ev = (title, start, minutes, color, isAllDay = false) => ({
    title, start, end: new Date(start.getTime() + minutes * 60000), color, allDay: isAllDay,
  });
  return [
    ev('Réunion projet', at(0, 18), 60, '#f5a97f'),
    ev('Sport', at(0, 20, 30), 60, '#8ec5ff'),
    ev('Marché de Noël avec les amis', at(1, 18), 180, '#a6da95'),
    ev('Anniversaire de Julie', allDay(2), 24 * 60, '#c6a0f6', true),
    ev('Appel client', at(2, 10), 30, '#8ec5ff'),
    ev('Dîner chez les parents', at(3, 19, 30), 150, '#a6da95'),
  ].filter((e) => e.end > new Date()).sort((a, b) => a.start - b.start);
}

export function demoDepartures() {
  const t = (min) => new Date(Date.now() + min * 60000);
  return [
    { name: 'Homme de Fer', departures: [
      { line: 'A', dest: 'Parc des Sports', time: t(2) },
      { line: 'D', dest: 'Kehl Rathaus', time: t(6) },
      { line: 'C', dest: 'Neuhof Rodolphe Reuss', time: t(11) },
    ] },
  ];
}

// Generated backgrounds (no image files needed for the demo).
export const demoPhotos = ['img/demo-1.jpg', 'img/demo-2.jpg', 'img/demo-3.jpg'];
