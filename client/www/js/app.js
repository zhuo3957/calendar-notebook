/* ============================================================
   app.js — 主入口：状态管理、导入导出、键盘快捷键、初始化
   依赖：所有其他 JS 模块
   ============================================================ */

// ==================== 全局状态 ====================
var state = {
  events: [],
  categories: [],
  selectedDate: null,
  currentYear: new Date().getFullYear(),
  currentMonth: new Date().getMonth(),
  editingEventId: null,
  statsYear: new Date().getFullYear(),
  showLunar: true,       // 是否显示农历（可在设置中切换）
  activeTab: 'calendar', // 当前活跃的底部 Tab
};

// ==================== 导入导出 ====================

function exportData() {
  var data = loadData();
  var json = JSON.stringify(data, null, 2);
  var filename = 'calendar-data-' + new Date().toISOString().slice(0, 10) + '.json';

  // Windows 桌面端：调用系统保存对话框
  if (window.desktopApi && window.desktopApi.saveFile) {
    window.desktopApi.saveFile(filename, json).then(function (savedPath) {
      if (savedPath) toast('📤 数据已导出');
    }).catch(function (err) {
      console.error('导出失败', err);
      toast('❌ 导出失败');
    });
    return;
  }

  // Android 端：通过原生接口保存到“下载”目录
  if (window.AndroidNotebook && window.AndroidNotebook.saveFile) {
    var savedTo = window.AndroidNotebook.saveFile(filename, json);
    if (savedTo) {
      toast('📤 数据已导出到 ' + savedTo);
    } else {
      toast('❌ 导出失败');
    }
    return;
  }

  // 其他环境：浏览器下载
  var blob = new Blob([json], { type: 'application/json' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  toast('📤 数据已导出');
}

function importData(input) {
  var file = input.files[0];
  if (!file) return;

  var reader = new FileReader();
  reader.onload = function (e) {
    try {
      var imported = JSON.parse(e.target.result);
      if (!imported.events || !imported.categories) {
        throw new Error('无效的数据格式');
      }
      if (!confirm(
        '即将导入：\n📅 ' + imported.events.length + ' 个事件\n🏷️ ' + imported.categories.length + ' 个分类\n\n这将替换当前数据，确认导入？'
      )) return;

      saveData(imported);
      state.events = imported.events;
      state.categories = imported.categories;
      renderAll();
      toast('📥 数据已导入（' + imported.events.length + ' 个事件）');
    } catch (err) {
      toast('❌ 导入失败：文件格式不正确');
      console.error(err);
    }
  };
  reader.readAsText(file);
  input.value = '';
}

// ==================== 底部导航 Tab 切换 ====================

function switchTab(tab) {
  state.activeTab = tab;
  // 更新 Tab 高亮
  var items = document.querySelectorAll('.bottom-nav .nav-item');
  items.forEach(function (item) {
    item.classList.toggle('active', item.getAttribute('data-tab') === tab);
  });

  switch (tab) {
    case 'calendar':
      document.getElementById('mainCalendar').style.display = '';
      document.getElementById('mainStats').style.display = 'none';
      document.getElementById('mainSettings').style.display = 'none';
      break;
    case 'stats':
      document.getElementById('mainCalendar').style.display = 'none';
      document.getElementById('mainStats').style.display = '';
      document.getElementById('mainSettings').style.display = 'none';
      renderStatsForMobile();
      break;
    case 'add':
      showAddEventForm();
      break;
    case 'categories':
      showCategoryManager();
      break;
    case 'more':
      showSettings();
      break;
  }
}

function showSettings() {
  document.getElementById('mainCalendar').style.display = 'none';
  document.getElementById('mainStats').style.display = 'none';
  document.getElementById('mainSettings').style.display = '';
}

function closeSettings() {
  switchTab('calendar');
}

function toggleLunar() {
  state.showLunar = !state.showLunar;
  document.getElementById('lunarToggle').textContent = state.showLunar ? '✅ 显示农历/节气/节日' : '☐ 显示农历/节气/节日';
  clearLunarCache();
  renderCalendar();
}

// ==================== 节假日数据更新 ====================

// 节假日库下载地址（多个镜像依次尝试）
var LUNAR_CDN_URLS = [
  'https://cdn.jsdelivr.net/npm/lunar-javascript/lunar.js',
  'https://fastly.jsdelivr.net/npm/lunar-javascript/lunar.js',
  'https://gcore.jsdelivr.net/npm/lunar-javascript/lunar.js',
  'https://unpkg.com/lunar-javascript/lunar.js',
];
var LUNAR_STORAGE_KEY = 'calendar_notebook_lunar_js';
var UPDATE_CHECK_DAYS = 30; // 30天内不重复检查

/**
 * 依次尝试镜像下载最新的农历库
 * @param {number} index - 当前镜像下标
 * @returns {Promise<string>}
 */
function fetchLunarFromCdn(index) {
  if (index >= LUNAR_CDN_URLS.length) {
    return Promise.reject(new Error('所有镜像均不可用'));
  }
  return fetch(LUNAR_CDN_URLS[index])
    .then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.text();
    })
    .then(function (content) {
      // 验证是有效的 JS 文件（包含 Solar / HolidayUtil 定义）
      if (content.indexOf('Solar') < 0 || content.indexOf('HolidayUtil') < 0) {
        throw new Error('文件格式异常');
      }
      return content;
    })
    .catch(function () {
      return fetchLunarFromCdn(index + 1);
    });
}

