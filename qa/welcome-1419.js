/* 1.4.19 首次启动的欢迎提示（全新数据目录）：
 *   ① 顶部弹出「感谢你的下载，上帝」，带「首次启动」标签、按钮「开始」
 *   ② 配置里 firstLaunchThanks 是 pending（主进程在配置文件原本不存在时写入）
 *   ③ 新装用户不弹「本版更新公告」（没有 #btnClOk）
 *   ④ 点「开始」后：提示关闭、配置改成 done、接着进入「还没有玩家账户」引导
 * 用法：LMC_SMOKE_UI_JS=<绝对路径>/qa/welcome-1419.js LMC_SMOKE_DATA_DIR=<空的临时目录> electron .
 */
const lines = [];
const ok = (c, n, e) => lines.push((c ? 'PASS ' : 'FAIL ') + n + (e === undefined ? '' : ' · ' + e));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const fails = () => lines.filter(l => l.startsWith('FAIL')).length;

const $ = (s) => document.querySelector(s);
const maskOn = () => { const m = $('#modalMask'); return !!m && m.style.display !== 'none' && !m.classList.contains('closing'); };
const boxText = () => { const b = $('#modalBox'); return b ? b.textContent.replace(/\s+/g, ' ').trim() : ''; };

async function waitFor(fn, ms, step) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (fn()) return true; await sleep(step || 150); }
  return false;
}

try {
  const boot = document.getElementById('bootMask');
  for (let i = 0; i < 80 && boot && !boot.classList.contains('hide'); i++) await sleep(200);

  /* ---------- ① 欢迎提示真的弹出来了 ---------- */
  const shown = await waitFor(() => maskOn() && /感谢你的下载/.test(boxText()), 9000);
  ok(shown, '首次启动弹出了感谢提示', showedSummary());
  function showedSummary() { return maskOn() ? boxText().slice(0, 60) : '没有弹窗'; }

  const tx = boxText();
  ok(/感谢你的下载，上帝/.test(tx), '标题原样是「感谢你的下载，上帝」', tx.slice(0, 40));
  ok(/首次启动/.test(tx), '带「首次启动」标签');
  ok(/XLC CE Launcher 1\.4\.19/.test(tx), '副标题显示版本号 1.4.19', (tx.match(/XLC CE Launcher [\d.]+/) || [''])[0]);
  const btnOk = $('#btnThanksOk');
  ok(!!btnOk && btnOk.textContent.trim() === '开始', '按钮是「开始」', btnOk ? btnOk.textContent.trim() : '无');

  /* ---------- ② 配置标记 ---------- */
  const cfg = await window.lmc.getConfig().catch(() => null);
  ok(cfg && cfg.firstLaunchThanks === 'pending', '配置里 firstLaunchThanks=pending', cfg ? String(cfg.firstLaunchThanks) : 'null');

  /* ---------- ③ 新装不弹更新公告 ---------- */
  ok(!$('#btnClOk'), '新装跳过了「本版更新公告」', $('#btnClOk') ? '却被弹了' : '');

  /* ---------- ④ 点「开始」→ 关闭、写成 done、进账户引导 ---------- */
  if (btnOk) btnOk.click();
  const closed = await waitFor(() => !maskOn() || !/感谢你的下载/.test(boxText()), 4000);
  ok(closed, '点「开始」后提示关闭', maskOn() ? boxText().slice(0, 40) : '已关');
  await sleep(900);
  const cfg2 = await window.lmc.getConfig().catch(() => null);
  ok(cfg2 && cfg2.firstLaunchThanks === 'done', '配置改成 firstLaunchThanks=done', cfg2 ? String(cfg2.firstLaunchThanks) : 'null');

  const accShown = await waitFor(() => maskOn() && /还没有玩家账户/.test(boxText()), 6000);
  ok(accShown, '道谢之后接着进入账户引导', maskOn() ? boxText().slice(0, 40) : '没出现');
  const accOk = $('#btnAccGuideOk');
  if (accOk) accOk.click(); else ok(false, '账户引导上有「知道了」按钮');
  await sleep(600);

  const err = window.__qaErr || [];
  ok(err.length === 0, '整个过程无未捕获异常', JSON.stringify(err).slice(0, 120));
} catch (e) {
  ok(false, '脚本异常', (e && e.message) || String(e));
}

return { ok: fails() === 0, lines, summary: (fails() ? 'FAIL' : 'PASS') + ' · ' + lines.length + ' 项 · 失败 ' + fails() };
