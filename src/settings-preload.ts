import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('startupSettings', {
  read: () => ipcRenderer.invoke('settings:launch-at-login'),
  write: (enabled: boolean) => ipcRenderer.invoke('settings:launch-at-login', enabled),
});
