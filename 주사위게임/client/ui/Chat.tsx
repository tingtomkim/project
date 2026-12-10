import { useEffect, useRef, useState } from 'react';
import { say } from '../game/Controller';
import { CHAT_MAX, QUICK } from '../net/chat';
import { set, useUI } from '../store';

/** 채팅 목록 + 빠른 채팅 + 입력칸 (대기실·게임 중 공용) */
export function ChatBox({ small }: { small?: boolean }) {
  const u = useUI(), [text, setText] = useState(''), list = useRef<HTMLOListElement>(null);
  useEffect(() => { const l = list.current; if (l) l.scrollTop = l.scrollHeight; }, [u.chat.length]);
  useEffect(() => { if (u.unread) set({ unread: 0 }); }, [u.unread]);
  const send = (t: string) => { if (say(t)) setText(''); };
  return <div className={'chatbox' + (small ? ' small' : '')}>
    <ol ref={list} aria-live="polite" aria-label="채팅">
      {u.chat.length === 0 && <li className="none">아직 대화가 없어요. 인사해 보세요!</li>}
      {u.chat.map(c => <li key={c.key} className={c.u === u.me ? 'mine' : ''}><b>{c.u === u.me ? '나' : c.name}</b><span>{c.text}</span></li>)}
    </ol>
    <div className="quick">{QUICK.map(q => <button key={q} type="button" onClick={() => send(q)}>{q}</button>)}</div>
    <form onSubmit={e => { e.preventDefault(); send(text); }}>
      <input value={text} maxLength={CHAT_MAX} placeholder="하고 싶은 말" aria-label="채팅 입력" autoComplete="off" enterKeyHint="send" onChange={e => setText(e.target.value)} onKeyDown={e => e.stopPropagation()} />
      <button className="btn friend" disabled={!text.trim()}>보내기</button>
    </form>
  </div>;
}
/** 게임 화면: 💬 버튼 + 새 말풍선 잠깐 보여 주기 + 채팅 창 */
export function GameChat() {
  const u = useUI(), [open, setOpen] = useState(false), [toast, setToast] = useState<string | null>(null), last = u.chat.at(-1), seen = useRef(last?.key);
  useEffect(() => {
    if (!last || last.key === seen.current) return; seen.current = last.key;
    if (open || last.u === u.me) return;
    setToast(`${last.name}: ${last.text}`); const t = setTimeout(() => setToast(null), 4000); return () => clearTimeout(t);
  }, [last?.key, open]);
  if (!u.online) return null;
  return <>
    <button className="chatbtn" onClick={() => { setOpen(true); setToast(null); }} aria-label="채팅">💬{u.unread > 0 && !open && <i>{u.unread > 9 ? '9+' : u.unread}</i>}</button>
    {toast && !open && <button className="chattoast" onClick={() => { setOpen(true); setToast(null); }}>{toast}</button>}
    {open && <div className="modal chatmodal" onClick={e => { if (e.target === e.currentTarget) setOpen(false); }}><div className="panel">
      <header><h2>💬 채팅</h2><button className="back" onClick={() => setOpen(false)} aria-label="닫기">✕</button></header>
      <ChatBox />
    </div></div>}
  </>;
}
