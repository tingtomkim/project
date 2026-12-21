// 생물 재질: 헤엄 동작(정점)과 피부 무늬·눈동자·빛나는 부분(픽셀)을 함께 처리합니다.
import * as THREE from 'three';

export const SHARED = { uTime: { value: 0 } };
const C = c => new THREE.Color(c);

// look: { main, belly, pat, fin, shell, glow, eye, pattern, patScale, glowAmt, cheek, angry }
export function makeCreatureMaterial(look, meta, { instanced = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: .48, metalness: 0, side: THREE.DoubleSide });
  const u = m.userData.u = {
    uPh: { value: 0 }, uSwim: { value: 1 }, uFlap: { value: 1 }, uMouth: { value: 0 }, uBlink: { value: 0 }, uHurt: { value: 0 }, uFlash: { value: 0 }, uBend: { value: 0 },
    uLook: { value: new THREE.Vector2() }, uJaw: { value: new THREE.Vector3(...meta.jaw) }, uWave: { value: new THREE.Vector4(...meta.wave) }, uNeck: { value: new THREE.Vector2(meta.neck, meta.pulse || 0) }, uTop: { value: meta.top },
    uCheek: { value: new THREE.Vector4(...meta.cheek, look.cheek || 0) }, uAngry: { value: look.angry || 0 }, uPat: { value: look.pattern || 0 }, uPatScale: { value: look.patScale || 1 }, uGlowAmt: { value: look.glowAmt || 0 }, uTime: SHARED.uTime,
    cMain: { value: C(look.main) }, cBelly: { value: C(look.belly) }, cPat: { value: C(look.pat) }, cFin: { value: C(look.fin) }, cShell: { value: C(look.shell || look.pat) }, cGlow: { value: C(look.glow || '#7fe9ff') }, cEye: { value: C(look.eye || '#2a6cb0') }, cDark: { value: 1 },
  };
  if (instanced) m.defines = { ...m.defines, CREATURE_INST: 1 };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aFlap; attribute vec4 aMisc; attribute vec3 aSkin; attribute vec3 aEye;
