// 輸入層：鏡頭手部辨識、投影校正（4 點透視）、攝影機釋放
// 沿用 3Dplayer.html 的做法；外部套件版本鎖定，並只從 CSP 允許的來源載入

// 鎖定版本：MediaPipe tasks-vision 0.10.21（改版前請先確認）
const MP_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

// 投影校正的目標點（螢幕比例座標）
export const CAL_TARGETS = [[.12, .15], [.88, .15], [.88, .85], [.12, .85]];

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const input = {
  stream: null,        // 攝影機串流
  video: null,         // 隱藏的 <video>
  hl: null,            // HandLandmarker（載入後保留，重玩時不必再下載）
  lastVT: -1,
  lastLm: null,        // 最近一次的 21 個手部關節點（供小視窗繪製）
  H: null,             // 校正矩陣（3x3 扁平化為 9 個數字）
  mirror: true,
  raw: null,           // 食指指尖原始座標（鏡頭比例 0～1）
  rawT: -1e9,
  tip: { x: -999, y: -999, t: -1e9, pinch: false, grab: false },
  onError: () => {},
};

// ---------- 攝影機 ----------
export async function startCamera(video, deviceId, statusFn) {
  if (!window.isSecureContext) throw Object.assign(new Error('INSECURE'), { name: 'INSECURE' });
  stopCamera();
  input.video = video;
  statusFn('正在開啟攝影機…');
  // 只在使用者按下按鈕後才請求權限；不錄影、不存檔
  input.stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: deviceId ? { deviceId: { exact: deviceId }, width: { ideal: 640 }, height: { ideal: 480 } }
                    : { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
  });
  video.srcObject = input.stream;
  await video.play();
  if (!input.hl) {
    statusFn('正在載入手部辨識模型（第一次約 5–15 秒）…');
    const { FilesetResolver, HandLandmarker } = await import(MP_BASE + '/vision_bundle.mjs');
    const fs = await FilesetResolver.forVisionTasks(MP_BASE + '/wasm');
    const opt = d => ({
      baseOptions: { modelAssetPath: MODEL_URL, delegate: d }, runningMode: 'VIDEO', numHands: 1,
      minHandDetectionConfidence: .5, minHandPresenceConfidence: .5, minTrackingConfidence: .5,
    });
    try { input.hl = await HandLandmarker.createFromOptions(fs, opt('GPU')); }
    catch (e) { input.hl = await HandLandmarker.createFromOptions(fs, opt('CPU')); } // 無 GPU 時改用 CPU
  }
  statusFn('');
  return input.stream;
}

// 釋放鏡頭：停止所有軌道並清空 <video>（離開頁面、回選單、停止時都會呼叫）
export function stopCamera() {
  if (input.stream) input.stream.getTracks().forEach(t => t.stop());
  input.stream = null;
  if (input.video) input.video.srcObject = null;
  input.lastLm = null;
  input.raw = null;
}

export const cameraOn = () => !!input.stream;

// ---------- 手勢偵測 ----------
export function detect(now) {
  const v = input.video;
  if (!input.hl || !input.stream || !v || v.readyState < 2 || v.currentTime === input.lastVT) return;
  input.lastVT = v.currentTime;
  let r;
  try { r = input.hl.detectForVideo(v, now); } catch (e) { return; }
  if (!r.landmarks?.length) { input.lastLm = null; return; }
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
