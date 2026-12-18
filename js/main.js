// 第 1 關「彩虹荷葉池」主程式：畫面、遊戲迴圈、介面事件（v2：卡通黏土風、依裝置選輸入）
import {
  COLORS, MODES, TIME_LIMIT, LIGHTNING_WINDOW, LIGHTNING_POINTS,
  requiredColor, judgeStep, stepScore, starsFor, comboMultiplier,
} from './rules.js';
import {
  input, startCamera, stopCamera, cameraOn, detect,
  makeCalib, updateCalib, clamp, CAL_TARGETS,
} from './input.js';

const $ = id => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d'), video = $('vid');
const FONT = '"Zen Maru Gothic","Noto Sans TC",system-ui,sans-serif';
const rand = (a, b) => a + Math.random() * (b - a);
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const INK = '#6b3d5e';   // 文字主色（暖紫棕）

// 黏土風配色：body＝亮面，edge＝暗邊（厚度感）
const CLAY = {
  red:    { body: '#ff9aab', edge: '#d9557a' },
  orange: { body: '#ffc27e', edge: '#e0883e' },
  yellow: { body: '#ffeb8f', edge: '#d9ad2c' },
  green:  { body: '#aaeebb', edge: '#4fae6c' },
  blue:   { body: '#9ad9ff', edge: '#3f8fd6' },
};
const COLOR_NAME = { red: '紅', orange: '橙', yellow: '黃', green: '綠', blue: '藍' };
const DOTS = { red: 1, orange: 2, yellow: 3, green: 4, blue: 5 }; // 點數：顏色＋點數雙重區分（色弱也分得出來）

// ===== 裝置與輸入偵測 =====
// 規則：已授權鏡頭（且有鏡頭裝置）→ 預設手勢；沒有鏡頭 → 觸控或滑鼠二選一（手機預設觸控、電腦預設滑鼠）
const IS_TOUCH = (navigator.maxTouchPoints || 0) > 0 || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
async function cameraState() {
  let exists = false, granted = false;
  try { exists = (await navigator.mediaDevices?.enumerateDevices())?.some(d => d.kind === 'videoinput') ?? false; } catch { /* 無法列舉就當作沒有 */ }
  try { granted = (await navigator.permissions?.query({ name: 'camera' }))?.state === 'granted'; } catch { /* 部分瀏覽器不支援查詢 */ }
  return { exists, granted };
}
const recommendedInput = ({ exists, granted }) => (exists && granted ? 'cam' : IS_TOUCH ? 'touch' : 'mouse');

// ===== 設定（localStorage 失敗也能玩；只存設定與最高分，不含影像）=====
const KEY = 'starlight.l1.v1';
const cfg = { mode: 'sprout', dwell: 0.7, sound: true, preview: true, H: null, best: { sprout: 0, star: 0 } };
try {
  const o = JSON.parse(localStorage.getItem(KEY) || '{}');
  if (MODES[o.mode]) cfg.mode = o.mode;
  if (typeof o.dwell === 'number') cfg.dwell = clamp(o.dwell, .3, 1.5);
  if (typeof o.sound === 'boolean') cfg.sound = o.sound;
  if (typeof o.preview === 'boolean') cfg.preview = o.preview;
  if (Array.isArray(o.H) && o.H.length === 9) cfg.H = o.H;
  if (o.best && typeof o.best === 'object') cfg.best = { ...cfg.best, ...o.best };
} catch { /* 設定損毀時使用預設值 */ }
input.H = cfg.H;
const saveCfg = () => { try { cfg.H = input.H; localStorage.setItem(KEY, JSON.stringify(cfg)); } catch { /* 無法儲存就略過 */ } };

// ===== 遊戲狀態 =====
const S = {
  screen: 'menu',          // menu | play | result | calib
  inputKind: 'mouse',      // cam | mouse | touch
  lastInputKind: 'mouse',  // 上一局用的輸入方式（供「再玩一次」）
  mode: cfg.mode,
  paused: false,
  score: 0, combo: 0, maxCombo: 0, steps: 0, stepIndex: 0, lightningN: 0,
  time: TIME_LIMIT, intro: 0, roundT: 0,   // roundT：目前這題已經過的秒數（閃電獎勵用）
  pads: [], frogs: [], koi: [], parts: [], pops: [], petals: [],
  banner: null, flash: 0, hover: null, dwell: 0, clock: 0,
  calib: null, calibBack: 'menu', needCam: false, stars: 0, cleared: false,
};

// ===== 畫布與背景 =====
let W = 0, H = 0, DPR = 1, R = 60, bg = null;
const field = () => ({ l: 16, r: W - 16, t: 100, b: H - 60 });
const waterY = () => H * .3;    // 天空與池水的分界

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  cv.width = (W * DPR) | 0; cv.height = (H * DPR) | 0;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  R = clamp(Math.min(W, H) * 0.085, 36, 96);
  buildBg();
  if (!S.petals.length) S.petals = Array.from({ length: 22 }, () => mkPetal(true));
  const f = field();
  for (const p of S.pads) { p.x = clamp(p.x, f.l + R, f.r - R); p.y = clamp(p.y, f.t + R, f.b - R); }
}

