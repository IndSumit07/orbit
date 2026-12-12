import { app } from 'electron'
export function syncStartup(settings) {
  if (app.isPackaged && !app.commandLine.hasSwitch('user-data-dir'))
    app.setLoginItemSettings({
      openAtLogin: settings.startup,
      path: process.execPath,
      args: ['--login'],
    })
}
