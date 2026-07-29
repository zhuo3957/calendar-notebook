/* ============================================================
   events.js — 事件 CRUD + 详情面板 + 分类管理
   依赖：utils.js, data.js, state (from app.js)
   ============================================================ */

// ==================== 详情面板 ====================

/**
 * 渲染选中日期的事件列表
 */
function renderDetailPanel() {
  var label = document.getElementById('selectedDateLabel');
  var list = document.getElementById('eventList');

  if (!state.selectedDate) {
    label.textContent = '选择日期';
    list.innerHTML = '<div class="empty-hint">👆<br>点击日历中的日期<br>查看当天事件</div>';
    return;
  }

  var parts = state.selectedDate.split('-');
  label.textContent = '📅 ' + parts[0] + '年' + parseInt(parts[1], 10) + '月' + parseInt(parts[2], 10) + '日';

  var dayEvents = state.events.filter(function (e) { return e.date === state.selectedDate; });

  if (dayEvents.length === 0) {
    list.innerHTML = '<div class="empty-hint">📭 这天还没有事件<br><br>点击右上角 <b>"＋ 添加事件"</b> 来记录</div>';
    return;
  }

  list.innerHTML = dayEvents.map(function (e) {
    var cat = state.categories.find(function (c) { return c.id === e.categoryId; });
    var icon = cat ? cat.icon : '📌';
    var color = cat ? cat.color : '#999';
    var bgColor = color + '20';
    return '<div class="event-card" style="border-left-color:' + color + '" onclick="editEvent(\'' + e.id + '\')">' +
      '<div class="event-actions">' +
        '<button class="btn btn-xs btn-ghost" onclick="event.stopPropagation();editEvent(\'' + e.id + '\')" title="编辑">✏️</button>' +
        '<button class="btn btn-xs btn-ghost" style="color:var(--danger)" onclick="event.stopPropagation();confirmDeleteEvent(\'' + e.id + '\')" title="删除">🗑</button>' +
      '</div>' +
      '<div class="event-header">' +
        '<span class="event-icon" style="background:' + bgColor + '">' + icon + '</span>' +
        '<span class="event-title">' + escHtml(e.title) + '</span>' +
      '</div>' +
      (e.note ? '<div class="event-note">' + escHtml(e.note) + '</div>' : '') +
    '</div>';
  }).join('');
}

// ==================== 事件 CRUD ====================

function showAddEventForm() {
  state.editingEventId = null;
  document.getElementById('eventModalTitle').textContent = '➕ 添加事件';
  document.getElementById('eventId').value = '';
  document.getElementById('eventTitle').value = '';
  document.getElementById('eventDate').value = state.selectedDate || fmtDate(new Date());
  document.getElementById('eventNote').value = '';
  document.getElementById('deleteEventBtn').style.display = 'none';
  populateCategorySelect();
  document.getElementById('eventModal').style.display = 'flex';
  setTimeout(function () { document.getElementById('eventTitle').focus(); }, 100);
}

function editEvent(id) {
  var evt = state.events.find(function (e) { return e.id === id; });
  if (!evt) return;
  state.editingEventId = id;
  document.getElementById('eventModalTitle').textContent = '✏️ 编辑事件';
  document.getElementById('eventId').value = evt.id;
  document.getElementById('eventTitle').value = evt.title;
  document.getElementById('eventDate').value = evt.date;
  document.getElementById('eventNote').value = evt.note || '';
  document.getElementById('deleteEventBtn').style.display = 'inline-flex';
  populateCategorySelect(evt.categoryId);
  document.getElementById('eventModal').style.display = 'flex';
}

function closeEventModal() {
  document.getElementById('eventModal').style.display = 'none';
  state.editingEventId = null;
}

