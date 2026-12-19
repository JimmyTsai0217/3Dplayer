// 第 10 關「星光城堡最終戰」：三階段大魔王。
// 第一階段「躲閃與蓄力」：接住掉落的星星、避開雨滴（星辰需接住指定顏色的星星）。
// 第二階段「破解護盾」：答對護盾上的題目，逐一擊破護盾。
// 第三階段「合體光束」：依序點亮光點 1→N，完成合體光束。
// 手勢：指向停住（或捏合）選擇。（滑鼠／觸控點擊作為備援。）
import { CLAY, COLOR_NAME, INK, FONT, clayShape, drawSprite, panel } from '../draw.js';

const KEYS = ['red', 'yellow', 'green', 'blue'];
const pick = a => a[(Math.random() * a.length) | 0];
// 階段一需接住的星星數（星芽 6、星辰 8）；階段二護盾題數（2／3）；階段三光點數（3／4）
const PLAN = { sprout: { p1: 6, p2: 2, p3: 3 }, star: { p1: 8, p2: 3, p3: 4 } };

// 第二階段：護盾題（星芽：小加法；星辰：兩位數加減）
function makeShield(w) {
  let ans, text;
  if (w.mode === 'sprout') {
    const a = 1 + ((Math.random() * 4) | 0), b = 1 + ((Math.random() * 4) | 0);
    ans = a + b; text = `${a} + ${b} = ?`;
  } else {
    const a = 10 + ((Math.random() * 40) | 0), b = 1 + ((Math.random() * 9) | 0);
    const plus = Math.random() < .5;
    ans = plus ? a + b : a - b; text = `${a} ${plus ? '+' : '−'} ${b} = ?`;
  }
  const vals = new Set([ans]);
  for (const d of [1, -1, 2, -2, 3]) if (vals.size < 4 && ans + d >= 0) vals.add(ans + d);
  for (let k = 4; vals.size < 4; k++) vals.add(ans + k);
  w.shield = { text, ans, bubbles: [...vals].sort(() => Math.random() - .5).map((v, i) => ({ val: v, ref: 'b' + i, x: 0, y: 0, cd: 0 })) };
}

// 第三階段：光點依序排列成 Z 字形（順序與畫面位置不同，增加辨識難度）
function makeBeam(w) {
  const n = PLAN[w.mode].p3;
  const pts = [];
  for (let i = 0; i < n; i++) pts.push({ n: i + 1, ref: 'p' + (i + 1), x: 0, y: 0, lit: false });
  w.beam = { next: 1, pts, n };
}

// 進入某一階段（stage：1 接星、2 護盾、3 光束）
function enter(w, to, api) {
  w.items = [];
  if (to === 'fall') {
    w.stage = 1; w.phase = 'fall'; w.spawnT = .6; w.want = pick(KEYS); w.wantT = 9;
  } else if (to === 'shield') {
    w.stage = 2; makeShield(w); w.phase = 'shield';
  } else {
    w.stage = 3; makeBeam(w); w.phase = 'beam';
    api.banner('合體光束！', '依序點亮 1 → ' + w.beam.n, 1.6);
  }
}

function pause(w, to, sec = .9) { w.phase = 'pause'; w.pauseT = sec; w.pauseTo = to; }

