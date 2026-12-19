// 遊戲引擎：畫布、遊戲迴圈、計分（連擊／閃電）、手勢與滑鼠／觸控的指向停留、計時、結算。
// 各關只負責「世界」：start／update／targets／hit／draw／hud，不碰畫布與計分細節。
import { stepScore, comboMultiplier, starsBy, LIGHTNING_WINDOW, LIGHTNING_POINTS } from './rules.js';
import { input, detect, makeCalib, updateCalib, cameraOn, clamp } from './input.js';
import * as D from './draw.js';

export const settings = { dwell: 0.7, sound: true, preview: true };
export const game = {
  screen: 'idle',          // idle | play | result | calib
  level: null, mode: 'sprout', inputKind: 'mouse',
  w: null,                 // 各關自己的世界狀態
  score: 0, combo: 0, maxCombo: 0, steps: 0, goal: 1, lightningN: 0,
  time: 90, timeLimit: 90, intro: 0,
  roundT: 0, armed: false, // roundT：目前這題已過秒數；armed：本題是否還能拿閃電獎勵
  clock: 0, parts: [], pops: [], petals: [], banner: null, flash: 0,
  hover: null, dwell: 0, lockRef: null,
  paused: false, cleared: false, stars: 0, calib: null, calibBack: 'play',
};

let cv, ctx, video, W = 0, H = 0, DPR = 1, R = 60, bg = null, bgKey = '';
let onFinish = () => {}, onError = () => {};
let AC = null;

// ---------- 音效 ----------
export function unlockAudio() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume(); } catch { /* 無音訊就靜音 */ } }
function tone(f, dt = 0, len = .25) {
  if (!settings.sound || !AC) return;
  const t0 = AC.currentTime + dt, o = AC.createOscillator(), g = AC.createGain();
  o.type = 'sine'; o.frequency.value = f;
  g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.16, t0 + .015); g.gain.exponentialRampToValueAtTime(.0001, t0 + len);
  o.connect(g).connect(AC.destination); o.start(t0); o.stop(t0 + len + .02);
}
function snd(k) {
  if (!settings.sound || !AC) return;
  if (k === 'ok') { tone(880); tone(1320, .07); }
  else if (k === 'no') { tone(220); tone(160, .1); }
  else if (k === 'win') { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .12, .3)); }
}

// ---------- 畫布 ----------
export function init({ canvas, videoEl, onFinish: fin, onError: err }) {
  cv = canvas; ctx = cv.getContext('2d'); video = videoEl;
  onFinish = fin; onError = err;
  addEventListener('resize', resize);
  // 滑鼠／觸控備援：指標事件寫入同一個 input.tip，讓所有關卡共用同一套判定
  addEventListener('pointermove', ptrMove);
  addEventListener('pointerdown', ptrDown);
  addEventListener('pointerup', ptrUp);
  addEventListener('pointercancel', ptrUp);
  addEventListener('pointerout', e => { if (!e.relatedTarget) ptr.inside = false; });
  resize();
  requestAnimationFrame(loop);
}

// ---------- 滑鼠／觸控（備援）----------
// 只在「遊戲中、未暫停、非手勢模式」且事件發生在畫布上時才接受指標，避免點到選單或暫停按鈕時誤觸關卡。
const ptr = { inside: false };
const ptrActive = () => game.inputKind !== 'cam' && game.screen === 'play' && !game.paused;
function ptrMove(e) {
  if (!ptrActive() || e.target !== cv) return;
  input.tip.x = e.clientX; input.tip.y = e.clientY; input.tip.t = performance.now(); ptr.inside = true;
}
function ptrDown(e) {
  if (!ptrActive() || e.target !== cv) return;
  ptrMove(e); input.tip.grab = true;   // 點一下＝立即選取（不必等停留）
}
function ptrUp(e) {
  if (e.pointerType === 'touch') ptr.inside = false;   // 手指離開即清除指向；已按下的點擊仍會在下一幀處理
}
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  cv.width = (W * DPR) | 0; cv.height = (H * DPR) | 0;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  R = clamp(Math.min(W, H) * 0.085, 36, 96);
  bgKey = ''; // 下一幀重建背景
  if (!game.petals.length) game.petals = Array.from({ length: 22 }, () => D.mkPetal(W, H, true));
}
function ensureBg() {
  const theme = game.level ? game.level.theme : 'pond';
  // 第 1 關使用 AI 生成的滿版背景；載入完成後鍵值改變，下一幀自動重建
  const img = (game.level && game.level.bgImage) || null;
  const key = theme + W + 'x' + H + (img ? D.spriteState(img) : '');
  if (bgKey !== key) { bg = D.buildBg(theme, W, H, DPR, cv, img); bgKey = key; }
}

