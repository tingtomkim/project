/** 스토어용 앱에서 together.ts 대신 들어가는 빈 모듈: 온라인·채팅 코드와 Firebase 를 통째로 뺀다 */
import type { openTogether as Open, Together as T } from './together';
export type Together = T;
export const openTogether: typeof Open = () => { throw new Error('이 앱에는 온라인 기능이 없습니다'); };