#ifdef CREATURE_INST
attribute vec3 aInst;
#endif
uniform float uPh,uSwim,uFlap,uMouth,uBend,uTop; uniform vec3 uJaw; uniform vec4 uWave; uniform vec2 uNeck;
varying vec3 vRest,vSkin,vEyeD,vWPos; varying vec4 vMisc; varying float vHurtI;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  vRest=position; vSkin=aSkin; vEyeD=aEye; vMisc=aMisc; vHurtI=0.;
  float ph=uPh, sw=uSwim, mo=uMouth, bd=uBend; vec3 p=transformed;
  #ifdef CREATURE_INST
  ph=aInst.x; mo=aInst.y; vHurtI=aInst.z;
  #endif
  if(aMisc.x>0.){ float a=-mo*aMisc.x; float c=cos(a),s=sin(a); vec2 d=p.xy-uJaw.xy; p.xy=uJaw.xy+vec2(c*d.x-s*d.y,s*d.x+c*d.y); }
  if(aFlap.w!=0.){ float a=aFlap.w*uFlap*sin(ph*.8-aFlap.x*1.6-abs(aFlap.w)*.4); float c=cos(a),s=sin(a); vec2 d=p.yz-aFlap.yz; p.yz=aFlap.yz+vec2(c*d.x-s*d.y,s*d.x+c*d.y); }
  if(aMisc.w>0.){ float t=aMisc.w; vec2 r=p.yz-aFlap.yz; float l=length(r)+.001; float q=atan(r.y,r.x)*3.;
    p.yz+=vec2(sin(ph*.7-t*3.+q),cos(ph*.6-t*2.6+q))*t*t*.07; p.yz+=r/l*mo*sin(t*2.6)*.22; p.x-=mo*t*.1; }
  p.yz*=1.+sin(ph)*uNeck.y*(1.-smoothstep(-.3,.1,p.x));
  float s=max(0.,uWave.w-p.x), am=pow(s,1.35)*sw;
  p.z+=sin(ph-s*uWave.x*2.2)*am*uWave.y; p.y+=sin(ph*.5-s*uWave.x)*am*uWave.z;
  float h=max(0.,p.x-.3); p.z+=sin(ph*.5-h*1.4)*h*uNeck.x*.8; p.y+=sin(ph*.37-h)*h*uNeck.x*.6;
  p.y+=bd*(p.x*abs(p.x)*.0+p.x*p.x*sign(-p.x)*-.55);
  transformed=p;
  vec4 wp=vec4(p,1.);
  #ifdef USE_INSTANCING
  wp=instanceMatrix*wp;
  #endif
  vWPos=(modelMatrix*wp).xyz;
}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uBlink,uHurt,uFlash,uAngry,uPat,uPatScale,uGlowAmt,uTime,cDark; uniform vec2 uLook; uniform vec4 uCheek;
uniform vec3 cMain,cBelly,cPat,cFin,cShell,cGlow,cEye;
varying vec3 vRest,vSkin,vEyeD,vWPos; varying vec4 vMisc; varying float vHurtI;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
vec2 cell(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=vec2(h21(i+g),h21(i+g+7.7)); float d=length(g+o*.8+.1-f); if(d<a){b=a;a=d;}else if(d<b)b=d; } return vec2(a,b); }
float pattern(vec2 p,float v){ int k=int(uPat+.5); p*=uPatScale;
  if(k==1) return smoothstep(.1,.35,v)*(.65+.35*vn(p*9.));
  if(k==2) return smoothstep(.32,.5,abs(fract(p.x*2.6+sin(p.y*5.)*.07)-.5)+.08);
  if(k==3) return smoothstep(.25,.4,v+.28*sin(p.x*11.));
  if(k==4){ float w=sin(p.x*9.+sin(p.y*16.)*1.1); return smoothstep(.55,.8,abs(w))*smoothstep(-.35,.2,v); }
  if(k==5) return smoothstep(.12,.3,sin(p.x*30.+vn(p*7.)*5.)*.5+v*.9-.15);
  if(k==6){ vec2 c=cell(p*6.5); return smoothstep(.34,.26,c.x)*smoothstep(-.4,.1,v); }
  if(k==7){ vec2 c=cell(p*5.); return smoothstep(.34,.28,c.x)*smoothstep(.12,.2,c.x)*smoothstep(-.35,.1,v); }
  if(k==8){ float n=vn(p*5.)+.5*vn(p*11.); return smoothstep(.72,.84,n)*smoothstep(-.5,.1,v); }
  if(k==9){ vec2 c=cell(p*9.); return smoothstep(.13,.03,c.y-c.x)*smoothstep(-.5,.1,v); }
  if(k==10){ float w=abs(sin(p.x*8.+sin(p.y*9.)*1.6+p.y*7.)); return smoothstep(.2,.04,w); }
  return 0.; }
