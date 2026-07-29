/* ============================================================
   utils.js — 工具函数
   ============================================================ */

/**
 * 格式化日期为 YYYY-MM-DD
 */
function fmtDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

/**
 * HTML 转义
 */
function escHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/**
 * 生成唯一 ID
 */
function genId() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
}

/**
 * Toast 通知
 */
function toast(msg) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(function () { el.remove(); }, 2000);
}
