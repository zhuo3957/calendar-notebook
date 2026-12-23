import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import { CalendarData, CalendarEvent, Category } from './types';

/**
 * 数据持久化管理
 * 数据存储在 workspace 根目录的 calendar-data.json 文件中
 */
export class DataStore {
  private data: CalendarData;
  private filePath: string | null = null;
  private static readonly DEFAULT_CATEGORIES: Category[] = [
    { id: 'hiking', name: '爬山', icon: '⛰️', color: '#4CAF50' },
    { id: 'meal', name: '吃大餐', icon: '🍽️', color: '#FF9800' },
    { id: 'travel', name: '旅游', icon: '✈️', color: '#2196F3' },
    { id: 'sport', name: '运动', icon: '🏃', color: '#E91E63' },
    { id: 'study', name: '学习', icon: '📚', color: '#9C27B0' },
    { id: 'work', name: '工作', icon: '💼', color: '#607D8B' },
    { id: 'other', name: '其他', icon: '📌', color: '#795548' },
  ];

  constructor() {
    this.data = { events: [], categories: [] };
  }

  /**
   * 初始化数据文件路径并加载数据
   */
  async initialize(): Promise<void> {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (workspaceFolders && workspaceFolders.length > 0) {
      this.filePath = path.join(workspaceFolders[0].uri.fsPath, 'calendar-data.json');
    } else {
      // 如果没有 workspace，使用全局存储
      const globalPath = vscode.workspace.workspaceFile?.fsPath
        ? path.dirname(vscode.workspace.workspaceFile.fsPath)
        : os.homedir();
      this.filePath = path.join(globalPath, 'calendar-data.json');
    }
    await this.load();
  }

  /**
   * 从文件加载数据
   */
  private async load(): Promise<void> {
    if (!this.filePath) { return; }
    try {
      if (fs.existsSync(this.filePath)) {
        const content = fs.readFileSync(this.filePath, 'utf-8');
        this.data = JSON.parse(content);
        // 迁移：确保 categories 存在
        if (!this.data.categories) {
          this.data.categories = [...DataStore.DEFAULT_CATEGORIES];
        }
      } else {
        // 首次使用，初始化默认分类
        this.data = {
          events: [],
          categories: [...DataStore.DEFAULT_CATEGORIES],
        };
        await this.save();
      }
    } catch (error) {
      console.error('加载数据失败:', error);
      this.data = {
        events: [],
        categories: [...DataStore.DEFAULT_CATEGORIES],
      };
    }
  }

  /**
   * 保存数据到文件
   */
  private async save(): Promise<void> {
    if (!this.filePath) { return; }
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (error) {
      console.error('保存数据失败:', error);
      throw error;
    }
  }

  /**
   * 获取所有数据
   */
  getData(): CalendarData {
    return this.data;
  }

  /**
   * 添加事件
   */
  async addEvent(event: Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt'>): Promise<CalendarEvent> {
    const now = new Date().toISOString();
    const newEvent: CalendarEvent = {
      ...event,
      id: this.generateId(),
      createdAt: now,
      updatedAt: now,
    };
    this.data.events.push(newEvent);
    await this.save();
    return newEvent;
  }

  /**
   * 更新事件
   */
  async updateEvent(event: CalendarEvent): Promise<CalendarEvent> {
    const index = this.data.events.findIndex(e => e.id === event.id);
    if (index === -1) {
      throw new Error(`事件不存在: ${event.id}`);
    }
    event.updatedAt = new Date().toISOString();
    this.data.events[index] = event;
    await this.save();
    return event;
  }

  /**
   * 删除事件
   */
  async deleteEvent(id: string): Promise<void> {
    const index = this.data.events.findIndex(e => e.id === id);
    if (index === -1) {
      throw new Error(`事件不存在: ${id}`);
    }
    this.data.events.splice(index, 1);
    await this.save();
  }

  /**
   * 添加分类
   */
  async addCategory(category: Omit<Category, 'id'>): Promise<Category> {
    const newCategory: Category = {
      ...category,
      id: this.generateId(),
    };
    this.data.categories.push(newCategory);
    await this.save();
    return newCategory;
  }

  /**
   * 更新分类
   */
  async updateCategory(category: Category): Promise<Category> {
    const index = this.data.categories.findIndex(c => c.id === category.id);
    if (index === -1) {
      throw new Error(`分类不存在: ${category.id}`);
    }
    this.data.categories[index] = category;
    await this.save();
    return category;
  }

  /**
   * 删除分类（同时清理关联事件）
   */
  async deleteCategory(id: string): Promise<void> {
    const index = this.data.categories.findIndex(c => c.id === id);
    if (index === -1) {
      throw new Error(`分类不存在: ${id}`);
    }
    // 将关联的事件移到"其他"分类
    const otherCategory = this.data.categories.find(c => c.id === 'other');
    const fallbackId = otherCategory ? 'other' : this.data.categories[0]?.id;
    if (fallbackId) {
      this.data.events.forEach(e => {
        if (e.categoryId === id) {
          e.categoryId = fallbackId;
        }
      });
    }
    this.data.categories.splice(index, 1);
    await this.save();
  }

  /**
   * 导出数据（返回 JSON 字符串）
   */
  exportData(): string {
    return JSON.stringify(this.data, null, 2);
  }

  /**
   * 导入数据
   */
  async importData(json: string): Promise<void> {
    const imported = JSON.parse(json) as CalendarData;
    if (!imported.events || !imported.categories) {
      throw new Error('无效的数据格式');
    }
    // 合并而不是替换
    this.data = imported;
    await this.save();
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
  }
}
