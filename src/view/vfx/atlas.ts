// Every texture the effects use, drawn once at start-up: a sprite atlas, a decal atlas and a tiling crack/noise map.
import * as THREE from 'three';
import { redraws } from '../textures.ts';
import { Rng } from '../../core/rng.ts';

export const SPR = { puff: 0 /* 0..3 */, flame: 4 /* 4,5 */, star: 6, dot: 7, streak: 8, drop: 9, flake: 10, wisp: 11, cut: 12, spat: 13, halo: 14, ring: 15 } as const;
export const DEC = { crack: 0 /* 0..3 */, splat: 4 /* 4,5 */, scorch: 6, dust: 7 } as const;

const NOISE = /* glsl */`
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h2(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p, float per){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h1(mod(i,per)),h1(mod(i+vec2(1,0),per)),f.x),mix(h1(mod(i+vec2(0,1),per)),h1(mod(i+vec2(1,1),per)),f.x),f.y); }
float fbm(vec2 p, float per){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*vn(p,per); p = p*2.+17.; per *= 2.; a *= .5; } return s; }
// Distance to the nearest cell border, and the cell's random number.
vec2 cells(vec2 p, float per){ vec2 n = floor(p), f = fract(p), mg, mr; float md = 9.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g = vec2(i,j), r = g+h2(mod(n+g,per))*.86+.07-f; float d = dot(r,r); if(d<md){ md = d; mr = r; mg = g; } }
  float e = 9.; for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec2 g = mg+vec2(i,j), r = g+h2(mod(n+g,per))*.86+.07-f; if(dot(mr-r,mr-r)>1e-5) e = min(e,dot(.5*(mr+r),normalize(r-mr))); }
  return vec2(e,h1(mod(n+mg,per)+7.)); }
`;

const TILE = /* glsl */`${NOISE} in vec2 vUv; out vec4 o; void main(){
  vec2 w = vec2(fbm(vUv*8.,8.),fbm(vUv*8.+31.,8.))-.5, w2 = vec2(fbm(vUv*24.+5.,24.),fbm(vUv*24.+53.,24.))-.5;
  vec2 a = cells(vUv*5.+w*.9+w2*.16,5.), b = cells(vUv*14.+w*1.3+w2*.5,14.);
  o = vec4(clamp(a.x*1.6,0.,1.),clamp(b.x*1.6,0.,1.),a.y,smoothstep(.2,.8,fbm(vUv*6.+3.,6.))); }`;

