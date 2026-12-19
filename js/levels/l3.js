// 第 3 關「糖果雲朵工廠」：糖果在輸送帶上移動。手勢指向糖果停住（或捏合）拿起，再指向對應的箱子放入。避開酸檸檬。
// 依需求：本關不使用「踩」，改為手勢指向停住或捏合。（滑鼠／觸控仍可點擊作為備援。）
import { CLAY, COLOR_NAME, clayShape, rand } from '../draw.js';

const SHAPE_NAME = { ball: '圓糖', star: '星星糖', heart: '愛心糖' };
// 星辰：四種「顏色＋形狀」組合
const STAR_TYPES = [
  { shape: 'star', color: 'red' }, { shape: 'heart', color: 'blue' },
  { shape: 'ball', color: 'yellow' }, { shape: 'star', color: 'green' },
];
const SPROUT_TYPES = [{ shape: 'ball' }, { shape: 'star' }, { shape: 'heart' }];
const COLOR_KEYS = Object.keys(CLAY);

const same = (a, b, mode) => a.shape === b.shape && (mode === 'sprout' || a.color === b.color);

export default {
  no: 3,
  name: '糖果雲朵工廠',
  theme: 'candy',
  bgImage: 'assets/art/bg_candy.jpg',
  petalColor: 'rgba(255,210,235,.9)',
  modes: {
    sprout: { name: '星芽模式', rule: '依形狀把糖果放進對應的箱子（3 種形狀）', desc: '3 種形狀、輸送帶慢。答錯不扣分，酸檸檬要避開。', goal: 8, time: 90, stars: [600, 1200, 1800] },
    star: { name: '星辰模式', rule: '依顏色＋形狀分類（4 種組合），輸送帶加速', desc: '4 種「顏色＋形狀」組合，輸送帶較快。', goal: 12, time: 90, stars: [800, 1500, 2200] },
  },
  // 規則推測：糖果種類、箱子配置、輸送速度、酸檸檬的懲罰方式、門檻都是依企畫書推估的暫定值
  guessed: [
    '星芽 3 種形狀、星辰 4 種「顏色＋形狀」組合（企畫書寫「3 種形狀」與「4 種雙重條件」，組合內容為推測）',
    '酸檸檬：點到會扣連擊並移走；未實作「冒紫煙」的完整動畫',
    '糖果漏出右側不扣分；輸送帶速度、生成間隔、目標數與星等門檻為暫定值',
  ],

  start(api, mode) {
    const types = mode === 'sprout' ? SPROUT_TYPES : STAR_TYPES;
    const n = types.length, W = api.W, H = api.H;
    const bw = Math.min(W / (n + 1), 170), bh = bw * .7, gap = (W - n * bw) / (n + 1);
    const w = {
      mode, types, candies: [], lemons: [], held: null, spawnT: 0, lemonRoll: 0,
      speed: (mode === 'sprout' ? 50 : 95) * Math.min(W, H) / 800,
      interval: mode === 'sprout' ? 2.2 : 1.4,
      beltY: H * .6, boxY: H * .3, boxes: [],
    };
    for (let i = 0; i < n; i++) w.boxes.push({ x: gap + i * (bw + gap) + bw / 2, y: H * .3, w: bw, h: bh, type: types[i] });
    return w;
  },

  update(w, dt, api) {
    const W = api.W;
    w.spawnT -= dt;
    if (w.spawnT <= 0) {
      w.spawnT = w.interval * rand(.8, 1.2);
      if (Math.random() < .25) w.lemons.push({ x: -40, y: w.beltY + rand(-api.R * .3, api.R * .3), v: w.speed * 1.1 });
      else {
        const t = w.types[(Math.random() * w.types.length) | 0];
        const type = w.mode === 'sprout' ? { shape: t.shape } : { shape: t.shape, color: t.color };
        const color = w.mode === 'sprout' ? COLOR_KEYS[(Math.random() * COLOR_KEYS.length) | 0] : t.color;
        w.candies.push({ x: -40, y: w.beltY + rand(-api.R * .3, api.R * .3), type, color, v: w.speed });
      }
    }
    for (const c of w.candies) c.x += c.v * dt;
    for (const l of w.lemons) l.x += l.v * dt;
    w.candies = w.candies.filter(c => c.x < W + 60);
    w.lemons = w.lemons.filter(l => l.x < W + 60);
    if (w.held && !w.candies.includes(w.held)) w.held = null;
  },

  targets(w, api) {
    const list = [];
    for (const b of w.boxes) list.push({ x: b.x, y: b.y, r: Math.max(b.w, b.h) * .6, ref: 'box' + w.boxes.indexOf(b) });
    for (const c of w.candies) list.push({ x: c.x, y: c.y, r: api.R * 1.05, ref: c });
    for (const l of w.lemons) list.push({ x: l.x, y: l.y, r: api.R * .95, ref: l });
    return list;
  },

  hit(w, ref, api) {
    if (typeof ref === 'string') { // 箱子
      const b = w.boxes[+ref.slice(3)];
      if (!w.held) return;                       // 還沒拿糖果，不算錯
      if (same(w.held.type, b.type, w.mode)) {
        const c = w.held; w.candies.splice(w.candies.indexOf(c), 1); w.held = null;
        api.correct(b.x, b.y, b.type.color || c.color);
        api.newPrompt();
      } else {
        api.wrong(b.x, b.y, '放錯箱子了！');
        w.held = null;                           // 糖果留在輸送帶上
      }
      return;
    }
    if (!("type" in ref)) { // 酸檸檬（糖果有 type，檸檬沒有）
      api.wrong(ref.x, ref.y, '好酸！');
      w.lemons.splice(w.lemons.indexOf(ref), 1);
      return;
    }
    w.held = ref;                                // 拿起糖果
  },

  draw(w, api) {
    const ctx = api.ctx, R = api.R, W = api.W, t = api.clock;
    // 輸送帶
    ctx.fillStyle = '#ffd1e8'; ctx.strokeStyle = '#ff9fcb'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(0, w.beltY - R * .7, W, R * 1.4, R * .4) : ctx.rect(0, w.beltY - R * .7, W, R * 1.4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.7)';
    for (let x = (t * w.speed) % 60 - 60; x < W; x += 60) ctx.fillRect(x, w.beltY - R * .6, 26, 6);
    // 箱子
    w.boxes.forEach((b, i) => {
      const hot = w.held && same(w.held.type, b.type, w.mode);
      ctx.save();
      const body = b.type.color ? CLAY[b.type.color].body : '#fff3c4', edge = b.type.color ? CLAY[b.type.color].edge : '#d9ad2c';
      ctx.fillStyle = 'rgba(20,60,90,.2)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(b.x - b.w / 2 + 6, b.y - b.h / 2 + 8, b.w, b.h, 18) : ctx.rect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h); ctx.fill();
      ctx.fillStyle = body; ctx.strokeStyle = hot ? '#fff' : edge; ctx.lineWidth = hot ? 8 : 5;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 18) : ctx.rect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h); ctx.fill(); ctx.stroke();
      clayShape(ctx, b.type.shape, b.x, b.y, b.h * .28, '#ffffff', '#c9a7bf', .9);
      if (b.type.color) { ctx.fillStyle = CLAY[b.type.color].body; ctx.beginPath(); ctx.arc(b.x + b.w * .32, b.y + b.h * .3, b.h * .1, 0, 6.283); ctx.fill(); }
      ctx.restore();
    });
    // 糖果
    for (const c of w.candies) {
      const cl = CLAY[c.color] || CLAY.red;
      const bob = Math.sin(t * 3 + c.x * .02) * 4;
      if (w.held === c) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(c.x, c.y + bob, R * 1.1, 0, 6.283); ctx.stroke(); }
      clayShape(ctx, c.type.shape, c.x, c.y + bob, R * .7, cl.body, cl.edge);
    }
    // 酸檸檬（黃色橢圓＋紫色煙）
    for (const l of w.lemons) {
      ctx.fillStyle = 'rgba(160,110,220,.45)';
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(l.x - R * .4 - i * 10, l.y - R * .5 - i * 14 + Math.sin(t * 4 + i) * 4, R * (.22 + i * .05), 0, 6.283); ctx.fill(); }
      ctx.save(); ctx.translate(l.x, l.y);
      ctx.fillStyle = 'rgba(20,60,90,.2)'; ctx.beginPath(); ctx.ellipse(6, 10, R * .6, R * .45, 0, 0, 6.283); ctx.fill();
      const g = ctx.createRadialGradient(-R * .2, -R * .2, 2, 0, 0, R * .7);
      g.addColorStop(0, '#fffbd0'); g.addColorStop(.5, '#ffe24a'); g.addColorStop(1, '#c9a100');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, R * .6, R * .45, 0, 0, 6.283); ctx.fill();
      ctx.strokeStyle = '#9a7700'; ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
    }
  },

  hud(w) {
    const center = w.held
      ? `拿著${w.mode === 'sprout' ? SHAPE_NAME[w.held.type.shape] : COLOR_NAME[w.held.type.color] + '色' + SHAPE_NAME[w.held.type.shape]}，指向對應的箱子`
      : '指向糖果停住拿起，再指向對應的箱子';
    return { center, prog: '' };
  },
};
