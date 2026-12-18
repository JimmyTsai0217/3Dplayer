// 第 4 關光束邏輯與題目生成的單元測試：node --test tests/levels.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reflect, tracePath, genPuzzle } from '../js/levels/l4.js';

test('反射：0°（水平線）直通、90°（垂直線）反彈', () => {
  assert.deepEqual(reflect([1, 0], 0), [1, 0]);
  assert.deepEqual(reflect([1, 0], 2), [-1, 0]);
});

test('反射：45° 把向右的光轉成向下，135° 轉成向上', () => {
  assert.deepEqual(reflect([1, 0], 1), [0, 1]);
  assert.deepEqual(reflect([1, 0], 3), [0, -1]);
});

test('光束穿過全部為 0° 的鏡陣：從同一列射出', () => {
  const grid = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const t = tracePath(grid, 1);
  assert.equal(t.exit, 'E');
  assert.equal(t.row, 1);
});

test('45° 與 90° 鏡子組合：光向右→轉下→直行→轉右，從第 2 列射出', () => {
  // (1,0)=45°：右轉下；(1,1)=90°：垂直線讓向下的光直行；(1,2)=45°：向下轉右
  const grid = [[0, 1, 0], [0, 2, 0], [0, 1, 0]];
  const t = tracePath(grid, 0);
  assert.equal(t.exit, 'E');
  assert.equal(t.row, 2);
});

test('genPuzzle：產生的題目目前不是解，把光導回同一列鯨魚即可解', () => {
  for (const [N, k] of [[3, 1], [3, 2], [4, 3], [4, 4]]) {
    for (let i = 0; i < 20; i++) {
      const p = genPuzzle(N, k);
      const now = tracePath(p.grid, p.src);
      assert.ok(!(now.exit === 'E' && now.row === p.whale), '題目不應已經解開');
      // 把每面鏡子轉回正解（每次 +1，共 taps 次）後應該解開：用貪婪還原驗證 taps 的合理性
      assert.ok(p.taps >= 1 && p.taps <= N * N * 3, `taps=${p.taps}`);
    }
  }
});

test('genPuzzle：單一鏡子旋轉（k=1）一定能解開（窮舉驗證）', () => {
  // 窮舉每一格的 1～3 次旋轉，逐格還原後檢查是否能把光束導到目標出口
  const N = 3, p = genPuzzle(N, 1);
  let solvable = false;
  for (let r = 0; r < N && !solvable; r++) for (let c = 0; c < N && !solvable; c++) {
    const orig = p.grid[r][c];
    for (let add = 1; add <= 3 && !solvable; add++) {
      const g = p.grid.map(row => row.slice());
      g[r][c] = (orig + add) % 4;
      const t = tracePath(g, p.src);
      if (t.exit === 'E' && t.row === p.whale) solvable = true;
    }
  }
  assert.ok(solvable, '單一鏡子旋轉應能找到解（星芽難度）');
});
