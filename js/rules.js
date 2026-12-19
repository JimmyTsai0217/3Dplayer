// 第 1 關「彩虹荷葉池」規則（純函式，不碰 DOM，方便用 node --test 測試）

export const COLORS = ['red', 'orange', 'yellow', 'green', 'blue'];

// 星芽：只能踩黃色；星辰：依序踩 紅 → 橙 → 黃，循環
export const MODES = {
  sprout: { name: '星芽模式', goal: 10, rule: '只能踩黃色荷葉', sequence: ['yellow'], stars: [700, 1400, 2000] },
  star:   { name: '星辰模式', goal: 12, rule: '依序踩 紅 → 橙 → 黃，避開調皮青蛙', sequence: ['red', 'orange', 'yellow'], stars: [900, 1800, 2600] },
};

export const BASE_POINTS = 100;        // 基礎積分
export const LIGHTNING_WINDOW = 3.0;   // 閃電獎勵：題目出現 3 秒內完成
export const LIGHTNING_POINTS = 50;    // 極速之星加分（暫定值）
export const TIME_LIMIT = 90;          // 單局秒數（企畫書：60～90 秒）

// 連擊倍率：連續正確 3 次 ×1.5、5 次 ×2、8 次 ×3
export function comboMultiplier(combo) {
  if (combo >= 8) return 3;
  if (combo >= 5) return 2;
  if (combo >= 3) return 1.5;
  return 1;
}

// 目前這一步需要的顏色（星芽固定黃；星辰依 stepIndex 循環）
export function requiredColor(mode, stepIndex) {
  const seq = MODES[mode].sequence;
  return seq[stepIndex % seq.length];
}

// 判斷踩下的荷葉是否正確
// pad: { color, blocked }；blocked 代表青蛙正壓在荷葉上
export function judgeStep(mode, stepIndex, pad) {
  if (pad.blocked) return false;
  return pad.color === requiredColor(mode, stepIndex);
}

// 單次正確踩踏得分；combo 為「含本次在內」的連擊數
export function stepScore(combo, elapsedSinceRound) {
  const mult = comboMultiplier(combo);
  let points = Math.round(BASE_POINTS * mult);
  const lightning = elapsedSinceRound <= LIGHTNING_WINDOW;
  if (lightning) points += LIGHTNING_POINTS;
  return { points, mult, lightning };
}

// 依總分結算星等：0 = 未過關（時間到且未達目標）
export function starsFor(mode, score, cleared) {
  if (!cleared) return 0;
  const [s1, s2, s3] = MODES[mode].stars;
  if (score >= s3) return 3;
  if (score >= s2) return 2;
  if (score >= s1) return 1;
  return 1; // 過關最低保底 1 星
}

// 通用星等：thresholds = [1★, 2★, 3★]；未過關為 0，過關最低 1 星（各關共用）
export function starsBy(thresholds, score, cleared) {
  if (!cleared) return 0;
  const [s1, s2, s3] = thresholds;
  if (score >= s3) return 3;
  if (score >= s2) return 2;
  if (score >= s1) return 1;
  return 1;
}
