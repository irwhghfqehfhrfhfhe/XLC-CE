/* 1.4.21 便携版分支验收（和 upd-dl-1421 互补）：
 *   清单里只有便携版包时，安装版环境也要能兜底选中它（不能因为挑不到 setup 就不给下载）；
 *   下完之后按钮必须是「立即重启并更新」（可原地替换），而不是「运行安装程序」。
 * 下载是真的（官方 75MB 包），走同一条主进程通道。
 * 用法：LMC_SMOKE_UI_JS=<绝对路径>/qa/upd-dl-portable-1421.js LMC_SMOKE_DATA_DIR=<临时目录> electron .
 */
const lines = [];
const ok = (c, n, e) => lines.push((c ? 'PASS ' : 'FAIL ') + n + (e === undefined ? '' : ' · ' + e));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const fails = () => lines.filter(l => l.startsWith('FAIL')).length;
const $ = (s) => document.querySelector(s);

const INFO = {
  ok: true, current: '1.4.20', latest: '1.4.21', hasUpdate: true,
  notes: '验收用：清单里只有便携版。',
  highlights: ['只有便携版包时的兜底'],
  downloads: [
    { name: 'XLC-CE-Launcher-1.4.18-portable.exe', url: 'https://xlc-ce-launcher.app.workbuddy.host/downloads/XLC-CE-Launcher-1.4.18-portable.exe?sharecode=FTJRRJTHES', kind: 'portable', size: '72 MB', sha256: '' }
  ]
};

try {
  const boot = document.getElementById('bootMask');
  for (let i = 0; i < 80 && boot && !boot.classList.contains('hide'); i++) await sleep(150);
  await sleep(400);
  await window.ensureBedrockScript();
  await sleep(200);
  if (!document.body.classList.contains('bedrock-mode')) window.bdBoot();
  await sleep(400);

  const picked = window.BEDROCK.upd.pick(INFO);
  ok(picked && /portable/i.test(picked.name), '只有便携版包时也能选中', picked ? picked.name : 'null');

  /* 走弹窗路径：openSheet('upd') → 点绿键「立即更新」→ 就地下载（不跳官网） */
  window.BEDROCK.upd.set(INFO);
  window.BEDROCK.upd.openSheet();
  await sleep(500);
  const mc = $('.bd-sheet.bd-mc');
  ok(!!mc, '弹出了「有更新可用」对话框');
  const go = mc && mc.querySelector('[data-act="updnow"]');
  ok(go && /立即更新/.test(go.textContent), '弹窗绿键是「立即更新」');
  if (go) go.click();
  await sleep(600);
  ok(!!$('#bdUpdDl'), '点完之后弹窗里变成下载进度（没跳官网）',
    document.querySelector('.bd-sheet.bd-mc .bd-mc-dl') ? 'ok' : '没找到');

  let done = null;
  for (let i = 0; i < 240; i++) {
    await sleep(1000);
    const st = window.BEDROCK.upd.state();
    if (!st || !st.dl) continue;
    if (st.dl.phase === 'done' || (st.dl.phase === 'error' && !st.running)) { done = st; break; }
  }
  ok(done && done.dl && done.dl.phase === 'done', '弹窗里下到完成',
    done && done.dl ? done.dl.phase + ' ' + (done.dl.error || '') : '超时');

  if (done && done.dl && done.dl.phase === 'done') {
    ok(Number(done.dl.size) > 50 * 1048576, '文件大小正常', (Number(done.dl.size) / 1048576).toFixed(1) + ' MB');
    const acts = Array.from(document.querySelectorAll('#bdUpdDl [data-act]')).map(b => b.dataset.act);
    ok(acts.includes('updswap'), '便携版包给的是「立即重启并更新」', acts.join(','));
  }

  /* 「后台下载」关掉弹窗后，设置 → 更新 里还能看到同一份进度（共用 UPB.dl） */
  window.BEDROCK.close();
  await sleep(300);
  window.BEDROCK.open('settings');
  await sleep(300);
  const tab = document.querySelector('[data-tab="update"]');
  if (tab) { tab.click(); await sleep(400); }
  window.BEDROCK.upd.set(INFO);
  await sleep(250);
  ok(!!$('#bdUpdDl') && !!document.querySelector('#bdUpdDl [data-act="updswap"]'), '关掉弹窗后设置页接着显示已下载');

  const err = window.__qaErr || [];
  ok(err.length === 0, '全程无未捕获异常', JSON.stringify(err).slice(0, 140));
} catch (e) {
  ok(false, '脚本异常', (e && e.message) || String(e));
}

return { ok: fails() === 0, lines, summary: (fails() ? 'FAIL' : 'PASS') + ' · ' + lines.length + ' 项 · 失败 ' + fails() };
