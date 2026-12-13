import { app, shell, nativeImage } from 'electron'
import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { stat } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { item, localPath } from './model.mjs'
import { helperPath } from './placement.mjs'
import {
  chromeExecutable,
  chromeProfiles,
  profileArguments,
} from './chrome.mjs'
const run = promisify(execFile)
const winDir = process.env.SystemRoot || 'C:\\Windows'
const powershell = path.join(
  winDir,
  'System32',
  'WindowsPowerShell',
  'v1.0',
  'powershell.exe',
)
function script(name, environment = {}, timeout = 90000) {
  const file = fileURLToPath(new URL('./' + name, import.meta.url)).replace(
    /app\.asar([\\/])/,
    'app.asar.unpacked$1',
  )
  return run(
    powershell,
    [
      '-NoLogo',
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy',
      'Bypass',
      '-File',
      file,
    ],
    {
      env: { ...process.env, ...environment },
      windowsHide: true,
      timeout,
      maxBuffer: 12 * 1024 * 1024,
      encoding: 'utf8',
    },
  )
}
export async function pickApplications(win) {
  const { stdout } = await script(
    'pick-app.ps1',
    {
      ORBIT_OWNER: win.getNativeWindowHandle().readBigUInt64LE().toString(),
    },
    0,
  )
  const files = JSON.parse(stdout.trim() || '[]')
  return Promise.all(
    files.slice(0, 100).map(async (file) => {
      const entry = await fromPath(file)
      if (!['exe', 'shortcut'].includes(entry.type))
        throw Error('Select a Windows app or shortcut.')
      return entry
    }),
  )
}
function appMode(args) {
  return /(?:^|\s)--app(?:-id)?=/i.test(args || '')
}
export async function minimizeExisting(items) {
  const chrome = items.some((i) => i.chromeProfile)
    ? await chromeExecutable()
    : ''
  const entries = items.map(({ type, target, chromeProfile }) => {
    if (chromeProfile)
      return { type: 'exe', target: chrome, executable: chrome }
    let executable = type === 'exe' ? target : ''
    if (type === 'shortcut')
      try {
        executable = shell.readShortcutLink(target).target
      } catch {}
    return { type, target, executable }
  })
  return script('focus.ps1', {
    ORBIT_FOCUS_INPUT: JSON.stringify({ pid: process.pid, entries }),
  })
}
export async function activePaths() {
  const { stdout } = await run(helperPath,['--paths'],{windowsHide:true,timeout:3000})
    .catch(()=>script('processes.ps1'))
  return new Set(
    [JSON.parse(stdout.trim() || '[]')].flat().map((s) => s.toLowerCase()),
  )
}
export async function withIcon(entry) {
  let icon = ''
  if (entry.type !== 'website')
    try {
      const target =
        entry.type === 'store'
          ? 'shell:AppsFolder\\' + entry.target
          : entry.target
      const logo = entry.logo && localPath(entry.logo) ? entry.logo : ''
      const packageImage = /\.(png|ico)$/i.test(logo)
        ? nativeImage.createFromPath(logo)
        : undefined
      const iconTarget =
        entry.type === 'shortcut' && localPath(entry.resolved)
          ? entry.resolved
          : target
      const image =
        packageImage && !packageImage.isEmpty()
          ? packageImage.resize({ width: 32 })
          : await app.getFileIcon(iconTarget, { size: 'normal' })
      if (!image.isEmpty()) icon = image.toDataURL()
    } catch {}
  const { logo, ...data } = entry
  return { ...data, icon }
}
export async function discover() {
  const { stdout } = await script('discover.ps1')
  const entries = JSON.parse(stdout.replace(/^\uFEFF/, '').trim() || '[]')
  const unique = new Map()
  for (const e of entries) {
    try {
      const id = createHash('sha256')
        .update(e.target.toLowerCase())
        .digest('hex')
        .slice(0, 24)
      const candidate = item({ ...e, id })
      // Two app shortcuts can share a browser executable but use different profiles.
      const key = JSON.stringify([
        (e.resolved || e.target).toLowerCase(),
        e.name.toLowerCase(),
        e.arguments || '',
      ])
      if (!unique.has(key))
        unique.set(key, {
          ...candidate,
          resolved: e.resolved || '',
          appMode: appMode(e.arguments),
          added: e.added || '',
          logo: e.logo || '',
        })
    } catch {}
  }
  const entriesOut = [...unique.values()].slice(0, 1500)
  const result = []
  for (let i = 0; i < entriesOut.length; i += 12)
    result.push(
      ...(await Promise.all(entriesOut.slice(i, i + 12).map(withIcon))),
    )
  return result.sort((a, b) => a.name.localeCompare(b.name))
}
export async function fromPath(target) {
  if (!localPath(target)) throw Error('Choose a local file or folder.')
  const info = await stat(target)
  const ext = path.extname(target).toLowerCase()
  const type = info.isDirectory()
    ? 'folder'
    : ext === '.exe'
      ? 'exe'
      : ext === '.lnk'
        ? 'shortcut'
        : 'file'
  let resolved = ''
  let browserApp = false
  let logo = ''
  if (type === 'shortcut')
    try {
      const shortcut = shell.readShortcutLink(target)
      resolved = shortcut.target
      logo = shortcut.icon || ''
      browserApp = appMode(shortcut.args)
    } catch {}
  return withIcon({
    ...item({
      name:
        type === 'exe' || type === 'shortcut'
          ? path.basename(target, ext)
          : path.basename(target) || target,
      type,
      target,
    }),
    resolved,
    logo,
    appMode: browserApp,
  })
}
function start(command, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: cwd || undefined,
      shell: false,
      detached: true,
      stdio: 'ignore',
      windowsHide: false,
    })
    child.once('error', reject)
    child.once('spawn', () => {
      child.unref()
      resolve()
    })
  })
}
export async function windowTarget(e) {
  if (e.type === 'store') return {store:e.target, reuse:true}
  let executable = e.target
  if (e.type === 'website') {
    executable = e.chromeProfile ? await chromeExecutable() :
      (await app.getApplicationInfoForProtocol(new URL(e.target).protocol)).path
    if (!/^(chrome|msedge|brave|vivaldi|firefox)\.exe$/i.test(path.basename(executable)))
      return null
  } else if (e.type === 'shortcut') {
    const shortcut=shell.readShortcutLink(e.target)
    executable = shortcut.target
    if (appMode(shortcut.args) || /(?:chrome|msedge)_proxy\.exe$/i.test(executable))
      return {proxy:true}
  }
  if (!localPath(executable) || !/\.exe$/i.test(executable) ||
      /^explorer\.exe$/i.test(path.basename(executable))) return null
  if (/^(chrome|msedge)_proxy\.exe$/i.test(path.basename(executable)) ||
      (/^(chrome|msedge|brave|vivaldi)\.exe$/i.test(path.basename(executable)) &&
       e.args?.some(appMode))) return {proxy:true}
  if (!(await stat(executable)).isFile()) return null
  return { path:executable, reuse:!(/^(chrome|msedge|brave|vivaldi|firefox)\.exe$/i.test(path.basename(executable))) }
}
export async function launchBatch(raw, browser) {
  const entries = raw.map(item)
  const e = entries[0]
  if (e.chromeProfile) {
    const executable = await chromeExecutable()
    const args = profileArguments(entries, await chromeProfiles(), Boolean(browser))
    return start(executable, args)
  }
  if (entries.length !== 1) throw Error('Only Chrome websites can launch together.')
  if (e.type === 'website' && browser)
    return start(browser, [/firefox\.exe$/i.test(browser) ? '-new-window' : '--new-window', new URL(e.target).href])
  if (e.type === 'website') return shell.openExternal(e.target)
  if (e.type === 'store')
    return start(path.join(winDir, 'explorer.exe'), [
      'shell:AppsFolder\\' + e.target,
    ])
  const info = await stat(e.target).catch(() => {
    throw Error('This path no longer exists.')
  })
  if (e.type === 'folder' ? !info.isDirectory() : !info.isFile())
    throw Error('The path type has changed.')
  if (e.type === 'exe') return start(e.target, e.args, e.cwd)
  const error = await shell.openPath(e.target)
  if (error) throw Error(error)
}