const SPRITES = /* glsl */`${NOISE} in vec2 vUv; out vec4 o;
float puff(vec2 p, float s){ // a clump of brush dabs with a torn rim
  p += (vec2(fbm(p*2.2+s*9.,64.),fbm(p*2.2+s*9.+40.,64.))-.5)*.5; float d = 0.;
  for(int i=0;i<7;i++){ vec2 q = h2(vec2(float(i),s*13.+1.))*2.-1.; float r = .26+.2*h1(vec2(float(i)+9.,s)); d = max(d,1.-length(p-q*.36)/(r+.16)); }
  d += (fbm(p*3.4+s*5.,64.)-.5)*.5+(fbm(p*vec2(15.,4.)+s,64.)-.5)*.16; return clamp(d*1.15,0.,1.)*smoothstep(.98,.72,length(p)); }
float flame(vec2 p, float s){ // tongue: heavy foot, split licking tips
  float y = p.y*.5+.5; p.x += (fbm(vec2(p.x*1.4+s*7.,y*2.2),64.)-.5)*1.15*y; p.x *= 1.+y*.25;
  float w = .62*pow(max(1.-y,0.),.62)*smoothstep(-.02,.22,y); float d = 1.-abs(p.x)/max(w,.001);
  float w2 = .3*pow(max(1.-y*1.35,0.),.7); d = max(d,(1.-abs(p.x-.34+y*.1)/max(w2,.001))*.8*step(.05,y));
  d += (fbm(vec2(p.x*5.+s,y*3.5),64.)-.5)*.7; return clamp(d,0.,1.)*smoothstep(.97,.8,abs(p.y))*smoothstep(.95,.7,abs(p.x)); }
float star(vec2 p){ float r = length(p), a = atan(p.y,p.x), d = 0.;
  for(int i=0;i<9;i++){ float fi = float(i), t = fi*.698+(h1(vec2(fi,3.))-.5)*.5, len = i%3==0 ? .95 : .3+.42*h1(vec2(fi,8.)); vec2 q = mat2(cos(t),-sin(t),sin(t),cos(t))*p;
    float w = (.1+.05*h1(vec2(fi,2.)))*pow(max(1.-q.x/len,0.),1.4); if(q.x>0.) d = max(d,1.-abs(q.y)/max(w,.0005)); }
  return clamp(max(d*(.55+.75*fbm(p*9.,64.)),1.2-r*4.5),0.,1.); }
float shape(int c, vec2 p){
  float r = length(p);
  if(c<4) return puff(p,float(c)+1.);
  if(c<6) return flame(p,float(c));
  if(c==6) return star(p);
  if(c==7) return clamp(1.25-r*1.35+(fbm(p*4.,64.)-.5)*.3,0.,1.)*smoothstep(.95,.8,r);
  if(c==8){ float y = p.y*.5+.5, w = .5*pow(y,.8)*sqrt(max(1.-pow(y,7.),0.)); return clamp(1.-abs(p.x)/max(w,.001),0.,1.)*smoothstep(0.,.35,y); }
  if(c==9){ float y = p.y+.12; vec2 q = vec2(p.x*(1.+max(y,0.)*1.1),y); return clamp((.82-length(q))*4.,0.,1.); }
  if(c==10){ vec2 q = p*mat2(.8,.6,-.6,.8); float d = max(max(abs(q.x)*1.1+q.y*.35,abs(q.y)*1.2-q.x*.3),-q.x*.7+-q.y*.9)+(fbm(p*3.,64.)-.5)*.35; return clamp((.72-d)*7.,0.,1.); }
  if(c==11){ p.y += p.x*p.x*.55-.2; float w = .36*(1.-p.x*p.x); float d = 1.-abs(p.y)/max(w,.001); d *= .45+1.1*fbm(vec2(p.x*1.6,p.y*15.),64.); return clamp(d,0.,1.)*smoothstep(.98,.6,abs(p.x)); }
  if(c==12){ float w = .1*pow(max(1.-abs(p.x),0.),1.2)*(.7+.6*fbm(vec2(p.x*6.+9.,3.),64.)); return clamp(1.-abs(p.y)/max(w,.0006),0.,1.); }
  if(c==13){ float d = 0.; for(int i=0;i<9;i++){ vec2 q = h2(vec2(float(i),5.))*1.5-.75; d = max(d,(.08+.2*pow(h1(vec2(float(i),1.)),2.)-length(p-q))*9.); } return clamp(d,0.,1.); }
  if(c==14){ float d = max(1.-r,0.); return d*d*(1.+d)*.5; }
  float a = atan(p.y,p.x); float w = .045+.05*vn(vec2(a*2.+9.,1.),64.); return clamp(1.-abs(r-.78)/w,0.,1.)*smoothstep(.25,.6,fbm(vec2(a*3.+20.,r*14.),64.));
}
void main(){ vec2 g = vUv*4.; int c = int(floor(g.x))+4*int(floor(g.y)); vec2 p = fract(g)*2.-1.; float s = shape(c,p), e = .03, k = c<4 ? .16 : .35;
  vec2 n = vec2(s-shape(c,p+vec2(e,0)),s-shape(c,p+vec2(0,e)))/e*k;
  if(c==9){ vec2 q = vec2(p.x,p.y+.12)/.82; n = q*1.1; }
  if(c==10) n = (h2(floor(p*2.3+3.))-.5)*1.6;
  if(c<4) n = n+p*.8; // the whole puff reads as one volume, the dabs as detail
  o = vec4(s,clamp(n*.5+.5,0.,1.),fbm(p*5.+float(c)*3.,64.)); }`;

const DECALS = /* glsl */`${NOISE} in vec2 vUv; out vec4 o; uniform sampler2D tCrack;
float splat(vec2 p, float s){ float a = atan(p.y,p.x), r = length(p), n = 0.;
  float d = .43+.09*sin(a*3.+s*2.)+.12*(vn(vec2(a*2.6+s*20.+30.,s),64.)-.5)-r;             // body
  for(int i=0;i<16;i++){ float fi = float(i); float t = fi*.393+(h1(vec2(fi,s))-.5)*.35, l = .5+.42*h1(vec2(fi,s+4.)); vec2 u = vec2(cos(t),sin(t)); float q = clamp(dot(p,u),0.,l);
    float w = .022+.05*pow(1.-q/l,1.5)+.045*smoothstep(l-.12,l,q)*h1(vec2(fi,s+7.)); d = max(d,(w-length(p-u*q))*1.3);
    vec2 b = u*(l+.1+.08*h1(vec2(fi,s+2.))); d = max(d,(.012+.03*h1(vec2(fi,s+9.))-length(p-b))*1.4); }
  return d; }
void main(){ vec2 g = vec2(vUv.x*4.,vUv.y*2.); int c = int(floor(g.x))+4*int(floor(g.y)); vec2 f = fract(g), p = f*2.-1.; float r = length(p);
  if(c<4){ vec4 t = texture(tCrack,(vec2(float(c%2),float(c/2))+f)*.5); o = vec4(t.r,t.g,fbm(p*6.,64.),1.); return; }
  if(c<6){ float d = splat(p,float(c)); o = vec4(smoothstep(0.,.02,d),smoothstep(0.,.13,d),fbm(p*7.,64.),1.); return; }
  if(c==6){ float a = atan(p.y,p.x); float d = 1.-r*1.12+(fbm(p*3.5+4.,64.)-.5)*.75+(vn(vec2(a*7.+30.,r*1.5),64.)-.5)*.4*r; o = vec4(clamp(d*1.5,0.,1.)*smoothstep(1.,.8,r),clamp(d,0.,1.),fbm(p*9.,64.),1.); return; }
  float d = (1.-abs(r-.72)*4.)+(fbm(p*5.,64.)-.5)*1.6; o = vec4(clamp(d,0.,1.)*smoothstep(1.,.86,r),clamp(d*.5,0.,1.),fbm(p*9.,64.),1.); }`;

