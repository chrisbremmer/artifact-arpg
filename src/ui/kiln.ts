// The kiln: fires UI surfaces (glaze tiles, plate sherds, the wordmark, gold seams) in a small private WebGL2 context.
// Each piece is baked once into two textures (height/alpha/gloss/metal and albedo), then relit cheaply whenever the lamp moves,
// so a highlight really slides across the glaze. Results are copied into ordinary 2D canvases.
import type { GlazeId, Rarity } from '../sim/types.ts';
import type { Seg } from './seam.ts';

const GLAZES: GlazeId[] = ['oxblood', 'cobalt', 'tenmoku', 'celadon', 'ash', 'lustre', 'raku'];
const VS = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}`;

const BAKE = `#version 300 es
precision highp float;precision highp int;
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
uniform int uKind,uGlaze,uRar,uSegN;uniform vec2 uSize,uOff;uniform float uS,uSeed,uFoot;uniform vec4 uArc;uniform vec3 uCut;
uniform sampler2D uMask,uSegs;
float h1(float n){return fract(sin(n*127.1+3.7)*43758.5453);}
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(h2(i).x,h2(i+vec2(1,0)).x,f.x),mix(h2(i+vec2(0,1)).x,h2(i+1.).x,f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s/.97;}
// x: distance to the nearest cell border, y: distance to the cell point, z: cell id
vec3 vor(vec2 p){vec2 n=floor(p),f=fract(p),mg,mr;float md=8.,id=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),o=h2(n+g),r=g+o-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;id=h2(n+g+9.).y;}}
 float m2=8.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(i,j),r=g+h2(n+g)-f;if(dot(mr-r,mr-r)>1e-5)m2=min(m2,dot(.5*(mr+r),normalize(r-mr)));}
 return vec3(m2,sqrt(md),id);}
