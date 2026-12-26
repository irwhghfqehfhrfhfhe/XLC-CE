/* 电脑版渲染性能测量（真实 929 条清单 + 16 个页面 + 基岩版）
 * 只测量、不改代码 —— 先找出瓶颈再动手。
 * 用法：env -u ELECTRON_RUN_AS_NODE ./node_modules/.bin/electron qa/perf-pc.js
 */
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..');
const MAN = JSON.parse(fs.readFileSync(path.join(ROOT, '..', 'XLC-Mobile', 'qa', 'fixtures', 'manifest.json'), 'utf8'));
const REAL = {
  latest: { release: MAN.latest.release, snapshot: MAN.latest.snapshot },
  versions: MAN.versions.map(v => ({
    id: v.id, type: v.type, url: v.url,
    releaseTime: v.releaseTime, time: v.releaseTime
  }))
};

app.disableHardwareAcceleration();

const cfg = {
  username: 'Steve', mem: 8, memAuto: true, source: 'bmclapi',
  gameDir: 'D://X', appVersion: '1.4.23', autoCheckUpdate: false, seenVersion: '1.4.23',
  railPosition: 'left', firstLaunchThanks: 'done', theme: 'dark',
  advs: ['first_boot', 'theme_bedrock', 'theme_light', 'settings_open', 'adv_open', 'download_ver',
    'launch_game', 'plugin_on', 'saves_page', 'diag_page', 'mp_room', 'upd_swap', 'adv_all']
};
const stub = {
  'config:get': () => Object.assign({}, cfg),
  'config:save': (_e, p) => { Object.assign(cfg, p); return Object.assign({}, cfg); },
  'personalize:get-bg': () => ({ ok: false }),
  'dir:scan': () => ({ ok: true, versions: [], broken: [] }),
  'java:detect': () => ({ ok: true, javas: [], major: 0 }),
  'manifest:get': () => ({ ok: true, via: 'bmclapi', manifest: REAL }),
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
  'saves:list': () => ({ ok: true, saves: [] }),
  'plugin:list': () => ({ ok: true, plugins: [] })
};
for (const ch of Object.keys(stub)) ipcMain.handle(ch, (...a) => stub[ch](...a));

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    show: true, x: -4000, y: 0, width: 1360, height: 860,
    webPreferences: {
      preload: path.join(ROOT, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: false,
      backgroundThrottling: false
    }
  });
  const t0 = Date.now();
  await win.loadFile(path.join(ROOT, 'src', 'index.html'));
  const js = (c) => win.webContents.executeJavaScript(c, true);

  for (let i = 0; i < 100; i++) {
    if (await js("!document.getElementById('bootMask') || document.getElementById('bootMask').classList.contains('hide')")) break;
    await sleep(120);
  }
  await sleep(1500);

  const boot = await js(`JSON.stringify({ loadMs: Math.round(performance.now()), dom: document.querySelectorAll('*').length,
    sheets: document.styleSheets.length,
    pages: document.querySelectorAll('.page').length,
    hiddenPages: Array.from(document.querySelectorAll('.page')).filter(p => !p.classList.contains('active')).length })`);
  console.log('BOOT ' + boot + ' (wall ' + (Date.now() - t0) + 'ms)');

  /* 首次进入下载页（后面所有切换都会快，只有这一次能抓到冷启动开销） */
  let dbg = null;
  try {
    dbg = win.webContents.debugger;
    dbg.attach('1.3');
    await dbg.sendCommand('Profiler.enable');
    await dbg.sendCommand('Profiler.start');
    const cold = JSON.parse(await js(`(function(){ var t0=performance.now(); gotoPage('download'); document.body.offsetHeight; return JSON.stringify({ms:+(performance.now()-t0).toFixed(1)}); })()`));
    const { profile } = await dbg.sendCommand('Profiler.stop');
    const nodes = new Map(profile.nodes.map(n => [n.id, n]));
    const self = new Map();
    for (let i = 0; i < profile.samples.length; i++) {
      const n = nodes.get(profile.samples[i]);
      if (!n) continue;
      const nm = n.callFrame.functionName || '(anonymous)';
      self.set(nm, (self.get(nm) || 0) + (profile.timeDeltas[i] || 0));
    }
    const top = Array.from(self.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10)
      .map(([k, v]) => k + ':' + (v / 1000).toFixed(0) + 'ms');
    console.log('COLD-DL ' + JSON.stringify(cold) + ' ' + JSON.stringify(top));
    await js("gotoPage('home')");
  } catch (e) { console.log('COLD-DL err ' + e); }

  /* 每个页面切一次：同步耗时 + 强制布局后的耗时 */
  const pages = await js(`JSON.stringify(Array.from(document.querySelectorAll('.page')).map(p => p.id.replace('page-','')))`);
  const list = JSON.parse(pages);
  const rows = [];
  for (const p of list) {
    const r = JSON.parse(await js(`(function(){
      var t0 = performance.now();
      try { gotoPage('${p}'); } catch (e) { return JSON.stringify({id:'${p}',err:String(e)}); }
      var t1 = performance.now();
      document.body.offsetHeight;
      var t2 = performance.now();
      return JSON.stringify({ id: '${p}', js: +(t1-t0).toFixed(2), layout: +(t2-t1).toFixed(2) });
    })()`));
    rows.push(r);
    await sleep(60);
  }
  console.log('PAGES ' + JSON.stringify(rows));

  /* 下载页：929 条清单一档的渲染耗时 */
  const dl = await js(`(function(){
    gotoPage('download');
    if (!S.manifest) return JSON.stringify({ err: 'no manifest' });
    var t0 = performance.now();
    renderVersionList();
    document.body.offsetHeight;
    var t1 = performance.now();
    var box = document.getElementById('verList');
    return JSON.stringify({ ms: +(t1-t0).toFixed(2), rows: box.querySelectorAll('.ver-row').length,
      dom: box.querySelectorAll('*').length, children: box.children.length,
      first: box.firstElementChild ? box.firstElementChild.className : '',
      head: box.innerHTML.slice(0, 120), manifest: !!S.manifest,
      dlCat: dlCat, total: S.manifest ? S.manifest.versions.length : -1 });
  })()`);
  console.log('DL ' + dl);

  /* 搜索 5 次：看是否每次都重渲 */
  const dlSearch = await js(`(function(){
    var q = document.getElementById('verSearch');
    var t0 = performance.now();
    ['1','1.','1.1','1.16','1.16.5'].forEach(function(v){ q.value=v; q.dispatchEvent(new Event('input')); });
    document.body.offsetHeight;
    var t1 = performance.now();
    return JSON.stringify({ ms: +(t1-t0).toFixed(2), rows: document.querySelectorAll('#verList .ver-row').length });
  })()`);
  console.log('DLSEARCH ' + dlSearch);

  /* 长列表滚动：60 帧的平均/最差帧间隔（下载页 400 行） */
  const roll = await js(`(async function(){
    gotoPage('download');
    await new Promise(function(r){ setTimeout(r, 250); });
    var el = document.getElementById('verList');
    if (!el) return JSON.stringify({ err: 'no verList' });
    var frames = [], last = performance.now(), i = 0;
    await new Promise(function(res){
      function step(t){
        frames.push(t - last); last = t;
        el.scrollTop += 60;
        if (++i < 60) requestAnimationFrame(step); else res();
      }
      requestAnimationFrame(step);
    });
    frames.shift();
    var avg = frames.reduce(function(a,b){ return a+b; }, 0) / frames.length;
    return JSON.stringify({ avg: +avg.toFixed(1), worst: +Math.max.apply(null, frames).toFixed(1),
      rows: el.querySelectorAll('.ver-row').length, scrollH: el.scrollHeight, clientH: el.clientHeight });
  })()`);
  console.log('ROLL ' + roll);

  /* 基岩版：启动耗时 + 1 秒内的帧数 */
  const bd = await js(`(async function(){
    try {
    await window.ensureBedrockScript();
    var t0 = performance.now();
    window.bdBoot();
    await new Promise(function(r){ setTimeout(r, 50); });
    var bootMs = performance.now() - t0;
    var frames = 0, last = performance.now(), worst = 0;
    await new Promise(function(res){
      function step(t){
        frames++;
        var d = t - last; last = t;
        if (d > worst) worst = d;
        if (t - t0 < 1500) requestAnimationFrame(step); else res();
      }
      requestAnimationFrame(step);
    });
    return JSON.stringify({ bootMs: +bootMs.toFixed(1), frames: frames, worstFrameMs: +worst.toFixed(1),
      strips: document.querySelectorAll('.bd-pano-strip').length, canvas: !!document.querySelector('#bdSkin canvas') });
    } catch (e) { return JSON.stringify({ err: String(e) }); }
  })()`);
  console.log('BEDROCK ' + bd);

  app.exit(0);
});
