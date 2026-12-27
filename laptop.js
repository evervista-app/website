// The 3D laptop and the evening on it, in plain WebGL2: no library. page.js decides where the laptop is; this file only draws.
// Everything is placed in the page's own points: a pose says where the middle of the laptop's screen is, how wide the screen is, and how it is turned.
'use strict';
const Laptop = (() => {
const W = 3.12, D = 2.2, H = .105, LW = 3.12, LH = 2.13, LT = .045; // body and lid, in units of 10 cm
const SW = 3.0, SH = SW / 1.6, SB = .13; // the screen, and how far its lower edge is from the hinge
const OPEN = 108, FAR = 3.3; // how far the lid opens, in degrees; how far away we look from, in screen widths
const RAD = Math.PI / 180;

const VS = `#version 300 es
layout(location=0) in vec4 P; // place, and what it is made of: 0 metal, 1 the top of the body, 2 the face of the lid, 3 dark, 4 shadow
layout(location=1) in vec4 N; // direction, and 1 if it belongs to the lid
uniform mat3 R; uniform vec3 pose; uniform vec2 page; uniform vec2 lid; uniform vec3 mid; uniform float K; // lid: cos and sin of how far it is open
out vec3 p,n,at; flat out int kind;
void main(){
  vec3 q=P.xyz,m=N.xyz;
  if(N.w>.5){ // lid: x, away from the hinge, thickness → turned round the hinge
    vec3 a=vec3(0,lid.y,lid.x),f=vec3(0,-lid.x,lid.y);
    q=vec3(P.x,.02,-${(D / 2).toFixed(3)})+a*P.y+f*P.z; m=vec3(N.x,0,0)+a*N.y+f*N.z; }
  at=P.xyz; p=q; n=m; kind=int(P.w+.5);
  vec3 v=R*(q-mid); float w=1.-v.z/K, s=pose.z/${SW.toFixed(2)};
  gl_Position=vec4((vec2(pose.x,page.y-pose.y)/page*2.-1.)*w+2.*s*v.xy/page,-v.z*.13,w);
}`;
const PIC = `
uniform sampler2D A,B,C,E,Sun; uniform vec4 mixes; // up to four evening pictures and how much of each
uniform sampler2D Film; uniform vec4 part; uniform float moves; // a clip of the real thing over the part of the picture it shows, and how much of it
uniform vec4 spot[2]; uniform vec3 cell; uniform vec2 sun; // the sun moves in small steps, from a sheet of its own: where it goes, how the sheet is laid out, which piece and how much
vec3 pic(vec2 u){u.y=1.-u.y;vec3 c=texture(A,u).rgb*mixes.x;if(mixes.y>0.)c+=texture(B,u).rgb*mixes.y;if(mixes.z>0.)c+=texture(C,u).rgb*mixes.z;if(mixes.w>0.)c+=texture(E,u).rgb*mixes.w;
  if(sun.y>0.)for(int i=0;i<2;i++){vec4 r=spot[i];if(r.z<=0.)continue;vec2 q=(u-r.xy)/r.zw;if(q.x<=0.||q.x>=1.||q.y<=0.||q.y>=1.)continue;
    vec2 s=vec2(textureSize(A,0));float low=r.y+r.w>.999?1.:1.-q.y,a=smoothstep(0.,1.,9.*min(min(q.x,1.-q.x),min(q.y,low)*r.w*s.y/(r.z*s.x)))*sun.y;
    vec2 o=vec2(clamp(q.x,.004,.996),clamp(i==0?q.y*cell.z:cell.z+q.y*(1.-cell.z),.003,.997));float n=floor(sun.x),m=n+1.;
    c=mix(c,mix(textureLod(Sun,(vec2(mod(n,cell.x),floor(n/cell.x))+o)/cell.xy,0.).rgb,textureLod(Sun,(vec2(mod(m,cell.x),floor(m/cell.x))+o)/cell.xy,0.).rgb,sun.x-n),a);}
  if(moves>0.){vec2 q=(u-part.xy)/part.zw,e=min(q*part.zw+step(part.xy,vec2(.001)),(1.-q)*part.zw+step(vec2(.999),part.xy+part.zw));c=mix(c,textureLod(Film,q,0.).rgb,moves*smoothstep(0.,.012,min(e.x,e.y)));}
  return c;}
vec3 lamp(vec3 m,float least){float l=max(dot(m,vec3(.3,.55,.15)),1e-3);m=mix(vec3(l),m,.5);return m*max(l,least)/l;} // the light a screen gives: never darker than its own backlight
vec3 soft(vec2 u,float l){u.y=1.-u.y;vec3 c=textureLod(A,u,l).rgb*mixes.x;if(mixes.y>0.)c+=textureLod(B,u,l).rgb*mixes.y;return c;}
float grain(vec2 q){return(fract(sin(dot(q,vec2(12.99,78.23)))*43758.5)-.5)/170.;}`;
const FS = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 p,n,at; flat in int kind; out vec4 o;
uniform mat3 R; uniform vec3 mid; uniform vec2 lid; uniform float K,ratio,bar,glow,dark; uniform sampler2D deck,ui; // dark: how much night there is around it: then its own screen lights it
${PIC}
vec3 lin(vec3 c){return c*c;} vec3 dis(vec3 c){return sqrt(max(c,0.));}
float box(vec2 q,vec2 b,float r){vec2 d=abs(q)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
void main(){
  if(kind==4){float d=box(at.xz,vec2(${(W / 2).toFixed(2)},${(D / 2).toFixed(2)})*.93,.1);float a=.62*exp(-max(d,0.)*2.6)*smoothstep(1.5,0.,d)+.3*smoothstep(.12,-.1,d);o=vec4(0,0,0,a);return;}
  vec3 N=normalize(n),cam=mid+transpose(R)*vec3(0,0,K),V=normalize(cam-p);
  // light from the evening around it: above, level and below, from small copies of the picture
  vec3 up=lin(soft(vec2(.5,.80),6.)),side=lin(soft(vec2(N.x*.3+.42,.44),5.)),down=lin(soft(vec2(.5,.12),6.)),all=(up+side+down)/3.;
  vec3 light=mix(down*.8,up*1.1,N.y*.5+.5)+side*(.35+.55*max(0.,N.z)+.5*max(0.,-N.x))+vec3(.010,.011,.018);light=mix(vec3(dot(light,vec3(.3,.55,.15))),light,.62); // metal takes a color from its surroundings, but stays metal
  vec3 r=reflect(-V,N),shine=lin(soft(vec2(.5+.33*r.x,clamp(.40+.42*r.y,.04,.96)),5.));
  float edge=pow(1.-max(0.,dot(N,V)),4.);
  vec3 own=lamp(lin(soft(vec2(.5,.5),7.)),.11)*dark*glow; // the screen's own light
  light+=own*.16;shine+=own*.45;
  if(kind==0||kind==3){
    vec3 c=(light*.92+shine*(.55+1.2*edge))*vec3(.93,.95,1.)+own*(.35+1.1*edge);
    if(kind==3)c=light*.045+shine*.05;
    else if(N.z>.5&&abs(p.x)<.33&&p.y<-.004)c*=mix(1.,.30,smoothstep(.33,.30,abs(p.x))*smoothstep(-.050,-.030,p.y)); // the dip for a thumb
    o=vec4(dis(c)+grain(gl_FragCoord.xy),1);return;}
  if(kind==1){
    vec2 u=vec2(p.x/${W.toFixed(2)}+.5,p.z/${D.toFixed(2)}+.5);vec3 t=texture(deck,u).rgb;
    // the screen's own light on the body: its mirror image, soft, and a glow near the hinge
    vec3 a=vec3(0,lid.y,lid.x),f=vec3(0,-lid.x,lid.y),h=vec3(0,.02,-${(D / 2).toFixed(3)}),d=reflect(-V,vec3(0,1,0));
    float k=dot(h-p,f)/min(-1e-3,dot(d,f));vec3 q=p+d*k-h;vec2 s=vec2(q.x/${SW.toFixed(2)}+.5,(dot(q,a)-${SB.toFixed(2)})/${SH.toFixed(3)});
    float in_=step(0.,k)*smoothstep(-.10,.10,s.x)*smoothstep(1.10,.90,s.x)*smoothstep(-.06,.06,s.y)*smoothstep(1.10,.9,s.y);
    vec3 m=lin(soft(clamp(vec2(.5+(s.x-.5)*ratio,s.y),.01,.99),4.))*in_*glow,g=(lin(soft(vec2(.5,.35),6.)))*glow*exp(-(p.z+${(D / 2).toFixed(2)})*1.1)*.7+own*1.35*exp(-(p.z+${(D / 2).toFixed(2)})*.95);
    vec3 c=light*t.r*vec3(.93,.95,1.)*.95+(g*t.r+m*mix(.03,.36,t.b*t.b))+shine*.10*t.b*t.b;
    c+=vec3(.95,.97,1.)*t.g*(.045+.10*smoothstep(.10,.0,all.g));
    o=vec4(dis(c)+grain(gl_FragCoord.xy),1);return;}
  // the lid's face: glass, the screen and the notch
  vec2 q=vec2(at.x,at.y-${(SB + SH / 2).toFixed(4)});float w=fwidth(q.x)+fwidth(q.y)*.0+1e-5;
  float s=box(q,vec2(${(SW / 2).toFixed(3)},${(SH / 2).toFixed(4)}),.045),e=box(vec2(at.x,at.y-${(LH / 2).toFixed(4)}),vec2(${(LW / 2 - .012).toFixed(3)},${(LH / 2 - .012).toFixed(3)}),.085);
  vec2 u=vec2(q.x/${SW.toFixed(2)}+.5,q.y/${SH.toFixed(3)}+.5);
  vec3 glass=vec3(.0035)+shine*.035+shine*edge*.6;
  vec3 c=pic(vec2(.5+(u.x-.5)*ratio,u.y))*glow;vec4 m=texture(ui,vec2(u.x,1.-u.y));c=c*(1.-m.a*bar)+m.rgb*bar*glow;
  float notch=box(q-vec2(0,${(SH / 2 + .1).toFixed(4)}),vec2(.185,.168),.03);c=mix(c,vec3(.02),bar*smoothstep(w,-w,notch));
  c=lin(c)+shine*.012*bar;
  c=mix(c,glass,smoothstep(-w*.7,w*.7,s));
  c=mix(c,(light+shine)*.8+own*2.2,smoothstep(-w*.7,w*.7,e)); // the metal rim
  o=vec4(dis(c)+grain(gl_FragCoord.xy),1);
}`;
const VQ = `#version 300 es
in vec2 P; void main(){gl_Position=vec4(P,0,1);}`;
const BACK = `#version 300 es
precision highp float; precision highp sampler2D; out vec4 o; uniform sampler2D soft_; uniform vec4 map; uniform float dim,there; uniform vec2 size;
float grain(vec2 q){return(fract(sin(dot(q,vec2(12.99,78.23)))*43758.5)-.5)/170.;}
// smooth however much it is enlarged: a cubic curve through a small soft picture, in four looks
vec3 blur(vec2 u){u.y=1.-u.y;vec2 s=vec2(textureSize(soft_,0)),x=u*s-.5,f=fract(x);x-=f;
  vec4 a=vec4(1.-f.x,2.-f.x,3.-f.x,4.-f.x),b=vec4(1.-f.y,2.-f.y,3.-f.y,4.-f.y);a=a*a*a;b=b*b*b;
  vec4 i=vec4(a.x,a.y-4.*a.x,a.z-4.*a.y+6.*a.x,0),j=vec4(b.x,b.y-4.*b.x,b.z-4.*b.y+6.*b.x,0);i.w=6.-i.x-i.y-i.z;j.w=6.-j.x-j.y-j.z;i/=6.;j/=6.;
  vec2 c=vec2(x.x-.5,x.x+1.5),d=vec2(x.y-.5,x.y+1.5),g=vec2(i.x+i.y,i.z+i.w),h=vec2(j.x+j.y,j.z+j.w);
  c+=vec2(i.y,i.w)/g;d+=vec2(j.y,j.w)/h;c=(c+.5)/s.x;d=(d+.5)/s.y;
  return (texture(soft_,vec2(c.x,d.x)).rgb*g.x+texture(soft_,vec2(c.y,d.x)).rgb*g.y)*h.x+(texture(soft_,vec2(c.x,d.y)).rgb*g.x+texture(soft_,vec2(c.y,d.y)).rgb*g.y)*h.y;}
void main(){vec2 u=gl_FragCoord.xy*map.xy+map.zw;vec3 c=blur(u);float y=gl_FragCoord.y/size.y;
  c=mix(c,vec3(.105,.085,.200),.5*smoothstep(.44,.02,y))*(1.-dim);o=vec4(c+grain(gl_FragCoord.xy),1)*there;}`;
const HALO = `#version 300 es
precision highp float; precision highp sampler2D; out vec4 o; uniform vec4 hole; uniform float dark;
${PIC}
float box(vec2 q,vec2 b){vec2 d=abs(q)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
void main(){vec3 m=lamp(soft(vec2(.5,.5),7.),.40);float d=max(0.,box(gl_FragCoord.xy-hole.xy,hole.zw*.80))/hole.z;o=vec4(m*dark*(.42*exp(-d*3.6)+.17*exp(-d*1.3))*smoothstep(2.6,1.,d)+grain(gl_FragCoord.xy),0);}`;
const FULL = `#version 300 es
precision highp float; precision highp sampler2D; out vec4 o; uniform vec4 map; uniform vec4 hole; uniform float round_,there;
${PIC}
float box(vec2 q,vec2 b,float r){vec2 d=abs(q)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
void main(){float a=smoothstep(.7,-.7,box(gl_FragCoord.xy-hole.xy,hole.zw,round_));if(a<=0.)discard;o=vec4(pic(gl_FragCoord.xy*map.xy+map.zw)+grain(gl_FragCoord.xy),1)*a*there;}`;

// a picture as a card that can turn: place and size in points, how it is turned; map: which part of the picture it shows
const VC = `#version 300 es
in vec2 P; uniform vec4 at; uniform vec2 page,turn; out vec2 q;
void main(){q=P*at.zw;float w=1.-q.x*turn.y/2400.;gl_Position=vec4((at.xy/page*2.-1.)*w+2.*vec2(q.x*turn.x,q.y)/page,0,w);}`;
const CARD = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 q; out vec4 o; uniform vec4 at,map; uniform vec3 look; // look: round corners, how light, how much
${PIC}
void main(){vec2 d=abs(q)-at.zw+look.x;float e=length(max(d,0.))+min(max(d.x,d.y),0.)-look.x,w=max(fwidth(e),1e-4),a=smoothstep(.5*w,-.5*w,e)*look.z;if(a<=0.)discard;
  vec3 c=pic(q*map.xy+map.zw)*look.y;c+=vec3(1.,.9,.78)*.16*smoothstep(1.6*w+.6,.0,abs(e+.8));o=vec4(c+grain(gl_FragCoord.xy),1)*a;}`;

// ---- shapes: a plate with round corners and soft edges, as rings from its lower face to its upper one
function plate(out, w, d, y0, y1, r, soft, kinds, place) {
  const n = 9, ring = [];
  for (let c = 0; c < 4; c++) for (let i = 0; i <= n; i++) { const a = (c + i / n) * Math.PI / 2; ring.push([Math.cos(a), Math.sin(a), [1, -1, -1, 1][c] * (w / 2 - r), [1, 1, -1, -1][c] * (d / 2 - r)]); }
  const rows = [], m = 5, s = Math.min(soft, (y1 - y0) / 2);
  for (let i = 0; i <= m; i++) { const a = -Math.PI / 2 + i / m * Math.PI / 2; rows.push([Math.cos(a), Math.sin(a), y0 + s]); }
  for (let i = 0; i <= m; i++) { const a = i / m * Math.PI / 2; rows.push([Math.cos(a), Math.sin(a), y1 - s]); }
  const point = (g, k) => { const [cx, cz, mx, mz] = g, [cr, sy, y] = k, q = r - s + s * cr; return [[mx + cx * q, y + s * sy, mz + cz * q], [cx * cr, sy, cz * cr]]; };
  const put = (v, kind) => out.push(...place(v[0]), kind, ...place(v[1], true), place.lid ? 1 : 0);
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < ring.length; i++) {
    const g = ring[i], h = ring[(i + 1) % ring.length], a = point(g, rows[j]), b = point(h, rows[j]), c = point(g, rows[j + 1]), e = point(h, rows[j + 1]);
    for (const v of [a, b, c, c, b, e]) put(v, kinds[1]); }
  for (const [k, up] of [[0, -1], [rows.length - 1, 1]]) for (let i = 0; i < ring.length; i++) {
    const a = point(ring[i], rows[k])[0], b = point(ring[(i + 1) % ring.length], rows[k])[0];
    for (const v of [[0, a[1], 0], a, b]) put([v, [0, up, 0]], kinds[up < 0 ? 0 : 2]); }
}
function shapes() {
  const out = [], flat = v => v, lid = v => [v[0], v[2], v[1]]; lid.lid = true;
  // first the shadow, alone, so it can be drawn under everything
  const s = 2.1, y = -H - .05; for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]]) out.push(x * (W / 2 + s), y, z * (D / 2 + s), 4, 0, 1, 0, 0);
  plate(out, W, D, -H, 0, .11, .022, [0, 0, 1], flat);
  const up = (v, n) => n ? lid(v) : lid([v[0], v[1], v[2] + LH / 2]); up.lid = true;
  plate(out, LW, LH, -LT, 0, .10, .014, [0, 0, 2], up);
  plate(out, W * .80, .10, -.055, .012, .028, .02, [3, 3, 3], (v, n) => n ? v : [v[0], v[1], v[2] - D / 2 - .012]); // the hinge
  return new Float32Array(out);
}
// ---- the keyboard and trackpad, drawn once. Red: how light; green: letters; blue: how much it mirrors
function drawDeck() {
  const c = document.createElement('canvas'), k = 560; c.width = Math.round(W * k); c.height = Math.round(D * k);
  const x = c.getContext('2d'), X = u => (u + W / 2) * k, Z = v => (v + D / 2) * k, col = (r, g, b) => `rgb(${r * 255 | 0},${g * 255 | 0},${b * 255 | 0})`;
  const rr = (u, v, w, h, r, f) => { x.fillStyle = f; x.beginPath(); x.roundRect(X(u), Z(v), w * k, h * k, r * k); x.fill(); };
  x.fillStyle = col(.80, 0, 1); x.fillRect(0, 0, c.width, c.height);
  const L = -1.375, R = 1.375, T = -.885, gap = .028, u = (R - L + gap) / 14.5 - gap; // one key
  rr(L - .02, T - .02, R - L + .04, 1.085, .03, col(.035, 0, .25));
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) for (let j = 0; j < 58; j++) { x.fillStyle = col(.18, 0, .5); x.beginPath(); x.arc(X(s * (1.415 + i * .0125)), Z(-.88 + j * .0181), 1.9, 0, 7); x.fill(); } // speakers
  const rows = [['esc', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', ' '], [...'`1234567890-=', 'delete'], ['tab', ...'QWERTYUIOP[]\\'], ['caps lock', ...'ASDFGHJKL;\'', 'return'], ['shift', ...'ZXCVBNM,./', 'shift '], ['fn', 'control', 'option', 'command', '', 'command', 'option', '<', '^v', '>']];
  const wide = { esc: 1.5, delete: 1.5, tab: 1.5, 'caps lock': 1.75, return: 1.75, shift: 2.25, 'shift ': 2.25, command: 1.25, '': 5 };
  const h = (1.045 - 5 * gap) / 6;
  rows.forEach((row, j) => { let a = L; const total = row.reduce((s, t) => s + (wide[t] || 1), 0), fit = 14.5 / total;
    row.forEach(t => { const w = (wide[t] || 1) * fit * (u + gap) - gap, z = T + j * (h + gap);
      const key = (z, h) => { rr(a, z, w, h, .018, col(.012, 0, .1)); rr(a + .004, z + .003, w - .008, h - .010, .016, col(.085, 0, .22)); rr(a + .008, z + .009, w - .016, h - .020, .014, col(.060, 0, .16)); };
      if (t === '^v') { key(z, h / 2 - .006); key(z + h / 2 + .006, h / 2 - .006); } else if (t === '<' || t === '>') key(z + h / 2 + .006, h / 2 - .006); else key(z, h);
      x.fillStyle = col(.06, 1, .16); x.textAlign = 'center'; x.textBaseline = 'middle';
      if (t.trim().length === 1 && t !== '<' && t !== '>') { x.font = `500 ${.066 * k}px "Evervista Web",sans-serif`; x.fillText(t, X(a + w / 2), Z(z + h / 2)); }
      else if (t.length > 1 && t !== '^v') { x.font = `500 ${.032 * k}px "Evervista Web",sans-serif`; x.fillText(t.trim(), X(a + w / 2), Z(z + h * .74)); }
      a += w + gap; }); });
  rr(-.655, .275, 1.31, .765, .035, col(.60, 0, 1)); rr(-.650, .280, 1.30, .755, .032, col(.83, 0, 1));
  return c;
}
// ---- the menu bar on the laptop's screen. No Apple logo: the app's own sign stands on the right, as in the app.
function drawBar(clock) {
  const c = document.createElement('canvas'); c.width = 1536; c.height = 960; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 40); g.addColorStop(0, '#0b0c2666'); g.addColorStop(1, '#0b0c2633'); x.fillStyle = g; x.fillRect(0, 0, 1536, 34);
  x.fillStyle = '#fff'; x.textBaseline = 'middle'; let a = 26;
  ['Finder', 'File', 'Edit', 'View', 'Go', 'Window', 'Help'].forEach((t, i) => { x.font = `${i ? 400 : 600} 16.5px "Evervista Web",sans-serif`; x.fillText(t, a, 18); a += x.measureText(t).width + 21; });
  x.font = '400 16.5px "Evervista Web",sans-serif'; x.textAlign = 'right'; x.fillText(clock, 1512, 18);
  const b = 1512 - x.measureText(clock).width - 34; x.lineWidth = 1.7; x.strokeStyle = '#fff'; x.beginPath(); x.arc(b, 21, 9, Math.PI * .87, Math.PI * 2.13); x.closePath(); x.stroke(); x.beginPath(); x.arc(b, 24, 5.4, Math.PI, 0); x.fill();
  return c;
}

// The laptop, as large as it can be in a box and in the middle of it: where the middle of its screen is, and how wide the screen is
function fit(box, yaw, pitch) {
  const y = yaw * RAD, x = pitch * RAD, cy = Math.cos(y), sy = Math.sin(y), cx = Math.cos(x), sx = Math.sin(x), O = OPEN * RAD, m = SB + SH / 2, mid = [0, .02 + m * Math.sin(O), -D / 2 + m * Math.cos(O)], all = [];
  for (const s of [-1, 1]) { for (const z of [-D / 2, D / 2]) for (const h of [-H, 0]) all.push([s * W / 2, h, z]); for (const d of [0, LH]) all.push([s * LW / 2, .02 + d * Math.sin(O), -D / 2 + d * Math.cos(O)]); }
  let l = 1e9, r = -1e9, t = 1e9, b = -1e9;
  for (const p of all) { const [a, c, d] = p.map((v, i) => v - mid[i]), X = cy * a + sy * d, Y = sx * sy * a + cx * c - sx * cy * d, Z = -cx * sy * a + sx * c + cx * cy * d, k = 1 / (1 - Z / (FAR * SW)) / SW; l = Math.min(l, X * k); r = Math.max(r, X * k); t = Math.min(t, -Y * k); b = Math.max(b, -Y * k); }
  const w = Math.min(box.width / (r - l), box.height / (b - t)); return { x: box.left + box.width / 2 - w * (l + r) / 2, y: box.top + box.height / 2 - w * (t + b) / 2, w, yaw, pitch };
}

return Object.assign(function make(canvas, { clear = false } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: clear, antialias: true, depth: true, powerPreference: 'default', preserveDrawingBuffer: clear });
  if (!gl) return null;
  const program = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); } gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error([...gl.getAttachedShaders(p)].map(h => gl.getShaderInfoLog(h)).join('\n') || 'link');
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const body = program(VS, FS), back = program(VQ, BACK), full = program(VQ, FULL); let card = null, halo = null;
  const data = shapes(), count = data.length / 8, vao = gl.createVertexArray();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, 16 * i); }
  const shape = (points, ...programs) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    for (const q of programs) { const l = gl.getAttribLocation(q.p, 'P'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); } return v; };
  const quads = shape([-1, -1, 3, -1, -1, 3], back, full); let cards = null;
  const fine = gl.getExtension('EXT_texture_filter_anisotropic');
  // a picture as a texture; copies: smaller ones too, for the blur and for a laptop seen small
  function picture(source, copies) { // its first row is the top one: see pic() and soft()
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    t.copies = !!copies; if (copies) { gl.generateMipmap(gl.TEXTURE_2D); if (fine) gl.texParameteri(gl.TEXTURE_2D, fine.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, copies ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); return t;
  }
  const deck = picture(drawDeck(), true); let ui = picture(drawBar(''), true), said = '';
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);
  // looks: { mix: [[picture, how much], …], sun: { sheet, spots, count, at, much } or nothing, film: { tex, part, much } or nothing }
  const none = new Float32Array(8);
  const bind = (u, looks) => { const m = looks.mix, s = looks.sun, f = looks.film; [...'ABCE'].forEach((k, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, (m[i] || m[0])[0]); if (u[k]) gl.uniform1i(u[k], i); }); gl.uniform4f(u.mixes, ...[0, 1, 2, 3].map(i => m[i] ? m[i][1] : 0));
    gl.uniform1i(u.Film, 8); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, f ? f.tex : m[0][0]); gl.uniform1f(u.moves, f ? f.much : 0); if (f) gl.uniform4f(u.part, ...f.part);
    gl.uniform1i(u.Sun, 6); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, s ? s.sheet : m[0][0]); gl.uniform2f(u.sun, s ? s.at : 0, s ? s.much : 0);
    if (s) { const at = none.slice(); s.spots.forEach((p, i) => at.set(p, i * 4)); gl.uniform4fv(u['spot[0]'], at); gl.uniform3f(u.cell, 6, Math.ceil(s.count / 6), s.spots[0][3] / s.spots.reduce((a, p) => a + p[3], 0)); } };
  let wide = 1, tall = 1, dpr = 1;
  return {
    gl, picture,
    film(t, video) { gl.activeTexture(gl.TEXTURE7); if (t) gl.bindTexture(gl.TEXTURE_2D, t); else { t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video); return t; },
    drop: t => gl.deleteTexture(t),
    size(w, h, d) { wide = w; tall = h; dpr = d; const a = Math.round(w * d), b = Math.round(h * d); if (canvas.width !== a || canvas.height !== b) { canvas.width = a; canvas.height = b; } },
    clock(text) { if (text === said) return; said = text; gl.deleteTexture(ui); ui = picture(drawBar(text), true); },
    clear(c = [0, 0, 0, 0]) { gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(...c); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); },
    back(soft, map, dim = 0, there = 1) { gl.bindVertexArray(quads); gl.useProgram(back.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, soft); gl.uniform1i(back.u.soft_, 0); gl.uniform4f(back.u.map, map[0] / dpr, map[1] / dpr, map[2], map[3]); gl.uniform1f(back.u.dim, dim); gl.uniform1f(back.u.there, there); gl.uniform2f(back.u.size, canvas.width, canvas.height); gl.drawArrays(gl.TRIANGLES, 0, 3); },
    // pose: x, y, w in points, yaw, pitch, open in degrees, glow, bar 0…1; ratio: how much of the pictures' width the laptop's screen shows
    laptop(screen, pose, ratio) {
      const dark = pose.dark || 0; if (dark > .003) { // the glow around the screen at night
        halo ||= program(VQ, HALO); gl.bindVertexArray(quads); gl.useProgram(halo.p); bind(halo.u, screen); gl.uniform4f(halo.u.hole, pose.x * dpr, (tall - pose.y) * dpr, pose.w / 2 * dpr * Math.cos(pose.yaw * RAD), pose.w / 3.2 * dpr); gl.uniform1f(halo.u.dark, dark * pose.glow); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      const u = body.u, y = pose.yaw * RAD, x = pose.pitch * RAD, o = pose.open * RAD, cy = Math.cos(y), sy = Math.sin(y), cx = Math.cos(x), sx = Math.sin(x), m = SB + SH / 2, O = OPEN * RAD;
      gl.useProgram(body.p); bind(u, screen);
      gl.uniformMatrix3fv(u.R, false, [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy]);
      gl.uniform3f(u.pose, pose.x, pose.y, pose.w); gl.uniform2f(u.page, wide, tall); gl.uniform2f(u.lid, Math.cos(o), Math.sin(o)); gl.uniform3f(u.mid, 0, .02 + m * Math.sin(O), -D / 2 + m * Math.cos(O)); gl.uniform1f(u.K, FAR * SW);
      gl.uniform1f(u.ratio, ratio); gl.uniform1f(u.bar, pose.bar); gl.uniform1f(u.glow, pose.glow); gl.uniform1f(u.dark, dark);
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, deck); gl.uniform1i(u.deck, 4); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, ui); gl.uniform1i(u.ui, 5);
      gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.drawArrays(gl.TRIANGLES, 6, count - 6); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    },
    // the pictures on the page itself, seen through a hole with round corners; map: which part of them fills the page
    page(looks, map, hole) { gl.bindVertexArray(quads); gl.useProgram(full.p); bind(full.u, looks); gl.uniform4f(full.u.map, map[0] / dpr, map[1] / dpr, map[2], map[3]); gl.uniform4f(full.u.hole, hole.x * dpr, (tall - hole.y) * dpr, hole.w / 2 * dpr, hole.h / 2 * dpr); gl.uniform1f(full.u.round_, hole.round * dpr); gl.uniform1f(full.u.there, hole.there); gl.drawArrays(gl.TRIANGLES, 0, 3); },
    // a card: x, y (its middle), w, h in points, yaw in degrees, round, light, there; shows: the part of the pictures on it, as left, top, width, height
    card(looks, c, shows) { card ||= program(VC, CARD); cards ||= shape([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1], card); gl.bindVertexArray(cards); gl.useProgram(card.p); const u = card.u; bind(u, looks);
      gl.uniform4f(u.at, c.x, tall - c.y, c.w / 2, c.h / 2); gl.uniform2f(u.page, wide, tall); gl.uniform2f(u.turn, Math.cos(c.yaw * RAD), Math.sin(c.yaw * RAD)); gl.uniform3f(u.look, c.round, c.light, c.there);
      gl.uniform4f(u.map, shows[2] / c.w, shows[3] / c.h, shows[0] + shows[2] / 2, 1 - shows[1] - shows[3] / 2); gl.drawArrays(gl.TRIANGLES, 0, 6); },
    copies(t) { if (t.copies) return; t.copies = true; gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); if (fine) gl.texParameteri(gl.TEXTURE_2D, fine.TEXTURE_MAX_ANISOTROPY_EXT, 8); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); },
    program, shape, get dpr() { return dpr; }, get wide() { return wide; }, get tall() { return tall; },
  };
}, { fit });
})();