// ---------- 各關共用的 API ----------
const api = {
  ctx: null,
  get W() { return W; }, get H() { return H; }, get R() { return R; },
  get clock() { return game.clock; }, get mode() { return game.mode; },
  get tip() { return input.tip; },
  get roundT() { return game.roundT; },
  field: () => ({ l: 16, r: W - 16, t: 100, b: H - 60 }),
  // 新的一題開始（閃電獎勵重新計時）
  newPrompt() { game.roundT = 0; game.armed = true; },
  // 正確：計分、連擊、閃電、達標結算
  correct(x, y, color) {
    game.combo++; game.maxCombo = Math.max(game.maxCombo, game.combo);
    const r = stepScore(game.combo, game.armed ? game.roundT : 999);
    game.score += r.points; game.steps++; game.armed = false;
    burst(x, y, color ? D.CLAY[color].body : '#fff');
    pop(x, y - R * .3, `+${r.points}`, '#ffffff');
    if (r.mult > 1) pop(x, y + R * .45, `連擊 ×${r.mult}`, '#fff6b0');
    if (r.lightning) { game.lightningN++; game.flash = .35; pop(x, y - R * 1.2, `⚡極速之星 +${LIGHTNING_POINTS}`, '#fff6b0'); }
    snd('ok');
    if (game.steps >= game.goal) finish(true);
  },
  // 錯誤：連擊歸零
  wrong(x, y, msg) {
    game.combo = 0;
    burst(x, y, '#d8f3ff');
    if (msg) pop(x, y - R * .6, msg, '#ffb3c6');
    snd('no');
  },
  pop, burst,
  tone: (f, dt, len) => tone(f, dt, len),
  banner(t, s, life = 2) { game.banner = { t, s, life, max: life }; },
  // 作為 ctx 的快捷存取（繪圖時才設定）
};

function pop(x, y, t, c) { game.pops.push({ x, y, t, c, life: 1 }); }
function burst(x, y, c) {
  for (let i = 0; i < 22; i++) {
    const a = D.rand(0, 6.283), v = D.rand(80, 320);
    game.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: D.rand(.5, 1), max: 1, c, r: D.rand(3, 6) });
  }
  game.parts.push({ ring: 1, x, y, life: .5, max: .5, c });
  if (game.parts.length > 500) game.parts.splice(0, game.parts.length - 500);
}

// ---------- 流程 ----------
export function startGame(level, mode, inputKind) {
  const m = level.modes[mode];
  Object.assign(game, {
    level, mode, inputKind, score: 0, combo: 0, maxCombo: 0, steps: 0, lightningN: 0,
    goal: m.goal, timeLimit: m.time, time: m.time, intro: 1.5, roundT: 0, armed: false,
    parts: [], pops: [], hover: null, dwell: 0, lockRef: null, flash: 0, paused: false,
    screen: 'play', calib: null, cleared: false,
  });
  api.ctx = ctx;
  game.w = level.start(api, mode);
  game.banner = { t: `第 ${level.no} 關 ${level.name}`, s: `${m.name}：${m.rule}`, life: 2.4, max: 2.4 };
  bgKey = '';
}
export function setPaused(p) { if (game.screen === 'play') game.paused = p; }
function finish(cleared) {
  if (game.screen !== 'play') return;
  game.cleared = cleared;
  game.stars = starsBy(game.level.modes[game.mode].stars, game.score, cleared);
  game.screen = 'result';
  if (cleared) snd('win');
  onFinish({ cleared, stars: game.stars, score: game.score, steps: game.steps, goal: game.goal,
    maxCombo: game.maxCombo, lightningN: game.lightningN, level: game.level, mode: game.mode, inputKind: game.inputKind });
}
export function stopPlay() { game.screen = 'idle'; game.paused = false; }

