// 共用繪圖：卡通黏土風的形狀、背景主題、面板與文字（各關共用）
export const INK = '#6b3d5e';
export const FONT = '"Zen Maru Gothic","Noto Sans TC",system-ui,sans-serif';

// 黏土風配色：body＝亮面，edge＝暗邊（厚度感）
export const CLAY = {
  red:    { body: '#ff9aab', edge: '#d9557a' },
  orange: { body: '#ffc27e', edge: '#e0883e' },
  yellow: { body: '#ffeb8f', edge: '#d9ad2c' },
  green:  { body: '#aaeebb', edge: '#4fae6c' },
  blue:   { body: '#9ad9ff', edge: '#3f8fd6' },
};
export const COLOR_NAME = { red: '紅', orange: '橙', yellow: '黃', green: '綠', blue: '藍' };
export const DOTS = { red: 1, orange: 2, yellow: 3, green: 4, blue: 5 }; // 點數：顏色＋點數雙重區分

// 關卡主題（背景配色）
const THEMES = {
  pond:   { sky: ['#b9e6ff', '#ffe4f1'], water: ['#9fe9ea', '#4fc1de'], deco: 'sakura' },
  forest: { sky: ['#3b3f8f', '#8e7fd8'], water: ['#3f9e7a', '#1f6b5a'], deco: 'glow' },
  candy:  { sky: ['#ffe6f5', '#c9f0ff'], water: ['#ffd6ee', '#ffb3d9'], deco: 'clouds' },
  deep:   { sky: ['#2aa6d6', '#0a4f86'], water: ['#0f6aa0', '#052d52'], deco: 'bubbles' },
  dino:   { sky: ['#ffd9b0', '#fff0d6'], water: ['#e8c58f', '#c98f5a'], deco: 'volcano' },
};

export const rand = (a, b) => a + Math.random() * (b - a);
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

export function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

// 白色圓角面板＋粉色邊框
export function panel(ctx, x, y, w, h, r, stroke = '#ffb3c9') {
  rrect(ctx, x, y, w, h, r);
  ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = stroke; ctx.stroke();
}

// 白字加紫棕描邊，讓文字在任何背景都清楚
export function textPop(ctx, t, x, y, size, color) {
  ctx.font = `900 ${Math.round(size)}px ${FONT}`;
  ctx.lineWidth = Math.max(4, size * .28); ctx.strokeStyle = INK; ctx.lineJoin = 'round';
  ctx.strokeText(t, x, y); ctx.fillStyle = color; ctx.fillText(t, x, y);
}

// 黏土圓球：陰影＋厚實暗邊＋亮面＋高光
export function clay(ctx, x, y, r, body, edge, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(20,60,90,.22)';
  ctx.beginPath(); ctx.ellipse(x + r * .08, y + r * .14, r * .98, r * .9, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = edge; ctx.beginPath(); ctx.arc(x, y + r * .1, r, 0, 6.283); ctx.fill();
  const g = ctx.createRadialGradient(x - r * .3, y - r * .35, r * .05, x, y, Math.max(r, .01));
  g.addColorStop(0, '#ffffff'); g.addColorStop(.35, body); g.addColorStop(1, edge);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * .94, 0, 6.283); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.beginPath(); ctx.ellipse(x - r * .38, y - r * .42, r * .22, r * .09, -.6, 0, 6.283); ctx.fill();
  ctx.restore();
}

