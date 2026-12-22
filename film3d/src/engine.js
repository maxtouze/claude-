// Moteur de rendu : three.js + lumière douce par accumulation, profondeur de champ, halo, étalonnage.
import * as THREE from "three";
export { THREE };
const Q = new URLSearchParams(location.search);
export const FPS = 24;
export const W = +(Q.get("w") || 720), H = Math.round((W * 16) / 9);
export const PASSES = +(Q.get("n") || 6);

// ---------- maths ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const prog = (t, a, d = 1) => clamp((t - a) / d);
export const E = {
  io: (x) => x * x * (3 - 2 * x),
  io5: (x) => x * x * x * (x * (x * 6 - 15) + 10),
  out: (x) => 1 - Math.pow(1 - x, 3),
  out5: (x) => 1 - Math.pow(1 - x, 5),
  in: (x) => x * x * x,
  in2: (x) => x * x,
  back: (x) => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); },
  bounce: (x) => { const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375; return n * (x -= 2.625 / d) * x + 0.984375; },
};
// interpolation par clés : key(t, [[t0,v0],[t1,v1,ease]...]) ; v = nombre ou tableau
export function key(t, ks) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) {
    const [t0, a] = ks[i - 1], [t1, b, e] = ks[i]; const k = (e || E.io)((t - t0) / (t1 - t0));
    return Array.isArray(a) ? a.map((v, j) => lerp(v, b[j], k)) : lerp(a, b, k);
  }
  return ks[ks.length - 1][1];
}
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
export const wob = (t, s = 0) => Math.sin(t * 1.7 + s) * 0.5 + Math.sin(t * 2.9 + s * 2.3) * 0.3 + Math.sin(t * 4.7 + s * 5.1) * 0.2;
// secousse de caméra qui s'amortit à partir de t0
export const shake = (t, t0, a = 0.2, d = 0.8) => t < t0 || t > t0 + d ? [0, 0, 0] : [1, 2, 3].map((i) => Math.sin(t * (47 + i * 9) + i * 4) * a * Math.pow(1 - (t - t0) / d, 2));

