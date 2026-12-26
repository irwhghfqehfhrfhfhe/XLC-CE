/* 1.4.21 普通模式（深色 / 浅色）的更新包就地下载验收。
 *   ① 设置 → 版本更新 里塞检测结果 → 出现「下载安装包」
 *   ② 点下去 → 真实下载 → 进度在走
 *   ③ 下完 → 拿到路径 / 大小 / sha256，按钮是「运行安装包」
 * 与基岩版共用同一套主进程接口，这里验的是普通界面这一侧的接线。
 * 用法：LMC_SMOKE_UI_JS=<绝对路径>/qa/upd-dl-normal-1421.js LMC_SMOKE_DATA_DIR=<临时目录> electron .
 */
const lines = [];
const ok = (c, n, e) => lines.push((c ? 'PASS ' : 'FAIL ') + n + (e === undefined ? '' : ' · ' + e));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const fails = () => lines.filter(l => l.startsWith('FAIL')).length;
const $ = (s) => document.querySelector(s);

const INFO = {
  ok: true, current: '1.4.20', latest: '1.4.21', hasUpdate: true,
  notes: '验收用：普通模式的就地下载。',
  downloads: [
    { name: 'XLC-CE-Launcher-1.4.18-setup.exe', url: 'https://xlc-ce-launcher.app.workbuddy.host/downloads/XLC-CE-Launcher-1.4.18-setup.exe?sharecode=FTJRRJTHES', kind: 'installer', size: '72 MB', sha256: '' },
    { name: 'XLC-CE-Launcher-1.4.18-portable.exe', url: 'https://xlc-ce-launcher.app.workbuddy.host/downloads/XLC-CE-Launcher-1.4.18-portable.exe?sharecode=FTJRRJTHES', kind: 'portable', size: '72 MB', sha256: '' }
  ],
  checkedAt: Date.now()
};

try {
  const boot = document.getElementById('bootMask');
  for (let i = 0; i < 80 && boot && !boot.classList.contains('hide'); i++) await sleep(150);
  await sleep(400);

  if (typeof window.applyUpdateInfoForTest !== 'function') throw new Error('没有 applyUpdateInfoForTest 钩子');
  window.applyUpdateInfoForTest(INFO);
  await sleep(300);

  const res = $('#updResult');
  ok(!!res, '更新结果区存在');
  const btn = res && res.querySelector('#btnUpdDl');
  ok(!!btn, '有「下载安装包」按钮', btn ? btn.textContent.replace(/\s+/g, ' ').trim() : '没有');
  ok(!!res.querySelector('#updDlBox'), '有下载进度容器');
  ok(!!res.querySelector('#btnUpdGoPage'), '官网下载页仍作为次选项保留');

  if (btn) btn.click();
  await sleep(900);
  ok(!!$('#updBarI'), '普通模式进度条出现');

  let done = null;
  for (let i = 0; i < 240; i++) {
    await sleep(1000);
    const box = $('#updDlBox');
    if (box && box.querySelector('#btnUpdRun')) { done = box; break; }
    if (box && /下载未完成/.test(box.textContent || '')) { done = box; break; }
  }
  ok(!!done, '下载结束并给出后续操作');
  if (done) {
    const bad = /下载未完成/.test(done.textContent || '');
    ok(!bad, '没有落在失败态', bad ? done.textContent.trim().slice(0, 80) : 'ok');
    if (!bad) {
      ok(!!done.querySelector('#btnUpdRun'), 'setup 包给的是「运行安装包」');
      ok(!!done.querySelector('#btnUpdReveal'), '给了「打开所在文件夹」');
      ok(!done.querySelector('#btnUpdSelf'), 'setup 包不给「一键更新并重启」（避免把安装版覆盖进便携目录）');
      const tx = done.textContent.replace(/\s+/g, ' ');
      ok(/已下载/.test(tx), '显示已下载状态', tx.slice(0, 80));
    }
  }

  const err = window.__qaErr || [];
  ok(err.length === 0, '全程无未捕获异常', JSON.stringify(err).slice(0, 140));
} catch (e) {
  ok(false, '脚本异常', (e && e.message) || String(e));
}

return { ok: fails() === 0, lines, summary: (fails() ? 'FAIL' : 'PASS') + ' · ' + lines.length + ' 项 · 失败 ' + fails() };
