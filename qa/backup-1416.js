/* 1.4.16 存档备份链路（真主进程 / 真目录复制）：
 *   ① saves:backup 把 gameDir/saves 下的世界复制到 数据目录/backups/<时间戳>
 *   ② saves:backup-info 报出份数与最新一份
 *   ③ backupKeep 生效：连备 4 次只留 3 份（旧的自动删）
 *   ④ saves:backup-open 不炸（无头下主进程会跳过弹窗）
 *   ⑤ proxy:test 能返回实际代理链（默认「跟随系统」）
 * 前置：Bash 侧先造好 gameDir/saves/TestWorld/level.dat（本脚本只管调用与断言）
 * 用法：LMC_SMOKE_UI_JS=<绝对路径>/qa/backup-1416.js LMC_SMOKE_DATA_DIR=<临时数据目录> electron .
 */
const lines = [];
const ok = (c, n, e) => lines.push((c ? 'PASS ' : 'FAIL ') + n + (e === undefined ? '' : ' · ' + e));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const fails = () => lines.filter(l => l.startsWith('FAIL')).length;
const GAME = 'C:\\Users\\Administrator\\AppData\\Local\\Temp\\xlc-bk\\game';

try {
  const boot = document.getElementById('bootMask');
  for (let i = 0; i < 80 && boot && !boot.classList.contains('hide'); i++) await sleep(250);

  const cfg0 = await window.lmc.getConfig().catch(() => null);
  ok(!!cfg0, '拿到配置', cfg0 ? cfg0.appVersion : '失败');

  await window.lmc.saveConfig({ gameDir: GAME }).catch(() => null);
  await sleep(400);

  /* ---------- ① 立即备份 ---------- */
  const r1 = await window.lmc.savesBackup().catch((e) => ({ ok: false, error: String(e) }));
  ok(r1 && r1.ok, 'saves:backup 返回 ok', JSON.stringify(r1).slice(0, 100));
  ok(r1 && r1.count === 1 && r1.total === 1, '备份了 1 个存档', r1 ? r1.count + '/' + r1.total : '');
  ok(r1 && /backups/.test(r1.dir || ''), '备份落在数据目录/backups 里', r1 && r1.dir);

  /* ---------- ② 概况 ---------- */
  const info1 = await window.lmc.savesBackupInfo().catch(() => null);
  ok(info1 && info1.ok && info1.count === 1, '概况显示 1 份备份', info1 ? String(info1.count) : 'null');
  ok(info1 && !!info1.latest, '能报出最新一份的名字', info1 && info1.latest);
  ok(info1 && info1.bytes > 0, '备份大小不为 0', info1 ? String(info1.bytes) : '');

  /* ---------- ③ 保留份数 ---------- */
  await window.lmc.saveConfig({ backupKeep: 3 }).catch(() => null);
  for (let i = 0; i < 3; i++) {
    await sleep(1150);            /* 目录名精确到秒，隔开一秒才是新的一份 */
    await window.lmc.savesBackup().catch(() => null);
  }
  const info2 = await window.lmc.savesBackupInfo().catch(() => null);
  ok(info2 && info2.keep === 3, '保留份数读回 3', info2 ? String(info2.keep) : 'null');
  ok(info2 && info2.count === 3, '连备 4 次后只留 3 份（旧的被删）', info2 ? String(info2.count) : 'null');

  /* ---------- ④ 打开备份目录 ---------- */
  const rb = await window.lmc.savesBackupOpen().catch((e) => ({ ok: false, error: String(e) }));
  ok(rb && typeof rb.ok === 'boolean', 'saves:backup-open 有响应（无头下不弹窗）', JSON.stringify(rb).slice(0, 80));

  /* ---------- ⑤ 代理 ---------- */
  const px = await window.lmc.proxyTest().catch((e) => ({ ok: false, error: String(e) }));
  ok(px && typeof px.via === 'string', 'proxy:test 返回实际代理链', px ? px.via : 'null');
  ok(px && px.mode === 'system', '默认代理模式是「跟随系统」', px ? px.mode : '');

  /* 还原 gameDir，免得后续脚本被临时目录带跑 */
  if (cfg0 && cfg0.gameDir && cfg0.gameDir !== GAME) await window.lmc.saveConfig({ gameDir: cfg0.gameDir }).catch(() => null);
  await window.lmc.saveConfig({ backupKeep: 5 }).catch(() => null);

  const err = window.__qaErr || [];
  ok(err.length === 0, '整个过程无未捕获异常', JSON.stringify(err).slice(0, 120));
} catch (e) {
  ok(false, '脚本异常', (e && e.message) || String(e));
}

return { ok: fails() === 0, lines, summary: (fails() ? 'FAIL' : 'PASS') + ' · ' + lines.length + ' 项 · 失败 ' + fails() };
