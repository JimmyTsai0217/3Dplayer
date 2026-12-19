// 第 6 關「四季魔法花園」：季節光球（春夏秋冬）飄在花園裡，植物頭上的泡泡要什麼季節。
// 手勢：指向光球停住（或捏合）拿起，再指向需要它的植物。（滑鼠／觸控點擊作為備援。）
import { CLAY, clay, drawSprite, rand } from '../draw.js';

export const SEASONS = [
  { key: 'spring', name: '春', color: 'green' },
  { key: 'summer', name: '夏', color: 'yellow' },
  { key: 'autumn', name: '秋', color: 'red' },
  { key: 'winter', name: '冬', color: 'blue' },
];
const sName = k => SEASONS.find(s => s.key === k).name;
const sColor = k => SEASONS.find(s => s.key === k).color;
const rndSeason = () => SEASONS[(Math.random() * SEASONS.length) | 0].key;

function newPlantNeed(p) { p.need = rndSeason(); p.bloom = 0; }

export default {
  no: 6,
  name: '四季魔法花園',
  theme: 'pond',
  bgImage: 'assets/art/bg_garden.jpg',
  petalColor: 'rgba(255,205,235,.9)',
  modes: {
    sprout: { name: '星芽模式', rule: '指向季節光球，再指向需要它的植物（1 株）', desc: '一次一株植物，光球多半是它需要的季節。', goal: 6, time: 90, stars: [400, 800, 1200] },
    star: { name: '星辰模式', rule: '同時照顧 3 株植物，依泡泡選對季節', desc: '同時 3 株植物，泡泡要的季節各不相同。', goal: 10, time: 100, stars: [600, 1100, 1600] },
  },
  // 規則推測：企畫書只寫「季節光球配對需要的植物」與「星辰 3～4 株」；四季顏色、光球數量、補充規則為推測
  guessed: [
    '四季與顏色對應（春綠、夏黃、秋紅、冬藍）為推測',
    '星辰同時 3 株植物（企畫書寫 3～4 株，取 3 為推測）',
    '光球補充規則（每次至少保證有一顆所需季節）、目標株數與門檻為暫定值',
  ],

  start(api, mode) {
    const f = api.field(), n = mode === 'sprout' ? 1 : 3;
    const w = { mode, plants: [], orbs: [], held: null, spawnT: 0, flowerT: 0 };
    for (let i = 0; i < n; i++) {
      const p = { isPlant: true, x: f.l + (i + .5) * (f.r - f.l) / n, y: f.t + (f.b - f.t) * .72, bloom: 0 };
      newPlantNeed(p); w.plants.push(p);
    }
    for (let i = 0; i < 3; i++) w.orbs.push(makeOrb(api, w));
    return w;
  },

  update(w, dt, api) {
    const f = api.field();
    for (const p of w.plants) p.bloom = Math.max(0, p.bloom - dt);
    for (const o of w.orbs) { // 光球緩慢飄動
      o.x += o.vx * dt; o.y += o.vy * dt;
      if (o.x < f.l + api.R || o.x > f.r - api.R) o.vx = -o.vx;
      if (o.y < f.t + api.R || o.y > f.b - api.R * 3) o.vy = -o.vy;
      o.x = Math.min(f.r - api.R, Math.max(f.l + api.R, o.x));
      o.y = Math.min(f.b - api.R * 3, Math.max(f.t + api.R, o.y));
    }
    w.spawnT -= dt;
    if (w.spawnT <= 0 && w.orbs.length < 6) {
      w.spawnT = 2.0;
      const needs = w.plants.map(p => p.need);
      // 保證至少有一顆是植物所需的季節，避免卡關
      if (!w.orbs.some(o => needs.includes(o.el))) w.orbs.push(makeOrb(api, w, needs[(Math.random() * needs.length) | 0]));
      else w.orbs.push(makeOrb(api, w));
    }
  },

  targets(w, api) {
    const list = w.orbs.map(o => ({ x: o.x, y: o.y, r: api.R * 1.05, ref: o }));
    for (const p of w.plants) list.push({ x: p.x, y: p.y - api.R * .4, r: api.R * 1.25, ref: p });
    return list;
  },

  hit(w, ref, api) {
    if (ref.isOrb) { w.held = ref; return; }    // 拿起光球
    const p = ref;
    if (!w.held) return;                         // 沒拿光球，不算錯
    if (w.held.el === p.need) {
      w.orbs.splice(w.orbs.indexOf(w.held), 1);
      api.correct(p.x, p.y, sColor(p.need));
      p.bloom = 1;
      newPlantNeed(p);
      w.held = null;
      api.newPrompt();
    } else {
      api.wrong(p.x, p.y, '季節不對！');
      w.held = null;                             // 光球留在花園裡
    }
  },

  draw(w, api) {
    const ctx = api.ctx, R = api.R, t = api.clock;
    for (const p of w.plants) {
      const sway = Math.sin(t * 1.6 + p.x) * R * .06;
      // 莖
      ctx.strokeStyle = '#4fae6c'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(p.x + sway, p.y + R * .9, p.x, p.y + R * 1.6); ctx.stroke();
      // 花朵（黏土）
      const c = CLAY[sColor(p.need)];
      clay(ctx, p.x + sway, p.y - R * .4, R * .7, '#fff6fb', '#e7b8cf');
      if (p.bloom > 0) { ctx.strokeStyle = `rgba(255,255,200,${p.bloom})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(p.x, p.y - R * .4, R * (1.2 + (1 - p.bloom) * .8), 0, 6.283); ctx.stroke(); }
      // 泡泡：需要的季節
      const bx = p.x + R * .9, by = p.y - R * 1.5 + Math.sin(t * 2 + p.x) * 4;
      clay(ctx, bx, by, R * .42, c.body, c.edge);
      ctx.fillStyle = '#fff'; ctx.font = `900 ${Math.round(R * .42)}px ${'"Zen Maru Gothic",system-ui,sans-serif'}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(sName(p.need), bx, by + 1);
    }
    for (const o of w.orbs) {
      const c = CLAY[sColor(o.el)], held = w.held === o, bob = Math.sin(t * 2.2 + o.x) * 4;
      if (held) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(o.x, o.y + bob, R * 1.15, 0, 6.283); ctx.stroke(); }
      if (!drawSprite(ctx, `assets/art/orb_${o.el}.png`, o.x, o.y + bob, R * 1.9)) clay(ctx, o.x, o.y + bob, R * .8, c.body, c.edge);
      ctx.fillStyle = '#fff'; ctx.font = `900 ${Math.round(R * .6)}px "Zen Maru Gothic",system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(sName(o.el), o.x, o.y + bob + 1);
    }
  },

  hud(w) {
    const center = w.held ? `拿著${sName(w.held.el)}，指向需要它的植物` : '指向季節光球拿起，再指向需要它的植物';
    return { center, prog: '' };
  },
};

function makeOrb(api, w, el) {
  const f = api.field(), e = el || rndSeason(), sp = rand(20, 40);
  const a = rand(0, 6.283);
  return { isOrb: true, el: e, x: rand(f.l + api.R, f.r - api.R), y: rand(f.t + api.R, f.t + (f.b - f.t) * .5), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp };
}
