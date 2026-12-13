import path from 'node:path'
import { createHash } from 'node:crypto'

// Keep local observations out of portable workspaces. Different shortcuts
// pointing at one browser or updater must not disable each other.
export function supportKey(item) {
  return createHash('sha256').update(JSON.stringify([
    item.type, item.target.toLowerCase(),item.args || [],
  ])).digest('hex')
}

export function unsupportedTarget(target) {
  if (!target) return 'No supported window target'
  if (target.proxy) return 'Installed browser shortcut. Add its website to tile it'
  const exe=path.win32.basename(target.path || '')
  if (/^(explorer|rundll32|regsvr32|wscript|cscript|msiexec|conhost|cmd|powershell|pwsh|wt|node|python|java|unins\d*|uninstall|setup|update|squirrel|applicationframehost)\.exe$/i.test(exe))
    return 'Launcher or background process'
  return ''
}

// Version 1.3.0 stored names, not IDs. Only migrate unambiguous local matches.
export function previousFailures(workspaces,activity) {
  const result={}
  const names=new Map()
  for (const entry of workspaces.flatMap(w=>w.items)) {
    const key=supportKey(entry)
    if (!names.has(entry.name)) names.set(entry.name,key)
    else if (names.get(entry.name)!==key) names.set(entry.name,null)
  }
  const suffix=' opened, but Windows could not apply its layout.'
  for (const event of activity) for (const failure of event.failures || []) {
    if (typeof failure!=='string' || !failure.endsWith(suffix)) continue
    const key=names.get(failure.slice(0,-suffix.length))
    if (key) result[key]={reason:'Previous placement failed. Recheck to retry'}
  }
  return result
}

export function observe(previous, status) {
  if (status==='fixed') return {reason:'Fixed-size window'}
  if (status==='ok') return previous?.misses ? {...previous,misses:0} : previous
  if (status==='ignored' || status==='missing' || status==='blocked') {
    const misses=(previous?.misses || 0)+1
    return {...previous, misses, ...(misses>=2 ? {reason:status==='missing'
      ? 'No matching window after two launches' : 'Window could not be resized twice'} : {})}
  }
  if (status.startsWith('minimum:')) {
    const [,w,h]=status.split(':').map(Number)
    return {...previous,misses:0,minW:Math.max(previous?.minW||0,w),minH:Math.max(previous?.minH||0,h)}
  }
  return previous
}

export function constraints(observation, area) {
  const {minW=0,minH=0,reason=''}=observation || {}
  return {
    reason,
    width:Math.ceil(Math.max(0,minW-4)*1000/area.width),
    height:Math.ceil(Math.max(0,minH-4)*1000/area.height),
  }
}

export function filterPlan(plan, support) {
  for (const [id,zone] of plan) {
    const rule=support.get(id)
    if (!rule || rule.reason || (zone!=='maximize' &&
        (zone.w<rule.width || zone.h<rule.height))) plan.delete(id)
  }
  return plan
}
