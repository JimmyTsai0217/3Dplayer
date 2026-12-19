// 主程式：選單（關卡／模式／輸入方式）、鏡頭流程、暫停與結算、最高分。遊戲本體在 engine.js，各關在 levels/。
import { input, startCamera, stopCamera, cameraOn } from './input.js';
import * as E from './engine.js';
import { LEVELS } from './levels/index.js';
import './gesture-ui.js'; // 手勢操作畫面按鈕

const $ = id => document.getElementById(id);
const cv = $('cv'), video = $('vid');
const show = (id, on) => { $(id).hidden = !on; };
const status = (t, err) => { $('status').textContent = t; $('status').className = err ? 'err' : ''; };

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

// ===== 設定（localStorage 失敗也能玩；只存設定、最高分與校正值，不含影像）=====
const KEY = 'starlight.v2';
const cfg = { level: 1, mode: 'sprout', dwell: 0.7, sound: true, preview: true, H: null, best: {} };
try {
  const o = JSON.parse(localStorage.getItem(KEY) || '{}');
  if (LEVELS.some(l => l.no === o.level)) cfg.level = o.level;
  if (o.mode === 'sprout' || o.mode === 'star') cfg.mode = o.mode;
  if (typeof o.dwell === 'number') cfg.dwell = Math.min(1.5, Math.max(.3, o.dwell));
  if (typeof o.sound === 'boolean') cfg.sound = o.sound;
  if (typeof o.preview === 'boolean') cfg.preview = o.preview;
  if (Array.isArray(o.H) && o.H.length === 9) cfg.H = o.H;
  if (o.best && typeof o.best === 'object') cfg.best = o.best;
} catch { /* 設定損毀時使用預設值 */ }
input.H = cfg.H;
const saveCfg = () => { try { cfg.H = input.H; localStorage.setItem(KEY, JSON.stringify(cfg)); } catch { /* 無法儲存就略過 */ } };
const bestKey = (lv, mode) => `L${lv}-${mode}`;
const curLevel = () => LEVELS.find(l => l.no === cfg.level) || LEVELS[0];

// ===== 引擎 =====
E.settings.dwell = cfg.dwell; E.settings.sound = cfg.sound; E.settings.preview = cfg.preview;
E.init({
  canvas: cv, videoEl: video,
  onFinish: onResult,
  onError: msg => status(msg, true),
});

// ===== 選單 =====
function renderLevels() {
  const box = $('levelList'); box.textContent = '';
  for (const l of LEVELS) {
    const b = document.createElement('button');
    b.className = 'lvl'; b.setAttribute('aria-pressed', String(l.no === cfg.level));
    b.textContent = `第${l.no}關 ${l.name}`;
    b.onclick = () => { cfg.level = l.no; saveCfg(); renderLevels(); renderModes(); showBest(); };
    box.append(b);
  }
}
function renderModes() {
  const l = curLevel();
  for (const [key, id] of [['sprout', 'modeSprout'], ['star', 'modeStar']]) {
    const m = l.modes[key];
    $(id).innerHTML = `${m.name.slice(0, 2)}模式<small>${key === 'sprout' ? '3～6 歲' : '6～10 歲'}</small>`;
    $(id).setAttribute('aria-pressed', String(cfg.mode === key));
  }
  $('modeDesc').textContent = l.modes[cfg.mode].desc;
  $('levelRule').textContent = `${l.name}：${l.modes[cfg.mode].rule}`;
  $('guessed').textContent = l.guessed.length ? `規則推測（企畫書未明定）：${l.guessed.join('；')}` : '';
}
function selectMode(m) { cfg.mode = m; saveCfg(); renderModes(); showBest(); }
$('modeSprout').onclick = () => selectMode('sprout');
$('modeStar').onclick = () => selectMode('star');
function showBest() {
  const parts = LEVELS.map(l => `第${l.no}關 ${cfg.best[bestKey(l.no, 'sprout')] || 0}/${cfg.best[bestKey(l.no, 'star')] || 0}`);
  $('best').textContent = `最高分（星芽/星辰）：${parts.join('　')}`;
}

