/* 1.4.21 基岩版「更新包就地下载」端到端验收。
 * 走的是真实主进程下载（不是桩）：真去官方下载页拉 75MB 安装包，校验、落盘、取消、重试。
 *   ① 设置 → 更新：塞一份检测结果 → 出现「下载并更新」
 *   ② 点下去 → 出进度条，进度数字真的在涨
 *   ③ 取消 → 变成可重试的失败态，主进程任务也停了
 *   ④ 重试 → 一路下到 100%，拿到落盘路径 / 大小 / sha256
 *   ⑤ 下载完的按钮跟着「下到的包」走（setup → 运行安装程序）
 *   ⑥ 替换前的安全门：故意给错 sha256，必须被拒绝（不会生成批处理）
 * 用法：LMC_SMOKE_UI_JS=<绝对路径>/qa/upd-dl-1421.js LMC_SMOKE_DATA_DIR=<临时目录> electron .
 *      （需要网络；下载不成功会如实 FAIL，不假装通过）
 */
const lines = [];
const ok = (c, n, e) => lines.push((c ? 'PASS ' : 'FAIL ') + n + (e === undefined ? '' : ' · ' + e));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const fails = () => lines.filter(l => l.startsWith('FAIL')).length;
const $ = (s) => document.querySelector(s);

/* 官方直链（与 release.json 里同一条）—— 主进程只允许官方主机，正好也验证了这条限制 */
const BASE = 'https://xlc-ce-launcher.app.workbuddy.host/downloads/';
const INFO = {
  ok: true, current: '1.4.20', latest: '1.4.21', hasUpdate: true, preRelease: false,
  notes: '验收用：这一版只加了一件事 —— 更新包在启动器里就能下。',
  highlights: ['更新包就地下载（验收数据）', '下载完一键重启并更新'],
  downloads: [
    { name: 'XLC-CE-Launcher-1.4.18-setup.exe', url: BASE + 'XLC-CE-Launcher-1.4.18-setup.exe?sharecode=FTJRRJTHES', kind: 'installer', size: '72 MB', sha256: '' },
    { name: 'XLC-CE-Launcher-1.4.18-portable.exe', url: BASE + 'XLC-CE-Launcher-1.4.18-portable.exe?sharecode=FTJRRJTHES', kind: 'portable', size: '72 MB', sha256: '' }
  ],
  checkedAt: Date.now()
};

try {
  const boot = document.getElementById('bootMask');
  for (let i = 0; i < 80 && boot && !boot.classList.contains('hide'); i++) await sleep(150);
  await sleep(400);
  await window.ensureBedrockScript();
  await sleep(200);
  if (!document.body.classList.contains('bedrock-mode')) window.bdBoot();
  await sleep(400);

  /* ① 设置 → 更新 */
  window.BEDROCK.open('settings');
  await sleep(350);
  const tab = document.querySelector('.bd-tabs [data-tab="update"]') || document.querySelector('[data-tab="update"]');
  ok(!!tab, '设置里有「更新」页签');
  if (tab) { tab.click(); await sleep(350); }
  window.BEDROCK.upd.set(INFO);
  await sleep(250);

  const out = $('#bdUpdOut');
  ok(!!out, '更新页有结果区');
  const dlBtn = out && out.querySelector('[data-act="upddl"]');
  ok(!!dlBtn, '发现新版本时有「下载并更新」按钮', dlBtn ? dlBtn.textContent.trim() : '没有');
  /* 安装版环境（源码运行）应当挑 setup；portable 也在清单里，是给便携版用的 */
  const picked = window.BEDROCK.upd.pick(INFO);
  ok(picked && /setup/i.test(picked.name), '安装版环境挑的是 setup 包', picked ? picked.name : 'null');

  /* ② 开始下载 */
  if (dlBtn) dlBtn.click();
  await sleep(1200);
  const bar = $('#bdProgBar');
  ok(!!bar, '出现进度条');
  const pcts = new Set();
  for (let i = 0; i < 10; i++) {
    await sleep(300);
    const st = window.BEDROCK.upd.state();
    if (st && st.dl) pcts.add(st.dl.pct);
  }
  const st1 = window.BEDROCK.upd.state();
  ok(st1 && st1.running, '下载任务在跑');
  ok(pcts.size >= 2, '进度数字真的在动', Array.from(pcts).join(','));

  /* ③ 取消 */
  const cancel = document.querySelector('[data-act="updcancel"]');
  ok(!!cancel, '下载中有「取消下载」');
  if (cancel) cancel.click();
  await sleep(1200);
  const st2 = window.BEDROCK.upd.state();
  ok(st2 && st2.dl && st2.dl.phase === 'error' && st2.dl.cancelled, '取消后进入可重试的失败态',
    st2 && st2.dl ? st2.dl.phase + '/' + st2.dl.cancelled : 'null');
  ok(!!document.querySelector('[data-act="upddl"]'), '失败态能重试');

  /* ④ 重试并下完（75MB，给足时间） */
  const retry = document.querySelector('[data-act="upddl"]');
  if (retry) retry.click();
  let done = null;
  for (let i = 0; i < 240; i++) {
    await sleep(1000);
    const st = window.BEDROCK.upd.state();
    if (!st || !st.dl) continue;
    if (st.dl.phase === 'done' || (st.dl.phase === 'error' && !st.running)) { done = st; break; }
  }
  ok(done && done.dl && done.dl.phase === 'done', '重新下载到完成',
    done && done.dl ? done.dl.phase + ' ' + (done.dl.error || '') : '超时');
  if (done && done.dl && done.dl.phase === 'done') {
    const d = done.dl;
    ok(!!d.file, '拿到落盘路径', d.file);
    ok(Number(d.size) > 50 * 1048576, '文件大小正常（>50MB）', d.size ? (d.size / 1048576).toFixed(1) + ' MB' : '0');
    ok(/^[a-f0-9]{64}$/.test(String(d.sha256 || '')), '算出了 sha256', String(d.sha256 || '').slice(0, 16) + '…');
    const acts = Array.from(document.querySelectorAll('#bdUpdDl [data-act]')).map(b => b.dataset.act);
    ok(acts.includes('updrun'), 'setup 包给的是「运行安装程序」', acts.join(','));
    /* ⑥ 安全门：错 sha 必须拒绝，且不会生成批处理（这条不会真的去覆盖 exe） */
    const bad = await window.lmc.updateSelfReplace({ path: d.file, sha256: '0'.repeat(64) }).catch(() => null);
    ok(bad && bad.ok === false && /sha256|校验/i.test(bad.error || ''), '替换前拦住了错误的 sha256',
      bad ? (bad.error || '').slice(0, 60) : 'null');
  }

  const err = window.__qaErr || [];
  ok(err.length === 0, '全程无未捕获异常', JSON.stringify(err).slice(0, 140));
} catch (e) {
  ok(false, '脚本异常', (e && e.message) || String(e));
}

return { ok: fails() === 0, lines, summary: (fails() ? 'FAIL' : 'PASS') + ' · ' + lines.length + ' 项 · 失败 ' + fails() };