// 蓬鬆雲朵：幾顆白色圓圈疊起來
function puff(g, x, y, s) {
  g.fillStyle = 'rgba(255,255,255,.92)';
  g.beginPath(); g.arc(x, y, s, 0, 6.283); g.arc(x + s * .9, y - s * .3, s * .8, 0, 6.283);
  g.arc(x - s * .9, y - s * .2, s * .7, 0, 6.283); g.arc(x + s * .3, y + s * .3, s * .75, 0, 6.283); g.fill();
}
// 櫻花樹冠：粉色圓團
function sakura(g, x, y, s) {
  g.fillStyle = 'rgba(255,183,205,.9)';
  for (const [dx, dy, k] of [[0, 0, 1], [-.6, .25, .8], [.6, .2, .85], [.2, -.5, .7], [-.3, -.1, .75]]) {
    g.beginPath(); g.arc(x + dx * s, y + dy * s, s * k * .5, 0, 6.283); g.fill();
  }
}

// 背景預先繪製一次（省效能）：粉藍天空、遠山櫻花、雲朵、水色池面、岸邊草叢
function buildBg() {
  bg = document.createElement('canvas');
  bg.width = cv.width; bg.height = cv.height;
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const wy = waterY();
  let lg = g.createLinearGradient(0, 0, 0, wy);
  lg.addColorStop(0, '#b9e6ff'); lg.addColorStop(1, '#ffe4f1');
  g.fillStyle = lg; g.fillRect(0, 0, W, wy + 2);
  lg = g.createLinearGradient(0, wy, 0, H);
  lg.addColorStop(0, '#9fe9ea'); lg.addColorStop(1, '#4fc1de');
  g.fillStyle = lg; g.fillRect(0, wy, W, H - wy);
  // 遠山（淡綠）與櫻花樹
  g.fillStyle = '#c9f2c4';
  g.beginPath(); g.ellipse(W * .2, wy + 4, W * .35, H * .07, 0, Math.PI, 0); g.fill();
  g.beginPath(); g.ellipse(W * .8, wy + 4, W * .4, H * .09, 0, Math.PI, 0); g.fill();
  sakura(g, W * .08, wy * .55, Math.min(W, H) * .09);
  sakura(g, W * .92, wy * .5, Math.min(W, H) * .1);
  // 雲
  puff(g, W * .25, H * .1, 34); puff(g, W * .7, H * .07, 42); puff(g, W * .5, H * .17, 26);
  // 水面漣漪
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    g.beginPath(); g.ellipse(rand(0, W), rand(wy + 30, H), rand(30, 90), rand(6, 14), 0, 0.2, 2.9); g.stroke();
  }
  // 岸邊草叢（畫面左右兩側）
  g.fillStyle = '#8fdc8a';
  for (const x of [0, W]) { g.beginPath(); g.arc(x, H, H * .12, 0, 6.283); g.fill(); }
}

// ===== 荷葉、青蛙、錦鯉、花瓣 =====
function makePad(others) {
  const f = field(); let x, y;
  for (let i = 0; i < 40; i++) {
    x = rand(f.l + R, f.r - R); y = rand(f.t + R, f.b - R);
    if (others.every(p => dist(p.x, p.y, x, y) > R * 2.4) && dist(input.tip.x, input.tip.y, x, y) > R * 1.5) break;
  }
  // 約 35% 機率直接出現本題顏色，確保好踩
  const color = Math.random() < .35 ? requiredColor(S.mode, S.stepIndex) : COLORS[(Math.random() * COLORS.length) | 0];
  return { x, y, color, cd: 0, age: 0, shake: 0, blocked: false, ph: rand(0, 6.28) };
}
function ensureRequired() { // 每題至少 2 片可踩的本色荷葉
  const req = requiredColor(S.mode, S.stepIndex);
  let need = 2 - S.pads.filter(p => p.color === req && p.cd === 0).length;
  for (const p of S.pads) {
    if (need <= 0) break;
    if (p.color !== req && p.cd === 0) { p.color = req; need--; }
  }
}
const mkFrog = () => {
  const f = field(), sp = rand(40, 65) * Math.min(W, H) / 800, a = rand(0, 6.283);
  return { x: rand(f.l + R, f.r - R), y: rand(f.t + R, f.b - R), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp };
};
const mkKoi = () => {
  const f = field();
  return { x: rand(f.l, f.r), y: rand(f.t, f.b), vx: rand(-30, 30), vy: rand(-30, 30), ph: rand(0, 6.28) };
};
function mkPetal(anywhere) {
  return { x: rand(0, W), y: anywhere ? rand(0, H) : -20, vx: rand(-15, 15), vy: rand(20, 45), rot: rand(0, 6.28), vr: rand(-2, 2), s: rand(5, 9) };
}

// ===== 特效 =====
function burst(x, y, c) {
  for (let i = 0; i < 22; i++) {
    const a = rand(0, 6.283), v = rand(80, 320);
    S.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(.5, 1), max: 1, c, r: rand(3, 6) });
  }
  S.parts.push({ ring: 1, x, y, life: .5, max: .5, c });
  if (S.parts.length > 500) S.parts.splice(0, S.parts.length - 500);
}
const pop = (x, y, t, c) => S.pops.push({ x, y, t, c, life: 1 });