// ---------- 校正 ----------
export function startCalib() {
  game.calibBack = 'play'; game.calib = makeCalib(); game.paused = false; game.screen = 'calib';
}
export function cancelCalib() { if (game.screen === 'calib') { game.calib = null; game.screen = game.calibBack; } }

// ---------- 更新 ----------
function activate(t, now) {
  game.lockRef = t.ref;   // 指向同一目標時不重複觸發，直到移開
  game.hover = null; game.dwell = 0;
  game.level.hit(game.w, t.ref, api);
}
function update(dt, now) {
  game.clock += dt;
  for (const q of game.petals) {
    q.x += (q.vx + Math.sin(game.clock + q.rot) * 12) * dt; q.y += q.vy * dt; q.rot += q.vr * dt;
    if (q.y > H + 20) Object.assign(q, D.mkPetal(W, H, false));
  }
  if (game.screen === 'calib') {
    const r = updateCalib(game.calib, dt, now);
    if (r !== 'progress' && r !== 'wait') {
      if (r === 'done') { api.banner('校正完成', '手指位置已對齊投影畫面', 2); snd('win'); }
      else api.banner('校正失敗', '四個點太接近，請重新校正', 2.5);
      game.calib = null; game.screen = game.calibBack;
    }
    return effects(dt);
  }
  if (game.screen !== 'play' || game.paused) return effects(dt);

  game.level.update(game.w, dt, api);
  if (game.screen !== 'play') return effects(dt);
  if (game.intro > 0) game.intro -= dt;
  else {
    game.time -= dt; game.roundT += dt;
    // 指向停留或捏合：鎖定目標；只有開場結束後才能動作
    // 手勢：指向在 400 ms 內更新才算數；滑鼠／觸控：游標在畫布內或剛按下才算數
    const vis = game.inputKind === 'cam' ? now - input.tip.t < 400 : (ptr.inside || input.tip.grab);
    let best = null, bd = Infinity;
    const list = vis ? game.level.targets(game.w, api) : [];
    for (const t of list) {
      const d = dist(t.x, t.y, input.tip.x, input.tip.y);
      if (d < t.r && d < bd) { bd = d; best = t; }
    }
    if (!best) game.lockRef = null;
    // 手勢的「同一目標未移開前不重複」鎖定；點擊（滑鼠／觸控）不受鎖定限制，可重複點同一目標
    const locked = best && game.lockRef !== null && best.ref === game.lockRef;
    if (locked && game.inputKind === 'cam') best = null;
    if (best !== game.hover) { game.hover = best; game.dwell = 0; } else if (best) game.dwell += dt;
    if (input.tip.grab) {
      input.tip.grab = false;
      if (best && game.intro <= 0) activate(best, now);
    } else if (best && !locked && game.intro <= 0 && game.dwell >= settings.dwell) {
      activate(best, now);
    }
    if (game.screen === 'play' && game.time <= 0) { game.time = 0; finish(false); }
  }
  input.tip.grab = false;
  effects(dt);
}
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
function effects(dt) {
  for (const p of game.parts) { p.life -= dt; if (!p.ring) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .95; p.vy *= .95; } }
  game.parts = game.parts.filter(p => p.life > 0);
  for (const p of game.pops) { p.life -= dt; p.y -= 45 * dt; }
  game.pops = game.pops.filter(p => p.life > 0);
  if (game.banner && (game.banner.life -= dt) <= 0) game.banner = null;
  game.flash = Math.max(0, game.flash - dt);
}

