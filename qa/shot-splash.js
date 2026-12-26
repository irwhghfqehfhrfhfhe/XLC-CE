/* 1.4.20 标语版面截图：以基岩主题启动，把标语钉成新增那句，截主菜单。
   用法：QA_SHOW=1 env -u ELECTRON_RUN_AS_NODE ./node_modules/.bin/electron qa/shot-splash.js
   产物：qa/out/splash-1420.png */
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(__dirname, 'out');
const { QA_SHOW, shotFile } = require('./_vis');

app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-gpu');
app.commandLine.appendSwitch('in-process-gpu');
app.commandLine.appendSwitch('mute-audio');

const cfg = {
  username: 'Steve', mem: 8, memAuto: true, source: 'bmclapi', gameDir: 'D:\\X',
  appVersion: '1.4.20', autoCheckUpdate: false, seenVersion: '1.4.20',
  railPosition: 'left', theme: 'bedrock', accentColor: '', bgMode: 'default',
  activeAccount: 'Steve', lastVersion: '1.21.4-fabric', startPage: 'home',
  railOrder: [], railHidden: [], uiSound: false, launcherVisibility: 'keep',
  firstLaunchThanks: 'done', bdSky: 'day'
};
const accounts = [{ name: 'Steve', type: 'offline', model: 'classic', skin: false, skinUrl: '' }];

const stub = {
  'config:get': () => Object.assign({}, cfg),
  'config:save': (_e, p) => { Object.assign(cfg, p); return Object.assign({}, cfg); },
  'personalize:get-bg': () => ({ ok: false }),
  'dir:scan': () => ({ ok: true, versions: [], broken: [] }),
  'java:detect': () => ({ ok: true, javas: [], major: 0 }),
  'manifest:get': () => ({ ok: true, via: 'bmclapi', manifest: { latest: { release: '26.3', snapshot: '26.4-snapshot-2' }, versions: [] } }),
  'sys:meminfo': () => ({ ok: true, total: 32, used: 12 }),
  'friends:get': () => ({ ok: true, code: 'X', friends: [] }),
  'friends:presence': () => ({ ok: true, online: [] }),
  'friends:signal-poll': () => ({ ok: true, items: [] }),
  'mp:status': () => ({ ok: true, installed: false }),
  'update:check': () => ({ ok: true, current: '1.4.20', latest: '1.4.20', hasUpdate: false }),
  'update:cached': () => ({ ok: false }),
  'update:changelog': () => ({ ok: true, current: '1.4.20', entry: null, list: [], unseen: false }),
  'update:seen': () => ({ ok: true }),
  'account:list': () => ({ ok: true, accounts, active: 'Steve' }),
  'saves:list': () => ({ ok: true, saves: [] })
};
for (const ch of Object.keys(stub)) ipcMain.handle(ch, (...a) => stub[ch](...a));

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

app.whenReady().then(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const win = new BrowserWindow({
    show: QA_SHOW, frame: false, width: 1360, height: 900, paintWhenInitiallyHidden: true,
    webPreferences: { preload: path.join(ROOT, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false, backgroundThrottling: false, offscreen: true }
  });
  await win.loadFile(path.join(ROOT, 'src', 'index.html'));
  await sleep(2600);
  await win.webContents.executeJavaScript(`(async () => {
    const m = document.getElementById('bootMask'); if (m) m.remove();
    await window.ensureBedrockScript(); await new Promise(r => setTimeout(r, 200));
    if (typeof window.bdBoot === 'function') window.bdBoot();
    await new Promise(r => setTimeout(r, 300));
    const el = document.getElementById('bdSplash');
    /* 换行用 fromCharCode 拼：模板字符串里写 \\n 会被解析成真换行，把生成的代码打断 */
    el.textContent = '好点子先在 CE 版试，' + String.fromCharCode(10) + '反响好了才进正式版！';
    return true;
  })()`, true);
  await sleep(700);
  await shotFile(win, path.join(OUT, 'splash-1420.png'));
  console.log('DONE');
  app.exit(0);
});