/** Four radial fracture patterns: R the crack itself, G the light that spills from it. */
function crackCanvas(): HTMLCanvasElement {
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S * 2;
  const g = cv.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, S * 2, S * 2); g.globalCompositeOperation = 'lighten'; g.lineCap = 'round'; g.lineJoin = 'miter';
  for (let v = 0; v < 4; v++) {
    const rng = new Rng(71 + v * 13), segs: number[] = []; // x0 y0 x1 y1 width
    const run = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
      const n = Math.max(3, Math.round(len / 17)); let turn = rng.range(-0.5, 0.5);
      for (let i = 0; i < n; i++) {
        const k = 1 - i / n, st = (len / n) * rng.range(0.6, 1.4); turn = -turn * rng.range(0.5, 1.2) + rng.range(-0.3, 0.3);
        const nx = x + Math.cos(a + turn) * st, ny = y + Math.sin(a + turn) * st;
        segs.push(x, y, nx, ny, Math.max(0.7, w * Math.pow(k, 0.8) * rng.range(0.7, 1.25))); x = nx; y = ny;
        if (depth > 0 && i > 0 && rng.chance(0.36)) run(x, y, a + rng.range(0.45, 1.05) * (rng.chance(0.5) ? 1 : -1), len * k * rng.range(0.3, 0.6), w * k * 0.6, depth - 1);
      }
    };
    const arms = 7 + v, off = rng.range(0, 6);
    for (let i = 0; i < arms; i++) run(0, 0, off + ((i + rng.range(-0.3, 0.3)) / arms) * Math.PI * 2, rng.range(0.55, 1) * 222, rng.range(5, 8.5), 2);
    // Broken arcs that join the arms: the floor really gave way.
    for (let ring = 0; ring < 3; ring++) for (let a = rng.range(0, 1); a < 6.2; a += rng.range(0.5, 1.3)) { const r = 34 + ring * 40 + rng.range(-10, 10); if (rng.chance(0.7)) run(Math.cos(a) * r, Math.sin(a) * r, a + Math.PI / 2, r * rng.range(0.35, 0.7), 3 - ring * 0.6, 0); }
    g.save(); g.translate((v % 2) * S + S / 2, Math.floor(v / 2) * S + S / 2); g.beginPath(); g.rect(-S / 2, -S / 2, S, S); g.clip();
    const pass = (grow: number, mul: number, style: string) => { g.strokeStyle = style; for (let i = 0; i < segs.length; i += 5) { g.lineWidth = segs[i + 4]! * mul + grow; g.beginPath(); g.moveTo(segs[i]!, segs[i + 1]!); g.lineTo(segs[i + 2]!, segs[i + 3]!); g.stroke(); } };
    // Glow is a stack of strokes, wide and dim to narrow and bright, combined by maximum so joints do not bead.
    for (let k = 14; k >= 1; k--) pass(k * k * 0.32 + 2, 1.3, `rgb(0,${Math.round(255 * Math.pow(1 - k / 15, 1.6))},0)`);
    pass(0, 1, '#f00');
    g.restore();
  }
  return cv;
}

export function bakeTextures(renderer: THREE.WebGLRenderer) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); scene.add(mesh); mesh.frustumCulled = false;
  const crack = new THREE.CanvasTexture(crackCanvas()); crack.flipY = false; crack.generateMipmaps = false; crack.minFilter = THREE.LinearFilter;
  const old = renderer.getRenderTarget(), auto = renderer.autoClear;
  const bake = (w: number, h: number, fragmentShader: string, repeat: boolean, uniforms = {}) => {
    const wrap = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: wrap, wrapT: wrap, anisotropy: 8 });
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, vertexShader: 'out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });
    const draw = () => { const was = renderer.autoClear; mesh.material = m; renderer.autoClear = true; renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.autoClear = was; m.dispose(); };
    draw(); redraws.push(draw); return rt.texture;
  };
  const tile = bake(1024, 1024, TILE, true), sprite = bake(1024, 1024, SPRITES, false), decal = bake(2048, 1024, DECALS, false, { tCrack: { value: crack } });
  renderer.setRenderTarget(old); renderer.autoClear = auto; crack.dispose(); mesh.geometry.dispose();
  return { tile, sprite, decal };
}
