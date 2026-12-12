import test from 'node:test'
import assert from 'node:assert/strict'
import { starterIds, preferDesktopApps } from '../electron/desktop-apps.mjs'
import {
  defaults,
  preferences,
  starters,
  workspace,
  item,
  parseBackup,
  localPath,
  validateShortcut,
} from '../electron/model.mjs'
test('starter library has six editable launchable workspaces with unique identities', () => {
  const w = starters()
  assert.equal(w.length, 6)
  assert.equal(new Set(w.map((x) => x.id)).size, 6)
  for (const x of w) {
    assert.deepEqual(workspace(x), x)
    assert.ok(
      x.items.every((i) => i.enabled && i.target.startsWith('https://')),
    )
  }
})
test('defaults and preferences reject malformed values', () => {
  assert.deepEqual(preferences(defaults), defaults)
  for (const bad of [
    { theme: 'other' },
    { motion: 1 },
    { hideAfter: 'false' },
    { shortcut: 'Space' },
  ])
    assert.throws(() => preferences({ ...defaults, ...bad }))
})
test('accelerators require distinct modifiers and a supported key', () => {
  for (const good of ['Control+Shift+Space', 'Alt+F12', 'Super+G'])
    assert.equal(validateShortcut(good), good)
  for (const bad of [
    'Ctrl',
    'Control+Control+X',
    'Alt+F25',
    'Control+',
    'Space',
  ])
    assert.throws(() => validateShortcut(bad))
})
test('local items accept typed absolute paths and preserve literal arguments', () => {
  const e = item({
    name: 'Editor',
    target: 'C:\\Program Files\\Editor\\edit.exe',
    type: 'exe',
    cwd: 'D:\\project',
    args: ['D:\\a b', 'x & y'],
    delay: 5,
    enabled: false,
  })
  assert.deepEqual(e.args, ['D:\\a b', 'x & y'])
  assert.equal(e.enabled, false)
  assert.equal(e.delay, 5)
  for (const p of [
    'relative.exe',
    '\\\\server\\path',
    'C:\\file:name',
    'file:///C:/x',
  ])
    assert.equal(localPath(p), false)
})
test('websites accept only HTTP(S) without embedded credentials', () => {
  for (const target of [
    'file:///C:/notes',
    'javascript:alert(1)',
    'https://me:pass@example.com',
    'not a url',
  ])
    assert.throws(() => item({ name: 'x', type: 'website', target }))
})
test('item validation rejects unexpected types, program/file mismatches and excessive delays', () => {
  for (const bad of [
    { type: 'other' },
    { target: 'C:\\a.cmd' },
    { delay: 301 },
    { delay: -1 },
    { args: 'one' },
    { cwd: 'relative' },
  ])
    assert.throws(() =>
      item({ name: 'x', target: 'C:\\a.exe', type: 'exe', ...bad }),
    )
  assert.throws(() => item({ name: 'x', type: 'file', target: 'C:\\a.lnk' }))
  assert.throws(() => item({ name: 'x', type: 'store', target: 'shell:bad' }))
  assert.equal(
    item({
      name: 'Calc',
      type: 'store',
      target: 'Microsoft.WindowsCalculator_8wekyb3d8bbwe!App',
    }).type,
    'store',
  )
})
test('imports validate all entries and clear automatic triggers', () => {
  const w = { ...starters()[0], shortcut: 'Alt+Q', schedule: '09:00' }
  const [copy] = parseBackup({
    format: 'orbit-workspaces',
    version: 1,
    workspaces: [w],
  })
  assert.notEqual(copy.id, w.id)
  assert.equal(copy.shortcut, '')
  assert.equal(copy.schedule, '')
  assert.notEqual(copy.items[0].id, w.items[0].id)
  assert.deepEqual(
    copy.items.map((i) => i.target),
    w.items.map((i) => i.target),
  )
  for (const raw of [
    {},
    { format: 'orbit-workspaces', version: 2, workspaces: [] },
    {
      format: 'orbit-workspaces',
      version: 1,
      workspaces: [w, { ...w, name: '' }],
    },
  ])
    assert.throws(() => parseBackup(raw))
})
test('workspaces reject duplicate launch IDs and invalid schedules', () => {
  const w = starters()[0]
  for (const change of [
    { items: [w.items[0], w.items[0]] },
    { schedule: '24:50' },
    { name: ' ' },
    { items: new Array(101).fill(w.items[0]) },
  ])
    assert.throws(() => workspace({ ...w, ...change }))
})

test('upgrade uses Windows shortcuts and keeps web apps with the same proxy distinct', () => {
  const list = starters()
  const library = ['Spotify', 'YouTube', 'Visual Studio Code'].map((name) => ({
    type: 'shortcut',
    name,
    target: 'C:\\Desktop\\' + name + '.lnk',
    appMode: name !== 'Visual Studio Code',
    resolved:
      name === 'Visual Studio Code'
        ? 'C:\\Code.exe'
        : 'C:\\Brave\\chrome_proxy.exe',
  }))
  const music = list[4].items[0]
  music.enabled = false
  music.delay = 9
  const upgraded = preferDesktopApps(list, starterIds(list), library)
  assert.equal(upgraded[0].items[0].target, library[2].target)
  assert.equal(upgraded[4].items[1].target, library[1].target)
  assert.deepEqual(upgraded[4].items[0], {
    ...music,
    type: 'shortcut',
    target: library[0].target,
  })
  assert.deepEqual(upgraded[4].items[2], list[4].items[2])
  assert.deepEqual(
    preferDesktopApps(upgraded, starterIds(upgraded), library),
    upgraded,
  )
})
test('custom URLs, unrelated browser shortcuts and schedules are preserved', () => {
  const list = starters()
  list[0].schedule = '09:00'
  list[4].items[0].target = 'https://open.spotify.com/playlist/custom'
  const library = [
    { name: 'Spotify', type: 'exe', target: 'C:\\Spotify.exe' },
    {
      name: 'YouTube',
      type: 'shortcut',
      target: 'C:\\YouTube.lnk',
      resolved: 'C:\\chrome.exe',
    },
    { name: 'Visual Studio Code', type: 'exe', target: 'C:\\Code.exe' },
  ]
  assert.deepEqual(preferDesktopApps(list, starterIds(list), library), list)
})