// 黏土形狀：ball（圓）、star（五角星）、heart（愛心）
export function clayShape(ctx, shape, x, y, r, body, edge, alpha = 1) {
  if (shape === 'ball') return clay(ctx, x, y, r, body, edge, alpha);
  ctx.save(); ctx.globalAlpha = alpha;
  const path = () => {
    ctx.beginPath();
    if (shape === 'star') {
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .48 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    } else { // heart
      ctx.moveTo(x, y + r * .85);
      ctx.bezierCurveTo(x - r * 1.25, y - r * .05, x - r * .6, y - r * 1.05, x, y - r * .42);
      ctx.bezierCurveTo(x + r * .6, y - r * 1.05, x + r * 1.25, y - r * .05, x, y + r * .85);
    }
    ctx.closePath();
  };
  ctx.fillStyle = 'rgba(20,60,90,.22)';
  ctx.save(); ctx.translate(r * .08, r * .14); path(); ctx.fill(); ctx.restore();
  ctx.fillStyle = edge; ctx.save(); ctx.translate(0, r * .1); path(); ctx.fill(); ctx.restore();
  const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(.4, body); g.addColorStop(1, edge);
  ctx.fillStyle = g; path(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = Math.max(2, r * .05); ctx.stroke();
  ctx.restore();
}

// 點數（n 個小白點排成一排）
export function drawDots(ctx, x, y, r, n, gap = .2) {
  for (let i = 0; i < n; i++) {
    const dx = x + (i - (n - 1) / 2) * r * gap, dy = y;
    ctx.fillStyle = 'rgba(90,40,60,.35)'; ctx.beginPath(); ctx.arc(dx + 1.5, dy + 2, r * .085, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(dx, dy, r * .085, 0, 6.283); ctx.fill();
  }
}

// 外部素材（assets/level1/，AI 生圖去背後的 PNG）：尚未載入或載入失敗時退回程式繪製
const SPR = {};
function sprite(name) {
  let s = SPR[name];
  if (!s) {
    const im = new Image();
    s = SPR[name] = { im, ok: false };
    im.onload = () => { s.ok = true; };
    im.onerror = () => { s.failed = true; };
    im.src = name; // 專案相對路徑，例如 assets/art/whale.png
  }
  return s.ok ? s.im : null;
}

// 黏土荷葉：帶缺口，顏色＋點數雙重區分（第 1 關）
export function drawLily(ctx, x, y, r, color, alpha) {
  const img = sprite(`assets/level1/lily_${color}.png`);
  if (img) { // 素材上的主體約佔整張圖的 94%，故繪製寬度取 2r / 0.94
    const D = r * 2.13;
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.drawImage(img, x - D / 2, y - D / 2, D, D);
    drawDots(ctx, x, y + r * .4, r, DOTS[color]); // 點數由程式疊加，素材上不畫點
    ctx.restore();
    return;
  }
  const c = CLAY[color];
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(20,60,90,.22)';
  ctx.beginPath(); ctx.ellipse(x + r * .08, y + r * .14, r * .98, r * .9, 0, 0, 6.283); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x, y + r * .1); ctx.arc(x, y + r * .1, r, .3, Math.PI * 2 - .3); ctx.closePath();
  ctx.fillStyle = c.edge; ctx.fill();
  ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r * .94, .3, Math.PI * 2 - .3); ctx.closePath();
  const g = ctx.createRadialGradient(x - r * .3, y - r * .35, r * .05, x, y, Math.max(r, .01));
  g.addColorStop(0, '#ffffff'); g.addColorStop(.35, c.body); g.addColorStop(1, c.edge);
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = Math.max(2, r * .05); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.beginPath(); ctx.ellipse(x - r * .38, y - r * .42, r * .22, r * .09, -.6, 0, 6.283); ctx.fill();
  drawDots(ctx, x, y + r * .4, r, DOTS[color]);
  ctx.restore();
}

