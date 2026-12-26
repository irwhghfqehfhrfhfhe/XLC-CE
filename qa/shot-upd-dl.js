/* 1.4.21 基岩弹窗里的「就地下载」版面截图。
   桩 IPC（不真下载），只为了看进度态与完成态长什么样。
   SHOT_PHASE=dl    → 停在下到 45% 那一刻
   SHOT_PHASE=done  → 直接给完成态
   用法：QA_SHOW=1 SHOT_PHASE=dl env -u ELECTRON_RUN_AS_NODE ./node_modules/.bin/electron qa/shot-upd-dl.js
   产物：qa/out/upd-dl-<phase>.png */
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

const PHASE = process.env.SHOT_PHASE === 'done' ? 'done' : 'dl';
const cfg = {
  username: 'Steve', mem: 8, memAuto: true, source: 'bmclapi', gameDir: 'D:\\X',
  appVersion: '1.4.21', autoCheckUpdate: false, seenVersion: '1.4.21',
  railPosition: 'left', theme: 'bedrock', accentColor: '', bgMode: 'default',
  activeAccount: 'Steve', lastVersion: '1.21.4-fabric', startPage: 'home',
  uiSound: false, firstLaunchThanks: 'done', bdSky: 'day'
};
const accounts = [{ name: 'Steve', type: 'offline', model: 'classic', skin: false, skinUrl: '' }];
const DONE = {
  ok: true,
  name: 'XLC-CE-Launcher-1.4.21-portable.exe',
  path: 'C:\\Users\\Steve\\Downloads\\XLC-CE-Launcher-1.4.21-portable.exe',
  size: 75234912,
  sha256: '9f3a'.repeat(16),
  dir: 'C:\\Users\\Steve\\Downloads'
};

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
  'update:check': () => ({ ok: true, current: '1.4.21', latest: '1.4.21', hasUpdate: false }),
  'update:cached': () => ({ ok: false }),
  'update:changelog': () => ({ ok: true, current: '1.4.21', entry: null, list: [], unseen: false }),
  'update:seen': () => ({ ok: true }),
  /* 进度态用「很久以后才 resolve」模拟长时间下载：返回永不 resolve 的 Promise 时
     Electron 会直接报 reply was never sent，并非产品问题 */
  'update:download': () => PHASE === 'done' ? DONE : new Promise(r => setTimeout(() => r(DONE), 90000)),
  'update:cancel': () => ({ ok: true }),
  'account:list': () => ({ ok: true, accounts, active: 'Steve' }),
  'saves:list': () => ({ ok: true, saves: [] })
};
for (const ch of Object.keys(stub)) ipcMain.handle(ch, (...a) => stub[ch](...a));

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const INFO = {
  ok: true, current: '1.4.21', latest: '1.4.22', hasUpdate: true,
  notes: '这一版把「下载更新」搬回启动器里：发现新版本直接下，下完一键替换，不用再开浏览器。',
  highlights: [
    '更新包就地下载：进度、取消、断掉重来都在启动器里',
    '便携版下完直接「立即重启并更新」，安装版下完直接开安装向导',
    '下载完会核对 sha256，不匹配直接删包'
  ],
  downloads: [
    { name: 'XLC-CE-Launcher-1.4.22-portable.exe', url: 'https://example.invalid/x.exe', kind: 'portable', size: '72 MB', sha256: '' }
  ],
  checkedAt: Date.now()
};

app.whenReady().then(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const win = new BrowserWindow({
    show: QA_SHOW, frame: false, width: 1360, height: 900, paintWhenInitiallyHidden: true,
    webPreferences: { preload: path.join(ROOT, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false, backgroundThrottling: false, offscreen: true }
  });
  await win.loadFile(path.join(ROOT, 'src', 'index.html'));
  await sleep(2600);
  const js = (code) => win.webContents.executeJavaScript(code, true);
  await js(`(async () => {
    const m = document.getElementById('bootMask'); if (m) m.remove();
    await window.ensureBedrockScript(); await new Promise(r => setTimeout(r, 200));
    if (typeof window.bdBoot === 'function') window.bdBoot();
    await new Promise(r => setTimeout(r, 400));
    return true;
  })()`);
  await sleep(300);
  const info = JSON.stringify(INFO);
  await js(`(() => {
    window.BEDROCK.upd.set(${info});
    window.BEDROCK.upd.openSheet();
    return true;
  })()`);
  await sleep(450);
  await js(`(() => {
    const b = document.querySelector('.bd-sheet.bd-mc [data-act="updnow"]');
    if (b) b.click();
    return !!b;
  })()`);
  await sleep(PHASE === 'done' ? 900 : 650);

  if (PHASE === 'dl') {
    /* 桩的下载永远不结束，这里手摆一个「下到 45%」的画面 */
    await js(`(() => {
      const bar = document.getElementById('bdProgBar');
      const tx = document.getElementById('bdProgTx');
      if (bar) bar.style.width = '45%';
      if (tx) tx.textContent = '正在下载 XLC-CE-Launcher-1.4.22-portable.exe · 45%（33.8 MB / 75.2 MB）';
      return true;
    })()`);
    await sleep(300);
  }
  try { win.webContents.invalidate(); } catch (_) {}
  await sleep(400);
  await shotFile(win, path.join(OUT, 'upd-dl-' + PHASE + '.png'));
  console.log('DONE ' + PHASE);
  app.exit(0);
});