/**
 * 应用本地保存的更新版农历库（如有）
 * @returns {boolean} 是否成功应用
 */
function applyUpdatedLunar() {
  try {
    var content = localStorage.getItem(LUNAR_STORAGE_KEY);
    if (!content || content.indexOf('Solar') < 0 || content.indexOf('HolidayUtil') < 0) {
      return false;
    }
    // 以脚本方式执行，重新定义全局 Solar / Lunar / HolidayUtil
    var script = document.createElement('script');
    script.textContent = content;
    document.head.appendChild(script);
    script.remove();
    clearLunarCache();
    return true;
  } catch (e) {
    console.warn('应用节假日更新失败:', e.message);
    return false;
  }
}

/**
 * 检查节假日数据更新
 * @param {boolean} force - 是否强制检查（忽略30天冷却期）
 */
function checkHolidayUpdate(force) {
  var lastCheck = localStorage.getItem('lunar_last_check');

  if (!force && lastCheck) {
    var daysSince = (Date.now() - parseInt(lastCheck)) / (1000 * 60 * 60 * 24);
    if (daysSince < UPDATE_CHECK_DAYS) {
      updateLunarStatus('已是最新（' + Math.floor(daysSince) + '天前更新）');
      return;
    }
  }

  updateLunarStatus('正在检查更新...');

  fetchLunarFromCdn(0)
    .then(function (content) {
      // 保存到本地，下次启动自动应用
      localStorage.setItem(LUNAR_STORAGE_KEY, content);
      var now = Date.now();
      localStorage.setItem('lunar_last_check', now.toString());
      localStorage.setItem('lunar_cdn_updated', now.toString());

      if (applyUpdatedLunar()) {
        updateLunarStatus('✅ 已更新到最新数据');
        renderAll();
        toast('✅ 节假日数据已更新');
      } else {
        updateLunarStatus('⚠️ 数据应用失败，使用内置数据');
        toast('⚠️ 节假日数据应用失败');
      }
    })
    .catch(function (err) {
      updateLunarStatus('⚠️ 网络不可用，使用内置数据');
      toast('⚠️ 网络不可用，节假日数据未更新');
      console.warn('节假日更新失败:', err.message);
    });
}

/**
 * 更新设置页的节假日状态显示
 */
