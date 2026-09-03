const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopApi', {
  runDoctor: () => ipcRenderer.invoke('run-doctor'),
  checkContainer: (name) => ipcRenderer.invoke('check-container', name),
  startContainer: (name) => ipcRenderer.invoke('start-container', name),
  stopContainer: (name) => ipcRenderer.invoke('stop-container', name)
});
