/* 1.4.19 欢迎提示的版面截图（QA_SHOW=1 才有像素）
   用最小 IPC 桩加载真实 index.html，直接调 showThanksGuide() 看版面。
   用法：QA_SHOW=1 env -u ELECTRON_RUN_AS_NODE ./node_modules/.bin/electron qa/shot-welcome.js */
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(__dirname, 'out');
const { QA_SHOW, shotFile } = require('./_vis');

app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-gpu');
app.commandLine.appendSwitch('in-process-gpu');

const cfg = { username: 'Steve', mem: 8, memAuto: true, source: 'bmclapi', gameDir: 'D://X', appVersion: '1.4.19', autoCheckUpdate: false, seenVersion: '', railPosition: 'left', firstLaunchThanks: 'pending' };
const stub = {
  'config:get': () => Object.assign({}, cfg),
  'config:save': (_e, patch) => { Object.assign(cfg, patch); return Object.assign({}, cfg); },
  'personalize:get-bg': () => ({ ok: false }),
  'dir:scan': () => ({ ok: true, versions: [], broken: [] }),
  'java:detect': () => ({ ok: true, javas: [], major: 0 }),
  'manifest:get': () => ({ ok: true, via: 'bmclapi', manifest: { latest: { release: '26.3', snapshot: '26.4-snapshot-2' }, versions: [] } }),
  'sys:meminfo': () => ({ ok: true, total: 32, used: 12 }),
  'friends:get': () => ({ ok: true, code: 'X', friends: [] }),
  'friends:presence': () => ({ ok: true, online: [] }),
  'friends:signal-poll': () => ({ ok: true, items: [] }),
  'mp:status': () => ({ ok: true, installed: false }),
  'update:check': () => ({ ok: true, current: '1.4.19', latest: '1.4.19', hasUpdate: false }),
  'update:cached': () => ({ ok: false }),
  'update:changelog': () => ({ ok: true, current: '1.4.19', entry: null, list: [], unseen: false }),
  'update:seen': () => ({ ok: true }),
  'account:list': () => ({ ok: true, accounts: [], active: '' }),
  'saves:list': () => ({ ok: true, saves: [] })
};
for (const ch of Object.keys(stub)) ipcMain.handle(ch, (...a) => stub[ch](...a));

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

app.whenReady().then(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const win = new BrowserWindow({ show: QA_SHOW, width: 1360, height: 900, webPreferences: { preload: path.join(ROOT, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false } });
  await win.loadFile(path.join(ROOT, 'src', 'index.html'));
  await sleep(2600);
  await win.webContents.executeJavaScript(`(() => { const m=document.getElementById('bootMask'); if(m) m.remove(); showThanksGuide(); return true; })()`, true);
  await sleep(700);
  await shotFile(win, path.join(OUT, 'welcome-1419.png'));
  console.log('DONE');
  app.exit(0);
});
