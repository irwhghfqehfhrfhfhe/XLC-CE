/* 启动耗时打点（1.4.18）
   放在 <head> 最前面，只做一件事：记下「页面开始执行脚本」的时刻，
   并把 DOMContentLoaded / load / 首帧 / 遮罩撤掉几个节点攒在数组里。
   真正的上报由 renderer.js 在启动完成时调一次 __btFlush()（一次 IPC，不影响启动）。
   不做任何 DOM 查询、不加载资源，开销可忽略。 */
(function () {
  var t0 = (window.performance && performance.now) ? performance.now() : 0;
  var marks = [];
  function mark(tag) {
    marks.push([tag, Math.round(((window.performance && performance.now) ? performance.now() : 0) - t0)]);
  }
  mark('head-script');
  window.__btMark = mark;
  window.__btMarks = marks;
  window.__btFlush = function () {
    try { if (window.lmc && window.lmc.bootMarks) window.lmc.bootMarks(marks); } catch (_) {}
  };
  document.addEventListener('DOMContentLoaded', function () { mark('dom-content-loaded'); });
  window.addEventListener('load', function () { mark('load-event'); });
})();
