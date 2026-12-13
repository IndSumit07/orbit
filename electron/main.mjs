import {
  app,
  BrowserWindow,
  screen,
  nativeTheme,
  Notification,
  ipcMain,
  dialog,
} from 'electron'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { readFile, writeFile, stat } from 'node:fs/promises'
import { launchSequence } from './launch-sequence.mjs'
import { copyWorkspace, layoutPlan } from './layouts.mjs'
import { placementWorker, placementQueue } from './placement.mjs'
import { supportKey, unsupportedTarget, observe, constraints, filterPlan, previousFailures } from './layout-support.mjs'
import {
  defaults,
  workspace,
  preferences,
  item,
  parseBackup,
  starters,
} from './model.mjs'
import {
  discover,
  pickApplications,
  fromPath,
  launchBatch,
  windowTarget,
  activePaths,
  minimizeExisting,
} from './windows.mjs'
import { openStores } from './storage.mjs'
import { shortcutManager } from './shortcuts.mjs'
import { syncStartup } from './startup.mjs'
import { makeTray } from './tray.mjs'
import { preferDesktopApps, starterIds } from './desktop-apps.mjs'
import { chromeProfiles } from './chrome.mjs'
const base = path.dirname(fileURLToPath(import.meta.url))
const production = pathToFileURL(path.join(base, '../dist/index.html')).href
const page =
  !app.isPackaged && process.env.ORBIT_DEV_URL === 'http://127.0.0.1:5173'
    ? process.env.ORBIT_DEV_URL + '/'
    : production
let win,
  store,
  cache,
  tray,
  shortcuts,
  refreshing,
  quitting = false,
  shortcutWarning = '',
  pendingImport,
  loaded = false,
  pendingView = 'home',
  events = [],
  active = new Set()
let library = [],
  pickedIcons = new Map()
const ws = () => store.get('workspaces'),
  settings = () => ({ ...defaults, ...store.get('settings') })
const emit = (event, data) => {
  if (win && !win.isDestroyed() && loaded)
    win.webContents.send('orbit:event', { event, data })
}
const appLibrary = () => library
const indexVersion = 2
function updateStarters() {
  const workspaces = ws()
  const pending = store.get('starterWebIds') ?? starterIds(workspaces)
  if (!pending.length && store.has('starterWebIds')) return
  const updated = preferDesktopApps(workspaces, pending, library)
  const remaining = new Set(starterIds(updated))
  store.set({
    workspaces: updated,
    starterWebIds: pending.filter((id) => remaining.has(id)),
  })
}
function indexLibrary() {
  library = [
    ...new Map(
      [...cache.get('entries'), ...store.get('manual')].map((i) => [
        i.target.toLowerCase(),
        i,
      ]),
    ).values(),
  ]
  if (cache.get('version') === indexVersion) updateStarters()
}
function cachePicks(entries) {
  for (const { target, icon, resolved, appMode } of entries)
    if (icon || resolved)
      pickedIcons.set(target, { icon, resolved: resolved || '', appMode })
  pickedIcons = new Map([...pickedIcons].slice(-1000))
  cache.set('pickedIcons', [...pickedIcons])
  return entries
}
const summary = () => ({
  workspaces: ws().map((w) => ({
    ...w,
    items: w.items.map((i) => ({
      ...i,
      icon: pickedIcons.get(i.target)?.icon,
      appMode:
        library.find((app) => app.target === i.target)?.appMode ??
        pickedIcons.get(i.target)?.appMode,
    })),
  })),
  settings: settings(),
  manual: store.get('manual'),
  stats: store.get('stats'),
  recentItems: store.get('recentItems'),
  activity: store.get('activity'),
  updated: cache.get('updated'),
  indexing: Boolean(refreshing),
  warning: shortcutWarning,
  busy: [...active],
  progress: events,
  systemDark: nativeTheme.shouldUseDarkColors,
})
function changed() {
  emit('state', summary())
}
function bind(p, list, strict = true) {
  const conflicts = shortcuts.apply(p, list, strict)
  shortcutWarning = conflicts.length
    ? 'Shortcut unavailable: ' +
      conflicts.join(', ') +
      '. Change it in Settings.'
    : ''
}
function saveWs(list) {
  if (list.length > 200) throw Error('The library supports 200 workspaces.')
  bind(settings(), list)
  const pending = store.get('starterWebIds') ?? starterIds(ws())
  store.set('workspaces', preferDesktopApps(list, pending, library))
  tray.update()
  changed()
}
function quit() {
  quitting = true
  app.quit()
}
function hide() {
  win?.hide()
}
function open(view = 'home') {
  if (!win || win.isDestroyed()) return
  const { workArea: a } = screen.getDisplayNearestPoint(
    screen.getCursorScreenPoint(),
  )
  const width = Math.min(890, a.width),
    height = Math.min(680, a.height)
  win.setBounds({
    x: Math.round(a.x + (a.width - width) / 2),
    y: Math.round(a.y + (a.height - height) / 2),
    width,
    height,
  })
  win.show()
  win.focus()
  pendingView = view
  emit('open', view)
}
function toggle() {
  win?.isVisible() && win.isFocused() ? hide() : open()
}
function applyAppearance(p) {
  nativeTheme.themeSource = 'system'
  const light =
    p.theme === 'light' ||
    (p.theme === 'system' && !nativeTheme.shouldUseDarkColors)
  const acrylic = p.transparency && Number(os.release().split('.')[2]) >= 22621
  try {
    win.setBackgroundMaterial(acrylic ? 'acrylic' : 'none')
  } catch {}
  win.setBackgroundColor(acrylic ? '#00000000' : light ? '#f3f2f7' : '#131418')
}
async function refresh() {
  if (refreshing) return refreshing
  refreshing = (async () => {
    const entries = await discover()
    cache.set({ entries, updated: Date.now(), version: indexVersion })
    indexLibrary()
    emit('library', appLibrary())
    return entries.length
  })()
  changed()
  try {
    return await refreshing
  } finally {
    refreshing = undefined
    changed()
  }
}
function getW(id) {
  const w = ws().find((w) => w.id === id)
  if (!w) throw Error('Workspace no longer exists.')
  return w
}
function getItem(id) {
  const found = [...appLibrary(), ...ws().flatMap((w) => w.items)].find(
    (i) => i.id === id,
  )
  if (!found) throw Error('Item no longer exists.')
  return found
}
function workArea() {
  const {workArea,scaleFactor}=screen.getPrimaryDisplay()
  return {width:Math.round(workArea.width*scaleFactor),height:Math.round(workArea.height*scaleFactor)}
}

