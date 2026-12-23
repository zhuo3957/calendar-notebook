/* ============================================================
   gestures.js — 移动端触摸手势
   支持：左右滑动切换月份、长按快速添加事件
   依赖：calendar.js, events.js, state (from app.js)
   ============================================================ */

var gestures = {
  touchStartX: 0,
  touchStartY: 0,
  touchStartTime: 0,
  touchMoved: false,
  longPressTimer: null,
};

/**
 * 初始化触摸手势监听
 */
function initGestures() {
  var calendarGrid = document.getElementById('calendarGrid');
  if (!calendarGrid) return;

  // 使用 pointer 事件（同时支持 touch 和 mouse）
  calendarGrid.addEventListener('pointerdown', handlePointerDown, { passive: true });
  calendarGrid.addEventListener('pointermove', handlePointerMove, { passive: true });
  calendarGrid.addEventListener('pointerup', handlePointerUp, { passive: false });
  calendarGrid.addEventListener('pointercancel', handlePointerCancel, { passive: true });

  // 防止双击缩放
  calendarGrid.addEventListener('dblclick', function (e) {
    e.preventDefault();
    goToday();
  });
}

/**
 * pointerdown 处理
 */
function handlePointerDown(e) {
  gestures.touchStartX = e.clientX;
  gestures.touchStartY = e.clientY;
  gestures.touchStartTime = Date.now();
  gestures.touchMoved = false;

  // 长按检测（500ms）
  clearLongPressTimer();
  var targetDate = getDateFromCell(e.target);
  if (targetDate) {
    gestures.longPressTimer = setTimeout(function () {
      if (!gestures.touchMoved) {
        // 触发长按：快速添加事件
        if (state.selectedDate !== targetDate) {
          state.selectedDate = targetDate;
          renderAll();
        }
        showAddEventForm();
        // 触觉反馈（如果设备支持）
        if (navigator.vibrate) {
          navigator.vibrate(15);
        }
      }
    }, 500);
  }
}

/**
 * pointermove 处理
 */
function handlePointerMove(e) {
  var dx = Math.abs(e.clientX - gestures.touchStartX);
  var dy = Math.abs(e.clientY - gestures.touchStartY);

  // 移动超过 10px 取消长按
  if (dx > 10 || dy > 10) {
    clearLongPressTimer();
    gestures.touchMoved = true;
  }
}

/**
 * pointerup 处理
 */
function handlePointerUp(e) {
  clearLongPressTimer();

  var dx = e.clientX - gestures.touchStartX;
  var dy = Math.abs(e.clientY - gestures.touchStartY);
  var dt = Date.now() - gestures.touchStartTime;

  // 判断是否为滑动：水平位移 > 50px 且 > 垂直位移，时间 < 300ms
  if (Math.abs(dx) > 50 && Math.abs(dx) > dy && dt < 300) {
    if (dx > 0) {
      // 右滑 → 上个月
      prevMonth();
    } else {
      // 左滑 → 下个月
      nextMonth();
    }
    // 滑动后阻止后续 click 事件
    e.preventDefault();
    return;
  }
}

/**
 * pointercancel 处理
 */
function handlePointerCancel() {
  clearLongPressTimer();
}

/**
 * 从事件目标向上查找日期格
 */
function getDateFromCell(target) {
  var el = target;
  while (el && el !== document.body) {
    if (el.classList.contains('day-cell') && el.hasAttribute('data-date')) {
      return el.getAttribute('data-date');
    }
    el = el.parentElement;
  }
  return null;
}

/**
 * 清除长按计时器
 */
function clearLongPressTimer() {
  if (gestures.longPressTimer) {
    clearTimeout(gestures.longPressTimer);
    gestures.longPressTimer = null;
  }
}

// ==================== 事件卡片左滑删除 ====================

/**
 * 初始化事件卡片滑动手势
 */
function initSwipeToDelete() {
  var eventList = document.getElementById('eventList');
  if (!eventList) return;

  eventList.addEventListener('pointerdown', function (e) {
    // 只在事件卡片上处理
    var card = e.target.closest('.event-card');
    if (!card) return;
    // 交给全局手势系统处理（目前简化实现：使用已有的编辑/删除按钮）
    // 未来可扩展为真正的左滑删除
  });
}
