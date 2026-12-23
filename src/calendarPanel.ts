import * as vscode from 'vscode';
import * as fs from 'fs';
import { CalendarData, CalendarEvent, Category } from './types';
import { DataStore } from './dataStore';

/**
 * 日历面板 - 管理 Webview 生命周期和消息通信
 */
export class CalendarPanel {
  public static currentPanel: CalendarPanel | undefined;
  private readonly _panel: vscode.WebviewPanel;
  private readonly _dataStore: DataStore;
  private _disposables: vscode.Disposable[] = [];

  private constructor(panel: vscode.WebviewPanel, dataStore: DataStore) {
    this._panel = panel;
    this._dataStore = dataStore;

    this._panel.webview.html = this._getHtmlContent();
    this._panel.webview.options = {
      enableScripts: true,
    };

    // 处理来自 webview 的消息
    this._panel.webview.onDidReceiveMessage(
      message => this._handleMessage(message),
      null,
      this._disposables
    );

    this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

    // 初始发送数据
    this._sendData();
  }

  /**
   * 创建或显示日历面板
   */
  public static createOrShow(dataStore: DataStore): void {
    const column = vscode.ViewColumn.One;

    if (CalendarPanel.currentPanel) {
      CalendarPanel.currentPanel._panel.reveal(column);
      CalendarPanel.currentPanel._sendData();
      return;
    }

    const panel = vscode.window.createWebviewPanel(
      'calendarNotebook',
      '日历记事本',
      column,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
      }
    );

