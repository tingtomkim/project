// 물속 안개와 물결. Three.js 기본 안개를 "물의 깊이에 따라 색이 달라지는 안개"로 바꿉니다.
import * as THREE from 'three';
import { SHARED } from '../creatures/material.js';

export const WATER_GLSL = `
vec3 abyssWater(vec3 base,float y){ float d=smoothstep(2.,-58.,y); return mix(mix(base,vec3(.62,.93,.97),smoothstep(-9.,1.,y)*.35),base*vec3(.07,.24,.42),pow(d,.8)); }`;
export const WAVE_GLSL = `
float waveH(vec2 p,float t){ return sin(p.x*.35+t*1.1+p.y*.13)*.16+sin(p.x*.93-t*1.5+p.y*.4)*.07+sin(p.y*.5+t*.8)*.06; }`;
export const waveY = (x, t) => Math.sin(x * .35 + t * 1.1) * .16 + Math.sin(x * .93 - t * 1.5) * .07 + Math.sin(t * .8) * .06;

let done = false;
export function installWaterFog() {
  if (done) return; done = true; const S = THREE.ShaderChunk;
  S.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying float vFogY;\n#endif';
  S.fog_vertex = `#ifdef USE_FOG
  vFogDepth=-mvPosition.z; vec4 fogWp=vec4(transformed,1.);
  #ifdef USE_INSTANCING
  fogWp=instanceMatrix*fogWp;
  #endif
  vFogY=(modelMatrix*fogWp).y;
#endif`;
  S.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying float vFogY; uniform float fogNear; uniform float fogFar;\n' + WATER_GLSL + '\n#endif';
  S.fog_fragment = `#ifdef USE_FOG
  float fogD=max(0.,vFogDepth-fogNear);
  if(vFogY<.3){ float f=1.-exp(-fogD/fogFar*2.6); vec3 wc=abyssWater(fogColor,vFogY); float dim=smoothstep(0.,-62.,vFogY); gl_FragColor.rgb=mix(gl_FragColor.rgb*mix(vec3(1.),vec3(.5,.72,.9),dim),wc,f); }
  else gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.74,.91,1.),(1.-exp(-fogD/fogFar*.5)));
#endif`;
}

// 햇빛이 바닥에 어른거리는 무늬를 재질에 더함. sway: 해초처럼 흔들림
export function underwater(mat, { caustic = .5, sway = 0 } = {}) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = SHARED.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vWp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{ vec4 w=vec4(transformed,1.); float ph=0.;
 #ifdef USE_INSTANCING
 w=instanceMatrix*w; ph=instanceMatrix[3].x*1.3+instanceMatrix[3].z;
 #endif
 ${sway ? `float k=position.y*position.y*${sway.toFixed(3)}; transformed.x+=sin(uTime*1.2+ph+position.y*1.6)*k; transformed.z+=cos(uTime*.9+ph+position.y)*k*.6;` : ''}
 vWp=(modelMatrix*w).xyz; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vWp;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if(vWp.y<0.){ vec2 q=vWp.xz*.55; float c=0.; for(int i=0;i<3;i++){ q+=vec2(sin(q.y*1.5+uTime*.8+float(i)),cos(q.x*1.4-uTime*.7+float(i)*2.)); c+=abs(sin(q.x+q.y)); } c=pow(max(0.,1.-c/2.1),2.2);
 float up=max(0.,inverseTransformDirection(normal,viewMatrix).y); totalEmissiveRadiance+=diffuseColor.rgb*vec3(.8,1.,.95)*c*up*${(caustic * 2.6).toFixed(2)}*smoothstep(-48.,-2.,vWp.y); }`);
  };
  mat.customProgramCacheKey = () => `uw${caustic}_${sway}`;
  return mat;
}
