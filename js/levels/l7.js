// 第 7 關「極光星象儀」：星圖缺了一顆星。
// 星芽：從下方的碎片中，選出形狀正好能補上缺口的那一片。
// 星辰：利用左右鏡像對稱，指向缺口的鏡像位置。
// 手勢：指向停住（或捏合）選擇。（滑鼠／觸控點擊作為備援。）
import { clayShape } from '../draw.js';

const SHAPES = ['ball', 'star', 'heart'];
const SHAPE_CLAY = { ball: ['#9ad9ff', '#3f8fd6'], star: ['#ffeb8f', '#d9ad2c'], heart: ['#ff9aab', '#d9557a'] };
const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);

// 把星圖座標 (u,v) 換成螢幕座標；u,v 介於 -1..1
const toXY = (api, u, v) => {
  const S = Math.min(api.W, api.H) * .32, cx = api.W / 2, cy = api.H * .42;
  return [cx + u * S, cy + v * S];
};

function makeQuestion(w, api) {
  if (w.mode === 'sprout') {
    // 五顆星排成五角形，缺一顆；下方給四片碎片，只有一片形狀正確
    const base = [[0, -1], [.95, -.31], [.59, .81], [-.59, .81], [-.95, -.31]];
    const pts = base.map(([u, v], i) => ({ u, v, shape: SHAPES[(Math.random() * 3) | 0], i }));
    const miss = (Math.random() * 5) | 0;
    const missing = pts.splice(miss, 1)[0];
    const pieceShapes = [missing.shape, ...SHAPES.filter(s => s !== missing.shape)];
    // 其餘碎片只能是錯的形狀，確保答案唯一
    const wrongOnes = SHAPES.filter(s => s !== missing.shape);
    while (pieceShapes.length < 4) pieceShapes.push(wrongOnes[(Math.random() * wrongOnes.length) | 0]);
    w.pts = pts; w.gap = missing;
    w.pieces = shuffle(pieceShapes.slice(0, 4)).map((s, i) => ({ isPiece: true, shape: s, ok: s === missing.shape, i }));
    w.slots = [];
  } else {
    // 左右對稱的星圖：三組對稱點＋中心一點；缺的是其中一側的點，答案是它的鏡像位置
    const left = [[-.55, -.5], [-.7, .15], [-.35, .6]].map(([u, v]) => [u, v]);
    const sh = SHAPES.slice();
    const pts = [];
    left.forEach(([u, v], i) => {
      const s = sh[i % 3];
      pts.push({ u, v, shape: s }, { u: -u, v, shape: s, mirror: true });
    });
    pts.push({ u: 0, v: -.05, shape: 'star' });
    const k = (Math.random() * 3) | 0;                 // 0～2：缺掉第 k 組的右側點
    const removed = pts.splice(2 * k + 1, 1)[0];       // 右側點（索引 1、3、5）
    w.pts = pts; w.gap = removed;
    const correct = { u: -removed.u, v: removed.v };   // 左側的鏡像位置 → 正確的右側位置
    const wrongs = [
      { u: removed.u, v: removed.v },                   // 沒有鏡像（同側）
      { u: removed.u, v: -removed.v },                  // 上下翻轉
      { u: -removed.u * .6, v: removed.v * .9 },         // 位置偏
    ];
    w.slots = shuffle([{ ...correct, ok: true }, ...wrongs.map(p => ({ ...p, ok: false }))]).map((p, i) => ({ isSlot: true, u: p.u, v: p.v, ok: p.ok, shape: removed.shape, i }));
    w.pieces = [];
  }
  w.phase = 'ask';
  w.gapShape = w.gap.shape;
  void api;
}

