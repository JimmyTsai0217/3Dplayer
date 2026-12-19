// 第 8 關「雲端齒輪鐘樓」：星芽依齒輪大小由小到大點選；星辰看數列，指向下一個數的齒輪。
// 手勢：指向停住（或捏合）選擇。（滑鼠／觸控點擊作為備援。）
import { CLAY, INK, FONT, panel } from '../draw.js';

const COLS = [CLAY.red, CLAY.orange, CLAY.yellow, CLAY.green, CLAY.blue];

// 齒輪外框路徑（交替的齒峰與齒谷）
function gearPath(ctx, x, y, r, teeth, rot) {
  ctx.beginPath();
  const n = teeth * 2;
  for (let i = 0; i <= n; i++) {
    const a = rot + (i / n) * Math.PI * 2, rr = i % 2 ? r * .8 : r;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
}

// 黏土質感齒輪：先畫暗邊（厚度），再畫亮面與中心軸
function drawGear(ctx, x, y, r, c, rot, label) {
  gearPath(ctx, x, y + r * .12, r, 10, rot); ctx.fillStyle = c.edge; ctx.fill();
  gearPath(ctx, x, y, r, 10, rot); ctx.fillStyle = c.body; ctx.fill();
  ctx.strokeStyle = c.edge; ctx.lineWidth = 4; ctx.stroke();
  if (label != null) {                      // 星辰模式：數字寫在中心
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(r * .8)}px ${FONT}`; ctx.fillText(String(label), x, y);
  } else {                                  // 星芽模式：中心小圓軸
    ctx.beginPath(); ctx.arc(x, y, r * .22, 0, 6.283); ctx.fillStyle = '#fff8ec'; ctx.fill();
    ctx.strokeStyle = c.edge; ctx.lineWidth = 3; ctx.stroke();
  }
}

// 星芽：四個大小不同的齒輪（大小 1～4），需依序點選
function newRound(w) {
  const sizes = [1, 2, 3, 4].sort(() => Math.random() - .5);
  w.gears = sizes.map((size, i) => ({ size, ref: 'g' + i, cd: 0, shake: 0, done: false, x: 0, y: 0, r: 0, c: COLS[i] }));
  w.next = 1;
}

// 星辰：數列（等差），四個選項，指向答案齒輪
function makeQ(w) {
  const d = 2 + ((Math.random() * 5) | 0), a0 = 1 + ((Math.random() * 9) | 0);
  w.seq = [0, 1, 2, 3].map(k => a0 + k * d);
  const ans = a0 + 4 * d;
  const vals = new Set([ans]);
  for (const x of [ans + d, ans - d, ans + 1, ans - 1]) if (x > 0 && vals.size < 4) vals.add(x);
  for (let k = 2; vals.size < 4; k++) vals.add(ans + k * 3);   // 候補不足時補足（避免死迴圈）
  const arr = [...vals].sort(() => Math.random() - .5);
  w.ans = ans;
  w.gears = arr.map((v, i) => ({ val: v, ref: 'n' + i, cd: 0, shake: 0, done: false, x: 0, y: 0, r: 0, c: COLS[i % 5] }));
}

// 依畫面大小排列齒輪（每幀計算，支援視窗縮放）
function place(w, api) {
  const W = api.W, H = api.H, n = w.gears.length;
  const base = Math.min(Math.max(api.R, 46), W / 11);
  w.gears.forEach((g, i) => {
    g.r = w.mode === 'sprout' ? base * (.6 + .22 * g.size) : base * 1.05;
    g.x = W / 2 + (i - (n - 1) / 2) * (W / (n + 1));
    g.y = w.mode === 'sprout' ? H * .64 : H * .66;
  });
}

export default {
  no: 8,
  name: '雲端齒輪鐘樓',
  theme: 'candy',
  bgImage: 'assets/art/bg_clocktower.jpg',
  petalColor: 'rgba(210,225,255,.75)',
  modes: {
    sprout: { name: '星芽模式', rule: '齒輪依大小由小到大點選', desc: '四個齒輪依大小排序，三組共 12 個。', goal: 12, time: 120, stars: [600, 1100, 1600] },
    star: { name: '星辰模式', rule: '看數列規律，指向下一個數的齒輪', desc: '等差數列找規律，共 6 題。', goal: 6, time: 120, stars: [700, 1300, 1900] },
  },
  // 規則推測：齒輪排序的呈現方式、數列題型（僅等差數列）與門檻為推測，數字範圍與題數為暫定值
  guessed: [
    '星芽「齒輪大小排序」的呈現（四個齒輪、依大小由小到大點選、每組 4 個）為依企畫書推估',
    '星辰「數列」僅實作等差數列（公差 2～6）；企畫書未指定題型，屬推測',
    '錯點會抖動並扣連擊；選項干擾值與星等門檻為暫定值',
  ],

  start(api, mode) {
    const w = { mode, phase: 'ask', nextT: 0, qNo: 1 };
    if (mode === 'sprout') newRound(w); else makeQ(w);
    api.newPrompt();
    return w;
  },

  update(w, dt, api) {
    for (const g of w.gears) { g.cd = Math.max(0, g.cd - dt); g.shake = Math.max(0, g.shake - dt); }
    if (w.phase === 'wait') {
      w.nextT -= dt;
      if (w.nextT <= 0) {
        if (w.mode === 'sprout') newRound(w); else { makeQ(w); w.qNo++; }
        w.phase = 'ask'; api.newPrompt();
      }
    }
    place(w, api);
  },

  targets(w) {
    if (w.phase !== 'ask') return [];
    return w.gears.filter(g => !g.done && g.cd === 0).map(g => ({ x: g.x, y: g.y, r: Math.max(g.r * 1.05, 46), ref: g.ref }));
  },

  hit(w, ref, api) {
    if (w.phase !== 'ask') return;
    const g = w.gears.find(x => x.ref === ref);
    if (!g || g.done || g.cd > 0) return;
    if (w.mode === 'sprout') {
      if (g.size === w.next) {               // 正確：依序歸位
        g.done = true; w.next++;
        api.correct(g.x, g.y, 'green');
        if (w.next > 4) { w.phase = 'wait'; w.nextT = .9; api.banner('齒輪歸位！', '鐘聲響起', .9); }
      } else {
        g.cd = .8; g.shake = .4;
        api.wrong(g.x, g.y, '順序不對！');
      }
    } else {
      if (g.val === w.ans) {
        w.phase = 'wait'; w.nextT = .9;
        api.correct(g.x, g.y, 'green');
        api.banner('答對了！', `下一個數是 ${w.ans}`, .9);
      } else {
        g.cd = 1.2; g.shake = .45;
        api.wrong(g.x, g.y, '不是規律的數！');
      }
    }
  },

  draw(w, api) {
    const ctx = api.ctx, R = api.R, W = api.W, t = api.clock;
    if (w.mode === 'star') {                 // 數列面板
      const sw = Math.min(W * .8, 680), sh = Math.max(96, api.H * .13), sx = W / 2 - sw / 2, sy = api.H * .2;
      panel(ctx, sx, sy, sw, sh, 22, '#b9c9ff');
      ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const txt = w.seq.join('  ▸  ') + '  ▸  ?';
      ctx.font = `900 ${Math.min(44, sh * .45)}px ${FONT}`; ctx.fillText(txt, W / 2, sy + sh / 2);
    }
    for (const g of w.gears) {
      const sh = g.shake > 0 ? Math.sin(g.shake * 50) * 6 : 0;
      const rot = w.mode === 'sprout' && g.done ? t * 1.5 : 0;
      ctx.save(); ctx.globalAlpha = g.cd > 0 ? .55 : 1;
      drawGear(ctx, g.x + sh, g.y, g.r, g.c, rot, w.mode === 'star' ? g.val : null);
      ctx.restore();
      if (g.done) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = `900 ${Math.round(R * .6)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('✓', g.x, g.y - g.r - 16); }
    }
  },

  hud(w) {
    if (w.mode === 'sprout') {
      return { center: '依齒輪大小，由小到大點選', prog: `本組已歸位 ${w.next - 1}/4` };
    }
    return { center: w.phase === 'ask' ? '看數列規律，指向下一個數' : '答對了！', prog: `第 ${w.qNo} 題` };
  },
};
