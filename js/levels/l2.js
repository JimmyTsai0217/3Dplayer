// 第 2 關「螢火蟲音樂林」：記憶序列。蘑菇依序發光並發出音階，玩家用手勢指向（或捏合）依序重現。
// 依需求：本關不使用「踩」，改為手勢指向停住或捏合。（滑鼠／觸控仍可點擊作為備援。）
import { CLAY, DOTS, drawDots, drawSprite, clay, rand } from '../draw.js';

const COLS = ['red', 'orange', 'yellow', 'green', 'blue'];  // 五朵蘑菇，各對應一個音
const FREQ = [523, 587, 659, 784, 880];

function newSeq(w) {
  const len = Math.min(w.maxLen, w.baseLen + w.rounds);
  w.seq = Array.from({ length: len }, () => (Math.random() * COLS.length) | 0);
}
function startShow(w) { w.phase = 'show'; w.showI = 0; w.showT = -.6; w.lit = -1; w.idx = 0; }

export default {
  no: 2,
  name: '螢火蟲音樂林',
  theme: 'forest',
  bgImage: 'assets/art/bg_forest.jpg',
  petalColor: 'rgba(255,240,160,.6)',
  modes: {
    sprout: { name: '星芽模式', rule: '看蘑菇的順序，用手勢依序重現（2～3 步）', desc: '2～3 步記憶，答錯會重播同一串。', goal: 8, time: 90, stars: [500, 900, 1300] },
    star: { name: '星辰模式', rule: '看蘑菇的順序，依序重現（4～6 步）', desc: '4～6 步記憶，序列較長。', goal: 15, time: 100, stars: [800, 1500, 2200] },
  },
  // 規則推測：序列長度、回合數、門檻與時間為依企畫書推估的暫定值；「兩朵同時亮起」挑戰尚未實作
  guessed: [
    '星芽序列 2→3 步、星辰序列 4→6 步（企畫書寫 2～3／4～6 步，回合成長方式為推測）',
    '「星辰：兩朵同時亮起」挑戰未實作，目前只做序列變長',
    '完成目標步數（星芽 8、星辰 15）、時間與星等門檻為暫定值',
  ],

  start(api, mode) {
    const w = { mode, baseLen: mode === 'sprout' ? 2 : 4, maxLen: mode === 'sprout' ? 3 : 6, rounds: 0, waitT: 0, phase: 'show', seq: [], lit: -1, showI: 0, showT: -.6, idx: 0 };
    const cx = api.W / 2, cy = api.H * .55, rr = Math.min(api.W * .3, api.H * .22);
    w.mush = COLS.map((c, i) => {
      const a = Math.PI * (1 + i / 4);   // 半圓排列
      return { x: cx + Math.cos(a) * rr * 1.25, y: cy + Math.sin(a) * rr * .6 + rr * .25, c, i, bob: rand(0, 6.28) };
    });
    w.fly = Array.from({ length: 14 }, () => ({ x: rand(0, api.W), y: rand(api.H * .3, api.H), p: rand(0, 6.28) }));
    newSeq(w); startShow(w);
    return w;
  },

  update(w, dt, api) {
    if (w.phase === 'show') {
      w.showT += dt;
      if (w.showT >= .85) {
        w.showT = 0;
        if (w.showI < w.seq.length) {
          w.lit = w.seq[w.showI]; api.tone(FREQ[w.lit]); w.showI++;
        } else { w.lit = -1; w.phase = 'input'; w.idx = 0; api.newPrompt(); }
      }
    } else if (w.phase === 'wait') {
      w.waitT -= dt;
      if (w.waitT <= 0) { w.rounds++; newSeq(w); startShow(w); }
    }
  },

  targets(w, api) {
    if (w.phase !== 'input') return [];
    return w.mush.map(m => ({ x: m.x, y: m.y, r: api.R * 1.3, ref: m.i }));
  },

  hit(w, i, api) {
    const m = w.mush[i];
    if (w.phase !== 'input') return;
    if (i === w.seq[w.idx]) {
      w.idx++; api.tone(FREQ[i], 0, .2);
      api.correct(m.x, m.y, COLS[i]);
      if (w.idx === w.seq.length) { w.phase = 'wait'; w.waitT = 1.2; api.banner('螢火蟲亮起來了！', '下一串會更長', 1.2); }
      else api.newPrompt();
    } else {
      api.wrong(m.x, m.y, '不是這個順序！');
      startShow(w); // 答錯：重播同一串
    }
  },

  draw(w, api) {
    const ctx = api.ctx, R = api.R, t = api.clock;
    // 螢火蟲（背景裝飾）
    for (const f of w.fly) {
      const a = .4 + .4 * Math.sin(t * 2 + f.p);
      ctx.fillStyle = `rgba(255,245,170,${a})`; ctx.beginPath(); ctx.arc(f.x + Math.sin(t + f.p) * 20, f.y + Math.cos(t * .7 + f.p) * 12, 3, 0, 6.283); ctx.fill();
    }
    for (const m of w.mush) {
      const lit = w.lit === m.i;
      const bob = Math.sin(t * 1.8 + m.bob) * R * .05;
      const s = lit ? 1.15 : 1;
      const x = m.x, y = m.y + bob, r = R * .9 * s;
      if (lit) { // 發光光暈
        const g = ctx.createRadialGradient(x, y, r * .2, x, y, r * 2);
        g.addColorStop(0, 'rgba(255,250,200,.9)'); g.addColorStop(1, 'rgba(255,250,200,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2, 0, 6.283); ctx.fill();
      }
      if (drawSprite(ctx, `assets/art/mushroom_${m.c}.png`, x, y, r * 2.6)) {
        drawDots(ctx, x, y - r * .3, r, DOTS[m.c], .2); // 素材已有花紋，點數仍疊加以維持顏色＋點數辨識
      } else {
        // 莖（白色黏土）
        ctx.fillStyle = '#fff6ea'; ctx.strokeStyle = '#e7cfb0'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - r * .28, y, r * .56, r * .9, r * .2) : ctx.rect(x - r * .28, y, r * .56, r * .9); ctx.fill(); ctx.stroke();
        // 傘蓋
        clay(ctx, x, y - r * .1, r, CLAY[m.c].body, CLAY[m.c].edge);
        drawDots(ctx, x, y - r * .1 + r * .45, r, DOTS[m.c], .2);
      }
    }
  },

  hud(w) {
    const center = w.phase === 'show' ? '仔細看蘑菇的順序' : w.phase === 'input' ? `請依序指向蘑菇（${w.idx}/${w.seq.length}）` : '答對了！';
    return { center, prog: `第 ${w.rounds + 1} 回合` };
  },
};
