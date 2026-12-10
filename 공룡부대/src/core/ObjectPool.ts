/**
 * 오브젝트 풀. 생성/삭제 대신 재사용한다.
 * active 는 배열이라 순회가 빠르고, release 는 swap-remove 로 O(1).
 */
export class ObjectPool<T> {
  readonly active: T[] = [];
  private free: T[] = [];
  private created = 0;

  constructor(
    private readonly factory: () => T,
    private readonly onAcquire: (item: T) => void = () => {},
    private readonly onRelease: (item: T) => void = () => {},
  ) {}

  acquire(): T {
    const item = this.free.pop() ?? (this.created++, this.factory());
    this.active.push(item);
    this.onAcquire(item);
    return item;
  }

  release(item: T): void {
    const i = this.active.indexOf(item);
    if (i < 0) return;
    this.active[i] = this.active[this.active.length - 1];
    this.active.pop();
    this.onRelease(item);
    this.free.push(item);
  }

  /** 조건에 맞는 활성 오브젝트를 회수 (뒤에서부터 돌아서 안전) */
  releaseWhere(pred: (item: T) => boolean): void {
    for (let i = this.active.length - 1; i >= 0; i--) if (pred(this.active[i])) this.release(this.active[i]);
  }

  releaseAll(): void {
    while (this.active.length) this.release(this.active[this.active.length - 1]);
  }

  get totalCreated(): number { return this.created; }

  /** 풀 안의 모든 오브젝트를 정리 */
  dispose(destroy: (item: T) => void): void {
    this.releaseAll();
    for (const item of this.free) destroy(item);
    this.free.length = 0;
  }
}
