import { create } from 'zustand'
import type { State, Item, ChromeProfile } from './types'
type OrbitStore = {
  snapshot: State | null
  library: Item[]
  profiles: ChromeProfile[]
  loadingProfiles: boolean
  refreshProfiles: () => Promise<void>
  message: string
  setSnapshot: (s: State) => void
  setLibrary: (a: Item[]) => void
  notify: (s: string) => void
}
export const useOrbit = create<OrbitStore>((set, get) => ({
  snapshot: null,
  library: [],
  profiles: [],
  loadingProfiles: false,
  refreshProfiles: async () => {
    if (get().loadingProfiles) return
    set({ loadingProfiles: true })
    try {
      set({ profiles: await window.orbit.chromeProfiles() })
    } catch (error) {
      report(error)
    } finally {
      set({ loadingProfiles: false })
    }
  },
  message: '',
  setSnapshot: (snapshot) => set({ snapshot }),
  setLibrary: (library) => set({ library }),
  notify: (message) => set({ message }),
}))
export function report(e: unknown) {
  useOrbit
    .getState()
    .notify(
      (e instanceof Error ? e.message : String(e)).replace(
        /^Error invoking remote method '[^']+': (Error: )?/,
        '',
      ),
    )
}
export async function action<T>(fn: () => Promise<T>) {
  try {
    return await fn()
  } catch (e) {
    report(e)
  }
}