// ---------- renderer ----------
export const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
const HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
const rtScene = new THREE.WebGLRenderTarget(W, H, { ...HF, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
const rtAcc = new THREE.WebGLRenderTarget(W, H, { ...HF, depthBuffer: false });
const rtDof = new THREE.WebGLRenderTarget(W, H, { ...HF, depthBuffer: false });
const bw = W >> 2, bh = H >> 2;
const rtB1 = new THREE.WebGLRenderTarget(bw, bh, { ...HF, depthBuffer: false });
const rtB2 = new THREE.WebGLRenderTarget(bw, bh, { ...HF, depthBuffer: false });

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
quad.frustumCulled = false;
const qs = new THREE.Scene(); qs.add(quad);
const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const VS = "varying vec2 uv_; void main(){ uv_=uv; gl_Position=vec4(position.xy,0.,1.); }";
const mk = (fs, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: "varying vec2 uv_;\n" + fs, uniforms: u, depthTest: false, depthWrite: false, ...o });
const mAdd = mk("uniform sampler2D a; uniform float k; void main(){ gl_FragColor=vec4(min(texture2D(a,uv_).rgb,vec3(24.))*k,1.); }", { a: { value: rtScene.texture }, k: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
const mDof = mk(`
uniform sampler2D a,d; uniform vec2 px; uniform float near,far,focus,scale,maxR;
float lin(float z){ return near*far/(far-z*(far-near)); }
float coc(float z){ return clamp(abs(1./focus-1./z)*scale,0.,maxR); }
void main(){
  float z=lin(texture2D(d,uv_).r), c=coc(z); vec3 col=texture2D(a,uv_).rgb; float tot=1.;
  float r=.9, ang=0.;
  for(int i=0;i<44;i++){
    ang+=2.39996; r+=1.15/r*(maxR*maxR/44.)*.5*.87; vec2 u=uv_+vec2(cos(ang),sin(ang))*px*r;
    float sz=lin(texture2D(d,u).r), sc=coc(sz); vec3 s=texture2D(a,u).rgb;
    if(sz>z) sc=clamp(sc,0.,c*2.);
    float m=smoothstep(r-1.,r+1.,sc); col+=mix(col/tot,s,m); tot+=1.;
  }
  gl_FragColor=vec4(col/tot,1.); }`, { a: { value: rtAcc.texture }, d: { value: rtScene.depthTexture }, px: { value: new THREE.Vector2(1 / W, 1 / H) }, near: { value: 0.1 }, far: { value: 100 }, focus: { value: 5 }, scale: { value: 10 }, maxR: { value: (14 * W) / 720 } });
const mBright = mk("uniform sampler2D a; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int x=-1;x<2;x+=2)for(int y=-1;y<2;y+=2)c+=min(texture2D(a,uv_+vec2(x,y)*px).rgb,vec3(8.)); c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.75,1.8,l),1.); }", { a: { value: null }, px: { value: new THREE.Vector2(1 / W, 1 / H) } });
const mBlur = mk("uniform sampler2D a; uniform vec2 dir; void main(){ vec3 c=vec3(0.); float w=0.; for(int i=-8;i<9;i++){ float k=exp(-float(i*i)/26.); c+=texture2D(a,uv_+dir*float(i)*1.5).rgb*k; w+=k; } gl_FragColor=vec4(c/w,1.); }", { a: { value: null }, dir: { value: new THREE.Vector2() } });
const mOut = mk(`
uniform sampler2D a,b; uniform float bloom,exposure,seed,vig,sat,fade,white; uniform vec3 lift,gain;
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)+seed); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
  vec2 c=uv_-.5; float r=dot(c,c);
  vec3 col=vec3(texture2D(a,uv_-c*r*.006).r,texture2D(a,uv_).g,texture2D(a,uv_+c*r*.006).b);
  col+=texture2D(b,uv_).rgb*bloom; col*=exposure*gain; col=aces(col);
  float l=dot(col,vec3(.2126,.7152,.0722)); col=mix(vec3(l),col,sat); col+=lift*(1.-l)*(1.-l);
  col*=1.-vig*smoothstep(.12,.62,r*1.5); col=mix(col,vec3(1.),white); col*=fade;
  col=pow(max(col,0.),vec3(1./2.2)); col+=(h(gl_FragCoord.xy)-.5)*.022; gl_FragColor=vec4(col,1.); }`,
  { a: { value: null }, b: { value: rtB1.texture }, bloom: { value: 0.5 }, exposure: { value: 1 }, seed: { value: 0 }, vig: { value: 0.55 }, sat: { value: 1.08 }, fade: { value: 1 }, white: { value: 0 }, lift: { value: new THREE.Color(0.004, 0.008, 0.014) }, gain: { value: new THREE.Color(1, 1, 1) } });
const blit = (m, rt) => { quad.material = m; renderer.setRenderTarget(rt); renderer.render(qs, qc); };

// ---------- plateau : une scène, sa caméra, ses lumières ----------
const pmrem = new THREE.PMREMGenerator(renderer);
// environnement de studio : boîtes à lumière, pour les reflets sur le plastique
function makeEnv({ top = 0xffffff, side = 0xffd9b0, fill = 0x6080a0, ground = 0x1a1510, k = 1 }) {
  const s = new THREE.Scene();
  const bx = (c, i, w, h, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i * k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color(fill).multiplyScalar(0.5 * k) }, b: { value: new THREE.Color(ground).multiplyScalar(0.6 * k) } }, vertexShader: "varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "varying vec3 p; uniform vec3 a,b; void main(){ gl_FragColor=vec4(mix(b,a,smoothstep(-6.,12.,p.y)),1.); }" }));
  s.add(dome);
  bx(top, 7, 8, 5, [2, 12, 2]); bx(side, 5, 3, 9, [12, 4, 4]); bx(fill, 5, 2.5, 9, [-12, 4, -3]); bx(top, 2.5, 6, 2, [0, 5, 14]);
  const t = pmrem.fromScene(s, 0.02).texture; return t;
}
const hemi = []; // directions de ciel, fixes d'une image à l'autre (pas de scintillement)
for (let i = 0; i < PASSES; i++) { const a = i * 2.39996 + 0.4, u = 0.25 + (0.7 * (i + 0.5)) / PASSES; hemi.push([Math.cos(a) * Math.sqrt(1 - u * u), u, Math.sin(a) * Math.sqrt(1 - u * u)]); }

export class Stage {
  constructor(o = {}) {
    const s = (this.scene = new THREE.Scene());
    this.cam = new THREE.PerspectiveCamera(o.fov || 35, W / H, 0.1, o.far || 120);
    this.focus = 5; this.aperture = 1; this.grade = { exposure: 1, bloom: 0.5, vig: 0.55, sat: 1.08, fade: 1, white: 0, lift: [0.004, 0.008, 0.014], gain: [1, 1, 1], ...(o.grade || {}) };
    s.background = new THREE.Color(o.bg ?? 0x0b0d10);
    if (o.fog) s.fog = new THREE.FogExp2(o.fogColor ?? o.bg ?? 0x0b0d10, o.fog);
    s.environment = makeEnv(o.env || {}); s.environmentIntensity = o.envI ?? 0.45;
    // lumière principale (source étendue) + ciel (occlusion ambiante), toutes deux avec ombres
    const kd = { color: 0xffe2bf, i: 3.2, pos: [5, 9, 6], size: 1.2, target: [0, 0, 0], ...(o.key || {}) };
    this.kd = kd;
    const K = (this.key = kd.spot ? new THREE.SpotLight(kd.color, kd.i, 0, kd.spot, kd.penumbra ?? 0.5, 0) : new THREE.DirectionalLight(kd.color, kd.i));
    K.castShadow = true; K.shadow.mapSize.set(kd.map || 1536, kd.map || 1536); K.shadow.bias = -0.0006; K.shadow.normalBias = 0.025;
    this.area = o.area || 9;
    if (!kd.spot) { Object.assign(K.shadow.camera, { left: -this.area, right: this.area, top: this.area, bottom: -this.area, near: 0.5, far: 70 }); } else Object.assign(K.shadow.camera, { near: 0.5, far: 60 });
    s.add(K, K.target);
    const sk = { color: 0x8fb0d8, i: 1.1, ...(o.sky || {}) }; this.sk = sk;
    const S = (this.skyL = new THREE.DirectionalLight(sk.color, sk.i));
    S.castShadow = true; S.shadow.mapSize.set(1024, 1024); S.shadow.bias = -0.0008; S.shadow.normalBias = 0.05;
    Object.assign(S.shadow.camera, { left: -this.area, right: this.area, top: this.area, bottom: -this.area, near: 0.5, far: 70 });
    s.add(S, S.target);
    this.center = new THREE.Vector3(...(o.center || [0, 0, 0]));
  }
  add(...x) { this.scene.add(...x); return x[0]; }
  look(pos, at, o = {}) {
    this.cam.position.set(...pos); this.cam.up.set(Math.sin(o.roll || 0), Math.cos(o.roll || 0), 0); this.cam.lookAt(...at);
    if (o.fov) this.cam.fov = o.fov;
    this.focus = o.focus ?? this.cam.position.distanceTo(new THREE.Vector3(...(o.on || at)));
    this.aperture = o.ap ?? 1;
  }
  point(color, i, pos, dist = 0, decay = 2) { const l = new THREE.PointLight(color, i, dist, decay); l.position.set(...pos); this.scene.add(l); return l; }
}
export function renderStage(st, update, t, n = PASSES, shutter = 0.5 / FPS) {
  const { cam, key: K, kd, skyL, center } = st;
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n - 0.5;
    if (i === 0 || shutter > 0) update(t + f * shutter);
    cam.updateProjectionMatrix();
    const hx = ((i * 0.618034) % 1) - 0.5, hy = ((i * 0.754878) % 1) - 0.5;
    cam.projectionMatrix.elements[8] += (hx * 2) / W; cam.projectionMatrix.elements[9] += (hy * 2) / H;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const a = i * 2.39996, r = kd.size * Math.sqrt((i + 0.5) / n);
    K.position.set(kd.pos[0] + Math.cos(a) * r, kd.pos[1] + Math.sin(a * 1.3) * r * 0.6, kd.pos[2] + Math.sin(a) * r);
    K.target.position.set(...kd.target);
    const h = hemi[Math.floor((i * hemi.length) / n) % hemi.length];
    skyL.target.position.copy(center); skyL.position.set(center.x + h[0] * (st.skyD || 30), center.y + h[1] * (st.skyD || 30), center.z + h[2] * (st.skyD || 30));
    renderer.setRenderTarget(rtScene); renderer.clear(); renderer.render(st.scene, cam);
    mAdd.uniforms.k.value = 1 / n;
    renderer.autoClear = false; if (i === 0) { renderer.setRenderTarget(rtAcc); renderer.setClearColor(0, 0); renderer.clear(); }
    blit(mAdd, rtAcc); renderer.autoClear = true;
  }
  const u = mDof.uniforms; u.near.value = cam.near; u.far.value = cam.far; u.focus.value = st.focus; u.scale.value = st.aperture * 26 * (W / 720) * Math.min(3, st.focus * 0.35);
  let src = rtAcc;
  if (st.aperture > 0) { blit(mDof, rtDof); src = rtDof; }
  mBright.uniforms.a.value = src.texture; blit(mBright, rtB1);
  mBlur.uniforms.a.value = rtB1.texture; mBlur.uniforms.dir.value.set(1 / bw, 0); blit(mBlur, rtB2);
  mBlur.uniforms.a.value = rtB2.texture; mBlur.uniforms.dir.value.set(0, 1 / bh); blit(mBlur, rtB1);
  const g = st.grade, o = mOut.uniforms; o.a.value = src.texture;
  for (const k of ["exposure", "bloom", "vig", "sat", "fade", "white"]) o[k].value = g[k];
  o.lift.value.setRGB(...g.lift); o.gain.value.setRGB(...g.gain); o.seed.value = (Math.round(t * FPS) * 0.137) % 1;
  blit(mOut, null);
}

// ---------- textures ----------
export function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); if (!o.data) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (o.rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...o.rep); } return t;
}
export async function loadTex(url) { const t = await new THREE.TextureLoader().loadAsync(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
// bruit de valeur multi-octaves, répétable : usure, poussière, micro-relief
const noiseTex = (() => {
  const n = 256, R = rng(7), d = new Uint8Array(n * n * 4), lay = (c) => { const g = Array.from({ length: c * c }, R); return (x, y) => { x *= c; y *= c; const i = x | 0, j = y | 0, fx = E.io(x - i), fy = E.io(y - j), v = (a, b) => g[(b % c) * c + (a % c)]; return lerp(lerp(v(i, j), v(i + 1, j), fx), lerp(v(i, j + 1), v(i + 1, j + 1), fx), fy); }; };
  const L = [4, 8, 16, 32, 64, 128].map(lay), M = [4, 8, 16, 32, 64, 128].map(lay);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = 0, b = 0, k = 0.5; L.forEach((f, i) => { a += f(x / n, y / n) * k; b += M[i](x / n, y / n) * [0.05, 0.05, 0.1, 0.2, 0.3, 0.3][i]; k /= 1.8; }); const o = (y * n + x) * 4; d[o] = clamp(a / 1.09) * 255; d[o + 1] = b * 255; }
  const hgt = (x, y) => { const o = (((y + n) % n) * n + ((x + n) % n)) * 4; return d[o] * 0.35 + d[o + 1]; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4; d[o + 2] = clamp(128 + (hgt(x + 1, y) - hgt(x - 1, y)) * 1.6, 0, 255); d[o + 3] = clamp(128 + (hgt(x, y + 1) - hgt(x, y - 1)) * 1.6, 0, 255); }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
})();
// matière : PBR + usure procédurale. wear = variation de teinte, bump = micro-relief, dust = poussière sur les faces vers le haut
export function mat(color, o = {}) {
  const { rough = 0.42, metal = 0, wear = 0.18, bump = 0.25, scale = 0.55, dust = 0.1, soot = 0, world = false, emissive, ei = 1, map, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: rough, metalness: metal, map: map || null, ...rest });
  if (emissive !== undefined) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = ei; if (map && o.emap !== false) m.emissiveMap = map; }
  const u = (m.userData.u = { nT: { value: noiseTex }, wear_: { value: wear }, bump_: { value: bump }, sc_: { value: scale }, dust_: { value: dust }, soot_: { value: soot } });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 oP; varying vec3 oN; varying float upN;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n oP=${world ? "(modelMatrix*vec4(position,1.)).xyz" : "position"}; oN=normal; 