// ---------- 繪圖 ----------
function render(now) {
  ensureBg();
  ctx.drawImage(bg, 0, 0, W, H);
  D.drawPetals(ctx, game.petals, game.level && game.level.petalColor);
  if (game.screen === 'calib') drawCalib(now);
  else if (game.level) {
    api.ctx = ctx;
    game.level.draw(game.w, api);
    if (game.hover && game.dwell > 0) { // 指向停留進度環
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(game.hover.x, game.hover.y, game.hover.r * 1.08, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.min(1, game.dwell / settings.dwell)); ctx.stroke();
    }
    for (const p of game.parts) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      if (p.ring) { ctx.strokeStyle = p.c; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(p.x, p.y, R * (1.2 + (1 - p.life / p.max) * .6), 0, 6.283); ctx.stroke(); }
      else { ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const p of game.pops) { ctx.globalAlpha = Math.min(1, p.life * 2); D.textPop(ctx, p.t, p.x, p.y, R * .42, p.c); }
    ctx.globalAlpha = 1;
    if (game.screen === 'play') hud();
    if (game.flash > 0) { ctx.fillStyle = `rgba(255,250,200,${game.flash * .5})`; ctx.fillRect(0, 0, W, H); }
  }
  if (game.banner) drawBanner();
  if (settings.preview && cameraOn() && (game.screen === 'play' || game.screen === 'calib')) drawPreview();
  if (game.screen === 'play' || game.screen === 'calib') {
    if (ptr.inside || now - input.tip.t < 400) {   // 滑鼠游標停著也要顯示
      ctx.fillStyle = input.tip.pinch ? 'rgba(255,235,143,.95)' : 'rgba(255,143,177,.4)';
      ctx.beginPath(); ctx.arc(input.tip.x, input.tip.y, 16, 0, 6.283); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
    }
  }
}

