// The globe: land from land.js, day and night from where the sun is this minute, cities as small lights. No library.
// It turns by where we look down on it: lon and lat of its middle, in degrees.
'use strict';
const Globe = (() => {
const R = Math.PI / 180, dir = (lat, lon) => [Math.cos(lat * R) * Math.cos(lon * R), Math.cos(lat * R) * Math.sin(lon * R), Math.sin(lat * R)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const frame = (lon, lat) => ({ right: [-Math.sin(lon * R), Math.cos(lon * R), 0], up: [-Math.sin(lat * R) * Math.cos(lon * R), -Math.sin(lat * R) * Math.sin(lon * R), Math.cos(lat * R)], out: dir(lat, lon) });
// Where on Earth the sun is straight above, right now
function overhead(ms) { const { dec, h } = sunNow(ms, 0); return { lat: dec / R, lon: (((12 - h) * 15 + 540) % 360) - 180 }; }
// Land as a flat map, white on black; `top` and `h` for only a strip of it
function flat(w, top = 0, h = w / 2) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.translate(0, -top); x.beginPath();
  for (const l of LAND.split('\n')) { const n = l.match(/-?\d+/g).map(Number); let a = 0, b = 0; for (let i = 0; i < n.length; i += 2) { a += n[i]; b += n[i + 1]; x[i ? 'lineTo' : 'moveTo']((a / 20 + 180) / 360 * w, (90 - b / 20) / 180 * w / 2); } x.closePath(); }
  x.fill('evenodd'); return c;
}
const VS = `#version 300 es
in vec2 P; void main(){gl_Position=vec4(P,0,1);}`;
const FS = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D land; uniform vec3 at,right_,up_,out_,sun; uniform float there,sharp; // at: middle and radius in pixels
void main(){vec2 p=(gl_FragCoord.xy-at.xy)/at.z;float r=length(p),w=1.2/at.z;
  float side=dot(normalize(right_*p.x+up_*p.y+out_*.25),sun);
  vec3 air=mix(vec3(.20,.20,.52),vec3(.62,.58,1.),smoothstep(-.4,.5,side));
  if(r>1.+w){float a=.55*exp(-(r-1.)*17.)*smoothstep(1.42,1.1,r)*(.45+.55*smoothstep(-.4,.5,side));o=vec4(air*a,a*.35)*there;return;}
  float z=sqrt(max(0.,1.-r*r));vec3 g=normalize(right_*p.x+up_*p.y+out_*z);
  float lat=asin(clamp(g.z,-1.,1.)),lon=atan(g.y,g.x),el=dot(g,sun);
  float l=textureLod(land,vec2(lon/6.2831853+.5,.5-lat/3.1415927),sharp+log2(1./max(z,.12))*.7).r;
  float day=smoothstep(-.13,.16,el),lift=.72+.28*z;
  vec3 sea=mix(vec3(.052,.055,.185),mix(vec3(.235,.265,.62),vec3(.345,.395,.80),smoothstep(0.,.9,el)),day),
       ground=mix(vec3(.118,.112,.300),mix(vec3(.55,.46,.70),vec3(.72,.66,.86),smoothstep(0.,.8,el)),day);
  vec3 c=mix(sea,ground,l)*lift;
  c+=vec3(.75,.72,1.)*.34*exp(-(1.-el)*46.)*(1.-.6*l); // the sun's glint, where it stands overhead
  vec2 q=vec2(lon*24./6.2831853,lat*24./6.2831853);vec2 d=abs(fract(q+.5)-.5)*6.2831853/24.*vec2(cos(lat),1.)*at.z*max(z,.2);
  c+=vec3(.7,.7,1.)*.05*z*(smoothstep(1.6,.4,d.x)*smoothstep(1.45,1.2,abs(lat))+smoothstep(1.6,.4,d.y));
  float s=abs(el+.0145);c=mix(c,vec3(1.,.60,.42),.62*exp(-s/.045));c=mix(c,vec3(1.,.90,.78),.95*exp(-s*s/.00012)); // where it sets or rises
  c+=air*.55*pow(1.-z,2.6);
  float a=smoothstep(1.+w,1.-w,r);o=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)/200.,1)*a*there;}`;
const VP = `#version 300 es
in vec4 P; uniform vec3 at,right_,up_,out_,sun; uniform vec2 page; uniform float dpr; out float k;
void main(){float z=dot(P.xyz,out_);vec2 q=at.xy+vec2(dot(P.xyz,right_),dot(P.xyz,up_))*at.z;float dark=1.-smoothstep(-.10,.06,dot(P.xyz,sun));
  k=smoothstep(.02,.22,z)*mix(.55,1.,dark);gl_PointSize=(1.5+1.7*P.w)*dpr*mix(.9,1.1,dark);gl_Position=vec4(z>0.?q/page*2.-1.:vec2(9),0,1);}`;
const FP = `#version 300 es
precision mediump float; in float k; out vec4 o; uniform float there; void main(){float d=length(gl_PointCoord-.5);o=vec4(1.,.93,.84,1.)*smoothstep(.5,.28,d)*k*there*.92;}`;

// Made in small parts, one after each `yield`, so the page keeps scrolling smoothly meanwhile
function* make(gl3, cities) {
  const gl = gl3.gl, small = gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096 || Math.min(innerWidth, innerHeight) < 600, W = small ? 2048 : 4096, S = 256, map = gl.createTexture(), hold = () => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, map); };
  hold(); gl.texStorage2D(gl.TEXTURE_2D, Math.log2(W) + 1, gl.R8, W, W / 2); for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
  yield;
  for (let y = 0; y < W / 2; y += S) { const d = flat(W, y, S).getContext('2d').getImageData(0, 0, W, S).data, one = new Uint8Array(W * S); for (let i = 0; i < one.length; i++) one[i] = d[i * 4]; hold(); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, W, S, gl.RED, gl.UNSIGNED_BYTE, one); yield; }
  hold(); gl.generateMipmap(gl.TEXTURE_2D); yield;
  const ball = gl3.program(VS, FS), square = gl3.shape([-1, -1, 3, -1, -1, 3], ball); yield; const pins = gl3.program(VP, FP); yield;
  const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cities.flatMap((c, i) => [...dir(c.lat, c.lon), i < 40 ? 1 : i < 200 ? .5 : 0])), gl.STATIC_DRAW);
  const l = gl.getAttribLocation(pins.p, 'P'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 0, 0);
  // x, y, r in points; there: how much of it shows
  return ({ x, y, r, lon, lat, there }, ms) => { const f = frame(lon, lat), s = overhead(ms), d = gl3.dpr, sun = dir(s.lat, s.lon);
    for (const [p, a] of [[ball, square], [pins, v]]) { gl.useProgram(p.p); gl.bindVertexArray(a); gl.uniform3f(p.u.at, x * d, (gl3.tall - y) * d, r * d); gl.uniform3f(p.u.right_, ...f.right); gl.uniform3f(p.u.up_, ...f.up); gl.uniform3f(p.u.out_, ...f.out); gl.uniform3f(p.u.sun, ...sun); gl.uniform1f(p.u.there, there);
      if (p === ball) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, map); gl.uniform1i(p.u.land, 0); gl.uniform1f(p.u.sharp, Math.max(0, Math.log2((small ? 2048 : 4096) / (Math.PI * 2 * r * d)))); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      else { gl.uniform2f(p.u.page, gl3.wide * d, gl3.tall * d); gl.uniform1f(p.u.dpr, d); gl.drawArrays(gl.POINTS, 0, cities.length); } } };
}
// The same globe without 3D: worked out dot by dot, and drawn only when something changes
let land = null;
function plain(canvas, { lon, lat }, ms) {
  const n = canvas.width = canvas.height = 560, x = canvas.getContext('2d'), out = x.createImageData(n, n), f = frame(lon, lat), s = overhead(ms), sun = dir(s.lat, s.lon), W = 1440, H = 720, r = n * .455;
  land ||= (() => { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(flat(2880), 0, 0, W, H); return c.getContext('2d').getImageData(0, 0, W, H).data; })();
  const st = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = (i + .5 - n / 2) / r, b = (n / 2 - j - .5) / r, q = a * a + b * b, o = (j * n + i) * 4; if (q > 1.4) continue;
    if (q > 1) { out.data.set([130, 125, 230, 255 * .42 * Math.exp(-(Math.sqrt(q) - 1) * 17)], o); continue; }
    const z = Math.sqrt(1 - q), g = [0, 1, 2].map(k => f.right[k] * a + f.up[k] * b + f.out[k] * z), el = dot(g, sun), u = Math.min(W - 1, (Math.atan2(g[1], g[0]) / R + 180) / 360 * W | 0), v = Math.min(H - 1, (90 - Math.asin(Math.max(-1, Math.min(1, g[2]))) / R) / 180 * H | 0), l = land[(v * W + u) * 4] / 255, day = st(-.13, .16, el), e = Math.abs(el + .0145), k1 = .62 * Math.exp(-e / .045), k2 = .95 * Math.exp(-e * e / .00012), rim = .5 * Math.pow(1 - z, 2.6);
    [[13, 74, 30, 152], [14, 84, 28, 142], [47, 180, 76, 195]].forEach(([s0, s1, g0, g1], k) => { let c = ((s0 + (s1 - s0) * day) * (1 - l) + (g0 + (g1 - g0) * day) * l) * (.72 + .28 * z); c += ([255, 153, 107][k] - c) * k1; c += ([255, 230, 200][k] - c) * k2; out.data[o + k] = c + rim * [130, 125, 240][k]; }); out.data[o + 3] = 255 * Math.min(1, (1 - Math.sqrt(q)) * r); }
  x.putImageData(out, 0, 0);
}
// Where a place is on the picture of the globe: x to the right, y down, in radii; z above 0: on this side
const seen = (c, lon, lat) => { const f = frame(lon, lat), p = dir(c.lat, c.lon); return { x: dot(p, f.right), y: -dot(p, f.up), z: dot(p, f.out) }; };
return { make, plain, seen, overhead };
})();
