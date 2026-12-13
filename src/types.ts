export type Kind = 'exe' | 'shortcut' | 'store' | 'file' | 'folder' | 'website'
export type ChromeProfile = { id: string; name: string }
export type Item = {
  id: string
  name: string
  target: string
  type: Kind
  args: string[]
  cwd: string
  enabled: boolean
  delay: number
  preventDuplicate: boolean
  icon?: string
  added?: string
  appMode?: boolean
  chromeProfile?: string
}
export type Zone = { x: number; y: number; w: number; h: number; itemId: string }
export type Layout = { name: string; zones: Zone[]; maximize: boolean }
export type Workspace = {
  layouts?: Layout[]
  activeLayout?: number
  id: string
  name: string
  color: string
  glyph: string
  pinned: boolean
  items: Item[]
  shortcut: string
  schedule: string
}
export type Prefs = {
  theme: string
  accent: string
  size: string
  density: string
  transparency: boolean
  motion: boolean
  startup: boolean
  minimized: boolean
  hideAfter: boolean
  background: boolean
  shortcut: string
  focus: boolean
}
export type Activity = {
  title: string
  time: number
  opened: number
  skipped: number
  failures: string[]
}
export type Progress = {
  key: string
  title: string
  label: string
  n: number
  total: number
}
export type State = {
  workspaces: Workspace[]
  settings: Prefs
  manual: Item[]
  stats: Record<string, { count: number; last: number }>
  recentItems: string[]
  activity: Activity[]
  updated: number
  indexing: boolean
  warning: string
  busy: string[]
  progress: Progress[]
  systemDark: boolean
}
type Api = {
  layoutSupport(request:{items:Item[]; retry?:boolean}):Promise<Record<string,{reason:string;width:number;height:number}>>
  chromeProfiles(): Promise<ChromeProfile[]>
  state(): Promise<State>
  library(): Promise<Item[]>
  ready(): Promise<string>
  hide(): Promise<void>
  close(): Promise<void>
  refresh(): Promise<number>
  save(w: Workspace): Promise<string>
  remove(id: string): Promise<void>
  duplicate(id: string): Promise<void>
  reorder(ids: string[]): Promise<void>
  prefs(p: Prefs): Promise<void>
  resetShortcuts(): Promise<void>
  launch(id: string): Promise<Activity>
  launchItem(id: string): Promise<Activity>
  browse(type: string): Promise<Item[]>
  dropFiles(files: File[]): Promise<Item[]>
  manualAdd(): Promise<Item[]>
  manualRemove(id: string): Promise<void>
  export(): Promise<boolean>
  readImport(): Promise<Workspace[]>
  import(): Promise<void>
  reset(): Promise<void>
  onEvent(cb: (e: { event: string; data: any }) => void): () => void
}
declare global {
  interface Window {
    orbit: Api
  }
}
export const colors: Record<string, string> = {
  violet: '#aa88f1',
  blue: '#75a5f4',
  peach: '#f4a779',
  mint: '#77c8a4',
  rose: '#e68fb1',
  gold: '#dcc077',
  aqua: '#65c8d5',
  slate: '#9ca9c1',
}
export function emptyWorkspace(): Workspace {
  return {
    id: crypto.randomUUID(),
    name: '',
    color: 'violet',
    glyph: 'folder',
    items: [],
    pinned: false,
    shortcut: '',
    schedule: '',
  }
}
export function website(name: string, target: string): Item {
  return {
    id: crypto.randomUUID(),
    name,
    type: 'website',
    target,
    args: [],
    cwd: '',
    enabled: true,
    delay: 0,
    preventDuplicate: false,
  }
}
export const kindLabel: Record<Kind, string> = {
  exe: 'Desktop app',
  shortcut: 'Windows shortcut',
  store: 'Store app',
  file: 'File',
  folder: 'Folder',
  website: 'Website',
}
export function profileLabel(profile: ChromeProfile) {
  return profile.name === profile.id
    ? profile.name
    : profile.name + ' · ' + profile.id
}
export function itemLabel(item: Item, profiles: ChromeProfile[]) {
  if (item.chromeProfile) {
    const profile = profiles.find((p) => p.id === item.chromeProfile)
    return (
      'Chrome · ' +
      (profile ? profileLabel(profile) : item.chromeProfile + ' (unavailable)')
    )
  }
  return item.appMode ? 'Installed web app' : kindLabel[item.type]
}
