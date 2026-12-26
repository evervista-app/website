// The three vistas, one after the other. Only the movie on show and the next one are ever loaded.
const SHOW = 8, FADE = 1.2; // seconds; each movie is SHOW + FADE + a little long, so none has to start over in view
const page = document.querySelector('.home'), vistas = [...document.querySelectorAll('.vista')];
const picks = [...document.querySelectorAll('.pick [aria-pressed]')], hold = document.querySelector('.hold');
const calm = matchMedia('(prefers-reduced-motion:reduce)'), wide = matchMedia('(min-width:560px) and (orientation:landscape)');
let now = 0, shown = 0, last = performance.now(), stopped = calm.matches;

const still = () => calm.matches || !!navigator.connection?.saveData;
const movie = i => vistas[i].querySelector('video');
const next = i => (i + 1) % vistas.length;

function load(i) {
  vistas[i].querySelector('img').loading = 'eager';
  const v = movie(i);
  if (still() || v.src) return v;
  v.src = `media/${vistas[i].dataset.name}-${wide.matches ? 'wide' : 'tall'}.mp4`;
  v.preload = 'auto';
  v.onplaying = () => v.classList.add('playing'); // until then, or if the phone refuses, the still picture shows
  return v;
}
function play(i) {
  const v = load(i);
  if (v.src && !stopped) v.play().catch(() => {});
}
function show(i) {
  if (i === now) return;
  const old = now;
  now = i; shown = 0;
  vistas.forEach((v, n) => { if (n === old) v.classList.add('old'); v.classList.toggle('on', n === i); if (n === i) v.classList.remove('old'); });
  picks.forEach((p, n) => p.setAttribute('aria-pressed', n === i));
  const v = load(i);
  if (v.src) v.currentTime = 0;
  play(i);
  const gone = e => { // only once the new one covers it: a fade waits while the page is out of view
    if (e && (e.target !== vistas[i] || e.propertyName !== 'opacity')) return;
    vistas[i].removeEventListener('transitionend', gone);
    if (now !== i) return;
    vistas.forEach((v, n) => { if (n !== i) { v.classList.remove('old'); movie(n).pause(); } });
  };
  calm.matches ? gone() : vistas[i].addEventListener('transitionend', gone);
}
function stop(yes) {
  stopped = yes;
  page.classList.toggle('stopped', yes);
  hold.setAttribute('aria-label', yes ? 'Play the background' : 'Pause the background');
  yes ? vistas.forEach((_, i) => movie(i).pause()) : play(now);
}
setInterval(() => {
  const t = performance.now(), passed = Math.min((t - last) / 1000, .5);
  last = t;
  if (stopped || document.hidden) return;
  const v = movie(now);
  shown = v.classList.contains('playing') && !v.paused ? v.currentTime : shown + passed;
  if (shown > SHOW / 2) load(next(now));
  if (shown >= SHOW) show(next(now));
}, 200);

picks.forEach((p, i) => p.addEventListener('click', () => show(i)));
hold.addEventListener('click', () => stop(!stopped));
document.addEventListener('visibilitychange', () => { if (!document.hidden) play(now); });
calm.addEventListener('change', () => { page.classList.toggle('calm', still()); stop(calm.matches); });
wide.addEventListener('change', () => { // turned the phone: the other shape's movies
  vistas.forEach((_, i) => { const v = movie(i); v.classList.remove('playing'); v.removeAttribute('src'); v.load(); });
  shown = 0; play(now);
});
page.classList.toggle('calm', still()); // still pictures only, so there is nothing to pause
stop(stopped);
// the first movie waits until the page itself can be used
if (document.readyState === 'complete') play(0); else addEventListener('load', () => play(0));

// Sign-up. The address goes straight to Kit, at the form's address in index.html.
const form = document.querySelector('form'), field = form.querySelector('input'), go = form.querySelector('.go');
const said = document.querySelector('.said'), quiet = said.textContent, words = document.querySelector('.words');
let sending = false;
function say(text, bad) {
  said.textContent = text || quiet;
  said.classList.toggle('now', !!text);
  bad ? field.setAttribute('aria-invalid', 'true') : field.removeAttribute('aria-invalid');
}
function finish(text) { // done: the form goes, its place takes the news
  words.classList.add('sent'); say(text); said.focus();
}
// Kit answers 200 even when it refuses. Seen: status "failed" with errors.messages like "Email address is invalid". "success" for a new address and for one already on the list alike, so the message has to suit both. Expected, not seen yet: "quarantined" with a page where Kit asks if you're human.
async function send(address) {
  const r = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' }, signal: AbortSignal.timeout?.(15000) });
  const a = await r.json().catch(() => ({}));
  if (a.status === 'quarantined' && /^https:\/\//.test(a.url)) return location.assign(a.url);
  if (/already/i.test(JSON.stringify(a.errors || ''))) return finish('You’re already on the list. We’ll email you at launch.');
  if (/address is invalid/i.test(JSON.stringify(a.errors || ''))) throw 'That email address doesn’t work. Check it for typing mistakes.';
  if (!r.ok || a.status !== 'success') throw 0;
  finish(`Almost done. Open the email we sent to ${address} and confirm. Already confirmed? You’re all set.`);
}
form.addEventListener('submit', async e => {
  e.preventDefault();
  if (sending) return;
  const address = field.value.trim();
  if (!address) { say('Enter your email address.', true); return field.focus(); }
  if (!field.checkValidity() || !/@[^@]+\.[^.@]{2,}$/.test(address)) { say('That email address isn’t complete. It should look like name@example.com.', true); return field.focus(); }
  sending = true; field.readOnly = true; go.setAttribute('aria-disabled', 'true'); go.textContent = 'Sending…'; say('');
  let label = 'Tell me at launch';
  try { await send(address); }
  catch (why) {
    if (typeof why === 'string') { say(why, true); field.focus(); }
    else { label = 'Try again'; say(navigator.onLine ? 'That didn’t go through. Try again in a moment.' : 'You’re offline. Connect to the internet, then try again.'); }
  }
  sending = false; field.readOnly = false; go.removeAttribute('aria-disabled'); go.textContent = label;
});
field.addEventListener('input', () => { if (said.classList.contains('now')) say(''); });
