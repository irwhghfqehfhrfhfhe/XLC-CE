/* 打包版验收（1.4.23 · 成就页）：确认成就页与基岩版面板真的进了 asar、样式没丢
 * 用法：LMC_SMOKE_DATA_DIR=<临时> LMC_SMOKE_GAME_DIR=<空目录> LMC_SMOKE_UI_JS=<本文件> "dist/win-unpacked/XLC CE Launcher 1.4.23.exe"
 */
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const lines = [];
const ok = (c, n, e) => lines.push((c ? 'PASS ' : 'FAIL ') + n + (e !== undefined ? ' · ' + e : ''));
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

try {
  const boot = document.getElementById('bootMask');
  for (let i = 0; i < 90 && boot && !boot.classList.contains('hide'); i++) await sleep(150);
  await sleep(600);

  ok(!!$('#railNav .rail-btn[data-page="adv"]'), '打包版侧栏有「成就」');

  gotoPage('adv');
  await sleep(500);
  ok(!!$('#advGrid') && $$('#advGrid .adv-cell').length === 13, '成就页 13 格',
    String($$('#advGrid .adv-cell').length));
  /* 样式真的生效：#advGrid 是 grid 布局，卡片有圆角 */
  const gs = getComputedStyle($('#advGrid'));
  ok(gs.display === 'grid', '#advGrid 是 grid 布局（CSS 进了包）', gs.display);
  const cs = getComputedStyle($('#advGrid .adv-cell'));
  ok(parseFloat(cs.borderTopLeftRadius) > 0, '卡片有圆角', cs.borderTopLeftRadius);
  ok(parseFloat(($('#advBarFill') || {}).style.width || '0') > 0, '进度条有宽度', ($('#advBarFill') || {}).style.width);

  /* 基岩版：脚本按需加载后，左下角入口 + 面板都可用 */
  gotoPage('settings');
  await sleep(400);
  const sw = document.getElementById('btnBedrockTheme');
  if (sw) sw.click();
  for (let i = 0; i < 40 && !document.body.classList.contains('bedrock-mode'); i++) await sleep(150);
  await sleep(1400);
  ok(!!$('#bdAdv'), '基岩版左下角有成就入口', '');
  ok(/\d+\s*\/\s*13/.test((($('#bdAdvN') || {}).textContent || '')), '计数 N / 13', ($('#bdAdvN') || {}).textContent || '');
  $('#bdAdv').click();
  await sleep(600);
  ok($('#bdRoot').classList.contains('on') && $$('#bdSheet .bd-adv-cell').length === 13,
    '基岩版成就面板 13 格', String($$('#bdSheet .bd-adv-cell').length));
  const bg = getComputedStyle($('#bdSheet .bd-adv-cell'));
  ok(bg.borderTopWidth === '2px', '面板卡片是 2px 黑边方块材质', bg.borderTopWidth);

  const err = window.__qaErr || [];
  ok(err.length === 0, '无未捕获异常', JSON.stringify(err).slice(0, 100));
} catch (e) {
  ok(false, '脚本异常', (e && e.stack) || String(e));
}
const bad = lines.filter(l => l.startsWith('FAIL')).length;
return { ok: bad === 0, lines, summary: (bad ? 'FAIL' : 'PASS') + ' · ' + lines.length + ' 项 · 失败 ' + bad };
