/* 1.4.17 截图 / 断言：基岩模式下的「有更新可用」对话框
 * 用法：env -u ELECTRON_RUN_AS_NODE ./node_modules/.bin/electron qa/shot-upd.js
 * 产物：qa/out/bd-upd-1417.png（1280 宽）
 *       qa/out/bd-upd-1417-narrow.png（1024 窄屏）
 * 说明：不走真实网络 —— 主进程 stub 掉 IPC，窗口加载后直接 send('update:available')。
 */
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(__dirname, 'out');

app.disableHardwareAcceleration();
app.commandLine.appendSwitch('no-sandbox');
app.commandLine.appendSwitch('disable-gpu');

const cfg = {
  username: 'Steve', mem: 8, memAuto: true, source: 'bmclapi', gameDir: 'D:\\X',
  appVersion: '1.4.15', autoCheckUpdate: false, seenVersion: '1.4.15',
  railPosition: 'left', theme: 'dark', accentColor: '', bgMode: 'default', activeAccount: 'Steve',
  uiSound: false, startPage: 'bedrock', bdSky: 'day', lastVersion: '26.3-fabric'
};
const vers = [
  { id: '26.3-fabric', folder: '26.3-fabric', loader: 'Fabric', type: 'release', inherits: true, hasJar: false, mcVersion: '26.3', children: [], isBase: false }
];
const stub = {
  'config:get': () => Object.assign({}, cfg),
  'config:save': (_e, p) => { Object.assign(cfg, p); return Object.assign({}, cfg); },
  'personalize:get-bg': () => ({ ok: false }),
  'dir:scan': () => ({ ok: true, exists: true, gameDir: cfg.gameDir, versions: vers.map(v => Object.assign({}, v)), broken: [], saves: [] }),
  'manifest:get': () => ({ ok: true, via: 'bmclapi', manifest: { latest: { release: '26.3' }, versions: [{ id: '26.3', type: 'release', releaseTime: '2026-10-05T10:00:00+00:00' }] } }),
  'sys:meminfo': () => ({ ok: true, total: 32, used: 12 }),
  'friends:get': () => ({ ok: true, code: 'XLC-8888-8888', friends: [] }),
  'friends:presence': () => ({ ok: true, connected: false, status: {} }),
  'friends:signal-poll': () => ({ ok: true, signals: [] }),
  'mp:status': () => ({ ok: true, installed: true, version: '0.4.2', latest: '0.4.2', outdated: false, running: false, port: 0 }),
  'update:check': () => UPD_INFO,
  'update:cached': () => UPD_INFO,
  'update:changelog': () => ({ ok: true, entry: { groups: [], items: [] }, list: [], unseen: false }),
  'account:list': () => ({ ok: true, accounts: [{ name: 'Steve', type: 'offline', model: 'classic' }], active: 'Steve' }),
  'account:ms-app-info': () => ({ ok: true, builtin: true, ready: true }),
  'saves:list': () => ({ ok: true, saves: [] }),
  'mods:list': () => ({ ok: true, mods: [] }),
  'mods:dir': () => ({ ok: true, dir: 'D:\\X\\mods' }),
  'plugin:list': () => ({ ok: true, plugins: { seedmap: true, server: true, gamepad: true, translator: true }, third: [] }),
  'instance:rename': () => ({ ok: true }),
  'instance:delete': () => ({ ok: true, removed: [] })
};
const UPD_INFO = {
  ok: true, current: '1.4.15', latest: '1.4.16', hasUpdate: true,
  notes: '基岩版设置页从 6 页扩到 15 页：每个功能单独一页，Java、下载源、代理、存档备份、数据缓存、更新都补齐了；设置里所有按钮都留在基岩版内，退出只能走主菜单左上角那个开关。',
  highlights: [
    '15 个独立设置页：通用 / 启动与窗口 / 游戏与内存 / Java 与参数 / 下载源 / 下载行为 / 网络代理 / 界面 / 主菜单布局 / 音效 / 存档与备份 / 数据与缓存 / 诊断 / 更新 / 关于',
    'Java 二级页列出本机所有 Java（版本 + 完整路径），点一行就用；一键装 Java 8 / 17 / 21',
    '窗口关闭可收进托盘（右键退出），启动后可最小化或隐藏',
    '界面密度三档 + 缩放 90 / 100 / 110 / 125%'
  ]
};
for (const ch of Object.keys(stub)) ipcMain.handle(ch, (...a) => stub[ch](...a));

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

