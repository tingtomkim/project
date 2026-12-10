import { Group, type Object3D } from 'three';

export interface LayerOptions {
  /** 월드 이동 대비 속도 (1 = 땅과 같은 속도, 작을수록 멀리 있는 느낌) */
  factor: number;
  left: number;
  right: number;
  gapMin: number;
  gapMax: number;
  zMin: number;
  zMax: number;
  y?: number;
  yJitter?: number;
  scaleMin?: number;
  scaleMax?: number;
  spinY?: boolean;
  rand: () => number;
}

/**
 * 시차(Parallax) 레이어. 미리 만든 오브젝트를 왼쪽으로 흘려보내다가
 * 화면 밖(left)으로 나가면 맨 오른쪽 뒤에 다시 붙인다 (생성/삭제 없음 = 풀링).
 * 오른쪽 경계가 화면보다 충분히 밖이라 재배치가 보이지 않는다.
 */
export class ParallaxLayer {
  readonly group = new Group();
  private items: Object3D[] = [];
  private rightmost: number;

  constructor(readonly name: string, private readonly o: LayerOptions, makers: ReadonlyArray<() => Object3D>) {
    this.group.name = `layer_${name}`;
    let x = o.left + o.rand() * o.gapMin, i = 0, last = x;
    while (x < o.right) {
      const obj = makers[i++ % makers.length]();
      this.items.push(obj);
      this.group.add(obj);
      this.place(obj, x);
      last = x;
      x += this.gap();
    }
    this.rightmost = last;
  }

  private gap(): number { return this.o.gapMin + this.o.rand() * (this.o.gapMax - this.o.gapMin); }

  private place(obj: Object3D, x: number): void {
    const o = this.o, r = o.rand;
    obj.position.set(x, (o.y ?? 0) + (r() - 0.5) * (o.yJitter ?? 0), o.zMin + r() * (o.zMax - o.zMin));
    const s = (o.scaleMin ?? 1) + r() * ((o.scaleMax ?? 1) - (o.scaleMin ?? 1));
    obj.scale.setScalar(s);
    if (o.spinY) obj.rotation.y = r() * Math.PI * 2;
  }

  update(scroll: number): void {
    const dx = scroll * this.o.factor;
    if (dx === 0) return;
    this.rightmost -= dx;
    for (const obj of this.items) {
      obj.position.x -= dx;
      if (obj.position.x < this.o.left) {
        this.rightmost += this.gap();
        this.place(obj, this.rightmost);
      }
    }
  }

  get count(): number { return this.items.length; }

  dispose(): void {
    this.group.removeFromParent();
    this.items.length = 0;
  }
}
