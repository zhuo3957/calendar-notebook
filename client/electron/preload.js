const { contextBridge, ipcRenderer } = require('electron');

// 向页面暴露安全的桌面端接口
contextBridge.exposeInMainWorld('desktopApi', {
  saveFile: (filename, content) => ipcRenderer.invoke('save-file', { filename, content }),
});
