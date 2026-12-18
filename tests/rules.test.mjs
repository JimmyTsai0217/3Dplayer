// 規則單元測試：node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comboMultiplier, requiredColor, judgeStep, stepScore, starsFor, LIGHTNING_POINTS } from '../js/rules.js';

test('連擊倍率：1–2 次 ×1、3–4 次 ×1.5、5–7 次 ×2、8 次以上 ×3', () => {
  assert.equal(comboMultiplier(1), 1);
  assert.equal(comboMultiplier(2), 1);
  assert.equal(comboMultiplier(3), 1.5);
  assert.equal(comboMultiplier(4), 1.5);
  assert.equal(comboMultiplier(5), 2);
  assert.equal(comboMultiplier(7), 2);
  assert.equal(comboMultiplier(8), 3);
  assert.equal(comboMultiplier(20), 3);
});

test('星芽模式固定要踩黃色；星辰模式依 紅→橙→黃 循環', () => {
  assert.equal(requiredColor('sprout', 0), 'yellow');
  assert.equal(requiredColor('sprout', 5), 'yellow');
  assert.deepEqual(
    [0, 1, 2, 3, 4].map(i => requiredColor('star', i)),
    ['red', 'orange', 'yellow', 'red', 'orange'],
  );
});

test('判定：顏色正確且沒被青蛙壓住才算對', () => {
  assert.equal(judgeStep('sprout', 0, { color: 'yellow', blocked: false }), true);
  assert.equal(judgeStep('sprout', 0, { color: 'red', blocked: false }), false);
  assert.equal(judgeStep('star', 0, { color: 'red', blocked: false }), true);
  assert.equal(judgeStep('star', 0, { color: 'red', blocked: true }), false); // 青蛙擋住
});

test('基礎 +100，乘上連擊倍率', () => {
  assert.equal(stepScore(1, 10).points, 100);
  assert.equal(stepScore(3, 10).points, 150);
  assert.equal(stepScore(5, 10).points, 200);
  assert.equal(stepScore(8, 10).points, 300);
});

test('閃電獎勵：題目出現 3 秒內完成才加分，超過不加', () => {
  const fast = stepScore(1, 2.5);
  assert.equal(fast.lightning, true);
  assert.equal(fast.points, 100 + LIGHTNING_POINTS);
  const slow = stepScore(1, 3.2);
  assert.equal(slow.lightning, false);
  assert.equal(slow.points, 100);
});

test('星等：未過關為 0；過關最低 1 星，依門檻遞增', () => {
  assert.equal(starsFor('sprout', 9999, false), 0);
  assert.equal(starsFor('sprout', 0, true), 1);
  assert.equal(starsFor('sprout', 1400, true), 2);
  assert.equal(starsFor('sprout', 2000, true), 3);
  assert.equal(starsFor('star', 1800, true), 2);
  assert.equal(starsFor('star', 2600, true), 3);
});
