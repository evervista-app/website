// "Set up your sunset": where you are, your view, your evening, your Mac. Four steps in one place, on the canvas page.js hands over.
// Without 3D (html without "live") the same steps work with still pictures.
'use strict';
window.Setup = (() => {
const root = $('.steps'), tell = () => { const s = live() && !barred ? 'Drag through them. This is how they move on your Mac.' : 'Drag through them. On your Mac, they move.', p = $('.moves'); if (p.textContent !== s) p.textContent = s; }, stageBox = $('.stage'), steps = [...root.querySelectorAll('.step')], back = $('.walk .back'), next = $('.walk .next'), dots = [...root.querySelectorAll('.dots i')], hear = $('.hear'), mark = $('.mark'), flat = $('.flat'), ball = $('.ball');
const ORDER = Object.keys(VISTAS), DAY = 864e5, spring = (x, to, dt, k) => { const n = mix(x, to, 1 - Math.exp(-dt * k)); return Math.abs(n - to) < 4e-4 ? to : n; };
let step = 0, pos = 0, from = 0, began = 0, view = 0, seenView = 0, held = null, globe = null, box = null, moment = 0, seenMoment = 0, night = null, over = 0;
let look = { lon: 0, lat: 0 }, goal = { lon: 0, lat: 0 };
const picked = () => ORDER[clamp(Math.round(view), 0, ORDER.length - 1)], lastMoment = v => VISTAS[v][set].pace.length - 1;

// ---- your view
const views = $('.views');
ORDER.forEach((v, i) => { const l = document.createElement('label'); l.innerHTML = `<input type="radio" name="view" value="${i}"><span>${VISTAS[v].name}</span>`; views.append(l); });
const radios = [...views.querySelectorAll('input')]; radios[0].checked = true;
views.addEventListener('change', e => choose(+e.target.value));
function choose(i, quietly) { i = clamp(i, 0, ORDER.length - 1); if (!quietly) view = i; if (radios[i].checked !== true) radios[i].checked = true; pill(); arrange(); wake(); }
function pill() { const l = radios.find(r => r.checked).parentElement; views.style.setProperty('--x', `${l.offsetLeft - 4}px`); views.style.setProperty('--w', `${l.offsetWidth}px`); }
function arrange() { // what the picked vista starts with
  const v = picked(), w = VISTAS[v][set], card = find(w.at, VISTAS[v].card); moment = byTime(v, Math.min(.1, sunsetShare(v) * .45)); /* always before sunset */ if (step < 2) seenMoment = card; words(); if (!live()) still(); else if (step >= 1) fetchFor(step); }

// ---- your evening: from the first moment to the last by the clock
const NOON = { noon: 0, half: 6, set: 6 * HOUR }, times = () => sun.set ? sun : NOON;
const clock = (v, i) => { const w = VISTAS[v][set], t = times(); return w.min ? t.set + lerp(w.min, i) * 6e4 : momentOf(lerp(w.day, i), t); };
function byTime(v, x) { const a = clock(v, 0), b = clock(v, lastMoment(v)), t = mix(a, b, x), w = VISTAS[v][set], z = times(); return w.min ? find(w.min, (t - z.set) / 6e4) : find(w.day, t < z.set ? .75 - (z.set - t) / HOUR / z.half * .25 : .75 + (t - z.set) / HOUR / (24 - 2 * z.half) * .5); }
const sunsetShare = v => { const a = clock(v, 0), b = clock(v, lastMoment(v)); return clamp(((sun.set || NOON.set) - a) / (b - a)); }; // when in the evening it sets, 0 to 1
const share = (v, i) => { const a = clock(v, 0), b = clock(v, lastMoment(v)); return (clock(v, i) - a) / (b - a); };
const range = $('.run input'), runBox = $('.run'), way = runBox.querySelector('.way'), ground = runBox.querySelector('.ground'), dotEl = $('.ball-dot'), ends = [...runBox.querySelectorAll('.ends span')], svg = runBox.querySelector('svg');
const high = (x, f) => 26 * Math.sin((x - f) * 2.05); // how far under the horizon the sun is on the little curve
let ruler = null;
function drawRun() { const W = runBox.clientWidth; if (!W) return; const v = picked(), a = clock(v, 0), b = clock(v, lastMoment(v)), f = clamp((times().set - a) / (b - a), .08, .92), pad = 14; ruler = { W, f, pad };
  svg.setAttribute('viewBox', `0 0 ${W} 90`); let d = ''; for (let i = 0; i <= 60; i++) d += `${i ? 'L' : 'M'}${(pad + (W - 2 * pad) * i / 60).toFixed(1)} ${(42 + high(i / 60, f)).toFixed(1)}`; way.setAttribute('d', d); ground.setAttribute('d', `M0 42H${W}`);
  ends[0].textContent = sun.set ? time(a) : 'Afternoon'; ends[1].textContent = sun.set ? `Sunset ${time(sun.set)}` : 'Sunset'; ends[2].textContent = sun.set ? time(b) : 'Night'; ends[1].style.left = `${clamp(pad + (W - 2 * pad) * f, 118, W - 118)}px`; placeSun(); }
function placeSun() { if (!ruler) return; const v = picked(), x = share(v, moment), { W, f, pad } = ruler, t = sun.set ? time(clock(v, moment)) : ''; if (document.activeElement !== range || Math.abs(range.value / 1000 - x) > .002) range.value = Math.round(x * 1000);
  dotEl.style.transform = `translate(${pad + (W - 2 * pad) * x}px,${42 + high(x, f)}px)`; dotEl.classList.toggle('down', x > f + .012); dotEl.firstElementChild.textContent = t; range.setAttribute('aria-valuetext', t || `${Math.round(x * 100)}%`); }
range.addEventListener('input', () => { night = null; moment = byTime(picked(), range.value / 1000); placeSun(); live() ? wake() : still(); });

// ---- where you are
const status = $('.status'); let said_ = '';
function words() {
  const n = Date.now(), v = VISTAS[picked()].name, left = sun.set ? (sun.set - n) / 6e4 : 0, where = city.name;
  const s = !sun.set ? `The sun doesn’t ${sun.half < 1 ? 'rise' : 'set'} in ${where} today.` : Math.abs(left) < 2.5 ? `The sun is setting in ${where} right now.` : left < 0 ? `The sun set in ${where} at ${time(sun.set)}.` : left < 60 ? `The sun sets in ${where} in ${Math.round(left)} minutes.` : `The sun sets in ${where} at ${time(sun.set)}.`;
  let say = s; if (far) { const m = (far.set - n) / 6e4, f = far.c.name; say = Math.abs(m) < NOW ? `The sun is setting in ${f} right now.` : m > 0 ? `Next sunset: ${f}, in ${span_(m)}` : `The sun set in ${f} ${span_(-m)} ago.`; }
  said_ = say; const put = () => { if (status.textContent !== said_) status.textContent = said_; }; step ? setTimeout(put, 200) : put(); // not while it is still fading out
  $('.drag').textContent = sun.set ? `Drag the sun. It sets in ${where} at ${time(sun.set)} today.` : `Drag the sun. In ${where} it doesn’t ${sun.half < 1 ? 'rise' : 'set'} today.`; $('.yours').textContent = `${v}, on ${where} time.`;
  const pin = shows().name; mark.firstElementChild.textContent = pin; for (const e of [mark, status]) e.classList.toggle('foreign', /[^\x20-\x7e’]/.test(pin)); drawRun();
}
// Look at the city, turned a little towards the nearest sunset, so the glowing line is in view
function aim(now) { const n = Date.now(), c = shows(), set = far ? far.set : sun.set, t = set ? (set - n) / HOUR : 0; goal = { lon: c.lon + clamp(t * 15 * .5, -34, 34), lat: clamp(c.lat * .55, -32, 32) }; while (goal.lon - look.lon > 180) goal.lon -= 360; while (goal.lon - look.lon < -180) goal.lon += 360; if (now) look = { ...goal }; }
// "Find a sunset now" only looks around: at a large, well-known city where the sun is setting, or the one where it sets next. The visitor's own city stays, and the later steps use it.
let far = null; const NOW = 2.5; // far: { c, set }; NOW: how many minutes before and after count as "right now"
const comes = (c, n) => { for (const d of [0, 1]) { const t = today(c, n + d * DAY).set; if (t && t > n - NOW * 6e4) return t; } return null; }; // the sunset that is going on or comes next; nothing where the sun stays up or down
const shows = () => far?.c || city, span_ = m => { m = Math.max(1, Math.round(m)); const h = Math.floor(m / 60), r = m % 60, one = (n, w) => n ? `${n} ${w}${n > 1 ? 's' : ''}` : ''; return [one(h, 'hour'), one(r, 'minute')].filter(Boolean).join(' '); };
$('.find').addEventListener('click', () => {
  const n = Date.now(), all = FAMOUS.map(i => ({ c: cities[i], set: comes(cities[i], n) })).filter(x => x.set).sort((a, b) => a.set - b.set), now = all.filter(x => x.set < n + NOW * 6e4), other = now.filter(x => x.c !== far?.c);
  far = other.length ? other[Math.floor(Math.random() * other.length)] : now[0] || all[0] || null; night = null; aim(); words(); live() ? wake() : still();
});

// ---- from step to step
const titles = steps.map(s => s.querySelector('h2').textContent);
function go(n, quietly) {
  n = clamp(n, 0, 3); if (n === step && !quietly) return; const was = step; step = n; root.dataset.step = n; steps.forEach((s, i) => { s.classList.toggle('on', i === n); s.inert = i !== n; }); dots.forEach((d, i) => d.classList.toggle('on', i === n));
  back.classList.toggle('gone', !n); back.tabIndex = n ? 0 : -1; next.textContent = n === 3 ? 'Start over' : 'Continue'; next.classList.toggle('cream', n < 3); next.classList.toggle('quiet', n === 3);
  if (!quietly) hear.textContent = `Step ${n + 1} of 4. ${titles[n]}`;
  if (far) { far = null; words(); } if (n === 0) { night = null; aim(); } if (n === 1 && was > 1) night = null;
  from = pos; began = performance.now(); over = was === 3 && n === 0 ? 1 : 0; if (n === 2) drawRun(); fetchFor(n); live() ? wake() : still();
}
// By keyboard the focus goes on to the new step's headline, so its buttons come next
const walk = (e, n) => { go(n); if (e.detail) return; steps[step].querySelector('h2').focus({ preventScroll: true }); };
back.addEventListener('click', e => walk(e, step - 1)); next.addEventListener('click', e => walk(e, step === 3 ? 0 : step + 1));
function fetchFor(n) { if (!live() || host !== 'steps') return; for (const v of ORDER) evening(v, true); if (n >= 2 || (n === 1 && picked() === FIRST)) evening(picked()); }
// Signed up: the evening goes on to night by itself
root.addEventListener('signed', () => { if (live()) { night = { a: moment, t: performance.now() }; wake(); } else { moment = lastMoment(picked()); still(); } });

// ---- the canvas
const shown = {}; // how far down the upright picture the card's top is
const UP = { fuji: .085, desert: .30, neon: .13 };
function measure() {
  const W = stageBox.clientWidth, H = stageBox.clientHeight, base = stageBox.getBoundingClientRect(); if (!W) return;
  const room = n => { const r = steps[n].querySelector('.grip').getBoundingClientRect(); return { left: r.left - base.left, top: r.top - base.top, width: r.width, height: r.height, x: r.left - base.left + r.width / 2, y: r.top - base.top + r.height / 2 }; };
  const a = room(0), b = room(1), d = room(3), r = Math.min(a.width * .46, a.height * .46), shape = set === 'wide' ? 1.6 : .70, h = Math.min(b.height, W * (set === 'wide' ? .56 : .74) / shape);
  box = { W, H, globe: { x: a.x, y: a.y, r }, card: { x: W / 2, y: b.y, w: h * shape, h }, last: Laptop.fit({ left: Math.max(W * .02, d.x - W * .48), width: Math.min(W * .96, W), top: d.top, height: d.height }, -20, 13), lie: Object.fromEntries(ORDER.map(v => [v, lie(v, W, H)])) };
  haltB.style.transform = `translate(${W / 2 + box.card.w / 2 - 54}px,${b.y + h / 2 - 54}px)`;
  for (const v of ORDER) { const p = VISTAS[v][set].view, wide = p[1] - p[0], tall = p[3] - p[2]; let w = 1, t = wide / tall / shape; if (t > 1) { w = 1 / t; t = 1; } shown[v] = { pw: box.card.w / w, x: .5, y: set === 'tall' ? clamp(UP[v] ?? .1, 0, 1 - t) + t / 2 : .5 }; }
  if (live() && gl3 && host === 'steps') gl3.size(W, H, Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.2e6 / (W * H)))); drawRun(); pill();
}
const nightly = (v, i) => { const x = lerp(VISTAS[v][set].pace, i); return x * x; };
function behind(v, i, dim, there) { const o = own(v), m = box.lie[v].behind; if (!o.soft[0]) return; gl3.back(o.soft[0], m, dim, there); const n = nightly(v, i); if (o.soft[1] && n > .004) gl3.back(o.soft[1], m, dim, there * n); }
let lidAt = null;
const parts = live() ? Globe.make(gl3, cities) : null; function build() { const r = parts.next(); if (r.done) globe = r.value; }
(function calmly() { if (live() && !globe) { build(); setTimeout(calmly, 40); } })();
function frame_(now, dt) {
  if (!box) measure(); if (!box) return false; while (!globe) build();
  const far = Math.abs(step - from), t = clamp((now - began) / (over ? 900 : 620 + 420 * Math.max(1, far))); let more = t < 1; pos = over ? (t < .5 ? from : step) : mix(from, step, ease(t));
  const fade = over ? Math.abs(1 - 2 * t) : 1; if (t >= 1) { over = 0; from = step; }
  if (night) { const k = clamp((now - night.t) / 3200), end = lastMoment(picked()), w = VISTAS[picked()][set].pace; moment = find(w, mix(lerp(w, night.a), 1, ease(k))); if (k >= 1) { night = null; moment = end; } more = true; }
  seenView = spring(seenView, view, dt, held ? 30 : 9); seenMoment = spring(seenMoment, pos < 1.001 ? find(VISTAS[picked()][set].at, VISTAS[picked()].card) : moment, dt, 13); if (seenView !== view || Math.abs(seenMoment - moment) > .002 && pos >= 1.001) more = true;
  if (!held) look = { lon: spring(look.lon, goal.lon, dt, 4.2), lat: spring(look.lat, goal.lat, dt, 4.2) }; if (Math.abs(look.lon - goal.lon) + Math.abs(look.lat - goal.lat) > .05) more = true;
  const { W, H } = box, v = picked(), k01 = clamp(pos), k12 = clamp(pos - 1), k23 = clamp(pos - 2), L = box.lie[v]; gl3.clear([11 / 255, 12 / 255, 32 / 255, 1]);
  if (pos > 0 && k12 < 1 || k23 > 0) { // the blurred view behind
    if (k23 > 0) behind(v, seenMoment, .12, 1); else { const a = clamp(Math.floor(seenView), 0, ORDER.length - 1), b = Math.min(ORDER.length - 1, a + 1), x = seenView - a; const at = q => find(VISTAS[q][set].at, VISTAS[q].card); behind(ORDER[a], at(ORDER[a]), .56, k01); if (x > .001) behind(ORDER[b], at(ORDER[b]), .56, x * k01); } }
  if (pos < 1) { const g = box.globe; globe({ ...g, r: g.r * (1 - .12 * k01), y: g.y - 24 * k01, lon: look.lon, lat: look.lat, there: 1 - ease(clamp(k01 * 1.6)) }, Date.now()); }
  if (pos > 0 && pos < 2) { const c = box.card, r = stageBox.getBoundingClientRect(), seen = r.top + c.y < innerHeight && r.top + c.y > 0, list = ORDER.map((q, i) => [q, i]).sort((a, b) => Math.abs(b[1] - seenView) - Math.abs(a[1] - seenView));
    for (const [q, i] of list) { const h = shelf(q), d = i - seenView, near = q === v, g = near ? ease(k12) : 0, p = looks(h, near ? seenMoment : find(VISTAS[q][set].at, VISTAS[q].card), now); if (!p?.mix.length) continue; if (busy(h, now)) more = true;
      const f = filmOf(q); p.film = reel(f, pos < 1.02, step === 1 && near && seen && pos > .8 && (f.on || !held && Math.abs(d) < .03), now); // the one in the middle moves
      const big = { x: W / 2, y: H / 2, w: W * 1.02, h: H * 1.02 }, e = clamp(Math.abs(d)), rise = (1 - ease(k01)) * 70, w = Math.exp(mix(Math.log(c.w * (1 - .05 * e)), Math.log(big.w), g)), z = mix(c.h * (1 - .05 * e), big.h, (w - c.w) / (big.w - c.w) * (g > 0) || 0), at = { x: c.x + d * c.w * .985 + (near ? 0 : Math.sign(d) * k12 * W * .35), y: mix(c.y, big.y, g) + rise, w, h: z, yaw: clamp(d, -1, 1) * -17 * (1 - g), round: mix(22, 0, g), light: 1 - .5 * e, there: ease(clamp(k01 * 1.5 - .3 * e)) * (near ? 1 : 1 - k12) };
      if (Math.abs(at.x - W / 2) - at.w / 2 > W / 2 + 40 || at.there <= 0) continue;
      const s = shown[q], l = box.lie[q], pw = Math.exp(mix(Math.log(s.pw * (1 - .05 * e)), Math.log(l.pw), g)), ph = pw * l.ph / l.pw, u = mix(s.x, .5, g), y = mix(s.y, .5, g); gl3.card(p, at, [u - at.w / 2 / pw, y - at.h / 2 / ph, at.w / pw, at.h / ph]); } }
  if (pos >= 2) { const h = shelf(v), p = looks(h, seenMoment, now); if (busy(h, now)) more = true; const fill = 1 - ease(clamp(k23 / .3)), there = 1 - ease(span(k23, .26, .36)), out = ease(span(k23, .24, 1));
    if (k23 > .2) { const q = pose(L.face, box.last, out); q.open = 108; q.glow = 1; q.dark = out * nightly(v, seenMoment); q.bar = ease(span(out, 0, .35)); q.yaw += out * tilt.x * 9; q.pitch += out * tilt.y * 4;
      let lid = p; if (set === 'wide') p?.mix.forEach(m => gl3.copies(m[0])); else { const o = own(v), n = [.12, .4, .66, 1].reduce((b, x, i, a) => Math.abs(x - lerp(VISTAS[v][set].pace, seenMoment)) < Math.abs(a[b] - lerp(VISTAS[v][set].pace, seenMoment)) ? i : b, 0), best = [n, ...[0, 1, 2, 3].sort((a, b) => Math.abs(a - n) - Math.abs(b - n))].find(i => o.lids[i]);
        if (best === undefined) lid = null; else { if (!lidAt || lidAt.v !== v || !o.lids[lidAt.to] || lidAt.to !== best && now - lidAt.t > 600) lidAt = { v, a: lidAt?.v === v && o.lids[lidAt.to] ? lidAt.to : best, to: best, t: now }; const x = ease(clamp((now - lidAt.t) / 600)); if (x < 1 || lidAt.to !== best) more = true; lid = { mix: x < 1 ? [[o.lids[lidAt.a], 1 - x], [o.lids[lidAt.to], x]] : [[o.lids[lidAt.to], 1]], sun: null }; } }
      if (sun.set) gl3.clock(clockOn(clock(v, moment))); if (lid) gl3.laptop(lid, q, L.ratio); }
    if (there > 0 && p) gl3.page(p, L.map, opening_(L.face, W, H, fill, there)); }
  canvas.style.opacity = fade === 1 ? '' : fade; place(); if (step === 2) placeSun();
  return more;
}
function place() { const g = box.globe, p = Globe.seen(shows(), look.lon, look.lat); mark.style.transform = `translate(${g.x + p.x * g.r}px,${g.y + p.y * g.r}px)`; mark.style.opacity = pos < .5 && step === 0 ? clamp(p.z * 6 - .4) : 0; }

