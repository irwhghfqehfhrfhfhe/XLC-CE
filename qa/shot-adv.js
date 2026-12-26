/* 1.4.22 进度提示的版面截图（QA_SHOW=1 才有像素）
   用最小 IPC 桩加载真实 index.html，走真实的启动流程（不手动 remove 遮罩），
   让「初次见面」自己弹出来，再截图。
   SHOT_THEME=bedrock 截基岩版主菜单（重点看会不会压右上角社交按钮）；
   SHOT_THEME=dark    截深色普通界面（看会不会压窗口按钮）。
   用法：QA_SHOW=1 SHOT_THEME=bedrock env -u ELECTRON_RUN_AS_NODE ./node_modules/.bin/electron qa/shot-adv.js */
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(__dirname, 'out');
const { QA_SHOW, shotFile } = require('./_vis');

app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-gpu');
app.commandLine.appendSwitch('in-process-gpu');

const THEME = process.env.SHOT_THEME === 'bedrock' ? 'bedrock' : (process.env.SHOT_THEME === 'light' ? 'light' : 'dark');

const cfg = {
  username: 'Steve', mem: 8, memAuto: true, source: 'bmclapi',
  gameDir: 'D://X', appVersion: '1.4.22', autoCheckUpdate: false, seenVersion: '1.4.22',
  railPosition: 'left', firstLaunchThanks: 'done', theme: THEME, advs: []
};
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
  'update:check': () => ({ ok: true, current: '1.4.22', latest: '1.4.22', hasUpdate: false }),
  'update:cached': () => ({ ok: false }),
  'update:changelog': () => ({ ok: true, current: '1.4.22', entry: null, list: [], unseen: false }),
  'update:seen': () => ({ ok: true }),
  'account:list': () => ({ ok: true, accounts: [{ name: 'Steve', uuid: 'x' }], active: 'Steve' }),
  'saves:list': () => ({ ok: true, saves: [] })
};
for (const ch of Object.keys(stub)) ipcMain.handle(ch, (...a) => stub[ch](...a));

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

app.whenReady().then(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const win = new BrowserWindow({ show: QA_SHOW, width: 1360, height: 900, webPreferences: { preload: path.join(ROOT, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false } });
  await win.loadFile(path.join(ROOT, 'src', 'index.html'));

  /* 等启动遮罩真的撤掉（走真实流程，别手动 remove） */
  for (let i = 0; i < 90; i++) {
    const gone = await win.webContents.executeJavaScript(
      `(() => { const m = document.getElementById('bootMask'); return !m || m.classList.contains('hide'); })()`, true);
    if (gone) break;
    await sleep(150);
  }
  await sleep(2500);   /* 遮罩撤掉后 1.1s 才弹，再给滑入动画留时间 */

  const info = await win.webContents.executeJavaScript(`(() => {
    const el = document.querySelector('#advStack .adv-toast');
    const soc = document.getElementById('bdSocial');
    const fab = document.getElementById('btnLaunch');
    const r = el ? el.getBoundingClientRect() : null;
    const s = soc && soc.offsetParent ? soc.getBoundingClientRect() : null;
    const f = fab && fab.offsetParent ? fab.getBoundingClientRect() : null;
    const hit = (a, b) => !!(a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top);
    return {
      hasCard: !!el, text: el ? el.textContent.replace(/\\s+/g, ' ').trim() : '',
      rect: r ? [r.left, r.top, r.width, r.height].map(Math.round) : null,
      soc: s ? [s.left, s.top, s.width, s.height].map(Math.round) : null,
      fab: f ? [f.left, f.top, f.width, f.height].map(Math.round) : null,
      hitFab: hit(r, f), hitSoc: hit(r, s),
      theme: document.body.classList.contains('bedrock-mode') ? 'bedrock' : 'classic'
    };
  })()`, true);
  console.log('CARD ' + JSON.stringify(info));

  /* SHOT_VIEW=about：切到基岩设置「关于」页，看那行「进度 N / 5」的排版 */
  if (process.env.SHOT_VIEW === 'about') {
    await win.webContents.executeJavaScript(`(async () => {
      try {
        await window.ensureBedrockScript();
        if (window.bdBoot) window.bdBoot();
        window.BEDROCK.open('settings');
        await new Promise(r => setTimeout(r, 500));
        const t = document.querySelector('.bd-tab[data-tab="about"]');
        if (t) t.click();
        return true;
      } catch (e) { return 'ERR ' + (e && e.message); }
    })()`, true);
    await sleep(800);
    await shotFile(win, path.join(OUT, 'adv-about.png'));
    console.log('DONE');
    app.exit(0);
    return;
  }

  await shotFile(win, path.join(OUT, 'adv-' + THEME + '.png'));
  console.log('DONE');
  app.exit(0);
});