// 輸入方式按鈕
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

// ===== 鏡頭 =====
let needCam = false;
async function acquireCam(deviceId) {
  try {
    await startCamera(video, deviceId, m => status(m));
    status('');
    listCams();
    return true;
  } catch (e) { camError(e); return false; }
}
function camError(e) {
  const n = e?.name || e?.message;
  const msg = n === 'MODEL' || n === 'PLAY' ? e.message
    : n === 'INSECURE' ? '需在 https 或 localhost 開啟才能用攝影機（例如 GitHub Pages）。'
    : n === 'NotAllowedError' ? '攝影機權限被拒絕：請點網址列的相機圖示改成「允許」後再試。'
    : n === 'NotFoundError' ? '找不到攝影機，請確認已接上，或改用滑鼠／觸控。'
    : n === 'NotReadableError' ? '攝影機被其他程式占用，請先關閉視訊軟體。'
    : '模型或攝影機載入失敗，請檢查網路後重試；也可以先用滑鼠或觸控試玩。';
  stopCamera();
  status(msg, true);
}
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
// 鏡頭使用中的膠囊：顯示手部偵測狀態與錯誤
let camMsgT = 0;
function updateCamMsg(now) {
  if (!cameraOn() || now - camMsgT < 300) return;
  camMsgT = now;
  const st = input.stats;
  let t;
  if (!st.modelReady) t = '鏡頭使用中：模型載入中…';
  else if (st.errors > 0) t = `手勢辨識錯誤 ${st.errors} 次：${st.lastError}`;
  else if (st.frames === 0) t = '鏡頭使用中：等待影像…';
  else t = st.handSeen ? `✋ 已偵測到手（辨識 ${st.fps || 0} 次/秒）` : `鏡頭使用中：未偵測到手（辨識 ${st.fps || 0} 次/秒，請把手伸到鏡頭前）`;
  if ($('camMsg').textContent !== t) $('camMsg').textContent = t;
}
setInterval(() => updateCamMsg(performance.now()), 300);

// ===== 開始／回選單／結算 =====
let lastInputKind = 'mouse';
async function startLevel(inputKind, keepCam) {
  if (inputKind === 'cam' && !keepCam) {
    if (!(await acquireCam($('selCam').value || null))) return toMenu();
  }
  show('menu', false); show('result', false); show('pause', false);
  show('camOn', inputKind === 'cam');
  E.startGame(curLevel(), cfg.mode, inputKind);
  lastInputKind = inputKind;
}
function toMenu() {
  stopCamera();                      // 回選單一定釋放鏡頭
  E.stopPlay();
  show('pause', false); show('result', false); show('camOn', false); show('menu', true);
  renderLevels(); renderModes(); showBest();
}
function onResult(r) {
                                       // 結算時保留鏡頭，讓手勢可以操作「下一關」等按鈕（回主選單才釋放）
  const key = bestKey(r.level.no, r.mode);
  if (r.score > (cfg.best[key] || 0)) cfg.best[key] = r.score;
  saveCfg();
  show('camOn', lastInputKind === 'cam' && cameraOn());
  $('resTitle').textContent = r.cleared ? `第 ${r.level.no} 關過關！` : '時間到';
  $('resStars').textContent = '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars);
  $('resScore').textContent = `總分 ${r.score}（${r.level.modes[r.mode].name}）`;
  $('resInfo').textContent = `完成 ${r.steps}/${r.goal}　最高連擊 ×${r.maxCombo}　極速之星 ${r.lightningN} 次`;
  const next = LEVELS.find(l => l.no === r.level.no + 1);
  show('btnNext', !!(r.cleared && next));
  show('result', true);
  $('btnAgain').focus();
  showBest();
}

