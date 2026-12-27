'use strict';
const $ = s => document.querySelector(s), html = document.documentElement, live = () => html.classList.contains('live');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), span = (x, a, b) => clamp((x - a) / (b - a)), ease = x => x * x * (3 - 2 * x), mix = (a, b, k) => a + (b - a) * k;
const FIRST = Object.keys(VISTAS)[0]; // the vista of the opening and the scroll
const file = (v, name) => `media/${v}/${name}${name.includes('.') ? '' : '.avif'}`, two = n => String(n).padStart(2, '0');

// ---- Sign-up. The address goes straight to Kit, at the form's address in index.html. People have to confirm by email, so nothing here says they're in.
for (const form of document.querySelectorAll('form.sign')) {
  const field = form.querySelector('input'), go = form.querySelector('button'), said = form.parentElement.querySelector('.said'), quiet = said.innerHTML;
  let sending = false;
  const say = (text, bad) => { if (text) said.textContent = text; else if (said.classList.contains('now')) said.innerHTML = quiet; said.classList.toggle('now', !!text); bad ? field.setAttribute('aria-invalid', 'true') : field.removeAttribute('aria-invalid'); };
  const finish = (title, text) => { form.classList.add('sent'); form.querySelector('.done').textContent = title; field.tabIndex = -1; go.tabIndex = -1; field.setAttribute('aria-hidden', 'true'); go.setAttribute('aria-hidden', 'true'); say(text); said.focus({ preventScroll: true }); form.dispatchEvent(new Event('signed', { bubbles: true })); };
  // Kit answers 200 even when it refuses. Seen: status "failed" with errors.messages like "Email address is invalid". "success" for a new address and for one already on the list alike, so the message has to suit both. Expected, not seen yet: "quarantined" with a page where Kit asks if you're human.
  const send = async address => {
    const r = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' }, signal: AbortSignal.timeout?.(15000) }), a = await r.json().catch(() => ({})), wrong = JSON.stringify(a.errors || '');
    if (a.status === 'quarantined' && /^https:\/\//.test(a.url)) return location.assign(a.url);
    if (/already/i.test(wrong)) return finish('You’re already on the list', 'We’ll email you at launch.');
    if (/address is invalid/i.test(wrong)) throw 'That email address doesn’t work. Check it for typing mistakes.';
    if (!r.ok || a.status !== 'success') throw 0;
    finish('Check your email to confirm', `We sent a link to ${address}. Already confirmed? You’re all set.`);
  };
  form.addEventListener('submit', async e => {
    e.preventDefault(); if (sending || form.classList.contains('sent')) return;
    const address = field.value.trim();
    if (!address) { say('Enter your email address.', true); return field.focus(); }
    if (!field.checkValidity() || !/@[^@]+\.[^.@]{2,}$/.test(address)) { say('That email address isn’t complete. It should look like name@example.com.', true); return field.focus(); }
    sending = true; field.readOnly = true; go.setAttribute('aria-disabled', 'true'); go.textContent = 'Sending…'; say('');
    let label = 'Tell me at launch';
    try { await send(address); }
    catch (why) { if (typeof why === 'string') { say(why, true); field.focus(); } else { label = 'Try again'; say(navigator.onLine ? 'That didn’t go through. Try again in a moment.' : 'You’re offline. Connect to the internet, then try again.'); } }
    sending = false; field.readOnly = false; go.removeAttribute('aria-disabled'); go.textContent = label;
  });
  field.addEventListener('input', () => { if (said.classList.contains('now')) say(''); });
}
// Far jumps go through a moment of night, not through everything in between
const veil = document.body.appendChild(Object.assign(document.createElement('i'), { className: 'veil' }));
async function jump(top, then) {
  const there = () => { const y = Math.max(0, typeof top === 'function' ? top() : top); scrollTo({ top: y, behavior: 'instant' }); return y; }, now = typeof top === 'function' ? top() : top;
  if (!live()) { there(); then?.(); return; }
  if (held) letGo();
  if (Math.abs(now - scrollY) < innerHeight * 1.2) { scrollTo({ top: now, behavior: 'smooth' }); then?.(); return; }
  veil.classList.add('on'); await new Promise(r => setTimeout(r, 240)); there(); then?.(); await new Promise(r => setTimeout(r, 120)); there(); veil.classList.remove('on');
}
// "Tell me at launch" at the top: the field gets the focus in the same moment as the tap, or phones don't open their keyboard. So the page is at the top at once, under a short veil.
for (const a of document.querySelectorAll('a[href="#sign-up"]')) a.addEventListener('click', e => {
  e.preventDefault(); if (live() && scrollY > 8) { veil.style.transition = 'none'; veil.classList.add('on'); veil.offsetWidth; veil.style.transition = ''; setTimeout(() => veil.classList.remove('on'), 60); }
  atTop(); ($('#email').tabIndex < 0 ? $('#said') : $('#email')).focus({ preventScroll: true });
});

// ---- The city: guessed from the time zone this browser is set to, never from where the visitor is. The guess and the times stay on this page.
const OLD = { 'Asia/Calcutta': 'Asia/Kolkata', 'Asia/Katmandu': 'Asia/Kathmandu', 'Asia/Rangoon': 'Asia/Yangon', 'Asia/Saigon': 'Asia/Ho_Chi_Minh', 'Europe/Kiev': 'Europe/Kyiv', 'America/Buenos_Aires': 'America/Argentina/Buenos_Aires', 'America/Indianapolis': 'America/Indiana/Indianapolis', 'America/Louisville': 'America/Kentucky/Louisville', 'America/Montreal': 'America/Toronto', 'America/Godthab': 'America/Nuuk', 'US/Pacific': 'America/Los_Angeles', 'US/Mountain': 'America/Denver', 'US/Central': 'America/Chicago', 'US/Eastern': 'America/New_York', 'US/Arizona': 'America/Phoenix', 'US/Hawaii': 'Pacific/Honolulu' };
const cities = CITIES.split('\n').map(l => { const [name, state, country, lat, lon, z] = l.split('|'); return { name, state, country, lat: +lat, lon: +lon, zone: ZONES[z] }; });
const names = (() => { try { return new Intl.DisplayNames(['en'], { type: 'region' }); } catch { return null; } })();
const offset = (zone, ms) => { try { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(ms).map(x => [x.type, x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); } catch { return NaN; } };
function guess() {
  let zone = 'America/Phoenix'; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || zone; } catch {}
  zone = OLD[zone] || zone;
  const own = cities.find(c => c.zone === zone); if (own) return own;
  const now = Date.now(), later = now + 182 * 864e5, part = zone.split('/')[0] + '/', a = offset(zone, now), b = offset(zone, later); // the largest one nearby whose clocks agree, summer and winter
  return cities.find(c => c.zone.startsWith(part) && offset(c.zone, now) === a && offset(c.zone, later) === b) || cities.find(c => c.zone === 'America/Phoenix');
}
let city = guess(), sun = today(city);
const time = ms => new Intl.DateTimeFormat('en-US', { timeZone: city.zone, hour: 'numeric', minute: '2-digit' }).format(ms).replace(/\s/g, '\u00a0');
const label = c => `${c.name}, ${c.state || names?.of(c.country) || c.country}`;
const pickers = [...document.querySelectorAll('.city select')], sorted = [...cities].sort((a, b) => a.name.localeCompare(b.name));
for (const s of pickers) { s.append(...sorted.map(c => new Option(label(c), cities.indexOf(c)))); s.addEventListener('change', () => settle(cities[s.value])); }
function settle(c, again) { // again: the same city a minute later
  city = c; sun = today(c);
  for (const s of pickers) { s.value = cities.indexOf(c); s.parentElement.querySelector('b').textContent = c.name; s.parentElement.classList.toggle('foreign', /[^\x20-\x7e’]/.test(c.name)); }
  for (const o of document.querySelectorAll('.sets')) o.textContent = sun.set ? `today: ${time(sun.set)}` : 'today: the sun ' + (sun.half < 1 ? 'doesn’t rise' : 'doesn’t set');
  for (const o of document.querySelectorAll('.arc-time')) o.textContent = sun.set ? time(sun.set) : 'No sunset';
  for (const o of document.querySelectorAll('.arc-city')) o.textContent = `${sun.set ? 'Today’s sunset in' : 'Today in'} ${c.name}`;
  html.classList.add('placed'); hour(true); wake(); window.Setup?.settled(again);
}
setInterval(() => { if (!document.hidden) settle(city, true); }, 6e4); // a new day, or the Mac was asleep

// ---- The evening. s: how far along it is, 0 golden hour … 1 night, a quarter for each part. A moment is a place in the lists of vistas.js, 2.5 being halfway from the third to the fourth.
const chips = [...document.querySelectorAll('.chips button')], clockLine = $('.hours .clock');
const upright = () => innerWidth / innerHeight < .8;
let set = upright() ? 'tall' : 'wide', s = 0, part = -1;
const lerp = (list, i) => { const n = Math.min(list.length - 1, Math.floor(i)), m = Math.min(list.length - 1, n + 1); return mix(list[n], list[m], i - n); };
const find = (list, x) => { let i = 0; while (i < list.length - 2 && x > list[i + 1]) i++; return i + span(x, list[i], list[i + 1]); }; // where a value stands in a rising list
const paced = (x, v = FIRST) => find(VISTAS[v][set].pace, x);
const when = (i, v = FIRST) => { const w = VISTAS[v][set]; return w.min ? sun.set + lerp(w.min, i) * 6e4 : momentOf(lerp(w.day, i), sun); }; // the clock time of a moment
const HOURS = [.05, .36, .62, .97]; if (VISTAS[FIRST][set].min) HOURS[1] = lerp(VISTAS[FIRST][set].pace, find(VISTAS[FIRST][set].min, 0)); // "Sunset" goes to the minute of it
let lastClock = '', wall = '';
function hour(force) {
  const n = Math.min(3, Math.floor(s * 4 + 1e-6)); // sunset itself is where the second part begins
  if (n !== part || force) { part = n; chips.forEach((c, i) => c.setAttribute('aria-pressed', i === n)); }
  if (!sun.set) { wall = ''; if (lastClock !== '-') { lastClock = '-'; clockLine.textContent = ''; } return; }
  const ms = when(paced(s)), t = time(ms);
  if (t === lastClock && !force) return; lastClock = t;
  clockLine.textContent = `${t} in ${city.name}`;
  wall = clockOn(ms);
}
const clockOn = ms => new Intl.DateTimeFormat('en-US', { timeZone: city.zone, weekday: 'short', month: 'short', day: 'numeric' }).format(ms).replace(',', '') + '  ' + time(ms);
// The still pictures wait in <noscript>, so they're downloaded only where they show
function showStill() {
  for (const n of document.querySelectorAll('.evening noscript')) n.outerHTML = n.textContent; const still = $('.hours img');
  still.parentElement.querySelectorAll('source').forEach(o => { const w = VISTAS[FIRST][o.dataset.set]; o.srcset = file(FIRST, `${o.dataset.set}-${two(Math.round(lerp(w.at, find(w.pace, s))))}`); }); still.src = file(FIRST, `hour-${set}-${part}.jpg`);
}
chips.forEach((c, i) => {
  c.addEventListener('click', () => { if (live()) scrollTo({ top: topOf(HOURS[i]), behavior: 'smooth' }); else { s = HOURS[i]; hour(); showStill(); } });
  c.addEventListener('focus', () => { if (live() && c.matches(':focus-visible') && (progress() < T.words || progress() > T.shut)) scrollTo({ top: topOf(HOURS[i]) }); });
});

// ---- Scrolling, in screens: into the laptop, through the evening, out again
const T = { in0: .04, in1: 1.12, full: 1.42, words: 1.30, s0: 1.62, s1: 4.55, shut: 4.72, out0: 4.95, out1: 5.95, end: 6.25 };
const track = $('.evening'), canvas = $('.pin canvas'), room = $('.opening .room'), hours = $('.hours'), opening = $('.opening'), words = [];
const h2 = $('.hours h2'); h2.innerHTML = h2.textContent.trim().split(/\s+/).map(w => `<span>${w}</span>`).join(' '); words.push(...h2.children);
const pin = $('.pin'), upper = $('.opening .words'); let holding = false, over_ = 0;
let tall = innerHeight; // the height that is always in view, however the browser's bars come and go
const progress = () => clamp(-track.getBoundingClientRect().top / tall, 0, T.end + 1), topOf = x => track.offsetTop + (T.s0 + x * (T.s1 - T.s0)) * tall;
const box = $('.probe');

// The laptop: as large as fits in a box of this shape, in the middle of the room it has. tools/poster.sh takes the still pictures in the same box.
const BOX = 1.2, HOME = { yaw: 22, pitch: 13 }, SCREEN = 1.6;
const inBox = (r, p = HOME, shape = BOX) => { const width = Math.min(r.width, r.height * shape), height = width / shape; return Laptop.fit({ left: r.left + (r.width - width) / 2 + width * .025, top: r.top + (r.height - height) / 2 + height * .025, width: width * .95, height: height * .95 }, p.yaw, p.pitch); };

let gl3 = null, places = null, tilt = { x: 0, y: 0, tx: 0, ty: 0 }, born = 0, sleeping = true, want = 0, have = 0;
// What has been loaded. For each vista its laptop screens for phones (lids) and the blurred pictures behind (soft); for each shape its evening (tex, by number) and the sheet with the sun
const shelves = {}, shelf = (v, w = set) => shelves[v + w] ||= { v, w, tex: {}, sheet: null, since: 0, ready: [], fade: null }, owned = {}, own = v => owned[v] ||= { lids: [], soft: [] };
// How a vista's pictures lie on a page of W x H. U: points for each unit of the landscape; map: which part of the picture fills the page
function lie(v, W, H) {
  const a = VISTAS[v][set].view, l = VISTAS[v].lid.view, U = Math.max(W / (a[1] - a[0]), H / (a[3] - a[2])), cx = (a[0] + a[1]) / 2, cy = (a[2] + a[3]) / 2, pw = U * (a[1] - a[0]), ph = U * (a[3] - a[2]), across = (l[1] - l[0]) / (l[3] - l[2]);
  const bh = Math.max(H, W / across) * 1.24, bw = bh * across; // the blurred picture is a wide one, also behind an upright page; more of it is sky than land
  return { U, pw, ph, map: [1 / pw, 1 / ph, .5 - W / 2 / pw, .5 - H / 2 / ph], behind: [1 / bw, 1 / bh, .5 - W / 2 / bw, 1 - H / bh], ratio: SCREEN / across,
    face: { x: W / 2 + ((l[0] + l[1]) / 2 - cx) * U, y: H / 2 - ((l[2] + l[3]) / 2 - cy) * U, w: SCREEN * (l[3] - l[2]) * U, yaw: 0, pitch: 18 } }; // the laptop straight on, its screen showing just what the page shows there
}
function measure() {
  if (held) return; // whoever is typing sees the opening as it is; letGo() measures
  tall = box.offsetHeight || innerHeight; html.style.setProperty('--end', T.end);
  const W = canvas.clientWidth, H = canvas.clientHeight, top = track.getBoundingClientRect().top, r = room.getBoundingClientRect();
  { const o = opening.getBoundingClientRect(), h = $('.opening h1').getBoundingClientRect(), c = getComputedStyle(opening), holds = c.getPropertyValue('--holds').trim() === '1', high = o.height - (holds ? tall * .3 : 0); // high: the opening itself; upright it reaches three tenths of a screen further, see style.css
    if (o.height) { for (const e of [opening, pin]) e.style.setProperty('--under', `${Math.round(h.bottom - o.top)}px`); pin.style.setProperty('--tall', `${Math.round(high)}px`); }
    over_ = holds ? Math.max(0, high - tall) : 0; holding = holds; // over_: what doesn't fit on a very small phone; so far words and laptop scroll together
    if (holds) opening.style.setProperty('--hold', `${high - parseFloat(c.paddingBottom) - upper.offsetHeight - over_}px`); }
  const high = h2.getBoundingClientRect(), low = $('.chips').getBoundingClientRect(), base = hours.getBoundingClientRect().top, side = W > H; // on computers the headline is on the left, clear of the sun, and the laptop beside it
  const free = side ? { left: W * .335, width: W * .625, top: high.top - base - 6, height: low.top - high.top - 14 } : { left: W * .02, width: W * .96, top: high.bottom - base + 4, height: low.top - high.bottom - 22 };
  places = { W, H, ...lie(FIRST, W, H), home: { ...inBox({ left: r.left, width: r.width, top: r.top - top, height: r.height }), bar: 1 }, last: Laptop.fit(free, side ? -20 : -22, 13) };
  // sharp, but never more than the pictures hold or a phone draws easily
  gl3?.size(W, H, Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.2e6 / (W * H))));
}
const between = (a, b, k) => ({ x: 0, y: 0, w: Math.exp(mix(Math.log(a.w), Math.log(b.w), k)), yaw: mix(a.yaw, b.yaw, k), pitch: mix(a.pitch, b.pitch, k) });
function pose(a, b, k) { // grows at an even pace, and moves as much as it grows, so it heads straight for its place
  const p = between(a, b, k), g = Math.abs(a.w - b.w) < 1 ? k : (p.w - a.w) / (b.w - a.w); p.x = mix(a.x, b.x, g); p.y = mix(a.y, b.y, g); return p;
}
// The page's picture on the laptop's screen (there), then larger and larger until it fills the page (g)
function opening_(f, W, H, g, there) {
  const sh = f.w / SCREEN, far = 1.02, l = mix(f.x - f.w / 2, Math.min(f.x - f.w / 2, -W * (far - 1)), g), r = mix(f.x + f.w / 2, Math.max(f.x + f.w / 2, W * far), g), a = mix(f.y - sh / 2, Math.min(f.y - sh / 2, -H * (far - 1)), g), b = mix(f.y + sh / 2, Math.max(f.y + sh / 2, H * far), g);
  return { x: (l + r) / 2, y: (a + b) / 2, w: r - l, h: b - a, there, round: mix(.045 / 3 * f.w, 0, g), all: g > .999 };
}
// Which pictures to blend, from those that have arrived. A new one that changes what is on show fades in, so nothing jumps while the page loads.
function looksWith(list, at) { let a = list[0], b = list[list.length - 1]; for (const i of list) { if (i <= at && i > a) a = i; } for (const i of [...list].reverse()) if (i >= at && i < b) b = i; if (a > at) a = b; if (b < at) b = a; const k = a === b ? 0 : (at - a) / (b - a); return k > 0 ? [[a, 1 - k], [b, k]] : [[a, 1]]; }
function looks(h, i, now) { // h: a shelf, i: the moment
  const w = VISTAS[h.v][h.w], at = lerp(w.at, i), all = Object.keys(h.tex).map(Number).sort((a, b) => a - b); if (!all.length) return null;
  if (!h.fade && all.length !== h.ready.length) { const same = h.ready.length && String(looksWith(h.ready, at)) === String(looksWith(all, at)); if (h.ready.length && !same) h.fade = { from: h.ready, t: now }; h.ready = all; }
  let mixed = looksWith(h.ready.filter(n => h.tex[n]), at);
  if (h.fade) { const k = ease(clamp((now - h.fade.t) / 450)); if (k >= 1) h.fade = null; else {
    const sum = new Map(); for (const [n, x] of looksWith(h.fade.from, at)) sum.set(n, x * (1 - k)); for (const [n, x] of mixed) sum.set(n, (sum.get(n) || 0) + x * k); mixed = [...sum].slice(0, 4); } }
  const out = { mix: mixed.filter(m => h.tex[m[0]]).map(m => [h.tex[m[0]], m[1]]), sun: null }, z = w.sun;
  if (z && h.sheet && i < z.count) out.sun = { sheet: h.sheet, spots: z.spots, count: z.count, at: Math.min(i, z.count - 1.001), much: clamp(z.count - i) * clamp((now - h.since) / 450) };
  return out;
}
// ---- Moving: short clips of the real vistas (tools/loops.sh), over the still picture they begin with. Only one plays, only while it can be seen, and it's loaded only then.
// Where a browser won't play it by itself (a phone saving power), the still picture stays. resting: the visitor pressed pause, which counts for every place.
const films = {}, slowNet = /2g/.test(navigator.connection?.effectiveType || ''); let resting = false, barred = slowNet, turn = 0;
const canCall = window.HTMLVideoElement && 'requestVideoFrameCallback' in HTMLVideoElement.prototype;
const filmOf = (v, w = set) => films[v + w] ||= { v, w, part: VISTAS[v][w].film, el: null, tex: null, much: 0, on: false, fresh: false, last: 0, turn: 0, going: false };
function play(f, on) {
  if (on === f.on) return; f.on = on;
  if (!on) { f.el.pause(); return; }
  if (!f.el) {
    const e = f.el = document.createElement('video'); e.muted = e.defaultMuted = e.playsInline = e.loop = true; e.setAttribute('playsinline', ''); e.disableRemotePlayback = true; e.preload = 'auto'; e.className = 'film'; e.tabIndex = -1; e.setAttribute('aria-hidden', 'true');
    e.addEventListener('error', () => { f.bad = true; }); e.src = file(f.v, `film-${f.w}.mp4`); document.body.append(e); // in the page, but too small to see: some phones don't play it otherwise
  }
  const next = () => { f.fresh = f.going = true; f.asked = f.on; if (f.on) f.el.requestVideoFrameCallback(next); wake(); };
  if (canCall && !f.asked) { f.asked = true; f.el.requestVideoFrameCallback(next); }
  f.el.play().catch(e => { if (e.name !== 'NotAllowedError') return; f.on = false; barred = true; halts(); window.Setup?.settled(true); });
}
// show: whether the clip may be over the picture; run: whether it should move. Gives what laptop.js needs, or nothing.
function reel(f, show, run, now) {
  const poster = f.w === 'tall' && own(f.v).poster, dt = Math.min(.1, (now - f.last) / 1000); f.last = now; f.turn = turn;
  play(f, !resting && !barred && !f.bad && (show ? run : f.on && f.much > 0));
  if (f.on && !canCall && f.el.readyState > 1) f.fresh = f.going = true;
  if (f.fresh && f.el.readyState > 1) { f.fresh = false; f.tex = gl3.film(f.tex, f.el); }
  const tex = f.tex || poster, to = show && tex ? 1 : 0; f.much = to > f.much ? Math.min(to, f.much + dt / .5) : Math.max(to, f.much - dt / .45); f.busy = f.much !== to || (f.on && !canCall);
  return tex && f.much > 0 ? { tex, part: f.part, much: ease(f.much) } : null;
}
const rest = () => { for (const f of Object.values(films)) if (f.on && f.turn !== turn) play(f, false); halts(); }; // what wasn't asked for in this picture stops
const reeling = () => Object.values(films).some(f => f.turn === turn && f.busy);
// The pause buttons: there only where something plays, or would if it hadn't been paused
const haltA = $('.room .halt'), haltB = $('.step .halt');
function halt(b, f) { const there = !barred && f && f.turn === turn && !f.bad && (f.going || resting); if (b.hidden === there) b.hidden = !there; }
function halts() {
  halt(haltA, host === 'evening' && films[FIRST + (set === 'wide' ? 'wide' : 'lid')]); halt(haltB, host === 'steps' && window.Setup?.film?.());
  for (const b of [haltA, haltB]) if (b.dataset.rests !== String(resting)) { b.dataset.rests = resting; b.setAttribute('aria-label', resting ? 'Play the moving view' : 'Pause the moving view'); }
}
for (const b of [haltA, haltB]) b.addEventListener('click', () => { resting = !resting; halts(); wake(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) for (const f of Object.values(films)) if (f.on) play(f, false); });
const busy = (h, now) => h.fade || h.ready.length !== Object.keys(h.tex).length || (h.sheet && now - h.since < 480);
const plainly = t => ({ mix: [[t, 1]], sun: null });
const see = (e, k) => { const v = k || e.contains(document.activeElement) ? '' : 'hidden'; if (e.style.opacity !== String(k)) e.style.opacity = k; if (e.style.visibility !== v) e.style.visibility = v; }; // what has the focus is never hidden
function draw(now) {
  const p = have, W = places.W, H = places.H, zoom = ease(span(p, T.in0, T.in1)), out = ease(span(p, T.out0, T.out1)), fill = ease(span(p, T.in1 + .1, T.full)) * (1 - ease(span(p, T.shut, T.out0 - .1))),
    there = ease(span(p, T.in1, T.in1 + .1)) * (1 - ease(span(p, T.out0 - .1, T.out0))); // first the page's picture comes in on the laptop's screen, then it grows
  s = span(p, T.s0, T.s1); hour();
  const leaving = p > T.s1, q = leaving ? pose(places.face, places.last, out) : pose(places.home, places.face, zoom);
  const t = clamp((now - born) / 1500), up = 1 - Math.pow(1 - t, 3.2), near = leaving ? out : 1 - zoom;
  if (!leaving) q.y -= Math.min(held ? held.at : p * tall, over_) * (1 - zoom);
  q.open = mix(AJAR, 108, up); q.glow = Math.max(leaving || p > .3 ? 1 : 0, mix(.0, 1, ease(span(t, .12, .55))));
  q.yaw += near * tilt.x * 10 + (1 - up) * 7 * (1 - zoom); q.pitch += near * tilt.y * 5; q.dark = leaving ? out : 0; q.bar = ease(leaving ? span(out, .0, .35) : 1 - span(zoom, .6, .98));
  const h = shelf(FIRST), mine = own(FIRST), page = looks(h, paced(s), now), end = VISTAS[FIRST].wide.count - 1;
  const lid = set === 'wide' ? (leaving && !h.tex[end] ? page : plainly(h.tex[leaving ? end : 0])) : plainly(mine.lids[leaving && mine.lids[3] ? 3 : 0]);
  { const f = filmOf(FIRST, set === 'wide' ? 'wide' : 'lid'), top = !leaving && p < .06; if (top ? up >= 1 && settledIn : f.much > 0) lid.film = reel(f, top, true, now); if (lid.film) lid.film.much *= 1 - span(p, .4, .9); } // the opening's laptop moves until someone scrolls
  const hole = there > 0 && page ? opening_(places.face, W, H, fill, there) : null;
  if (wall) gl3.clock(wall);
  gl3.clear();
  if (!hole?.all) { gl3.back(mine.soft[leaving ? 1 : 0] || mine.soft[0], places.behind, leaving ? .1 : zoom * .2); gl3.laptop(lid, q, places.ratio); }
  if (hole) gl3.page(page, places.map, hole);
  // the words
  const off = p - over_ / tall, high = held ? 1 : 1 - ease(holding ? span(off, .08, .34) : span(p, .14, .4)), low = held ? 1 : !holding ? high : 1 - ease(span(off, .02, .14)); // while someone types, nothing fades
  see(opening, holding ? Math.max(high, low) && 1 : high); if (holding) see(opening.firstElementChild, high); see(upper, holding ? low : 1); see(haltA, 1 - span(p, .01, .06)); pin.style.setProperty('--high', high); pin.style.setProperty('--low', low);
  words.forEach((w, i) => { const k = ease(span(p, T.words + i * .035, T.words + .16 + i * .035)); w.style.opacity = k; w.style.transform = k < 1 ? `translateY(${(1 - k) * .55}em) rotate(${(1 - k) * 5}deg)` : ''; });
  const c = ease(span(p, T.words + .2, T.words + .4)); hours.style.setProperty('--chips', c); hours.classList.toggle('shown', c > .02); track.style.setProperty('--leave', leaving ? out : 0); track.style.setProperty('--said', ease(span(p, T.words - .1, T.words + .25)));
  html.classList.toggle('drawn', true);
}
// ---- Typing. Opening a keyboard or a list makes phones scroll the page to show the field. That isn't someone scrolling, so while anything in the opening has the focus the opening is held:
// no zoom, no fading. It moves up with the page as one piece, until the sign-up is just under the top bar, and stays there. After that it waits until someone scrolls by hand: up brings it back
// as it was, down lets go, and the animation goes on. tools/typing.sh tests all of it.
// at: how far the page was scrolled when it began, y: where the page came to rest since, base: how far the opening moves up
let held = null, released = null, slid = null, byHand = -1e4, wheeled = -1e4; const barEl = $('.bar'), emailField = $('#email');
const kept = at => holding && html.classList.contains('drawn') ? Math.max(0, at - over_) : 0; // upright, the sign-up already stood still for that long
function place_() { const at = held.at = Math.min(held.at, Math.max(0, scrollY)); pin.style.setProperty('--at', `${at}px`); pin.style.setProperty('--off', clamp((scrollY - at) / 30)); upper.style.setProperty('--at', `${kept(at)}px`); track.style.setProperty('--lift', `${Math.max(0, Math.round(held.base + kept(at)))}px`); }
function hold() {
  byHand = wheeled = -1e4; // a scroll from before the tap doesn't count
  if (held) held.y = scrollY; if (held || !live()) return; const y = Math.max(0, scrollY); if (y > innerHeight) return;
  const high = room.offsetHeight; room.style.flex = 'none'; room.style.height = `${high}px`; // a longer message pushes nothing up
  slid = null; pin.style.transform = upper.style.transform = '';
  held = { at: y, y, base: upper.getBoundingClientRect().top + y - kept(y) - barEl.getBoundingClientRect().height - 12 }; place_(); html.classList.add('held'); wake();
}
function letGo(quietly) { // quietly: at the top, or far away, where nothing can be seen to move
  if (!held) return; const a = pin.getBoundingClientRect().top, b = upper.getBoundingClientRect().top;
  if (!quietly && opening.contains(document.activeElement)) document.activeElement.blur(); // it is about to fade
  held = null; html.classList.remove('held'); room.style.flex = room.style.height = ''; if (places && host === 'evening') measure();
  released?.(); if (!quietly && places && host === 'evening') { slid = { a: a - pin.getBoundingClientRect().top, b: b - upper.getBoundingClientRect().top }; html.classList.add('slides'); slide(0); } else settled_(); wake();
}
const settled_ = () => { html.classList.remove('slides'); pin.style.setProperty('--off', 0); };
function slide(dt) { // from where the opening was held to where it belongs, as fast as the scroll itself is smoothed
  if (!slid) return false; const k = Math.exp(-dt * 14); slid.a *= k; slid.b *= k; if (Math.abs(slid.a) + Math.abs(slid.b) < .5) { slid = null; settled_(); } else pin.style.setProperty('--off', clamp(Math.abs(slid.a) / 30));
  pin.style.transform = slid ? `translateY(${slid.a}px)` : ''; upper.style.transform = slid ? `translateY(${slid.b}px)` : ''; return !!slid;
}
opening.addEventListener('focusin', hold);
opening.addEventListener('focusout', () => { if (held) { held.y = scrollY; byHand = wheeled = -1e4; } });
const hand = () => { byHand = performance.now(); };
let touchedAt = 0; addEventListener('touchstart', e => { touchedAt = e.touches[0].clientY; }, { passive: true });
addEventListener('touchmove', e => { if (Math.abs(e.touches[0].clientY - touchedAt) > 8) hand(); }, { passive: true });
addEventListener('wheel', e => { if (e.deltaY) { hand(); wheeled = byHand; } }, { passive: true });
addEventListener('keydown', e => { if (!writing() && /^(Page|Arrow|Home|End| )/.test(e.key)) hand(); });
addEventListener('scroll', () => {
  if (!held) return; const y = Math.max(0, scrollY), now = performance.now(), mine = now - byHand < 1500, typing = document.activeElement === emailField; place_();
  if (track.getBoundingClientRect().bottom < 0) { if (!typing) letGo(true); return; }
  if (typing) { if (now - wheeled > 400) held.y = y; else if (Math.abs(y - held.y) > 80) letGo(); return; } // with a finger the page may go anywhere; a mouse wheel or trackpad means a computer, and someone who goes on
  if (y < 1 && !opening.contains(document.activeElement)) letGo(true); else if (!mine) { if (Math.abs(y - held.y) > innerHeight) letGo(); else held.y = y; } else if (y <= held.y) held.y = y; else if (y > held.y + 6) letGo();
}, { passive: true });
window.ResizeObserver && new ResizeObserver(() => { if (!held && !slid && gl3 && places && host === 'evening') { measure(); wake(); } }).observe(upper); // a longer city name or message
// The page as it is at the very top, at once
function atTop() {
  if (held) letGo(true); scrollTo({ top: 0, behavior: 'instant' }); if (!live()) return; have = want = 0; slid = null; settled_(); pin.style.transform = upper.style.transform = '';
  if (gl3 && places) { stage(); for (const e of [opening, opening.firstElementChild, upper]) see(e, 1); wake(); }
}
// Field, button and message come up above the keyboard, if the browser hasn't seen to it. Only right after something changed, never against a finger.
let changed = -1e4;
function above() {
  const v = window.visualViewport, e = document.activeElement; if (!v || !writing() || !e.form || v.scale > 1.05 || performance.now() - changed > 1600 || performance.now() - byHand < 500) return;
  const off = v.pageTop - scrollY; // not offsetTop: on iPhones that has the scrolling in it, which positions have too
  const f = e.form.getBoundingClientRect(), m = e.form.parentElement.querySelector('.said'), low = (m.classList.contains('now') ? m.getBoundingClientRect().bottom : f.bottom) - off, high = f.top - off, top = Math.max(0, barEl.getBoundingClientRect().bottom - off) + 8;
  const by = low > v.height - 12 ? Math.min(low - v.height + 12, high - top) : high < top ? high - top : 0; if (Math.abs(by) > 1) scrollBy({ top: by, behavior: 'instant' });
}
const seeTo = () => { changed = performance.now(); for (const t of [250, 600, 1000]) setTimeout(above, t); };
window.visualViewport?.addEventListener('resize', seeTo); document.addEventListener('focusin', e => { if (e.target.type === 'email') seeTo(); });
for (const m of document.querySelectorAll('.said')) new MutationObserver(seeTo).observe(m, { childList: true, characterData: true, subtree: true });
let last = 0;
function frame(now) {
  if (!gl3 || !live()) { sleeping = true; return; }
  const dt = Math.min(.1, (now - last) / 1000 || .016); last = now;
  const e = 1 - Math.exp(-dt * 5); tilt.x = mix(tilt.x, tilt.tx, e); tilt.y = mix(tilt.y, tilt.ty, e); const leaning = Math.hypot(tilt.x - tilt.tx, tilt.y - tilt.ty) > .002;
  want = held ? 0 : progress(); turn++; const sliding = slide(dt);
  if (stage() === 'steps') { have = want; const more = Setup.frame(now, dt); rest(); if ((more || leaning || reeling()) && !window.HOLD) requestAnimationFrame(frame); else sleeping = true; return; }
  const k = 1 - Math.exp(-dt * 14); have = Math.abs(want - have) > 2.5 ? want : Math.abs(want - have) < 4e-4 ? want : mix(have, want, k); // a touch of smoothing for mouse wheels; far jumps go at once
  const over = want > T.end + .98; // out of sight: nothing to draw
  if (!over && (set === 'wide' ? shelf(FIRST).tex[0] : own(FIRST).lids[0])) draw(now);
  rest();
  if ((have === want && !leaning && !sliding && now - born > 1600 && !busy(shelf(FIRST), now) && !reeling()) || over || window.HOLD) sleeping = true; else requestAnimationFrame(frame);
}
// One canvas for the whole page. It moves into the lower part when that comes near and the evening is out of sight, so nothing is loaded or drawn twice.
let host = 'evening'; const lower = $('.steps .stage');
function stage() {
  if (!window.Setup || !gl3) return host;
  const now = lower.getBoundingClientRect().top < innerHeight * 1.05 && track.getBoundingClientRect().bottom < innerHeight * .02 ? 'steps' : 'evening';
  if (now !== host) { host = now; (now === 'steps' ? lower : $('.pin')).prepend(canvas); if (now === 'steps') Setup.arrived(); else { measure(); evening(FIRST); } }
  return host;
}
function wake() { if (sleeping && gl3 && places && !window.HOLD) { sleeping = false; last = performance.now(); requestAnimationFrame(frame); } }
addEventListener('scroll', wake, { passive: true });
document.addEventListener('visibilitychange', wake);
// it leans a little towards the mouse or a finger; touches keep scrolling the page as always
const lean = (x, y) => { tilt.tx = clamp(x / innerWidth * 2 - 1, -1, 1); tilt.ty = clamp(y / innerHeight * 2 - 1, -1, 1); if (have < T.in1 || have > T.out0) wake(); };
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') lean(e.clientX, e.clientY); }, { passive: true });
addEventListener('touchmove', e => lean(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
for (const n of ['touchend', 'touchcancel']) addEventListener(n, () => { tilt.tx = tilt.ty = 0; wake(); }, { passive: true });
document.addEventListener('mouseleave', () => { tilt.tx = tilt.ty = 0; wake(); });

// ---- Loading: first the one picture the laptop needs, then the evening, coarse to fine, so a blend is always possible
let settledIn = false; // the evening's pictures are there: now the clip may come
const AJAR = 9, few = (navigator.deviceMemory || 8) <= 3;
async function get(v, name, copies, scale) {
  const r = await fetch(file(v, name)); if (!r.ok) throw Error(name); const b = await r.blob();
  const i = await createImageBitmap(b, ...(scale ? [{ resizeWidth: scale, resizeQuality: 'high' }] : [])), t = gl3.picture(i, copies); i.close(); return t;
}
// Everything one vista's evening needs. Only one evening is kept: of the others just the picture on their card.
async function evening(v, only) { // only: the card's picture and the blurred ones
  const w = set, h = shelf(v, w), o = own(v), wide = w === 'wide', n = VISTAS[v][w].count, card = VISTAS[v].card, order = only ? [card] : v === FIRST ? [0, n - 1] : [card, n - 1];
  if (only) { if (h.card || h.asked) return; h.card = true; }
  if (!only) for (const z of Object.values(shelves)) if (z !== h) { for (const i in z.tex) if (z.w !== w || +i !== VISTAS[z.v].card) { gl3.drop(z.tex[i]); delete z.tex[i]; } if (z.sheet) { gl3.drop(z.sheet); z.sheet = null; } z.ready = Object.keys(z.tex).map(Number); z.fade = null; z.asked = false; }
  if (!only) { if (h.asked) return; h.asked = true; for (let step = n / 2; order.length < n && step >= .5; step /= 2) for (let x = step; x < n - 1; x += step) { const i = Math.round(x); if (!order.includes(i)) order.push(i); } for (let i = 0; i < n; i++) if (!order.includes(i)) order.push(i); }
  const jobs = order.filter(i => !h.tex[i]).map(i => async () => { const t = await get(v, `${w}-${two(i)}`, wide && v === FIRST && (i === 0 || i === n - 1), few ? (wide ? 1280 : 560) : 0); if (h.tex[i] || (!only && !h.asked)) gl3.drop(t); else h.tex[i] = t; });
  if (!only && VISTAS[v][w].sun && !h.sheet) jobs.splice(1, 0, async () => { const t = await get(v, `sun-${w}`); if (h.sheet || !h.asked) gl3.drop(t); else { h.sheet = t; h.since = performance.now(); } });
  if (!wide && !only) jobs.splice(1, 0, ...[3, 0, 1, 2].filter(i => !o.lids[i] && (v !== FIRST || i === 3 || host === 'steps')).map(i => async () => { const t = await get(v, `lid-${i}`, true); if (o.lids[i]) gl3.drop(t); else o.lids[i] = t; }));
  for (const i of [1, 0]) if (!o.soft[i]) jobs.unshift(async () => { const t = await get(v, `blur-${i}.jpg`); if (o.soft[i]) gl3.drop(t); else o.soft[i] = t; });
  if (!wide && VISTAS[v].poster && !o.poster) jobs.unshift(async () => { const t = await get(v, 'poster-tall'); if (o.poster) gl3.drop(t); else o.poster = t; });
  const worker = async () => { while (gl3 && jobs.length && set === w && (only || h.asked)) { const j = jobs.shift(); try { await j(); wake(); } catch (e) { if (!gl3) return; await new Promise(r => setTimeout(r, 3000)); jobs.push(j); } } };
  await Promise.all([worker(), worker(), worker()]);
}
function calm() { html.classList.remove('live', 'drawn'); for (const e of [opening, opening.firstElementChild, upper, haltA]) e.style.opacity = e.style.visibility = ''; for (const f of Object.values(films)) { f.el?.remove(); } for (const k in films) delete films[k]; haltA.hidden = haltB.hidden = true; gl3 = null; s = HOURS[0]; hour(true); showStill(); window.Setup?.calm(); }
async function begin() {
  try {
    gl3 = Laptop(canvas); if (!gl3) return calm();
    const wide = set === 'wide', first = wide ? get(FIRST, 'wide-00', true) : get(FIRST, 'lid-0', true);
    await Promise.all([first.then(t => { if (wide) shelf(FIRST, 'wide').tex[0] = t; else own(FIRST).lids[0] = t; }), get(FIRST, 'blur-0.jpg').then(t => { own(FIRST).soft[0] = t; }), document.fonts.load('500 20px "Evervista Web"').catch(() => {})]);
    if (held) await new Promise(r => { released = r; }); // someone is typing already: until they're done the still picture stays
    measure(); have = want = progress(); born = performance.now() - (have > .3 ? 1e4 : 0); wake();
  } catch (e) { console.error(e); return calm(); }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); calm(); });
  const all = () => evening(FIRST).then(() => { settledIn = true; wake(); }).catch(console.error); if (document.readyState === 'complete') all(); else addEventListener('load', all);
}
let across = innerWidth, waiting = false; // a keyboard makes the page lower on some phones, but never narrower: that isn't a turned phone, and the page keeps its shape until the keyboard is gone
const writing = () => /^(email|text)$/.test(document.activeElement?.type);
document.addEventListener('focusout', () => setTimeout(() => { if (waiting && !writing()) { waiting = false; resized(); } }, 400));
addEventListener('resize', () => { if (innerWidth === across && writing()) { waiting = true; return; } const turned = innerWidth !== across; across = innerWidth; if (held && turned) letGo(); resized(); });
async function resized() {
  if (!live() || !gl3) { set = upright() ? 'tall' : 'wide'; return; }
  const now = upright() ? 'tall' : 'wide';
  if (now !== set) { // turned: the other shape's pictures
    set = now; for (const z of Object.values(shelves)) { for (const i in z.tex) gl3.drop(z.tex[i]); if (z.sheet) gl3.drop(z.sheet); Object.assign(z, { tex: {}, sheet: null, ready: [], fade: null, asked: false, card: false }); }
    try { if (now === 'wide') shelf(FIRST).tex[0] = await get(FIRST, 'wide-00', true); else own(FIRST).lids[0] ||= await get(FIRST, 'lid-0', true); } catch { return calm(); }
    if (host === 'steps') Setup.turned(); else evening(FIRST); }
  if (host === 'steps') Setup.measure(); else measure(); wake();
}
document.fonts?.ready.then(() => { if (gl3 && places) { measure(); wake(); } });
matchMedia('(prefers-reduced-motion:reduce)').addEventListener('change', e => { if (e.matches && live()) calm(); });

