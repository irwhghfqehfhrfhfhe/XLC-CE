/* 1.4.20 基岩版标语：新增「好点子先在 CE 版试，反响好了才进正式版！」
 *   ① 这句确实在随机表里（连点换句能转到它）
 *   ② 出现时排版不炸：不横向溢出、不超过 3 行、右边界没跑出窗口
 *   ③ 点一下能换下一句（还是老行为，没被这句长文案带坏）
 *   ④ 全程无未捕获异常
 * 用法：LMC_SMOKE_UI_JS=<绝对路径>/qa/splash-1420.js electron .
 *      （脚本自己开基岩版，不依赖主题设置）
 */
const lines = [];
const ok = (c, n, e) => lines.push((c ? 'PASS ' : 'FAIL ') + n + (e === undefined ? '' : ' · ' + e));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const fails = () => lines.filter(l => l.startsWith('FAIL')).length;
const NEW = '好点子先在 CE 版试，\n反响好了才进正式版！';   /* 文案自带换行，断点在逗号后 */

try {
  const boot = document.getElementById('bootMask');
  for (let i = 0; i < 80 && boot && !boot.classList.contains('hide'); i++) await sleep(150);
  await sleep(600);

  /* 基岩版由数据目录里的配置决定（theme=bedrock）：启动流程自己会拉脚本 + bdBoot。
     别在这手动 applyPersonalize —— S 是闭包变量，改不动它会白套一层类。 */
  await window.ensureBedrockScript();
  await sleep(200);
  if (!document.body.classList.contains('bedrock-mode')) window.bdBoot();
  await sleep(500);

  const el = document.getElementById('bdSplash');
  ok(!!el, '主菜单有标语元素');
  if (!el) throw new Error('没有 #bdSplash');

  /* 连点换句，找新句（表大概 20 句，转两圈内必中） */
  let seen = '';
  let hit = -1;
  const seenAll = new Set();
  for (let i = 0; i < 80; i++) {
    window.BEDROCK ? window.BEDROCK.splashNext() : el.click();
    await sleep(40);
    const t = el.textContent.trim();
    seenAll.add(t);
    if (t === NEW) { hit = i; seen = t; break; }
  }
  ok(hit >= 0, '随机表里有「CE 版试验田」这句', hit >= 0 ? '第 ' + (hit + 1) + ' 次转到' : '转了 ' + seenAll.size + ' 句没碰到');

  if (hit >= 0) {
    const box = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const lh = parseFloat(cs.lineHeight) || (parseFloat(cs.fontSize) * 1.2);
    const rows = Math.round(el.scrollHeight / lh);
    ok(el.scrollWidth <= el.clientWidth + 1, '没有横向溢出', el.scrollWidth + ' / ' + el.clientWidth);
    ok(rows <= 3, '折行不超过 3 行', rows + ' 行');
    ok(box.right <= window.innerWidth + 1 && box.left >= -1, '整块留在窗口内', Math.round(box.left) + '~' + Math.round(box.right) + ' / ' + window.innerWidth);
    ok(seen === el.textContent.trim(), '文案一字不差', seen);

    /* 点一下换下一句 */
    const before = el.textContent.trim();
    el.click();
    await sleep(120);
    ok(el.textContent.trim() !== before, '点一下能换下一句', before + ' → ' + el.textContent.trim());
  }

  const err = window.__qaErr || [];
  ok(err.length === 0, '全程无未捕获异常', JSON.stringify(err).slice(0, 140));
} catch (e) {
  ok(false, '脚本异常', (e && e.message) || String(e));
}

return { ok: fails() === 0, lines, summary: (fails() ? 'FAIL' : 'PASS') + ' · ' + lines.length + ' 项 · 失败 ' + fails() };