// ---- dragging: the globe turns, the views go by. Up and down still scrolls the page
stageGrip(steps[0], (dx, dy, e) => { look = { lon: look.lon - dx / box.globe.r * 57, lat: clamp(look.lat + (e.pointerType === 'mouse' ? dy : 0) / box.globe.r * 57, -80, 80) }; goal = { ...look }; }, v => { goal = { lon: look.lon - v * 9 / box.globe.r * 57, lat: look.lat }; });
stageGrip(steps[1], dx => { view = clamp(view - dx / (box.card.w * .985), -.25, ORDER.length - .75); choose(Math.round(view), true); }, (v, moved, x) => { choose(moved ? Math.round(clamp(view - v * 8 / box.card.w, Math.round(held.view) - 1, Math.round(held.view) + 1)) : Math.round(view) + (x < box.W / 2 - box.card.w / 2 ? -1 : x > box.W / 2 + box.card.w / 2 ? 1 : 0)); });
function stageGrip(el, move, end) { const g = el.querySelector('.grip'); let last = null;
  g.addEventListener('pointerdown', e => { if (e.button || !box) return; held = { view, id: e.pointerId }; last = { x: e.clientX, y: e.clientY, v: 0, all: 0 }; g.setPointerCapture(e.pointerId); });
  g.addEventListener('pointermove', e => { if (!held || held.id !== e.pointerId) return; const dx = e.clientX - last.x, dy = e.clientY - last.y; last = { x: e.clientX, y: e.clientY, v: mix(last.v, dx, .5), all: last.all + Math.abs(dx) + Math.abs(dy) }; if (last.all < 4) return; move(dx, dy, e); live() ? wake() : still(); });
  for (const n of ['pointerup', 'pointercancel']) g.addEventListener(n, e => { if (!held || held.id !== e.pointerId) return; const r = stageBox.getBoundingClientRect(); end(n === 'pointerup' ? last.v : 0, last.all >= 4 || n !== 'pointerup', e.clientX - r.left); held = null; live() ? wake() : still(); }); }

