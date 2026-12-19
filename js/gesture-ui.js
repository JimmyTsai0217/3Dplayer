// 手勢操作畫面按鈕（暫停選單等）：食指指向按鈕停留，或捏合，即點擊。
// 判定與關卡內一致（沿用停留秒數設定與捏合），進度以圓環顯示。滑鼠與觸控不受影響（只在手勢模式、鏡頭開啟時生效）。
import { input, cameraOn } from './input.js';
import { game, settings } from './engine.js';

const PAD = 12;      // 按鈕四周的判定邊界（像素）
const FRESH = 400;   // 指尖資料超過這個毫秒數就視為沒有手

const ring = document.createElement('div');
ring.id = 'gRing'; ring.hidden = true;
document.body.appendChild(ring);

let hovered = null, dwell = 0, lock = null, prevPinch = false, last = 0;

// 只取可見的覆蓋層按鈕；#camOn（遊戲中的鏡頭小工具）不納入，避免誤按「停止」
const buttons = () => [...document.querySelectorAll('.ov:not([hidden]) button')]
  .filter(b => !b.disabled && b.getClientRects().length > 0);

function hit(list, x, y) {
  for (const b of list) {
    const r = b.getBoundingClientRect();
    if (x >= r.left - PAD && x <= r.right + PAD && y >= r.top - PAD && y <= r.bottom + PAD) return b;
  }
  return null;
}

function clear() {
  if (hovered) hovered.classList.remove('gfocus');
  hovered = null; dwell = 0; ring.hidden = true;
}

function click(b) {
  lock = b;          // 指尖離開這顆按鈕後才會再次觸發，避免連點到下一個畫面
  clear();
  b.click();
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = last ? Math.min(.1, (now - last) / 1000) : 0;
  last = now;
  const tip = input.tip;
  const active = game.inputKind === 'cam' && cameraOn() && now - tip.t < FRESH;
  if (!active) { clear(); lock = null; prevPinch = tip.pinch; return; }

  const b = hit(buttons(), tip.x, tip.y);
  if (lock && b !== lock) lock = null;
  if (b !== hovered) {
    if (hovered) hovered.classList.remove('gfocus');
    hovered = b; dwell = 0;
  }
  const pinchEdge = tip.pinch && !prevPinch;
  prevPinch = tip.pinch;
  if (!hovered || lock) { ring.hidden = true; return; }

  hovered.classList.add('gfocus');
  dwell += dt;
  const p = Math.min(1, dwell / settings.dwell);
  ring.hidden = false;
  ring.style.left = `${tip.x}px`;
  ring.style.top = `${tip.y}px`;
  ring.style.background = `conic-gradient(#ff8fb1 ${p * 360}deg, rgba(255,255,255,.55) 0deg)`;
  if (pinchEdge || p >= 1) click(hovered);
}
requestAnimationFrame(frame);
