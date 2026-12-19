// 輸入層：鏡頭手部辨識、投影校正（4 點透視）、攝影機釋放（v3：分階段狀態與錯誤回報）
// 外部套件版本鎖定，只從 CSP 允許的來源載入

// 鎖定版本：MediaPipe tasks-vision 0.10.21
const MP_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

// 投影校正的目標點（螢幕比例座標）
export const CAL_TARGETS = [[.12, .15], [.88, .15], [.88, .85], [.12, .85]];

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const input = {
  stream: null,        // 攝影機串流
  video: null,         // 隱藏但仍在 DOM 中的 <video>（iOS／部分瀏覽器對 display:none 影像不穩）
  hl: null,            // HandLandmarker（載入後保留，重玩時不必再下載）
  lastVT: -1,
  lastLm: null,        // 最近一次的 21 個手部關節點（供小視窗繪製）
  H: null,             // 校正矩陣（3x3 扁平化為 9 個數字）
  mirror: true,
  raw: null,           // 食指指尖原始座標（鏡頭比例 0～1）
  rawT: -1e9,
  lastDetectT: -1e9, fpsN: 0, fpsT: 0,   // 偵測節奏（避免影像時間不前進時整個停住）
  tip: { x: -999, y: -999, t: -1e9, pinch: false, grab: false },
  // 診斷資訊：畫面上顯示用
  stats: { frames: 0, hands: 0, errors: 0, lastError: '', handSeen: false, modelReady: false },
};

// 把錯誤轉成看得懂的訊息（分辨鏡頭、模型、網路各種原因）
function modelError(cause) {
  const msg = cause?.message || String(cause);
  return Object.assign(new Error(`手部模型載入失敗（${msg}）。請確認網路可連到 cdn.jsdelivr.net 與 storage.googleapis.com，或改用滑鼠／觸控。`), { name: 'MODEL' });
}

// ---------- 攝影機 ----------
// statusFn 會收到每個階段的文字：鏡頭 → 模型 → 就緒
export async function startCamera(video, deviceId, statusFn) {
  if (!window.isSecureContext) throw Object.assign(new Error('INSECURE'), { name: 'INSECURE' });
  stopCamera();
  input.video = video;
  statusFn('① 正在開啟鏡頭…');
  // 只在使用者按下按鈕後才請求權限；不錄影、不存檔
  input.stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: deviceId ? { deviceId: { exact: deviceId }, width: { ideal: 640 }, height: { ideal: 480 } }
                    : { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
  });
  video.srcObject = input.stream;
  // iOS Safari 需要同時有屬性與 HTML 屬性，才能靜音自動播放
  video.muted = true; video.playsInline = true;
  try { await video.play(); }
  catch (e) { throw Object.assign(new Error(`鏡頭畫面無法播放（${e?.message || e}）。請再按一次按鈕。`), { name: 'PLAY' }); }
  statusFn('② 鏡頭已開啟，正在載入手部模型（第一次約 5–15 秒，需要網路）…');
  if (!input.hl) {
    let fs, FilesetResolver, HandLandmarker;
    try {
      ({ FilesetResolver, HandLandmarker } = await import(MP_BASE + '/vision_bundle.mjs'));
      fs = await FilesetResolver.forVisionTasks(MP_BASE + '/wasm');
    } catch (e) { stopCamera(); throw modelError(e); }
    const opt = d => ({
      baseOptions: { modelAssetPath: MODEL_URL, delegate: d }, runningMode: 'VIDEO', numHands: 1,
      minHandDetectionConfidence: .5, minHandPresenceConfidence: .5, minTrackingConfidence: .5,
    });
    try { input.hl = await HandLandmarker.createFromOptions(fs, opt('GPU')); }
    catch {
      // 沒有 GPU 或 WebGL 不可用時改用 CPU（手機上常見，速度較慢）
      statusFn('② GPU 不可用，改用 CPU 模式（較慢，手勢會有延遲）…');
      try { input.hl = await HandLandmarker.createFromOptions(fs, opt('CPU')); }
      catch (e2) { stopCamera(); throw modelError(e2); }
    }
  }
  input.stats.modelReady = true;
  statusFn('③ 模型就緒，請把食指伸到鏡頭前。');
  return input.stream;
}

