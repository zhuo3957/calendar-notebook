/* ============================================================
   data.js — localStorage 数据持久化
   ============================================================ */

var STORAGE_KEY = 'calendar_notebook_data';

var DEFAULT_CATEGORIES = [
  { id: 'hiking', name: '爬山', icon: '⛰️', color: '#4caf50' },
  { id: 'meal', name: '吃大餐', icon: '🍽️', color: '#ff9800' },
  { id: 'travel', name: '旅游', icon: '✈️', color: '#2196f3' },
  { id: 'sport', name: '运动', icon: '🏃', color: '#e91e63' },
  { id: 'study', name: '学习', icon: '📚', color: '#9c27b0' },
  { id: 'work', name: '工作', icon: '💼', color: '#607d8b' },
  { id: 'entertainment', name: '娱乐', icon: '🎮', color: '#ff5722' },
  { id: 'other', name: '其他', icon: '📌', color: '#795548' },
];

/**
 * 加载数据
 */
function loadData() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      var data = JSON.parse(raw);
      if (!data.categories || data.categories.length === 0) {
        data.categories = DEFAULT_CATEGORIES.map(function (c) { return Object.assign({}, c); });
      }
      return data;
    }
  } catch (e) {
    console.error('数据加载失败', e);
  }
  return { events: [], categories: DEFAULT_CATEGORIES.map(function (c) { return Object.assign({}, c); }) };
}

/**
 * 保存数据
 */
function saveData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data, null, 2));
}