// ===== 音效（WebAudio 合成，不需音檔）=====
let AC = null;
function unlockAudio() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume(); } catch { /* 無音訊裝置就靜音 */ } }
function snd(k) {
  if (!cfg.sound || !AC) return;
  const seq = { ok: [[880, 0], [1320, .07]], no: [[220, 0], [160, .1]], win: [[523, 0], [659, .12], [784, .24], [1047, .36]] }[k];
  const t0 = AC.currentTime;
  for (const [f, dt] of seq) {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = k === 'no' ? 'square' : 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(.0001, t0 + dt);
    g.gain.exponentialRampToValueAtTime(k === 'no' ? .04 : .16, t0 + dt + .015);
    g.gain.exponentialRampToValueAtTime(.0001, t0 + dt + .25);
    o.connect(g).connect(AC.destination); o.start(t0 + dt); o.stop(t0 + dt + .28);
  }
}

// ===== 關卡流程 =====
function startRun() {
  Object.assign(S, {
    score: 0, combo: 0, maxCombo: 0, steps: 0, stepIndex: 0, lightningN: 0,
    time: TIME_LIMIT, intro: 1.5, roundT: 0, parts: [], pops: [], hover: null, dwell: 0,
    flash: 0, paused: false, screen: 'play', calib: null,
  });
  S.pads = [];
  const n = S.mode === 'sprout' ? 8 : 9;
  for (let i = 0; i < n; i++) S.pads.push(makePad(S.pads));
  S.frogs = S.mode === 'star' ? [mkFrog(), mkFrog()] : [];
  S.koi = [mkKoi(), mkKoi(), mkKoi()];
  ensureRequired();
  const m = MODES[S.mode];
  S.banner = { t: '第 1 關 彩虹荷葉池', s: `${m.name}：${m.rule}`, life: 2.2, max: 2.2 };
}

// 踩下荷葉（指向停住、捏合、點擊或觸碰）
function act(p) {
  if (p.cd > 0 || S.intro > 0) return;
  if (judgeStep(S.mode, S.stepIndex, p)) correct(p);
  else wrong(p);
}

function correct(p) {
  S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo);
  const r = stepScore(S.combo, S.roundT);
  S.score += r.points; S.steps++; S.stepIndex++; S.roundT = 0;
  burst(p.x, p.y, CLAY[p.color].body);
  pop(p.x, p.y - R * .3, `+${r.points}`, '#ffffff');
  if (r.mult > 1) pop(p.x, p.y + R * .45, `連擊 ×${r.mult}`, '#fff6b0');
  if (r.lightning) {
    S.lightningN++; S.flash = .35;
    pop(p.x, p.y - R * 1.2, `⚡極速之星 +${LIGHTNING_POINTS}`, '#fff6b0');
  }
  Object.assign(p, makePad(S.pads.filter(q => q !== p))); // 踩過的荷葉換位置重生
  ensureRequired();
  snd('ok');
  if (S.steps >= MODES[S.mode].goal) finish(true);
}

function wrong(p) {
  S.combo = 0; p.cd = 1.5; p.shake = .45; // 踩錯：連擊歸零、荷葉下沉一段時間
  burst(p.x, p.y, '#d8f3ff');
  S.parts.push({ ring: 1, x: p.x, y: p.y, life: .4, max: .4, c: '#ffb3c6' });
  pop(p.x, p.y - R * .6, p.blocked ? '青蛙擋住了！' : '不是這題的荷葉', '#ffb3c6');
  snd('no');
}

function finish(cleared) {
  S.cleared = cleared;
  S.stars = starsFor(S.mode, S.score, cleared);
  if (S.score > (cfg.best[S.mode] || 0)) cfg.best[S.mode] = S.score;
  saveCfg();
  if (cleared) snd('win');
  S.screen = 'result';
  S.lastInputKind = S.inputKind;      // 記住上一局用哪種輸入
  stopCamera();                       // 結算時釋放鏡頭
  if (S.inputKind === 'cam') S.inputKind = 'mouse';
  showBest();
  showResult();
}

// ===== 攝影機流程 =====
const status = (t, err) => { $('status').textContent = t; $('status').className = err ? 'err' : ''; };
function camError(e) {
  const n = e?.name || e?.message;
  const msg = n === 'INSECURE' ? '需在 https 或 localhost 開啟才能用攝影機（例如 GitHub Pages）。'
    : n === 'NotAllowedError' ? '攝影機權限被拒絕：請點網址列的相機圖示改成「允許」後再試。'
    : n === 'NotFoundError' ? '找不到攝影機，請確認已接上，或改用滑鼠／觸控。'
    : n === 'NotReadableError' ? '攝影機被其他程式占用，請先關閉視訊軟體。'
    : '模型或攝影機載入失敗，請檢查網路後重試；也可以先用滑鼠或觸控試玩。';
  stopCamera(); S.inputKind = S.inputKind === 'cam' ? 'mouse' : S.inputKind;
  status(msg, true);
}
// 手勢模式：請求鏡頭；失敗回傳 false（呼叫端決定要回選單或退回滑鼠）
async function acquireCam(deviceId) {
  try {
    await startCamera(video, deviceId, m => status(m));
    S.inputKind = 'cam';
    status('');
    listCams();
    return true;
  } catch (e) { camError(e); return false; }
}
// 列出可用鏡頭（只取名稱與 ID，不取得影像）
async function listCams() {
  try {
    const cams = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
    const curId = input.stream?.getVideoTracks()[0]?.getSettings().deviceId;
    const sel = $('selCam'); sel.textContent = '';
    cams.forEach((c, i) => {
      const o = document.createElement('option');
      o.value = c.deviceId; o.textContent = c.label || `攝影機 ${i + 1}`; o.selected = c.deviceId === curId;
      sel.append(o);
    });
  } catch { /* 列舉失敗不影響遊玩 */ }
}