// ---- The lower part of the page: its pictures and its code come when someone gets near
const script = src => new Promise((ok, no) => { const e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = no; document.body.append(e); });
let coming = null;
const lowerPart = () => coming ||= Promise.all([script('land.js?v=20686365'), script('globe.js?v=20686365')]).then(() => script('setup.js?v=20686365')).catch(e => { coming = null; console.error(e); });
const strips = $('.strips'), panes = [...strips.querySelectorAll('.strip')];
const pictures = () => { for (const i of strips.querySelectorAll('img[data-src]')) { const w = upright() ? 'tall' : 'wide'; i.onerror = () => { i.onerror = null; i.src = `media/desert/hour-${w}-${Math.min(3, i.dataset.src)}.jpg`; }; i.src = `media/desert/strip-${w}-${i.dataset.src}.avif`; } };
if (window.IntersectionObserver) { new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); pictures(); lowerPart(); } }, { rootMargin: '120% 0px' }).observe($('.cards')); } else { pictures(); lowerPart(); }
addEventListener('resize', () => { if (strips.querySelector('img[src]')) pictures(); });
for (const b of document.querySelectorAll('.walk .next,.find')) b.addEventListener('click', e => { if (!window.Setup) lowerPart().then(() => b.click()); }); // pressed before it is there: it answers as soon as it is
$('.chips').addEventListener('focusin', () => { pictures(); lowerPart(); }); // by keyboard the lower part comes near in one jump
for (const a of document.querySelectorAll('a[href="#sunset"]')) a.addEventListener('click', e => { e.preventDefault(); lowerPart(); jump(() => $('.steps').getBoundingClientRect().top + scrollY, () => $('.step h2').focus({ preventScroll: true })); });
for (const a of document.querySelectorAll('a[href="#how"]')) a.addEventListener('click', e => { if (!live()) return; e.preventDefault(); jump(() => topOf(.02)); });

