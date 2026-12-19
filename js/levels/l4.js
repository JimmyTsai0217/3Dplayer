// 第 4 關「深海水晶迷宮」：旋轉水晶鏡，把光束導到鯨魚。
// 鏡面有 4 種角度（0°、45°、90°、135°），每次指向停住（或捏合）會旋轉 45°。
// 依需求：本關不使用「踩」，改為手勢指向停住或捏合。
import { clay, drawSprite, rand } from '../draw.js';

// 螢幕座標（y 向下）。光束方向為 [dx, dy]，只會是上下左右之一。
// 鏡面角度 s（0..3）對應 0°、45°、90°、135°；反射公式 v' = 2(v·u)u − v，u 為鏡線方向
export function reflect([vx, vy], s) {
  const th = s * Math.PI / 4, ux = Math.cos(th), uy = Math.sin(th);
  const d = vx * ux + vy * uy;
  return [Math.round(2 * d * ux - vx) || 0, Math.round(2 * d * uy - vy) || 0]; // || 0 去掉 -0
}

// 從左側第 srcRow 列射入，逐格反射。回傳 { exit: 'E'|'X'|'loop', row, cells }
export function tracePath(grid, srcRow) {
  const N = grid.length, cells = [];
  let px = -1, py = srcRow, dx = 1, dy = 0;
  for (let step = 0; step < N * N * 4 + 4; step++) {
    const nx = px + dx, ny = py + dy;
    if (nx >= N) return { exit: 'E', row: py, cells };          // 從右邊射出
    if (nx < 0 || ny < 0 || ny >= N) return { exit: 'X', row: null, cells }; // 從上下左射出
    px = nx; py = ny; cells.push([px, py]);
    [dx, dy] = reflect([dx, dy], grid[py][px]);
  }
  return { exit: 'loop', row: null, cells };
}

// 產生一題：先隨機鏡面，找到能從右側射出的路徑當作正解（鯨魚所在列），再把路徑上的 k 面鏡子隨機轉開。
// 回傳 { grid, src, whale, taps }；taps 為還原所需的點擊次數（每次 +45°）。
export function genPuzzle(N, k, rng = Math.random) {
  for (let tries = 0; tries < 800; tries++) {
    const solved = Array.from({ length: N }, () => Array.from({ length: N }, () => (rng() * 4) | 0));
    const src = (rng() * N) | 0;
    const t = tracePath(solved, src);
    if (t.exit !== 'E') continue;
    const uniq = [...new Map(t.cells.map(([x, y]) => [x + ',' + y, [x, y]])).values()];
    if (uniq.length < N) continue;
    for (let inner = 0; inner < 30; inner++) {
      const grid = solved.map(r => r.slice());
      const pick = [...uniq].sort(() => rng() - .5).slice(0, Math.min(k, uniq.length));
      let taps = 0;
      for (const [x, y] of pick) { const rot = 1 + ((rng() * 3) | 0); grid[y][x] = (grid[y][x] + rot) % 4; taps += 4 - rot; }
      const after = tracePath(grid, src);
      if (after.exit === 'E' && after.row === t.row) continue; // 不能本來就已經解開
      return { grid, src, whale: t.row, taps };
    }
  }
  throw new Error('genPuzzle: 找不到題目');
}

const ANGLE_DEG = [0, 45, 90, 135];

