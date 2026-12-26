'use strict';
/* ============================================================================
 * XLC CE · 液态玻璃（Liquid Glass）控制
 *
 * 样式全在 liquid.css（body.liquid 前缀）。本文件只做三件 JS 层面的活：
 *   1. 给 #liquidBg 报指针位置（玻璃后面的反光跟着鼠标走，实时）
 *   2. 液态玻璃下把插件区（#plgHome）搬进工具箱页；关闭时搬回插件页
 *   3. 暴露 window.XLC_LIQUID.apply(on)
 * ========================================================================== */
window.XLC_LIQUID = (function () {
  var pointerBound = false;

  function bindPointer() {
    if (pointerBound) return;
    pointerBound = true;
    var bg = document.getElementById('liquidBg');
    if (!bg) return;
    window.addEventListener('pointermove', function (e) {
      bg.style.setProperty('--lb-x', e.clientX + 'px');
      bg.style.setProperty('--lb-y', e.clientY + 'px');
    }, { passive: true });
    /* 触屏/离开窗口时把反光收回中间，避免停在角落 */
    window.addEventListener('pointerleave', function () {
      bg.style.setProperty('--lb-x', '50vw');
      bg.style.setProperty('--lb-y', '40vh');
    }, { passive: true });
  }

  /* 插件区搬家：液态玻璃 → 工具箱；关闭 → 回插件页（保持原来位置） */
  function syncPlugins(on) {
    var plg = document.getElementById('plgHome');
    var host = document.getElementById('toolsPlgHost');
    var src = document.getElementById('page-plugins');
    if (!plg || !host || !src) return;
    if (on) {
      if (plg.parentNode !== host) {
        /* 首次搬入时留一个标题，说明这是「插件」区块 */
        if (!host.querySelector('.plg-home-head')) {
          var hd = document.createElement('div');
          hd.className = 'plg-home-head';
          hd.textContent = '插件';
          host.appendChild(hd);
        }
        host.appendChild(plg);
      }
      host.hidden = false;
    } else {
      if (plg.parentNode !== src) {
        src.insertBefore(plg, src.firstChild);
      }
      host.hidden = true;
    }
  }

  function apply(on) {
    on = !!on;
    document.body.classList.toggle('liquid', on);
    if (on) bindPointer();
    syncPlugins(on);
    /* 打开液态玻璃时如果停在被收起的页面（如插件页），回到主页 */
    if (on) {
      var cur = document.querySelector('.rail-btn.active');
      var pg = cur ? cur.getAttribute('data-page') : 'home';
      if (pg !== 'home' && pg !== 'download' && pg !== 'tools' && pg !== 'settings') {
        var h = document.querySelector('.rail-btn[data-page="home"]');
        if (h) h.click();
      }
    }
  }

  return { apply: apply, syncPlugins: syncPlugins };
})();