#ifdef USE_INSTANCING
 oP+=instanceMatrix[3].xyz;
#endif
 upN=normalize(mat3(modelMatrix)*normal).y;`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 oP; varying vec3 oN; varying float upN; uniform sampler2D nT; uniform mat3 normalMatrix; uniform float wear_,bump_,sc_,dust_,soot_; vec4 nz;
vec4 tri(vec3 p){ vec3 w=abs(oN); w/=(w.x+w.y+w.z+1e-4); return texture2D(nT,p.yz)*w.x+texture2D(nT,p.zx)*w.y+texture2D(nT,p.xy)*w.z; }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
 nz=tri(oP*sc_); vec4 nf=tri(oP*sc_*4.3);
 diffuseColor.rgb*=1.+(nz.r-.5)*2.*wear_+(nf.g-.5)*wear_*.6;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.52,.47),dust_*smoothstep(.35,1.,upN)*smoothstep(.35,.7,nz.r));
 float so_=soot_*smoothstep(.25,.6,nz.r+soot_*.25); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018),so_);`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+(nz.g-.5)*.5+(nz.r-.5)*.25+so_*.4,.05,1.);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
 { vec3 w=abs(oN); w/=(w.x+w.y+w.z+1e-4); vec3 q=oP*sc_*2.2; vec2 gx=texture2D(nT,q.yz).ba-.502, gy=texture2D(nT,q.zx).ba-.502, gz=texture2D(nT,q.xy).ba-.502;
   vec3 g=vec3(0.,gx.x,gx.y)*w.x+vec3(gy.y,0.,gy.x)*w.y+vec3(gz.x,gz.y,0.)*w.z; normal=normalize(normal-normalize(normalMatrix*vec3(1.,0.,0.))*g.x*bump_-normalize(normalMatrix*vec3(0.,1.,0.))*g.y*bump_-normalize(normalMatrix*vec3(0.,0.,1.))*g.z*bump_); }`);
  };
  m.customProgramCacheKey = () => "wear" + world;
  return m;
}
