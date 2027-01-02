import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** 색감 보정: 채도·대비를 살짝 올리고 가장자리를 어둡게 (동화책 같은 따뜻한 느낌) */
const Grade = {
  uniforms: { tDiffuse: { value: null }, uSat: { value: 1.12 }, uCon: { value: 1.06 }, uWarm: { value: 0.025 }, uVig: { value: 0.32 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSat, uCon, uWarm, uVig; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = mix(vec3(l), c.rgb, uSat);
      c.rgb = (c.rgb - 0.5 * l) * uCon + 0.5 * l * (2.0 - uCon);
      c.rgb += vec3(uWarm, uWarm * 0.4, -uWarm);
      vec2 d = vUv - 0.5; c.rgb *= 1.0 - uVig * smoothstep(0.25, 0.85, dot(d, d) * 2.2);
      gl_FragColor = c;
    }`,
};

/**
 * 화면 후처리: 그래픽 설정 '높음' 이상에서만 켠다 (모바일 기본 '낮음'은 그대로 빠르게).
 * 높음: 빛 번짐(스킬·용암이 빛남) + 색감 보정 · 최고: 여기에 구석 그림자(GTAO)
 */
export class Post {
  private composer: EffectComposer | null = null; private render!: RenderPass; private bloom!: UnrealBloomPass; private ao: GTAOPass | null = null;
  private lv = -1; private w = 1; private h = 1; env: THREE.Texture;
  constructor(private r: THREE.WebGLRenderer) {
    // 은은한 주변 반사광: 공룡 피부·돌·물이 입체적으로 보인다
    const pm = new THREE.PMREMGenerator(r); this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
  }
  /** 장면마다 환경광을 붙인다 (밝기는 낮게: 기존 햇빛·하늘빛이 주인공) */
  light(s: THREE.Scene, k = 0.28) { if (s.environment !== this.env) { s.environment = this.env; s.environmentIntensity = k; } }
  setSize(w: number, h: number) { this.w = w; this.h = h; this.composer?.setSize(w, h); this.ao?.setSize(w, h); }
  /** 품질이 바뀌면 다시 만든다 */
  setLevel(lv: number) {
    if (lv === this.lv) return; this.lv = lv; this.composer?.dispose(); this.composer = null; this.ao = null;
    if (lv < 2) return;
    const rt = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, samples: 4 });
    const c = new EffectComposer(this.r, rt), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera();
    this.render = new RenderPass(sc, cam); c.addPass(this.render);
    if (lv >= 3) { this.ao = new GTAOPass(sc, cam, this.w, this.h); this.ao.blendIntensity = 0.7; this.ao.updateGtaoMaterial({ radius: 0.6, distanceFallOff: 1, thickness: 1 }); c.addPass(this.ao); }
    this.bloom = new UnrealBloomPass(new THREE.Vector2(this.w, this.h), 0.38, 0.55, 0.92); c.addPass(this.bloom);
    c.addPass(new OutputPass()); c.addPass(new ShaderPass(Grade));
    c.setSize(this.w, this.h); this.composer = c;
  }
  draw(s: THREE.Scene, cam: THREE.Camera) {
    if (!this.composer) { this.r.render(s, cam); return; }
    this.render.scene = s; this.render.camera = cam;
    if (this.ao) { this.ao.scene = s; this.ao.camera = cam as THREE.PerspectiveCamera; }
    this.composer.render();
  }
}
