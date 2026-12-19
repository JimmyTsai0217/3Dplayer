// 第 9 關「月光影子森林」：森林裡有好幾隻長得很像的小動物，依提示的特徵找出正確的那一隻。
// 星芽：一個特徵（顏色）。星辰：三個特徵（顏色、耳朵、尾巴）同時符合。抓錯會斷連擊。
// 手勢：指向停住（或捏合）選擇。（滑鼠／觸控點擊作為備援。）
import { CLAY, COLOR_NAME, INK, FONT, clay, drawSprite, panel } from '../draw.js';

const KEYS = ['red', 'orange', 'yellow', 'green', 'blue'];
const pick = a => a[(Math.random() * a.length) | 0];

// 產生一組題目：一隻目標動物＋三隻干擾（干擾至少與目標不同一項特徵）
function makeRound(w) {
  const target = w.mode === 'sprout'
    ? { color: pick(KEYS) }
    : { color: pick(KEYS), ear: Math.random() < .5, tail: Math.random() < .5 };
  const feats = w.mode === 'sprout' ? ['color'] : ['color', 'ear', 'tail'];
  const seen = new Set([JSON.stringify(target)]);
  const others = [];
  let guard = 0;
  while (others.length < 3 && guard++ < 200) {
    const d = { ...target };
    const f = pick(feats);                   // 改動一項特徵
    if (f === 'color') d.color = pick(KEYS.filter(k => k !== target.color));
    else d[f] = !d[f];
    // 星芽：顏色必須唯一，干擾不可再與目標同色
    const key = JSON.stringify(d);
    if (seen.has(key)) continue;
    if (w.mode === 'sprout' && d.color === target.color) continue;
    seen.add(key); others.push(d);
  }
  // 星芽每隻顏色不同：補足時換色
  let animals = [{ ...target, id: 0 }, ...others.map((d, i) => ({ ...d, id: i + 1 }))];
  if (w.mode === 'sprout') animals = animals.map((a, i) => ({ ...a, color: i === 0 ? target.color : KEYS.filter(k => k !== target.color)[i - 1] }));
  animals = animals.sort(() => Math.random() - .5);
  w.target = target; w.animals = animals.map((a, i) => ({ ...a, ref: 'a' + i, cd: 0, shake: 0, x: 0, y: 0, r: 0 }));
  w.phase = 'ask';
}

function featText(w) {
  const t = w.target;
  if (w.mode === 'sprout') return `找出 ${COLOR_NAME[t.color]} 色的小動物`;
  return `找出 ${COLOR_NAME[t.color]}色、${t.ear ? '有' : '沒有'}耳朵、${t.tail ? '有' : '沒有'}尾巴的小動物`;
}

// 畫一隻黏土小動物：身體、耳朵、尾巴、眼睛
function drawAnimal(ctx, a, x, y, r, t) {
  const c = CLAY[a.color];
  ctx.save();
  if (a.ear) {                               // 尾巴在後，耳朵在上
    ctx.fillStyle = c.edge;
    ctx.beginPath(); ctx.moveTo(x - r * .5, y - r * .55); ctx.lineTo(x - r * .75, y - r * 1.25); ctx.lineTo(x - r * .1, y - r * .85); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + r * .5, y - r * .55); ctx.lineTo(x + r * .75, y - r * 1.25); ctx.lineTo(x + r * .1, y - r * .85); ctx.fill();
  }
  if (a.tail) {
    ctx.strokeStyle = c.edge; ctx.lineWidth = Math.max(6, r * .2); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + r * .8, y + r * .4); ctx.quadraticCurveTo(x + r * 1.6, y + r * .2, x + r * 1.3, y - r * .6); ctx.stroke();
  }
  if (!drawSprite(ctx, `assets/art/animal_base_${a.color}.png`, x, y, r * 2.3)) { // 素材已含眼睛（不眨眼）
    clay(ctx, x, y, r, c.body, c.edge);
    ctx.fillStyle = INK;
    const blink = Math.sin(t * 2 + a.id) > .97 ? .15 : 1;   // 偶爾眨眼
    ctx.beginPath(); ctx.ellipse(x - r * .3, y - r * .05, r * .09, r * .12 * blink, 0, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + r * .3, y - r * .05, r * .09, r * .12 * blink, 0, 0, 6.283); ctx.fill();
  }
  ctx.restore();
}

