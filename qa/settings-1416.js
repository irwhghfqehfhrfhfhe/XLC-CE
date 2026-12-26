/* 1.4.16 设置页扩充冒烟（真窗口 / 真 IPC）：
 *   ① 左侧导航 15 个页签，逐个点开都有内容，且全程仍停在基岩版（bedrock-mode 不摘）
 *   ② 设置里的二级页（选 Java / 看许可）：进得去、返回箭头与 Esc 都回列表，不关弹层
 *   ③ 页签里没有任何「跳到普通页面」的入口（[data-go] 必须为空）
 *   ④ 「界面」页不再引导用户去普通设置里关基岩版主题
 *   ⑤ 新开关能落盘（notifyDone / uiScale），界面立即生效
 *   ⑥ 点「完成」只是关弹层回主菜单，绝不会落到 #page-settings
 * 用法：LMC_SMOKE_UI_JS=<绝对路径>/qa/settings-1416.js LMC_SMOKE_DATA_DIR=<临时数据目录> electron .
 */
const lines = [];
const ok = (c, n, e) => lines.push((c ? 'PASS ' : 'FAIL ') + n + (e === undefined ? '' : ' · ' + e));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const txt = (el) => (el ? (el.textContent || '').trim() : '');
const fails = () => lines.filter(l => l.startsWith('FAIL')).length;
const waitFor = async (fn, ms) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (fn()) return true; await sleep(120); }
  return false;
};
const sheetTitle = () => txt($('#bdSheet .bd-set-top .bd-ttl'));

