/* 1.4.22 进度系统验收（第一次启动 · 深色主题）
 *  ① 启动完成后自动弹「初次见面」
 *  ② 打开设置 → 弹「想去哪就去哪」
 *  ③ advUnlock 其它条目 → 各自弹一次，重复调用不再弹
 *  ④ 解锁写进配置 advs，advState() 进度对得上
 * 注意：进度牌是排队播放的（一块 4.2s），所以每一步都要等上一块消失再触发下一条，
 *       否则新牌只是入队，DOM 上看不到 —— 这不是缺陷，是故意防叠屏。
 * 用法：LMC_SMOKE_UI_JS=<绝对路径>/qa/adv-1422.js LMC_SMOKE_DATA_DIR=<空目录> electron .
 */
const lines = [];
const ok = (c, n, e) => lines.push((c ? 'PASS ' : 'FAIL ') + n + (e === undefined ? '' : ' · ' + e));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const fails = () => lines.filter(l => l.startsWith('FAIL')).length;

function advCards() { return Array.from(document.querySelectorAll('#advStack .adv-toast')); }
function lastAdv() { const a = advCards(); return a.length ? a[a.length - 1] : null; }
async function waitAdv(name, ms) {
  for (let i = 0; i < (ms || 5000) / 120; i++) {
    const c = lastAdv();
    if (c && c.textContent.indexOf(name) >= 0) return c;
    await sleep(120);
  }
  return null;
}
/* 等所有进度牌退场（含淡出动画），下一块才能进来 */
async function waitClear(ms) {
  for (let i = 0; i < (ms || 9000) / 150; i++) {
    if (!advCards().length) { await sleep(120); return true; }
    await sleep(150);
  }
  return advCards().length === 0;
}

try {
  const boot = document.getElementById('bootMask');
  for (let i = 0; i < 80 && boot && !boot.classList.contains('hide'); i++) await sleep(150);

  /* ① 初次见面 */
  const c1 = await waitAdv('初次见面', 7000);
  ok(!!c1, '启动后自动弹「初次见面」', c1 ? 'ok' : '没等到');
  if (c1) {
    ok(/达成进度！/.test(c1.textContent), '上行小字是「达成进度！」', c1.textContent.trim().slice(0, 40));
    ok(!!c1.querySelector('.adv-ic svg'), '左侧有像素图标', 'svg 数 ' + c1.querySelectorAll('svg').length);
    const r = c1.getBoundingClientRect();
    ok(r.width > 200 && r.height > 30, '牌面有实际尺寸', Math.round(r.width) + '×' + Math.round(r.height));
    ok(r.right <= innerWidth + 1 && r.top >= 0, '整块在窗口内（右上角）',
      'right ' + Math.round(r.right) + ' / top ' + Math.round(r.top) + ' / 窗口宽 ' + innerWidth);
    /* 跟右上角窗口按钮 / 社交按钮错开：牌面顶边在 40px 以下 */
    ok(r.top >= 40, '不压窗口按钮 / 社交按钮', 'top ' + Math.round(r.top));
  }

  let cfg = await window.lmc.getConfig().catch(() => null);
  ok(!!cfg && Array.isArray(cfg.advs) && cfg.advs.indexOf('first_boot') >= 0,
    'first_boot 已写进配置', cfg ? JSON.stringify(cfg.advs) : 'null');
  ok(!!cfg && cfg.advs.indexOf('download_ver') < 0, '空游戏目录 → 没有静默补发 download_ver',
    cfg ? JSON.stringify(cfg.advs) : 'null');

  await waitClear();

  /* ② 打开设置（走真实入口） */
  gotoPage('settings');
  const c2 = await waitAdv('想去哪就去哪', 4000);
  ok(!!c2, '打开设置解锁「想去哪就去哪」', c2 ? 'ok' : '没等到');
  await waitClear();

  /* ③ 其它条目：直接走同一个解锁入口 */
  const r3 = await window.advUnlock('theme_bedrock');
  const c3 = await waitAdv('换了个世界', 4000);
  ok(r3 === true && !!c3, '解锁「换了个世界」并弹出', 'ret=' + r3 + ' card=' + !!c3);
  await waitClear();

  const r4 = await window.advUnlock('download_ver');
  const c4 = await waitAdv('取件成功', 4000);
  ok(r4 === true && !!c4, '解锁「取件成功」并弹出', 'ret=' + r4 + ' card=' + !!c4);
  await waitClear();

  const r5 = await window.advUnlock('launch_game');
  const c5 = await waitAdv('进入世界', 4000);
  ok(r5 === true && !!c5, '解锁「进入世界」并弹出', 'ret=' + r5);
  await waitClear();

  /* ④ 重复解锁：必须 return false 且不再多弹 */
  const again = await window.advUnlock('launch_game');
  await sleep(500);
  ok(again === false, '重复解锁返回 false（不会重复弹）', 'ret=' + again);
  ok(advCards().length === 0, '重复触发没有再多出一块牌', '当前 ' + advCards().length + ' 块');

  cfg = await window.lmc.getConfig().catch(() => null);
  const st = window.advState();
  /* 1.4.23：条目扩到 13 条，这里只解锁了 5 条 —— 总数跟着变，已解锁数不变 */
  ok(st.progress.got === 5 && st.progress.total === 13, 'advState 进度 5 / 13',
    st.progress.got + ' / ' + st.progress.total);
  ok(!!cfg && cfg.advs.length === 5 && new Set(cfg.advs).size === 5, '配置里 5 条且无重复',
    cfg ? JSON.stringify(cfg.advs) : 'null');
  ok(st.defs.filter((d) => d.got).length === 5, 'advState 里正好 5 条已解锁',
    st.defs.map((d) => (d.got ? '1' : '0')).join(''));

  const err = window.__qaErr || [];
  ok(err.length === 0, '整个过程无未捕获异常', JSON.stringify(err).slice(0, 120));
} catch (e) {
  ok(false, '脚本异常', (e && e.message) || String(e));
}

return { ok: fails() === 0, lines, summary: (fails() ? 'FAIL' : 'PASS') + ' · ' + lines.length + ' 项 · 失败 ' + fails() };