// "One place, all evening": the strip under the mouse gets wide; on phones it follows the scroll. The sun on the arc goes down as the card comes up.
let lit = 1, aim = null, cardsRun = false; const names5 = panes.map(p => p.querySelector('b')), arc = $('.arc'), dot = arc.querySelector('.dot');
function shareOut() { const w = panes.map((_, i) => .42 + 2.6 * Math.exp(-(((i - lit) / .8) ** 2))), all = w.reduce((a, b) => a + b); let x = 0; const W = strips.clientWidth;
  panes.forEach((p, i) => { const k = w[i] / all; p.style.transform = `translateX(${x * 100}%)`; p.firstElementChild.style.transform = `translateX(${-x * 100}%)`; const b = names5[i]; b.style.width = `${k * W}px`; b.style.opacity = span(k * W, 96, 132); x += k; }); }
function cards() { cardsRun = false; const r = strips.getBoundingClientRect(), a = arc.getBoundingClientRect(), H = innerHeight; if (r.bottom < 0 && a.bottom < 0 || r.top > H) return;
  const goal = aim ?? mix(-.2, 4.2, span(r.top + r.height / 2, H * .95, H * .12)), e = live() ? .16 : 1; lit = mix(lit, goal, e); shareOut();
  const t = live() ? ease(span(a.top + a.height / 2, H * .98, H * .52)) : 1, g = Math.PI * (.32 + .68 * t); dot.setAttribute('transform', `translate(${100 - 84 * Math.cos(g)} ${100 - 84 * Math.sin(g)})`);
  if (Math.abs(lit - goal) > .003) again(); else lit = goal; }
const again = () => { if (!cardsRun) { cardsRun = true; requestAnimationFrame(cards); } };
addEventListener('scroll', again, { passive: true }); addEventListener('resize', again);
strips.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = strips.getBoundingClientRect(); aim = clamp((e.clientX - r.left) / r.width) * 4.4 - .2; again(); });
strips.addEventListener('pointerleave', () => { aim = null; again(); });
shareOut(); cards();

settle(city);
if (opening.contains(document.activeElement)) hold(); // tapped before this file was there
if (live()) begin(); else calm();
