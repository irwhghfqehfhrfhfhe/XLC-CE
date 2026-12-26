const lines = [];
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
try {
  const boot = document.getElementById('bootMask');
  for (let i = 0; i < 60 && boot && !boot.classList.contains('hide'); i++) await sleep(150);
  for (const t of [0, 300, 900, 1500, 2500]) {
    if (t) await sleep(t === 300 ? 300 : t - (t === 900 ? 300 : t === 1500 ? 900 : 1500));
    const cfg = await window.lmc.getConfig().catch(() => null);
    const box = document.getElementById('modalBox');
    const mask = document.getElementById('modalMask');
    lines.push('t+=' + t + ' thanks=' + (cfg && cfg.firstLaunchThanks) + ' seen=' + (cfg && cfg.seenVersion) +
      ' open=' + (mask && mask.style.display !== 'none') + ' h3=' + (box ? (box.querySelector('h3') || {}).textContent : '-'));
  }
} catch (e) { lines.push('ERR ' + (e && e.message)); }
return { ok: true, lines, summary: 'PROBE' };
