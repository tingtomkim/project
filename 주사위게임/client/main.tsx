import { createRoot } from 'react-dom/client';
import './ui/main.css';
import { App } from './ui/App';
// 3D 간판·이름표도 같은 글꼴로 그리도록 글꼴을 먼저 읽는다 (최대 1.5초)
void Promise.race([document.fonts.load('40px Jua', '화장실 ABC'), new Promise(r => setTimeout(r, 1500))]).catch(() => {}).then(() => createRoot(document.getElementById('root')!).render(<App />));
