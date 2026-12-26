/* 1.4.19 老用户升级（数据目录里已有配置文件，但没有 firstLaunchThanks 字段）：
 *   ① 不弹「感谢你的下载，上帝」
 *   ② 配置默认视作 done
 *   （「本版更新公告」照旧会弹，这里只确认欢迎提示没冒出来）
 * 用法：LMC_SMOKE_UI_JS=<绝对路径>/qa/welcome-1419c.js LMC_SMOKE_DATA_DIR=<已有 lmc.config.json 的目录> electron .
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
  await sleep(3200);

  /* 公告正文里也会出现「感谢你的下载，上帝」这几个字（就是介绍这个功能），
     所以只认标题与那颗专属按钮，不要拿全文去匹配 */
  const h3 = $('#modalBox h3') ? $('#modalBox h3').textContent.trim() : '';
  ok(h3 !== '感谢你的下载，上帝' && !$('#btnThanksOk'), '老用户升级不弹感谢提示', h3 || boxText().slice(0, 40));
  const cfg = await window.lmc.getConfig().catch(() => null);
  ok(cfg && cfg.firstLaunchThanks === 'done', '配置读出来是 done', cfg ? String(cfg.firstLaunchThanks) : 'null');
  /* 公告是老用户的正常行为：出现就点掉，避免残留 */
  const clOk = $('#btnClOk');
  if (clOk) { clOk.click(); await sleep(400); }
  const err = window.__qaErr || [];
  ok(err.length === 0, '整个过程无未捕获异常', JSON.stringify(err).slice(0, 120));
} catch (e) {
  ok(false, '脚本异常', (e && e.message) || String(e));
}

return { ok: fails() === 0, lines, summary: (fails() ? 'FAIL' : 'PASS') + ' · ' + lines.length + ' 项 · 失败 ' + fails() };
