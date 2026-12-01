// Writes public/plan.ics: four daily study blocks, Saturday to Thursday, 24 days from 2 December 2026.
import { writeFileSync } from 'node:fs';
const START = Date.UTC(2026, 11, 2, 16, 0); // 19:00 in Riyadh, which has no daylight saving time
const BLOCKS = [['Recall', 30], ['Project', 120], ['Theory', 60], ['Practice', 30]];
const stamp = ms => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
let at = START;
const events = BLOCKS.map(([name, min]) => {
  const from = at;
  at += min * 60000;
  return ['BEGIN:VEVENT', `UID:${name.toLowerCase()}@masar`, `DTSTAMP:${stamp(START)}`, `DTSTART:${stamp(from)}`, `DTEND:${stamp(at)}`,
    'RRULE:FREQ=WEEKLY;BYDAY=SA,SU,MO,TU,WE,TH;COUNT=24', `SUMMARY:Masar: ${name}`, 'END:VEVENT'].join('\r\n');
});
writeFileSync(new URL('../public/plan.ics', import.meta.url), ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Masar//Study plan//EN', 'X-WR-CALNAME:Masar', ...events, 'END:VCALENDAR', ''].join('\r\n'));
