'use strict';
/* ============================================================================
 * 小C ↔ XLC CE 启动器 · 本机桥（1.5.0）
 *
 * 小C 是独立程序，不挂在启动器里 —— 但它要能替你启动 / 下载游戏。
 * 做法：启动器起来后在本机开一个只有 127.0.0.1 能连的 HTTP 服务（随机端口 + 随机令牌），
 * 把 {port, token} 写到 %APPDATA%\XiaoC\bridge-xlcce.json；小C 读这个文件再调用。
 *
 * 安全边界：
 *   - 只绑 127.0.0.1，不对外网开放；
 *   - 每次启动都换令牌，文件权限按当前用户；启动器一退出就删掉文件；
 *   - 全部接口只做「启动 / 安装 / 停止 / 查状态 / 切页面」，没有任何文件读写和设置修改，
 *     开不了任意的口子；小C 那边的每一次调用仍然要用户点「允许」。
 * ========================================================================== */
const http = require('http');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');

let SRV = null;
let CTX = null;
let INFO = null;
let TOKEN = '';

function bridgeDir() {
  const appData = process.env.APPDATA || path.join(process.env.USERPROFILE || '.', 'AppData', 'Roaming');
  return path.join(appData, 'XiaoC');
}
function bridgeFile() { return path.join(bridgeDir(), 'bridge-xlcce.json'); }

function writeInfo() {
  try {
    fs.mkdirSync(bridgeDir(), { recursive: true });
    const body = {
      app: 'xlc-ce',
      version: CTX.APP_VERSION,
      port: INFO.port,
      token: TOKEN,
      pid: process.pid,
      startedAt: new Date().toISOString(),
      gameDir: CTX.getConfig().gameDir
    };
    const tmp = bridgeFile() + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(body, null, 2), 'utf8');
    fs.renameSync(tmp, bridgeFile());
    CTX.logLine('[小C桥] 已就绪 · 127.0.0.1:' + INFO.port);
  } catch (e) {
    CTX.logLine('[小C桥] 写桥文件失败: ' + ((e && e.message) || e));
  }
}
function removeInfo() {
  try { fs.unlinkSync(bridgeFile()); } catch (_) {}
}

function installedVersions() {
  const out = [];
  try {
    const dir = path.join(CTX.getConfig().gameDir, 'versions');
    for (const n of fs.readdirSync(dir)) {
      try { if (fs.existsSync(path.join(dir, n, n + '.json'))) out.push(n); } catch (_) {}
    }
  } catch (_) {}
  return out.sort();
}
function status() {
  const c = CTX.getConfig();
  const list = installedVersions();
  const cur = (c.lastVersion && list.includes(c.lastVersion)) ? c.lastVersion
    : (c.defaultVersion && list.includes(c.defaultVersion)) ? c.defaultVersion : (list[0] || '');
  return {
    ok: true,
    running: !!CTX.isLaunching(),
    current: cur,
    installed: list,
    mem: c.mem || null,
    source: c.source,
    java: c.javaPath || '',
    username: c.username || 'Steve',
    gameDir: c.gameDir,
    version: CTX.APP_VERSION
  };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let n = 0;
    const chunks = [];
    req.on('data', (d) => {
      n += d.length;
      if (n > 64 * 1024) { reject(new Error('body too large')); req.destroy(); return; }
      chunks.push(d);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch (e) { resolve({ __bad: raw }); }
    });
    req.on('error', reject);
  });
}

async function handle(req, res, body) {
  const u = new URL(req.url, 'http://127.0.0.1');
  const p = u.pathname.replace(/\/+$/, '') || '/';
  const json = (code, obj) => {
    const s = JSON.stringify(obj);
    res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(s) });
    res.end(s);
  };
  if (p === '/ping') return json(200, { ok: true, app: 'xlc-ce', version: CTX.APP_VERSION });

  if (p === '/status') return json(200, status());

  if (p === '/launch') {
    const list = installedVersions();
    if (!list.length) return json(200, { ok: false, error: '启动器里还没有已安装的版本' });
    let want = String((body && body.version) || '').trim();
    let hit = want ? (list.find((v) => v === want) || list.find((v) => v.toLowerCase() === want.toLowerCase())) : null;
    if (!hit && want) hit = list.find((v) => v.toLowerCase().includes(want.toLowerCase()));
    if (!hit) hit = status().current;
    if (!hit) return json(200, { ok: false, error: '没找到这个实例：' + want });
    const r = CTX.launchGame(hit);
    CTX.logLine('[小C桥] 请求启动 ' + hit + ' → ' + JSON.stringify(r));
    return json(200, Object.assign({ ok: !!(r && r.started !== false), version: hit }, r || {}));
  }

  if (p === '/install') {
    const v = String((body && body.version) || '').trim();
    let loader = String((body && body.loader) || 'vanilla').toLowerCase();
    if (!/^(vanilla|fabric|forge|neoforge|quilt|optifine)$/.test(loader)) loader = 'vanilla';
    if (!/^\d+\.\d+(\.\d+)?([-.][a-z0-9]+)?$/i.test(v)) return json(200, { ok: false, error: '版本号不合法' });
    try { await CTX.findInManifest(v); }
    catch (e) { return json(200, { ok: false, error: '官方清单里没有 ' + v }); }
    const r = CTX.installGame({ id: v, loader });
    CTX.logLine('[小C桥] 请求安装 ' + v + ' · ' + loader + ' → ' + JSON.stringify(r));
    return json(200, Object.assign({ ok: !!(r && r.started !== false), version: v, loader }, r || {}));
  }

  if (p === '/stop') {
    const r = CTX.stopGame();
    return json(200, Object.assign({ ok: !!(r && r.ok !== false) }, r || {}));
  }

  if (p === '/page') {
    const PAGES = ['home', 'download', 'instances', 'tools', 'plugins', 'account', 'friends', 'mp', 'diag', 'import', 'settings'];
    const pg = String((body && body.page) || '');
    if (!PAGES.includes(pg)) return json(200, { ok: false, error: '没有这个页面' });
    CTX.showLauncherWindow();
    try { CTX.send('xiaoc:goto', pg); } catch (_) {}
    return json(200, { ok: true, page: pg });
  }

  return json(404, { ok: false, error: 'unknown endpoint' });
}

function init(ctx) {
  CTX = ctx;
  if (SRV) return INFO;
  TOKEN = crypto.randomBytes(24).toString('hex');
  SRV = http.createServer((req, res) => {
    const auth = String(req.headers.authorization || '');
    if (auth !== 'Bearer ' + TOKEN) {
      res.writeHead(401, { 'content-type': 'application/json' });
      res.end('{"ok":false,"error":"unauthorized"}');
      return;
    }
    /* 只接受本机来源 */
    const ra = String((req.socket && req.socket.remoteAddress) || '');
    if (ra && !/^(127\.|::1$|::ffff:127\.)/.test(ra)) {
      res.writeHead(403); res.end('{"ok":false}'); return;
    }
    readBody(req).then((body) => handle(req, res, body))
      .catch((e) => { try { res.writeHead(500); res.end(JSON.stringify({ ok: false, error: e.message })); } catch (_) {} });
  });
  SRV.on('error', (e) => ctx.logLine('[小C桥] 服务异常: ' + ((e && e.message) || e)));
  SRV.listen(0, '127.0.0.1', () => {
    INFO = { port: SRV.address().port };
    writeInfo();
  });
  return INFO;
}
function stop() {
  removeInfo();
  try { if (SRV) SRV.close(); } catch (_) {}
  SRV = null;
}

module.exports = { init, stop, bridgeFile };
