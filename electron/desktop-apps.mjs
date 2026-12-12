import path from 'node:path'
import { item, starters } from './model.mjs'

const templates = starters()
const alternateNames = {
  'Visual Studio Code': ['vs code', 'vscode', 'code'],
  Spotify: ['spotify music'],
  GitHub: ['github desktop'],
}

// Only the shipped website entries qualify. Custom URLs, projects and
// explicitly scheduled workspaces must keep their chosen launch behavior.
export function starterIds(workspaces) {
  const ids = []
  for (const w of workspaces) {
    const template = templates.find((t) => t.name === w.name)
    if (!template || w.schedule) continue
    for (const i of w.items) {
      if (
        i.type === 'website' &&
        !i.chromeProfile &&
        template.items.some((t) => t.name === i.name && t.target === i.target)
      )
        ids.push(i.id)
    }
  }
  return ids
}

function appFor(entry, library) {
  const names = [
    entry.name.toLowerCase(),
    ...(alternateNames[entry.name] || []),
  ]
  const matches = library.filter((app) => {
    if (!names.includes(app.name.toLowerCase())) return false
    if (app.type === 'store') return true
    if (!['exe', 'shortcut'].includes(app.type)) return false
    const executable = path.win32
      .basename(app.resolved || app.target)
      .toLowerCase()
    if (entry.name === 'Visual Studio Code') return executable === 'code.exe'
    if (app.appMode) return true
    if (entry.name === 'YouTube') return executable === 'youtube.exe'
    if (entry.name === 'Spotify') return executable === 'spotify.exe'
    return !/^(?:chrome|msedge|brave|firefox|explorer|chrome_proxy|msedge_proxy)\.exe$/.test(
      executable,
    )
  })
  return matches.find((app) => !app.appMode) || matches[0]
}

export function preferDesktopApps(workspaces, ids, library) {
  const eligible = new Set(ids)
  return workspaces.map((w) => ({
    ...w,
    items: w.items.map((entry) => {
      if (
        w.schedule ||
        !eligible.has(entry.id) ||
        entry.type !== 'website' ||
        entry.chromeProfile
      )
        return entry
      const app = appFor(entry, library)
      if (
        !app ||
        w.items.some((i) => i.target.toLowerCase() === app.target.toLowerCase())
      )
        return entry
      return item({ ...entry, type: app.type, target: app.target })
    }),
  }))
}
