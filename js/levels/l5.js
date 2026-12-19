// 第 5 關「恐龍腳印遺跡」：看石碑上的題目，指向停住（或捏合）正確的石板。超時或踩錯會扣連擊。
// 依需求：本關不使用「踩」，改為手勢指向停住或捏合。
import { DOTS, drawDots, drawSprite, clay, panel, textPop, INK, FONT, rand } from '../draw.js';

function makeQ(w) {
  let ans, sign, label, vals;
  if (w.mode === 'sprout') {                 // 數量配對：數一數蛋的數量
    ans = 1 + ((Math.random() * 5) | 0);
    sign = { eggs: ans };
    vals = new Set([ans]);
    while (vals.size < 4) vals.add(1 + ((Math.random() * 6) | 0));
  } else {                                   // 心算：a + b 或 a − b
    const a = 1 + ((Math.random() * 9) | 0), b = 1 + ((Math.random() * 9) | 0);
    const plus = Math.random() < .5 || a < b;
    ans = plus ? a + b : a - b;
    sign = { text: `${a} ${plus ? '+' : '−'} ${b} = ?` };
    vals = new Set([ans]);
    for (const d of [1, -1, 2, -2, 3, -3]) { if (vals.size >= 4) break; if (ans + d >= 0) vals.add(ans + d); }
  }
  const arr = [...vals].sort(() => Math.random() - .5);
  w.ans = ans; w.sign = sign;
  w.stones = arr.map((v, i) => ({ val: v, cd: 0, shake: 0, x: 0, y: 0, i }));
  w.qT = w.qMax; w.phase = 'ask';
  layoutStones(w);
}
function layoutStones(w) { // 位置由 engine 的畫面尺寸決定，於 update／draw 時更新
  w.layout = true;
}

export default {
  no: 5,
  name: '恐龍腳印遺跡',
  theme: 'dino',
  bgImage: 'assets/art/bg_dino.jpg',
  petalColor: 'rgba(255,230,190,.7)',
  modes: {
    sprout: { name: '星芽模式', rule: '數一數蛋的數量，指向對的石板（數量配對）', desc: '圖案數量配對，題目時間較長。', goal: 5, time: 120, stars: [500, 900, 1300] },
    star: { name: '星辰模式', rule: '心算題，指向答案正確的石板（+、−）', desc: '心算題（加減法），時間較短。', goal: 6, time: 120, stars: [700, 1200, 1700] },
  },
  // 規則推測：題型（數量配對、心算加減）與每題時限為依企畫書推估；數字範圍、門檻與題數為暫定值
  guessed: [
    '星芽「數量配對」與星辰「心算」的具體題型（企畫書寫「3 顆恐龍蛋配 3 顆星」與「3 + 4 = ?」，範圍與加減法為推測）',
    '每題時限（星芽 8 秒、星辰 7 秒）與超時扣連擊為推測',
    '題數、時間與星等門檻為暫定值；企畫書的「偶數規則」與「倒數結束前」整體時限未實作',
  ],

  start(api, mode) {
    const w = { mode, qMax: mode === 'sprout' ? 8 : 7, nextT: 0, qNo: 0, phase: 'ask' };
    makeQ(w); w.qNo = 1; api.newPrompt();
    return w;
  },

  update(w, dt, api) {
    for (const s of w.stones) { s.cd = Math.max(0, s.cd - dt); s.shake = Math.max(0, s.shake - dt); }
    if (w.phase === 'ask') {
      w.qT -= dt;
      if (w.qT <= 0) { // 超時
        api.wrong(api.W / 2, api.H * .45, '時間到！');
        nextQuestion(w);
      }
    } else if (w.phase === 'wait') {
      w.nextT -= dt;
      if (w.nextT <= 0) { makeQ(w); w.qNo++; api.newPrompt(); }
    }
    if (w.layout) positionStones(w, api);
  },

  targets(w, api) {
    if (w.phase !== 'ask') return [];
    return w.stones.filter(s => s.cd === 0).map(s => ({ x: s.x, y: s.y, r: Math.max(api.R * 1.1, 46), ref: s.i }));
  },

  hit(w, i, api) {
    if (w.phase !== 'ask') return;
    const s = w.stones[i];
    if (s.cd > 0) return;
    if (s.val === w.ans) {
      w.phase = 'wait'; w.nextT = .9;
      api.correct(s.x, s.y, 'green');
      api.banner('答對了！', '換下一題', .9);
    } else {
      s.cd = 1.5; s.shake = .45;   // 錯誤石板裂開下沉
      api.wrong(s.x, s.y, '不是答案！');
    }
  },

  draw(w, api) {
    const ctx = api.ctx, R = api.R, W = api.W, H = api.H, t = api.clock;
    // 石碑（題目）
    const sw = Math.min(W * .72, 620), sh = Math.max(110, H * .14), sx = W / 2 - sw / 2, sy = H * .2;
    panel(ctx, sx, sy, sw, sh, 22, '#c9a06b');
    if (w.sign.text) {
      ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.min(56, sh * .5)}px ${FONT}`; ctx.fillText(w.sign.text, W / 2, sy + sh * .45);
    } else {
      const n = w.sign.eggs;
      for (let i = 0; i < n; i++) {
        const ex = W / 2 + (i - (n - 1) / 2) * Math.min(56, sw / (n + 2)), ey = sy + sh * .5;
        if (!drawSprite(ctx, 'assets/art/dino_egg.png', ex, ey, 52)) {
          ctx.fillStyle = '#fff6e0'; ctx.strokeStyle = '#d9b47a'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(ex, ey, 18, 24, 0, 0, 6.283); ctx.fill(); ctx.stroke();
        }
      }
    }
    // 倒數條
    const pct = Math.max(0, w.qT / w.qMax);
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(sx + 16, sy + sh - 14, sw - 32, 6);
    ctx.fillStyle = pct < .3 ? '#ff6f9c' : '#7fd8c0'; ctx.fillRect(sx + 16, sy + sh - 14, (sw - 32) * pct, 6);
    // 石板
    for (const s of w.stones) {
      const sunk = s.cd > 0 ? s.cd / 1.5 : 0, y = s.y + sunk * R * .3 + (s.shake > 0 ? Math.sin(s.shake * 40) * 5 : 0);
      ctx.save(); ctx.globalAlpha = 1 - sunk * .5;
      clay(ctx, s.x, y, R * .85 * (1 - sunk * .15), '#e9d6b8', '#9a7b5a');
      if (sunk > 0) { ctx.strokeStyle = '#6b4f36'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s.x - R * .4, y - R * .3); ctx.lineTo(s.x + R * .1, y + R * .1); ctx.lineTo(s.x - R * .1, y + R * .35); ctx.stroke(); }
      if (w.mode === 'sprout') drawDots(ctx, s.x, y, R * .85, s.val, .17);
      else { ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `900 ${Math.round(R * .6)}px ${FONT}`; ctx.fillText(String(s.val), s.x, y); }
      ctx.restore();
    }
    void t;
  },

  hud(w) {
    return { center: w.phase === 'ask' ? '看看石碑，指向正確的石板' : '答對了！', prog: `第 ${w.qNo} 題` };
  },
};

function nextQuestion(w) { w.phase = "wait"; w.nextT = .9; }

// 石板排成一列（畫面下方）
function positionStones(w, api) {
  const n = w.stones.length, W = api.W, H = api.H, gap = Math.min(W / (n + 1), api.R * 2.6);
  w.stones.forEach((s, i) => { s.x = W / 2 + (i - (n - 1) / 2) * gap; s.y = H * .66; });
}
