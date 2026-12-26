/* 1.4.19 第二次启动（沿用第一次的数据目录）：
 *   ① 不再弹「感谢你的下载，上帝」
 *   ② 配置里 firstLaunchThanks 还是 done
 *   ③ 也不会补弹「本版更新公告」（第一次已经把公告标成已读）
 * 用法：LMC_SMOKE_UI_JS=<绝对路径>/qa/welcome-1419b.js LMC_SMOKE_DATA_DIR=<上一次用过的同一目录> electron .
 */
const lines = [];
const ok = (c, n, e) => lines.push((c ? 'PASS ' : 'FAIL ') + n + (e === undefined ? '' : ' · ' + e));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const fails = () => lines.filter(l => l.startsWith('FAIL')).length;
const $ = (s) => document.querySelector(s);
const boxText = () => { const b = $('#modalBox'); return b ? b.textContent.replace(/\s+/g, ' ').trim() : ''; };

try {
  const boot = document.getElementById('bootMask');
  for (let i = 0; i < 80 && boot && !boot.classList.contains('hide'); i++) await sleep(200);
  await sleep(3500);   /* 启动引导链在 700ms 后才跑，多等一会儿确保不是「还没弹」 */

  ok(!/感谢你的下载/.test(boxText()), '第二次启动不再弹感谢提示', boxText().slice(0, 50));
  ok(!$('#btnClOk'), '也不再补弹「本版更新公告」');
  const cfg = await window.lmc.getConfig().catch(() => null);
  ok(cfg && cfg.firstLaunchThanks === 'done', 'firstLaunchThanks 保持 done', cfg ? String(cfg.firstLaunchThanks) : 'null');

  const accOk = $('#btnAccGuideOk');           /* 没建账户 → 账户引导照常出现，点掉 */
  ok(!!accOk, '账户引导照常出现（与感谢提示无关）', accOk ? '有' : boxText().slice(0, 40));
  if (accOk) { accOk.click(); await sleep(400); }

  const err = window.__qaErr || [];
  ok(err.length === 0, '整个过程无未捕获异常', JSON.stringify(err).slice(0, 120));
} catch (e) {
  ok(false, '脚本异常', (e && e.message) || String(e));
}

return { ok: fails() === 0, lines, summary: (fails() ? 'FAIL' : 'PASS') + ' · ' + lines.length + ' 项 · 失败 ' + fails() };
