import {
  useEffect,
  useRef,
  useState,
  lazy,
  Suspense,
  type CSSProperties,
} from 'react'
import { MotionConfig, motion, AnimatePresence } from 'framer-motion'
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
} from '@dnd-kit/core'
import {
  SortableContext,
  useSortable,
  rectSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  Search,
  Settings as Cog,
  Minus,
  X,
  Plus,
  Pin,
  Clock3,
  LayoutGrid,
  Ellipsis,
  ArrowUpRight,
  CornerDownLeft,
  Play,
  Copy,
  Eye,
  Pencil,
  Palette,
  Trash2,
  FolderOpen,
  TriangleAlert,
  AppWindow,
  RefreshCw,
} from 'lucide-react'
import { useOrbit, report, action } from './store'
import {
  colors,
  emptyWorkspace,
  itemLabel,
  type Workspace,
  type Item,
  type Progress,
} from './types'
import { FolderArt, ItemIcon, Logo, Glyph } from './visuals'
import { Modal, Keys } from './ui'
import { match, matchApp } from './search'
const Editor = lazy(() => import('./Editor')),
  Preferences = lazy(() => import('./Settings'))
type Panel = {
  type: 'new' | 'edit' | 'preview' | 'settings' | 'delete'
  w?: Workspace
} | null
type Menu = { id: string; x: number; y: number } | null
function Tile({
  w,
  selected,
  launch,
  menu,
  preview,
  choose,
  drop,
}: {
  w: Workspace
  selected: boolean
  launch: () => void
  menu: (x: number, y: number) => void
  preview: () => void
  choose: () => void
  drop: (files: File[]) => void
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: w.id })
  const dragged = useRef(false)
  if (isDragging) dragged.current = true
  return (
    <div
      ref={setNodeRef}
      className={
        'tile ' + (selected ? 'selected ' : '') + (isDragging ? 'dragging' : '')
      }
      style={
        {
          transform: CSS.Transform.toString(transform),
          transition,
          '--folder': colors[w.color],
        } as CSSProperties
      }
      onContextMenu={(e) => {
        e.preventDefault()
        menu(e.clientX, e.clientY)
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) e.preventDefault()
      }}
      onDrop={(e) => {
        e.preventDefault()
        drop([...e.dataTransfer.files])
      }}
    >
      <button
        {...attributes}
        {...listeners}
        className="tile-launch"
        aria-label={'Launch ' + w.name}
        onFocus={choose}
        onPointerDownCapture={() => {
          dragged.current = false
        }}
        onClick={() => {
          if (!dragged.current) launch()
        }}
      >
        <div className="folder-stage">
          <FolderArt w={w} />
        </div>
        <div className="tile-info">
          <strong>{w.name}</strong>
          <span>
            {w.items.length} {w.items.length === 1 ? 'item' : 'items'}
          </span>
        </div>
        <ArrowUpRight className="tile-arrow" size={16} />
      </button>
      {w.pinned && <Pin size={12} className="tile-pin" aria-label="Pinned" />}
      <button
        className="tile-preview"
        title={'Preview ' + w.name}
        aria-label={'Preview ' + w.name}
        onClick={preview}
      >
        <Ellipsis size={17} />
      </button>
    </div>
  )
}
export default function App() {
  const {
    snapshot: s,
    library,
    profiles,
    refreshProfiles,
    message,
    setSnapshot,
    setLibrary,
    notify,
  } = useOrbit()
  const [q, setQ] = useState(''),
    [tab, setTab] = useState('All'),
    [selected, setSelected] = useState(-1),
    [panel, setPanel] = useState<Panel>(null),
    [menu, setMenu] = useState<Menu>(null),
    [progress, setProgress] = useState<Progress[]>([]),
    [opening, setOpening] = useState(0)
  const search = useRef<HTMLInputElement>(null),
    grid = useRef<HTMLDivElement>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 7 } }),
  )
  const close = () => {
    setPanel(null)
    setTimeout(() => search.current?.focus(), 0)
  }
  function navigate(view: string) {
    void refreshProfiles()
    setQ('')
    setTab('All')
    setSelected(-1)
    setMenu(null)
    setOpening((n) => n + 1)
    setPanel(
      view === 'new'
        ? { type: 'new', w: emptyWorkspace() }
        : view === 'settings'
          ? { type: 'settings' }
          : null,
    )
    if (view === 'home') setTimeout(() => search.current?.focus(), 60)
  }
  useEffect(() => {
    const off = window.orbit.onEvent(({ event, data }) => {
      if (event === 'state') setSnapshot(data)
      if (event === 'library') setLibrary(data)
      if (event === 'open') navigate(data)
      if (event === 'error') notify(data)
      if (event === 'progress') setProgress(data)
      if (event === 'finished')
        notify(
          data.failures.length
            ? data.failures.join('\n')
            : data.title +
                ' · ' +
                data.opened +
                ' opened' +
                (data.skipped ? ' · ' + data.skipped + ' skipped' : ''),
        )
    })
    Promise.all([
      window.orbit.state(),
      window.orbit.library(),
      window.orbit.ready(),
    ])
      .then(([v, l, view]) => {
        setSnapshot(v)
        setLibrary(l)
        setProgress(v.progress)
        navigate(view)
      })
      .catch(report)
    return off
  }, [])
  useEffect(() => {
    if (!message) return
    const t = setTimeout(() => notify(''), 6500)
    return () => clearTimeout(t)
  }, [message])
  const theme =
    s?.settings.theme === 'system'
      ? s.systemDark
        ? 'dark'
        : 'light'
      : s?.settings.theme || 'dark'
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.setProperty(
      '--accent',
      colors[s?.settings.accent || 'violet'],
    )
  }, [theme, s?.settings.accent])
  const workspaces = s?.workspaces || [],
    trim = q.trim()
  const inLibrary = tab === 'App library'
  const showResults = inLibrary || Boolean(trim)
  const savedTargets = new Set(
    workspaces.flatMap((w) => w.items.map((i) => i.target)),
  )
  const visible =
    tab === 'Pinned'
      ? workspaces.filter((w) => w.pinned)
      : tab === 'Recent'
        ? workspaces
            .filter((w) => s?.stats[w.id])
            .sort((a, b) => s!.stats[b.id].last - s!.stats[a.id].last)
        : workspaces
  const results = showResults
    ? [
        ...(inLibrary ? [] : workspaces).map((w) => ({
          id: w.id,
          name: w.name,
          kind: 'Workspace',
          w,
          i: undefined as Item | undefined,
          score: match(trim, w.name),
          last: s?.stats[w.id]?.last || 0,
        })),
        ...(inLibrary
          ? library
          : [
              ...new Map(
                [...library, ...workspaces.flatMap((w) => w.items)].map((i) => [
                  i.type === 'website'
                    ? JSON.stringify([i.target, i.chromeProfile || ''])
                    : i.target.toLowerCase(),
                  i,
                ]),
              ).values(),
            ]
        ).map((i) => ({
          id: i.id,
          name: i.name,
          kind: itemLabel(i, profiles),
          w: undefined as Workspace | undefined,
          i,
          score: trim
            ? matchApp(trim, i.name) || match(trim, i.target) * 0.45
            : savedTargets.has(i.target)
              ? 3
              : /[\\/]Desktop[\\/]/i.test(i.target)
                ? 2
                : 1,
          last: s?.recentItems.includes(i.id)
            ? 50 - s.recentItems.indexOf(i.id)
            : 0,
        })),
      ]
        .filter((x) => x.score)
        .sort(
          (a, b) =>
            b.score - a.score ||
            Number(a.i?.type === 'website') - Number(b.i?.type === 'website') ||
            b.last - a.last ||
            a.name.localeCompare(b.name),
        )
        .slice(0, inLibrary ? library.length : 80)
    : []
  const launch = (w: Workspace) => void action(() => window.orbit.launch(w.id))
  function invoke(i: number) {
    if (showResults) {
      const r = results[i]
      if (r)
        r.w ? launch(r.w) : void action(() => window.orbit.launchItem(r.id))
    } else if (visible[i]) launch(visible[i])
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (panel) return
      if (e.key === 'Escape') {
        e.preventDefault()
        if (menu) setMenu(null)
        else if (q) setQ('')
        else void window.orbit.hide()
        return
      }
      if (menu) return
      if (e.ctrlKey && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        setPanel({ type: 'new', w: emptyWorkspace() })
        return
      }
      if (e.ctrlKey && e.key === ',') {
        e.preventDefault()
        setPanel({ type: 'settings' })
        return
      }
      if (e.ctrlKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        search.current?.focus()
        return
      }
      const length = showResults ? results.length : visible.length
      if (e.key.startsWith('Arrow') && length) {
        if (showResults && ['ArrowLeft', 'ArrowRight'].includes(e.key)) return
        e.preventDefault()
        const cols = showResults
          ? 1
          : getComputedStyle(grid.current!).gridTemplateColumns.split(' ')
              .length
        const step =
          e.key === 'ArrowDown'
            ? cols
            : e.key === 'ArrowUp'
              ? -cols
              : e.key === 'ArrowLeft'
                ? -1
                : 1
        const i =
          selected < 0 ? 0 : Math.max(0, Math.min(length - 1, selected + step))
        setSelected(i)
        grid.current?.children[i]?.scrollIntoView({ block: 'nearest' })
      } else if (
        e.key === 'Enter' &&
        (document.activeElement === search.current ||
          document.activeElement === document.body ||
          document.activeElement?.classList.contains('tile-launch'))
      ) {
        e.preventDefault()
        invoke(Math.max(0, selected))
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  })
  const activeW = menu ? workspaces.find((w) => w.id === menu.id) : undefined
  const menuAction = (fn: () => void) => {
    setMenu(null)
    fn()
  }
  if (!s)
    return (
      <div className="boot">
        <Logo />
        {message || 'Opening Orbit…'}
      </div>
    )
  const prefs = s.settings
  return (
    <MotionConfig reducedMotion={prefs.motion ? 'user' : 'always'}>
      <div
        className={
          'app-shell ' +
          (!prefs.transparency ? 'solid ' : '') +
          (!prefs.motion ? 'still ' : '') +
          'size-' +
          prefs.size +
          ' density-' +
          prefs.density
        }
      >
        <header className="titlebar">
          <div className="brandmark">
            <Logo />
            <span>Orbit</span>
          </div>
          <span className="brand-divider" />
          <span className="product-label">Workspace launcher</span>
          <div className="title-actions">
            <Keys shortcut={prefs.shortcut} />
            <i />
            <button
              aria-label="Settings"
              title="Settings (Ctrl+,)"
              onClick={() => setPanel({ type: 'settings' })}
            >
              <Cog size={16} />
            </button>
            <button
              aria-label="Hide launcher"
              title="Hide launcher"
              onClick={() => window.orbit.hide()}
            >
              <Minus size={16} />
            </button>
            <button
              className="close-window"
              aria-label="Close launcher"
              title="Close launcher"
              onClick={() => window.orbit.close()}
            >
              <X size={16} />
            </button>
          </div>
        </header>
        <motion.main
          key={opening}
          className="main"
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 32 }}
        >
          <div className="searchbox">
            <Search size={19} />
            <input
              ref={search}
              aria-label="Universal search"
              placeholder={
                inLibrary
                  ? 'Find installed apps and shortcuts...'
                  : 'Find apps or workspaces...'
              }
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setSelected(-1)
                grid.current?.scrollTo({ top: 0 })
              }}
            />
            {q ? (
              <button
                className="icon-btn"
                aria-label="Clear search"
                onClick={() => {
                  setQ('')
                  search.current?.focus()
                }}
              >
                <X size={15} />
              </button>
            ) : (
              <span className="search-hint">
                <kbd>Ctrl</kbd>
                <kbd>K</kbd>
              </span>
            )}
          </div>
          <div className="heading-row">
            <div className="section-name">
              <h1>
                {inLibrary
                  ? 'App library'
                  : trim
                    ? 'Search results'
                    : 'Workspaces'}
              </h1>
              <span className="count">
                {showResults ? results.length : workspaces.length}
              </span>
            </div>
            {inLibrary ? (
              <div className="inline-buttons">
                <button
                  disabled={s.indexing}
                  aria-label="Refresh installed apps"
                  title="Refresh installed apps"
                  onClick={() => void action(() => window.orbit.refresh())}
                >
                  <RefreshCw size={15} className={s.indexing ? 'spin' : ''} />
                </button>
                <button
                  onClick={() =>
                    void action(async () => {
                      const added = await window.orbit.manualAdd()
                      if (added.length) {
                        setQ(added[0].name)
                        setSelected(-1)
                        search.current?.focus()
                      }
                    })
                  }
                >
                  <Plus size={15} />
                  Add app or shortcut
                </button>
              </div>
            ) : (
              <button
                className="primary"
                onClick={() => setPanel({ type: 'new', w: emptyWorkspace() })}
              >
                <Plus size={15} />
                New workspace
              </button>
            )}
          </div>
          {(!trim || inLibrary) && (
            <div className="filter-row">
              <div className="filters">
                {(
                  [
                    ['All', LayoutGrid],
                    ['Pinned', Pin],
                    ['Recent', Clock3],
                    ['App library', AppWindow],
                  ] as const
                ).map(([name, Icon]) => (
                  <button
                    className={tab === name ? 'active' : ''}
                    key={name}
                    onClick={() => {
                      setTab(name)
                      setQ('')
                      setSelected(-1)
                      search.current?.focus()
                    }}
                  >
                    <Icon size={13} />
                    {name === 'All' ? 'All workspaces' : name}
                  </button>
                ))}
              </div>
            </div>
          )}
          {showResults ? (
            <div
              ref={grid}
              className="results scroll"
              key={tab}
              onDragOver={(e) => {
                if (inLibrary && e.dataTransfer.types.includes('Files'))
                  e.preventDefault()
              }}
              onDrop={(e) => {
                if (!inLibrary) return
                e.preventDefault()
                const files = [...e.dataTransfer.files].filter((file) =>
                  /\.(lnk|exe)$/i.test(file.name),
                )
                if (!files.length)
                  return notify('Drop a Windows shortcut or executable here.')
                void action(async () => {
                  const added = await window.orbit.dropFiles(files)
                  if (added.length) {
                    setQ(added[0].name)
                    setSelected(-1)
                    search.current?.focus()
                  }
                })
              }}
            >
              {results.map((r, i) => (
                <button
                  className={
                    'result ' + (i === Math.max(0, selected) ? 'current' : '')
                  }
                  key={r.kind + r.id}
                  title={r.i?.target}
                  onClick={() => invoke(i)}
                >
                  {r.w ? (
                    <span
                      className="result-glyph"
                      style={{ color: colors[r.w.color] }}
                    >
                      <Glyph name={r.w.glyph} />
                    </span>
                  ) : (
                    <ItemIcon item={r.i!} />
                  )}
                  <strong>{r.name}</strong>
                  <small>{r.kind}</small>
                  <CornerDownLeft size={13} />
                </button>
              ))}
              {!results.length && (
                <Empty
                  title={
                    inLibrary && s.indexing
                      ? 'Finding installed apps…'
                      : 'No matches'
                  }
                  sub={
                    inLibrary
                      ? 'Drop an .exe or .lnk here, or choose Add app or shortcut.'
                      : 'Try an app, website, file or workspace name.'
                  }
                />
              )}
            </div>
          ) : (
            <div className="board scroll">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={({ active, over }) => {
                  if (!over || active.id === over.id) return
                  const ids = workspaces.map((w) => w.id)
                  void action(() =>
                    window.orbit.reorder(
                      arrayMove(
                        ids,
                        ids.indexOf(String(active.id)),
                        ids.indexOf(String(over.id)),
                      ),
                    ),
                  )
                }}
              >
                <SortableContext
                  items={visible.map((w) => w.id)}
                  strategy={rectSortingStrategy}
                >
                  <div ref={grid} className="tiles">
                    {visible.map((w, i) => (
                      <Tile
                        key={w.id}
                        w={w}
                        selected={i === selected}
                        choose={() => setSelected(i)}
                        launch={() => launch(w)}
                        preview={() => setPanel({ type: 'preview', w })}
                        menu={(x, y) =>
                          setMenu({
                            id: w.id,
                            x: Math.max(8, Math.min(innerWidth - 208, x)),
                            y: Math.max(8, Math.min(innerHeight - 255, y)),
                          })
                        }
                        drop={async (files) => {
                          await action(async () => {
                            const incoming = await window.orbit.dropFiles(files)
                            await window.orbit.save({
                              ...w,
                              items: [...w.items, ...incoming],
                            })
                            notify(
                              'Added ' +
                                incoming.length +
                                ' items to ' +
                                w.name,
                            )
                          })
                        }}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
              {!visible.length && (
                <Empty
                  title={
                    tab === 'Recent'
                      ? 'No recent launches'
                      : tab === 'Pinned'
                        ? 'No pinned workspaces'
                        : 'Create your first workspace'
                  }
                  sub={
                    tab === 'Recent'
                      ? 'Workspaces appear here after you launch them.'
                      : tab === 'Pinned'
                        ? 'Right-click a workspace and choose Pin workspace.'
                        : 'Select New workspace to add apps, files or websites.'
                  }
                />
              )}
            </div>
          )}
        </motion.main>
        <footer className="statusbar">
          <span className="ready">
            <b />
            {progress.length
              ? 'Launching ' + progress[0].label
              : 'Ready to launch'}
          </span>
          <div>
            <span>
              <kbd>↑</kbd>
              <kbd>↓</kbd> Navigate
            </span>
            <span>
              <kbd>↵</kbd> Launch
            </span>
            <span>
              <kbd>esc</kbd> Hide
            </span>
          </div>
        </footer>
        {s.warning && !panel && (
          <button
            className="warning"
            onClick={() => setPanel({ type: 'settings' })}
          >
            <TriangleAlert size={15} />
            {s.warning}
          </button>
        )}
        {menu && activeW && (
          <div
            className="menu-dismiss"
            onClick={() => setMenu(null)}
            onContextMenu={(e) => {
              e.preventDefault()
              setMenu(null)
            }}
          >
            <div
              className="context"
              role="menu"
              style={{ left: menu.x, top: menu.y }}
            >
              {(
                [
                  ['Launch workspace', Play, () => launch(activeW)],
                  [
                    'View applications',
                    Eye,
                    () => setPanel({ type: 'preview', w: activeW }),
                  ],
                  [
                    'Edit workspace',
                    Pencil,
                    () => setPanel({ type: 'edit', w: activeW }),
                  ],
                  [
                    'Duplicate workspace',
                    Copy,
                    () => void action(() => window.orbit.duplicate(activeW.id)),
                  ],
                  [
                    activeW.pinned ? 'Unpin workspace' : 'Pin workspace',
                    Pin,
                    () =>
                      void action(() =>
                        window.orbit.save({
                          ...activeW,
                          pinned: !activeW.pinned,
                        }),
                      ),
                  ],
                  [
                    'Change appearance',
                    Palette,
                    () => setPanel({ type: 'edit', w: activeW }),
                  ],
                  [
                    'Delete workspace',
                    Trash2,
                    () => setPanel({ type: 'delete', w: activeW }),
                  ],
                ] as const
              ).map(([label, I, fn]) => (
                <button
                  key={label}
                  role="menuitem"
                  onClick={() => menuAction(fn)}
                >
                  <I size={14} />
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
        <AnimatePresence>
          {panel && (
            <Suspense
              fallback={
                <div className="backdrop">
                  <span>Opening…</span>
                </div>
              }
            >
              {(panel.type === 'edit' || panel.type === 'new') && (
                <Editor
                  key={panel.w!.id}
                  initial={panel.w!}
                  isNew={panel.type === 'new'}
                  close={close}
                />
              )}
              {panel.type === 'settings' && <Preferences close={close} />}
              {panel.type === 'preview' && panel.w && (
                <Modal title="Workspace preview" onClose={close}>
                  <div className="dialog-body">
                    <div className="preview-hero">
                      <FolderArt w={panel.w} />
                      <div>
                        <h2>{panel.w.name}</h2>
                        <small>
                          {panel.w.items.length}{' '}
                          {panel.w.items.length === 1 ? 'item' : 'items'} ·{' '}
                          {s.stats[panel.w.id]?.count || 0} launches
                        </small>
                      </div>
                    </div>
                    <div className="stack">
                      {(
                        workspaces.find((w) => w.id === panel.w?.id) ?? panel.w
                      ).items.map((i) => (
                        <div
                          className={'item-row ' + (!i.enabled ? 'muted' : '')}
                          key={i.id}
                        >
                          <ItemIcon item={i} />
                          <div className="grow">
                            <strong>{i.name}</strong>
                            <small>
                              {itemLabel(i, profiles)}
                              {i.delay ? ' · ' + i.delay + 's delay' : ''}
                              {!i.enabled ? ' · Disabled' : ''}
                            </small>
                          </div>
                          <button
                            className="icon-btn"
                            aria-label={'Open ' + i.name}
                            onClick={() =>
                              void action(() => window.orbit.launchItem(i.id))
                            }
                          >
                            <ArrowUpRight size={16} />
                          </button>
                        </div>
                      ))}
                      {!panel.w.items.length && (
                        <p className="hint">
                          Add an item to launch this workspace.
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="modal-foot">
                    <button
                      className="secondary"
                      onClick={() =>
                        setPanel({
                          type: 'edit',
                          w:
                            workspaces.find((w) => w.id === panel.w?.id) ??
                            panel.w,
                        })
                      }
                    >
                      <Pencil size={14} />
                      Edit workspace
                    </button>
                    <button
                      disabled={!panel.w.items.some((i) => i.enabled)}
                      className="primary"
                      onClick={() => {
                        close()
                        launch(panel.w!)
                      }}
                    >
                      <Play size={13} />
                      Launch workspace
                    </button>
                  </div>
                </Modal>
              )}
              {panel.type === 'delete' && (
                <Modal title="Delete workspace?" onClose={close}>
                  <p className="dialog-body">
                    Remove “{panel.w?.name}” from Orbit? Your applications and
                    files stay on your computer.
                  </p>
                  <div className="modal-foot">
                    <button className="secondary" onClick={close}>
                      Cancel
                    </button>
                    <button
                      className="danger"
                      onClick={() =>
                        void action(async () => {
                          await window.orbit.remove(panel.w!.id)
                          close()
                        })
                      }
                    >
                      Delete workspace
                    </button>
                  </div>
                </Modal>
              )}
            </Suspense>
          )}
        </AnimatePresence>
        {message && (
          <div className="toast" role="status">
            <span>{message}</span>
            <button
              aria-label="Dismiss notification"
              onClick={() => notify('')}
            >
              <X size={14} />
            </button>
          </div>
        )}
      </div>
    </MotionConfig>
  )
}
function Empty({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="empty">
      <FolderOpen size={28} />
      <h3>{title}</h3>
      <p>{sub}</p>
    </div>
  )
}
