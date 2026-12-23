/* ============================================================
   calendar.js — 日历网格渲染（含农历/节气/节日集成）
   依赖：utils.js, data.js, lunar-helper.js, state (from app.js)
   ============================================================ */

/**
 * 渲染日历网格（含农历信息）
 */
function renderCalendar() {
  var grid = document.getElementById('calendarGrid');
  if (!grid) return;
  grid.innerHTML = '';

  // 插入星期标题
  var weekDays = ['日', '一', '二', '三', '四', '五', '六'];
  weekDays.forEach(function (d) {
    var h = document.createElement('div');
    h.className = 'day-header';
    h.textContent = d;
    grid.appendChild(h);
  });

  document.getElementById('monthYear').textContent =
    state.currentYear + '年 ' + (state.currentMonth + 1) + '月';

  // ===== 渲染节气信息栏 =====
  renderJieQiBar();

  // 获取当月农历数据
  var lunarData = null;
  if (state.showLunar && typeof Solar !== 'undefined') {
    lunarData = getMonthLunarData(state.currentYear, state.currentMonth + 1);
  }

  // 计算日历格子
  var firstDay = new Date(state.currentYear, state.currentMonth, 1);
  var lastDay = new Date(state.currentYear, state.currentMonth + 1, 0);
  var startDow = firstDay.getDay();
  var daysInMonth = lastDay.getDate();
  var daysInPrevMonth = new Date(state.currentYear, state.currentMonth, 0).getDate();

  var today = new Date();
  var todayStr = fmtDate(today);
  var totalCells = 42; // 6 行 × 7 列

  // 移动端最多显示 3 个事件圆点
  var maxDots = window.innerWidth <= 480 ? 3 : 5;

  for (var i = 0; i < totalCells; i++) {
    var cell = document.createElement('div');
    cell.className = 'day-cell';

    var date, isOtherMonth = false;
    if (i < startDow) {
      var day = daysInPrevMonth - startDow + i + 1;
      var m = state.currentMonth === 0 ? 11 : state.currentMonth - 1;
      var y = state.currentMonth === 0 ? state.currentYear - 1 : state.currentYear;
      date = fmtDate(new Date(y, m, day));
      isOtherMonth = true;
    } else if (i >= startDow + daysInMonth) {
      var day = i - startDow - daysInMonth + 1;
      var m = state.currentMonth === 11 ? 0 : state.currentMonth + 1;
      var y = state.currentMonth === 11 ? state.currentYear + 1 : state.currentYear;
      date = fmtDate(new Date(y, m, day));
      isOtherMonth = true;
    } else {
      var day = i - startDow + 1;
      date = fmtDate(new Date(state.currentYear, state.currentMonth, day));
    }

    if (isOtherMonth) { cell.classList.add('other-month'); }
    if (date === todayStr) { cell.classList.add('today'); }
    if (date === state.selectedDate) { cell.classList.add('selected'); }

    // ===== 节假日背景高亮 =====
    if (!isOtherMonth && lunarData && lunarData[date]) {
      var ld = lunarData[date];
      if (ld.isRestDay) {
        cell.classList.add('holiday-rest');
      } else if (ld.displayType === 'work') {
        cell.classList.add('holiday-work');
      }
    }

    var dayNum = parseInt(date.split('-')[2], 10);
    cell.setAttribute('data-date', date);
    cell.onclick = function (d) {
      return function () { selectDate(d); };
    }(date);

    // ----- 公历日期数字 -----
    var numSpan = document.createElement('div');
    numSpan.className = 'day-num';
    numSpan.textContent = dayNum;
    cell.appendChild(numSpan);

    // ----- 农历/节气/节日文字 -----
    if (!isOtherMonth && lunarData && lunarData[date]) {
      var ld = lunarData[date];
      if (ld.displayText) {
        var infoEl = document.createElement('div');

        if (ld.displayType === 'lunar') {
          infoEl.className = 'lunar-text';
        } else if (ld.displayType === 'lunar-first') {
          infoEl.className = 'lunar-text lunar-first';
        } else {
          // 节日/节气标签
          infoEl.className = 'holiday-label ' + ld.displayType;
        }
        infoEl.textContent = ld.displayText;
        cell.appendChild(infoEl);
      }
    }

    // ----- 事件圆点 -----
    var dots = document.createElement('div');
    dots.className = 'day-dots';
    var dayEvents = state.events.filter(function (e) { return e.date === date; });
    dayEvents.slice(0, maxDots).forEach(function (e) {
      var cat = state.categories.find(function (c) { return c.id === e.categoryId; });
      var dot = document.createElement('span');
      dot.className = 'day-dot';
      dot.style.backgroundColor = cat ? cat.color : '#999';
      dot.title = e.title;
      dots.appendChild(dot);
    });
    cell.appendChild(dots);

    // ----- 事件溢出计数 -----
    if (dayEvents.length > maxDots) {
      var count = document.createElement('div');
      count.className = 'event-count';
      count.textContent = '+' + (dayEvents.length - maxDots);
      cell.appendChild(count);
    }

    grid.appendChild(cell);
  }
}

/**
 * 渲染月份节气信息栏
 */
function renderJieQiBar() {
  var bar = document.getElementById('jieqiBar');
  if (!bar) return;
  if (!state.showLunar || typeof Solar === 'undefined') {
    bar.innerHTML = '';
    return;
  }

  var jieQiList = getMonthJieQi(state.currentYear, state.currentMonth + 1);
  if (jieQiList.length === 0) {
    bar.innerHTML = '';
    return;
  }
  bar.innerHTML = jieQiList.map(function (jq) {
    var seasonType = getTermSeasonType(jq.name);
    return '<span class="jieqi-item ' + seasonType + '">' + jq.name + ' ' + jq.day + '日</span>';
  }).join('<span style="color:var(--text-muted)"> · </span>');
}

/**
 * 选择日期
 */
function selectDate(dateStr) {
  state.selectedDate = dateStr;
  var parts = dateStr.split('-').map(Number);
  if (parts[0] !== state.currentYear || (parts[1] - 1) !== state.currentMonth) {
    state.currentYear = parts[0];
    state.currentMonth = parts[1] - 1;
  }
  renderAll();
}

/**
 * 上一个月
 */
function prevMonth() {
  if (state.currentMonth === 0) { state.currentMonth = 11; state.currentYear--; }
  else { state.currentMonth--; }
  renderCalendar();
}

/**
 * 下一个月
 */
function nextMonth() {
  if (state.currentMonth === 11) { state.currentMonth = 0; state.currentYear++; }
  else { state.currentMonth++; }
  renderCalendar();
}

/**
 * 回到今天
 */
function goToday() {
  var today = new Date();
  state.currentYear = today.getFullYear();
  state.currentMonth = today.getMonth();
  state.selectedDate = fmtDate(today);
  renderAll();
}