function updateLunarStatus(msg) {
  var el = document.getElementById('lunarStatus');
  if (el) el.textContent = msg;
}

/**
 * 初始化节假日状态显示
 */
function initLunarStatus() {
  var cdnUpdated = localStorage.getItem('lunar_cdn_updated');
  if (cdnUpdated) {
    var daysAgo = Math.floor((Date.now() - parseInt(cdnUpdated)) / (1000 * 60 * 60 * 24));
    if (daysAgo === 0) {
      updateLunarStatus('✅ 今天更新过');
    } else {
      updateLunarStatus('✅ ' + daysAgo + '天前更新');
    }
  } else {
    updateLunarStatus('📦 使用内置数据');
  }
}

// ==================== 键盘快捷键 ====================

function initKeyboard() {
  document.addEventListener('keydown', function (e) {
    // Esc 关闭所有弹窗
    if (e.key === 'Escape') {
      closeEventModal();
      closeCategoryModal();
      closeStatsModal();
    }
    // Ctrl/Cmd + 左右箭头切换月份
    if ((e.ctrlKey || e.metaKey) && e.key === 'ArrowLeft') { e.preventDefault(); prevMonth(); }
    if ((e.ctrlKey || e.metaKey) && e.key === 'ArrowRight') { e.preventDefault(); nextMonth(); }
    // Ctrl/Cmd + T 回到今天
    if ((e.ctrlKey || e.metaKey) && e.key === 't') { e.preventDefault(); goToday(); }
    // Ctrl/Cmd + N 新建事件
    if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
      e.preventDefault();
      if (state.selectedDate) { showAddEventForm(); }
      else { toast('💡 请先在日历中选择一个日期'); }
    }
  });
}

// ==================== 弹窗遮罩点击关闭 ====================

function initModalListeners() {
  ['eventModal', 'categoryModal', 'statsModal'].forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('click', function (e) {
      if (e.target === this) {
        if (id === 'eventModal') closeEventModal();
        else if (id === 'categoryModal') closeCategoryModal();
        else closeStatsModal();
      }
    });
  });
}

// ==================== 窗口大小变化处理 ====================

function initResizeHandler() {
  var resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      // 窗口大小变化时重新渲染日历（适配列宽、事件圆点数量等）
      renderCalendar();
    }, 250);
  });
}

// ==================== 初始化 ====================

function init() {
  // 应用之前下载的节假日数据（如有）
  applyUpdatedLunar();

  // 加载数据
  var data = loadData();
  state.events = data.events;
  state.categories = data.categories;

  // 初始化手势
  initGestures();
  initSwipeToDelete();

  // 初始化键盘快捷键
  initKeyboard();

  // 初始化弹窗事件
  initModalListeners();

  // 初始化窗口大小监听
  initResizeHandler();

  // 设置农历开关状态
  var lunarToggleEl = document.getElementById('lunarToggle');
  if (lunarToggleEl) {
    lunarToggleEl.textContent = state.showLunar ? '✅ 显示农历/节气/节日' : '☐ 显示农历/节气/节日';
  }

  // 显示节假日数据状态
  initLunarStatus();

  // 首次渲染
  renderAll();

  // 自动选中今天
  setTimeout(function () { goToday(); }, 100);

  // 启动时自动检查节假日更新（静默，不强制）
  setTimeout(function () { checkHolidayUpdate(false); }, 2000);

  console.log('📅 日历记事本已就绪');
  console.log('  功能：农历 · 二十四节气 · 节假日 · 事件记录 · 年度统计');
  console.log('  快捷键：Ctrl+← → 切换月份 | Ctrl+T 今天 | Ctrl+N 添加事件 | Esc 关闭弹窗');
  console.log('  移动端：左右滑动切换月份 | 长按日期快速添加事件');
}

// 启动应用（DOMContentLoaded 兜底：如果已触发则直接启动）
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
