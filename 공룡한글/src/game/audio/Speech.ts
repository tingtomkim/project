import type { Lang } from '../../data/learn';

/** 브라우저 내장 음성(무료). 지원하지 않는 기기에서는 조용히 넘어간다. */
export class Speech {
  on = true;
  private synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
  constructor() { this.synth?.getVoices(); }
  say(parts: [string, Lang][], interrupt = true) {
    const s = this.synth; if (!s || !this.on) return;
    if (interrupt) s.cancel();
    for (const [text, lang] of parts) {
      const u = new SpeechSynthesisUtterance(text); u.lang = lang; u.rate = .92; u.pitch = 1.2;
      const v = s.getVoices().find(x => x.lang.replace('_', '-').startsWith(lang.slice(0, 2))); if (v) u.voice = v;
      s.speak(u);
    }
  }
  ko(text: string, interrupt = true) { this.say([[text, 'ko-KR']], interrupt); }
  stop() { this.synth?.cancel(); }
}
