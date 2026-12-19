// 第 1 關「彩虹荷葉池」：踩荷葉（滑鼠／觸控為踩；手勢為指向停住或捏合）。規則與 v1 相同。
import { MODES, TIME_LIMIT, requiredColor, judgeStep } from '../rules.js';
import { CLAY, COLOR_NAME, drawLily, drawFrog, drawKoi, rand } from '../draw.js';

const COLORS = ['red', 'orange', 'yellow', 'green', 'blue'];

function makePad(api, w, others) {
  const f = api.field(), R = api.R; let x, y;
  for (let i = 0; i < 40; i++) {
    x = rand(f.l + R, f.r - R); y = rand(f.t + R, f.b - R);
    if (others.every(p => Math.hypot(p.x - x, p.y - y) > R * 2.4) && Math.hypot(api.tip.x - x, api.tip.y - y) > R * 1.5) break;
  }
  // 約 35% 機率直接出現本題顏色，確保好踩
  const color = Math.random() < .35 ? requiredColor(w.mode, w.stepIndex) : COLORS[(Math.random() * COLORS.length) | 0];
  return { x, y, color, cd: 0, age: 0, shake: 0, blocked: false, ph: rand(0, 6.28) };
}
function ensureRequired(w) { // 每題至少 2 片可踩的本色荷葉
  const req = requiredColor(w.mode, w.stepIndex);
  let need = 2 - w.pads.filter(p => p.color === req && p.cd === 0).length;
  for (const p of w.pads) {
    if (need <= 0) break;
    if (p.color !== req && p.cd === 0) { p.color = req; need--; }
  }
}

export default {
  no: 1,
  name: '彩虹荷葉池',
  theme: 'pond',
  bgImage: 'assets/level1/bg_pond.jpg',
  petalColor: 'rgba(255,190,215,.85)',
  modes: {
    sprout: { name: '星芽模式', rule: MODES.sprout.rule, desc: MODES.sprout.rule, goal: MODES.sprout.goal, time: TIME_LIMIT, stars: MODES.sprout.stars },
    star: { name: '星辰模式', rule: MODES.star.rule, desc: MODES.star.rule, goal: MODES.star.goal, time: TIME_LIMIT, stars: MODES.star.stars },
  },
  guessed: [],

  start(api, mode) {
    const w = { mode, stepIndex: 0, pads: [], frogs: [], koi: [] };
    const n = mode === 'sprout' ? 8 : 9;
    for (let i = 0; i < n; i++) w.pads.push(makePad(api, w, w.pads));
    const f = api.field();
    const frog = () => { const sp = rand(40, 65) * Math.min(api.W, api.H) / 800, a = rand(0, 6.283); return { x: rand(f.l + api.R, f.r - api.R), y: rand(f.t + api.R, f.b - api.R), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp }; };
    if (mode === 'star') w.frogs = [frog(), frog()];
    const koi = () => ({ x: rand(f.l, f.r), y: rand(f.t, f.b), vx: rand(-30, 30), vy: rand(-30, 30) });
    w.koi = [koi(), koi(), koi()];
    ensureRequired(w);
    api.newPrompt();
    return w;
  },

  update(w, dt, api) {
    const f = api.field(), R = api.R, tipOn = performance.now() - api.tip.t < 400;
    for (const k of w.koi) { // 錦鯉會避開指尖（純視覺）
      if (tipOn) {
        const d = Math.hypot(k.x - api.tip.x, k.y - api.tip.y);
        if (d < 180 && d > 1) { k.vx += (k.x - api.tip.x) / d * 260 * dt; k.vy += (k.y - api.tip.y) / d * 260 * dt; }
      }
      const sp = Math.hypot(k.vx, k.vy);
      if (sp > 160) { k.vx *= 160 / sp; k.vy *= 160 / sp; }
      if (sp < 25) { k.vx *= 1.02; k.vy *= 1.02; }
      k.x += k.vx * dt; k.y += k.vy * dt;
      if (k.x < f.l || k.x > f.r) k.vx = -k.vx;
      if (k.y < f.t || k.y > f.b) k.vy = -k.vy;
      k.x = Math.min(f.r, Math.max(f.l, k.x)); k.y = Math.min(f.b, Math.max(f.t, k.y));
    }
    for (const g of w.frogs) { // 青蛙：壓住荷葉時該葉不能踩
      g.x += g.vx * dt; g.y += g.vy * dt;
      if (g.x < f.l + R || g.x > f.r - R) g.vx = -g.vx;
      if (g.y < f.t + R || g.y > f.b - R) g.vy = -g.vy;
      g.x = Math.min(f.r - R, Math.max(f.l + R, g.x)); g.y = Math.min(f.b - R, Math.max(f.t + R, g.y));
    }
    for (const p of w.pads) {
      p.age += dt; p.cd = Math.max(0, p.cd - dt); p.shake = Math.max(0, p.shake - dt);
      p.blocked = w.frogs.some(g => Math.hypot(g.x - p.x, g.y - p.y) < R * .85);
    }
  },

  targets(w, api) {
    return w.pads.filter(p => p.cd === 0).map(p => ({ x: p.x, y: p.y, r: api.R * 1.25, ref: p }));
  },

  hit(w, p, api) {
    if (p.cd > 0) return;
    if (judgeStep(w.mode, w.stepIndex, p)) {
      w.stepIndex++;
      api.correct(p.x, p.y, p.color);
      Object.assign(p, makePad(api, w, w.pads.filter(q => q !== p))); // 踩過的荷葉換位置重生
      ensureRequired(w);
      api.newPrompt();
    } else {
      p.cd = 1.5; p.shake = .45; // 踩錯：荷葉下沉
      api.wrong(p.x, p.y, p.blocked ? '青蛙擋住了！' : '不是這題的荷葉');
    }
  },

  draw(w, api) {
    const ctx = api.ctx, R = api.R;
    for (const k of w.koi) drawKoi(ctx, R, k);
    for (const p of w.pads) {
      const sunk = p.cd > 0 ? p.cd / 1.5 : 0;
      const grow = Math.min(1, p.age / .3);
      const y = p.y + sunk * R * .3 + Math.sin(api.clock * 1.5 + p.ph) * R * .04 + (p.shake > 0 ? Math.sin(p.shake * 40) * 5 : 0);
      drawLily(ctx, p.x, y, R * grow * (1 - sunk * .2), p.color, 1 - sunk * .5);
    }
    for (const g of w.frogs) drawFrog(ctx, R, g);
  },

  hud(w) {
    const req = requiredColor(w.mode, w.stepIndex);
    return {
      center: w.mode === 'sprout' ? '只踩黃色荷葉' : `下一步：踩${COLOR_NAME[req]}色`,
      dot: CLAY[req],
      prog: '',
    };
  },
};
