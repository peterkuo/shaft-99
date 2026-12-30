# Shaft 99（極簡墜落）

極簡懷舊垂直墜落反射小遊戲（極簡懷舊小遊戲系列 `#09`）。

## 特色
- 致敬經典下樓梯機制：5 種幾何平台（普通回血、碎裂、彈簧、輸送帶、尖刺）＋頂部尖刺＋漸進加速
- 無盡模式與每日同種子挑戰模式，支援分享挑戰連結（保留種子與目標層數）
- GEO（極簡幾何）與 LCD（單色掌機）雙主題一鍵切換
- Web Audio 合成極簡復古音效（可靜音、`pagehide` 自動釋放）
- 支援 18 種語言、PWA 安裝、與單檔離線 `offline.html` 下載

## 本機開發與驗證
```bash
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/state-test.mjs
node tools/verify.mjs
```

## 授權
MIT License © 2026 TaiOne
