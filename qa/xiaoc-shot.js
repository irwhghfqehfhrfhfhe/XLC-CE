'use strict';
/* 小C 界面截图（开发自测）：不经过 main.js，直接把 assistant-core 拉起来，
 * 在真实窗口里点浮标 → 打开面板 → 塞几条假消息 → 逐张 capturePage 落盘。
 * 跑法：env -u ELECTRON_RUN_AS_NODE ./node_modules/.bin/electron qa/xiaoc-shot.js
 * 日志：qa/out/xiaoc-shot.log（Windows 下主进程 stdout 常拿不到，一律落盘）
 */
const { app, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(__dirname, 'out');
const DATA = path.join(os.tmpdir(), 'xiaoc-shot-' + process.pid);
const LOG = path.join(OUT, 'xiaoc-shot.log');

function LOGF(m) {
  try { fs.mkdirSync(OUT, { recursive: true }); fs.appendFileSync(LOG, String(m) + '\n'); } catch (_) {}
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function shot(w, name) {
  try {
    const img = await w.webContents.capturePage();
    fs.mkdirSync(OUT, { recursive: true });
    const f = path.join(OUT, name + '.png');
    fs.writeFileSync(f, img.toPNG());
    LOGF('[SHOT] ' + f + ' ' + JSON.stringify(img.getSize()));
    return true;
  } catch (e) { LOGF('[SHOT-FAIL] ' + name + ' ' + ((e && e.message) || e)); return false; }
}

app.commandLine.appendSwitch('force-device-scale-factor', '1');
app.disableHardwareAcceleration();
process.on('uncaughtException', (e) => LOGF('[UNCAUGHT] ' + ((e && e.stack) || e)));

app.whenReady().then(async () => {
  try {
    fs.mkdirSync(DATA, { recursive: true });
    const core = require(path.join(ROOT, 'assistant-core.js'));
    core.init({
      ROOT,
      DATA_DIR: DATA,
      APP_VERSION: '1.5.0',
      getConfig: () => ({
        gameDir: 'C:/Users/Administrator/AppData/Roaming/.minecraft',
        mem: 8192, source: 'bmclapi', username: 'Steve',
        accounts: [{ name: 'Steve' }], javaPath: 'C:/Java/jdk-21/bin/javaw.exe'
      }),
      logLine: (s) => LOGF('[core] ' + s),
      send: () => {}, toast: () => {}, showLauncherWindow: () => {},
      isLaunching: () => false,
      launchGame: async () => ({ started: true }),
      installGame: async () => ({ started: true }),
      stopGame: async () => ({ ok: true }),
      findInManifest: async () => ({ id: '1.21.4' })
    });
    LOGF('[BOOT] core.init done');

    const w = core.getWin();
    if (!w) { LOGF('[FAIL] 窗口没建起来'); return app.exit(2); }
    const wa = screen.getPrimaryDisplay().workArea;
    w.setPosition(Math.round(wa.x + wa.width - 440), Math.round(wa.y + 80));
    await wait(1500);

    await shot(w, '1-orb-marquee');

    await w.webContents.executeJavaScript('openPanel()', true);
    await wait(1200);
    await shot(w, '2-panel');

    await w.webContents.executeJavaScript(
      "addUser('帮我启动 1.21.4');" +
      "addNote('好，我来启动 **1.21.4**。会先备份存档，然后把启动器收进托盘。');" +
      "toolCard('c1','launch_game','启动游戏','实例：1.21.4','running');", true);
    await wait(500);
    await shot(w, '3-chat');

    await w.webContents.executeJavaScript(
      "addApproval({id:'c2', name:'install_game', title:'下载并安装游戏', risk:'中'," +
      " detail:'1.21.4 · fabric', desc:'会联网下载约 480 MB 的文件'});", true);
    await wait(600);
    await shot(w, '4-approval');

    await w.webContents.executeJavaScript('openSheet()', true);
    await wait(600);
    await shot(w, '5-sheet-model');

    await w.webContents.executeJavaScript("document.querySelector('[data-tab=\"local\"]').click()", true);
    await wait(500);
    await shot(w, '6-sheet-local');

    await w.webContents.executeJavaScript("document.querySelector('[data-tab=\"voice\"]').click()", true);
    await wait(300);
    await shot(w, '7-sheet-voice');

    await w.webContents.executeJavaScript("document.querySelector('[data-tab=\"perm\"]').click()", true);
    await wait(300);
    await shot(w, '8-sheet-perm');

    await w.webContents.executeJavaScript('closeSheet()', true);
    await wait(300);

    await w.webContents.executeJavaScript('save({style:"island"})', true);
    await wait(700);
    await w.webContents.executeJavaScript('closePanel()', true);
    await wait(900);
    await shot(w, '9-island');

    await w.webContents.executeJavaScript('save({style:"marquee", realtime:false})', true);
    await wait(400);
    await w.webContents.executeJavaScript('document.body.classList.add("no-rt"); openPanel()', true);
    await wait(1000);
    await shot(w, '10-panel-noblur');

    LOGF('[XIAOC-SHOT] DONE');
    app.exit(0);
  } catch (e) {
    LOGF('[FAIL] ' + ((e && e.stack) || e));
    app.exit(3);
  }
});