// 黏土青蛙（第 1 關）
export function drawFrog(ctx, R, g) {
  const img = sprite('assets/level1/frog.png');
  if (img) { const D = R * 1.6; ctx.drawImage(img, g.x - D / 2, g.y - D / 2, D, D); return; }
  ctx.save(); ctx.translate(g.x, g.y);
  ctx.fillStyle = 'rgba(20,60,90,.22)'; ctx.beginPath(); ctx.ellipse(R * .06, R * .18, R * .6, R * .3, 0, 0, 6.283); ctx.fill();
  const b = ctx.createRadialGradient(-R * .2, -R * .2, R * .1, 0, 0, R * .7);
  b.addColorStop(0, '#e6ffc8'); b.addColorStop(.4, '#b5ec8a'); b.addColorStop(1, '#5fb040');
  ctx.fillStyle = b; ctx.strokeStyle = '#3f8a30'; ctx.lineWidth = Math.max(2, R * .06);
  ctx.beginPath(); ctx.ellipse(0, 0, R * .58, R * .44, 0, 0, 6.283); ctx.fill(); ctx.stroke();
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx * R * .22, -R * .3, R * .17, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3b2432'; ctx.beginPath(); ctx.arc(sx * R * .22 + R * .03, -R * .28, R * .085, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx * R * .22 + R * .06, -R * .32, R * .03, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(255,140,170,.7)'; ctx.beginPath(); ctx.ellipse(sx * R * .36, R * .08, R * .11, R * .06, 0, 0, 6.283); ctx.fill();
  }
  ctx.strokeStyle = '#3f8a30'; ctx.beginPath(); ctx.arc(0, R * .1, R * .16, .2, Math.PI - .2); ctx.stroke();
  ctx.restore();
}

// 黏土錦鯉（第 1 關裝飾，會避開指尖）
export function drawKoi(ctx, R, k) {
  const img = sprite('assets/level1/koi.png');
  if (img) { // 素材頭朝右，與程式版相同，依速度方向旋轉
    const W = R * 2.6, H = W / 2;
    ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(Math.atan2(k.vy, k.vx)); ctx.globalAlpha = .9;
    ctx.drawImage(img, -W / 2, -H / 2, W, H);
    ctx.restore();
    return;
  }
  ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(Math.atan2(k.vy, k.vx)); ctx.globalAlpha = .8;
  ctx.fillStyle = 'rgba(20,60,90,.18)'; ctx.beginPath(); ctx.ellipse(R * .05, R * .08, R * .42, R * .2, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#fff6f0'; ctx.strokeStyle = '#ff9a6b'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, R * .42, R * .2, 0, 0, 6.283); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff8a5c';
  ctx.beginPath(); ctx.ellipse(R * .1, -R * .05, R * .14, R * .09, .3, 0, 6.283); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-R * .38, 0); ctx.lineTo(-R * .68, -R * .2); ctx.lineTo(-R * .68, R * .2); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// 飄落的花瓣（主題 pond 用粉色；其他主題用淡色）
export function drawPetals(ctx, petals, color = 'rgba(255,190,215,.85)') {
  ctx.fillStyle = color;
  for (const q of petals) {
    ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot);
    ctx.beginPath(); ctx.ellipse(0, 0, q.s, q.s * .6, 0, 0, 6.283); ctx.fill(); ctx.restore();
  }
}

// 背景：預先繪製一次（省效能）。theme 為 THEMES 的 key
// 素材狀態：'ok' 已載入、'pending' 載入中、'fail' 失敗（供引擎判斷是否需要重建背景）
export function spriteState(name) {
  const s = SPR[name] || (sprite(name), SPR[name]);
  return s.ok ? 'ok' : s.failed ? 'fail' : 'pending';
}

// 直接繪製素材（中心點 x,y，寬度 size）；素材未就緒時回傳 false，呼叫端改用程式繪製
export function drawSprite(ctx, path, x, y, size, alpha = null) {
  const img = sprite(path);
  if (!img) return false;
  const h = size * img.naturalHeight / img.naturalWidth;
  ctx.save();
  if (alpha !== null) ctx.globalAlpha = alpha;
  ctx.drawImage(img, x - size / 2, y - h / 2, size, h);
  ctx.restore();
  return true;
}

