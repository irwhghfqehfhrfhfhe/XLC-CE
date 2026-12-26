/* 普通模式各页面截图（深色 + 浅色），用来评估视觉问题
 * 用法：env -u ELECTRON_RUN_AS_NODE ./node_modules/.bin/electron qa/shot-classic.js
 */
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(__dirname, 'out');
const MAN = JSON.parse(fs.readFileSync(path.join(ROOT, '..', 'XLC-Mobile', 'qa', 'fixtures', 'manifest.json'), 'utf8'));
const REAL = {
  latest: { release: MAN.latest.release, snapshot: MAN.latest.snapshot },
  versions: MAN.versions.map(v => ({ id: v.id, type: v.type, url: v.url, releaseTime: v.releaseTime, time: v.releaseTime }))
};

app.disableHardwareAcceleration();

let cfg = {
  username: 'Steve', mem: 8, memAuto: true, source: 'bmclapi',
  gameDir: 'D://X', appVersion: '1.4.24', autoCheckUpdate: false, seenVersion: '1.4.24',
  railPosition: 'left', firstLaunchThanks: 'done', theme: 'dark', liquidGlass: true,
  advs: ['first_boot', 'theme_bedrock', 'theme_light', 'settings_open', 'adv_open', 'download_ver',
    'launch_game', 'plugin_on', 'saves_page', 'diag_page', 'mp_room', 'upd_swap', 'adv_all']
};
const stub = {
  'config:get': () => Object.assign({}, cfg),
  'config:save': (_e, p) => { Object.assign(cfg, p); return Object.assign({}, cfg); },
  'personalize:get-bg': () => ({ ok: false }),
  'dir:scan': () => ({ ok: true, versions: [
    { id: '1.21.11', folder: '1.21.11', hasJar: true, loader: '' },
    { id: '1.20.1', folder: '1.20.1', hasJar: true, loader: 'Forge 47.2.0' },
    { id: '1.19.4', folder: '1.19.4', hasJar: true, loader: 'Fabric 0.15.0' },
    { id: '1.18.2', folder: '1.18.2', hasJar: true, loader: '' }
  ], broken: [] }),
  'java:detect': () => ({ ok: true, javas: [{ major: 17, path: 'C:/Java/jdk-17/bin/java.exe' }], major: 17 }),
  'manifest:get': () => ({ ok: true, via: 'bmclapi', manifest: REAL }),
  'sys:meminfo': () => ({ ok: true, total: 32, used: 12 }),
  'friends:get': () => ({ ok: true, code: 'XLC-7K2M', friends: [] }),
  'friends:presence': () => ({ ok: true, online: [] }),
  'friends:signal-poll': () => ({ ok: true, items: [] }),
  'mp:status': () => ({ ok: true, installed: false }),
  'update:check': () => ({ ok: true, current: '1.4.24', latest: '1.4.24', hasUpdate: false }),
  'update:cached': () => ({ ok: false }),
  'update:changelog': () => ({ ok: true, current: '1.4.24', entry: null, list: [], unseen: false }),
  'update:seen': () => ({ ok: true }),
  'account:list': () => ({ ok: true, accounts: [{ name: 'Steve', uuid: 'x' }], active: 'Steve' }),
  'saves:list': () => ({ ok: true, saves: [] }),
  'plugin:list': () => ({ ok: true, plugins: [] })
};
for (const ch of Object.keys(stub)) ipcMain.handle(ch, (...a) => stub[ch](...a));

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

app.whenReady().then(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const win = new BrowserWindow({
    show: true, x: -4000, y: 0, width: 1360, height: 860,
    webPreferences: {
      preload: path.join(ROOT, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: false, backgroundThrottling: false
    }
  });
  await win.loadFile(path.join(ROOT, 'src', 'index.html'));
  for (let i = 0; i < 100; i++) {
    if (await win.webContents.executeJavaScript("!document.getElementById('bootMask') || document.getElementById('bootMask').classList.contains('hide')", true)) break;
    await sleep(120);
  }
  await sleep(1200);
  const js = (c) => win.webContents.executeJavaScript(c, true);

  async function shot(name) {
    await sleep(400);
    await js('new Promise(function(r){requestAnimationFrame(function(){requestAnimationFrame(r)})})').catch(() => {});
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(OUT, 'LQ-' + name + '.png'), img.toPNG());
    console.log('shot LQ-' + name + '.png');
  }

  const pages = ['download', 'tools', 'settings', 'home'];
  for (const p of pages) {
    await js(`gotoPage('${p}'); 1;`);
    await shot(p);
  }


  /* ==== 液态玻璃断言 ==== */
  const state = () => js(`(function(){
    var rail=document.getElementById('railNav');
    var vis=Array.prototype.filter.call(rail.querySelectorAll('.rail-btn'), function(b){return getComputedStyle(b).display!=='none';}).map(function(b){return b.dataset.page;});
    return JSON.stringify({ liquid: document.body.classList.contains('liquid'), vis: vis,
      plgInTools: !!document.querySelector('#toolsPlgHost #pluginsList'),
      plgInPlugins: !!document.querySelector('#page-plugins #pluginsList'),
      hasBtn: !!document.getElementById('btnLiquid'),
      bgDisplay: getComputedStyle(document.getElementById('liquidBg')).display });
  })()`);
  console.log('A ' + await state());
  await js("gotoPage('settings'); 1;");
  await sleep(300);
  await js("document.getElementById('btnLiquid').scrollIntoView({block:'center'}); 1;");
  await sleep(400);
  { const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(OUT, 'LQ-liquid-card.png'), img.toPNG()); console.log('shot LQ-liquid-card.png'); }
  await js("document.getElementById('btnLiquid').click(); 1;");
  await sleep(500);
  console.log('B ' + await state());
  await js("document.getElementById('btnLiquid').click(); 1;");
  await sleep(500);
  console.log('C ' + await state());

  app.exit(0);
});