export default {
  no: 7,
  name: '極光星象儀',
  theme: 'forest',
  bgImage: 'assets/art/bg_aurora.jpg',
  petalColor: 'rgba(200,240,255,.6)',
  modes: {
    sprout: { name: '星芽模式', rule: '選出形狀能補上缺口的星星碎片', desc: '看形狀選碎片，每次四選一。', goal: 5, time: 90, stars: [400, 800, 1200] },
    star: { name: '星辰模式', rule: '利用左右對稱，指向缺口的鏡像位置', desc: '利用左右鏡像對稱，四個位置中選一個。', goal: 6, time: 100, stars: [500, 900, 1400] },
  },
  // 規則推測：企畫書寫「依形狀或鏡像對稱補上缺口」；星圖的具體點位、干擾選項與題數為推測
  guessed: [
    '星芽以「形狀」配對、星辰以「左右鏡像」配對（企畫書寫法）；星圖點位與四個選項的內容為推測',
    '每題四選一，答錯不改題目，只扣連擊',
    '題數、時間與星等門檻為暫定值',
  ],

  start(api, mode) {
    const w = { mode, nextT: 0, qNo: 0 };
    makeQuestion(w, api); w.qNo = 1; api.newPrompt();
    return w;
  },

  update(w, dt, api) {
    if (w.phase === 'wait') {
      w.nextT -= dt;
      if (w.nextT <= 0) { makeQuestion(w, api); w.qNo++; api.newPrompt(); }
    }
  },

  targets(w, api) {
    if (w.phase !== 'ask') return [];
    if (w.mode === 'sprout') {
      return w.pieces.map((p, i) => {
        const x = api.W * (.2 + i * .2), y = api.H * .8;
        p.x = x; p.y = y;
        return { x, y, r: api.R * 1.0, ref: p };
      });
    }
    return w.slots.map(s => {
      const [x, y] = toXY(api, s.u, s.v);
      s.x = x; s.y = y;
      return { x, y, r: api.R * .8, ref: s };
    });
  },

  hit(w, ref, api) {
    if (w.phase !== 'ask') return;
    if (ref.ok) {
      w.phase = 'wait'; w.nextT = 1.0;
      api.correct(ref.x, ref.y, 'yellow');
      api.banner('星圖完成了！', '下一個星圖', 1);
    } else {
      api.wrong(ref.x, ref.y, '不是這一片');
    }
  },

  draw(w, api) {
    const ctx = api.ctx, W = api.W, H = api.H, t = api.clock;
    // 極光帶（半透明波浪）
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = ['rgba(127,255,212,.18)', 'rgba(170,140,255,.16)', 'rgba(255,170,220,.14)'][k];
      ctx.beginPath(); ctx.moveTo(0, H * .1);
      for (let i = 0; i <= 24; i++) ctx.lineTo(W * i / 24, H * (.12 + k * .06) + Math.sin(i / 3 + t * (.5 + k * .2) + k) * 18);
      ctx.lineTo(W, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
    }
    // 星圖：已知的星與連線
    const pts = w.pts.map(p => ({ ...p, xy: toXY(api, p.u, p.v) }));
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 3;
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.xy[0], p.xy[1]) : ctx.moveTo(p.xy[0], p.xy[1]))); ctx.stroke();
    for (const p of pts) { const [c, e] = SHAPE_CLAY[p.shape]; clayShape(ctx, p.shape, p.xy[0], p.xy[1], api.R * .45, c, e); }
    // 缺口（虛線圓）
    const gap = w.gap, gx = toXY(api, gap.u, gap.v);
    ctx.setLineDash([10, 8]); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(gx[0], gx[1], api.R * .55, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
    // 碎片（星芽）
    if (w.mode === 'sprout') {
      for (const p of w.pieces) {
        const [c, e] = SHAPE_CLAY[p.shape];
        clayShape(ctx, p.shape, p.x, p.y, api.R * .65, c, e);
      }
    } else {
      for (const s of w.slots) {
        const [x, y] = toXY(api, s.u, s.v);
        ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, api.R * .5, 0, 6.283); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fill();
      }
    }
  },

  hud(w) {
    return {
      center: w.mode === 'sprout' ? '選出能補上缺口的星星碎片' : '指向缺口的鏡像位置',
      prog: `第 ${w.qNo} 題`,
    };
  },
};