// 釋放鏡頭：停止所有軌道並清空 <video>（離開頁面、回選單、停止時都會呼叫）
export function stopCamera() {
  if (input.stream) input.stream.getTracks().forEach(t => t.stop());
  input.stream = null;
  if (input.video) input.video.srcObject = null;
  input.lastLm = null;
  input.raw = null;
  input.stats.handSeen = false;
}

export const cameraOn = () => !!input.stream;

// ---------- 手勢偵測 ----------
export function detect(now) {
  const v = input.video;
  if (!input.hl || !input.stream || !v || v.readyState < 2) return;
  // 同一個影像畫面只處理一次；但若影像時間停住超過 120 毫秒，仍強制偵測，避免整個卡住
  const stale = now - input.lastDetectT > 120;
  if (v.currentTime === input.lastVT && !stale) return;
  input.lastVT = v.currentTime; input.lastDetectT = now;
  input.stats.frames++;
  if (now - input.fpsT >= 1000) { input.stats.fps = input.fpsN; input.fpsN = 0; input.fpsT = now; }
  input.fpsN++;
  let r;
  try { r = input.hl.detectForVideo(v, now); }
  catch (e) {
    // 不再靜默吞掉錯誤：記錄下來讓畫面顯示
    input.stats.errors++; input.stats.lastError = e?.message || String(e);
    return;
  }
  if (!r?.landmarks?.length) { input.lastLm = null; input.stats.handSeen = false; return; }
  input.stats.hands++;
  input.stats.handSeen = true;
  const lm = r.landmarks[0];
  input.lastLm = lm;
  const tip = lm[8];                       // 食指指尖
  input.raw = [tip.x, tip.y];
  input.rawT = now;
  const [sx, sy] = camToScreen(tip.x, tip.y);
  const a = input.tip.t < now - 400 ? 1 : .5; // 平滑，減少抖動
  input.tip.x += (sx - input.tip.x) * a;
  input.tip.y += (sy - input.tip.y) * a;
  input.tip.t = now;
  // 捏合手勢：拇指與食指靠近即視為「抓取」
  const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const pinch = d(lm[4], lm[8]) / (d(lm[0], lm[9]) || 1) < .32;
  if (pinch && !input.tip.pinch) input.tip.grab = true;
  input.tip.pinch = pinch;
}

// 鏡頭座標 → 螢幕座標（有校正用校正矩陣，沒有則中央 80% 對應全螢幕）
export function camToScreen(x, y) {
  const W = innerWidth, H = innerHeight;
  if (input.H) { const [u, v] = applyH(input.H, x, y); return [u * W, v * H]; }
  const u = clamp(((input.mirror ? 1 - x : x) - .1) / .8, 0, 1);
  const v = clamp((y - .1) / .8, 0, 1);
  return [u * W, v * H];
}

// ---------- 投影校正 ----------
// 收集 4 個校正點（每點停留約 1.5 秒取平均）後，解出透視矩陣
export function makeCalib() {
  return { i: 0, hold: 0, anchor: null, acc: [], pts: [] };
}

// 回傳 'progress' | 'done' | 'fail' | 'wait'
export function updateCalib(C, dt, now) {
  if (!input.raw || now - input.rawT > 300) { C.anchor = null; C.hold = 0; C.acc = []; return 'wait'; }
  const [x, y] = input.raw;
  if (C.anchor && Math.hypot(x - C.anchor[0], y - C.anchor[1]) < .03) { C.hold += dt; C.acc.push([x, y]); }
  else { C.anchor = [x, y]; C.hold = 0; C.acc = []; }
  if (C.hold < 1.5) return 'progress';
  const n = C.acc.length;
  C.pts.push([C.acc.reduce((s, p) => s + p[0], 0) / n, C.acc.reduce((s, p) => s + p[1], 0) / n]);
  C.i++; C.anchor = null; C.hold = 0; C.acc = [];
  if (C.i < 4) return 'progress';
  const h = homography(C.pts, CAL_TARGETS);
  if (!h) return 'fail';
  input.H = h;
  return 'done';
}

export function homography(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  const h = solveLinear(A, b);
  return h ? [...h, 1] : null;
}

const applyH = (h, x, y) => {
  const w = h[6] * x + h[7] * y + h[8];
  return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w];
};

// 高斯消去法解聯立方程
function solveLinear(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-10) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((r, i) => r[n] / r[i]);
}
