/* 1.4.23 基岩版成就入口验收
 *  ① 左下角实例角标上方有「成就 N / 13」，计数来自同一份 advs
 *  ② 点开是满屏石块面板，13 格，跟普通成就页同一份记录
 *  ③ 关闭回主菜单；基岩版下 gotoPage('adv') 折成「主菜单 + 弹层」，不掉回深色普通页
 * 用法：LMC_SMOKE_UI_JS=<绝对路径>/qa/adv-1423b.js LMC_SMOKE_DATA_DIR=<空目录> electron .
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
  await sleep(500);

  /* 切到基岩版（走真实入口：设置 → 实验性功能） */
  gotoPage('settings');
  await sleep(500);
  const sw = document.getElementById('btnBedrockTheme');
  ok(!!sw, '设置里有基岩版开关', sw ? 'ok' : '没找到');
  if (sw) { sw.click(); }
  for (let i = 0; i < 40 && !document.body.classList.contains('bedrock-mode'); i++) await sleep(150);
  await sleep(1200);
  ok(document.body.classList.contains('bedrock-mode'), '已切到基岩版', '');
  ok(!!window.BEDROCK, '基岩版脚本已加载', '');

  /* ① 左下角按钮 */
  const ab = $('#bdAdv');
  ok(!!ab, '左下角有「成就」按钮', ab ? 'ok' : '没找到');
  const bl = $('#bdBl');
  ok(!!bl && !!bl.querySelector('#bdAdv') && !!bl.querySelector('#bdInst') &&
    bl.children[0] === ab, '按钮在 #bdBl 里、排在实例角标之前', bl ? Array.from(bl.children).map(x => x.id).join(',') : '');
  const n0 = ($('#bdAdvN') || {}).textContent || '';
  ok(/^\d+\s*\/\s*13$/.test(n0.trim()), '计数显示 N / 13', n0.trim());
  ok(!!ab.querySelector('svg use[href="#i-star"]'), '按钮用星形图标', '');
  const r = ab.getBoundingClientRect();
  ok(r.width > 60 && r.height >= 26 && r.top > innerHeight / 2 && r.left < innerWidth / 3,
    '按钮真的在左下角', Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width) + '×' + Math.round(r.height));

  /* ② 点开面板 */
  ab.click();
  await sleep(500);
  const root = $('#bdRoot'), sheet = $('#bdSheet');
  ok(root.classList.contains('on'), '弹层已打开', root.className);
  ok(document.body.classList.contains('bd-veil'), '主菜单被隐去（bd-veil）', '');
  ok(sheet.className.indexOf('bd-set') >= 0, '用的是满屏面板骨架（bd-set）', sheet.className);
  const cells = $$('#bdSheet .bd-adv-cell');
  ok(cells.length === 13, '面板里 13 格', '实际 ' + cells.length);
  const st = window.advState();
  ok(st.defs.find(d => d.id === 'adv_open').got === true, '打开基岩版成就面板也解锁 adv_open', '');
  const cnt = $$('#bdSheet .bd-adv-cell.got').length;
  ok(cnt === st.progress.got, '已解锁格数跟进度一致', cnt + ' vs ' + st.progress.got);
  ok($$('#bdSheet .bd-adv-lk').length === 13 - cnt, '未解锁的都有 ? 遮罩', '');
  const bdSum = $('.bd-adv-sum span');
  ok(!!bdSum && bdSum.textContent.indexOf(String(st.progress.total)) >= 0,
    '面板进度行带总数', bdSum ? bdSum.textContent.trim().slice(0, 40) : '');

  /* ③ 关闭 → 回主菜单 */
  const closeBtn = sheet.querySelector('.bd-set-top [data-close]') || sheet.querySelector('[data-close]');
  ok(!!closeBtn, '有关闭 / 返回按钮', '');
  if (closeBtn) closeBtn.click();
  await sleep(400);
  ok(!root.classList.contains('on'), '弹层已关闭', '');
  ok(!document.body.classList.contains('bd-veil'), 'bd-veil 已撤', '');
  ok($('.page.active') && $('.page.active').id === 'page-bedrock', '回到基岩版主菜单', ($('.page.active') || {}).id);

  /* 基岩版下 gotoPage('adv') 要折成主菜单 + 弹层 */
  gotoPage('adv');
  await sleep(600);
  ok(($('.page.active') || {}).id === 'page-bedrock', 'gotoPage(adv) 留在基岩版主菜单', ($('.page.active') || {}).id);
  ok($('#bdRoot').classList.contains('on') && $$('#bdSheet .bd-adv-cell').length === 13,
    '并自动打开了成就面板', $$('#bdSheet .bd-adv-cell').length + ' 格');

  const err = window.__qaErr || [];
  ok(err.length === 0, '整个过程无未捕获异常', JSON.stringify(err).slice(0, 120));
} catch (e) {
  ok(false, '脚本异常', (e && e.stack) || String(e));
}

return { ok: fails() === 0, lines, summary: (fails() ? 'FAIL' : 'PASS') + ' · ' + lines.length + ' 项 · 失败 ' + fails() };
