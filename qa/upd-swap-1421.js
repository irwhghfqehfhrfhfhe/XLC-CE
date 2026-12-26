/* 1.4.21 「立即重启并更新」实测（必须跑在隔离副本里，会真的覆盖当前 exe 并重新拉起）。
 *   前置：把 dist/win-unpacked 复制到临时目录，用 PORTABLE_EXECUTABLE_FILE 指向副本里的 exe 运行本脚本。
 *   流程：真实下载便携版包 → 点「立即重启并更新」→ 主进程生成批处理 → 本进程退出后覆盖 exe 并启动新版本。
 *   断言（脚本这侧）：下载成 done、按钮存在、点完之后确实排上了替换（回显 toast）。
 *   覆盖结果由外部 shell 等进程退出后核对文件大小。
 * 用法：把 dist/win-unpacked 复制到临时目录 → PORTABLE_EXECUTABLE_FILE 指向副本里的 exe → 跑本脚本；
 *      脚本一返回进程就退出，批处理随后覆盖 exe（外部再核一次文件大小）
 */
const lines = [];
const ok = (c, n, e) => lines.push((c ? 'PASS ' : 'FAIL ') + n + (e === undefined ? '' : ' · ' + e));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const fails = () => lines.filter(l => l.startsWith('FAIL')).length;
const $ = (s) => document.querySelector(s);

const INFO = {
  ok: true, current: '1.4.21', latest: '1.4.21', hasUpdate: true,
  notes: '验收用：原地替换。',
  highlights: ['替换并重启'],
  downloads: [
    { name: 'XLC-CE-Launcher-1.4.18-portable.exe', url: 'https://xlc-ce-launcher.app.workbuddy.host/downloads/XLC-CE-Launcher-1.4.18-portable.exe?sharecode=FTJRRJTHES', kind: 'portable', size: '72 MB', sha256: '' }
  ]
};

try {
  const boot = document.getElementById('bootMask');
  for (let i = 0; i < 80 && boot && !boot.classList.contains('hide'); i++) await sleep(150);
  await sleep(400);
  await window.ensureBedrockScript();
  await sleep(200);
  if (!document.body.classList.contains('bedrock-mode')) window.bdBoot();
  await sleep(400);

  const cfg = await window.lmc.getConfig();
  ok(cfg && cfg.portableMode === true, '本进程被识别为便携版（能原地替换）', String(cfg && cfg.portableMode));

  window.BEDROCK.upd.set(INFO);
  window.BEDROCK.upd.openSheet();
  await sleep(400);
  const go = $('.bd-sheet.bd-mc [data-act="updnow"]');
  if (go) go.click();
  await sleep(500);

  let done = null;
  for (let i = 0; i < 240; i++) {
    await sleep(1000);
    const st = window.BEDROCK.upd.state();
    if (!st || !st.dl) continue;
    if (st.dl.phase === 'done' || (st.dl.phase === 'error' && !st.running)) { done = st; break; }
  }
  ok(done && done.dl && done.dl.phase === 'done', '下载到完成', done && done.dl ? done.dl.phase : '超时');

  const swap = $('#bdUpdDl [data-act="updswap"]');
  ok(!!swap, '有「立即重启并更新」按钮');
  if (swap) {
    swap.click();
    /* 主进程要先算一遍 75MB 的 sha256 再排替换，几秒钟；这里轮询等提示出现 */
    let txt = '';
    for (let i = 0; i < 40; i++) {
      await sleep(500);
      txt = Array.from(document.querySelectorAll('#toasts .toast, .toast'))
        .map(e => e.textContent || '').join(' ');
      if (/即将关闭启动器/.test(txt)) break;
    }
    ok(/即将关闭启动器/.test(txt), '点完之后进入了「覆盖并重启」流程', txt.trim().slice(0, 60) || '没读到提示');
  }

  const err = window.__qaErr || [];
  ok(err.length === 0, '全程无未捕获异常', JSON.stringify(err).slice(0, 120));
} catch (e) {
  ok(false, '脚本异常', (e && e.message) || String(e));
}

/* 立刻返回：本进程一退出，批处理就会覆盖 exe 并拉起新版本 —— 这一步正是要验的 */
return { ok: fails() === 0, lines, summary: (fails() ? 'FAIL' : 'PASS') + ' · ' + lines.length + ' 项 · 失败 ' + fails() };