    CalendarPanel.currentPanel = new CalendarPanel(panel, dataStore);
  }

  private dispose(): void {
    CalendarPanel.currentPanel = undefined;
    this._panel.dispose();
    while (this._disposables.length) {
      const d = this._disposables.pop();
      if (d) { d.dispose(); }
    }
  }

  /**
   * 发送完整数据到 webview
   */
  private _sendData(): void {
    this._panel.webview.postMessage({
      type: 'dataResponse',
      data: this._dataStore.getData(),
    });
  }

  /**
   * 处理 webview 发来的消息
   */
  private async _handleMessage(message: any): Promise<void> {
    try {
      switch (message.type) {
        case 'getData':
          this._sendData();
          break;

        case 'addEvent':
          await this._dataStore.addEvent(message.event);
          this._sendData();
          vscode.window.showInformationMessage('事件已添加 ✨');
          break;

        case 'updateEvent':
          await this._dataStore.updateEvent(message.event);
          this._sendData();
          break;

        case 'deleteEvent':
          await this._dataStore.deleteEvent(message.id);
          this._sendData();
          break;

        case 'addCategory':
          await this._dataStore.addCategory(message.category);
          this._sendData();
          break;

        case 'updateCategory':
          await this._dataStore.updateCategory(message.category);
          this._sendData();
          break;

        case 'deleteCategory':
          await this._dataStore.deleteCategory(message.id);
          this._sendData();
          break;

        case 'exportData': {
          const json = this._dataStore.exportData();
          const uri = await vscode.window.showSaveDialog({
            defaultUri: vscode.Uri.file('calendar-data.json'),
            filters: { 'JSON 文件': ['json'] },
          });
          if (uri) {
            fs.writeFileSync(uri.fsPath, json, 'utf-8');
            vscode.window.showInformationMessage('数据已导出 📁');
          }
          break;
        }

        case 'importData': {
          const uris = await vscode.window.showOpenDialog({
            canSelectMany: false,
            filters: { 'JSON 文件': ['json'] },
          });
          if (uris && uris.length > 0) {
            const json = fs.readFileSync(uris[0].fsPath, 'utf-8');
            await this._dataStore.importData(json);
            this._sendData();
            vscode.window.showInformationMessage('数据已导入 📥');
          }
          break;
        }
      }
    } catch (error: any) {
      vscode.window.showErrorMessage(`错误: ${error.message}`);
    }
  }

  /**
   * 生成完整的 HTML 内容
   */
  private _getHtmlContent(): string {
    return /* html */ `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>日历记事本</title>
<style>
${this._getCss()}
</style>
</head>
<body>
<div id="app">
  <!-- 顶部导航栏 -->
  <div class="toolbar">
    <div class="toolbar-title">📅 日历记事本</div>
    <div class="toolbar-actions">
      <button class="btn btn-outline" onclick="showStats()" title="统计面板">📊 统计</button>
      <button class="btn btn-outline" onclick="showCategoryManager()" title="管理分类">🏷️ 分类管理</button>
      <button class="btn btn-outline" onclick="exportData()" title="导出数据">📤 导出</button>
      <button class="btn btn-outline" onclick="importData()" title="导入数据">📥 导入</button>
    </div>
  </div>

  <!-- 主布局：左侧日历 + 右侧详情 -->
  <div class="main-layout">
    <!-- 左侧日历 -->
    <div class="calendar-section">
      <div class="calendar-header">
        <button class="nav-btn" onclick="prevMonth()">◀</button>
        <span class="month-year" id="monthYear"></span>
        <button class="nav-btn" onclick="nextMonth()">▶</button>
        <button class="btn btn-sm btn-outline" onclick="goToday()" style="margin-left:12px">今天</button>
      </div>
      <div class="calendar-grid" id="calendarGrid">
        <div class="day-header">日</div>
        <div class="day-header">一</div>
        <div class="day-header">二</div>
        <div class="day-header">三</div>
        <div class="day-header">四</div>
        <div class="day-header">五</div>
        <div class="day-header">六</div>
      </div>
    </div>

    <!-- 右侧详情面板 -->
    <div class="detail-section">
      <div class="detail-header">
        <span id="selectedDateLabel">选择日期</span>
        <button class="btn btn-primary btn-sm" onclick="showAddEventForm()">➕ 添加事件</button>
      </div>
      <div class="event-list" id="eventList">
        <div class="empty-hint">👆 点击日历中的日期查看当天事件</div>
      </div>
    </div>
  </div>
</div>

<!-- 事件编辑弹窗 -->
<div class="modal-overlay" id="eventModal" style="display:none">
  <div class="modal">
    <div class="modal-header">
      <span id="eventModalTitle">添加事件</span>
      <button class="close-btn" onclick="closeEventModal()">✕</button>
    </div>
    <div class="modal-body">
      <input type="hidden" id="eventId">
      <div class="form-group">
        <label>事件标题</label>
        <input type="text" id="eventTitle" placeholder="例如：吃火锅、爬香山...">
      </div>
      <div class="form-group">
        <label>分类标签</label>
        <select id="eventCategory"></select>
      </div>
      <div class="form-group">
        <label>日期</label>
        <input type="date" id="eventDate">
      </div>
      <div class="form-group">
        <label>备注</label>
        <textarea id="eventNote" rows="2" placeholder="可选备注..."></textarea>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-outline" onclick="closeEventModal()">取消</button>
      <button class="btn btn-primary" onclick="saveEvent()">保存</button>
      <button class="btn btn-danger" id="deleteEventBtn" style="display:none" onclick="deleteEvent()">删除</button>
    </div>
  </div>
</div>

<!-- 分类管理弹窗 -->
<div class="modal-overlay" id="categoryModal" style="display:none">
  <div class="modal">
    <div class="modal-header">
      <span>🏷️ 分类管理</span>
      <button class="close-btn" onclick="closeCategoryModal()">✕</button>
    </div>
    <div class="modal-body">
      <div id="categoryList"></div>
      <div class="category-add-form">
        <input type="text" id="newCatName" placeholder="分类名称">
        <input type="text" id="newCatIcon" placeholder="图标 emoji" style="width:80px">
        <input type="color" id="newCatColor" value="#4CAF50" style="width:40px;height:32px">
        <button class="btn btn-primary btn-sm" onclick="addCategory()">添加</button>
      </div>
    </div>
  </div>
</div>

<!-- 统计面板弹窗 -->
<div class="modal-overlay" id="statsModal" style="display:none">
  <div class="modal modal-lg">
    <div class="modal-header">
      <span>📊 年度统计</span>
      <button class="close-btn" onclick="closeStatsModal()">✕</button>
    </div>
    <div class="modal-body">
      <div class="stats-year-selector">
        <button class="nav-btn" onclick="changeStatsYear(-1)">◀</button>
        <span class="stats-year" id="statsYear">2026</span>
        <button class="nav-btn" onclick="changeStatsYear(1)">▶</button>
      </div>
      <div id="statsContent"></div>
    </div>
  </div>
</div>

<script>
${this._getJs()}
</script>
</body>
</html>`;
  }

  private _getCss(): string {
    return /* css */ `
:root {
  --bg: var(--vscode-editor-background, #ffffff);
  --bg-secondary: var(--vscode-sideBar-background, #f5f5f5);
  --bg-hover: var(--vscode-list-hoverBackground, #e8e8e8);
  --border: var(--vscode-panel-border, #e0e0e0);
  --text: var(--vscode-editor-foreground, #333333);
  --text-secondary: var(--vscode-descriptionForeground, #666666);
  --text-muted: var(--vscode-disabledForeground, #999999);
  --primary: var(--vscode-button-background, #0078d4);
  --primary-hover: var(--vscode-button-hoverBackground, #106ebe);
  --danger: #d32f2f;
  --radius: 8px;
  --shadow: 0 2px 12px rgba(0,0,0,0.15);
  --today-bg: var(--vscode-textBlockQuote-background, #e3f2fd);
  --selected-bg: var(--vscode-list-activeSelectionBackground, #bbdefb);
  --event-dot-size: 7px;
  --input-bg: var(--vscode-input-background, #ffffff);
  --input-fg: var(--vscode-input-foreground, #333333);
  --input-border: var(--vscode-input-border, #e0e0e0);
  --focus-border: var(--vscode-focusBorder, #0078d4);
}

* { margin: 0; padding: 0; box-sizing: border-box; }

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  font-size: 14px;
  color: var(--text);
  background: var(--bg);
  line-height: 1.5;
  overflow: hidden;
  height: 100vh;
}

/* 工具栏 */
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border);
  background: var(--bg-secondary);
  flex-shrink: 0;
}
.toolbar-title {
  font-size: 16px;
  font-weight: 600;
}
.toolbar-actions {
  display: flex;
  gap: 8px;
}

/* 按钮 */
.btn {
  padding: 6px 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg);
  color: var(--text);
  cursor: pointer;
  font-size: 13px;
  transition: all 0.15s;
  white-space: nowrap;
}
.btn:hover { background: var(--bg-hover); }
.btn-primary { background: var(--primary); color: #fff; border-color: var(--primary); }
.btn-primary:hover { background: var(--primary-hover); }
.btn-danger { color: var(--danger); border-color: var(--danger); }
.btn-danger:hover { background: #ffebee; }
.btn-outline { border-color: var(--border); background: transparent; }
.btn-sm { padding: 4px 10px; font-size: 12px; }
.nav-btn {
  width: 32px; height: 32px;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: var(--bg);
  cursor: pointer;
  font-size: 14px;
  display: flex; align-items: center; justify-content: center;
  transition: all 0.15s;
}
.nav-btn:hover { background: var(--bg-hover); }
.close-btn {
  background: none; border: none;
  font-size: 20px; cursor: pointer;
  color: var(--text-secondary);
  padding: 4px 8px;
  line-height: 1;
}
.close-btn:hover { color: var(--text); }

/* 主布局 */
.main-layout {
  display: flex;
  height: calc(100vh - 53px);
  overflow: hidden;
}

/* 日历部分 */
.calendar-section {
  flex: 1;
  min-width: 400px;
  max-width: 600px;
  padding: 16px;
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
}
.calendar-header {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-bottom: 12px;
}
.month-year {
  font-size: 18px;
  font-weight: 600;
  min-width: 140px;
  text-align: center;
}

/* 日历网格 */
.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
  flex: 1;
}
.day-header {
  text-align: center;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  padding: 6px 0;
}
.day-cell {
  position: relative;
  text-align: center;
  padding: 6px 4px;
  border-radius: var(--radius);
  cursor: pointer;
  min-height: 70px;
  transition: background 0.15s;
  border: 2px solid transparent;
}
.day-cell:hover { background: var(--bg-hover); }
.day-cell.other-month { color: var(--text-muted); }
.day-cell.today { background: var(--today-bg); border-color: var(--primary); }
.day-cell.selected { background: var(--selected-bg); }
.day-cell .day-num {
  font-size: 13px;
  font-weight: 500;
  margin-bottom: 4px;
}
.day-cell.today .day-num {
  background: var(--primary);
  color: #fff;
  border-radius: 50%;
  width: 24px; height: 24px;
  display: inline-flex; align-items: center; justify-content: center;
}
.day-cell .day-dots {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 3px;
}
.day-cell .day-dot {
  width: var(--event-dot-size);
  height: var(--event-dot-size);
  border-radius: 50%;
  flex-shrink: 0;
}

/* 详情面板 */
.detail-section {
  flex: 1;
  min-width: 280px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}
.detail-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border);
}
.detail-header span {
  font-size: 16px;
  font-weight: 600;
}

/* 事件列表 */
.event-list {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.empty-hint {
  text-align: center;
  color: var(--text-muted);
  padding: 40px 20px;
  font-size: 14px;
}
.event-card {
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg);
  transition: all 0.15s;
  cursor: pointer;
  position: relative;
}
.event-card:hover {
  box-shadow: 0 1px 4px rgba(0,0,0,0.08);
}
.event-card .event-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.event-card .event-icon {
  font-size: 20px;
  width: 28px; height: 28px;
  display: flex; align-items: center; justify-content: center;
  border-radius: 6px;
}
.event-card .event-title {
  font-weight: 600;
  font-size: 14px;
}
.event-card .event-note {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 4px;
}
.event-card .event-actions {
  position: absolute;
  top: 8px;
  right: 8px;
  display: none;
  gap: 4px;
}
.event-card:hover .event-actions {
  display: flex;
}
.event-card .event-actions button {
  padding: 2px 6px;
  font-size: 11px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--bg);
  cursor: pointer;
}
.event-card .event-actions button:hover { background: var(--bg-hover); }

/* 弹窗 */
.modal-overlay {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.4);
  display: flex; align-items: center; justify-content: center;
  z-index: 1000;
}
.modal {
  background: var(--bg);
  border-radius: 12px;
  box-shadow: var(--shadow);
  width: 420px;
  max-width: 90vw;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.modal-lg { width: 560px; }
.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);
  font-weight: 600;
  font-size: 15px;
}
.modal-body {
  padding: 20px;
  overflow-y: auto;
  flex: 1;
}
.modal-footer {
  padding: 12px 20px;
  border-top: 1px solid var(--border);
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

/* 表单 */
.form-group { margin-bottom: 14px; }
.form-group label {
  display: block;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  margin-bottom: 4px;
}
.form-group input,
.form-group select,
.form-group textarea {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--input-border);
  border-radius: 6px;
  font-size: 13px;
  font-family: inherit;
  background: var(--input-bg);
  color: var(--input-fg);
}
.form-group input:focus,
.form-group select:focus,
.form-group textarea:focus {
  outline: 2px solid var(--focus-border);
  outline-offset: -2px;
}
.form-group textarea { resize: vertical; min-height: 40px; }
.form-group select option {
  padding: 4px;
}

/* 分类列表 */
.category-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: 6px;
  margin-bottom: 6px;
}
.category-item .cat-icon {
  font-size: 20px;
  width: 32px; text-align: center;
}
.category-item .cat-name { flex: 1; font-weight: 500; }
.category-item .cat-color {
  width: 20px; height: 20px;
  border-radius: 50%;
  border: 2px solid var(--border);
}
.category-item .cat-actions {
  display: flex; gap: 4px;
}
.category-add-form {
  display: flex;
  gap: 6px;
  margin-top: 12px;
  align-items: center;
}
.category-add-form input[type="text"] {
  flex: 1;
  padding: 6px 8px;
  border: 1px solid var(--border);
  border-radius: 6px;
  font-size: 13px;
}

/* 统计 */
.stats-year-selector {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin-bottom: 20px;
}
.stats-year {
  font-size: 20px;
  font-weight: 600;
  min-width: 80px;
  text-align: center;
}
.stats-summary {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  margin-bottom: 20px;
}
.stats-card {
  text-align: center;
  padding: 16px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg-secondary);
}
.stats-card .stats-num {
  font-size: 28px;
  font-weight: 700;
  color: var(--primary);
}
.stats-card .stats-label {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 4px;
}
.stats-bar-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.stats-bar-item {
  display: flex;
  align-items: center;
  gap: 10px;
}
.stats-bar-label {
  width: 80px;
  text-align: right;
  font-size: 13px;
  font-weight: 500;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  justify-content: flex-end;
}
.stats-bar-track {
  flex: 1;
  height: 24px;
  background: var(--bg-secondary);
  border-radius: 12px;
  overflow: hidden;
  position: relative;
}
.stats-bar-fill {
  height: 100%;
  border-radius: 12px;
  transition: width 0.5s ease;
  min-width: 4px;
}
.stats-bar-count {
  width: 36px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
  flex-shrink: 0;
}

/* 颜色选择下拉中的色块 */
select option {
  padding: 6px;
}
`;
  }

  private _getJs(): string {
    return /* js */ `
// ========== 全局状态 ==========
const vscode = acquireVsCodeApi();
let state = {
  events: [],
  categories: [],
  selectedDate: null,
  currentYear: new Date().getFullYear(),
  currentMonth: new Date().getMonth(),
  editingEventId: null,
  statsYear: new Date().getFullYear(),
};

// ========== 消息通信 ==========
window.addEventListener('message', event => {
  const msg = event.data;
  if (msg.type === 'dataResponse') {
    state.events = msg.data.events || [];
    state.categories = msg.data.categories || [];
    renderAll();
  }
});

function postMessage(msg) {
  vscode.postMessage(msg);
}

// 初始请求数据
postMessage({ type: 'getData' });

// ========== 渲染函数 ==========
function renderAll() {
  renderCalendar();
  renderDetailPanel();
}

// ---------- 日历渲染 ----------
function renderCalendar() {
  const grid = document.getElementById('calendarGrid');
  // 先清除除 day-header 外的所有子元素
  const headers = grid.querySelectorAll('.day-header');
  grid.innerHTML = '';
  headers.forEach(h => grid.appendChild(h.cloneNode(true)));

  document.getElementById('monthYear').textContent =
    state.currentYear + '年 ' + (state.currentMonth + 1) + '月';

  const firstDay = new Date(state.currentYear, state.currentMonth, 1);
  const lastDay = new Date(state.currentYear, state.currentMonth + 1, 0);
  const startDayOfWeek = firstDay.getDay(); // 0=Sun
  const daysInMonth = lastDay.getDate();
  const daysInPrevMonth = new Date(state.currentYear, state.currentMonth, 0).getDate();

  const today = new Date();
  const todayStr = fmtDate(today);

  // 获取每月的总格子数（补齐到7的倍数，最少显示35格或42格）
  const totalCells = Math.max(35, Math.ceil((startDayOfWeek + daysInMonth) / 7) * 7);

  for (let i = 0; i < totalCells; i++) {
    const cell = document.createElement('div');
    cell.className = 'day-cell';

    let date, isOtherMonth = false;
    if (i < startDayOfWeek) {
      // 上个月的日期
      const day = daysInPrevMonth - startDayOfWeek + i + 1;
      const m = state.currentMonth === 0 ? 11 : state.currentMonth - 1;
      const y = state.currentMonth === 0 ? state.currentYear - 1 : state.currentYear;
      date = fmtDate(new Date(y, m, day));
      isOtherMonth = true;
    } else if (i >= startDayOfWeek + daysInMonth) {
      // 下个月的日期
      const day = i - startDayOfWeek - daysInMonth + 1;
      const m = state.currentMonth === 11 ? 0 : state.currentMonth + 1;
      const y = state.currentMonth === 11 ? state.currentYear + 1 : state.currentYear;
      date = fmtDate(new Date(y, m, day));
      isOtherMonth = true;
    } else {
      const day = i - startDayOfWeek + 1;
      date = fmtDate(new Date(state.currentYear, state.currentMonth, day));
    }

    if (isOtherMonth) { cell.classList.add('other-month'); }
    if (date === todayStr) { cell.classList.add('today'); }
    if (date === state.selectedDate) { cell.classList.add('selected'); }

    const dayNum = parseInt(date.split('-')[2]);
    cell.innerHTML = '<div class="day-num">' + dayNum + '</div><div class="day-dots"></div>';
    cell.setAttribute('data-date', date);
    cell.onclick = () => selectDate(date);

    // 渲染事件点
    const dots = cell.querySelector('.day-dots');
    const dayEvents = state.events.filter(e => e.date === date);
    dayEvents.forEach(e => {
      const cat = state.categories.find(c => c.id === e.categoryId);
      const dot = document.createElement('span');
      dot.className = 'day-dot';
      dot.style.backgroundColor = cat ? cat.color : '#999';
      dot.title = e.title;
      dots.appendChild(dot);
    });

    grid.appendChild(cell);
  }
}

// ---------- 详情面板 ----------
function renderDetailPanel() {
  const label = document.getElementById('selectedDateLabel');
  const list = document.getElementById('eventList');

  if (!state.selectedDate) {
    label.textContent = '选择日期';
    list.innerHTML = '<div class="empty-hint">👆 点击日历中的日期查看当天事件</div>';
    return;
  }

  const [y, m, d] = state.selectedDate.split('-');
  label.textContent = '📅 ' + y + '年' + parseInt(m) + '月' + parseInt(d) + '日';

  const dayEvents = state.events.filter(e => e.date === state.selectedDate);

  if (dayEvents.length === 0) {
    list.innerHTML = '<div class="empty-hint">📭 这天还没有事件<br>点击右上角 "添加事件" 来记录</div>';
    return;
  }

  list.innerHTML = dayEvents.map(e => {
    const cat = state.categories.find(c => c.id === e.categoryId);
    const icon = cat ? cat.icon : '📌';
    const color = cat ? cat.color : '#999';
    const bgColor = color + '18';
    return '<div class="event-card" onclick="editEvent(\'' + e.id + '\')">' +
      '<div class="event-actions">' +
        '<button onclick="event.stopPropagation();editEvent(\'' + e.id + '\')">✏️</button>' +
        '<button onclick="event.stopPropagation();confirmDeleteEvent(\'' + e.id + '\')">🗑️</button>' +
      '</div>' +
      '<div class="event-header">' +
        '<span class="event-icon" style="background:' + bgColor + '">' + icon + '</span>' +
        '<span class="event-title">' + escapeHtml(e.title) + '</span>' +
      '</div>' +
      (e.note ? '<div class="event-note">' + escapeHtml(e.note) + '</div>' : '') +
    '</div>';
  }).join('');
}

// ========== 日历导航 ==========
function prevMonth() {
  if (state.currentMonth === 0) {
    state.currentMonth = 11;
    state.currentYear--;
  } else {
    state.currentMonth--;
  }
  renderCalendar();
}

function nextMonth() {
  if (state.currentMonth === 11) {
    state.currentMonth = 0;
    state.currentYear++;
  } else {
    state.currentMonth++;
  }
  renderCalendar();
}

function goToday() {
  const today = new Date();
  state.currentYear = today.getFullYear();
  state.currentMonth = today.getMonth();
  selectDate(fmtDate(today));
}

function selectDate(dateStr) {
  state.selectedDate = dateStr;
  // 如果点击的是其他月份的日期，自动跳转到对应月份
  const [y, m] = dateStr.split('-').map(Number);
  const clickedYear = y;
  const clickedMonth = m - 1;
  if (clickedYear !== state.currentYear || clickedMonth !== state.currentMonth) {
    state.currentYear = clickedYear;
    state.currentMonth = clickedMonth;
  }
  renderAll();
}

// ========== 事件 CRUD ==========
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
  document.getElementById('eventTitle').focus();
}

function editEvent(id) {
  const evt = state.events.find(e => e.id === id);
  if (!evt) { return; }
  state.editingEventId = id;
  document.getElementById('eventModalTitle').textContent = '✏️ 编辑事件';
  document.getElementById('eventId').value = evt.id;
  document.getElementById('eventTitle').value = evt.title;
  document.getElementById('eventDate').value = evt.date;
  document.getElementById('eventNote').value = evt.note || '';
  document.getElementById('deleteEventBtn').style.display = 'inline-block';
  populateCategorySelect(evt.categoryId);
  document.getElementById('eventModal').style.display = 'flex';
}

function closeEventModal() {
  document.getElementById('eventModal').style.display = 'none';
  state.editingEventId = null;
}

function saveEvent() {
  const title = document.getElementById('eventTitle').value.trim();
  const categoryId = document.getElementById('eventCategory').value;
  const date = document.getElementById('eventDate').value;
  const note = document.getElementById('eventNote').value.trim();

  if (!title) { alert('请输入事件标题'); return; }
  if (!categoryId) { alert('请选择分类'); return; }
  if (!date) { alert('请选择日期'); return; }

  if (state.editingEventId) {
    const evt = state.events.find(e => e.id === state.editingEventId);
    if (evt) {
      evt.title = title;
      evt.categoryId = categoryId;
      evt.date = date;
      evt.note = note;
      postMessage({ type: 'updateEvent', event: evt });
    }
  } else {
    postMessage({
      type: 'addEvent',
      event: { title, categoryId, date, note }
    });
  }

  closeEventModal();
}

function confirmDeleteEvent(id) {
  if (confirm('确定要删除这个事件吗？')) {
    postMessage({ type: 'deleteEvent', id });
  }
}

function deleteEvent() {
  if (state.editingEventId && confirm('确定要删除这个事件吗？')) {
    postMessage({ type: 'deleteEvent', id: state.editingEventId });
    closeEventModal();
  }
}

function populateCategorySelect(selectedId) {
  const sel = document.getElementById('eventCategory');
  sel.innerHTML = state.categories.map(c =>
    '<option value="' + c.id + '"' + (c.id === selectedId ? ' selected' : '') + '>' +
    c.icon + ' ' + c.name +
    '</option>'
  ).join('');
}

// ========== 分类管理 ==========
function showCategoryManager() {
  renderCategoryList();
  document.getElementById('categoryModal').style.display = 'flex';
}

function closeCategoryModal() {
  document.getElementById('categoryModal').style.display = 'none';
}

function renderCategoryList() {
  const list = document.getElementById('categoryList');
  list.innerHTML = state.categories.map(c =>
    '<div class="category-item">' +
      '<span class="cat-icon">' + c.icon + '</span>' +
      '<span class="cat-name">' + escapeHtml(c.name) + '</span>' +
      '<span class="cat-color" style="background:' + c.color + '"></span>' +
      '<div class="cat-actions">' +
        '<button class="btn btn-sm btn-outline" onclick="editCategoryForm(\'' + c.id + '\')">✏️</button>' +
        '<button class="btn btn-sm btn-outline" onclick="confirmDeleteCategory(\'' + c.id + '\')" style="color:var(--danger)">🗑️</button>' +
      '</div>' +
    '</div>'
  ).join('');
}

function addCategory() {
  const name = document.getElementById('newCatName').value.trim();
  const icon = document.getElementById('newCatIcon').value.trim() || '📌';
  const color = document.getElementById('newCatColor').value || '#4CAF50';

  if (!name) { alert('请输入分类名称'); return; }

  postMessage({ type: 'addCategory', category: { name, icon, color } });

  document.getElementById('newCatName').value = '';
  document.getElementById('newCatIcon').value = '';
}

function editCategoryForm(id) {
  const cat = state.categories.find(c => c.id === id);
  if (!cat) { return; }
  const newName = prompt('分类名称:', cat.name);
  if (newName !== null && newName.trim()) {
    cat.name = newName.trim();
    const newIcon = prompt('图标 emoji:', cat.icon);
    if (newIcon !== null && newIcon.trim()) { cat.icon = newIcon.trim(); }
    postMessage({ type: 'updateCategory', category: cat });
  }
}

function confirmDeleteCategory(id) {
  if (confirm('删除该分类后，关联的事件将移到"其他"分类。确认删除？')) {
    postMessage({ type: 'deleteCategory', id });
  }
}

// ========== 统计面板 ==========
function showStats() {
  document.getElementById('statsYear').textContent = state.statsYear;
  renderStats();
  document.getElementById('statsModal').style.display = 'flex';
}

function closeStatsModal() {
  document.getElementById('statsModal').style.display = 'none';
}

function changeStatsYear(delta) {
  state.statsYear += delta;
  document.getElementById('statsYear').textContent = state.statsYear;
  renderStats();
}

function renderStats() {
  const container = document.getElementById('statsContent');
  const yearEvents = state.events.filter(e => e.date.startsWith(state.statsYear + '-'));
  const total = yearEvents.length;

  // 按分类统计
  const counts = {};
  yearEvents.forEach(e => {
    counts[e.categoryId] = (counts[e.categoryId] || 0) + 1;
  });

  const maxCount = Math.max(1, ...Object.values(counts));

  // 汇总卡片
  const catCount = Object.keys(counts).length;
  let topCat = { name: '无', icon: '📌', count: 0 };
  Object.entries(counts).forEach(([catId, count]) => {
    if (count > topCat.count) {
      const cat = state.categories.find(c => c.id === catId);
      topCat = { name: cat ? cat.name : '未知', icon: cat ? cat.icon : '📌', count };
    }
  });

  let html = '<div class="stats-summary">' +
    '<div class="stats-card"><div class="stats-num">' + total + '</div><div class="stats-label">总事件数</div></div>' +
    '<div class="stats-card"><div class="stats-num">' + catCount + '</div><div class="stats-label">涉及分类</div></div>' +
    '<div class="stats-card"><div class="stats-num">' + topCat.icon + '</div><div class="stats-label">最多：' + escapeHtml(topCat.name) + ' (' + topCat.count + '次)</div></div>' +
    '<div class="stats-card"><div class="stats-num">' + (total > 0 ? (total / 12).toFixed(1) : '0') + '</div><div class="stats-label">月均事件</div></div>' +
  '</div>';

  // 柱状图
  if (total > 0) {
    html += '<div class="stats-bar-list">';
    state.categories.forEach(cat => {
      const count = counts[cat.id] || 0;
      const pct = Math.round((count / maxCount) * 100);
      html += '<div class="stats-bar-item">' +
        '<span class="stats-bar-label">' + cat.icon + ' ' + escapeHtml(cat.name) + '</span>' +
        '<div class="stats-bar-track">' +
          '<div class="stats-bar-fill" style="width:' + pct + '%;background:' + cat.color + '"></div>' +
        '</div>' +
        '<span class="stats-bar-count">' + count + ' 次</span>' +
      '</div>';
    });
    html += '</div>';
  } else {
    html += '<div class="empty-hint">📭 ' + state.statsYear + ' 年还没有记录事件</div>';
  }

  container.innerHTML = html;
}

// ========== 数据导入导出 ==========
function exportData() { postMessage({ type: 'exportData' }); }
function importData() { postMessage({ type: 'importData' }); }

// ========== 工具函数 ==========
function fmtDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ========== 键盘快捷键 ==========
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeEventModal();
    closeCategoryModal();
    closeStatsModal();
  }
  // 左右箭头切换月份
  if (e.ctrlKey && e.key === 'ArrowLeft') { e.preventDefault(); prevMonth(); }
  if (e.ctrlKey && e.key === 'ArrowRight') { e.preventDefault(); nextMonth(); }
});

// ========== 点击弹窗遮罩关闭 ==========
document.getElementById('eventModal').addEventListener('click', function(e) {
  if (e.target === this) { closeEventModal(); }
});
document.getElementById('categoryModal').addEventListener('click', function(e) {
  if (e.target === this) { closeCategoryModal(); }
});
document.getElementById('statsModal').addEventListener('click', function(e) {
  if (e.target === this) { closeStatsModal(); }
});
`;
  }
}
