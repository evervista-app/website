// Where the sun is, for the page's own sums. The same as in the app (scenes/shared/vista.js), and good to about a minute. Nothing leaves the page.
const RAD = Math.PI / 180, HOUR = 36e5;
function sunNow(ms, lon) { // h: hours by the sun, 12 when it is highest; dec: how far north it stands
  const D = ms / 864e5 - 10957.5, g = (357.529 + .98560028 * D) * RAD, q = 280.459 + .98564736 * D, L = (q + 1.915 * Math.sin(g) + .020 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / RAD, eq = ((q - ra + 180) % 360 + 360) % 360 - 180;
  return { dec: Math.asin(Math.sin(e) * Math.sin(L)), h: (((ms / HOUR + (lon + eq) / 15) % 24) + 24) % 24 };
}
// Half a day's length in hours. 12: the sun doesn't set; 0: it doesn't rise.
function halfDay(dec, lat) {
  const c = (Math.sin(-.833 * RAD) - Math.sin(lat * RAD) * Math.sin(dec)) / Math.max(1e-6, Math.cos(lat * RAD) * Math.cos(dec));
  return Math.acos(Math.max(-1, Math.min(1, c))) / RAD / 15;
}
const dateIn = (ms, zone) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);
// Today in a city: noon and sunset by the sun in milliseconds, and half the day's length. set is null where the sun doesn't set or rise today.
function today(city, now = Date.now()) {
  const date = dateIn(now, city.zone);
  let noon = Date.parse(date + 'T12:00Z') - city.lon / 15 * HOUR;
  for (const k of [-1, 1]) if (dateIn(noon, city.zone) !== date && dateIn(noon + k * 24 * HOUR, city.zone) === date) noon += k * 24 * HOUR;
  noon += (12 - sunNow(noon, city.lon).h) * HOUR;
  let half = halfDay(sunNow(noon, city.lon).dec, city.lat), set = noon + half * HOUR;
  if (half <= 0 || half >= 12) return { noon, half, set: null };
  for (let i = 0; i < 2; i++) { const s = sunNow(set, city.lon); half = halfDay(s.dec, city.lat); if (half <= 0 || half >= 12) break; set += (12 + half - s.h) * HOUR; }
  return { noon, half, set };
}
// The clock time of a moment of the evening, as the app counts it: day .75 is sunset, .5 noon, 1 midnight by the sun
const momentOf = (day, t) => day < .75 ? t.set - (.75 - day) / .25 * t.half * HOUR : t.set + (day - .75) / .5 * (24 - 2 * t.half) * HOUR;
