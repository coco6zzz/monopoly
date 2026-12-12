# 社會底層逆襲成為聚富第上流人士之翊幣吖吖賺麻了版（v15.10.2）

支援 2–10 人免費線上連線（Firebase Realtime Database）與 GitHub Pages 零成本部署。

## 資料夾結構（上傳 GitHub 時請保留子資料夾層級）
- `index.html`：主頁面骨架（內建 Three.js r128 三重 CDN 自動備援）
- `manifest.json
  sw.js` & `icons/`：PWA 手機桌面安裝設定與向量圖示（`short_name: 翊幣吖吖`）
- `database.rules.json`：Firebase Realtime Database 安全存取規則範本
- `css/style.css`：暖象牙鎏金 × 深色星夜樣式表
- `js/config.js`：**Firebase 連線金鑰設定檔（上線前只需改這支！）**
- `js/data.js`：32／40／60 格地圖、44 張事件卡、39 種道具、13 位神明與 6 大世界線
- `js/audio.js`：Web Audio API 合成音效引擎
- `js/board3d.js`：Three.js 3D 城鎮、四大外島、漸進式豪宅與中速度三階段傳送動畫
- `js/deities.js` / `js/items.js` / `js/events.js` / `js/extras.js
  js/game.js`：核心規則與全場循序演出引擎

## 2 分鐘上線步驟
1. 打開 `js/config.js`，將 Firebase Console 的 `firebaseConfig` 貼入對應欄位。
2. 到 Firebase Console → **Realtime Database → 規則（Rules）**，貼上 `database.rules.json` 的內容並發布（開放已匿名登入玩家共用 `avatarLibrary` 線上頭像庫，並限制房間狀態僅房內成員讀寫）。
3. 將解壓縮後的**所有檔案與資料夾**（確保 `index.html` 在最外層，且 `css/`、`js/`、`icons/` 子資料夾完整保留）上傳到 GitHub Public Repository。
4. 到 GitHub 專案的 **Settings → Pages**，將 Branch 選為 `main` 與 `/ (root)` 並按 Save，1–2 分鐘後即可取得正式遊戲網址！


## 📲 安卓 / iOS 獨立 App 安裝與打包 APK 指南 (v15.10.2)
- **方式一（免打包・最推薦）**：使用安卓 Chrome 開啟部署好的 GitHub Pages 網址，點大廳上方 **「📲 安裝 App」**（或點瀏覽器右上 `⋮` →「安裝應用程式」），即可成為全螢幕獨立 App，未來推新版免重裝自動更新。
- **方式二（一鍵轉 `.apk` 安裝檔）**：前往 [PWABuilder](https://www.pwabuilder.com/) 貼上你的 GitHub Pages 網址 → 選擇 **Android** 打包，即可直接產出可傳給朋友安裝的 `.apk` 檔案（本專案已備齊 `192/512` PNG 與 `maskable` 自適應圖示，可直接通過驗證）。