export default {
  no: 9,
  name: '月光影子森林',
  theme: 'deep',
  bgImage: 'assets/art/bg_moonforest.jpg',
  petalColor: 'rgba(200,190,255,.7)',
  modes: {
    sprout: { name: '星芽模式', rule: '依一個特徵（顏色）找出目標動物', desc: '只看一個特徵，共 5 輪。', goal: 5, time: 90, stars: [500, 1000, 1500] },
    star: { name: '星辰模式', rule: '同時符合三個特徵（顏色、耳朵、尾巴）', desc: '三個特徵同時符合，共 6 輪。', goal: 6, time: 100, stars: [700, 1400, 2000] },
  },
  // 規則推測：特徵種類（顏色、耳朵、尾巴）、干擾設計與抓錯斷連擊為推測；動物造型為示意，門檻與輪數為暫定值
  guessed: [
    '特徵種類（顏色、耳朵、尾巴）與星芽只用一項、星辰用三項的設計為推測（企畫書僅寫「依特徵找出真正的生物」）',
    '星芽每輪四隻顏色各不相同，確保答案唯一；星辰以改動一項特徵產生干擾',
    '抓錯會斷連擊（沿用全域規則）；輪數、時限與星等門檻為暫定值',
  ],

  start(api, mode) {
    const w = { mode, qNo: 1, nextT: 0, phase: 'ask' };
    makeRound(w); api.newPrompt();
    return w;
  },

  update(w, dt, api) {
    for (const a of w.animals) { a.cd = Math.max(0, a.cd - dt); a.shake = Math.max(0, a.shake - dt); }
    if (w.phase === 'wait') {
      w.nextT -= dt;
      if (w.nextT <= 0) { w.qNo++; makeRound(w); api.newPrompt(); }
    }
    // 依畫面排成一排（森林的樹影之下）
    const n = w.animals.length, W = api.W, H = api.H;
    const r = Math.min(Math.max(api.R * .95, 42), W / (n * 2.6));
    w.animals.forEach((a, i) => { a.r = r; a.x = W / 2 + (i - (n - 1) / 2) * (W / (n + 1)); a.y = H * .64; });
  },

  targets(w) {
    if (w.phase !== 'ask') return [];
    return w.animals.filter(a => a.cd === 0).map(a => ({ x: a.x, y: a.y, r: Math.max(a.r * 1.2, 48), ref: a.ref }));
  },

  hit(w, ref, api) {
    if (w.phase !== 'ask') return;
    const a = w.animals.find(x => x.ref === ref);
    if (!a || a.cd > 0) return;
    const ok = a.color === w.target.color && (w.mode === 'sprout' || (a.ear === w.target.ear && a.tail === w.target.tail));
    if (ok) {
      w.phase = 'wait'; w.nextT = .9;
      api.correct(a.x, a.y, 'green');
      api.banner('找到了！', '月光下的小動物跳出來', .9);
    } else {
      a.cd = 1.2; a.shake = .45;            // 抓錯：小動物躲開，斷連擊
      api.wrong(a.x, a.y, '不是這一隻！');
    }
  },

  draw(w, api) {
    const ctx = api.ctx, W = api.W, H = api.H, t = api.clock;
    // 月光樹影的面板（題目）
    const sw = Math.min(W * .8, 680), sh = Math.max(90, H * .12), sx = W / 2 - sw / 2, sy = H * .18;
    panel(ctx, sx, sy, sw, sh, 22, '#c9c2ff');
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.min(36, sh * .4)}px ${FONT}`; ctx.fillText(featText(w), W / 2, sy + sh / 2);
    for (const a of w.animals) {
      const sh2 = a.shake > 0 ? Math.sin(a.shake * 50) * 6 : 0;
      ctx.save(); ctx.globalAlpha = a.cd > 0 ? .5 : 1;
      drawAnimal(ctx, a, a.x + sh2, a.y + (a.cd > 0 ? a.r * .2 : 0), a.r, t);
      ctx.restore();
    }
  },

  hud(w) {
    return { center: w.phase === 'ask' ? featText(w) : '找到了！', prog: `第 ${w.qNo} 輪` };
  },
};