export default {
  no: 10,
  name: '星光城堡最終戰',
  theme: 'dino',
  bgImage: 'assets/art/bg_castle.jpg',
  petalColor: 'rgba(255,215,160,.8)',
  modes: {
    sprout: { name: '星芽模式', rule: '三階段：接星、破盾、依序點光點（共 11 次）', desc: '每階段題量較少，時限 150 秒。', goal: 11, time: 150, stars: [1200, 2000, 2800] },
    star: { name: '星辰模式', rule: '三階段：接指定顏色星星、破盾、依序點光點（共 15 次）', desc: '接星需對應顏色，時限 180 秒。', goal: 15, time: 180, stars: [1600, 2600, 3600] },
  },
  // 規則推測：三階段的玩法與題量、掉落速度、雨滴設計、光點排列都是依企畫書推估的暫定值；需實機調整難度
  guessed: [
    '三階段玩法依企畫書（躲閃蓄力、護盾題、合體光束）推估；階段順序與各階段題量為暫定',
    '第一階段雨滴與掉落速度、星辰的指定顏色每 9 秒更換，屬推測',
    '第三階段光點依序點亮、點錯不重置進度，屬推測；整體時限（150／180 秒）與星等門檻未經實機測試',
  ],

  start(api, mode) {
    const w = { mode, phase: 'pause', pauseT: 0, pauseTo: 'fall', items: [], spawnT: 0, shield: null, beam: null, caught: 0, shieldDone: 0, want: 'red', wantT: 9, stage: 1, nextId: 1 };
    w.phase = 'pause'; w.pauseT = 1.2; w.pauseTo = 'fall';
    api.banner('第一階段', '接住星星，避開雨滴', 1.6);
    return w;
  },

  update(w, dt, api) {
    const H = api.H, W = api.W;
    if (w.phase === 'pause') {
      w.pauseT -= dt;
      if (w.pauseT <= 0) enter(w, w.pauseTo, api);
      return;
    }
    if (w.phase === 'fall') {
      w.spawnT -= dt;
      if (w.spawnT <= 0) {
        w.spawnT = w.mode === 'sprout' ? .75 : .6;
        const rain = Math.random() < .35;
        w.items.push({ id: w.nextId++, rain, color: rain ? 'blue' : pick(KEYS), x: W * (.1 + .8 * Math.random()), y: -api.R, vy: H * (rain ? .32 : .2) * (.8 + .4 * Math.random()) });
      }
      for (const it of w.items) it.y += it.vy * dt;
      w.items = w.items.filter(it => it.y < H + api.R);   // 掉出畫面就移除
      if (w.mode === 'star') {
        w.wantT -= dt;
        if (w.wantT <= 0) { w.wantT = 9; w.want = pick(KEYS.filter(k => k !== w.want)); }
      }
    }
    // 第三階段光點位置：Z 字形排列
    if (w.phase === 'beam' && w.beam) {
      w.beam.pts.forEach((p, i) => {
        p.x = W * (.18 + .64 * (i / Math.max(1, w.beam.n - 1)));
        p.y = H * (i % 2 ? .4 : .55);
      });
    }
    for (const b of (w.shield ? w.shield.bubbles : [])) { b.cd = Math.max(0, b.cd - dt); }
    if (w.shield) w.shield.bubbles.forEach((b, i, arr) => { b.x = W / 2 + (i - (arr.length - 1) / 2) * (W / (arr.length + 1)); b.y = H * .7; });
  },

  targets(w, api) {
    if (w.phase === 'fall') {
      return w.items.map(it => ({ x: it.x, y: it.y, r: Math.max(api.R * .9, 42), ref: 'i' + it.id }));
    }
    if (w.phase === 'shield' && w.shield) {
      return w.shield.bubbles.filter(b => b.cd === 0).map(b => ({ x: b.x, y: b.y, r: Math.max(api.R * 1.1, 48), ref: b.ref }));
    }
    if (w.phase === 'beam' && w.beam) {
      return w.beam.pts.filter(p => !p.lit).map(p => ({ x: p.x, y: p.y, r: Math.max(api.R * .9, 44), ref: p.ref }));
    }
    return [];
  },

  hit(w, ref, api) {
    if (w.phase === 'fall') {
      const it = w.items.find(x => 'i' + x.id === ref);
      if (!it) return;
      if (it.rain) {                          // 雨滴：扣連擊
        w.items = w.items.filter(x => x !== it);
        api.wrong(it.x, it.y, '被雨淋濕了！');
        return;
      }
      if (w.mode === 'star' && it.color !== w.want) {  // 星辰：顏色不對
        api.wrong(it.x, it.y, '顏色不對！');
        return;
      }
      w.items = w.items.filter(x => x !== it);
      w.caught++;
      api.correct(it.x, it.y, 'yellow');
      if (w.caught >= PLAN[w.mode].p1) {
        w.items = [];
        api.banner('護盾出現！', '答對題目才能擊破', 1.2);
        pause(w, 'shield');
      }
      return;
    }
    if (w.phase === 'shield' && w.shield) {
      const b = w.shield.bubbles.find(x => x.ref === ref);
      if (!b || b.cd > 0) return;
      if (b.val === w.shield.ans) {
        w.shieldDone++;
        api.correct(b.x, b.y, 'green');
        if (w.shieldDone >= PLAN[w.mode].p2) pause(w, 'beam', 1.0);
        else { pause(w, 'shield'); w.shield = null; }
      } else {
        b.cd = 1; api.wrong(b.x, b.y, '護盾還很堅固！');
      }
      return;
    }
    if (w.phase === 'beam' && w.beam) {
      const p = w.beam.pts.find(x => x.ref === ref);
      if (!p || p.lit) return;
      if (p.n === w.beam.next) {              // 依序正確
        p.lit = true; w.beam.next++;
        api.correct(p.x, p.y, 'blue');
      } else {
        api.wrong(p.x, p.y, '順序不對！');    // 點錯不重置進度，但扣連擊
      }
    }
  },

  draw(w, api) {
    const ctx = api.ctx, R = api.R, W = api.W, H = api.H, t = api.clock;
    // 城堡（大魔王）本體：黏土星星，階段二護盾以外框呈現
    const bx = W / 2, by = H * .22, br = Math.min(R * 1.5, 90);
    const glow = w.phase === 'beam' ? 1 : .8;
    ctx.save(); ctx.globalAlpha = glow;
    if (!drawSprite(ctx, 'assets/art/castle_boss.png', bx, by + Math.sin(t * 1.5) * 6, br * 2.6, glow)) {
      clayShape(ctx, 'star', bx, by + Math.sin(t * 1.5) * 6, br, CLAY.yellow.body, CLAY.yellow.edge);
    }
    ctx.restore();
    if (w.phase === 'shield' && w.shield) {         // 護盾題面板
      const sw = Math.min(W * .6, 520), sh = Math.max(84, H * .1);
      panel(ctx, W / 2 - sw / 2, H * .38, sw, sh, 22, '#ffd1e0');
      ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.min(42, sh * .5)}px ${FONT}`; ctx.fillText(w.shield.text, W / 2, H * .38 + sh / 2);
      for (const b of w.shield.bubbles) {
        ctx.save(); ctx.globalAlpha = b.cd > 0 ? .5 : 1;
        clayShape(ctx, 'ball', b.x, b.y, Math.max(R * .8, 38), CLAY.blue.body, CLAY.blue.edge);
        ctx.fillStyle = INK; ctx.font = `900 ${Math.round(R * .55)}px ${FONT}`; ctx.fillText(String(b.val), b.x, b.y);
        ctx.restore();
      }
    }
    if (w.phase === 'fall') {
      for (const it of w.items) {
        const c = it.rain ? CLAY.blue : CLAY[it.color];
        if (!it.rain && it.color === 'yellow' && drawSprite(ctx, 'assets/art/star_yellow.png', it.x, it.y, R * 1.3)) continue;
        clayShape(ctx, it.rain ? 'ball' : 'star', it.x, it.y, R * .6, c.body, c.edge);
      }
      if (w.mode === 'star') {                       // 指定顏色提示
        ctx.fillStyle = CLAY[w.want].body; ctx.strokeStyle = CLAY[w.want].edge; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(W / 2, H * .36, R * .5, 0, 6.283); ctx.fill(); ctx.stroke();
        ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `900 ${Math.round(R * .4)}px ${FONT}`; ctx.fillText(`接${COLOR_NAME[w.want]}色`, W / 2, H * .36 + R * .8);
      }
    }
    if (w.phase === 'beam' && w.beam) {
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 4; ctx.beginPath();
      w.beam.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
      for (const p of w.beam.pts) {
        clayShape(ctx, 'star', p.x, p.y, R * .5, p.lit ? CLAY.green.body : CLAY.blue.body, p.lit ? CLAY.green.edge : CLAY.blue.edge, p.lit ? 1 : .9);
        ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `900 ${Math.round(R * .42)}px ${FONT}`; ctx.fillText(String(p.n), p.x, p.y);
      }
    }
  },

  hud(w) {
    const names = { 1: '第一階段：接星、避雨', 2: '第二階段：破解護盾', 3: '第三階段：合體光束' };
    const center = w.phase === 'shield' ? '答對題目，擊破護盾' : w.phase === 'beam' ? '依序點亮 1 → ' + w.beam.n : names[w.stage] || '';
    const prog = w.phase === 'beam' && w.beam ? `光點 ${w.beam.next - 1}/${w.beam.n}` : `階段 ${w.stage}`;
    return { center, prog };
  },
};
