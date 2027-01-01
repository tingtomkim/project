/** 채팅 글 다듬기: 길이 제한, 줄바꿈 제거, 나쁜 말 가리기 (어린이 게임) */
export const CHAT_MAX = 40;
const BAD = ['시발', '씨발', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '개새', '새끼', '지랄', 'ㅈㄹ', '꺼져', '닥쳐', '미친', 'ㅁㅊ', '존나', 'ㅈㄴ', '좆', '엿먹', 'fuck', 'shit'];
const BAD_RE = new RegExp(BAD.map(w => [...w].join('[\\s.]*')).join('|'), 'gi');
export function cleanChat(s: unknown): string {
  return String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX).replace(BAD_RE, m => '♡'.repeat(Math.min(3, m.length)));
}
/** 빠른 채팅 */
export const QUICK = ['👋 안녕!', '🦖 보스 잡자!', '🙏 도와줘!', '💪 화이팅!', '😂 ㅋㅋㅋ', '👍 잘했어!', '🏃 이쪽으로 와!', '🔁 한 판 더!'];
