import { setTimeout as delay } from 'node:timers/promises'

// Chrome may create two windows if separate requests race to open a profile.
// Send each profile's tabs together at its first occurrence. A configured
// delay starts a new group so no item jumps ahead of an explicit wait.
export function launchBatches(enabled, plan = new Map()) {
  const batches = []
  const profiles = new Map()
  for (const entry of enabled) {
    if (entry.delay) profiles.clear()
    const profile = entry.chromeProfile
    const placement = plan.get(entry.id)
    if ((placement && placement !== 'maximize') || !profile ||
        entry.type !== 'website' || !URL.canParse(entry.target)) {
      batches.push([entry])
      continue
    }
    // Windows limits the full command line to 32,767 UTF-16 characters.
    // Reserve space for chrome.exe, flags, separators and quoting.
    const length = new URL(entry.target).href.length + 3
    const key = profile + ':' + (placement || '')
    let group = profiles.get(key)
    if (!group || group.length + length > 30000) {
      group = { entries: [], length: 0 }
      profiles.set(key, group)
      batches.push(group.entries)
    }
    group.entries.push(entry)
    group.length += length
  }
  return batches
}

export async function launchSequence(enabled, {
  launch, resolveApp, running, progress, wait = delay, plan,
}) {
  const seen = new Set()
  const openedIds = []
  const failures = []
  let skipped = 0
  let processed = 0
  for (const batch of launchBatches(enabled, plan)) {
    const first = batch[0]
    progress(first.name, processed)
    if (first.delay) await wait(first.delay * 1000)
    const pending = []
    const keys = new Set()
    for (const entry of batch) {
      const key = entry.type === 'website'
        ? JSON.stringify([entry.target, entry.chromeProfile])
        : resolveApp(entry)
      if (entry.preventDuplicate && (keys.has(key) || seen.has(key) || running.has(key))) {
        skipped++
        continue
      }
      pending.push(entry)
      keys.add(key)
    }
    processed += batch.length
    if (!pending.length) continue
    try {
      await launch(pending)
      for (const key of keys) seen.add(key)
      for (const entry of pending) openedIds.push(entry.id)
    } catch (err) {
      for (const entry of pending) failures.push(entry.name + ' — ' + err.message)
    }
  }
  return { openedIds, skipped, failures }
}
