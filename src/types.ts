/**
 * 事件分类
 */
export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
}

/**
 * 日历事件
 */
export interface CalendarEvent {
  id: string;
  title: string;
  categoryId: string;
  date: string; // YYYY-MM-DD
  note?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * 完整数据
 */
export interface CalendarData {
  events: CalendarEvent[];
  categories: Category[];
}

/**
 * Webview 消息类型
 */
export type WebviewMessage =
  | { type: 'getData' }
  | { type: 'addEvent'; event: Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt'> }
  | { type: 'updateEvent'; event: CalendarEvent }
  | { type: 'deleteEvent'; id: string }
  | { type: 'addCategory'; category: Omit<Category, 'id'> }
  | { type: 'updateCategory'; category: Category }
  | { type: 'deleteCategory'; id: string }
  | { type: 'dataResponse'; data: CalendarData }
  | { type: 'exportData' }
  | { type: 'importData' };
