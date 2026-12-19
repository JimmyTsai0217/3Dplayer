# 第 2～10 關 AI 生圖提示詞與規格（星光奇境）

產圖工具：Gemini（僅私人遊玩、非商用；商用前需重新確認條款）。
處理：素材用 `tools/process_level1_raw.py` 的做法（去背、裁切、等比置中）；背景用 `process_background`（16:9 JPEG，1600×900）。

## 共通後綴

- 素材（透明背景）：`claymation style, soft studio lighting, thick rounded edges, pastel bright colors, cute Japanese kawaii aesthetic, isolated on transparent background, no text, no watermark`
- 背景（滿版）：`claymation diorama style, full-bleed edge-to-edge scene, no border, no frame, no text, no watermark, 16:9 wide, soft lighting, pastel bright colors, cute Japanese kawaii aesthetic, large calm open area in the center`

標示：**必要** 代表沒有它遊戲畫面會明顯缺角；**程式頂著** 代表可先用程式繪製，之後再換。

---

## 第 2 關「螢火蟲音樂林」（forest 主題）

| 檔名 | 尺寸 | 背景 | 類別 | 提示詞 |
|---|---|---|---|---|
| bg_forest.jpg | 1600×900 | 滿版 | **必要** | `a dreamy twilight forest clearing with glowing fireflies, soft purple and teal tones, mossy ground, small stream, ` + 背景後綴 |
| mushroom_red.png / _orange / _yellow / _green / _blue | 512×512 | 透明 | **必要** | `a cute clay mushroom with a round cap in <色> glossy clay and a white stem, small dots on the cap, ` + 素材後綴。顏色依序為 red、orange、yellow、green、blue |
| firefly_glow.png | 256×256 | 透明 | 程式頂著 | `a soft round warm yellow glowing light orb, blurry edge, ` + 素材後綴 |

## 第 3 關「糖果雲朵工廠」（candy 主題）

| 檔名 | 尺寸 | 背景 | 類別 | 提示詞 |
|---|---|---|---|---|
| bg_candy.jpg | 1600×900 | 滿版 | **必要** | `a candy cloud factory on pastel sky islands, pink and mint conveyor belt, puffy cloud pillows, ` + 背景後綴 |
| candy_ball.png | 512×512 | 透明 | 程式頂著 | `a round clay candy ball in glossy white clay with soft edges, ` + 素材後綴 |
| candy_star.png | 512×512 | 透明 | 程式頂著 | `a five-point star candy in glossy white clay, ` + 素材後綴 |
| candy_heart.png | 512×512 | 透明 | 程式頂著 | `a heart-shaped candy in glossy white clay, ` + 素材後綴 |
| sour_lemon.png | 512×512 | 透明 | 程式頂著 | `a sour yellow lemon candy with a little purple smoke puff, ` + 素材後綴 |

說明：糖果需要依顏色上色，建議用白色黏土版本，由程式套色；若要五色成品，每種形狀各 5 張（共 15 張）。

## 第 4 關「深海水晶迷宮」（deep 主題）

| 檔名 | 尺寸 | 背景 | 類別 | 提示詞 |
|---|---|---|---|---|
| bg_deep.jpg | 1600×900 | 滿版 | **必要** | `a deep sea crystal maze, soft light rays from above, pale blue water, glowing sea bubbles, ` + 背景後綴 |
| whale.png | 512×512 | 透明 | **必要** | `a cute clay whale facing right with a big smile, light blue glossy clay, ` + 素材後綴 |
| coral_source.png | 256×256 | 透明 | 程式頂著 | `a small pink clay coral that emits light, ` + 素材後綴 |
| crystal_mirror.png | 256×256 | 透明 | 程式頂著 | `a clay crystal mirror tile, glossy cyan, ` + 素材後綴 |

## 第 5 關「恐龍腳印遺跡」（dino 主題）

