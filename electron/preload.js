const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('hassa', {
  isDesktop: true,
  loadDb: () => ipcRenderer.invoke('db:load'),
  saveDb: (bytes) => ipcRenderer.invoke('db:save', bytes),
  exportDb: () => ipcRenderer.invoke('db:export'),
  importDb: () => ipcRenderer.invoke('db:import'),
  openDataFolder: () => ipcRenderer.invoke('app:data-folder'),
  print: () => ipcRenderer.invoke('window:print'),
  serverInfo: () => ipcRenderer.invoke('server:info'),
  setServerKey: (key) => ipcRenderer.invoke('server:set-key', key),
  startServer: () => ipcRenderer.invoke('server:start'),
  stopServer: () => ipcRenderer.invoke('server:stop'),
  onServerRequest: (cb) => {
    const h = (_e, msg) => cb(msg)
    ipcRenderer.on('server:request', h)
    return () => ipcRenderer.removeListener('server:request', h)
  },
  replyServer: (id, ok, data, error) => ipcRenderer.send('server:reply', { id, ok, data, error })
})
