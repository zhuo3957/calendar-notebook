import * as vscode from 'vscode';
import { DataStore } from './dataStore';
import { CalendarPanel } from './calendarPanel';

let dataStore: DataStore | undefined;

/**
 * 扩展激活入口
 */
export async function activate(context: vscode.ExtensionContext): Promise<void> {
  console.log('日历记事本扩展已激活');

  // 初始化数据存储
  dataStore = new DataStore();
  await dataStore.initialize();

  // 注册命令：打开日历
  const openCalendarCmd = vscode.commands.registerCommand(
    'calendar-notebook.open',
    () => {
      if (!dataStore) {
        vscode.window.showErrorMessage('数据存储未初始化');
        return;
      }
      CalendarPanel.createOrShow(dataStore);
    }
  );

  context.subscriptions.push(openCalendarCmd);

  // 状态栏按钮
  const statusBarItem = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Right,
    100
  );
  statusBarItem.text = '$(calendar) 日历记事本';
  statusBarItem.tooltip = '打开日历记事本';
  statusBarItem.command = 'calendar-notebook.open';
  statusBarItem.show();
  context.subscriptions.push(statusBarItem);
}

/**
 * 扩展停用
 */
export function deactivate(): void {
  dataStore = undefined;
  CalendarPanel.currentPanel = undefined;
}
