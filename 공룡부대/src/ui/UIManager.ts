import { SPECIES, speciesById, type SpeciesId } from '../characters/SpeciesData';
import type { RunStats } from '../core/GameState';
import type { SaveData, Settings, UpgradeId } from '../save/SaveManager';

export type ScreenId = 'loading' | 'menu' | 'dex' | 'upgrade' | 'settings' | 'pause' | 'result' | 'none';

export interface UIActions {
  friends(): void;
  start(): void;
  pause(): void;
  resume(): void;
  restart(): void;
  menu(): void;
  attack(): void;
  openScreen(id: 'dex' | 'upgrade' | 'settings'): void;
  toggleSetting(key: keyof Settings): void;
  buyUpgrade(id: UpgradeId): void;
  resetSave(): void;
  click(): void;
}

export interface ResultInfo {
  cleared: boolean;
  stats: RunStats;
  score: number;
  newBest: boolean;
  totalGold: number;
}

const UPGRADES: { id: UpgradeId; icon: string; name: string; desc: (lv: number) => string }[] = [
  { id: 'hp', icon: '❤️', name: '튼튼한 몸', desc: lv => `최대 체력 +15 (지금 +${lv * 15})` },
  { id: 'bite', icon: '🦷', name: '강한 턱', desc: lv => `렉스 대장 물기·밟기 피해 +20% (지금 +${lv * 20}%)` },
  { id: 'squad', icon: '🦕', name: '부대 훈련', desc: lv => `동료 공격력 +15% (지금 +${lv * 15}%)` },
];

/**
 * DOM UI. 버튼은 data-act 속성 하나로 연결한다.
 * 리스너는 AbortController 하나에 묶여 있어서 dispose() 한 번으로 모두 해제된다.
 */
export class UIManager {
  private abort = new AbortController();
  private screens = new Map<string, HTMLElement>();
  private hud: HTMLElement;
  private hudCache = new Map<string, string>();
  private toastBox: HTMLElement;
  private fpsEl: HTMLElement;
  private flash: HTMLElement;
  private thumbs = new Map<SpeciesId, string>();
  current: ScreenId = 'loading';

