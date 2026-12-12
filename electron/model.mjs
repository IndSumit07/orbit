import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { validProfileId } from './chrome.mjs'
export const colors = [
  'violet',
  'blue',
  'peach',
  'mint',
  'rose',
  'gold',
  'aqua',
  'slate',
]
export const glyphs = [
  'code',
  'briefcase',
  'pen',
  'book',
  'play',
  'game',
  'folder',
  'star',
  'music',
  'coffee',
  'heart',
  'sparkles',
]
export const defaults = {
  theme: 'dark',
  accent: 'violet',
  size: 'standard',
  density: 'comfortable',
  transparency: true,
  motion: true,
  startup: true,
  minimized: true,
  hideAfter: true,
  background: true,
  shortcut: 'Control+Shift+Space',
  focus: false,
}
const text = (v, n = 512) =>
  typeof v === 'string' && v.length <= n && !v.includes('\0')
export function localPath(v) {
  return (
    text(v, 4096) &&
    /^[a-z]:[\\/]/i.test(v) &&
    !v.slice(2).includes(':') &&
    !/[\x00-\x1f]/.test(v)
  )
}
const assert = (v, msg) => {
  if (!v) throw Error(msg)
}
const identifier = (value) =>
  typeof value === 'string' &&
  /^[a-zA-Z0-9_-]{1,100}$/.test(value) &&
  !Object.hasOwn(Object.prototype, value)
    ? value
    : randomUUID()