// ===== 畫面切換 =====
const show = (id, on) => { $(id).hidden = !on; };
function enterPlay() {
  show('menu', false); show('result', false); show('pause', false);
  show('camOn', S.inputKind === 'cam');
  startRun();
}
function toMenu() {
  stopCamera();                        // 回選單一定釋放鏡頭
  S.screen = 'menu'; S.paused = false; S.inputKind = 'mouse';
  show('pause', false); show('result', false); show('camOn', false); show('menu', true);
  showBest();
}
function showBest() {
  const b = cfg.best;
  $('best').textContent = `最高分｜星芽：${b.sprout || 0}　星辰：${b.star || 0}`;
}
function showResult() {
  const m = MODES[S.mode];
  $('resTitle').textContent = S.cleared ? '過關！' : '時間到';
  $('resStars').textContent = '★'.repeat(S.stars) + '☆'.repeat(3 - S.stars);
  $('resScore').textContent = `總分 ${S.score}（${m.name}）`;
  $('resInfo').textContent = `完成 ${S.steps}/${m.goal} 片　最高連擊 ×${S.maxCombo}　極速之星 ${S.lightningN} 次`;
  show('camOn', false); show('result', true);
  $('btnAgain').focus();
}
function setPause(p) {
  if (S.screen !== 'play') return;     // 校正中不開暫停選單
  S.paused = p;
  show('pause', p);
  const cam = S.inputKind === 'cam';
  $('camTools').hidden = $('camPick').hidden = !cam;
  if (p) $('btnResume').focus();
}
// 離開前暫停；回到遊戲時若需要就重開鏡頭
async function resumeGame() {
  show('pause', false); S.paused = false;
  if (S.needCam && S.inputKind === 'cam') {
    S.needCam = false;
    const ok = await acquireCam($('selCam').value || null);
    show('camOn', ok);
  }
}

// ===== 投影校正（沿用 3Dplayer 的 4 點透視做法）=====
function startCalib() {
  if (S.inputKind !== 'cam') { S.banner = { t: '需要鏡頭', s: '手勢模式才能做投影校正', life: 2, max: 2 }; show('pause', false); S.paused = false; return; }
  S.calibBack = 'play';
  S.calib = makeCalib();
  S.paused = false; show('pause', false);
  S.screen = 'calib';
}
function drawCalib(now) {
  const C = S.calib;
  ctx.fillStyle = 'rgba(255,245,252,.8)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.fillStyle = INK; ctx.font = `900 ${Math.min(30, W / 16)}px ${FONT}`;
  ctx.fillText(`投影校正 ${Math.min(C.i + 1, 4)}/4`, W / 2, H / 2 - 20);
  ctx.font = `500 ${Math.min(18, W / 26)}px ${FONT}`; ctx.fillStyle = INK;
  ctx.fillText('把食指指尖放在發光圓圈正中央，停住不動約 2 秒（Esc 取消）', W / 2, H / 2 + 18);
  CAL_TARGETS.forEach(([u, v], i) => {
    const x = u * W, y = v * H, on = i === C.i;
    ctx.strokeStyle = i < C.i ? '#4fae6c' : on ? '#ff8fb1' : 'rgba(255,255,255,.9)';
    ctx.lineWidth = on ? 6 : 4; ctx.beginPath(); ctx.arc(x, y, 34, 0, 6.283); ctx.stroke();
    if (on && C.hold > 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(x, y, 46, -Math.PI / 2, -Math.PI / 2 + 6.283 * C.hold / 1.5); ctx.stroke(); }
  });
  const seen = now - input.rawT < 300;
  ctx.fillStyle = seen ? '#4fae6c' : '#e0557a'; ctx.font = `700 16px ${FONT}`;
  ctx.fillText(seen ? '已偵測到手' : '沒看到手，請把手伸到鏡頭前', W / 2, H / 2 + 56);
}
function stepCalib(dt, now) {
  const r = updateCalib(S.calib, dt, now);
  if (r === 'progress' || r === 'wait') return;
  if (r === 'done') { S.banner = { t: '校正完成', s: '手指位置已對齊投影畫面', life: 2, max: 2 }; snd('win'); saveCfg(); }
  else S.banner = { t: '校正失敗', s: '四個點太接近，請重新校正', life: 2.5, max: 2.5 };
  S.calib = null; S.screen = S.calibBack;
}

// ===== 主迴圈 =====
let tPrev = performance.now();
function loop(now) {
  const dt = Math.min(.05, (now - tPrev) / 1000); tPrev = now;
  detect(now);
  update(dt, now);
  render(now);
  requestAnimationFrame(loop);
}

