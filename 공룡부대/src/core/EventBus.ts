type Handler<T> = (payload: T) => void;

/** 타입이 지정된 아주 작은 이벤트 버스. on() 이 해제 함수를 돌려줘서 중복 등록/누수를 막는다. */
export class EventBus<E extends object> {
  private handlers = new Map<keyof E, Set<Handler<never>>>();

  on<K extends keyof E>(key: K, h: Handler<E[K]>): () => void {
    let set = this.handlers.get(key);
    if (!set) this.handlers.set(key, (set = new Set()));
    set.add(h as Handler<never>);
    return () => set.delete(h as Handler<never>);
  }

  emit<K extends keyof E>(key: K, payload: E[K]): void {
    const set = this.handlers.get(key);
    if (!set) return;
    for (const h of set) (h as Handler<E[K]>)(payload);
  }

  clear(): void { this.handlers.clear(); }
}
