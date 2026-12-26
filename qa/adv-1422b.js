/* 1.4.22 进度系统 · 第二次启动 + 真实主题切换
 *  ① 已有 first_boot → 再启动不重复弹
 *  ② 点设置里「基岩版主题」开关（真实入口）→ 弹「换了个世界」，配置落到 theme=bedrock
 * 用法：LMC_SMOKE_UI_JS=<绝对路径>/qa/adv-1422b.js LMC_SMOKE_DATA_DIR=<advs 只含 first_boot 的目录> electron .
 */
const lines = [];
const ok = (c, n, e) => lines.push((c ? 'PASS ' : 'FAIL ') + n + (e === undefined ? '' : ' · ' + e));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const fails = () => lines.filter(l => l.startsWith('FAIL')).length;
const $ = (s) => document.querySelector(s);
const cards = () => document.querySelectorAll('#advStack .adv-toast');

try {
  const boot = document.getElementById('bootMask');
  for (let i = 0; i < 80 && boot && !boot.classList.contains('hide'); i++) await sleep(150);

  /* ① 给足 first_boot 原本会弹的窗口期（遮罩撤掉后 1.1s + 牌面 4.2s） */
  await sleep(6500);
  ok(cards().length === 0, '已解锁过的不再弹（第二次启动干净）', '当前 ' + cards().length + ' 块');

  let cfg = await window.lmc.getConfig().catch(() => null);
  ok(!!cfg && Array.isArray(cfg.advs) && cfg.advs.length === 1, '配置没被改写',
    cfg ? JSON.stringify(cfg.advs) : 'null');

  /* ② 真实入口：设置 → 实验性功能 → 基岩版主题 */
  const btn = $('#btnBedrockTheme');
  ok(!!btn, '找到「基岩版主题」开关', btn ? 'ok' : '没找到');
  if (btn) {
    btn.click();
    /* 等脚本按需加载 + 主菜单起来 + 进度牌滑入 */
    let card = null;
    for (let i = 0; i < 60; i++) {
      await sleep(150);
      const a = Array.from(cards());
      card = a.length ? a[a.length - 1] : null;
      if (card && card.textContent.indexOf('换了个世界') >= 0) break;
    }
    ok(!!card && /换了个世界/.test(card.textContent), '切到基岩版弹出「换了个世界」',
      card ? card.textContent.trim().replace(/\s+/g, ' ').slice(0, 30) : '没等到');
    ok(document.body.classList.contains('bedrock-mode'), '界面真的切到了基岩版', document.body.className.slice(0, 60));
  }

  cfg = await window.lmc.getConfig().catch(() => null);
  ok(!!cfg && cfg.theme === 'bedrock', '配置里 theme 已是 bedrock', cfg ? String(cfg.theme) : 'null');
  ok(!!cfg && cfg.advs.indexOf('theme_bedrock') >= 0, 'theme_bedrock 已写进配置',
    cfg ? JSON.stringify(cfg.advs) : 'null');

  /* ③ 基岩设置 → 关于：那一行「进度 2 / 5」（first_boot + theme_bedrock）
     注意 bedrock.js 是按需加载的：牌子弹得比脚本早，所以这里先等 BEDROCK 就绪 */
  try {
    for (let i = 0; i < 80 && !(window.BEDROCK && typeof window.BEDROCK.open === 'function'); i++) await sleep(200);
    if (window.BEDROCK && typeof window.BEDROCK.open === 'function') {
      window.BEDROCK.open('settings');
      await sleep(600);
      const tab = document.querySelector('.bd-tab[data-tab="about"]');
      if (tab) tab.click();
      await sleep(400);
      const body = document.getElementById('bdSheet');
      const txt = body ? body.textContent.replace(/\s+/g, ' ') : '';
      ok(/进度/.test(txt) && /2 \/ 5/.test(txt), '基岩设置「关于」页显示进度 2 / 5',
        (txt.match(/进度.{0,44}/) || [''])[0]);
      ok(/初次见面/.test(txt), '那一行列出了已解锁的名字', (txt.match(/初次见面.{0,20}/) || [''])[0]);
    } else {
      ok(false, 'BEDROCK.open 不可用');
    }
  } catch (e) {
    ok(false, '关于页检查异常', (e && e.message) || String(e));
  }

  const err = window.__qaErr || [];
  ok(err.length === 0, '整个过程无未捕获异常', JSON.stringify(err).slice(0, 120));
} catch (e) {
  ok(false, '脚本异常', (e && e.message) || String(e));
}

return { ok: fails() === 0, lines, summary: (fails() ? 'FAIL' : 'PASS') + ' · ' + lines.length + ' 项 · 失败 ' + fails() };
