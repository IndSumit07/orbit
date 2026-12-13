const { contextBridge, ipcRenderer, webUtils } = require('electron')
const api = {}
for (const name of [
  'state',
  'library',
  'chromeProfiles',
  'layoutSupport',
  'ready',
  'hide',
  'close',
  'refresh',
  'save',
  'remove',
  'reorder',
  'duplicate',
  'prefs',
  'resetShortcuts',
  'launch',
  'launchItem',
  'browse',
  'manualAdd',
  'manualRemove',
  'export',
  'readImport',
  'import',
  'reset',
]) {
  api[name] = (...args) => ipcRenderer.invoke('orbit:' + name, ...args)
}
api.dropFiles = (files) =>
  ipcRenderer.invoke(
    'orbit:dropped',
    Array.from(files, (file) => webUtils.getPathForFile(file)),
  )
api.onEvent = (handler) => {
  const listener = (_event, payload) => handler(payload)
  ipcRenderer.on('orbit:event', listener)
  return () => ipcRenderer.removeListener('orbit:event', listener)
}
contextBridge.exposeInMainWorld('orbit', api)
