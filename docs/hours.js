/* ---------- opening hours: the simple OpenStreetMap forms only; anything else is left unsaid ---------- */
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
export function parseHours(s){
  if (!s || !s.trim()) return null; s = s.trim();
  if (s === '24/7') return DAYS.map(() => [[0, 1440]]);
  const week = DAYS.map(() => null);
  for (const rule of s.split(';').map(r => r.trim()).filter(Boolean)){
    const m = rule.match(/^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?,?)+)?\s*(off|closed|(?:\d{1,2}:\d{2}-\d{1,2}:\d{2},?\s*)+)$/);
    if (!m) return null;
    let days = [];
    if (m[1]) for (const part of m[1].split(',').filter(Boolean)){ const [a, b] = part.split('-').map(d => DAYS.indexOf(d));
      if (b === undefined) days.push(a); else for (let d = a; ; d = (d + 1) % 7){ days.push(d); if (d === b) break; } }
    else days = [0, 1, 2, 3, 4, 5, 6];
    const spans = /off|closed/.test(m[2]) ? [] : m[2].split(',').map(t => t.trim()).filter(Boolean).map(t => { const [a, b] = t.split('-').map(x => { const [h, mi] = x.split(':').map(Number); return h * 60 + mi; }); return [a, b <= a ? b + 1440 : b]; });
    if (spans.some(([a,b])=>a>=1440||b>2880)||/:([6-9]\d)/.test(m[2])) return null;
    for (const d of days) week[d] = spans;
  }
  return week;
}
export const clock = m => { m %= 1440; const h = Math.floor(m / 60), mi = m % 60; return `${h % 12 || 12}${mi ? ':' + String(mi).padStart(2, '0') : ''} ${h < 12 ? 'am' : 'pm'}`; };
const lakeClock = new Intl.DateTimeFormat('en-US', {timeZone:'America/New_York',weekday:'short',hour:'numeric',minute:'numeric',hourCycle:'h23'});
export function openNow(p){                    // {open, text} or null when the hours are unknown or not understood
  const closure=(p.closures||[]).find(c=>Date.now()>=Date.parse(c.from)&&Date.now()<Date.parse(c.until));if(closure)return {open:false,text:closure.text};
  if(p.checked && Date.now()-Date.parse(p.checked+'T12:00:00Z')>90*86400000)return null;
  const h = p.facts && p.facts.find(f => f[0] === 'Hours'); const week = h && parseHours(h[1]); if (!week) return null;
  const parts = Object.fromEntries(lakeClock.formatToParts(new Date()).map(x => [x.type, x.value]));
  const d = DAYS.indexOf(parts.weekday.slice(0, 2)), now = +parts.hour * 60 + +parts.minute;
  for (const [day, t] of [[d, now], [(d + 6) % 7, now + 1440]]) for (const [a, b] of week[day] || []) if (t >= a && t < b) return {open: true, text: b - a >= 1440 ? 'Open now · 24 hours' : `Open now · until ${clock(b)}`};
  const later = (week[d] || []).filter(([a]) => a > now).sort((x, y) => x[0] - y[0])[0];
  return {open: false, text: later ? `Closed now · opens ${clock(later[0])}` : 'Closed now'};
}