float lo(vec2 q){return n2(q)*.68+n2(q*2.1+5.)*.32;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float sat(float x){return clamp(x,0.,1.);}
float ss(float a,float b,float x){float t=sat((x-a)/(b-a));return t*t*(3.-2.*t);}
float speck(vec2 q,float c,float r){vec2 i=floor(q/c),f=fract(q/c)-.5,o=h2(i+uSeed);float s=h2(i+31.).x;return s<.55?0.:ss(1.,.4,length(f-(o-.5)*.6)*c/(r*s));}

struct G{vec3 c;float gloss,metal,dh;};
// q: css-pixel coordinates, t: thickness (0 bare edge, 1 normal, more where it pools)
G glaze(int k,vec2 q,float t){
 G g;g.gloss=.95;g.metal=0.;g.dh=0.;vec3 c;float sd=uSeed*17.;
 vec2 w=q+vec2(fbm(q*.02+sd)-.5,0.)*26.;
 float runs=fbm(vec2(w.x*.06,w.y*.009)+sd),fine=fbm(vec2(w.x*.3,w.y*.022)+sd*2.),mott=fbm(q*.028+sd*3.),wave=lo(q*.016+sd)*9.+lo(vec2(w.x*.07,w.y*.012)+sd)*2.6;
 if(k==0){ // oxblood: copper red, liver-dark where it pools, veiled with paler runs
  float d=runs*.65+mott*.45;
  c=mix(vec3(.72,.05,.025),vec3(.36,.012,.01),ss(.3,.58,d));c=mix(c,vec3(.085,.006,.008),ss(.58,.8,d));
  c=mix(c,vec3(1.,.3,.13),ss(.58,.78,fine)*.55*ss(.75,.4,d));
  c=mix(vec3(.82,.6,.42),c,ss(.05,.5,t));g.dh=wave;
 }else if(k==1){ // cobalt: ink blue with drifting rutile
  float d=runs*.6+mott*.5;
  c=mix(vec3(.05,.2,.95),vec3(.012,.035,.42),ss(.32,.62,d));c=mix(c,vec3(.004,.008,.09),ss(.62,.85,d));
  float r=ss(.5,.78,fine)*ss(.66,.36,d);c=mix(c,vec3(.36,.66,1.),r*.75);
  c=mix(c,vec3(.6,.82,1.),speck(q,13.,1.5)*.6);
  c=mix(vec3(.4,.34,.36),c,ss(.04,.45,t));g.dh=wave;
 }else if(k==2){ // tenmoku: oil black breaking to rust, with hare's fur and oil spots
  float d=runs*.5+mott*.5;
  c=mix(vec3(.011,.007,.006),vec3(.06,.018,.006),ss(.42,.72,d));
  c=mix(c,vec3(.5,.17,.035),ss(.53,.74,fine)*ss(.25,.7,q.y/260.+.2)*.9);
  vec3 v=vor(q*.085+sd);float r=.08+.22*v.z*v.z,o=ss(r,r-.07,v.y)*step(.35,v.z)*ss(.62,.42,runs);
  c=mix(c,mix(vec3(.34,.27,.19),vec3(.5,.3,.12),v.z),o);g.metal=o*.65;
  c=mix(vec3(.5,.17,.045),c,ss(.1,.62,t));g.dh=wave;
 }else if(k==3){ // celadon: watery jade over a stained crackle
  c=mix(vec3(.45,.78,.6),vec3(.2,.58,.43),ss(.3,.75,mott*.5+t*.32));
  vec2 v=q+(vec2(fbm(q*.05),fbm(q*.05+9.))-.5)*16.;float a=vor(v*.021+sd).x,b=vor(v*.052+sd+4.).x;
  float k1=ss(.04,.008,a),k2=ss(.05,.01,b)*.45;c=mix(c,vec3(.05,.06,.045),max(k1*.85,k2));
  g.dh=-k1*.7-k2*.4;c=mix(vec3(.72,.66,.52),c,ss(.02,.4,t));
 }else if(k==4){ // ash: matte, running in rivulets
  float r=ss(.4,.68,fine*.7+runs*.4);c=mix(vec3(.6,.55,.47),vec3(.2,.22,.17),r);c=mix(c,vec3(.8,.76,.68),ss(.55,.75,mott)*.6);
  c=mix(c,vec3(.07,.055,.045),speck(q,9.,1.7)*.8);g.gloss=.42;g.dh=-r*2.2;c=mix(vec3(.45,.3,.19),c,ss(.05,.5,t));
 }else if(k==5){ // lustre: thin metal with an oily bloom
  float d=mott*.7+runs*.5;vec3 ir=.5+.5*cos(6.283*(d*2.1+vec3(.02,.2,.42)));
  c=mix(vec3(.34,.13,.02),vec3(.62,.36,.1),ss(.35,.7,runs));c=mix(c,ir*vec3(1.,.7,.6),.3*ss(.4,.7,mott));
  g.metal=.92;g.gloss=.74;g.dh=lo(q*vec2(.05,.03)+sd)*7.;c=mix(vec3(.4,.13,.05),c,ss(.05,.5,t));
 }else{ // raku: smoke black crackle, copper flashing pink to teal
  float d=mott*.8+runs*.45;vec3 ir=mix(vec3(.85,.12,.42),vec3(.03,.5,.42),ss(.38,.72,d));ir=mix(ir,vec3(.75,.3,.06),ss(.55,.75,runs)*.6);
  vec2 v=q+(vec2(fbm(q*.05),fbm(q*.05+9.))-.5)*20.;float a=vor(v*.03+sd).x,k1=ss(.07,.015,a);
  c=mix(ir*.8,vec3(.02,.016,.02),ss(.42,.7,fbm(q*.022+sd+5.))*.85);g.metal=.5*ss(.35,.6,mott);g.gloss=.86;c=mix(c,vec3(.012),k1);g.dh=lo(q*.03+sd)*6.-k1*.9;
  c=mix(vec3(.03,.026,.024),c,ss(.1,.6,t));
 }
 g.c=c;return g;
}
vec3 clay(vec2 q,out float dh){ // buff stoneware: iron specks, scraping lines
 float m=fbm(q*.03+uSeed*5.),f=fbm(vec2(q.x*.02,q.y*.5)+uSeed);
 vec3 c=mix(vec3(.62,.47,.32),vec3(.8,.67,.5),m);
 c=mix(c,vec3(.2,.1,.05),max(speck(q,17.,1.3),speck(q+40.,9.,.7)*.6)*.7);c*=.95+.1*n2(q*1.7);
 dh=lo(q*.02+uSeed)*4.+f*.14*ss(.4,.7,m)+n2(q*.55)*.16;return c;
}
// Gold: nearest seam segment. x signed distance, y half width there, z when the gold arrives
vec3 gold(vec2 p){vec3 b=vec3(1e5,1.,0.);int j=-9;
 for(int i=0;i<uSegN;i++){vec4 a=texelFetch(uSegs,ivec2(i*2,0),0),w=texelFetch(uSegs,ivec2(i*2+1,0),0);
  vec2 d=a.zw-a.xy,r=p-a.xy;float t=clamp(dot(r,d)/max(dot(d,d),1e-4),0.,1.),hw=mix(w.x,w.y,t),e=length(r-d*t)-hw;
  float k=max(1.6*hw,.8),n=i-j==1?min(b.x,e):smin(b.x,e,k);if(e<b.x){j=i;b.yz=vec2(hw,mix(w.z,w.w,t));}b.x=n;}
 return b;}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y)+uOff,q=p/uS,z=uSize/uS;
 float h=0.,a=1.,gl=.12,m=0.,arr=0.,dh;vec3 c;
 vec2 mk=texelFetch(uMask,ivec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y),0).xy;
 if(uKind==0){ // test tile: slab with a hanging hole, glazed from the top, bare foot
  vec2 e=z*.5-9.,o=q-z*.5;o.x+=(n2(vec2(q.y*.012,uSeed))-.5)*5.;o.y+=(n2(vec2(q.x*.014,uSeed+5.))-.5)*5.;
  float rr=15.+5.*h1(uSeed),sd=length(max(abs(o)-e+rr,0.))+min(max(abs(o.x)-e.x+rr,abs(o.y)-e.y+rr),0.)-rr;
  vec2 hc=vec2(z.x*.5+(h1(uSeed+2.)-.5)*8.,31.);float hole=length((q-hc)*vec2(1.,1.04))-8.5;
  sd=max(sd,-hole);sd+=(fbm(q*.09+uSeed)-.5)*1.6;
  a=ss(.5,-.5,sd*uS);
  float R=9.,x=sat(-sd/R);h=R*sqrt(max(0.,1.-(1.-x)*(1.-x)))+(lo(q*.012+uSeed)-.5)*12.;
  float foot=z.y*uFoot,g=q.y-foot-(n2(vec2(q.x*.02,uSeed+8.))-.5)*16.;
  for(int i=0;i<8;i++){float f=float(i),r1=h1(uSeed*3.+f),r2=h1(uSeed*5.+f*2.),x0=(f+.2+r1*.6)/8.*z.x,l=(r2*r2)*z.y*.115+2.,w=4.+5.*h1(f+uSeed*7.);
   vec2 v=q-vec2(x0,foot);v.y-=clamp(v.y,-20.,l);g=smin(g,length(v)-w*(.8+.35*sat((q.y-foot)/max(l,1.))),13.);}
  c=clay(q,dh);h+=dh;
  c=mix(c,vec3(.33,.1,.035),ss(15.,0.,g)*.62*(uRar==0?.7:1.)); // iron flash where glaze met clay
  float t=ss(0.,7.,-g)*(1.+1.1*exp(-pow((-g-7.)/7.,2.)))*ss(0.,11.,-sd);
  if(g<0.){G y=glaze(uGlaze,q,t);float in_=ss(0.,-1./uS-.4,g);
   c=mix(c,y.c,in_);gl=mix(gl,y.gloss,in_);m=y.metal*in_;h+=(y.dh-dh)*in_+t*3.1;
   float cut=mk.x*in_,dep=ss(0.,2.6*uS,mk.y); // the icon is cut through the glaze, with a rolled lip
   bool pale=uGlaze<3||uGlaze==6;float d2;vec3 ic=clay(q+77.,d2);ic=pale?ic*(uGlaze==6?1.45:1.18):vec3(.05,.026,.018);
   c=mix(c,ic,cut);gl=mix(gl,.2,cut);m*=1.-cut;h-=cut*dep*4.;}
  if(uRar==0){c=mix(c,c*vec3(.86,.8,.74),ss(.45,.7,fbm(q*.02+3.))*.6);gl*=.8;}
 }else if(uKind==1){ // round test chip
  vec2 o=q-z*.5;float R=z.x*.5-2.,sd=length(o)-R+(n2(q*.11+uSeed)-.5)*1.8;a=ss(.5,-.5,sd*uS);
  float x=sat(-sd/(R*.5));h=R*.36*sqrt(max(0.,1.-(1.-x)*(1.-x)));
  G y=glaze(uGlaze,q*2.4,ss(0.,R*.3,-sd)*1.1);c=y.c;gl=y.gloss;m=y.metal;h+=y.dh*.3;
  float cut=mk.x;bool pale=uGlaze<3||uGlaze==6;vec3 ic=pale?vec3(.93,.84,.68):vec3(.03,.016,.012);c=mix(c,ic,cut);gl=mix(gl,.25,cut);m*=1.-cut;h-=cut*1.1;
  if(uRar==2){float r=abs(sd+2.6)-1.7;float k=ss(.4,-.4,r);c=mix(c,vec3(1.,.62,.16),k);m=mix(m,1.,k);gl=mix(gl,.72,k);h+=k*1.7;}
 }else if(uKind==2){ // one sherd of the plate rim; uArc: centre x,y, inner and outer radius. uCut: start angle, end angle, index
  vec2 o=vec2(q.x-uArc.x,uArc.y-q.y);float r=length(o),an=atan(o.y,o.x),w=uArc.w-uArc.z,u=(r-uArc.z)/w,i=uCut.z;
  #define EDGE(k) ((h1((k)*3.1+1.)-.5)*.075*step(.5,k)*step((k),11.5)+(u-.5)*(h1((k)*5.3)-.5)*.2+(n2(vec2(u*3.2,(k)*7.))-.5)*.045+(n2(vec2(u*11.,(k)*3.))-.5)*.012)
  float e0=(an-uCut.x-EDGE(i))*r,e1=(uCut.y+EDGE(i+1.)-an)*r,side=min(e0,e1)-.3;
  float wob=(n2(vec2(an*9.,3.))-.5)*2.4,sd=-min(min(u*w,(1.-u)*w)+wob*.5,1e3);
  a=ss(-.5,.5,-sd*uS)*ss(-.5,.5,side*uS);
  float x=sat(-sd/7.);h=7.*sqrt(max(0.,1.-(1.-x)*(1.-x)))-u*(1.-u)*7.;
  h+=lo(q*.07)*2.4;
  float mo=fbm(q*.045+2.);c=mix(vec3(.74,.63,.48),vec3(.95,.87,.72),mo);
  float ln=abs(u-.76+(n2(vec2(an*14.,1.))-.5)*.05)*w;c=mix(c,vec3(.15,.045,.02),ss(1.7,.6,ln)*(.55+.4*n2(vec2(an*40.,2.)))); // brushed iron line
  c=mix(c,vec3(.2,.1,.05),speck(q,8.,1.2)*.7);gl=.8;
  float br=ss(1.1,.3,side);c=mix(c,vec3(.5,.3,.17),br*.7);h-=ss(1.3,0.,side)*.7;
 }else if(uKind==3){ // letters: pale fired clay from a mask, crossed by gold
  float d=mk.y/uS;a=mk.x;float R=uFoot,x=sat(d/R);h=R*.85*sqrt(max(0.,1.-(1.-x)*(1.-x)));
  h+=(lo(q*.035)-.5)*5.;
  float mo=fbm(q*.025+4.),ru=fbm(vec2(q.x*.05,q.y*.012));c=mix(vec3(.72,.59,.43),vec3(.95,.86,.7),mo*.7+ru*.45);
  c=mix(c,vec3(.36,.17,.08),ss(.56,.8,fbm(q*.055+11.))*.45);c=mix(c,vec3(.15,.07,.035),speck(q,14.,2.)*.6);
  gl=.86;
 }else if(uKind==5){ // the inside of the dark: a wall of black-slipped clay, seen very close
  float r=length((q-vec2(z.x*.5,z.y*1.6))*vec2(1.,1.15)),mo=fbm(q*.006+uSeed),f=fbm(vec2(r*.09,atan(q.x-z.x*.5,q.y+z.y)*3.));
  c=mix(vec3(.009,.0105,.016),vec3(.03,.03,.036),mo*.8+f*.4);c=mix(c,vec3(.075,.036,.02),ss(.55,.8,fbm(q*.011+9.))*.55);
  c=mix(c,vec3(.12,.1,.09),speck(q,15.,1.)*.5);gl=.5+.25*mo;h=f*3.4+lo(q*.012)*16.+n2(q*.6)*.12;
 }else{a=0.;c=vec3(0);}
 if(uSegN>0){vec3 s=gold(p);float w=s.y*(uKind==3?mix(.46,1.,mk.x):1.)*(1.+(n2(p*.05/uS)-.5)*.5),e=s.x+s.y-w,k=ss(.6,-.6,e);
  float x=sat(-e/(w*.6)),b=w*sqrt(max(0.,1.-(1.-x)*(1.-x)))*.62+lo(q*.13)*2.4*uS;
  float near=ss(5.*uS,0.,e)*(1.-k);if(uKind!=4)h-=near*1.6;
  if(k>0.){h=mix(h,h*step(float(uKind),3.5)*.9+b/uS+(uKind==4?0.:.6),k);c=mix(c,vec3(1.,.63,.2),k);gl=mix(gl,.78,k);m=mix(m,1.,k);if(uKind==4||uKind==3)a=max(a,k);arr=mix(0.,.02+.98*s.z,step(.02,k));}
 }
 o0=vec4(h*uS,a,gl,m);o1=vec4(sqrt(max(c,0.)),arr);
}`;

const LIGHT = `#version 300 es
precision highp float;precision highp int;
out vec4 o;uniform sampler2D T0,T1;uniform vec2 uSize;uniform vec3 uL,uLc;uniform vec4 uRv;uniform float uK;uniform vec3 uTint;
float sat(float x){return clamp(x,0.,1.);}
float ss(float a,float b,float x){float t=sat((x-a)/(b-a));return t*t*(3.-2.*t);}
float H(ivec2 p){return texelFetch(T0,clamp(p,ivec2(0),ivec2(uSize)-1),0).x;}
// The room the glaze reflects: a warm window that follows the lamp, a tall cold strip, a dim ceiling.
vec3 env(vec2 q,vec2 l,float ro){
 float e=mix(.1,.75,ro);vec2 b=abs(q-l*.55);
 float w=ss(.3+e,.3-e*.6,b.x)*ss(.24+e,.24-e*.6,b.y);w*=mix(1.,ss(.0,.035+e*.3,min(abs(q.x-l.x*.55),abs(q.y-l.y*.55))),1.-ro);
 float c=ss(.09+e,.09-e*.4,abs(q.x-.86))*ss(1.3,.2,abs(q.y-.1));
 return w*uLc*2.4+c*vec3(.3,.5,1.)*1.1+mix(vec3(.018,.02,.03),vec3(.11,.1,.1),sat(q.y*.5+.5));}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);vec4 g=texelFetch(T0,p,0),t=texelFetch(T1,p,0);if(g.y<.004){o=vec4(0);return;}
 vec3 alb=t.rgb*t.rgb;
 float hx=H(p+ivec2(1,0))-H(p-ivec2(1,0)),hy=H(p+ivec2(0,1))-H(p-ivec2(0,1));
 float hX=H(p+ivec2(2,1))-H(p+ivec2(-2,1))+H(p+ivec2(2,-1))-H(p+ivec2(-2,-1)),hY=H(p+ivec2(1,2))-H(p+ivec2(1,-2))+H(p+ivec2(-1,2))-H(p+ivec2(-1,-2));
 vec3 n=normalize(vec3(-(hx*.25+hX*.0625),-(hy*.25+hY*.0625),1.));
 int r=int(5.*uK);float av=(H(p+ivec2(r,0))+H(p-ivec2(r,0))+H(p+ivec2(0,r))+H(p-ivec2(0,r))+H(p+ivec2(r))+H(p-ivec2(r))+H(p+ivec2(r,-r))+H(p+ivec2(-r,r)))*.125;
 float ao=clamp(1.-(av-g.x)*.13/uK,.35,1.12);
 vec2 uv=gl_FragCoord.xy/uSize*2.-1.;float asp=uSize.x/uSize.y;
 vec2 P=vec2(uv.x*min(asp,1.6),uv.y*min(1.,1.6/asp));                // surface position in lamp space
 vec3 L=vec3(uL.xy-P,uL.z);float d2=dot(L,L);L/=sqrt(d2);float at=1.9/(1.+d2*.75);
 vec3 V=normalize(vec3(-P*.22,1.));vec3 R=reflect(-V,n);vec2 q=R.xy/(1.+max(R.z,-.6))*2.;
 float ro=1.-g.z,nl=sat(dot(n,L)),wr=sat(dot(n,L)*.75+.25);
 float fr=.045+.955*pow(1.-sat(dot(n,V)),5.);
 vec3 dif=alb*(uLc*(nl*.8+wr*.2)*at+vec3(.075,.1,.17)*(.7+.5*n.x)+.035)*ao*(1.-g.w);
 vec3 e=env(q,uL.xy-P,ro),h3=normalize(L+V);float a=max(ro*ro,.004),nh=sat(dot(n,h3)),D=a*a/(3.14*pow(nh*nh*(a*a-1.)+1.,2.));
 e+=g.w*uLc*(.55*ss(-.9,.9,q.y-q.x*.5)+.75*ss(.25,.0,abs(q.y-.25+q.x*.2)));
 vec3 F=mix(vec3(fr*(1.-ro*.75)),alb,g.w);
 vec3 c=dif+F*(e*mix(1.,1.5,g.w)*sat(at*.55+.35)+uLc*min(D,14.)*.16*nl*at)*min(ao,1.);
 c+=alb*g.w*uLc*(.16+.3*wr)*at;
 float al=g.y;
 if(t.a>.01){float s=(t.a-.02)/.98,k=ss(s-.004,s+.012,uRv.x);        // gold that has not arrived yet is an open crack with fire behind it
  float cr=ss(s-.01,s+.02,uRv.y);vec3 ck=mix(vec3(.004),vec3(1.4,.35,.05),uRv.z)*cr;
  float tip=ss(.07,.0,uRv.x-s)*step(s,uRv.x)*step(uRv.x,1.05);
  c=mix(ck,c+vec3(1.6,.9,.35)*tip*1.2,k);al*=mix(cr*uRv.w,1.,k);}
 c*=uTint;c=c*(1.+c*.12)/(1.+c*.55);c=pow(max(c,0.),vec3(1./2.2));
 o=vec4(c*al,al);
}`;

/** Inside distance (px) to the edge of a painted shape, exact, plus its coverage. Used to round letters and carve icons. */
function distances(img: ImageData): Float32Array {
  const { width: w, height: h, data } = img, n = w * h, f = new Float32Array(n), out = new Float32Array(n * 2), m = Math.max(w, h);
  for (let i = 0; i < n; i++) { const a = data[i * 4 + 3] / 255; out[i * 2] = a; f[i] = a > 0.5 ? 1e9 : 0; }
  const v = new Int32Array(m), z = new Float32Array(m + 1), g = new Float32Array(m);
  const pass = (at: number, step: number, len: number) => {   // Felzenszwalb lower envelope
    for (let i = 0; i < len; i++) g[i] = f[at + i * step];
    let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
    for (let i = 1; i < len; i++) {
      let s = (g[i] + i * i - g[v[k]] - v[k] * v[k]) / (2 * i - 2 * v[k]);
      while (s <= z[k]) { k--; s = (g[i] + i * i - g[v[k]] - v[k] * v[k]) / (2 * i - 2 * v[k]); }
      v[++k] = i; z[k] = s; z[k + 1] = 1e20;
    }
    for (let i = 0, j = 0; i < len; i++) { while (z[j + 1] < i) j++; f[at + i * step] = (i - v[j]) ** 2 + g[v[j]]; }
  };
  for (let x = 0; x < w; x++) pass(x, w, h);
  for (let y = 0; y < h; y++) pass(y * w, 1, w);
  for (let i = 0; i < n; i++) out[i * 2 + 1] = Math.max(0, Math.sqrt(Math.min(f[i], 1e8)) - 1 + out[i * 2]);
  return out;
}

export interface Spec {
  kind: 'tile' | 'chip' | 'sherd' | 'letters' | 'seam' | 'wall';
  w: number; h: number; scale: number;             // pixels, and pixels per css unit
  glaze?: GlazeId; rarity?: Rarity; seed?: number;
  foot?: number;                                   // tile: where the glaze stops, 0..1. letters: edge rounding in units
  off?: [number, number]; arc?: [number, number, number, number]; cut?: [number, number, number];
  mask?: (c: CanvasRenderingContext2D) => void; segs?: Seg[];
}
/** Lamp position: x,y in -1..1 across the piece (y up), z its height. */
export interface Lamp { x: number; y: number; z: number; gain?: number; reveal?: number; crack?: number; hot?: number; open?: number }
export interface Fired { w: number; h: number; draw(to: CanvasRenderingContext2D, l: Lamp, x?: number, y?: number): void; free(): void }

export interface Kiln { fire(s: Spec): Fired; ok: boolean }

export function createKiln(): Kiln {
  const cv = document.createElement('canvas'); cv.width = cv.height = 16;
  const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return { ok: false, fire: s => flat(s) };
  const prog = (fs: string) => {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]] as const) { const s = gl.createShader(t)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p);
    const u: Record<string, WebGLUniformLocation | null> = {};
    return { p, u: (n: string) => (n in u ? u[n] : (u[n] = gl.getUniformLocation(p, n))), check: () => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error('kiln:', gl.getProgramInfoLog(p), gl.getShaderInfoLog(gl.getAttachedShaders(p)![1])); } };
  };
  let B = prog(BAKE), L = prog(LIGHT), checked = false, age = 0;   // status is read at first use, so compiling can finish in the background
  const tex = (fmt: number, w: number, h: number, data: Float32Array | null = null, f: number = gl.RGBA, ty: number = gl.FLOAT) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, f, ty, data);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    return t;
  };
  const bind = (unit: number, t: WebGLTexture | null, loc: WebGLUniformLocation | null) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); };
  gl.bindVertexArray(gl.createVertexArray());
  // A phone can take the graphics context away and give it back empty. Each piece fires itself again the next time it is drawn.
  cv.addEventListener('webglcontextlost', e => e.preventDefault());
  cv.addEventListener('webglcontextrestored', () => { gl.getExtension('EXT_color_buffer_float'); B = prog(BAKE); L = prog(LIGHT); checked = false; age++; gl.bindVertexArray(gl.createVertexArray()); });

  return {
    ok: true,
    fire(s) {
      const w = Math.max(1, Math.round(s.w)), h = Math.max(1, Math.round(s.h)), segs = s.segs ?? [], own: WebGLTexture[] = []; let t0: WebGLTexture, t1: WebGLTexture, born = -1;
      const bake = () => {
        born = age; own.length = 0; if (!checked) { checked = true; B.check(); L.check(); }
        gl.activeTexture(gl.TEXTURE0);
        let mk: Float32Array | null = null;
        if (s.mask) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true })!; s.mask(x); mk = distances(x.getImageData(0, 0, w, h)); }
        const mt = tex(gl.RG32F, mk ? w : 1, mk ? h : 1, mk ?? new Float32Array(2), gl.RG);
        const sd = new Float32Array(Math.max(1, segs.length) * 8);
        segs.forEach((g, i) => sd.set([g.x0, g.y0, g.x1, g.y1, g.w0, g.w1, g.s0, g.s1], i * 8));
        const st = tex(gl.RGBA32F, sd.length / 4, 1, sd), a = tex(gl.RGBA32F, w, h), b = tex(gl.RGBA8, w, h, null, gl.RGBA, gl.UNSIGNED_BYTE);
        t0 = a; t1 = b; own.push(a, b);
        const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t0, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, t1, 0);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.viewport(0, 0, w, h); gl.useProgram(B.p);
        bind(0, mt, B.u('uMask')); bind(1, st, B.u('uSegs'));
        gl.uniform1i(B.u('uKind'), ['tile', 'chip', 'sherd', 'letters', 'seam', 'wall'].indexOf(s.kind)); gl.uniform1i(B.u('uGlaze'), GLAZES.indexOf(s.glaze ?? 'oxblood'));
        gl.uniform1i(B.u('uRar'), ['raw', 'glazed', 'gilded'].indexOf(s.rarity ?? 'glazed')); gl.uniform1i(B.u('uSegN'), segs.length);
        gl.uniform2f(B.u('uSize'), w, h); gl.uniform2f(B.u('uOff'), s.off?.[0] ?? 0, s.off?.[1] ?? 0); gl.uniform1f(B.u('uS'), s.scale);
        gl.uniform1f(B.u('uSeed'), (s.seed ?? 1) % 97 + 0.37); gl.uniform1f(B.u('uFoot'), s.foot ?? 0.5);
        gl.uniform4f(B.u('uArc'), ...(s.arc ?? [0, 0, 0, 1])); gl.uniform3f(B.u('uCut'), ...(s.cut ?? [0, 1, 0]));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(mt); gl.deleteTexture(st);
      };
      bake();
      return {
        w, h,
        draw(to, l, x = 0, y = 0) {
          if (gl.isContextLost()) return; if (born !== age) bake();
          if (cv.width < w || cv.height < h) { cv.width = Math.max(cv.width, w); cv.height = Math.max(cv.height, h); }
          gl.viewport(0, 0, w, h); gl.useProgram(L.p); bind(0, t0, L.u('T0')); bind(1, t1, L.u('T1'));
          const g = l.gain ?? 1;
          gl.uniform2f(L.u('uSize'), w, h); gl.uniform3f(L.u('uL'), l.x, l.y, l.z); gl.uniform3f(L.u('uLc'), 1.5, 1.24, 0.9); gl.uniform3f(L.u('uTint'), g, g, g);
          gl.uniform1f(L.u('uK'), s.scale); gl.uniform4f(L.u('uRv'), (l.reveal ?? 1) * 1.1, (l.crack ?? 1) * 1.1, l.hot ?? 0, l.open ?? 0.8);
          gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3);
          to.drawImage(cv, 0, cv.height - h, w, h, x, y, w, h);
        },
        free() { for (const t of own) gl.deleteTexture(t); own.length = 0; },
      };
    },
  };
}

const FLAT: Record<GlazeId, string> = { oxblood: '#8d1a12', cobalt: '#1d3f9e', tenmoku: '#2a150c', celadon: '#7fbfa2', ash: '#b5ad9f', lustre: '#d9a03c', raku: '#5b2a55' };
/** No WebGL left for us: plain shapes, so the game stays playable. */
function flat(s: Spec): Fired {
  const w = Math.max(1, Math.round(s.w)), h = Math.max(1, Math.round(s.h)), k = s.scale;
  return { w, h, free() {}, draw(c, l, x = 0, y = 0) {
    c.save(); c.translate(x, y); c.lineCap = 'round'; if (s.kind === 'wall') { c.fillStyle = '#0e1016'; c.fillRect(0, 0, w, h); }
    if (s.kind === 'tile') { c.fillStyle = '#cdb594'; c.beginPath(); c.roundRect(9 * k, 9 * k, w - 18 * k, h - 18 * k, 16 * k); c.fill(); c.clip(); c.fillStyle = FLAT[s.glaze ?? 'oxblood']; c.fillRect(0, 0, w, h * (s.foot ?? 0.5)); }
    else if (s.kind === 'chip') { c.fillStyle = FLAT[s.glaze ?? 'oxblood']; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 2, 0, 7); c.fill(); }
    else if (s.kind === 'sherd' && s.arc && s.cut) { const [cx, cy, r0, r1] = s.arc; c.translate(-(s.off?.[0] ?? 0), -(s.off?.[1] ?? 0)); c.strokeStyle = '#d8c9ae'; c.lineCap = 'butt'; c.lineWidth = (r1 - r0) * k; c.beginPath(); c.arc(cx * k, cy * k, (r0 + r1) / 2 * k, -s.cut[1] + 0.008, -s.cut[0] - 0.008); c.stroke(); }
    if (s.mask && s.kind !== 'sherd') { const m = document.createElement('canvas'); m.width = w; m.height = h; const q = m.getContext('2d')!; s.mask(q); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#eadcc4'; q.fillRect(0, 0, w, h); c.drawImage(m, 0, 0); }
    c.strokeStyle = '#ffc04a'; for (const g of s.segs ?? []) if (g.s0 <= (l.reveal ?? 1)) { c.lineWidth = g.w0 + g.w1; c.beginPath(); c.moveTo(g.x0, g.y0); c.lineTo(g.x1, g.y1); c.stroke(); }
    c.restore();
  } };
}
