import { globalShortcut } from 'electron'
export function shortcutManager(toggle, launch) {
  let current = new Map(),
    previous = new Map()
  function apply(settings, workspaces, strict = true) {
    const wanted = new Map([[settings.shortcut, 'launcher']])
    for (const w of workspaces.filter((w) => w.shortcut)) {
      if (wanted.has(w.shortcut))
        throw Error('That shortcut is already assigned in Orbit.')
      wanted.set(w.shortcut, w.id)
    }
    const added = [],
      failures = []
    for (const [key] of wanted) {
      if (current.has(key)) continue
      if (
        globalShortcut.register(key, () => {
          const id = current.get(key)
          if (id === 'launcher') toggle()
          else if (id) launch(id)
        })
      )
        added.push(key)
      else failures.push(key)
    }
    if (
      strict &&
      failures.some((key) => previous.get(key) !== wanted.get(key))
    ) {
      added.forEach((k) => globalShortcut.unregister(k))
      throw Error(
        'Shortcut unavailable: ' +
          failures.join(', ') +
          '. Choose another combination.',
      )
    }
    for (const key of current.keys())
      if (!wanted.has(key)) globalShortcut.unregister(key)
    previous = new Map(wanted)
    for (const key of failures) wanted.delete(key)
    current = wanted
    return failures
  }
  return { apply, clear: () => globalShortcut.unregisterAll() }
}
