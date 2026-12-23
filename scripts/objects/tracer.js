// A small path tracer for distance fields. Runs inside the page that render.mjs opens.
const VERTEX = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const fragment = (scene) => `#version 300 es
precision highp float; precision highp int;
uniform vec2 uRes; uniform int uFrame; uniform int uPass; uniform vec3 uField; uniform vec3 uCam; uniform vec3 uLook; uniform float uFov; uniform float uRough; uniform int uAlone;
uniform sampler2D uPrev; out vec4 frag;
#define PI 3.14159265
uint seed;
uint pcg(){ seed = seed*747796405u + 2891336453u; uint w = ((seed>>((seed>>28u)+4u))^seed)*277803737u; return (w>>22u)^w; }
float rnd(){ return float(pcg())/4294967295.; }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float sphere(vec3 p,float r){ return length(p)-r; }
float ellipsoid(vec3 p,vec3 r){ float k0=length(p/r), k1=length(p/(r*r)); return k0*(k0-1.)/k1; }
float box(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float capsule(vec3 p,vec3 a,vec3 b,float r){ vec3 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }
float cone(vec3 p,vec3 a,vec3 b,float r1,float r2){ // a rounded cone between two balls
  vec3 ba=b-a; float l2=dot(ba,ba), rr=r1-r2, a2=l2-rr*rr, il2=1./l2; vec3 pa=p-a; float y=dot(pa,ba), z=y-l2; vec3 xv=pa*l2-ba*y; float x2=dot(xv,xv), y2=y*y*l2, z2=z*z*l2, k=sign(rr)*rr*rr*x2;
  if(sign(z)*a2*z2>k) return sqrt(x2+z2)*il2-r2; if(sign(y)*a2*y2<k) return sqrt(x2+y2)*il2-r1; return (sqrt(x2*a2*il2)+y*rr)*il2-r1; }
float cyl(vec3 p,float r,float h,float e){ vec2 d=vec2(length(p.xz)-r+e, abs(p.y)-h+e); return min(max(d.x,d.y),0.)+length(max(d,0.))-e; }
float torus(vec3 p,float R,float r){ return length(vec2(length(p.xz)-R,p.y))-r; }
float arc(vec3 p,float R,float r,float half_){ // torus in the xy plane, open below, half_ = half opening from the top
  float a=atan(p.x,p.y); a=clamp(a,-half_,half_); vec3 q=vec3(sin(a)*R,cos(a)*R,0.); return length(p-q)-r; }
float slab(float d,float z,float h,float e){ vec2 w=vec2(d+e,abs(z)-h+e); return min(max(w.x,w.y),0.)+length(max(w,0.))-e; }
float rect2(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float tube(vec3 p,float R,float r,float h){ return max(max(length(p.xz)-R,r-length(p.xz)),abs(p.y)-h); }
float seg2(vec2 p,vec2 a,vec2 b){ vec2 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }
struct Hit { float d; int m; };
void add(inout Hit h,float d,int m){ if(d<h.d){ h.d=d; h.m=m; } }
${scene.shape}
// 0 = backdrop. The floor curves up into the wall, like a photographer's paper sweep.
float sweep(vec3 p){ float R=3.4; vec2 q=vec2(p.y, p.z+4.6); if(q.x<R&&q.y<R) return R-length(vec2(R)-q); return min(q.x,q.y); }
Hit map(vec3 p){ Hit h=Hit(sweep(p),0); if(uAlone==1) return h; float b=length(p-vec3(0.,1.05,0.))-2.4; if(b>.6){ if(b<h.d){ h.d=b; h.m=-1; } return h; } object(p,h); return h; }
float mapd(vec3 p){ return map(p).d; }
vec3 normal(vec3 p){ vec3 n=vec3(0.); for(int i=min(uFrame,0);i<4;i++){ vec3 e=.5773*(2.*vec3((((i+3)>>1)&1),((i>>1)&1),(i&1))-1.); n+=e*mapd(p+e*.0009); } return normalize(n); } // a loop, so the compiler keeps one copy of the scene
bool march(vec3 o,vec3 d,float far,out float t,out int m){ t=.002; m=0; for(int i=0;i<220;i++){ Hit h=map(o+d*t); if(h.d<.0004*(1.+t*.25)){ m=h.m; if(m>=0) return true; } t+=max(h.d*.86,.0004); if(t>far) return false; } return false; }
bool shadow(vec3 o,vec3 d,float far){ float t=.006; for(int i=0;i<120;i++){ float h=mapd(o+d*t); if(h<.0005) return true; t+=max(h*.9,.002); if(t>far) return false; } return false; }
vec3 cosine(vec3 n){ float a=2.*PI*rnd(), z=2.*rnd()-1., r=sqrt(max(0.,1.-z*z)); return normalize(n+vec3(r*cos(a),r*sin(a),z)*.999); }
const vec3 KEY=vec3(-3.6,5.4,3.4), RIM=vec3(4.4,3.8,-1.6);
vec3 square(vec3 c,float s,vec3 to){ vec3 n=normalize(to-c), u=normalize(cross(n,vec3(0.,1.,.01))), v=cross(u,n); return c+(u*(rnd()*2.-1.)+v*(rnd()*2.-1.))*s; }
vec3 lamp(vec3 p,vec3 n,vec3 c,float s,vec3 power){ vec3 l=square(c,s,vec3(0.,.9,0.)), v=l-p; float d2=dot(v,v), d=sqrt(d2); v/=d; float nl=dot(n,v), ll=dot(normalize(vec3(0.,.9,0.)-c),-v); if(nl<=0.||ll<=0.) return vec3(0.); if(shadow(p+n*.003,v,d-.05)) return vec3(0.); return power*nl*ll*4.*s*s/(d2*PI); }
vec3 boxes(vec3 d){ // the softboxes, as reflections see them
  float top=smoothstep(.62,.92,d.y), side=smoothstep(.76,.90,dot(d,normalize(KEY)))*2.7, rim=smoothstep(.86,.95,dot(d,normalize(RIM)))*2.2;
  return vec3(top*.8)+vec3(1.,.97,.93)*side+vec3(.95,.97,1.)*rim; }
void material(int m,vec3 p,out vec3 c,out float gloss,out float metal){ gloss=0.; metal=0.;
  if(m==0){ c=uPass==3?vec3(.6):uField; return; }
  if(uPass==0){ c=vec3(.83,.82,.80); gloss=.16; return; }
  paint(m,p,c,gloss,metal); }
vec3 lights(vec3 p,vec3 n){ return lamp(p,n,KEY,1.5,vec3(15.5,15.1,14.6))+lamp(p,n,RIM,1.1,vec3(8.4,8.6,9.)); }
vec3 surface(vec3 p,vec3 d,int m){ vec3 L=vec3(0.), T=vec3(1.);
  for(int b=min(uFrame,0);b<5;b++){ vec3 n=normal(p); if(dot(n,d)>0.) n=-n; vec3 c; float g,k; material(m,p,c,g,k); bool shine=false; vec3 r=vec3(0.);
    if(b==0){ float f=mix(.04,1.,k), fr=min((f+(1.-f)*pow(1.-max(0.,-dot(d,n)),5.))*(k>0.?1.:g),.92);
      if(fr>.003){ float pick=k>0.?.8:clamp(fr*2.5,.3,.6); r=reflect(d,n); r=normalize(mix(r,cosine(n),k>0.?.20:.06+uRough)); shine=rnd()<pick;
        if(shine){ if(dot(r,n)<=0.) return L; T*=fr/pick*(k>0.?c:vec3(1.)); } else T*=(k>0.?.18:1.-fr)/(1.-pick); } }
    if(!shine){ if(b>0&&k>0.) T*=.7; T*=c; L+=T*lights(p,n); if(b>1){ float q=max(T.r,max(T.g,T.b)); if(rnd()>q) return L; T/=q; } r=cosine(n); }
    vec3 o=p+n*.003; float t; int m2; bool hit=march(o,r,26.,t,m2);
    if(shine&&(!hit||m2==0)) L+=T*boxes(r);
    if(!hit){ L+=T*(shine?vec3(.40)*(.6+.5*r.y):vec3(.62,.63,.66)*(.35+.65*max(0.,r.y))); return L; }
    p=o+r*t; d=r; m=m2; }
  return L; }
void main(){ ivec2 px=ivec2(gl_FragCoord.xy); seed=uint(px.x)*1973u+uint(px.y)*9277u+uint(uFrame)*26699u|1u; pcg(); pcg();
  vec2 j=vec2(rnd(),rnd())-.5; vec2 uv=(gl_FragCoord.xy+j-.5*uRes)/uRes.y*2.;
  vec3 f=normalize(uLook-uCam), r=normalize(cross(f,vec3(0.,1.,0.))), u=cross(r,f); vec3 d=normalize(f+uFov*(uv.x*r+uv.y*u));
  vec4 prev=texelFetch(uPrev,px,0); vec4 now;
  if(uPass==2){ float t; int m; bool h=march(uCam,d,26.,t,m); float on=h&&m>0?1.:0.; float y=(uCam+d*t).y; now=vec4(on*y,on,0.,1.); }
  else if(uPass>3){ float t; int m; bool h=march(uCam,d,26.,t,m); now=vec4(0.); if(h&&m>0){ vec3 p=uCam+d*t, c; float g,k; if(uPass==4) c=normal(p)*.5+.5; else material(m,p,c,g,k); now=vec4(c,1.); } }
  else { float t; int m; bool h=march(uCam,d,26.,t,m); bool on=h&&m>0; bool want=uPass==3?(h&&!on):on;
    if(want){ vec3 c=min(surface(uCam+d*t,d,m),vec3(12.)); if(any(isnan(c))) c=vec3(0.); now=vec4(c,1.); } else now=vec4(0.); }
  frag=prev+now; }`;