function update(dt, now) {
  S.clock += dt;
  for (const q of S.petals) { // 櫻花花瓣飄落（純視覺）
    q.x += (q.vx + Math.sin(S.clock + q.rot) * 12) * dt; q.y += q.vy * dt; q.rot += q.vr * dt;
    if (q.y > H + 20) Object.assign(q, mkPetal(false));
  }
  if (S.screen === 'calib') { stepCalib(dt, now); updateEffects(dt); return; }
  if (S.screen !== 'play' || S.paused) { updateEffects(dt); return; }

  const f = field();
  // 錦鯉：會避開指尖（純視覺，不影響判定）
  const tipOn = now - input.tip.t < 400;
  for (const k of S.koi) {
    if (tipOn) {
      const d = dist(k.x, k.y, input.tip.x, input.tip.y);
      if (d < 180 && d > 1) { k.vx += (k.x - input.tip.x) / d * 260 * dt; k.vy += (k.y - input.tip.y) / d * 260 * dt; }
    }
    const sp = Math.hypot(k.vx, k.vy);
    if (sp > 160) { k.vx *= 160 / sp; k.vy *= 160 / sp; }
    if (sp < 25) { k.vx *= 1.02; k.vy *= 1.02; }
    k.x += k.vx * dt; k.y += k.vy * dt;
    if (k.x < f.l || k.x > f.r) k.vx = -k.vx;
    if (k.y < f.t || k.y > f.b) k.vy = -k.vy;
    k.x = clamp(k.x, f.l, f.r); k.y = clamp(k.y, f.t, f.b);
  }
  // 青蛙（星辰模式）：在池面上跳來跳去，壓住荷葉時該葉不能踩
  for (const g of S.frogs) {
    g.x += g.vx * dt; g.y += g.vy * dt;
    if (g.x < f.l + R || g.x > f.r - R) g.vx = -g.vx;
    if (g.y < f.t + R || g.y > f.b - R) g.vy = -g.vy;
    g.x = clamp(g.x, f.l + R, f.r - R); g.y = clamp(g.y, f.t + R, f.b - R);
  }
  for (const p of S.pads) {
    p.age += dt; p.cd = Math.max(0, p.cd - dt); p.shake = Math.max(0, p.shake - dt);
    p.blocked = S.frogs.some(g => dist(g.x, g.y, p.x, p.y) < R * .85);
  }

  if (S.intro > 0) S.intro -= dt;
  else {
    S.time -= dt; S.roundT += dt;
    // 指向停住（dwell）、捏合、點擊或觸碰即踩
    const vis = now - input.tip.t < 400;
    let best = null, bd = R * 1.25;
    if (vis) for (const p of S.pads) {
      if (p.cd > 0) continue;
      const d = dist(p.x, p.y, input.tip.x, input.tip.y);
      if (d < bd) { bd = d; best = p; }
    }
    if (best !== S.hover) { S.hover = best; S.dwell = 0; } else if (best) S.dwell += dt;
    if (input.tip.grab) {
      input.tip.grab = false;
      if (best) act(best);
    } else if (best && S.dwell >= cfg.dwell) {
      act(best);
      S.hover = null; S.dwell = 0;
    }
    if (S.screen === 'play' && S.time <= 0) { S.time = 0; finish(false); }
  }
  input.tip.grab = false;
  updateEffects(dt);
}

function updateEffects(dt) {
  for (const p of S.parts) { p.life -= dt; if (!p.ring) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .95; p.vy *= .95; } }
  S.parts = S.parts.filter(p => p.life > 0);
  for (const p of S.pops) { p.life -= dt; p.y -= 45 * dt; }
  S.pops = S.pops.filter(p => p.life > 0);
  if (S.banner && (S.banner.life -= dt) <= 0) S.banner = null;
  S.flash = Math.max(0, S.flash - dt);
}