app.whenReady().then(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const win = new BrowserWindow({
    show: false, frame: false, width: 1280, height: 880, paintWhenInitiallyHidden: true,
    webPreferences: { preload: path.join(ROOT, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false, backgroundThrottling: false, offscreen: true }
  });
  await win.loadFile(path.join(ROOT, 'src', 'index.html'));
  await sleep(3200);
  const js = (code) => win.webContents.executeJavaScript(code, true);
  const shot = async (name) => {
    try { win.webContents.invalidate(); } catch (_) {}
    await sleep(450);
    fs.writeFileSync(path.join(OUT, name), (await win.webContents.capturePage()).toPNG());
    console.log('saved qa/out/' + name);
  };

  /* 1) 普通（深色）模式下收到更新推送：不应弹这个对话框 */
  win.webContents.send('update:available', UPD_INFO);
  await sleep(700);
  console.log('PLAIN ' + await js(`JSON.stringify({
    mc: !!document.querySelector('#bdSheet.bd-mc'),
    on: document.getElementById('bdRoot').classList.contains('on'),
    bd: document.body.classList.contains('bedrock-mode')
  })`));

  /* 2) 切到基岩模式，再推一次 —— 这次应该弹出来 */
  /* 1.4.18：bedrock.js 按需加载 —— 手动切主题不会自己拉脚本，这里补上 */
  await js(`(async () => {
    S.config = await window.lmc.saveConfig({ theme: 'bedrock' });
    applyPersonalize();
    if (window.ensureBedrockScript) await window.ensureBedrockScript();
    if (window.bdBoot) window.bdBoot();
  })()`);
  await sleep(1600);
  win.webContents.send('update:available', UPD_INFO);
  await sleep(900);

  const info = await js(`(() => {
    const sh = document.getElementById('bdSheet');
    const q = (s) => sh.querySelector(s);
    const btn = (s) => { const b = q(s); return b ? { w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height), txt: b.textContent.trim() } : null; };
    return JSON.stringify({
      cls: sh.className,
      title: q('.bd-mc-title span') ? q('.bd-mc-title span').textContent.trim() : '',
      hasX: !!q('.bd-mc-x'),
      img: q('.bd-mc-img img') ? q('.bd-mc-img img').getAttribute('src') : '',
      ver: q('.bd-mc-ver') ? q('.bd-mc-ver').textContent.trim() : '',
      paras: sh.querySelectorAll('.bd-mc-txt p').length,
      hls: sh.querySelectorAll('.bd-mc-hl li').length,
      cancel: btn('.bd-mc-btn:not(.bd-mc-green)'),
      green: btn('.bd-mc-green'),
      panelW: Math.round(sh.getBoundingClientRect().width),
      panelH: Math.round(sh.getBoundingClientRect().height),
      overflowY: sh.querySelector('.bd-mc-body') ? sh.querySelector('.bd-mc-body').scrollHeight > sh.querySelector('.bd-mc-body').clientHeight + 1 : null,
      veil: document.body.classList.contains('bd-veil')
    });
  })()`);
  console.log('UPD ' + info);
  await shot('bd-upd-1417.png');

  /* 窄屏 */
  try { win.setContentSize(1024, 760); } catch (_) {}
  await sleep(700);
  console.log('NARROW ' + await js(`(() => {
    const sh = document.getElementById('bdSheet');
    const r = sh.getBoundingClientRect();
    return JSON.stringify({ w: Math.round(r.width), h: Math.round(r.height), fits: r.width <= innerWidth + 1 && r.height <= innerHeight + 1, sw: document.documentElement.scrollWidth, iw: innerWidth });
  })()`));
  await shot('bd-upd-1417-narrow.png');

  /* 取消按钮能关掉 */
  try { win.setContentSize(1280, 880); } catch (_) {}
  await sleep(500);
  await js(`document.querySelector('#bdSheet .bd-mc-btn:not(.bd-mc-green)').click()`);
  await sleep(500);
  console.log('CLOSED ' + await js(`JSON.stringify({ on: document.getElementById('bdRoot').classList.contains('on'), veil: document.body.classList.contains('bd-veil') })`));

  console.log('DONE');
  setTimeout(() => { try { win.destroy(); } catch (_) {} app.exit(0); }, 300);
});