const SHOW = `#version 300 es
precision highp float; uniform sampler2D uPrev; out vec4 frag;
vec3 curve(vec3 x){ x*=1.02; return clamp((x*(2.36*x+.05))/(x*(2.32*x+.62)+.13),0.,1.); }
vec3 srgb(vec3 c){ return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
uniform float uCount; uniform int uRaw; void main(){ vec4 s=texelFetch(uPrev,ivec2(gl_FragCoord.xy),0); if(s.a<=0.){ frag=vec4(0.); return; } vec3 c=s.rgb/s.a; if(uRaw==1){ frag=vec4(c,s.a/uCount); return; } float m=max(c.r,max(c.g,c.b)); vec3 k=mix(curve(c),c*(curve(vec3(m)).r/max(m,1e-4)),.72); frag=vec4(srgb(k),clamp(s.a/uCount,0.,1.)); }`;

let gl;
const canvas = () => document.querySelector('canvas');
function context() {
  if (gl) return gl;
  gl = canvas().getContext('webgl2', { preserveDrawingBuffer: true, powerPreference: 'high-performance', alpha: true, premultipliedAlpha: false });
  gl.getExtension('EXT_color_buffer_float');
  return gl;
}
window.gpuName = () => { const g = context(); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; };

function program(fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.split('\n').map((l, i) => `${i + 1}: ${l}`).slice(30, 90).join('\n'));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return p;
}
const linear = (hex) => [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const rgb = (hex) => `vec3(${linear(hex).map((v) => v.toFixed(5)).join(',')})`;

// Turns height into "share of the visible object below this point", so painting up to 0.25 colours exactly a quarter of it.
function levelMap(raw, w, h) {
  const bins = new Float64Array(8192), top = 3; let total = 0;
  const y = (i) => raw[i] / raw[i + 1];
  for (let i = 0; i < raw.length; i += 4) if (raw[i + 1] > 0) { const c = raw[i + 1] / raw[i + 3]; bins[Math.min(8191, Math.max(0, Math.floor((y(i) / top) * 8192)))] += c; total += c; }
  for (let i = 1; i < bins.length; i++) bins[i] += bins[i - 1];
  const flat = document.createElement('canvas'); Object.assign(flat, { width: w, height: h });
  const c2 = flat.getContext('2d'), img = c2.createImageData(w, h);
  for (let r = 0; r < h; r++) for (let x = 0; x < w; x++) {
    const i = ((h - 1 - r) * w + x) * 4, o = (r * w + x) * 4;
    if (raw[i + 1] > 0) { img.data[o] = Math.round((bins[Math.min(8191, Math.max(0, Math.floor((y(i) / top) * 8192)))] / total) * 255); img.data[o + 1] = Math.round((raw[i + 1] / raw[i + 3]) * 255); }
    img.data[o + 3] = 255;
  }
  c2.putImageData(img, 0, 0);
  return flat.toDataURL('image/png');
}

// How much darker the paper gets because the object is there. Saved as black with that much opacity, so any paper colour works.
function shadeMap(lit, bare, count, w, h) {
  const flat = document.createElement('canvas'); Object.assign(flat, { width: w, height: h });
  const c2 = flat.getContext('2d'), img = c2.createImageData(w, h);
  for (let r = 0; r < h; r++) for (let x = 0; x < w; x++) {
    const i = ((h - 1 - r) * w + x) * 4, o = (r * w + x) * 4; let dark = 0;
    if (lit[i + 3] > count * 0.02) dark = 1 - lit[i + 1] / lit[i + 3] / Math.max(1e-4, bare[i + 1] / bare[i + 3]);
    img.data[o] = Math.round(Math.max(0, Math.min(1, dark)) * 255); img.data[o + 1] = lit[i + 3] > count * 0.02 ? 255 : 0; img.data[o + 3] = 255;
  }
  c2.putImageData(img, 0, 0);
  return flat.toDataURL('image/png');
}

window.trace = async ({ shape, paint, field, camera = {}, size, samples, aspect = 1, passes = ['blank', 'painted', 'level', 'shade', 'normal', 'colour'] }) => {
  context();
  const w = Math.round(size * aspect), h = size;
  Object.assign(canvas(), { width: w, height: h });
  const scene = { shape: `${shape.replace(/#([0-9a-fA-F]{6})/g, (hex) => rgb(hex))}\n${paint.replace(/#([0-9a-fA-F]{6})/g, (hex) => rgb(hex))}` };
  const draw = program(fragment(scene)), show = program(SHOW);
  const buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const targets = [0, 1].map(() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f }; });
  const set = (p) => { gl.useProgram(p); const a = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); return (n) => gl.getUniformLocation(p, n); };
  const { from = [0, 1.75, 9.2], look = [0, 0.97, 0], fov = 0.166, rough = 0 } = camera;
  const images = {};
  const accumulate = async (pass, count, alone = 0) => {
    for (const { f } of targets) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    const u = set(draw); gl.viewport(0, 0, w, h);
    gl.uniform2f(u('uRes'), w, h); gl.uniform1i(u('uPass'), pass); gl.uniform1i(u('uAlone'), alone); gl.uniform3fv(u('uField'), linear(field)); gl.uniform3fv(u('uCam'), from); gl.uniform3fv(u('uLook'), look); gl.uniform1f(u('uFov'), fov); gl.uniform1f(u('uRough'), rough); gl.uniform1i(u('uPrev'), 0);
    const tile = 300; let at = 0;
    gl.enable(gl.SCISSOR_TEST);
    for (let i = 0; i < count; i++) {
      gl.uniform1i(u('uFrame'), i); gl.bindFramebuffer(gl.FRAMEBUFFER, targets[1 - at].f); gl.bindTexture(gl.TEXTURE_2D, targets[at].t);
      // Small tiles with a pause between them, so the desktop never stalls behind a long draw.
      for (let y = 0; y < h; y += tile) for (let x = 0; x < w; x += tile) { gl.scissor(x, y, tile, tile); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      at = 1 - at;
      if (i % 4 === 3) { gl.finish(); await new Promise((r) => setTimeout(r, 2)); }
    }
    gl.disable(gl.SCISSOR_TEST);
    return targets[at];
  };
  const read = (target) => { gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); const raw = new Float32Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, raw); return raw; };
  for (const name of passes) {
    if (name === 'level') { images.level = levelMap(read(await accumulate(2, 24)), w, h); continue; }
    if (name === 'shade') { const lit = read(await accumulate(3, samples)); images.shade = shadeMap(lit, read(await accumulate(3, Math.ceil(samples / 2), 1)), samples, w, h); continue; }
    const pass = { blank: 0, painted: 1, normal: 4, colour: 5 }[name], count = pass > 3 ? 16 : samples, target = await accumulate(pass, count);
    const v = set(show); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindTexture(gl.TEXTURE_2D, target.t); gl.uniform1i(v('uPrev'), 0); gl.uniform1f(v('uCount'), count); gl.uniform1i(v('uRaw'), pass > 3 ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
    images[name] = canvas().toDataURL('image/png');
  }
  for (const { t, f } of targets) { gl.deleteTexture(t); gl.deleteFramebuffer(f); }
  gl.deleteProgram(draw); gl.deleteProgram(show); gl.deleteBuffer(buffer);
  return images;
};
