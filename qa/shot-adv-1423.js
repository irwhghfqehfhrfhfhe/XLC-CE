/* 1.4.23 成就页版面截图（QA_SHOW=1 才有像素）
   SHOT_VIEW=page   普通界面 #page-adv（深色 / SHOT_THEME=light 看浅色）
   SHOT_VIEW=bd     基岩版左下角按钮 + 满屏成就面板
   用法：QA_SHOW=1 SHOT_VIEW=page env -u ELECTRON_RUN_AS_NODE ./node_modules/.bin/electron qa/shot-adv-1423.js */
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
const VIEW = process.env.SHOT_VIEW === 'bd' ? 'bd' : 'page';

/* 预置一份「解锁了 5 条」的进度，截图能同时看到已解锁 / 未解锁两种排版 */
const cfg = {
  username: 'Steve', mem: 8, memAuto: true, source: 'bmclapi',
  gameDir: 'D://X', appVersion: '1.4.23', autoCheckUpdate: false, seenVersion: '1.4.23',
  railPosition: 'left', firstLaunchThanks: 'done', theme: VIEW === 'bd' ? 'bedrock' : THEME,
  advs: ['first_boot', 'theme_bedrock', 'settings_open', 'download_ver', 'launch_game']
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
  'update:check': () => ({ ok: true, current: '1.4.23', latest: '1.4.23', hasUpdate: false }),
  'update:cached': () => ({ ok: false }),
  'update:changelog': () => ({ ok: true, current: '1.4.23', entry: null, list: [], unseen: false }),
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

  for (let i = 0; i < 90; i++) {
    const gone = await win.webContents.executeJavaScript(
      `(() => { const m = document.getElementById('bootMask'); return !m || m.classList.contains('hide'); })()`, true);
    if (gone) break;
    await sleep(150);
  }
  await sleep(1200);

  if (VIEW === 'bd') {
    await win.webContents.executeJavaScript(`(async () => {
      try {
        await window.ensureBedrockScript();
        if (window.bdBoot) window.bdBoot();
        await new Promise(r => setTimeout(r, 900));
        return true;
      } catch (e) { return 'ERR ' + (e && e.message); }
    })()`, true);
    await sleep(700);
    /* 关掉任何残留弹层（窗口显示时偶发的鼠标事件可能已经点开东西） */
    await win.webContents.executeJavaScript("(()=>{try{window.BEDROCK.close()}catch(_){}return 1})()", true);
    await sleep(300);
    await shotFile(win, path.join(OUT, 'adv-bd-home.png'));
    await win.webContents.executeJavaScript(`(() => { window.BEDROCK.open('adv'); return true; })()`, true);
    await sleep(900);
    /* 把进度铺满，顺便看全部亮起来的样子 */
    const info = await win.webContents.executeJavaScript(`(() => {
      const cells = document.querySelectorAll('#bdSheet .bd-adv-cell');
      const r = (document.querySelector('#bdSheet .bd-sheet-body') || {}).getBoundingClientRect;
      return { cells: cells.length, got: document.querySelectorAll('#bdSheet .bd-adv-cell.got').length,
        h: document.querySelector('#bdSheet .bd-sheet-body') ? Math.round(document.querySelector('#bdSheet .bd-sheet-body').scrollHeight) : 0 };
    })()`, true);
    console.log('BD ' + JSON.stringify(info));
    await shotFile(win, path.join(OUT, 'adv-bd-sheet.png'));
    console.log('DONE');
    app.exit(0);
    return;
  }

  await win.webContents.executeJavaScript(`(async () => { gotoPage('adv'); await new Promise(r => setTimeout(r, 500)); return true; })()`, true);
  await sleep(700);
  const info = await win.webContents.executeJavaScript(`(() => {
    const cells = document.querySelectorAll('#advGrid .adv-cell');
    return { cells: cells.length, got: document.querySelectorAll('#advGrid .adv-cell.got').length,
      sum: (document.getElementById('advSum') || {}).textContent || '',
      railScroll: (() => { const n = document.getElementById('railNav'); return n ? (n.scrollHeight + '/' + n.clientHeight) : ''; })() };
  })()`, true);
  console.log('PAGE ' + JSON.stringify(info));
  await shotFile(win, path.join(OUT, 'adv-page-' + THEME + '.png'));
  console.log('DONE');
  app.exit(0);
});
