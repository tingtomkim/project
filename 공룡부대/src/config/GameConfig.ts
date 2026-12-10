/** 게임 밸런스 수치. 난이도를 바꾸고 싶으면 여기만 고치면 된다. */
export const CONFIG = {
  world: {
    length: 2000,        // 정글 월드 총 거리 (m)
    baseSpeed: 12,       // 시작 속도 (m/s)
    maxSpeed: 19,        // 최고 속도
    accel: 0.06,         // 초당 속도 증가량 (시간 기반)
    combatSlow: 0.3,     // 적과 싸울 때 부대 속도 배율
    gravity: -42,
    spawnAhead: 34,      // 플레이어 앞 몇 m 에서 오브젝트를 만들지
    despawnBehind: -16,  // 이보다 뒤로 가면 회수
  },
  player: {
    x: 0,
    scale: 0.92,
    jumpVelocity: 16,
    lowJumpGravity: 1.4, // 점프 키를 일찍 떼면 중력 배율 (짧은 점프)
    coyoteTime: 0.1,
    jumpBuffer: 0.12,
    maxHp: 100,
    invulnTime: 1.2,
    attackRange: 3.8,
    attackDamage: 34,
    attackCooldown: 0.45,
    stompDamage: 60,
    hitHalfWidth: 0.7,
    hitHeight: 1.9,
  },
  squad: { max: 10, detectRange: 17, catchUpSpeed: 14, babyScale: 0.5 },
  obstacle: { damage: 20 },
  enemy: { baseHp: 55, hpGrowth: 130, damage: 14, walkSpeed: 2.2, contact: 1.5, attackCooldown: 1.1, goldMin: 8, goldMax: 14, gemChance: 0.15 },
  camera: { fov: 40, viewWidth: 25, lookAhead: 3, height: 5.4, lookY: 1.9, minDist: 15, maxDist: 34 },
  rewards: { clearGems: 3, fullSquadGold: 50, coinValue: 1, gemValue: 1 },
} as const;

export type Quality = 'high' | 'low';