$('btnCam').onclick = async () => { // 只有按下才會請求鏡頭權限
  unlockAudio(); $('btnCam').disabled = true;
  await startLevel('cam');
  $('btnCam').disabled = false;
};
$('btnMouse').onclick = () => { unlockAudio(); startLevel('mouse'); };
$('btnTouch').onclick = () => { unlockAudio(); startLevel('touch'); };
$('btnAgain').onclick = () => startLevel(lastInputKind, lastInputKind === 'cam' && cameraOn());
$('btnNext').onclick = () => { cfg.level = Math.min(LEVELS.length, cfg.level + 1); saveCfg(); startLevel(lastInputKind, lastInputKind === 'cam' && cameraOn()); };
$('btnResultHome').onclick = toMenu;
$('btnHome').onclick = toMenu;
$('btnResume').onclick = () => resumeGame();
$('btnCalib').onclick = () => {
  show('pause', false); E.setPaused(false);
  if (lastInputKind === 'cam' && cameraOn()) E.startCalib();
  else status('投影校正需要手勢模式（鏡頭）。', true);
};
$('btnClearCalib').onclick = () => { input.H = null; saveCfg(); show('pause', false); E.setPaused(false); };
const stopAll = () => { toMenu(); status('鏡頭已停止。'); };
$('btnStop').onclick = stopAll; $('btnStop2').onclick = stopAll;
$('selCam').onchange = async e => { await acquireCam(e.target.value); };

// 設定欄位
$('rngDwell').value = cfg.dwell; $('chkSound').checked = cfg.sound; $('chkPrev').checked = cfg.preview;
const showDwell = () => { $('lblDwell').textContent = `${cfg.dwell.toFixed(1)} 秒`; };
showDwell();
$('rngDwell').oninput = e => { cfg.dwell = +e.target.value; E.settings.dwell = cfg.dwell; saveCfg(); showDwell(); };
$('chkSound').onchange = e => { cfg.sound = e.target.checked; E.settings.sound = cfg.sound; saveCfg(); };
$('chkPrev').onchange = e => { cfg.preview = e.target.checked; E.settings.preview = cfg.preview; saveCfg(); };

// ===== 暫停 =====
function setPause(p) {
  if (E.game.screen !== 'play') return;
  E.setPaused(p);
  show('pause', p);
  const cam = lastInputKind === 'cam';
  $('camTools').hidden = $('camPick').hidden = !cam;
  if (p) $('btnResume').focus();
}
async function resumeGame() {
  show('pause', false); E.setPaused(false);
  if (needCam && lastInputKind === 'cam') { needCam = false; const ok = await acquireCam($('selCam').value || null); show('camOn', ok); }
}

// 音效需在使用者操作後解鎖
let unlocked = false;
function unlockAudio() { if (!unlocked) { unlocked = true; E.unlockAudio(); } }

// ===== 鍵盤與分頁切換 =====
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(), s = E.game.screen;
  if (s === 'calib' && k === 'escape') { E.cancelCalib(); return; }
  if (s !== 'play') return;
  if (k === 'p' || k === 'escape') { if (E.game.paused) resumeGame(); else setPause(true); return; }
  if (E.game.paused) return;
  if (k === 'r') startLevel(lastInputKind, true);
  else if (k === 'c') { if (lastInputKind === 'cam') E.startCalib(); }
  else if (k === 'm') { input.mirror = !input.mirror; }
  else if (k === 'v') { cfg.preview = !cfg.preview; E.settings.preview = cfg.preview; saveCfg(); $('chkPrev').checked = cfg.preview; }
  else if (k === 'f') { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); }
});
// 切到其他分頁：暫停並釋放鏡頭；回來後按「繼續」重新開啟
document.addEventListener('visibilitychange', () => {
  if (document.hidden && E.game.screen === 'play' && !E.game.paused) {
    setPause(true);
    if (cameraOn()) { stopCamera(); needCam = true; }
  }
});
addEventListener('pagehide', stopCamera);
addEventListener('error', e => status(`程式錯誤：${e.message}`, true));

// ===== 啟動 =====
renderLevels(); renderModes(); showBest();
markRecommended();
cameraState().then(s => { camInfo = s; markRecommended(); });
