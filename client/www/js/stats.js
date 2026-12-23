/* ============================================================
   stats.js — 年度统计面板
   依赖：utils.js, data.js, state (from app.js)
   兼容：移动端内嵌视图 + 桌面端弹窗模式
   ============================================================ */

/**
 * 桌面端弹窗模式
 */
function showStats() {
  document.getElementById('statsYearModal').textContent = state.statsYear;
  renderStatsInto('statsContentModal');
  document.getElementById('statsModal').style.display = 'flex';
}

function closeStatsModal() {
  document.getElementById('statsModal').style.display = 'none';
}

/**
 * 移动端内嵌视图用：同步年份到弹窗元素
 */
function renderStatsForMobile() {
  var yearEl = document.getElementById('statsYear');
  if (yearEl) yearEl.textContent = state.statsYear;
  renderStatsInto('statsContent');
}

function changeStatsYear(delta) {
  state.statsYear += delta;
  // 更新所有年份显示
  var yearEls = ['statsYear', 'statsYearModal'];
  yearEls.forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.textContent = state.statsYear;
  });
  // 渲染到当前活跃的容器
  if (document.getElementById('mainStats').style.display !== 'none') {
    renderStatsInto('statsContent');
  }
  if (document.getElementById('statsModal').style.display !== 'none') {
    renderStatsInto('statsContentModal');
  }
}

/**
 * 渲染统计内容到指定容器
 */
function renderStatsInto(containerId) {
  var container = document.getElementById(containerId);
  if (!container) return;

  var data = loadData();
  var yearEvents = data.events.filter(function (e) { return e.date.startsWith(state.statsYear + '-'); });
  var total = yearEvents.length;

  var counts = {};
  yearEvents.forEach(function (e) {
    counts[e.categoryId] = (counts[e.categoryId] || 0) + 1;
  });

  var maxCount = 1;
  Object.values(counts).forEach(function (c) { if (c > maxCount) maxCount = c; });
  var catCount = Object.keys(counts).length;

  var topCat = { name: '无', icon: '📌', count: 0 };
  Object.entries(counts).forEach(function (entry) {
    var catId = entry[0];
    var count = entry[1];
    if (count > topCat.count) {
      var cat = data.categories.find(function (c) { return c.id === catId; });
      topCat = { name: cat ? cat.name : '已删除', icon: cat ? cat.icon : '❓', count: count };
    }
  });

  var html =
    '<div class="stats-summary">' +
      '<div class="stats-card">' +
        '<div class="stats-num">' + total + '</div>' +
        '<div class="stats-label">总事件数</div>' +
      '</div>' +
      '<div class="stats-card">' +
        '<div class="stats-num">' + catCount + '</div>' +
        '<div class="stats-label">涉及分类</div>' +
      '</div>' +
      '<div class="stats-card">' +
        '<div class="stats-num">' + topCat.icon + ' ' + topCat.count + '</div>' +
        '<div class="stats-label">最多：' + escHtml(topCat.name) + '</div>' +
      '</div>' +
      '<div class="stats-card">' +
        '<div class="stats-num">' + (total > 0 ? (total / 12).toFixed(1) : '0') + '</div>' +
        '<div class="stats-label">月均事件</div>' +
      '</div>' +
    '</div>';

  if (total > 0) {
    html += '<div class="stats-bar-list">';
    var sorted = data.categories
      .map(function (c) { return Object.assign({}, c, { count: counts[c.id] || 0 }); })
      .sort(function (a, b) { return b.count - a.count; });

    sorted.forEach(function (cat) {
      if (cat.count === 0) return;
      var pct = Math.max(3, Math.round((cat.count / maxCount) * 100));
      html += '<div class="stats-bar-item">' +
        '<span class="stats-bar-label">' + cat.icon + ' ' + escHtml(cat.name) + '</span>' +
        '<div class="stats-bar-track">' +
          '<div class="stats-bar-fill" style="width:' + pct + '%;background:' + cat.color + '">' +
            (pct > 25 ? cat.count + '次' : '') +
          '</div>' +
        '</div>' +
        '<span class="stats-bar-count">' + cat.count + ' 次</span>' +
      '</div>';
    });
    html += '</div>';
  } else {
    html += '<div class="empty-hint">📭 ' + state.statsYear + ' 年还没有记录事件<br><br>开始记录你的精彩生活吧！</div>';
  }

  container.innerHTML = html;
}

// ==================== 兼容旧接口 ====================

/** @deprecated 使用 renderStatsInto() 代替 */
function renderStats() {
  renderStatsInto('statsContent');
}
