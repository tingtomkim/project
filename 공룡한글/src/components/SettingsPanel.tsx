import { useState } from 'react';
import type { Game } from '../game/core/Game';
import { saves, type Settings } from '../game/save/SaveManager';
import { getUI, setUI } from '../store';

export function SettingsPanel({ game }: { game: Game }) {
  const [s, set] = useState<Settings>({ ...saves.data.settings }), [ask, setAsk] = useState(false);
  const up = (p: Partial<Settings>) => { const n = { ...s, ...p }; set(n); Object.assign(saves.data.settings, n); saves.save(); p.quality ? game.applySettings() : game.audio.volumes(n.sfx, n.bgm); };
  const slider = (k: 'sfx' | 'bgm' | 'sens', label: string, max = 1) => <label>{label}<input type="range" min={k === 'sens' ? .3 : 0} max={max} step={.05} value={s[k]} onChange={e => up({ [k]: +e.target.value })} /></label>;
  return (
    <div className="modal" onClick={e => e.target === e.currentTarget && setUI({ settingsOpen: false })}>
      <div className="panel">
        <h2>설정</h2>
        {slider('sfx', '효과음')}{slider('bgm', '배경음악')}{slider('sens', '카메라 감도', 2)}
        <label>그래픽<select value={s.quality} onChange={e => up({ quality: e.target.value as Settings['quality'] })}><option value="auto">자동</option><option value="high">높음</option><option value="low">낮음 (빠름)</option></select></label>
        <label>말소리<input type="checkbox" checked={s.voice} onChange={e => { up({ voice: e.target.checked }); game.speech.on = e.target.checked; }} /></label>
        <label>진동<input type="checkbox" checked={s.vibrate} onChange={e => up({ vibrate: e.target.checked })} /></label>
        {getUI().screen !== 'play' && (ask
          ? <div className="ask"><p>모든 괴수의 레벨과 기록이 사라져요. 정말 초기화할까요?</p><button className="btn danger" onClick={() => { saves.resetAll(); location.reload(); }}>모두 초기화</button><button className="btn" onClick={() => setAsk(false)}>취소</button></div>
          : <button className="btn ghost" onClick={() => setAsk(true)}>게임 초기화</button>)}
        <button className="btn primary" onClick={() => setUI({ settingsOpen: false })}>닫기</button>
      </div>
    </div>
  );
}
