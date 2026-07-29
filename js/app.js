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
  var blob = new Blob([json], { type: 'application/json' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = 'calendar-data-' + new Date().toISOString().slice(0, 10) + '.json';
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

// ==================== Service Worker 注册 ====================

function registerSW() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').then(function (reg) {
      console.log('[App] Service Worker registered:', reg.scope);
    }).catch(function (err) {
      console.warn('[App] Service Worker registration failed:', err.message);
    });
  }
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
  // 加载数据
  var data = loadData();
  state.events = data.events;
  state.categories = data.categories;

  // 注册 Service Worker（PWA 离线支持）
  registerSW();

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

  // 首次渲染
  renderAll();

  // 自动选中今天
  setTimeout(function () { goToday(); }, 100);

  console.log('📅 日历记事本已就绪');
  console.log('  功能：农历 · 二十四节气 · 节假日 · 事件记录 · 年度统计');
  console.log('  快捷键：Ctrl+← → 切换月份 | Ctrl+T 今天 | Ctrl+N 添加事件 | Esc 关闭弹窗');
  console.log('  移动端：左右滑动切换月份 | 长按日期快速添加事件');
}

// 启动应用
document.addEventListener('DOMContentLoaded', init);
