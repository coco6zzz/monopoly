# 社會底層逆襲成為聚富第上流人士之翊幣吖吖賺麻了版：大富翁4 3D立體版（模組化正式版）

支援 2–10 人免費線上連線（Firebase Realtime Database）與 GitHub Pages 零成本部署。

## 資料夾結構
- `index.html`：主頁面骨架
- `css/style.css`：暖象牙鎏金 × 深色星夜樣式表（手機／電腦響應式）
- `js/config.js`：**Firebase 連線金鑰設定檔（上線前只需改這支！）**
- `js/data.js`：32／40 格地圖、27 張事件卡、10 大道具、隱藏身分與世界線
- `js/audio.js`：Web Audio API 合成音效引擎
- `js/board3d.js`：Three.js 3D 城鎮、360° 旋轉鏡頭、漸進式豪宅、校準 3D 雙骰與粒子動畫
- `js/network.js`：Firebase 匿名登入、斷線自動託管、房主移交與 `?room=` 邀請連結
- `js/game.js`：核心回合規則、經濟平衡、8 秒拍賣、破產自救與圖鑑編輯器

## 2 分鐘上線步驟
1. 打開 `js/config.js`，將 Firebase Console 的 `firebaseConfig` 貼入對應欄位。
2. 將本資料夾內的所有檔案（確保 `index.html` 在最外層）上傳到你的 GitHub Public Repository。
3. 到 GitHub 專案的 **Settings → Pages**，將 Branch 選為 `main` 與 `/ (root)` 並按 Save，1–2 分鐘後即可取得正式遊戲網址！