// ---- without 3D: still pictures
let drawnFor = '';
function still() {
  if (live()) return; measure(); const v = picked();
  if (step === 0) { look = { ...goal }; const g = box.globe; ball.style.cssText = `left:${g.x - g.r / .91}px;top:${g.y - g.r / .91}px;width:${g.r * 2 / .91}px;height:${g.r * 2 / .91}px`; Globe.plain(ball, look, Date.now()); pos = 0; place(); return; }
  mark.style.opacity = 0; const w = VISTAS[v][set], i = step === 1 ? VISTAS[v].card : Math.round(lerp(w.at, moment)), src = step === 3 ? `media/laptop-${v}.avif` : file(v, `${set}-${two(i)}`);
  stageBox.style.backgroundImage = step === 2 ? '' : `linear-gradient(#0b0c2680,#0b0c2680),url(${file(v, 'blur-0.jpg')})`;
  const at = step === 1 ? box.card : step === 3 ? (r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }))((() => { const r = steps[3].querySelector('.grip').getBoundingClientRect(), b = stageBox.getBoundingClientRect(); return { left: r.left - b.left, top: r.top - b.top, width: r.width, height: r.height }; })()) : { x: box.W / 2, y: box.H / 2, w: box.W, h: box.H };
  flat.style.cssText = `left:${at.x - at.w / 2}px;top:${at.y - at.h / 2}px;width:${at.w}px;height:${at.h}px;border-radius:${step === 1 ? 22 : 0}px;object-fit:${step === 3 ? 'contain' : 'cover'};object-position:50% ${step === 1 && set === 'tall' ? (UP[v] ?? .1) * 200 : 50}%`;
  if (drawnFor !== src) { drawnFor = src; flat.onerror = () => { flat.onerror = null; flat.src = step === 3 ? src.replace('avif', 'png') : file(v, `hour-${set}-${step === 1 ? 0 : Math.min(3, Math.floor(lerp(w.pace, moment) * 4))}.jpg`); }; flat.src = src; }
}
addEventListener('resize', () => { if (!live()) still(); });

const api = {
  frame: frame_, measure, arrived() { box = null; measure(); fetchFor(step); }, settled(again) { if (!again) { far = null; aim(); } words(); tell(); if (live()) wake(); else still(); },
  turned() { box = null; measure(); arrange(); fetchFor(Math.max(1, step)); },
  film: () => step === 1 ? films[picked() + set] : null,
  calm() { tell(); root.classList.remove('live'); measure(); go(step, true); still(); },
};
window.Setup = api; tell(); aim(true); go(0, true); measure(); arrange(); words();
document.fonts?.ready.then(() => { measure(); drawRun(); wake(); if (!live()) still(); });
wake();
return api;
})();
