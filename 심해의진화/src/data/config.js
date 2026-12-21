// 게임 전체 설정값. 난이도나 느낌을 바꾸고 싶으면 이 파일의 숫자만 고치면 됩니다.
export const CONFIG = {
  saveKey: 'abyss-evolution-v1',
  maxLevel: 100,

  player: {
    // 진화 단계별 몸길이(바다 단위). 카메라는 이 길이에 맞춰 멀어집니다.
    length: [1.5, 1.9, 2.3, 2.8, 3.4, 4.1, 4.9, 5.8, 6.8, 8.2],
    speed: 7.2, speedPerStage: 0.75, accel: 5.5,
    dashSpeed: 2.4, dashTime: 0.32, dashCooldown: 1.1,
    biteCooldown: 0.42, biteDamage: 12, biteDamagePerLevel: 1.3,
    hp: 100, hpPerLevel: 4, healPerFood: 0.7,
    hurtInvincible: 1.1,
  },

  oxygen: {
    max: 100, maxPerStage: 6,
    drain: 1.8,          // 물속에서 1초마다 줄어드는 양
    recover: 45,         // 수면에서 1초마다 차오르는 양
    surfaceDepth: 0.75,  // 이 깊이보다 위로 올라오면 숨을 쉼
    damage: 9,           // 산소 0일 때 1초마다 줄어드는 체력
    bubble: 22,          // 해저 공기방울 하나가 채워 주는 양
  },

  // 연속으로 먹기: window초 안에 이어 먹으면 콤보, step번마다 먹이 값 +bonus
  combo: { window: 1.7, step: 10, bonus: 0.1, max: 1.5 },

  // 게임 오버 후: 'stage' = 지금 진화 단계의 첫 레벨부터, 'start' = Lv.1부터
  restartFrom: 'stage',
  revivePerRun: 1,        // 한 판에 부활할 수 있는 횟수(보상형 광고 자리)
  bonusFeedCooldown: 180, // 보너스 먹이 버튼 대기 시간(초, 보상형 광고 자리)

  // 화면 주변에 유지할 먹이 수, 진화 단계별 공격 생물 수
  fauna: { prey: 70, preyMobile: 52, enemies: [2, 3, 3, 4, 4, 5, 5, 6, 6, 7] },
};