try {
  await waitFor(() => !document.getElementById('bootMask') || document.getElementById('bootMask').classList.contains('hide'), 20000);
  const onBl = () => document.body.classList.contains('bedrock-mode');
  if (!onBl()) {
    await window.lmc.saveConfig({ theme: 'bedrock', startPage: 'bedrock' }).catch(() => null);
    /* 新数据目录默认是深色：把配置读回来再让 renderer 应用一次主题，
       否则 body 上不会挂 bedrock-mode（真用户是从设置里点进去的，那一步会自己调它） */
    try {
      S.config = await window.lmc.getConfig();
      applyPersonalize();
      /* 1.4.18：bedrock.js 改为按需加载 —— 手动 applyPersonalize 不会自己把它拉下来，
         这里补上（真用户点开关时，那一步会 await ensureBedrockScript 再 bdBoot）。 */
      if (window.ensureBedrockScript) await window.ensureBedrockScript();
      if (window.bdBoot) window.bdBoot();
    } catch (e) { lines.push('WARN 主题切换失败 · ' + ((e && e.message) || e)); }
    await sleep(1200);
  }
  await waitFor(() => onBl() && document.getElementById('bdGame'), 12000);
  ok(onBl(), '启动器在基岩版主题下', document.body.className.slice(0, 60));

  /* ---------- ① 打开设置，页签齐全 ---------- */
  document.getElementById('bdSettings').click();
  const opened = await waitFor(() => !!$('#bdSheet .bd-set-nav'), 8000);
  ok(opened, '设置弹层打开了', sheetTitle());
  const tabs = $$('#bdSheet .bd-tab[data-tab]');
  /* 进二级页会整块重画设置弹层 —— 之前拿到的页签节点就脱离文档了，click 不会再冒泡到 #bdSheet。
     所以后面每次切页签都重新查一次（tabEl），别复用旧引用。 */
  const tabEl = (k) => $('#bdSheet .bd-tab[data-tab="' + k + '"]');
  ok(tabs.length === 15, '设置共 15 个页签', tabs.length + ' · ' + tabs.map(t => t.dataset.tab).join(','));
  ok(sheetTitle() === '设置', '标题栏是「设置」', sheetTitle());

  /* ---------- ② 逐个页签点开：有内容 + 不掉出基岩版 ---------- */
  let emptyPanes = [], dropped = [];
  for (const t of tabs) {
    t.click();
    await sleep(140);
    const key = t.dataset.tab;
    const pane = $('#bdSheet .bd-pane[data-pane="' + key + '"]');
    if (!pane || !pane.classList.contains('on') || txt(pane).length < 8) emptyPanes.push(key);
    if (!onBl()) dropped.push(key);
  }
  ok(emptyPanes.length === 0, '15 个页签都有内容', emptyPanes.length ? '空的: ' + emptyPanes.join(',') : '');
  ok(dropped.length === 0, '切页签全程没退出基岩版', dropped.length ? '掉出的: ' + dropped.join(',') : '');

  /* ---------- ③ 设置里没有任何「跳页面」的入口 ---------- */
  ok($$('#bdSheet [data-go]').length === 0, '设置页里没有 data-go（不会跳到其它页面）', String($$('#bdSheet [data-go]').length));
  const lookPane = $('#bdSheet .bd-pane[data-pane="look"]');
  ok(txt(lookPane).indexOf('实验性功能') < 0, '「界面」页不再引导去普通设置关主题', txt(lookPane).slice(0, 40));
  ok(txt(lookPane).indexOf('深色') < 0, '「界面」页没有明暗主题切换（唯一出口留给左上角开关）', '');

  /* ---------- ④ 二级页：选 Java ---------- */
  const javaTab = tabEl('java');
  javaTab.click();
  await sleep(160);
  const pick = $('#bdSheet [data-act="javapick"]');
  ok(!!pick, '「Java 与参数」页有「选择…」按钮', txt(pick));
  pick.click();
  const inSub = await waitFor(() => sheetTitle() === '选择 Java', 5000);
  ok(inSub, '点「选择…」进了二级页（没关弹层）', sheetTitle());
  ok(!!$('#bdJavaList'), '二级页有 Java 列表容器', '');
  /* 首次全盘检测 Java 可能要十几秒（扫注册表 + 常见安装目录），这里给足 30 秒，
     并且认「出现 Java 行 / 自动挑选行」才算真的填充 —— 占位文案也算文本，不能用长度判断 */
  await waitFor(() => $('#bdJavaList') && (txt($('#bdJavaList')).indexOf('自动挑选') >= 0 ||
    $('#bdJavaList').querySelector('[data-juse]')), 30000);
  const javaFilled = !!($('#bdJavaList') && ($('#bdJavaList').querySelector('[data-juse]') || txt($('#bdJavaList')).indexOf('自动挑选') >= 0));
  ok(javaFilled, 'Java 列表已填充', txt($('#bdJavaList')).slice(0, 60));
  ok(typeof window.lmc.savesBackupInfo === 'function', 'preload 暴露了 savesBackupInfo', typeof window.lmc.savesBackupInfo);
  const bi = await window.lmc.savesBackupInfo().catch((e) => ({ ok: false, error: String(e) }));
  ok(bi && bi.ok, 'saves:backup-info 直接调用正常', JSON.stringify(bi).slice(0, 120));
  ok(onBl(), '二级页仍在基岩版里', '');
  $('#bdSheet [data-setback]').click();
  await waitFor(() => sheetTitle() === '设置', 4000);
  ok(sheetTitle() === '设置', '返回箭头回到设置列表', sheetTitle());

  /* ---------- ⑤ 二级页：开源许可 + Esc 返回 ---------- */
  const aboutTab = tabEl('about');
  aboutTab.click();
  await sleep(160);
  const lic = $('#bdSheet [data-act="licenses"]');
  ok(!!lic, '「关于」页有「查看许可」', txt(lic));
  lic.click();
  await waitFor(() => sheetTitle() === '开源许可', 5000);
  ok(sheetTitle() === '开源许可', '点「查看许可」进了二级页', sheetTitle());
  await waitFor(() => $('#bdLicBody') && txt($('#bdLicBody')).length > 200, 9000);
  ok($('#bdLicBody') && txt($('#bdLicBody')).length > 200, '许可正文读出来了', txt($('#bdLicBody')).slice(0, 40));
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await waitFor(() => sheetTitle() === '设置', 4000);
  ok(sheetTitle() === '设置', 'Esc 从二级页退回设置', sheetTitle());

  /* ---------- ⑥ 新开关落盘 + 立即生效 ---------- */
  const dlTab = tabEl('dl');
  dlTab.click();
  await sleep(160);
  const off = $('#bdSheet .bd-segbtn[data-set="notifyDone"][data-val="0"]');
  ok(!!off, '「下载行为」页有「下载完成时提醒」开关', '');
  off.click();
  await sleep(900);
  let cf = await window.lmc.getConfig().catch(() => null);
  ok(cf && cf.notifyDone === false, '关掉通知后写进了配置', cf ? String(cf.notifyDone) : 'getConfig 失败');
  await window.lmc.saveConfig({ notifyDone: true }).catch(() => null);
  const on = $('#bdSheet .bd-segbtn[data-set="notifyDone"][data-val="1"]');
  if (on) { on.click(); await sleep(600); }

  const lookTab = tabEl('look');
  lookTab.click();
  await sleep(160);
  const z125 = $('#bdSheet .bd-segbtn[data-set="uiScale"][data-val="125"]');
  ok(!!z125, '「界面」页有界面缩放', '');
  const iw0 = innerWidth;
  z125.click();
  await sleep(1100);
  /* 走 Chromium 页面缩放：CSS 像素密度变大 → innerWidth 变小；同时满屏层不能溢出 */
  ok(innerWidth < iw0 * 0.95, '界面缩放 125% 生效（视口 CSS 像素变少）', iw0 + ' → ' + innerWidth);
  const fit = await new Promise(r => setTimeout(() => {
    /* 用设置弹层量：它是 inset:0 的满屏层，不管主菜单那一页是不是 active 都能量到 */
    const p = document.getElementById('bdSheet').getBoundingClientRect();
    r({ ph: Math.round(p.height), ih: innerHeight });
  }, 300));
  ok(Math.abs(fit.ph - fit.ih) <= 2, '125% 下满屏层没有溢出（高度贴合视口）', fit.ph + '/' + fit.ih);
  const z100 = $('#bdSheet .bd-segbtn[data-set="uiScale"][data-val="100"]');
  z100.click();
  await sleep(900);
  ok(Math.abs(innerWidth - iw0) <= 2, '改回 100% 后视口恢复', iw0 + ' → ' + innerWidth);

  const dens = $$('#bdSheet .bd-segbtn[data-set="uiDensity"]');
  ok(dens.length === 3, '界面密度三档都在', dens.map(x => x.dataset.val).join(','));
  dens.find(x => x.dataset.val === 'compact').click();
  await sleep(700);
  ok(document.body.classList.contains('ui-dense'), '紧凑密度挂上了 body 类', document.body.className.match(/ui-\w+/g)?.join(',') || '');
  dens.find(x => x.dataset.val === 'normal').click();
  await sleep(600);
  ok(!document.body.classList.contains('ui-dense'), '切回标准后去掉紧凑类', '');

  /* ---------- ⑦ 存档备份概况能读到 ---------- */
  const svTab = tabEl('saves');
  svTab.click();
  await waitFor(() => $('#bdBackupStat') && txt($('#bdBackupStat')).indexOf('正在读取') < 0, 12000);
  ok($('#bdBackupStat') && txt($('#bdBackupStat')).indexOf('正在读取') < 0, '备份概况已读取', txt($('#bdBackupStat')).slice(0, 50));

  /* ---------- ⑧ 数据页：数据目录显示出来 ---------- */
  const dataTab = tabEl('data');
  dataTab.click();
  await sleep(200);
  const dv = txt($('#bdSheet .bd-pane[data-pane="data"]'));
  ok(dv.indexOf('数据目录') >= 0 && dv.indexOf('清理缓存') >= 0 && dv.indexOf('导出诊断包') >= 0,
    '数据页有目录 / 清理 / 诊断包三块', dv.slice(0, 50));

  /* ---------- ⑨ 完成 → 回主菜单，不掉普通页 ---------- */
  const done = $('#bdSheet .bd-sheet-foot [data-close]');
  ok(!!done, '底部有「完成」', txt(done));
  done.click();
  await sleep(600);
  ok(!document.getElementById('bdRoot').classList.contains('on'), '「完成」关掉了设置弹层', '');
  ok(onBl(), '关设置后仍是基岩版主菜单', '');
  ok(!$('#page-settings').classList.contains('active'), '全程没落到普通设置页', $('#page-settings').className);
  ok(!$('#page-bedrock-dl').classList.contains('active'), '也没有误入下载页', '');

  const err = window.__qaErr || [];
  ok(err.length === 0, '整个过程无未捕获异常', JSON.stringify(err).slice(0, 160));
} catch (e) {
  ok(false, '脚本异常', (e && e.message) || String(e));
}

return { ok: fails() === 0, lines, summary: (fails() ? 'FAIL' : 'PASS') + ' · ' + lines.length + ' 项 · 失败 ' + fails() };
