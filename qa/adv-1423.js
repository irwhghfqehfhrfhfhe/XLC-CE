/* 1.4.23 成就页验收（普通界面 · 深色主题 · 空数据目录）
 *  ① 侧栏新增「成就」按钮，"内置顺序"里排在「诊断」与「导入」之间
 *  ② gotoPage('adv') → #page-adv 显示，13 格成就卡，adv_open 顺手解锁
 *  ③ 未解锁的格子：灰 + 小锁 + ？？？
 *  ④ 除 adv_all 外全部解锁 → adv_all 自动亮，进度 13 / 13
 *  ⑤ 侧栏溢出可滚：#rail 可被压缩、#railNav 是 auto + 细滚动条
 * 用法：LMC_SMOKE_UI_JS=<绝对路径>/qa/adv-1423.js LMC_SMOKE_DATA_DIR=<空目录> electron .
 */
const lines = [];
const ok = (c, n, e) => lines.push((c ? 'PASS ' : 'FAIL ') + n + (e === undefined ? '' : ' · ' + e));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const fails = () => lines.filter(l => l.startsWith('FAIL')).length;
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

try {
  const boot = document.getElementById('bootMask');
  for (let i = 0; i < 80 && boot && !boot.classList.contains('hide'); i++) await sleep(150);
  await sleep(600);

  /* ① 侧栏按钮 */
  const btn = $('#railNav .rail-btn[data-page="adv"]');
  ok(!!btn, '侧栏有「成就」按钮', btn ? btn.title : '没找到');
  if (btn) {
    ok(btn.title === '成就', '按钮 title 是「成就」', btn.title);
    ok(!!btn.querySelector('svg use[href="#i-star"]'), '用的是星形图标', btn.innerHTML.slice(0, 60));
    const order = $$('#railNav .rail-btn').map(b => b.dataset.page);
    const iDiag = order.indexOf('diag'), iAdv = order.indexOf('adv'), iImp = order.indexOf('import');
    ok(iAdv > iDiag && iAdv < iImp, '默认顺序排在「诊断」与「导入」之间', order.join(','));
  }

  /* ② 进成就页 */
  gotoPage('adv');
  await sleep(400);
  ok($('#page-adv').classList.contains('active'), '#page-adv 已激活', $('#page-adv').className);
  const cells = $$('#advGrid .adv-cell');
  ok(cells.length === 13, '成就页 13 格', '实际 ' + cells.length);
  const st1 = window.advState();
  ok(st1.progress.total === 13, 'advState 总数 13', String(st1.progress.total));
  const sumTx = ($('#advSum') || {}).textContent || '';
  ok(/\/\s*13$/.test(sumTx.trim()), '右上角计数以 / 13 结尾', sumTx.trim());
  ok(st1.defs.find(d => d.id === 'adv_open').got === true, '打开成就页解锁 adv_open', '');
  const barW = parseFloat(($('#advBarFill') || {}).style.width || '0');
  ok(barW > 0 && barW <= 100, '进度条有宽度', barW + '%');

  /* ③ 未解锁的样子 */
  const locked = $$('#advGrid .adv-cell:not(.got)');
  ok(locked.length > 0, '还有没解锁的格子', String(locked.length));
  ok(locked.every(c => !!c.querySelector('.adv-lock')), '未解锁格都有小锁', '');
  ok(locked.every(c => c.textContent.indexOf('？？？') >= 0), '未解锁格不剧透（？？？）', '');
  const gotCells = $$('#advGrid .adv-cell.got');
  ok(gotCells.every(c => !!c.querySelector('.adv-cell-ok')), '已解锁格右侧有勾', '');

  /* ④ 收齐 → adv_all */
  const rest = st1.defs.filter(d => !d.got && d.id !== 'adv_all').map(d => d.id);
  for (const id of rest) await window.advUnlock(id);
  await sleep(300);
  const st2 = window.advState();
  ok(st2.progress.got === 13, '全部解锁后 13 / 13', st2.progress.got + ' / ' + st2.progress.total);
  ok(st2.defs.find(d => d.id === 'adv_all').got === true, '「全部收齐」自动解锁，不用自己点', '');
  const cfg = await window.lmc.getConfig().catch(() => null);
  ok(!!cfg && Array.isArray(cfg.advs) && cfg.advs.length === 13 && new Set(cfg.advs).size === 13,
    '配置里 13 条且无重复', cfg ? JSON.stringify(cfg.advs) : 'null');

  /* 重画一次：全部亮起来后不该还有锁 */
  if (typeof window.advPaint === 'function') window.advPaint();
  await sleep(200);
  ok($$('#advGrid .adv-cell.got').length === 13 && $$('#advGrid .adv-lock').length === 0,
    '重画后 13 格全亮、无锁', $$('#advGrid .adv-cell.got').length + ' / 锁 ' + $$('#advGrid .adv-lock').length);
  ok(/全部收齐/.test(($('#advHint') || {}).textContent || ''), '底部提示切到「全部收齐」', ($('#advHint') || {}).textContent || '');

  /* ⑤ 侧栏滚动 */
  const rail = $('#rail'), nav = $('#railNav');
  const cs = getComputedStyle(rail), ns = getComputedStyle(nav);
  ok(cs.minHeight === '0px', '#rail 可被压缩（min-height:0）', cs.minHeight);
  ok(ns.overflowY === 'auto', '#railNav 纵向可滚', ns.overflowY);
  const sbw = nav.offsetWidth - nav.clientWidth;
  ok(sbw === 0 || sbw >= 3, '滚动条是细条（0=未溢出 / >=3px）', '占宽 ' + sbw + 'px');

  const err = window.__qaErr || [];
  ok(err.length === 0, '整个过程无未捕获异常', JSON.stringify(err).slice(0, 120));
} catch (e) {
  ok(false, '脚本异常', (e && e.stack) || String(e));
}

return { ok: fails() === 0, lines, summary: (fails() ? 'FAIL' : 'PASS') + ' · ' + lines.length + ' 项 · 失败 ' + fails() };