function hud() {
  const narrow = W < 640, fs = narrow ? 17 : 22, m = game.level.modes[game.mode];
  const h = game.level.hud ? game.level.hud(game.w, api) : { center: '' };
  D.panel(ctx, 12, 10, W - 24, 80, 22);
  ctx.textBaseline = 'middle'; ctx.fillStyle = D.INK;
  ctx.textAlign = 'left'; ctx.font = `900 ${fs}px ${D.FONT}`;
  ctx.fillText(narrow ? `第${game.level.no}關` : `第 ${game.level.no} 關　${m.name}`, 28, 36);
  ctx.textAlign = 'center'; ctx.font = `700 ${fs - 2}px ${D.FONT}`;
  if (h.dot) { ctx.fillStyle = h.dot.body; ctx.strokeStyle = h.dot.edge; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(W / 2 - (narrow ? 62 : 100), 36, narrow ? 9 : 11, 0, 6.283); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = D.INK; ctx.fillText(h.center || '', W / 2 + (narrow ? 8 : 16), 36);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ff6f9c'; ctx.font = `900 ${fs + 4}px ${D.FONT}`;
  ctx.fillText(`${game.score}`, W - 28, 36);
  ctx.textAlign = 'left'; ctx.font = `700 ${narrow ? 14 : 16}px ${D.FONT}`; ctx.fillStyle = D.INK;
  ctx.fillText(`進度 ${game.steps}/${game.goal}${h.prog ? '　' + h.prog : ''}`, 28, 67);
  const mult = comboMultiplier(game.combo + 1);
  ctx.textAlign = 'center'; ctx.fillStyle = game.combo >= 3 ? '#ff6f9c' : D.INK;
  ctx.fillText(`連擊 ${game.combo}　倍率 ×${mult}`, W / 2, 67);
  if (game.armed && game.roundT <= LIGHTNING_WINDOW) {
    ctx.textAlign = 'right'; ctx.fillStyle = '#e0a000';
    ctx.fillText(`⚡ ${Math.max(0, LIGHTNING_WINDOW - game.roundT).toFixed(1)}s`, W - 28, 67);
  }
  const pct = clamp(game.time / game.timeLimit, 0, 1);
  ctx.fillStyle = '#ffe0ea'; D.rrect(ctx, 12, 96, W - 24, 8, 4); ctx.fill();
  ctx.fillStyle = game.time < 10 ? '#ff6f9c' : '#7fd8c0'; D.rrect(ctx, 12, 96, (W - 24) * pct, 8, 4); ctx.fill();
  const hintByKind = { cam: '伸出食指指向目標停住，或捏合拇指與食指', mouse: '游標移到目標上停住，或直接點一下', touch: '直接點一下目標即可' };
  const hint = hintByKind[game.inputKind] || hintByKind.mouse;
  const bw = Math.min(W - 40, narrow ? 320 : 560);
  ctx.textAlign = 'center'; ctx.font = `700 ${narrow ? 14 : 16}px ${D.FONT}`;
  D.panel(ctx, W / 2 - bw / 2, H - 50, bw, 34, 17);
  ctx.fillStyle = D.INK;
  ctx.fillText(narrow ? hint : `${hint}　·　P 暫停　C 校正　F 全螢幕`, W / 2, H - 33);
}

function drawBanner() {
  const b = game.banner, a = Math.min(1, b.life * 3, (b.max - b.life) * 4 + .2);
  ctx.globalAlpha = a;
  const w = Math.min(W - 32, 600), h = 150;
  D.panel(ctx, W / 2 - w / 2, H / 2 - h / 2, w, h, 26);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = D.INK; ctx.font = `900 ${Math.min(46, W / 10)}px ${D.FONT}`;
  ctx.fillText(b.t, W / 2, H / 2 - 22);
  ctx.fillStyle = '#ff6f9c'; ctx.font = `700 ${Math.min(20, W / 22)}px ${D.FONT}`;
  ctx.fillText(b.s, W / 2, H / 2 + 32);
  ctx.globalAlpha = 1;
}

function drawCalib(now) {
  const C = game.calib;
  ctx.fillStyle = 'rgba(255,245,252,.8)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.fillStyle = D.INK; ctx.font = `900 ${Math.min(30, W / 16)}px ${D.FONT}`;
  ctx.fillText(`投影校正 ${Math.min(C.i + 1, 4)}/4`, W / 2, H / 2 - 20);
  ctx.font = `500 ${Math.min(18, W / 26)}px ${D.FONT}`;
  ctx.fillText('把食指指尖放在發光圓圈正中央，停住不動約 2 秒（Esc 取消）', W / 2, H / 2 + 18);
  const T = [[.12, .15], [.88, .15], [.88, .85], [.12, .85]];
  T.forEach(([u, v], i) => {
    const x = u * W, y = v * H, on = i === C.i;
    ctx.strokeStyle = i < C.i ? '#4fae6c' : on ? '#ff8fb1' : 'rgba(255,255,255,.9)';
    ctx.lineWidth = on ? 6 : 4; ctx.beginPath(); ctx.arc(x, y, 34, 0, 6.283); ctx.stroke();
    if (on && C.hold > 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(x, y, 46, -Math.PI / 2, -Math.PI / 2 + 6.283 * C.hold / 1.5); ctx.stroke(); }
  });
  const seen = now - input.rawT < 300;
  ctx.fillStyle = seen ? '#4fae6c' : '#e0557a'; ctx.font = `700 16px ${D.FONT}`;
  ctx.fillText(seen ? '已偵測到手' : '沒看到手，請把手伸到鏡頭前', W / 2, H / 2 + 56);
}

function drawPreview() {
  if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;
  const w = Math.min(200, W * .25), h = w * (video.videoHeight / video.videoWidth), x = 16, y = H - 60 - h;
  ctx.save();
  D.rrect(ctx, x, y, w, h, 12); ctx.clip();
  if (input.mirror) { ctx.translate(x * 2 + w, 0); ctx.scale(-1, 1); }
  ctx.globalAlpha = .85;
  try { ctx.drawImage(video, x, y, w, h); } catch { /* 影像暫時不可用就跳過 */ }
  ctx.globalAlpha = 1;
  if (input.lastLm) input.lastLm.forEach((p, i) => {
    ctx.fillStyle = i === 8 ? '#ffd84a' : '#ff8fb1';
    ctx.beginPath(); ctx.arc(x + p.x * w, y + p.y * h, i === 8 ? 5 : 2.5, 0, 6.283); ctx.fill();
  });
  ctx.restore();
  ctx.strokeStyle = '#ffb3c9'; ctx.lineWidth = 4; D.rrect(ctx, x, y, w, h, 12); ctx.stroke();
}

// ---------- 迴圈 ----------
let tPrev = performance.now(), loopErrors = 0;
function loop(now) {
  try {
    const dt = Math.min(.05, (now - tPrev) / 1000); tPrev = now;
    detect(now);
    update(dt, now);
    render(now);
  } catch (e) {
    if (loopErrors++ < 3) { console.error(e); onError(`畫面發生錯誤，請重新整理後再試：${e?.message || e}`); }
  }
  requestAnimationFrame(loop);
}