// Resolve from the validated item rather than trusting a renderer-supplied path.
async function resolveLayouts(items, observations, probe) {
  const area=workArea()
  const targets=new Map(), support=new Map(), checks=new Map()
  await Promise.all(items.map(async entry=>{
    if (!entry.enabled || ['file','folder'].includes(entry.type)) return
    const target=await windowTarget(entry).catch(()=>null)
    let reason=unsupportedTarget(target)
    if (!reason && probe && entry.type!=='website' && target.reuse) {
      const key=target.store || target.path
      if (!checks.has(key)) checks.set(key,probe.inspect(target))
      const state=await checks.get(key)
      if (state==='fixed') reason='Fixed-size window'
    }
    const rule=constraints(entry.type==='website' ? undefined : observations[supportKey(entry)],area)
    if (reason) rule.reason=reason
    support.set(entry.id,rule)
    if (!rule.reason) targets.set(entry.id,target)
  }))
  return {targets,support}
}

async function layoutSupport({items,retry}) {
  if (!Array.isArray(items) || items.length>100) throw Error('Invalid layout items.')
  const invalid=[]
  const entries=items.flatMap(input=>{
    try {
      if (input.type==='website') {
        const address=input.target.trim()
        const target=/^[a-z][a-z0-9+.-]*:\/\//i.test(address)?address:'https://'+address
        return [item({...input,target,name:input.name.trim() || new URL(target).hostname})]
      }
      return [item(input)]
    } catch {
      invalid.push([input?.id,{reason:'Check item details',width:0,height:0}])
      return []
    }
  })
  const observations=cache.get('layoutSupport',{})
  if (retry) {
    for (const entry of entries) delete observations[supportKey(entry)]
    cache.set('layoutSupport',observations)
  }
  const probe=entries.some(e=>['exe','shortcut','store'].includes(e.type)) && placementWorker()
  try {
    const {support}=await resolveLayouts(entries,observations,probe)
    return Object.fromEntries([...support,...invalid])
  } finally { if (probe) await probe.finish() }
}
let arranging = false
async function run(list, title, key, isWorkspace, plan = new Map()) {
  if (active.has(key)) throw Error('This launch is already in progress.')
  if (arranging || (plan.size && active.size))
    throw Error('Wait for the current launch to finish before arranging windows.')
  const enabled = list.filter((i) => i.enabled)
  if (!enabled.length) throw Error('Enable at least one item to launch.')
  active.add(key)
  arranging = plan.size > 0
  let worker, queue
  const progress = (label, n) => {
    events = events.filter((x) => x.key !== key)
    events.push({ key, title, label, n, total: enabled.length })
    emit('progress', events)
  }
  progress('Starting', 0)
  const failures = []
  try {
    if (isWorkspace && settings().focus)
      await minimizeExisting(enabled).catch(() =>
        failures.push('Focus mode could not minimize windows.'),
      )
    const observations=plan.size ? cache.get('layoutSupport',{}) : {}
    const results=[]
    if (plan.size) worker=placementWorker()
    const [running,resolved]=await Promise.all([
      enabled.some(i=>i.preventDuplicate) ? activePaths().catch(()=>new Set()) : new Set(),
      worker ? resolveLayouts(enabled,observations,worker) : null,
    ])
    if (resolved) {
      filterPlan(plan,resolved.support)
      queue=placementQueue(worker,(entry,status,placement)=>{
        results.push({entry,status,placement})
      })
    }
    const lib = appLibrary()
    const result = await launchSequence(enabled, {
      plan,
      async launch(batch) {
        const first = batch[0]
        const placement = plan.get(first.id)
        const target=resolved?.targets.get(first.id)
        const separate=first.type==='website' && enabled.some(i=>i.type==='website' && plan.has(i.id))
        if (!target || (!placement && !separate)) return launchBatch(batch)
        return queue.launch(first,target,placement,()=>launchBatch(batch,separate && target.path))
      },
      progress,
      running,
      resolveApp(e) {
        const app =
          lib.find((i) => i.target === e.target) || pickedIcons.get(e.target)
        return (app?.appMode ? e.target : app?.resolved || e.target).toLowerCase()
      },
    })
    if (worker) {
      await queue.finish()
      worker = undefined
      let changed=false
      for (const {entry,status,placement} of results) {
        if (entry.type!=='website') {
          const id=supportKey(entry)
          const next=observe(observations[id],status)
          if (next && next!==observations[id]) {
            observations[id]=next
            changed=true
          }
        }
        if (status!=='ok') {
          const reason=status==='fixed'?'Fixed-size window':status.startsWith('minimum:')?
            'Choose a larger zone':status==='missing'?'No matching window found':
            placement==='maximize'?'Cannot maximize this window':'Windows could not resize this window'
          failures.push(entry.name+' opened. '+reason+'.')
        }
      }
      if (changed) cache.set('layoutSupport',Object.fromEntries(Object.entries(observations).slice(-1000)))
    }
    failures.push(...result.failures)
    const { openedIds, skipped } = result
    const opened = openedIds.length
    if (opened) {
      const recent = new Set([...openedIds.slice().reverse(), ...store.get('recentItems')])
      store.set('recentItems', [...recent].slice(0, 35))
    }
    const time = Date.now()
    if (isWorkspace && (opened || skipped)) {
      const stats = store.get('stats'),
        prev = stats[key]
      stats[key] = { count: (prev?.count || 0) + 1, last: time }
      store.set('stats', stats)
    }
    const entry = { title, time, opened, skipped, failures }
    store.set('activity', [entry, ...store.get('activity')].slice(0, 40))
    emit('finished', entry)
    if (failures.length && !win.isVisible() && Notification.isSupported())
      new Notification({ title: 'Orbit · ' + title, body: failures[0] }).show()
    if (!failures.length && settings().hideAfter) hide()
    return entry
  } finally {
    if (worker) await (queue || worker).finish()
    arranging = false
    active.delete(key)
    events = events.filter((x) => x.key !== key)
    emit('progress', events)
    changed()
  }
}
async function waitForStarterApps(items) {
  if (!refreshing || cache.get('version') === indexVersion) return
  const pending = store.get('starterWebIds') ?? starterIds(ws())
  if (items.some((i) => pending.includes(i.id))) await refreshing
}
const runWorkspace = async (id) => {
  await waitForStarterApps(getW(id).items)
  const w = getW(id)
  return run(w.items, w.name, id, true, layoutPlan(w))
}
function externalLaunch(id) {
  Promise.resolve()
    .then(() => runWorkspace(id))
    .catch((e) => {
      emit('error', e.message)
      if (!win.isVisible()) open()
    })
}
async function picks(mode) {
  if (!['exe', 'file', 'folder'].includes(mode))
    throw Error('Invalid selection.')
  if (mode === 'exe') return remember(cachePicks(await pickApplications(win)))
  const result = await dialog.showOpenDialog(win, {
    properties:
      mode === 'folder' ? ['openDirectory'] : ['openFile', 'multiSelections'],
  })
  return cachePicks(
    await Promise.all(result.filePaths.slice(0, 100).map(fromPath)),
  )
}
function remember(entries) {
  if (!entries.length) return entries
  const all = store.get('manual')
  for (const e of entries) {
    const existing = all.findIndex(
      (x) => x.target.toLowerCase() === e.target.toLowerCase(),
    )
    if (existing < 0) all.push({ ...e, added: new Date().toISOString() })
    else
      all[existing] = { ...e, id: all[existing].id, added: all[existing].added }
  }
  store.set('manual', all.slice(-1000))
  indexLibrary()
  emit('library', appLibrary())
  changed()
  return entries
}
const handlers = {
  layoutSupport,
  chromeProfiles: () => chromeProfiles(),
  state: () => summary(),
  library: () => appLibrary(),
  ready: () => pendingView,
  hide: () => hide(),
  close: () => (settings().background ? hide() : quit()),
  refresh,
  save: (raw) => {
    const w = workspace(raw)
    const list = ws()
    const index = list.findIndex((x) => x.id === w.id)
    if (index < 0) list.push(w)
    else list[index] = w
    saveWs(list)
    return w.id
  },
  remove: (id) => {
    getW(id)
    saveWs(ws().filter((w) => w.id !== id))
  },
  reorder: (ids) => {
    const list = ws()
    if (
      !Array.isArray(ids) ||
      ids.length !== list.length ||
      new Set(ids).size !== ids.length ||
      !ids.every((id) => list.some((w) => w.id === id))
    )
      throw Error('Workspace order is out of date.')
    saveWs(ids.map(getW))
  },
  duplicate: (id) => {
    const w = getW(id)
    saveWs([
      ...ws(),
      {
        ...copyWorkspace(w),
        name: w.name.slice(0, 57) + ' copy',
        pinned: false,
      },
    ])
  },
  prefs: (raw) => {
    const p = preferences(raw)
    bind(p, ws())
    syncStartup(p)
    store.set('settings', p)
    applyAppearance(p)
    changed()
  },
  resetShortcuts: () => {
    const p = { ...settings(), shortcut: defaults.shortcut }
    const list = ws().map((w) => ({ ...w, shortcut: '' }))
    bind(p, list)
    store.set({ settings: p, workspaces: list })
    changed()
  },
  launch: runWorkspace,
  launchItem: async (id) => {
    await waitForStarterApps([getItem(id)])
    const e = getItem(id)
    return run([{ ...e, enabled: true, delay: 0 }], e.name, e.id, false)
  },
  browse: (mode) => picks(mode),
  manualAdd: () => picks('exe'),
  manualRemove: (id) => {
    store.set(
      'manual',
      store.get('manual').filter((e) => e.id !== id),
    )
    indexLibrary()
    emit('library', appLibrary())
    changed()
  },
  dropped: async (paths) => {
    if (!Array.isArray(paths) || paths.length > 100)
      throw Error('Drop up to 100 files at a time.')
    const entries = cachePicks(await Promise.all(paths.map(fromPath)))
    remember(entries.filter((e) => e.type === 'exe' || e.type === 'shortcut'))
    return entries
  },
  export: async () => {
    const r = await dialog.showSaveDialog(win, {
      defaultPath: 'Orbit-workspaces.json',
      filters: [{ name: 'Orbit workspace backup', extensions: ['json'] }],
    })
    if (!r.canceled && r.filePath) {
      await writeFile(
        r.filePath,
        JSON.stringify(
          { format: 'orbit-workspaces', version: 1, workspaces: ws() },
          null,
          2,
        ),
      )
      return true
    }
    return false
  },
  readImport: async () => {
    const r = await dialog.showOpenDialog(win, {
      properties: ['openFile'],
      filters: [{ name: 'Orbit workspace backup', extensions: ['json'] }],
    })
    if (r.canceled) return []
    const f = r.filePaths[0]
    if ((await stat(f)).size > 4e6) throw Error('Backup is larger than 4 MB.')
    pendingImport = parseBackup(JSON.parse(await readFile(f, 'utf8')))
    return pendingImport
  },
  import: () => {
    if (!pendingImport) throw Error('Select a backup first.')
    saveWs([...ws(), ...pendingImport])
    pendingImport = undefined
  },
  reset: () => {
    if (active.size) throw Error('Wait for the current launch to finish.')
    const list = starters()
    bind(defaults, list)
    store.clear()
    store.set({ settings: defaults, workspaces: list })
    pickedIcons.clear()
    cache.delete('pickedIcons')
    cache.set('layoutSupport',{})
    pendingImport = undefined
    indexLibrary()
    syncStartup(defaults)
    applyAppearance(defaults)
    tray.update()
    emit('library', appLibrary())
    changed()
  },
}
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.setAppUserModelId('local.orbit.launcher')
  app.on('second-instance', () => open())
  app.on('before-quit', () => {
    quitting = true
  })
  app.on('will-quit', () => shortcuts?.clear())
  app.whenReady().then(() => {
    ;({ store, cache } = openStores())
    if (!cache.has('layoutSupport'))
      cache.set('layoutSupport',previousFailures(ws(),store.get('activity')))
    indexLibrary()
    pickedIcons = new Map(cache.get('pickedIcons', []))
    win = new BrowserWindow({
      title: 'Orbit',
      width: 890,
      height: 680,
      minWidth: 500,
      minHeight: 390,
      show: false,
      frame: false,
      resizable: true,
      maximizable: false,
      fullscreenable: false,
      autoHideMenuBar: true,
      backgroundColor: '#131418',
      icon: path.join(base, '../assets/orbit.png'),
      webPreferences: {
        preload: path.join(base, 'preload.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webviewTag: false,
      },
    })
    win.removeMenu()
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.webContents.on('will-navigate', (e, url) => {
      if (url !== page) e.preventDefault()
    })
    win.webContents.session.setPermissionRequestHandler(
      (_wc, _permission, callback) => callback(false),
    )
    win.on('close', (e) => {
      if (quitting) return
      if (settings().background) {
        e.preventDefault()
        hide()
      } else {
        quitting = true
        app.quit()
      }
    })
    win.webContents.on('did-finish-load', () => {
      loaded = true
    })
    for (const [name, fn] of Object.entries(handlers))
      ipcMain.handle('orbit:' + name, (e, ...args) => {
        if (
          e.sender !== win.webContents ||
          !e.senderFrame ||
          e.senderFrame !== win.webContents.mainFrame ||
          e.senderFrame.url !== page
        )
          throw Error('Untrusted window.')
        if (args.length > 1 || (fn.length === 0 && args.length))
          throw Error('Unexpected arguments.')
        return fn(...args)
      })
    shortcuts = shortcutManager(toggle, externalLaunch)
    bind(settings(), ws(), false)
    tray = makeTray(
      path.join(base, '../assets/orbit.png'),
      open,
      externalLaunch,
      quit,
      ws,
    )
    syncStartup(settings())
    applyAppearance(settings())
    nativeTheme.on('updated', () => changed())
    win.once('ready-to-show', () => {
      if (!process.argv.includes('--login') || !settings().minimized) open()
    })
    win.loadURL(page)
    if (
      cache.get('version') !== indexVersion ||
      Date.now() - cache.get('updated') > 86400000
    )
      refresh().catch((e) => emit('error', 'App discovery: ' + e.message))
    setInterval(() => {
      const now = new Date(),
        time = now.toTimeString().slice(0, 5),
        date = now.toDateString(),
        runs = store.get('scheduleRuns')
      for (const w of ws())
        if (w.schedule === time && runs[w.id] !== date) {
          runs[w.id] = date
          store.set('scheduleRuns', runs)
          externalLaunch(w.id)
        }
    }, 15000).unref()
  })
}
