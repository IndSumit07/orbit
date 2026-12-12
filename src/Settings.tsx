import { useState, type ReactNode } from 'react'
import {
  SlidersHorizontal,
  Palette,
  Keyboard,
  AppWindow,
  Database,
  RefreshCw,
  Plus,
  Trash2,
  Check,
  Activity,
  Download,
  Upload,
} from 'lucide-react'
import { Modal, Switch, ShortcutInput } from './ui'
import { useOrbit, action, report } from './store'
import { colors, type Prefs, type Workspace } from './types'
import { ItemIcon } from './visuals'
function Row({
  name,
  help,
  children,
}: {
  name: string
  help?: string
  children: ReactNode
}) {
  return (
    <div className="setting-row">
      <div>
        <strong>{name}</strong>
        {help && <small>{help}</small>}
      </div>
      {children}
    </div>
  )
}
export default function Settings({ close }: { close: () => void }) {
  const s = useOrbit((v) => v.snapshot)!,
    profiles = useOrbit((v) => v.profiles),
    library = useOrbit((v) => v.library),
    notify = useOrbit((v) => v.notify),
    p = s.settings
  const [section, setSection] = useState('General'),
    [combo, setCombo] = useState(p.shortcut),
    [refresh, setRefresh] = useState(false),
    [confirm, setConfirm] = useState(''),
    [incoming, setIncoming] = useState<Workspace[]>([])
  const update = (d: Partial<Prefs>) =>
    action(() => window.orbit.prefs({ ...p, ...d }))
  const tog = (key: keyof Prefs, name: string, help?: string) => (
    <Row name={name} help={help}>
      <Switch
        label={name}
        value={!!p[key]}
        onChange={() => void update({ [key]: !p[key] })}
      />
    </Row>
  )
  const select = (key: keyof Prefs, name: string, options: string[]) => (
    <Row name={name}>
      <select
        aria-label={name}
        value={String(p[key])}
        onChange={(e) => void update({ [key]: e.target.value })}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o[0].toUpperCase() + o.slice(1)}
          </option>
        ))}
      </select>
    </Row>
  )
  return (
    <Modal title="Settings" wide onClose={close}>
      <div className="settings-layout">
        <nav className="settings-nav">
          {(
            [
              ['General', SlidersHorizontal],
              ['Appearance', Palette],
              ['Shortcuts', Keyboard],
              ['Applications', AppWindow],
              ['Data', Database],
              ['Activity', Activity],
            ] as const
          ).map(([name, I]) => (
            <button
              key={name}
              className={name === section ? 'active' : ''}
              onClick={() => {
                setSection(name)
                setConfirm('')
              }}
            >
              <I size={15} />
              {name}
            </button>
          ))}
        </nav>
        <section className="settings-content scroll">
          <h3>{section}</h3>
          {section === 'General' && (
            <>
              {tog('startup', 'Launch on Windows startup')}
              {tog(
                'minimized',
                'Start silently at login',
                'Keep the launcher in the system tray at sign-in.',
              )}
              {tog('hideAfter', 'Hide after launch')}
              {tog(
                'background',
                'Keep running when closed',
                'Use the tray icon or global shortcut to return.',
              )}
              {tog(
                'focus',
                'Focus mode',
                'Minimize existing windows before launching a workspace.',
              )}
            </>
          )}
          {section === 'Appearance' && (
            <>
              {select('theme', 'Theme', ['dark', 'light', 'system'])}
              <Row name="Accent color">
                <div className="swatches tight">
                  {Object.entries(colors).map(([k, v]) => (
                    <button
                      key={k}
                      aria-label={k + ' accent'}
                      style={{ background: v }}
                      onClick={() => void update({ accent: k })}
                    >
                      {p.accent === k && <Check size={11} />}
                    </button>
                  ))}
                </div>
              </Row>
              {select('size', 'Folder size', ['small', 'standard', 'large'])}
              {select('density', 'Grid density', ['compact', 'comfortable'])}
              {tog('transparency', 'Glass transparency')}
              {tog('motion', 'Spring animations')}
            </>
          )}
          {section === 'Shortcuts' && (
            <>
              {s.warning && <p className="hint">{s.warning}</p>}
              <label className="field">
                Global launcher shortcut
                <ShortcutInput
                  label="Global launcher shortcut"
                  value={combo}
                  onChange={setCombo}
                />
              </label>
              <button
                className="secondary"
                disabled={!combo || combo === p.shortcut}
                onClick={() => void update({ shortcut: combo })}
              >
                Apply shortcut
              </button>
              <h4>Workspace shortcuts</h4>
              {s.workspaces.map((w) => (
                <WorkspaceShortcut key={w.id + w.shortcut} w={w} />
              ))}
              <button
                className="secondary browse"
                onClick={() =>
                  void action(async () => {
                    await window.orbit.resetShortcuts()
                    setCombo('Control+Shift+Space')
                    notify('Shortcuts reset')
                  })
                }
              >
                Reset shortcuts
              </button>
            </>
          )}
          {section === 'Applications' && (
            <>
              <Row
                name={library.length + ' indexed applications'}
                help={
                  s.updated
                    ? 'Last refreshed ' + new Date(s.updated).toLocaleString()
                    : 'Discover Windows applications.'
                }
              >
                <button
                  disabled={refresh}
                  className="secondary"
                  onClick={async () => {
                    setRefresh(true)
                    await action(() => window.orbit.refresh())
                    setRefresh(false)
                  }}
                >
                  <RefreshCw size={13} className={refresh ? 'spin' : ''} />
                  {refresh ? 'Indexing…' : 'Refresh'}
                </button>
              </Row>
              <Row name="Manually added applications">
                <button
                  className="secondary"
                  onClick={() => void action(() => window.orbit.manualAdd())}
                >
                  <Plus size={13} />
                  Browse
                </button>
              </Row>
              {s.manual.map((i) => (
                <div key={i.id} className="item-row">
                  <ItemIcon item={i} />
                  <strong className="grow">{i.name}</strong>
                  <button
                    className="icon-btn"
                    aria-label={'Remove ' + i.name}
                    onClick={() =>
                      void action(() => window.orbit.manualRemove(i.id))
                    }
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </>
          )}
          {section === 'Data' && (
            <>
              <Row
                name="Export workspaces"
                help="Save your workspace definitions as a JSON file."
              >
                <button
                  className="secondary"
                  onClick={() =>
                    void action(async () => {
                      if (await window.orbit.export())
                        notify('Workspaces exported')
                    })
                  }
                >
                  <Download size={13} />
                  Export
                </button>
              </Row>
              <Row
                name="Import workspaces"
                help="Review a backup and add its workspaces to your library."
              >
                <button
                  className="secondary"
                  onClick={() =>
                    void action(async () => {
                      const rows = await window.orbit.readImport()
                      if (rows.length) {
                        setIncoming(rows)
                        setConfirm('import')
                      }
                    })
                  }
                >
                  <Upload size={13} />
                  Import
                </button>
              </Row>
              {confirm === 'import' && (
                <div className="review">
                  <strong>Review {incoming.length} workspaces</strong>
                  <p>
                    Imported schedules and shortcuts start disabled. Review
                    executable paths and arguments before launching.
                  </p>
                  {incoming.map((w) => (
                    <details key={w.id}>
                      <summary>
                        {w.name} · {w.items.length} items
                      </summary>
                      {w.items.map((i) => (
                        <p key={i.id} className="path">
                          {i.name} · {i.target} {i.args.join(' ')} {i.cwd}
                          {i.chromeProfile &&
                            ' · Chrome · ' +
                              (profiles.find((p) => p.id === i.chromeProfile)
                                ?.name || 'Unavailable') +
                              ' · ' +
                              i.chromeProfile}
                        </p>
                      ))}
                    </details>
                  ))}
                  <div className="inline-buttons">
                    <button onClick={() => setConfirm('')}>Cancel</button>
                    <button
                      onClick={() =>
                        void action(async () => {
                          await window.orbit.import()
                          setConfirm('')
                          notify('Workspaces imported')
                        })
                      }
                    >
                      Confirm import
                    </button>
                  </div>
                </div>
              )}
              <Row
                name="Reset application data"
                help="Restore starter workspaces and clear preferences and history."
              >
                <button
                  className="secondary red-text"
                  onClick={() => setConfirm('reset')}
                >
                  Reset data
                </button>
              </Row>
              {confirm === 'reset' && (
                <div className="review">
                  <p>
                    Delete your workspaces, manual applications and usage
                    history? Export a backup first if you need a copy.
                  </p>
                  <div className="inline-buttons">
                    <button onClick={() => setConfirm('')}>Cancel</button>
                    <button
                      className="red-text"
                      onClick={() =>
                        void action(async () => {
                          await window.orbit.reset()
                          setConfirm('')
                          notify('Orbit reset')
                        })
                      }
                    >
                      Reset Orbit
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
          {section === 'Activity' && (
            <>
              <Row
                name="Workspace launches"
                help="Usage history is stored on this computer."
              >
                <b className="metric">
                  {Object.values(s.stats).reduce((n, x) => n + x.count, 0)}
                </b>
              </Row>
              {s.activity.length === 0 ? (
                <p className="hint">Your launch history will appear here.</p>
              ) : (
                s.activity.map((a, n) => (
                  <div className="activity" key={a.time + '-' + n}>
                    <strong>{a.title}</strong>
                    <small>
                      {new Date(a.time).toLocaleString()} · {a.opened} opened ·{' '}
                      {a.skipped} skipped
                    </small>
                    {a.failures.map((f, i) => (
                      <small className="red-text" key={i}>
                        {f}
                      </small>
                    ))}
                  </div>
                ))
              )}
            </>
          )}
        </section>
      </div>
    </Modal>
  )
}
function WorkspaceShortcut({ w }: { w: Workspace }) {
  const [shortcut, setShortcut] = useState(w.shortcut)
  return (
    <div className="setting-row shortcut-row">
      <span>{w.name}</span>
      <ShortcutInput
        value={shortcut}
        label={w.name + ' shortcut'}
        onChange={setShortcut}
      />
      <button
        className="icon-btn"
        aria-label={'Save ' + w.name + ' shortcut'}
        disabled={shortcut === w.shortcut}
        onClick={() => void action(() => window.orbit.save({ ...w, shortcut }))}
      >
        <Check size={14} />
      </button>
    </div>
  )
}
