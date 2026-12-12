import Store from 'electron-store'
import { defaults, starters } from './model.mjs'
export function openStores() {
  const store = new Store({
    name: 'orbit',
    defaults: {
      settings: defaults,
      workspaces: starters(),
      manual: [],
      stats: {},
      recentItems: [],
      scheduleRuns: {},
      activity: [],
    },
  })
  const cache = new Store({
    name: 'application-index',
    defaults: { entries: [], updated: 0 },
  })
  return { store, cache }
}