| 檔名 | 尺寸 | 背景 | 類別 | 提示詞 |
|---|---|---|---|---|
| bg_dino.jpg | 1600×900 | 滿版 | **必要** | `a gentle dinosaur valley with volcanoes far away, warm peach sky, sandy ground with footprints, ` + 背景後綴 |
| dino_egg.png | 256×256 | 透明 | **必要** | `a cute clay dinosaur egg with spots, pastel, ` + 素材後綴 |
| stone_tablet.png | 512×512 | 透明 | 程式頂著 | `a carved stone tablet, soft beige clay, ` + 素材後綴 |
| stepping_stone.png | 256×256 | 透明 | 程式頂著 | `a round flat stone stepping plate with a footprint, ` + 素材後綴 |

## 第 6 關「四季魔法花園」（pond 主題）

| 檔名 | 尺寸 | 背景 | 類別 | 提示詞 |
|---|---|---|---|---|
| bg_garden.jpg | 1600×900 | 滿版 | **必要** | `a magical garden with flower beds and a small pond, soft spring pastel colors, ` + 背景後綴 |
| orb_spring.png / orb_summer / orb_autumn / orb_winter | 256×256 | 透明 | **必要** | `a glowing season orb, <季節特色> inside, ` + 素材後綴。spring：粉綠與櫻花；summer：金黃與陽光；autumn：橘紅與楓葉；winter：淺藍與雪花 |
| plant_flower.png | 512×512 | 透明 | 程式頂著 | `a cute clay flower plant in a pot, pink petals, ` + 素材後綴 |

## 第 7 關「極光星象儀」（forest 主題）

| 檔名 | 尺寸 | 背景 | 類別 | 提示詞 |
|---|---|---|---|---|
| bg_aurora.jpg | 1600×900 | 滿版 | **必要** | `a night sky with soft aurora ribbons over a quiet forest, deep navy and mint, twinkling stars, ` + 背景後綴 |
| star_shard_ball / _star / _heart.png | 256×256 | 透明 | 程式頂著 | `a clay <形狀> shard, glowing, ` + 素材後綴 |

## 第 8 關「雲端齒輪鐘樓」（candy 主題）

| 檔名 | 尺寸 | 背景 | 類別 | 提示詞 |
|---|---|---|---|---|
| bg_clocktower.jpg | 1600×900 | 滿版 | **必要** | `a cloud clock tower floating above pastel clouds, pink roofs, ` + 背景後綴 |
| gear_base.png | 512×512 | 透明 | 程式頂著 | `a plain clay gear with a center axle, white glossy clay, ` + 素材後綴（齒輪顏色與數字由程式上色）|

## 第 9 關「月光影子森林」（deep 主題）

| 檔名 | 尺寸 | 背景 | 類別 | 提示詞 |
|---|---|---|---|---|
| bg_moonforest.jpg | 1600×900 | 滿版 | **必要** | `a moonlit forest with soft tree shadows on the ground, blue and purple tones, ` + 背景後綴 |
| animal_base_red / _orange / _yellow / _green / _blue.png | 512×512 | 透明 | **必要** | `a cute clay little animal (round body, big eyes, no ears, no tail) in <色> glossy clay, front view, ` + 素材後綴。耳朵與尾巴由程式加上 |

## 第 10 關「星光城堡最終戰」（dino 主題）

| 檔名 | 尺寸 | 背景 | 類別 | 提示詞 |
|---|---|---|---|---|
| bg_castle.jpg | 1600×900 | 滿版 | **必要** | `a bright fairy-tale castle on a hill above clouds, rainbow sky, ` + 背景後綴 |
| castle_boss.png | 1024×1024 | 透明 | **必要** | `a friendly clay castle boss made of soft pastel stone with a big star on top, cute face, ` + 素材後綴 |
| star_yellow.png | 256×256 | 透明 | **必要** | `a yellow clay star with a soft glow, ` + 素材後綴 |
| rain_drop.png | 256×256 | 透明 | 程式頂著 | `a blue clay raindrop, ` + 素材後綴 |
| shield_frame.png | 512×512 | 透明 | 程式頂著 | `a round magical shield frame, pastel, ` + 素材後綴 |

---

## 交件方式

1. 每張輸出為 PNG（素材）或 JPG（背景），檔名如上表，放到 `assets/raw_l2_l10/`。
2. 告訴 Claude 使用的工具與版本。
3. Claude 會處理去背、裁切、檢查，並接入遊戲，沒有到的素材先用程式繪製頂著。