function saveEvent() {
  var title = document.getElementById('eventTitle').value.trim();
  var categoryId = document.getElementById('eventCategory').value;
  var date = document.getElementById('eventDate').value;
  var note = document.getElementById('eventNote').value.trim();

  if (!title) { toast('⚠️ 请输入事件标题'); document.getElementById('eventTitle').focus(); return; }
  if (!categoryId) { toast('⚠️ 请选择分类'); return; }
  if (!date) { toast('⚠️ 请选择日期'); return; }

  var data = loadData();

  if (state.editingEventId) {
    var idx = data.events.findIndex(function (e) { return e.id === state.editingEventId; });
    if (idx >= 0) {
      data.events[idx].title = title;
      data.events[idx].categoryId = categoryId;
      data.events[idx].date = date;
      data.events[idx].note = note;
      data.events[idx].updatedAt = new Date().toISOString();
    }
  } else {
    data.events.push({
      id: genId(),
      title: title,
      categoryId: categoryId,
      date: date,
      note: note,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  saveData(data);
  state.events = data.events;
  closeEventModal();
  renderAll();
  toast('✅ 已保存');
}

function confirmDeleteEvent(id) {
  if (!confirm('确定要删除这个事件吗？此操作不可撤销。')) return;
  var data = loadData();
  data.events = data.events.filter(function (e) { return e.id !== id; });
  saveData(data);
  state.events = data.events;
  renderAll();
  toast('🗑 已删除');
}

function deleteEvent() {
  if (!state.editingEventId) return;
  if (!confirm('确定要删除这个事件吗？此操作不可撤销。')) return;
  var data = loadData();
  data.events = data.events.filter(function (e) { return e.id !== state.editingEventId; });
  saveData(data);
  state.events = data.events;
  closeEventModal();
  renderAll();
  toast('🗑 已删除');
}

function populateCategorySelect(selectedId) {
  var sel = document.getElementById('eventCategory');
  sel.innerHTML = state.categories.map(function (c) {
    return '<option value="' + c.id + '"' + (c.id === selectedId ? ' selected' : '') + '>' +
      c.icon + ' ' + c.name +
      '</option>';
  }).join('');
}

// ==================== 分类管理 ====================

function showCategoryManager() {
  renderCategoryList();
  document.getElementById('categoryModal').style.display = 'flex';
}

function closeCategoryModal() {
  document.getElementById('categoryModal').style.display = 'none';
  var data = loadData();
  state.categories = data.categories;
  state.events = data.events;
  renderAll();
}

function renderCategoryList() {
  var list = document.getElementById('categoryList');
  if (state.categories.length === 0) {
    list.innerHTML = '<div class="empty-hint" style="padding:20px">还没有分类，在下方添加</div>';
    return;
  }
  list.innerHTML = state.categories.map(function (c) {
    return '<div class="category-item">' +
      '<span class="cat-icon">' + c.icon + '</span>' +
      '<span class="cat-name">' + escHtml(c.name) + '</span>' +
      '<span class="cat-color" style="background:' + c.color + '"></span>' +
      '<button class="btn btn-xs btn-ghost" onclick="editCategoryInline(\'' + c.id + '\')" title="编辑">✏️</button>' +
      '<button class="btn btn-xs btn-ghost" style="color:var(--danger)" onclick="confirmDeleteCategory(\'' + c.id + '\')" title="删除">🗑</button>' +
    '</div>';
  }).join('');
}

function addCategory() {
  var name = document.getElementById('newCatName').value.trim();
  var icon = document.getElementById('newCatIcon').value.trim() || '📌';
  var color = document.getElementById('newCatColor').value || '#4a90d9';

  if (!name) { toast('⚠️ 请输入分类名称'); return; }

  var data = loadData();
  data.categories.push({ id: genId(), name: name, icon: icon, color: color });
  saveData(data);
  state.categories = data.categories;

  document.getElementById('newCatName').value = '';
  document.getElementById('newCatIcon').value = '';
  renderCategoryList();
  toast('✅ 分类已添加');
}

function editCategoryInline(id) {
  var cat = state.categories.find(function (c) { return c.id === id; });
  if (!cat) return;

  var newName = prompt('分类名称：', cat.name);
  if (newName === null || !newName.trim()) return;
  cat.name = newName.trim();

  var newIcon = prompt('图标 emoji：', cat.icon);
  if (newIcon !== null && newIcon.trim()) cat.icon = newIcon.trim();

  var data = loadData();
  var idx = data.categories.findIndex(function (c) { return c.id === id; });
  if (idx >= 0) {
    data.categories[idx] = cat;
    saveData(data);
    state.categories = data.categories;
    renderCategoryList();
    toast('✅ 已更新');
  }
}

function confirmDeleteCategory(id) {
  var cat = state.categories.find(function (c) { return c.id === id; });
  if (!cat) return;
  if (!confirm('删除分类「' + cat.name + '」后，关联的事件将保留但分类会变为"其他"。确认删除？')) return;

  var data = loadData();
  var fallback = data.categories.find(function (c) { return c.id === 'other'; }) || data.categories.find(function (c) { return c.id !== id; });
  var fallbackId = fallback ? fallback.id : null;

  if (fallbackId) {
    data.events.forEach(function (e) {
      if (e.categoryId === id) e.categoryId = fallbackId;
    });
  }

  data.categories = data.categories.filter(function (c) { return c.id !== id; });
  saveData(data);
  state.categories = data.categories;
  state.events = data.events;
  renderCategoryList();
  renderAll();
  toast('🗑 分类已删除');
}

// ==================== 渲染入口 ====================

function renderAll() {
  renderCalendar();
  renderDetailPanel();
}
