/** 이름 뒤 조사: josa('렉시', '이', '가') -> '렉시가' */
export function josa(name: string, withBatchim: string, without: string) {
  const c = name.charCodeAt(name.length - 1) - 0xac00;
  return name + (c >= 0 && c < 11172 && c % 28 ? withBatchim : without);
}