export function buildBg(theme, W, H, DPR, cv, imageName = null) {
  const bg = document.createElement('canvas');
  bg.width = cv.width; bg.height = cv.height;
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const photo = imageName ? sprite(imageName) : null;
  if (photo) { // 滿版背景：等比 cover 置中裁切，不變形（直向手機會裁掉左右，水面置中保留）
    const s = Math.max(W / photo.naturalWidth, H / photo.naturalHeight);
    const dw = photo.naturalWidth * s, dh = photo.naturalHeight * s;
    g.imageSmoothingQuality = 'high';
    g.drawImage(photo, (W - dw) / 2, (H - dh) / 2, dw, dh);
    return bg;
  }
  const t = THEMES[theme] || THEMES.pond, wy = H * .3;
  let lg = g.createLinearGradient(0, 0, 0, wy);
  lg.addColorStop(0, t.sky[0]); lg.addColorStop(1, t.sky[1]);
  g.fillStyle = lg; g.fillRect(0, 0, W, wy + 2);
  lg = g.createLinearGradient(0, wy, 0, H);
  lg.addColorStop(0, t.water[0]); lg.addColorStop(1, t.water[1]);
  g.fillStyle = lg; g.fillRect(0, wy, W, H - wy);
  const s = Math.min(W, H);
  if (t.deco === 'sakura') {
    g.fillStyle = '#c9f2c4';
    g.beginPath(); g.ellipse(W * .2, wy + 4, W * .35, H * .07, 0, Math.PI, 0); g.fill();
    sakura(g, W * .08, wy * .55, s * .09); sakura(g, W * .92, wy * .5, s * .1);
    puff(g, W * .25, H * .1, 34); puff(g, W * .7, H * .07, 42);
  } else if (t.deco === 'glow') {
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,240,150,.7)'; g.beginPath(); g.arc(rand(0, W), rand(0, H), rand(2, 4), 0, 6.283); g.fill(); }
    g.fillStyle = '#2a5f4a'; g.beginPath(); g.ellipse(W * .5, H * .55, W * .6, H * .05, 0, 0, 6.283); g.fill();
  } else if (t.deco === 'clouds') {
    puff(g, W * .2, H * .12, 36); puff(g, W * .6, H * .08, 44); puff(g, W * .85, H * .2, 30);
  } else if (t.deco === 'bubbles') {
    g.strokeStyle = 'rgba(200,245,255,.5)'; g.lineWidth = 3;
    for (let i = 0; i < 18; i++) { g.beginPath(); g.arc(rand(0, W), rand(wy, H), rand(6, 22), 0, 6.283); g.stroke(); }
  } else if (t.deco === 'volcano') {
    g.fillStyle = '#c98f5a'; g.beginPath(); g.moveTo(W * .75, wy); g.lineTo(W * .9, wy - H * .18); g.lineTo(W * 1.05, wy); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)'; puff(g, W * .15, H * .12, 30);
  }
  // 岸邊草叢／地面裝飾
  g.fillStyle = t.deco === 'bubbles' ? '#2f7fb0' : '#8fdc8a';
  for (const x of [0, W]) { g.beginPath(); g.arc(x, H, H * .12, 0, 6.283); g.fill(); }
  return bg;
}
function puff(g, x, y, s) {
  g.fillStyle = 'rgba(255,255,255,.92)';
  g.beginPath(); g.arc(x, y, s, 0, 6.283); g.arc(x + s * .9, y - s * .3, s * .8, 0, 6.283);
  g.arc(x - s * .9, y - s * .2, s * .7, 0, 6.283); g.arc(x + s * .3, y + s * .3, s * .75, 0, 6.283); g.fill();
}
function sakura(g, x, y, s) {
  g.fillStyle = 'rgba(255,183,205,.9)';
  for (const [dx, dy, k] of [[0, 0, 1], [-.6, .25, .8], [.6, .2, .85], [.2, -.5, .7], [-.3, -.1, .75]]) {
    g.beginPath(); g.arc(x + dx * s, y + dy * s, s * k * .5, 0, 6.283); g.fill();
  }
}

export const mkPetal = (W, H, anywhere) => ({
  x: rand(0, W), y: anywhere ? rand(0, H) : -20, vx: rand(-15, 15), vy: rand(20, 45),
  rot: rand(0, 6.28), vr: rand(-2, 2), s: rand(5, 9),
});
export const THEME_KEYS = Object.keys(THEMES);
