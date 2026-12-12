import { app, Menu, Tray, nativeImage } from 'electron'
export function makeTray(icon, open, run, quit, getWorkspaces) {
  const tray = new Tray(
    nativeImage.createFromPath(icon).resize({ width: 32, height: 32 }),
  )
  tray.setToolTip('Orbit · Workspace launcher')
  tray.on('click', () => open())
  const update = () =>
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: 'Open Orbit', click: () => open() },
        {
          label: 'Quick launch',
          submenu: getWorkspaces().map((w) => ({
            label: w.name.replaceAll('&', '&&'),
            enabled: w.items.some((i) => i.enabled),
            click: () => run(w.id),
          })),
        },
        { type: 'separator' },
        { label: 'Create workspace', click: () => open('new') },
        { label: 'Settings', click: () => open('settings') },
        { type: 'separator' },
        {
          label: 'Restart Orbit',
          click: () => {
            app.relaunch()
            quit()
          },
        },
        { label: 'Quit Orbit', click: quit },
      ]),
    )
  update()
  return { tray, update }
}