  constructor(private readonly root: HTMLElement, private readonly act: UIActions) {
    for (const el of root.querySelectorAll<HTMLElement>('section.screen')) this.screens.set(el.id, el);
    this.hud = this.q('#hud');
    this.toastBox = this.q('#toasts');
    this.fpsEl = this.q('#fps');
    this.flash = this.q('#hurt-flash');
    const signal = this.abort.signal;
    root.addEventListener('click', e => this.onClick(e), { signal });
    // 공격 버튼은 click 보다 빠른 pointerdown 으로 (모바일 반응성)
    this.q('.attack-btn').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.act.attack(); }, { signal });
  }

  private q<T extends HTMLElement = HTMLElement>(sel: string): T {
    const el = this.root.querySelector<T>(sel);
    if (!el) throw new Error(`UI element missing: ${sel}`);
    return el;
  }

  private onClick(e: MouseEvent): void {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-act],[data-setting],[data-upgrade]');
    if (!btn || (btn as HTMLButtonElement).disabled) return;
    const a = btn.dataset.act;
    if (a !== 'attack') this.act.click();
    if (btn.dataset.setting) return this.act.toggleSetting(btn.dataset.setting as keyof Settings);
    if (btn.dataset.upgrade) return this.act.buyUpgrade(btn.dataset.upgrade as UpgradeId);
    switch (a) {
      case 'start': this.act.start(); break;
      case 'friends': this.act.friends(); break;
      case 'pause': this.act.pause(); break;
      case 'resume': this.act.resume(); break;
      case 'restart': this.act.restart(); break;
      case 'menu': case 'back': this.act.menu(); break;
      case 'dex': case 'upgrade': case 'settings': this.act.openScreen(a); break;
      case 'reset': this.act.resetSave(); break;
    }
  }

  show(id: ScreenId): void {
    this.current = id;
    for (const [sid, el] of this.screens) el.classList.toggle('show', sid === id);
    const focus = id === 'none' ? null : this.screens.get(id)?.querySelector<HTMLElement>('.btn.primary, .close');
    focus?.focus({ preventScroll: true });
  }

  setHud(visible: boolean): void {
    this.hud.hidden = !visible;
    if (visible) { this.hudCache.clear(); this.q('[data-hud="tutorial"]').classList.remove('gone'); }
  }

  setLoading(p: number): void { this.q('.load-bar i').style.width = `${Math.round(p * 100)}%`; }

  setThumbnails(t: Map<SpeciesId, string>): void { this.thumbs = t; }

  refreshMenu(save: SaveData): void {
    for (const el of this.root.querySelectorAll<HTMLElement>('[data-menu]')) {
      const k = el.dataset.menu;
      el.textContent = k === 'gold' ? save.gold.toLocaleString() : k === 'gems' ? String(save.gems) : Math.floor(save.best.distance).toLocaleString();
    }
  }

  renderDex(save: SaveData): void {
    const grid = this.q('#dex-grid');
    grid.replaceChildren(...SPECIES.map(s => {
      const count = save.rescued[s.id] ?? 0;
      const known = s.role !== 'ally' || count > 0;
      const card = document.createElement('article');
      card.className = `dex-card ${s.role}${known ? '' : ' locked'}`;
      const img = document.createElement('img');
      img.alt = known ? s.name : '아직 만나지 못한 공룡';
      img.src = this.thumbs.get(s.id) ?? '';
      const tag = s.role === 'hero' ? '주인공' : s.role === 'enemy' ? '적' : `구출 ${count}회`;
      const body = document.createElement('div');
      body.innerHTML = `<h3></h3><span class="tag"></span><p></p>${s.role === 'ally' ? `<small>공격 ${s.stats.damage} · 사거리 ${s.stats.range} · 속도 ${s.stats.speed}</small>` : ''}`;
      body.querySelector('h3')!.textContent = known ? s.name : '???';
      body.querySelector('.tag')!.textContent = tag;
      body.querySelector('p')!.textContent = known ? s.desc : '정글에서 구출하면 도감에 올라가요.';
      card.append(img, body);
      return card;
    }));
  }

  renderUpgrades(save: SaveData, cost: (id: UpgradeId) => number): void {
    this.refreshMenu(save);
    const list = this.q('#upgrade-list');
    list.replaceChildren(...UPGRADES.map(u => {
      const lv = save.upgrades[u.id], max = lv >= 5, c = cost(u.id);
      const row = document.createElement('div');
      row.className = 'upgrade';
      row.innerHTML = `<em>${u.icon}</em><div><h3></h3><p></p><div class="pips">${'<i class="on"></i>'.repeat(lv)}${'<i></i>'.repeat(5 - lv)}</div></div>`;
      row.querySelector('h3')!.textContent = `${u.name} Lv.${lv}`;
      row.querySelector('p')!.textContent = u.desc(lv);
      const b = document.createElement('button');
      b.className = 'btn small primary';
      b.dataset.upgrade = u.id;
      b.disabled = max || save.gold < c;
      b.textContent = max ? '최대' : `🪙 ${c}`;
      row.append(b);
      return row;
    }));
  }

  renderSettings(s: Settings): void {
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-setting]')) {
      const k = b.dataset.setting as keyof Settings;
      const v = s[k];
      b.textContent = k === 'quality' ? (v === 'high' ? '높음' : '낮음') : v ? '켜짐' : '꺼짐';
      b.classList.toggle('on', v === true || v === 'high');
    }
  }

  private setHudText(key: string, text: string): void {
    if (this.hudCache.get(key) === text) return;
    this.hudCache.set(key, text);
    const el = this.hud.querySelector<HTMLElement>(`[data-hud="${key}"]`);
    if (el) el.textContent = text;
  }

  updateHud(s: RunStats, length: number): void {
    this.setHudText('gold', s.gold.toLocaleString());
    this.setHudText('gems', String(s.gems));
    this.setHudText('squad', String(s.squad));
    this.setHudText('dist', `${Math.floor(s.distance)} / ${length} m`);
    const hpKey = `${Math.ceil(s.hp)}/${s.maxHp}`;
    if (this.hudCache.get('hp') !== hpKey) {
      this.hudCache.set('hp', hpKey);
      const k = s.hp / s.maxHp;
      const fill = this.q('.hp-fill');
      fill.style.width = `${k * 100}%`;
      fill.classList.toggle('low', k < 0.35);
      this.q('.hp-text').textContent = `${Math.ceil(s.hp)} / ${s.maxHp}`;
      this.q('.hp').setAttribute('aria-valuenow', String(Math.ceil(s.hp)));
    }
    const pk = (Math.floor(s.progress * 400) / 4).toFixed(2);
    if (this.hudCache.get('prog') !== pk) {
      this.hudCache.set('prog', pk);
      this.q('.progress .fill').style.width = `${pk}%`;
      this.q('.progress .marker').style.left = `${pk}%`;
    }
    if (s.time > 6) this.q('[data-hud="tutorial"]').classList.add('gone');
  }

  showResult(r: ResultInfo): void {
    const s = r.stats;
    this.q('#result-title').textContent = r.cleared ? '🎉 정글 월드 클리어!' : '😵 게임 오버';
    this.q('#result').classList.toggle('fail', !r.cleared);
    this.q('#result-best').hidden = !r.newBest;
    const rows: [string, string][] = [
      ['달린 거리', `${Math.floor(s.distance).toLocaleString()} m`],
      ['획득 골드', `🪙 ${s.gold.toLocaleString()}`],
      ['획득 보석', `💎 ${s.gems}`],
      ['구출한 공룡', `🦕 ${s.rescued.length} 마리`],
      ['물리친 랩터', `${s.kills} 마리`],
      ['점수', r.score.toLocaleString()],
      ['보유 골드', `🪙 ${r.totalGold.toLocaleString()}`],
    ];
    this.q('#result-stats').replaceChildren(...rows.flatMap(([k, v]) => {
      const dt = document.createElement('dt'); dt.textContent = k;
      const dd = document.createElement('dd'); dd.textContent = v;
      return [dt, dd];
    }));
    const box = this.q('#result-rescued');
    box.replaceChildren(...s.rescued.map(id => {
      const img = document.createElement('img');
      img.src = this.thumbs.get(id) ?? '';
      img.alt = img.title = speciesById(id).name;
      return img;
    }));
    this.show('result');
  }

  toast(text: string, kind: 'good' | 'bad' | 'info' = 'info'): void {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = text;
    this.toastBox.append(el);
    while (this.toastBox.children.length > 3) this.toastBox.firstElementChild?.remove();
    setTimeout(() => el.classList.add('out'), 2200);
    setTimeout(() => el.remove(), 2700);
  }

  hurtFlash(): void {
    this.flash.classList.remove('on');
    void this.flash.offsetWidth; // 애니메이션 재시작
    this.flash.classList.add('on');
  }

  setFps(fps: number | null): void {
    this.fpsEl.hidden = fps === null;
    if (fps !== null) this.fpsEl.textContent = `${fps} FPS`;
  }

  dispose(): void {
    this.abort.abort();
    this.toastBox.replaceChildren();
  }
}
