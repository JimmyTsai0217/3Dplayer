# 第 1 關 AI 生圖提示詞與規格（星光奇境）

用途：請 Jimmy 用 AI 生圖工具產出素材，之後上傳交給 Claude 去背、檢查、接入。
**產圖前請先確認所用工具的商用條款與著作權歸屬，並把工具名稱、版本與條款連結回報給 Claude，寫入 README。**

## 共通風格

- 明快卡通、日系萌系，道具黏土風（claymation / clay diorama）
- 柔和的棚拍光、厚實的圓潤邊緣、淡淡的陰影
- 配色明亮粉嫩，與遊戲的紅、橙、黃、綠、藍五色辨識一致
- 單一主體、正面或 3/4 視角、無文字、無浮水印、無邊框

## 規格（全部要求）

| 檔名 | 尺寸 | 背景 | 說明 |
|---|---|---|---|
| lily_red.png | 512×512 | 透明 | 紅色黏土荷葉，帶一個右側缺口 |
| lily_orange.png | 512×512 | 透明 | 橙色，同上 |
| lily_yellow.png | 512×512 | 透明 | 黃色，同上 |
| lily_green.png | 512×512 | 透明 | 綠色，同上 |
| lily_blue.png | 512×512 | 透明 | 藍色，同上 |
| frog.png | 512×512 | 透明 | 黏土青蛙，正面，大眼、腮紅、微笑 |
| koi.png | 640×320 | 透明 | 黏土錦鯉，頭朝右，紅白斑紋 |
| gem_blue.png | 384×384 | 透明 | 藍色切面寶石，有高光 |
| bg_pond.png | 1600×1000 | 不透明 | 池塘背景，粉嫩天空、水面、岸邊櫻花與石頭，中央留空給遊戲物件 |

荷葉的五色必須與上表一致，因為遊戲規則以顏色判定。荷葉的點數（1～5 個白點）由程式疊加，**圖上不要畫點**。

## 提示詞（英文，可直接貼上）

共通後綴（每張都加）：
`claymation style, soft studio lighting, thick rounded edges, pastel bright colors, cute Japanese kawaii aesthetic, clean silhouette, no text, no watermark`

- **lily_red**：`a round lily pad, red glossy clay, a small V-shaped notch on the right side, subtle vein lines, isolated on transparent background` + 共通後綴
- **lily_orange / lily_yellow / lily_green / lily_blue**：把 `red glossy clay` 換成 `orange` / `yellow` / `mint green` / `sky blue`，其餘相同
- **frog**：`a cute clay frog sitting, big round eyes with highlights, pink cheeks, gentle smile, green glossy clay, front view, isolated on transparent background` + 共通後綴
- **koi**：`a cute clay koi fish swimming to the right, white body with red spots, small fins, soft shadow, isolated on transparent background` + 共通後綴
- **gem_blue**：`a faceted blue crystal gem, clay style, bright highlight, isolated on transparent background` + 共通後綴
- **bg_pond**：`a cute clay diorama of a pastel pond, pink cherry blossom trees on both edges, pale blue sky with soft clouds, shallow water with ripples, grassy bank, a few stones, open calm center, wide landscape` + 共通後綴

若工具不支援透明背景：請加上 `plain solid white background`，產出後由 Claude 去背（bg_pond 不需要去背）。

## 交件方式

1. 每張輸出為 PNG，檔名如上表。
2. 上傳到專案資料夾 `starlight-level1/assets/level1/raw/`（原始圖保留，方便比較）。
3. 告訴 Claude：使用的工具、版本、商用條款連結。

## Claude 會做的後續

- 去背（若需要）、裁切到上表尺寸、確認 alpha 通道
- 執行 `tools/check_level1_assets.py` 檢查檔名、尺寸、透明度
- 與樣稿並排比對顏色辨識度（五色荷葉必須一眼可分）
- 接入 `js/draw.js`（保留 `drawLily`／`drawFrog`／`drawKoi` 的介面，若素材載入失敗則退回程式繪製）
- 更新 README，記錄工具與授權