float gGlow=0.; float gRough=-1.; float gLine=0.;
vec3 creatureColor(){
  float kd=vSkin.z; float v=vSkin.y; vec3 c; float b=abs(vRest.z)>.0?1.:1.;
  if(kd<.5){
    float bl=smoothstep(-.5,.12,v+.12*(vn(vRest.xy*8.)-.5));
    float pt=pattern(vec2(vRest.x,vRest.y*1.3+abs(vRest.z)*.35),v);
    c=mix(cMain*(1.+.12*v),cPat,pt*.82*bl); c=mix(cBelly,c,bl); gLine=pt*bl;
    float d=length(vec2(vRest.x,vRest.y)-uCheek.xy)/max(uCheek.z,.001); c=mix(c,vec3(1.,.36,.42),uCheek.w*smoothstep(1.,.25,d)*step(.02,abs(vRest.z)));
  } else if(kd<1.5){
    float ray=.5+.5*sin(v*24.); c=mix(cMain,cFin,smoothstep(0.,.75,vSkin.x)); c*=.88+.16*ray*vSkin.x; gLine=vSkin.x*ray;
  } else if(kd<2.5){
    float r=.5+.5*sin(vSkin.x*88.); vec2 q=cell(vRest.xz*8.+vRest.y*3.); float plate=smoothstep(.02,.12,q.y-q.x);
    c=mix(cShell*.62,cShell*1.12,r*.7+.3*plate); c=mix(c,cBelly,.22*smoothstep(.2,.95,r)); gLine=1.-r; gRough=.3;
  } else if(kd<3.5) c=vec3(.42,.06,.1);
  else if(kd<4.5){ c=mix(cBelly,vec3(1.,.97,.88),.6)*(.8+.2*vSkin.x); gRough=.25; }
  else {
    vec3 e=normalize(vEyeD); vec3 L=normalize(vec3(uLook.x*.5+.12,uLook.y*.5+.02,1.)); float a=acos(clamp(dot(e,L),-1.,1.));
    c=vec3(.97,.985,1.); vec3 ir=mix(cEye*.55,cEye*1.5,smoothstep(.3,-.5,e.y)); c=mix(c,ir,smoothstep(.93,.88,a)); c=mix(c,cEye*.2,smoothstep(.9,.86,a)*smoothstep(.76,.86,a)); c=mix(c,vec3(.015,.02,.05),smoothstep(.6,.54,a));
    float h=acos(dot(e,normalize(vec3(.42,.5,.85)))); c=mix(c,vec3(1.),smoothstep(.27,.22,h)); float h2=acos(dot(e,normalize(vec3(-.22,-.42,.9)))); c=mix(c,vec3(1.),.75*smoothstep(.15,.1,h2));
    float lid=1.06-2.12*max(uBlink,max(uHurt,vHurtI)*.45); float up=e.y+e.x*uAngry*.75+uAngry*.42*0.8; gRough=.06;
    if(up>lid||(uAngry>.0&&up>.72)){ c=cMain*.86; gRough=.5; if(uBlink>.8) c=mix(c,cMain*.22,smoothstep(.09,.04,abs(e.y+.16-e.x*e.x*.35))*step(abs(e.x),.8)); }
    if(e.z<-.05) c=cMain*.6;
  }
  return c*cDark; }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb=creatureColor();')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if(gRough>=0.) roughnessFactor=gRough;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  float rim=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.6);
  float isEye=step(4.5,vSkin.z);
  totalEmissiveRadiance+=mix(cMain,vec3(.55,.85,1.),.55)*rim*.42*(1.-isEye)*max(cDark,.5);
  float g=max(vMisc.y,gLine*(1.-isEye))*uGlowAmt; totalEmissiveRadiance+=cGlow*g*(.75+.35*sin(uTime*2.4-vRest.x*6.));
  if(vWPos.y<0.){ vec2 q=vWPos.xz*.9+vec2(vWPos.y*.25,0.); float ca=sin(q.x*1.7+uTime*1.1+sin(q.y*2.1+uTime))*sin(q.y*1.9-uTime*.9+sin(q.x*1.3-uTime*.7)); totalEmissiveRadiance+=diffuseColor.rgb*smoothstep(.35,1.,ca)*.35*max(0.,inverseTransformDirection(normal,viewMatrix).y)*smoothstep(-26.,0.,vWPos.y); }
  float hu=max(uHurt,vHurtI); totalEmissiveRadiance=mix(totalEmissiveRadiance,vec3(1.,.12,.1),hu*.55); totalEmissiveRadiance+=vec3(1.,.97,.85)*uFlash*1.6;
}`);
  };
  m.customProgramCacheKey = () => 'creature' + (instanced ? 'I' : '');
  return m;
}
