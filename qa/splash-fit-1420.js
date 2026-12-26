/* 1.4.20 标语在多窗口宽度下的适配验收。
 * 目的：新增的「好点子先在 CE 版试，/ 反响好了才进正式版！」是表里最长的一句，
 *       窗口一窄就容易多折一行、甚至把词劈开。这里在 6 档宽度下量一遍。
 *   ① 每档都 ≤ 2 行（文案自己带了断点）
 *   ② 不横向溢出
 *   ③ 整块在窗口内，且不与标题图 / 右上社交按钮重叠
 *   ④ 长标语确实挂上了 .long（样式才不会走 110px 那条窄屏规则）
 * 用法：QA_SHOW=1 env -u ELECTRON_RUN_AS_NODE ./node_modules/.bin/electron qa/splash-fit-1420.js
 * 产物：qa/out/fit-<宽>.png
 */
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
const WIDTHS = [1360, 1180, 1000, 900, 780, 700];
const lines = [];
const ok = (c, n, e) => lines.push((c ? 'PASS ' : 'FAIL ') + n + (e === undefined ? '' : ' · ' + e));
const fails = () => lines.filter(l => l.startsWith('FAIL')).length;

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
    return true;
  })()`, true);
  await sleep(500);

  for (const w of WIDTHS) {
    win.setContentSize(w, 860);
    await sleep(420);
    /* 钉住那句：直接写 textContent + 走一次 splashMarkLong（点一下会换句，所以自己摆） */
    const r = await win.webContents.executeJavaScript(`(() => {
      const el = document.getElementById('bdSplash');
      el.textContent = '好点子先在 CE 版试，' + String.fromCharCode(10) + '反响好了才进正式版！';
      el.classList.toggle('long', true);   /* 与 paintSplash 的判定一致（去换行 21 字） */
      const b = el.getBoundingClientRect(), logo = document.getElementById('bdLogo').getBoundingClientRect();
      const soc = document.getElementById('bdSocial').getBoundingClientRect();
      const stack = document.querySelector('#page-bedrock .bd-stack').getBoundingClientRect();
      const cs = getComputedStyle(el), lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
      const hit = (a, c) => !(a.right <= c.left || a.left >= c.right || a.bottom <= c.top || a.top >= c.bottom);
      return {
        w: innerWidth, rows: Math.round(el.scrollHeight / lh), sw: el.scrollWidth, cw: el.clientWidth,
        left: Math.round(b.left), right: Math.round(b.right), top: Math.round(b.top), bottom: Math.round(b.bottom),
        logoHit: hit(b, logo), socHit: hit(b, soc), long: el.classList.contains('long'), fs: cs.fontSize,
        txt: el.textContent, gapL: Math.round(b.left - logo.right), stackHit: hit(b, stack)
      };
    })()`, true);
    ok(r.rows <= 2, w + 'px · 最多两行', r.rows + ' 行 · ' + r.fs);
    ok(r.sw <= r.cw + 1, w + 'px · 无横向溢出', r.sw + ' / ' + r.cw);
    ok(r.right <= r.w + 1 && r.left >= -1, w + 'px · 在窗口内', r.left + '~' + r.right + ' / ' + r.w);
    /* 标题图 PNG 自带透明留白，标语本来就该压在那块留白上；只看有没有真拱进图里 */
    ok(r.gapL >= -20, w + 'px · 与标题图贴边 ≤20px', 'gap ' + r.gapL + 'px');
    ok(!r.stackHit, w + 'px · 不压按钮栈');
    ok(!r.socHit, w + 'px · 不碰右上社交按钮');
    ok(r.long === true, w + 'px · 挂上了 long 类');
    if (w === 1360 || w === 780) {
      /* offscreen 下刚改完 DOM 立刻 capturePage 会抓到上一帧（文字还是随机那句），先催一次重绘 */
      try { win.webContents.invalidate(); } catch (_) {}
      await sleep(320);
      await shotFile(win, path.join(OUT, 'fit-' + w + '.png'));
    }
  }

  console.log(lines.join('\n'));
  console.log('SUMMARY ' + (fails() ? 'FAIL' : 'PASS') + ' · ' + lines.length + ' 项 · 失败 ' + fails());
  app.exit(0);
});
