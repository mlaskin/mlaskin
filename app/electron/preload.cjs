const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('tabletMath', {
  getVersion: () => ipcRenderer.invoke('app:getVersion')
});