// ===== 繪圖：卡通黏土風 =====
// 黏土荷葉：柔和陰影＋厚實暗邊＋亮面高光＋缺口
function drawLily(x, y, r, color, alpha) {
  const c = CLAY[color];
  ctx.save(); ctx.globalAlpha = alpha;
  // 1. 投影（像黏土放在桌上）
  ctx.fillStyle = 'rgba(20,60,90,.22)';
  ctx.beginPath(); ctx.ellipse(x + r * .08, y + r * .14, r * .98, r * .9, 0, 0, 6.283); ctx.fill();
  // 2. 厚度：暗色底層往下偏移
  ctx.beginPath(); ctx.moveTo(x, y + r * .1); ctx.arc(x, y + r * .1, r, .3, Math.PI * 2 - .3); ctx.closePath();
  ctx.fillStyle = c.edge; ctx.fill();
  // 3. 亮面
  ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r * .94, .3, Math.PI * 2 - .3); ctx.closePath();
  const g = ctx.createRadialGradient(x - r * .3, y - r * .35, r * .05, x, y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(.35, c.body); g.addColorStop(1, c.edge);
  ctx.fillStyle = g; ctx.fill();
  // 4. 黏土邊緣的內圈高光
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = Math.max(2, r * .05); ctx.stroke();
  // 5. 高光小橢圓
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.beginPath(); ctx.ellipse(x - r * .38, y - r * .42, r * .22, r * .09, -.6, 0, 6.283); ctx.fill();
  // 6. 點數（顏色之外的第二種線索）
  const n = DOTS[color], gap = r * .2;
  for (let i = 0; i < n; i++) {
    const dx = x + (i - (n - 1) / 2) * gap, dy = y + r * .4;
    ctx.fillStyle = 'rgba(90,40,60,.35)'; ctx.beginPath(); ctx.arc(dx + 1.5, dy + 2, r * .085, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(dx, dy, r * .085, 0, 6.283); ctx.fill();
  }
  ctx.restore();
}
// 黏土青蛙：圓胖身體、大眼睛、腮紅
function drawFrog(g) {
  ctx.save(); ctx.translate(g.x, g.y);
  ctx.fillStyle = 'rgba(20,60,90,.22)'; ctx.beginPath(); ctx.ellipse(R * .06, R * .18, R * .6, R * .3, 0, 0, 6.283); ctx.fill();
  const b = ctx.createRadialGradient(-R * .2, -R * .2, R * .1, 0, 0, R * .7);
  b.addColorStop(0, '#e6ffc8'); b.addColorStop(.4, '#b5ec8a'); b.addColorStop(1, '#5fb040');
  ctx.fillStyle = b; ctx.strokeStyle = '#3f8a30'; ctx.lineWidth = Math.max(2, R * .06);
  ctx.beginPath(); ctx.ellipse(0, 0, R * .58, R * .44, 0, 0, 6.283); ctx.fill(); ctx.stroke();
  for (const sx of [-1, 1]) { // 大眼睛
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx * R * .22, -R * .3, R * .17, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3b2432'; ctx.beginPath(); ctx.arc(sx * R * .22 + R * .03, -R * .28, R * .085, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx * R * .22 + R * .06, -R * .32, R * .03, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(255,140,170,.7)'; ctx.beginPath(); ctx.ellipse(sx * R * .36, R * .08, R * .11, R * .06, 0, 0, 6.283); ctx.fill();
  }
  ctx.strokeStyle = '#3f8a30'; ctx.beginPath(); ctx.arc(0, R * .1, R * .16, .2, Math.PI - .2); ctx.stroke();
  ctx.restore();
}
// 黏土錦鯉：白身橘斑，會游來游去
function drawKoi(k) {
  ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(Math.atan2(k.vy, k.vx)); ctx.globalAlpha = .8;
  ctx.fillStyle = 'rgba(20,60,90,.18)'; ctx.beginPath(); ctx.ellipse(R * .05, R * .08, R * .42, R * .2, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#fff6f0'; ctx.strokeStyle = '#ff9a6b'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, R * .42, R * .2, 0, 0, 6.283); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff8a5c';
  ctx.beginPath(); ctx.ellipse(R * .1, -R * .05, R * .14, R * .09, .3, 0, 6.283); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-R * .38, 0); ctx.lineTo(-R * .68, -R * .2); ctx.lineTo(-R * .68, R * .2); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawPetals() {
  ctx.fillStyle = 'rgba(255,190,215,.85)';
  for (const q of S.petals) {
    ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot);
    ctx.beginPath(); ctx.ellipse(0, 0, q.s, q.s * .6, 0, 0, 6.283); ctx.fill(); ctx.restore();
  }
}
function drawPads() {
  for (const p of S.pads) {
    const sunk = p.cd > 0 ? p.cd / 1.5 : 0;               // 1 → 0：下沉後慢慢浮回
    const grow = Math.min(1, p.age / .3);
    const y = p.y + sunk * R * .3 + Math.sin(S.clock * 1.5 + p.ph) * R * .04 + (p.shake > 0 ? Math.sin(p.shake * 40) * 5 : 0);
    const r = R * grow * (p === S.hover ? 1.08 : 1) * (1 - sunk * .2);
    drawLily(p.x, y, r, p.color, 1 - sunk * .5);
  }
  for (const g of S.frogs) drawFrog(g);
  if (S.hover && S.dwell > 0) { // 停留進度環
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(S.hover.x, S.hover.y, R * 1.2, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.min(1, S.dwell / cfg.dwell)); ctx.stroke();
  }
}
function render(now) {
  ctx.drawImage(bg, 0, 0, W, H);
  drawPetals();
  for (const k of S.koi) drawKoi(k);

  if (S.screen === 'calib') { drawCalib(now); }
  else {
    drawPads();
    for (const p of S.parts) { // 粒子／水花
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      if (p.ring) { ctx.strokeStyle = p.c; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(p.x, p.y, R * (1.2 + (1 - p.life / p.max) * .6), 0, 6.283); ctx.stroke(); }
      else { ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const p of S.pops) { // 白字加紫棕描邊，讓文字在池面上清楚
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.font = `900 ${Math.round(R * .42)}px ${FONT}`;
      ctx.lineWidth = Math.max(4, R * .12); ctx.strokeStyle = INK; ctx.lineJoin = 'round';
      ctx.strokeText(p.t, p.x, p.y); ctx.fillStyle = p.c; ctx.fillText(p.t, p.x, p.y);
    }
    ctx.globalAlpha = 1;
    if (S.screen === 'play') hud();
    if (S.flash > 0) { ctx.fillStyle = `rgba(255,250,200,${S.flash * .5})`; ctx.fillRect(0, 0, W, H); }
  }
  if (S.banner) drawBanner();
  if (cfg.preview && cameraOn() && (S.screen === 'play' || S.screen === 'calib')) drawPreview();
  if (S.screen === 'play' || S.screen === 'calib') {
    if (now - input.tip.t < 400) { // 指尖／游標位置
      ctx.fillStyle = input.tip.pinch ? 'rgba(255,235,143,.95)' : 'rgba(255,143,177,.4)';
      ctx.beginPath(); ctx.arc(input.tip.x, input.tip.y, 16, 0, 6.283); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
    }
  }
}
function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

// 白色圓角面板＋粉色邊框
function panel(x, y, w, h, r) {
  rrect(x, y, w, h, r);
  ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#ffb3c9'; ctx.stroke();
}

function hud() {
  const narrow = W < 640, fs = narrow ? 17 : 22, m = MODES[S.mode];
  const req = requiredColor(S.mode, S.stepIndex);
  const mult = comboMultiplier(S.combo + 1); // 下一次踩中的倍率
  panel(12, 10, W - 24, 80, 22);
  ctx.textBaseline = 'middle'; ctx.fillStyle = INK;
  // 左：關卡與模式
  ctx.textAlign = 'left'; ctx.font = `900 ${fs}px ${FONT}`;
  ctx.fillText(narrow ? '第1關' : `第 1 關　${m.name}`, 28, 36);
  // 中：下一步指令（色塊＋文字）
  ctx.textAlign = 'center';
  const label = S.mode === 'sprout' ? '只踩黃色荷葉' : `下一步：踩${COLOR_NAME[req]}色`;
  ctx.fillStyle = CLAY[req].body; ctx.strokeStyle = CLAY[req].edge; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(W / 2 - (narrow ? 62 : 100), 36, narrow ? 9 : 11, 0, 6.283); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.font = `700 ${fs - 2}px ${FONT}`; ctx.fillText(label, W / 2 + (narrow ? 8 : 16), 36);
  // 右：分數
  ctx.textAlign = 'right'; ctx.fillStyle = '#ff6f9c'; ctx.font = `900 ${fs + 4}px ${FONT}`;
  ctx.fillText(`${S.score}`, W - 28, 36);
  // 第二行：進度與連擊
  ctx.textAlign = 'left'; ctx.font = `700 ${narrow ? 14 : 16}px ${FONT}`; ctx.fillStyle = INK;
  ctx.fillText(`進度 ${S.steps}/${m.goal}`, 28, 67);
  ctx.textAlign = 'center';
  ctx.fillStyle = S.combo >= 3 ? '#ff6f9c' : INK;
  ctx.fillText(`連擊 ${S.combo}　倍率 ×${mult}`, W / 2, 67);
  // 閃電計時（題目出現 3 秒內）
  if (S.roundT <= LIGHTNING_WINDOW) {
    ctx.textAlign = 'right'; ctx.fillStyle = '#e0a000';
    ctx.fillText(`⚡ ${Math.max(0, LIGHTNING_WINDOW - S.roundT).toFixed(1)}s`, W - 28, 67);
  }
  // 時間條
  const pct = clamp(S.time / TIME_LIMIT, 0, 1);
  ctx.fillStyle = '#ffe0ea'; rrect(12, 96, W - 24, 8, 4); ctx.fill();
  ctx.fillStyle = S.time < 10 ? '#ff6f9c' : '#7fd8c0'; rrect(12, 96, (W - 24) * pct, 8, 4); ctx.fill();
  // 底部提示（依輸入方式）
  const hintByKind = { cam: '伸出食指指向荷葉停住，或捏合拇指與食指', mouse: '游標移到荷葉上停住，或直接點一下', touch: '直接點一下荷葉即可' };
  const hint = hintByKind[S.inputKind] || hintByKind.mouse;
  const bw = Math.min(W - 40, narrow ? 320 : 560);
  ctx.textAlign = 'center'; ctx.font = `700 ${narrow ? 14 : 16}px ${FONT}`;
  panel(W / 2 - bw / 2, H - 50, bw, 34, 17);
  ctx.fillStyle = INK;
  ctx.fillText(narrow ? hint : `${hint}　·　P 暫停　C 校正　F 全螢幕`, W / 2, H - 33);
}

function drawBanner() {
  const b = S.banner, a = Math.min(1, b.life * 3, (b.max - b.life) * 4 + .2);
  ctx.globalAlpha = a;
  const w = Math.min(W - 32, 600), h = 150;
  panel(W / 2 - w / 2, H / 2 - h / 2, w, h, 26);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = INK; ctx.font = `900 ${Math.min(50, W / 9)}px ${FONT}`;
  ctx.fillText(b.t, W / 2, H / 2 - 22);
  ctx.fillStyle = '#ff6f9c'; ctx.font = `700 ${Math.min(22, W / 20)}px ${FONT}`;
  ctx.fillText(b.s, W / 2, H / 2 + 32);
  ctx.globalAlpha = 1;
}

// 鏡頭小視窗（只繪製即時畫面與手部關節點，不寫入任何儲存空間）
function drawPreview() {
  const w = Math.min(200, W * .25), h = w * (video.videoHeight / video.videoWidth || .75), x = 16, y = H - 60 - h;
  ctx.save();
  rrect(x, y, w, h, 12); ctx.clip();
  if (input.mirror) { ctx.translate(x * 2 + w, 0); ctx.scale(-1, 1); }
  ctx.globalAlpha = .85; ctx.drawImage(video, x, y, w, h); ctx.globalAlpha = 1;
  if (input.lastLm) input.lastLm.forEach((p, i) => {
    ctx.fillStyle = i === 8 ? '#ffd84a' : '#ff8fb1';
    ctx.beginPath(); ctx.arc(x + p.x * w, y + p.y * h, i === 8 ? 5 : 2.5, 0, 6.283); ctx.fill();
  });
  ctx.restore();
  ctx.strokeStyle = '#ffb3c9'; ctx.lineWidth = 4; rrect(x, y, w, h, 12); ctx.stroke();
}

// ===== 介面事件 =====
const MODE_DESC = {
  sprout: '星芽模式（建議 3～5 歲）：只踩黃色荷葉，答錯無懲罰，提供發光虛線引導。',
  star: '星辰模式（建議 6～10 歲）：依 紅 → 橙 → 黃 的順序踩，還要避開跳來跳去的青蛙。',
};
function selectMode(mode) {
  cfg.mode = mode; saveCfg();
  S.mode = mode;
  $('modeSprout').setAttribute('aria-pressed', String(mode === 'sprout'));
  $('modeStar').setAttribute('aria-pressed', String(mode === 'star'));
  $('modeDesc').textContent = MODE_DESC[mode];
}
$('modeSprout').onclick = () => selectMode('sprout');
$('modeStar').onclick = () => selectMode('star');

// 依裝置標示建議的輸入方式（三個按鈕都可以手動切換）
const INPUT_LABEL = { cam: '手勢（投影＋鏡頭）', mouse: '滑鼠（電腦）', touch: '觸控（手機／平板）' };
let camInfo = { exists: false, granted: false };
function markRecommended() {
  const rec = recommendedInput(camInfo);
  for (const [k, id] of [['cam', 'btnCam'], ['mouse', 'btnMouse'], ['touch', 'btnTouch']]) {
    $(id).textContent = INPUT_LABEL[k] + (k === rec ? '（預設）' : '');
    $(id).classList.toggle('rec', k === rec);
  }
  const camText = camInfo.granted && camInfo.exists ? '已授權鏡頭' : camInfo.exists ? '有鏡頭但尚未授權' : '未偵測到鏡頭';
  $('devInfo').textContent = `${IS_TOUCH ? '觸控裝置' : '電腦'}｜${camText}`;
  $('inputHint').textContent = rec === 'cam'
    ? '已授權鏡頭，預設用手勢。沒有鏡頭時可改選觸控或滑鼠。'
    : `沒有可用的鏡頭授權，請選${IS_TOUCH ? '觸控' : '滑鼠'}（預設）。要用手勢請按手勢並允許鏡頭。`;
}

$('btnCam').onclick = async () => { // 只有按下才會請求鏡頭權限
  unlockAudio(); $('btnCam').disabled = true;
  if (await acquireCam()) enterPlay();
  $('btnCam').disabled = false;
};
$('btnMouse').onclick = () => { unlockAudio(); S.inputKind = 'mouse'; enterPlay(); };
$('btnTouch').onclick = () => { unlockAudio(); S.inputKind = 'touch'; enterPlay(); };

// 再玩一次：上一局用鏡頭就重新開啟；失敗就回選單顯示原因
$('btnAgain').onclick = async () => {
  if (S.lastInputKind === 'cam') {
    if (!(await acquireCam($('selCam').value || null))) { toMenu(); return; }
  } else S.inputKind = S.lastInputKind;
  enterPlay();
};
$('btnResultHome').onclick = toMenu;
$('btnResume').onclick = resumeGame;
$('btnHome').onclick = toMenu;
$('btnCalib').onclick = startCalib;
$('btnClearCalib').onclick = () => {
  input.H = null; saveCfg(); show('pause', false); S.paused = false;
  S.banner = { t: '已清除校正', s: '恢復預設對應', life: 1.6, max: 1.6 };
};
const stopAll = () => { toMenu(); status('攝影機已停止。'); };
$('btnStop').onclick = stopAll; $('btnStop2').onclick = stopAll;
$('selCam').onchange = async e => { await acquireCam(e.target.value); };

// 設定欄位
$('rngDwell').value = cfg.dwell; $('chkSound').checked = cfg.sound; $('chkPrev').checked = cfg.preview;
const showDwell = () => { $('lblDwell').textContent = `${(+cfg.dwell).toFixed(1)} 秒`; };
showDwell(); showBest(); selectMode(cfg.mode);
$('rngDwell').oninput = e => { cfg.dwell = +e.target.value; saveCfg(); showDwell(); };
$('chkSound').onchange = e => { cfg.sound = e.target.checked; saveCfg(); };
$('chkPrev').onchange = e => { cfg.preview = e.target.checked; saveCfg(); };

// 滑鼠／觸控（同一套指標事件；觸控時一點就踩）
cv.addEventListener('pointermove', e => { input.tip.x = e.clientX; input.tip.y = e.clientY; input.tip.t = performance.now(); });
cv.addEventListener('pointerdown', e => { input.tip.x = e.clientX; input.tip.y = e.clientY; input.tip.t = performance.now(); input.tip.grab = true; });

// 鍵盤快捷鍵
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (S.screen === 'calib' && k === 'escape') { S.calib = null; S.screen = S.calibBack; return; }
  if (S.screen === 'menu' || S.screen === 'result') return;
  if (k === 'p' || k === 'escape') {
    if (S.paused) resumeGame(); else setPause(true);
    return;
  }
  if (S.paused) return;
  if (k === 'r') startRun();
  else if (k === 'c') startCalib();
  else if (k === 'm') { input.mirror = !input.mirror; S.banner = { t: input.mirror ? '鏡像：開' : '鏡像：關', s: input.H ? '已校正時以校正為準' : '左右方向已切換', life: 1.4, max: 1.4 }; }
  else if (k === 'v') { cfg.preview = !cfg.preview; saveCfg(); $('chkPrev').checked = cfg.preview; }
  else if (k === 'f') { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); }
});
// 切到其他分頁：暫停並釋放鏡頭；回來後由玩家按「繼續」重新開啟
document.addEventListener('visibilitychange', () => {
  if (document.hidden && S.screen === 'play' && !S.paused) {
    setPause(true);
    if (cameraOn()) { stopCamera(); S.needCam = true; }
  }
});
addEventListener('pagehide', stopCamera); // 離開頁面一定釋放鏡頭
addEventListener('resize', resize);

resize();
toMenu();
markRecommended();
cameraState().then(s => { camInfo = s; markRecommended(); });
requestAnimationFrame(loop);