export default {
  no: 4,
  name: '深海水晶迷宮',
  theme: 'deep',
  bgImage: 'assets/art/bg_deep.jpg',
  petalColor: 'rgba(180,240,255,.5)',
  modes: {
    sprout: { name: '星芽模式', rule: '指向水晶鏡旋轉，把光導到鯨魚（3×3）', desc: '3×3 鏡陣，只需轉少數幾面鏡子。', goal: 3, time: 120, stars: [500, 900, 1300] },
    star: { name: '星辰模式', rule: '串聯 3～4 面水晶鏡，把光導到鯨魚（4×4）', desc: '4×4 鏡陣，需要串聯較多鏡子。', goal: 4, time: 150, stars: [700, 1200, 1700] },
  },
  // 規則推測：鏡面角度、光束路徑與「轉 45°」為依企畫書推估；0°／90° 鏡面為直線穿透或反射，屬推測
  guessed: [
    '光束反射規則與 0°／45°／90°／135° 鏡面為依企畫書「轉 45 度」推估的實作',
    '題目生成方式（先解出正解，再打亂路徑上的鏡子）為推測',
    '每題點擊次數不扣分；題數、時間與星等門檻為暫定值',
  ],

  start(api, mode) {
    const w = { mode, N: mode === 'sprout' ? 3 : 4, k: 0, wait: 0, solved: 0, grid: null, src: 0, whale: 0, puzzleNo: 0 };
    newPuzzle(w, mode);
    api.newPrompt();
    return w;
  },

  update(w, dt, api) {
    if (w.wait > 0) {
      w.wait -= dt;
      if (w.wait <= 0) { newPuzzle(w, w.mode); api.newPrompt(); }
    }
  },

  geometry(w, api) {
    const N = w.N, cs = Math.min(api.W * .7 / N, api.H * .5 / N);
    const x0 = api.W / 2 - cs * N / 2, y0 = api.H * .5 - cs * N / 2 + 20;
    return { N, cs, x0, y0, cx: r => x0 + (r + .5) * cs, cy: c => y0 + (c + .5) * cs };
  },

  targets(w, api) {
    if (w.wait > 0) return [];
    const g = this.geometry(w, api), list = [];
    for (let r = 0; r < g.N; r++) for (let c = 0; c < g.N; c++) {
      list.push({ x: g.x0 + (c + .5) * g.cs, y: g.y0 + (r + .5) * g.cs, r: g.cs * .42, ref: r + ',' + c });
    }
    return list;
  },

  hit(w, ref, api) {
    if (w.wait > 0) return;
    const [r, c] = ref.split(',').map(Number);
    w.grid[r][c] = (w.grid[r][c] + 1) % 4;   // 每次指向停住旋轉 45°
    const t = tracePath(w.grid, w.src);
    if (t.exit === 'E' && t.row === w.whale) {
      w.solved++; w.wait = 1.4; w.lit = true;
      api.correct(api.W / 2, api.H * .2, 'blue');
      api.banner('光束抵達鯨魚！', '下一座水晶迷宮', 1.4);
    }
  },

  draw(w, api) {
    const ctx = api.ctx, g = this.geometry(w, api), t = api.clock, cs = g.cs;
    // 鏡陣底板
    ctx.fillStyle = 'rgba(180,240,255,.18)';
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(g.x0 - 10, g.y0 - 10, cs * g.N + 20, cs * g.N + 20, 22) : ctx.rect(g.x0 - 10, g.y0 - 10, cs * g.N + 20, cs * g.N + 20); ctx.fill();
    for (let r = 0; r < g.N; r++) for (let c = 0; c < g.N; c++) {
      const x = g.x0 + c * cs, y = g.y0 + r * cs;
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(x + 4, y + 4, cs - 8, cs - 8);
      const s = w.grid[r][c], th = s * Math.PI / 4, cx = x + cs / 2, cy = y + cs / 2, L = cs * .36;
      // 鏡線（白色高光＋青色本體）
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(cx - Math.cos(th) * L, cy - Math.sin(th) * L); ctx.lineTo(cx + Math.cos(th) * L, cy + Math.sin(th) * L); ctx.stroke();
      ctx.strokeStyle = '#4fc9e6'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(cx - Math.cos(th) * L, cy - Math.sin(th) * L); ctx.lineTo(cx + Math.cos(th) * L, cy + Math.sin(th) * L); ctx.stroke();
    }
    // 光束（只畫到右側射出為止）
    const trace = tracePath(w.grid, w.src);
    const pts = [[g.x0 - cs * .8, g.y0 + (w.src + .5) * cs]];
    for (const [c, r] of trace.cells) pts.push([g.cx(c), g.cy(r)]);
    if (trace.exit === 'E') pts.push([g.x0 + g.N * cs + cs * .8, g.y0 + (trace.row + .5) * cs]);
    const beam = () => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); };
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255,250,160,.35)'; ctx.lineWidth = 18; beam();
    ctx.strokeStyle = w.wait > 0 ? '#fff' : '#fff7b0'; ctx.lineWidth = 5; beam();
    // 珊瑚（光源）
    clay(ctx, g.x0 - cs * .8, g.y0 + (w.src + .5) * cs, cs * .3, '#ff9aab', '#d9557a');
    // 鯨魚（目標）
    const wx = g.x0 + g.N * cs + cs * .8, wy = g.y0 + (w.whale + .5) * cs + Math.sin(t * 1.5) * 4;
    if (!drawSprite(ctx, 'assets/art/whale.png', wx, wy, cs * 1.3)) {
      clay(ctx, wx, wy, cs * .38, '#9ad9ff', '#3f8fd6');
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(wx + cs * .15, wy - cs * .08, cs * .06, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#3b2432'; ctx.beginPath(); ctx.arc(wx + cs * .17, wy - cs * .08, cs * .03, 0, 6.283); ctx.fill();
    }
    // 泡泡
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(wx + cs * .5 + i * 12, wy - cs * .4 - ((t * 40 + i * 30) % 60), 5 + i * 2, 0, 6.283); ctx.stroke(); }
  },

  hud(w) {
    return { center: '指向水晶鏡旋轉，把光導到鯨魚', prog: `第 ${w.solved + 1} 座迷宮` };
  },
};

function newPuzzle(w, mode) {
  const k = mode === 'sprout' ? 1 + ((Math.random() * 2) | 0) : 3 + ((Math.random() * 2) | 0);
  const p = genPuzzle(w.N, k);
  w.grid = p.grid; w.src = p.src; w.whale = p.whale; w.lit = false; w.puzzleNo++;
}
