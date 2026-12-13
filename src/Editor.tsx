import { useEffect, useState, type DragEvent } from 'react'
import {
  Plus,
  Check,
  X,
  Search,
  LayoutGrid,
  List,
  FolderOpen,
  File,
  Globe,
  GripVertical,
  ChevronDown,
  ChevronUp,
  ArrowUp,
  ArrowDown,
  Trash2,
  AppWindow,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react'
import { Modal, ShortcutInput, Switch } from './ui'
import { FolderArt, Glyph, glyphs, ItemIcon } from './visuals'
import {
  colors,
  itemLabel,
  profileLabel,
  website,
  type Item,
  type Workspace,
} from './types'
import { action, report, useOrbit } from './store'
import { matchApp } from './search'
import LayoutEditor from './LayoutEditor'

function websiteUrl(value: string) {
  const address = value.trim()
  if (
    !address ||
    (/^[a-z][a-z0-9+.-]*:\/\//i.test(address) && !/^https?:\/\//i.test(address))
  )
    throw Error('Enter an HTTP or HTTPS website address.')
  const url = new URL(
    /^https?:\/\//i.test(address) ? address : 'https://' + address,
  )
  if (url.username || url.password)
    throw Error('Enter a website address without embedded credentials.')
  return url
}

function revealFields(node: HTMLElement | null) {
  node?.scrollIntoView({ block: 'nearest' })
}

function WebsiteFields({
  url,
  name,
  profile,
  change,
  focus = false,
}: {
  url: string
  name: string
  profile?: string
  focus?: boolean
  change: (
    fields: Partial<Pick<Item, 'name' | 'target' | 'chromeProfile'>>,
  ) => void
}) {
  const { profiles, refreshProfiles, loadingProfiles } = useOrbit()
  const missing = profile && !profiles.some((p) => p.id === profile)
  return (
    <div className="website-fields">
      <label className="field">
        Website address
        <input
          autoFocus={focus}
          required
          value={url}
          maxLength={4096}
          onChange={(e) => change({ target: e.target.value })}
          placeholder="https://example.com"
        />
      </label>
      <label className="field">
        Display name
        <input
          value={name}
          maxLength={120}
          onChange={(e) => change({ name: e.target.value })}
          placeholder="Optional"
        />
      </label>
      <div className="field profile-field">
        <span>Chrome profile</span>
        <div className="profile-select">
          <select
            aria-label="Chrome profile"
            value={profile || ''}
            onChange={(e) => change({ chromeProfile: e.target.value })}
          >
            <option value="">Default browser</option>
            {missing && (
              <option value={profile} disabled>
                {profile} · Unavailable
              </option>
            )}
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {profileLabel(p)}
              </option>
            ))}
          </select>
          <button
            className="icon-btn"
            type="button"
            disabled={loadingProfiles}
            aria-label="Refresh Chrome profiles"
            title="Refresh Chrome profiles"
            onClick={() => void refreshProfiles()}
          >
            <RefreshCw size={14} className={loadingProfiles ? 'spin' : ''} />
          </button>
        </div>
        {!loadingProfiles && (missing || !profiles.length) && (
          <small>
            {missing
              ? 'Choose a current Chrome profile to open this site.'
              : 'No local Chrome profiles found. Create one in Chrome, then refresh.'}
          </small>
        )}
      </div>
    </div>
  )
}
export default function Editor({
  initial,
  isNew,
  close,
}: {
  initial: Workspace
  isNew: boolean
  close: () => void
}) {
  const [w, setW] = useState<Workspace>(structuredClone(initial)),
    [tab, setTab] = useState('Workspace'),
    [query, setQuery] = useState(''),
    [view, setView] = useState('list'),
    [sort, setSort] = useState('name'),
    [site, setSite] = useState({ target: '', name: '', chromeProfile: '' }),
    [form, setForm] = useState(false),
    [expanded, setExpanded] = useState(''),
    [saving, setSaving] = useState(false),
    [refresh, setRefresh] = useState(false)
  const library = useOrbit((s) => s.library),
    profiles = useOrbit((s) => s.profiles),
    notify = useOrbit((s) => s.notify)
  const saved = useOrbit((s) =>
    s.snapshot?.workspaces.find((v) => v.id === initial.id),
  )
  useEffect(() => {
    if (!saved) return
    // A first-run scan can finish while the editor is already open.
    setW((draft) => ({
      ...draft,
      items: draft.items.map((entry) => {
        const found = saved.items.find((i) => i.id === entry.id)
        if (
          !found ||
          entry.chromeProfile ||
          entry.type !== 'website' ||
          found.type === 'website'
        )
          return entry
        return {
          ...entry,
          type: found.type,
          target: found.target,
          appMode: found.appMode,
        }
      }),
    }))
  }, [saved])
  const patch = (data: Partial<Workspace>) => setW((v) => ({ ...v, ...data }))
  const changeItem = (id: string, data: Partial<Item>) =>
    setW((v) => ({
      ...v,
      items: v.items.map((i) => (i.id === id ? { ...i, ...data } : i)),
    }))
  const remove = (id: string) =>
    setW((v) => ({
      ...v, items: v.items.filter((i) => i.id !== id),
      layouts: v.layouts?.map(l => ({ ...l, zones: l.zones.map(z =>
        z.itemId === id ? { ...z, itemId: '' } : z) })),
    }))
  const append = (items: Item[]) =>
    setW((v) => ({
      ...v,
      items: [
        ...v.items,
        ...items.map((i) => ({ ...i, id: crypto.randomUUID() })),
      ],
    }))
  function toggle(i: Item) {
    const found = w.items.find((x) => x.target === i.target)
    if (found) remove(found.id)
    else append([i])
  }
  function move(from: number, to: number) {
    if (from === to || to < 0 || to >= w.items.length) return
    const next = [...w.items]
    next.splice(to, 0, next.splice(from, 1)[0])
    patch({ items: next })
  }
  async function drop(e: DragEvent, at?: number) {
    e.preventDefault()
    e.stopPropagation()
    if (e.dataTransfer.files.length) {
      await action(async () =>
        append(await window.orbit.dropFiles([...e.dataTransfer.files])),
      )
      return
    }
    const appId = e.dataTransfer.getData('orbit-app'),
      id = e.dataTransfer.getData('orbit-item')
    if (appId) {
      const i = library.find((i) => i.id === appId)
      if (i && !w.items.some((x) => x.target === i.target)) append([i])
    }
    if (id && at !== undefined) {
      const from = w.items.findIndex((i) => i.id === id)
      if (from >= 0) move(from, at)
    }
  }
  function newWebsite() {
    const url = websiteUrl(site.target)
    return {
      ...website(site.name.trim() || url.hostname, url.href),
      chromeProfile: site.chromeProfile,
    }
  }
  async function save() {
    setSaving(true)
    try {
      const items = w.items.map((i) => {
        if (i.type !== 'website') return i
        const url = websiteUrl(i.target)
        const original = initial.items.find((old) => old.id === i.id)
        return {
          ...i,
          name: i.name.trim() || url.hostname,
          target: original?.target === i.target ? i.target : url.href,
        }
      })
      if (form && site.target.trim()) items.push(newWebsite())
      await window.orbit.save({ ...w, items })
      notify(isNew ? 'Workspace created' : 'Changes saved')
      close()
    } catch (e) {
      report(e)
    } finally {
      setSaving(false)
    }
  }
  const list = library
    .filter((i) => matchApp(query, i.name))
    .sort((a, b) =>
      sort === 'recent'
        ? (b.added || '').localeCompare(a.added || '')
        : matchApp(query, b.name) - matchApp(query, a.name) ||
          a.name.localeCompare(b.name),
    )
  return (
    <Modal
      wide
      title={isNew ? 'New workspace' : 'Edit workspace'}
      onClose={close}
    >
      <div className="editor-layout">
        <aside
          className="editor-preview"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => void drop(e)}
        >
          <div className="preview-art">
            <FolderArt w={w} />
          </div>
          <strong>{w.name || 'Untitled workspace'}</strong>
          <small>
            {w.items.length} {w.items.length === 1 ? 'item' : 'items'}
          </small>
          <div className="selected-tray">
            {w.items.slice(0, 12).map((i) => (
              <button
                key={i.id}
                title={'Remove ' + i.name}
                aria-label={'Remove ' + i.name + ' from selection'}
                onClick={() => remove(i.id)}
              >
                <ItemIcon item={i} />
              </button>
            ))}
          </div>
          <p>Drop apps or files here</p>
        </aside>
        <div className="editor-main">
          <div className="inner-tabs">
            {['Workspace', 'App library', 'Layout', 'Automation'].map((t) => (
              <button
                key={t}
                className={tab === t ? 'chosen' : ''}
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            ))}
          </div>
          <div
            className="editor-content scroll"
            key={tab}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => void drop(e)}
          >
            {tab === 'Workspace' && (
              <>
                <label className="field">
                  Workspace name
                  <input
                    data-autofocus
                    value={w.name}
                    maxLength={64}
                    placeholder="e.g. Morning focus"
                    onChange={(e) => patch({ name: e.target.value })}
                  />
                </label>
                <div className="field">
                  Folder color
                  <div className="swatches">
                    {Object.entries(colors).map(([key, v]) => (
                      <button
                        key={key}
                        aria-label={key + ' folder'}
                        aria-pressed={w.color === key}
                        style={{ background: v }}
                        onClick={() => patch({ color: key })}
                      >
                        {key === w.color && <Check size={13} />}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="field">
                  Folder icon
                  <div className="glyphs">
                    {Object.keys(glyphs).map((g) => (
                      <button
                        aria-label={g + ' icon'}
                        aria-pressed={g === w.glyph}
                        key={g}
                        onClick={() => patch({ glyph: g })}
                      >
                        <Glyph name={g} size={15} />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="field-line">
                  <h3>Launch sequence</h3>
                  <small>
                    {w.items.length} {w.items.length === 1 ? 'item' : 'items'}
                  </small>
                </div>
                <div className="add-tools">
                  <button onClick={() => setTab('App library')}>
                    <AppWindow />
                    Apps
                  </button>
                  <button
                    onClick={() => {
                      setExpanded('')
                      setForm((v) => !v)
                    }}
                  >
                    <Globe />
                    Website
                  </button>
                  {(['file', 'folder'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() =>
                        void action(async () =>
                          append(await window.orbit.browse(t)),
                        )
                      }
                    >
                      {t === 'file' ? <File /> : <FolderOpen />}
                      {t === 'file' ? 'File' : 'Folder'}
                    </button>
                  ))}
                </div>
                {form && (
                  <form
                    className="website-form"
                    ref={revealFields}
                    onSubmit={(e) => {
                      e.preventDefault()
                      try {
                        append([newWebsite()])
                        setForm(false)
                        setSite({ target: '', name: '', chromeProfile: '' })
                      } catch (e) {
                        report(e)
                      }
                    }}
                  >
                    <WebsiteFields
                      focus
                      url={site.target}
                      name={site.name}
                      profile={site.chromeProfile}
                      change={(fields) => setSite((v) => ({ ...v, ...fields }))}
                    />
                    <button className="secondary" type="submit">
                      <Plus size={13} />
                      Add website
                    </button>
                  </form>
                )}
                <div className="stack">
                  {w.items.map((i, n) => (
                    <div
                      key={i.id}
                      className="sequence-block"
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => void drop(e, n)}
                    >
                      <div className="item-row">
                        <span
                          draggable
                          onDragStart={(e) =>
                            e.dataTransfer.setData('orbit-item', i.id)
                          }
                          className="drag-handle"
                          title="Drag to reorder"
                        >
                          <GripVertical size={13} />
                        </span>
                        <ItemIcon item={i} />
                        <button
                          className="grow item-label"
                          onClick={() =>
                            setExpanded(expanded === i.id ? '' : i.id)
                          }
                        >
                          <strong>{i.name}</strong>
                          <small>
                            {itemLabel(i, profiles)}
                            {!i.enabled ? ' · Disabled' : ''}
                          </small>
                        </button>
                        <button
                          className="icon-btn"
                          aria-label={'Configure ' + i.name}
                          onClick={() =>
                            setExpanded(expanded === i.id ? '' : i.id)
                          }
                        >
                          <SlidersHorizontal size={14} />
                        </button>
                        <button
                          className="icon-btn"
                          aria-label={'Remove ' + i.name}
                          onClick={() => remove(i.id)}
                        >
                          <X size={13} />
                        </button>
                      </div>
                      {expanded === i.id && (
                        <div className="item-options" ref={revealFields}>
                          {i.type === 'website' ? (
                            <WebsiteFields
                              url={i.target}
                              name={i.name}
                              profile={i.chromeProfile}
                              change={(fields) => changeItem(i.id, fields)}
                            />
                          ) : (
                            <small className="path">{i.target}</small>
                          )}
                          <div className="setting-row">
                            <span>Enabled</span>
                            <Switch
                              value={i.enabled}
                              label={'Enable ' + i.name}
                              onChange={() =>
                                changeItem(i.id, { enabled: !i.enabled })
                              }
                            />
                          </div>
                          <label className="setting-row">
                            Delay (seconds)
                            <input
                              type="number"
                              min={0}
                              max={300}
                              value={i.delay}
                              onChange={(e) =>
                                changeItem(i.id, {
                                  delay: Number(e.target.value),
                                })
                              }
                            />
                          </label>
                          {['exe', 'shortcut'].includes(i.type) && (
                            <div className="setting-row">
                              <span>Skip if running</span>
                              <Switch
                                value={i.preventDuplicate}
                                label="Skip if running"
                                onChange={() =>
                                  changeItem(i.id, {
                                    preventDuplicate: !i.preventDuplicate,
                                  })
                                }
                              />
                            </div>
                          )}
                          {i.type === 'exe' && (
                            <>
                              <label className="field">
                                Arguments · one per line
                                <textarea
                                  value={i.args.join('\n')}
                                  onChange={(e) =>
                                    changeItem(i.id, {
                                      args: e.target.value
                                        ? e.target.value.split('\n')
                                        : [],
                                    })
                                  }
                                />
                              </label>
                              <label className="field">
                                Working directory
                                <input
                                  value={i.cwd}
                                  placeholder="Optional local folder"
                                  onChange={(e) =>
                                    changeItem(i.id, { cwd: e.target.value })
                                  }
                                />
                              </label>
                            </>
                          )}
                          <div className="inline-buttons">
                            <button
                              disabled={n === 0}
                              onClick={() => move(n, n - 1)}
                            >
                              <ArrowUp size={12} />
                              Move up
                            </button>
                            <button
                              disabled={n === w.items.length - 1}
                              onClick={() => move(n, n + 1)}
                            >
                              <ArrowDown size={12} />
                              Move down
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                {!w.items.length && (
                  <p className="hint">
                    Choose an item above or drop a Windows shortcut here.
                  </p>
                )}
              </>
            )}
            {tab === 'App library' && (
              <>
                <div className="small-search">
                  <Search size={15} />
                  <input
                    aria-label="Search installed applications"
                    placeholder="Search installed applications..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <div className="picker-controls">
                  <button
                    className="secondary"
                    title="Browse executables and Windows shortcuts"
                    onClick={() =>
                      void action(async () =>
                        append(await window.orbit.browse('exe')),
                      )
                    }
                  >
                    <FolderOpen size={14} />
                    Browse apps
                  </button>
                  <select
                    aria-label="Sort applications"
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    <option value="name">By name</option>
                    <option value="recent">Recently added</option>
                  </select>
                  <div className="inline-buttons">
                    <button
                      className={view === 'list' ? 'chosen' : ''}
                      aria-label="List view"
                      onClick={() => setView('list')}
                    >
                      <List size={14} />
                    </button>
                    <button
                      className={view === 'grid' ? 'chosen' : ''}
                      aria-label="Grid view"
                      onClick={() => setView('grid')}
                    >
                      <LayoutGrid size={14} />
                    </button>
                    <button
                      disabled={refresh}
                      aria-label="Refresh app library"
                      onClick={async () => {
                        setRefresh(true)
                        await action(() => window.orbit.refresh())
                        setRefresh(false)
                      }}
                    >
                      <RefreshCw size={14} className={refresh ? 'spin' : ''} />
                    </button>
                  </div>
                </div>
                <div className={'picker ' + view}>
                  {list.map((i) => (
                    <button
                      key={i.id}
                      draggable
                      title={i.target}
                      onDragStart={(e) =>
                        e.dataTransfer.setData('orbit-app', i.id)
                      }
                      className={
                        'pick ' +
                        (w.items.some((x) => x.target === i.target)
                          ? 'picked'
                          : '')
                      }
                      onClick={() => toggle(i)}
                    >
                      <ItemIcon item={i} />
                      <span>{i.name}</span>
                      {view === 'list' && (
                        <small>{itemLabel(i, profiles)}</small>
                      )}
                      <i>
                        {w.items.some((x) => x.target === i.target) && (
                          <Check size={11} />
                        )}
                      </i>
                    </button>
                  ))}
                </div>
                {!list.length && (
                  <p className="hint">
                    No matching apps. Browse for an executable or refresh the
                    library.
                  </p>
                )}
              </>
            )}
            {tab === 'Layout' && <LayoutEditor workspace={w} patch={patch} />}
            {tab === 'Automation' && (
              <>
                <label className="field">
                  Workspace shortcut
                  <ShortcutInput
                    label="Workspace shortcut"
                    value={w.shortcut}
                    onChange={(shortcut) => patch({ shortcut })}
                  />
                  <small>
                    Press the combination to assign it. Backspace clears it.
                  </small>
                </label>
                <label className="field">
                  Daily launch time
                  <input
                    type="time"
                    value={w.schedule}
                    onChange={(e) => patch({ schedule: e.target.value })}
                  />
                  <small>
                    Runs at local time while Orbit is open or in the tray.
                  </small>
                </label>
                {w.schedule && (
                  <button
                    className="secondary"
                    onClick={() => patch({ schedule: '' })}
                  >
                    Remove schedule
                  </button>
                )}
                <div className="setting-row">
                  <span>Pin workspace</span>
                  <Switch
                    label="Pin workspace"
                    value={w.pinned}
                    onChange={() => patch({ pinned: !w.pinned })}
                  />
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      <div className="modal-foot">
        <button className="secondary" onClick={close}>
          Cancel
        </button>
        <button
          disabled={saving || !w.name.trim()}
          className="primary"
          onClick={() => void save()}
        >
          <Check size={14} />
          {isNew ? 'Create workspace' : 'Save changes'}
        </button>
      </div>
    </Modal>
  )
}
