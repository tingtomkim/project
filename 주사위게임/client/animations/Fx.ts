import * as T from 'three';
/** 작은 알갱이 효과 (먼지·물보라·색종이) */
export class Fx {
  private n = 260; private mesh: T.InstancedMesh; private p: { v: T.Vector3; pos: T.Vector3; life: number; max: number; s: number; g: number }[] = []; private i = 0; private m = new T.Object3D();
  constructor(scene: T.Scene) {
    this.mesh = new T.InstancedMesh(new T.IcosahedronGeometry(.5, 0), new T.MeshBasicMaterial(), this.n); this.mesh.frustumCulled = false;
    for (let i = 0; i < this.n; i++) { this.p.push({ v: new T.Vector3(), pos: new T.Vector3(), life: 0, max: 1, s: 0, g: 9 }); this.mesh.setColorAt(i, new T.Color(1, 1, 1)); }
    scene.add(this.mesh);
  }
  burst(at: T.Vector3, colors: number[], n: number, speed = 4, size = .25, g = 9, life = .9) {
    for (let k = 0; k < n; k++) {
      const i = this.i = (this.i + 1) % this.n, q = this.p[i], a = Math.random() * 6.28;
      q.pos.copy(at); q.v.set(Math.cos(a) * speed * Math.random(), speed * (.5 + Math.random()), Math.sin(a) * speed * Math.random()); q.life = q.max = life * (.6 + Math.random() * .7); q.s = size * (.5 + Math.random()); q.g = g;
      this.mesh.setColorAt(i, new T.Color(colors[k % colors.length]));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  update(dt: number) {
    for (let i = 0; i < this.n; i++) {
      const q = this.p[i]; q.life -= dt; if (q.life > 0) { q.v.y -= q.g * dt; q.pos.addScaledVector(q.v, dt); }
      this.m.position.copy(q.pos); this.m.rotation.set(q.life * 7, q.life * 5, i); this.m.scale.setScalar(q.life > 0 ? q.s * Math.min(1, q.life / q.max * 2) : 0); this.m.updateMatrix(); this.mesh.setMatrixAt(i, this.m.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