export function validateShortcut(v) {
  const parts = typeof v === 'string' ? v.split('+') : []
  assert(
    parts.length >= 2 &&
      parts.length <= 5 &&
      parts
        .slice(0, -1)
        .every((x) => ['Control', 'Alt', 'Shift', 'Super'].includes(x)) &&
      new Set(parts).size === parts.length &&
      /^(Space|[A-Z0-9]|F(?:[1-9]|1[0-9]|2[0-4]))$/.test(parts.at(-1)),
    'Choose a modifier and a letter, number, function key or Space.',
  )
  return [
    ...['Control', 'Alt', 'Shift', 'Super'].filter((k) => parts.includes(k)),
    parts.at(-1),
  ].join('+')
}
export function item(input) {
  assert(
    input && text(input.name, 120) && input.name.trim(),
    'Each item needs a name.',
  )
  const { type, target } = input
  const chromeProfile = input.chromeProfile ?? ''
  assert(
    chromeProfile === '' ||
      (type === 'website' && validProfileId(chromeProfile)),
    'Invalid Chrome profile.',
  )
  if (type === 'website') {
    assert(text(target, 4096), 'Invalid website.')
    let url
    try {
      url = new URL(target)
    } catch {
      throw Error('Enter a full website URL.')
    }
    assert(
      ['https:', 'http:'].includes(url.protocol) &&
        !url.username &&
        !url.password,
      'Use an HTTP or HTTPS website address without credentials.',
    )
  } else if (type === 'store') {
    assert(
      text(target) && /^[\w.-]+_[\w]+![\w.-]+$/.test(target),
      'Invalid packaged application.',
    )
  } else {
    assert(
      ['exe', 'shortcut', 'file', 'folder'].includes(type) && localPath(target),
      'Choose a local Windows path.',
    )
    const ext = path.win32.extname(target).toLowerCase()
    if (type === 'exe') assert(ext === '.exe', 'Choose a Windows executable.')
    if (type === 'shortcut')
      assert(ext === '.lnk', 'Choose a Windows shortcut.')
    if (type === 'file')
      assert(
        ![
          '.lnk',
          '.url',
          '.exe',
          '.com',
          '.cmd',
          '.bat',
          '.ps1',
          '.vbs',
          '.js',
          '.hta',
          '.msi',
          '.scr',
          '.pif',
          '.cpl',
          '.reg',
          '.wsf',
        ].includes(ext),
        'Choose a document or add an executable as an app.',
      )
  }
  const args = input.args ?? []
  assert(
    Array.isArray(args) &&
      args.length <= 80 &&
      args.every((v) => text(v, 4096)),
    'Invalid executable arguments.',
  )
  const cwd = input.cwd ?? ''
  assert(!cwd || localPath(cwd), 'Choose a local working directory.')
  const delay = input.delay ?? 0
  assert(
    Number.isInteger(delay) && delay >= 0 && delay <= 300,
    'Delay must be between 0 and 300 seconds.',
  )
  const id = identifier(input.id)
  return {
    id,
    name: input.name.trim(),
    type,
    target,
    ...(chromeProfile ? { chromeProfile } : {}),
    args: type === 'exe' ? args : [],
    cwd: type === 'exe' ? cwd : '',
    delay,
    enabled: input.enabled !== false,
    preventDuplicate: input.preventDuplicate === true,
  }
}
export function workspace(input) {
  assert(
    input && text(input.name, 64) && input.name.trim(),
    'Give this workspace a name (up to 64 characters).',
  )
  assert(
    Array.isArray(input.items) && input.items.length <= 100,
    'A workspace supports up to 100 items.',
  )
  const items = input.items.map(item)
  assert(
    new Set(items.map((i) => i.id)).size === items.length,
    'Duplicate item identifier.',
  )
  const schedule = input.schedule ?? ''
  assert(
    !schedule || /^([01]\d|2[0-3]):[0-5]\d$/.test(schedule),
    'Choose a valid daily launch time.',
  )
  return {
    id: identifier(input.id),
    name: input.name.trim(),
    color: colors.includes(input.color) ? input.color : 'violet',
    glyph: glyphs.includes(input.glyph) ? input.glyph : 'folder',
    pinned: input.pinned === true,
    items,
    shortcut: input.shortcut ? validateShortcut(input.shortcut) : '',
    schedule,
  }
}
export function preferences(input) {
  assert(input && typeof input === 'object', 'Invalid preferences.')
  const next = { ...defaults }
  for (const key of [
    'startup',
    'minimized',
    'hideAfter',
    'background',
    'focus',
    'motion',
    'transparency',
  ]) {
    assert(typeof input[key] === 'boolean', 'Invalid preference: ' + key)
    next[key] = input[key]
  }
  for (const [key, values] of Object.entries({
    theme: ['dark', 'light', 'system'],
    accent: colors,
    size: ['small', 'standard', 'large'],
    density: ['compact', 'comfortable'],
  })) {
    assert(values.includes(input[key]), 'Invalid ' + key)
    next[key] = input[key]
  }
  next.shortcut = validateShortcut(input.shortcut)
  return next
}
export function parseBackup(raw) {
  assert(
    raw &&
      raw.format === 'orbit-workspaces' &&
      raw.version === 1 &&
      Array.isArray(raw.workspaces) &&
      raw.workspaces.length <= 200,
    'Choose an Orbit version 1 workspace export.',
  )
  return raw.workspaces.map((rawWorkspace) => {
    const w = workspace(rawWorkspace)
    return {
      ...w,
      id: randomUUID(),
      items: w.items.map((i) => ({ ...i, id: randomUUID() })),
      shortcut: '',
      schedule: '',
    }
  })
}
export function starters() {
  const web = (name, target) => ({
    name,
    target: 'https://' + target,
    type: 'website',
  })
  const data = [
    [
      'Development',
      'violet',
      'code',
      [
        web('Visual Studio Code', 'vscode.dev'),
        web('GitHub', 'github.com'),
        web('Stack Overflow', 'stackoverflow.com'),
      ],
    ],
    [
      'Productivity',
      'blue',
      'briefcase',
      [
        web('Google Calendar', 'calendar.google.com'),
        web('Notion', 'notion.so'),
        web('Gmail', 'mail.google.com'),
      ],
    ],
    [
      'Design studio',
      'peach',
      'pen',
      [
        web('Figma', 'figma.com'),
        web('Dribbble', 'dribbble.com'),
        web('Behance', 'behance.net'),
      ],
    ],
    [
      'Study',
      'mint',
      'book',
      [
        web('Wikipedia', 'wikipedia.org'),
        web('Khan Academy', 'khanacademy.org'),
        web('Google Drive', 'drive.google.com'),
      ],
    ],
    [
      'Entertainment',
      'rose',
      'play',
      [
        web('Spotify', 'open.spotify.com'),
        web('YouTube', 'youtube.com'),
        web('Netflix', 'netflix.com'),
      ],
    ],
    [
      'Gaming',
      'gold',
      'game',
      [
        web('Steam', 'store.steampowered.com'),
        web('Discord', 'discord.com'),
        web('Twitch', 'twitch.tv'),
      ],
    ],
  ]
  return data.map(([name, color, glyph, items], n) =>
    workspace({ name, color, glyph, items, pinned: n === 0 }),
  )
}
