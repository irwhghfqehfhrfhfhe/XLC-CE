'use strict';
/* 把 assets/xiaoc.svg 光栅化成 PNG / ICO（小C 的图标：透明背景 + 彩色 loop-ring）。
 * 跑：env -u ELECTRON_RUN_AS_NODE ./node_modules/.bin/electron tools/make-icon.js
 * 产物：assets/xiaoc-512.png / assets/xiaoc-256.png / assets/xiaoc.ico（256 单条目，PNG 压缩）
 */
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'assets');
const LOG = path.join(ROOT, 'qa', 'out', 'make-icon.log');
const L = (m) => { try { fs.mkdirSync(path.dirname(LOG), { recursive: true }); fs.appendFileSync(LOG, m + '\n'); } catch (_) {} };

function icoFromPng(png, size) {
  const head = Buffer.alloc(6);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4);
  const dir = Buffer.alloc(16);
  dir[0] = size >= 256 ? 0 : size;
  dir[1] = size >= 256 ? 0 : size;
  dir[2] = 0; dir[3] = 0;
  dir.writeUInt16LE(1, 4);
  dir.writeUInt16LE(32, 6);
  dir.writeUInt32LE(png.length, 8);
  dir.writeUInt32LE(22, 12);
  return Buffer.concat([head, dir, png]);
}

app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  try {
    const svg = fs.readFileSync(path.join(OUT, 'xiaoc.svg'), 'utf8');
    const html = '<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:transparent;overflow:hidden}' +
      'svg{display:block;width:512px;height:512px}</style>' + svg;
    const win = new BrowserWindow({
      width: 512, height: 512, show: false, frame: false, transparent: true,
      backgroundColor: '#00000000', webPreferences: { offscreen: false }
    });
    await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    await new Promise((r) => setTimeout(r, 500));
    const img = await win.webContents.capturePage();
    const png = img.resize({ width: 512, height: 512, quality: 'best' }).toPNG();
    fs.writeFileSync(path.join(OUT, 'xiaoc-512.png'), png);
    const p256 = img.resize({ width: 256, height: 256, quality: 'best' }).toPNG();
    fs.writeFileSync(path.join(OUT, 'xiaoc-256.png'), p256);
    fs.writeFileSync(path.join(OUT, 'xiaoc.ico'), icoFromPng(p256, 256));
    L('[OK] 512=' + png.length + ' 256=' + p256.length);
    app.exit(0);
  } catch (e) {
    L('[FAIL] ' + ((e && e.stack) || e));
    app.exit(2);
  }
});
