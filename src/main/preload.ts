import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  dbLoad: () => ipcRenderer.invoke('db:load'),
  dbSave: (data: object) => ipcRenderer.invoke('db:save', data),
  fsReadFile: (path: string) => ipcRenderer.invoke('fs:read-file', path),
  fsWriteFile: (path: string, content: string) => ipcRenderer.invoke('fs:write-file', { filePath: path, content }),
  fsListDir: (path: string) => ipcRenderer.invoke('fs:list-dir', path),
  fsRename: (oldPath: string, newPath: string) => ipcRenderer.invoke('fs:rename', { oldPath, newPath }),
  shellLaunch: (command: string) => ipcRenderer.invoke('shell:launch', { command }),
  shellOpenExternal: (url: string) => ipcRenderer.invoke('shell:open-external', url),
  notificationShow: (title: string, body: string) => ipcRenderer.invoke('notification:show', { title, body }),
  systemGetPaths: () => ipcRenderer.invoke('system:get-paths'),
  
  // Custom Window Controls
  windowMinimize: () => ipcRenderer.invoke('window:minimize'),
  windowMaximize: () => ipcRenderer.invoke('window:maximize'),
  windowClose: () => ipcRenderer.invoke('window:close'),
});
