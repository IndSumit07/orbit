import { _electron } from 'playwright-core'
import { strict as assert } from 'node:assert'
import {
  mkdtemp,
  mkdir,
  readFile,
  access,
  writeFile,
  realpath,
  rm,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { defaults, starters } from '../electron/model.mjs'
const profile = await mkdtemp(path.join(tmpdir(), 'orbit-qa-'))
const marker = path.join(profile, 'launched.txt'),
  backup = path.join(profile, 'backup.json')
const env = { ...process.env }
delete env.ELECTRON_RUN_AS_NODE
const executablePath = process.env.ORBIT_TEST_EXE
// Exercise an upgrade from a 1.0 profile, alongside the installed Orbit.
const shortcut = 'Control+Shift+F10'
const original = starters()
await writeFile(
  path.join(profile, 'orbit.json'),
  JSON.stringify({
    settings: { ...defaults, shortcut },
    workspaces: original,
  }),
)
const devServer = process.argv.includes('--dev')
  ? await (await import('vite')).createServer()
  : null
if (devServer) {
  await devServer.listen()
  env.ORBIT_DEV_URL = 'http://127.0.0.1:5173'
}
const launch = (extraArgs = []) =>
  _electron.launch({
    executablePath,
    args: [
      ...(executablePath ? [] : ['.']),
      '--user-data-dir=' + profile,
      '--disable-backgrounding-occluded-windows',
      ...extraArgs,
    ],
    env,
    timeout: 90000,
  })
let desktop
const errors = []
try {
  await mkdir('test-results', { recursive: true })
  desktop = await launch()
  let page = await desktop.firstWindow()
  page.setDefaultTimeout(60000)
  page.on('pageerror', (e) => errors.push(e.message))
  const btn = (name) => page.getByRole('button', { name, exact: true })
  await btn('Preview Development').waitFor({ timeout: 60000 })
  await page.evaluate(() => window.orbit.refresh())
  const desktopApps = await page.evaluate(async () => {
    const state = await window.orbit.state()
    return state.workspaces
      .flatMap((w) => w.items)
      .filter((i) => i.type !== 'website')
      .map((i) => ({
        name: i.name,
        type: i.type,
        target: i.target,
        appMode: i.appMode,
        id: i.id,
      }))
  })
  const installedSites=desktopApps.filter(app=>app.appMode && app.type==='shortcut')
  if (installedSites.length) {
    const rules=await page.evaluate(items=>window.orbit.layoutSupport({items}),installedSites)
    for (const app of installedSites) assert.match(rules[app.id].reason,/browser shortcut/)
    console.log('Layout excluded installed browser shortcuts:',installedSites.map(app=>app.name))
  }
  await btn('App library').click()
  const search = page.getByLabel('Universal search')
  for (const app of desktopApps) {
    await search.fill(app.name === 'Visual Studio Code' ? 'VS Code' : app.name)
    await page
      .locator('.result')
      .filter({ hasText: app.name })
      .first()
      .waitFor()
    assert.equal(
      await page.locator('.result').first().getAttribute('title'),
      app.target,
    )
  }
  await search.fill('')
  await page.screenshot({ path: 'test-results/orbit-library.png' })
  await btn('All workspaces').click()
  if (process.argv.includes('--verify-desktop-launches')) {
    await page.evaluate(async () =>
      window.orbit.prefs({
        ...(await window.orbit.state()).settings,
        hideAfter: false,
      }),
    )
    for (const name of ['Visual Studio Code', 'Spotify', 'YouTube']) {
      const app = desktopApps.find((i) => i.name === name)
      assert.ok(
        app && app.type === 'shortcut' && app.target.endsWith('.lnk'),
        name + ' should use an installed shortcut',
      )
      assert.equal(Boolean(app.appMode), name !== 'Visual Studio Code')
      const outcome = await page.evaluate(
        (id) => window.orbit.launchItem(id),
        app.id,
      )
      assert.equal(outcome.opened, 1, JSON.stringify(outcome.failures))
      console.log('Launched Windows shortcut:', name)
    }
    await page.bringToFront()
    await sleep(6800)
  }
  await page.locator('.folder-apps img').first().waitFor()
  await page.waitForFunction(() =>
    [...document.images].every((img) => img.complete),
  )
  await sleep(500)
  assert.equal(await page.locator('.tile').count(), 6)
  assert.equal(await page.evaluate(() => window.require), undefined)
  await page.screenshot({ path: 'test-results/orbit-dark.png' })
  await page.keyboard.press('Control+,')
  await btn('Appearance').click()
  await page.getByLabel('Theme', { exact: true }).selectOption('light')
  await page.waitForFunction(
    () => document.documentElement.dataset.theme === 'light',
  )
  await page.keyboard.press('Escape')
  await sleep(400)
  await page.screenshot({ path: 'test-results/orbit-light.png' })
  await page.keyboard.press('Control+,')
  await btn('Appearance').click()
  await page.getByLabel('Theme', { exact: true }).selectOption('dark')
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await btn('Preview Development').click()
  await page.getByRole('dialog').getByText('GitHub', { exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await page.getByLabel('Universal search').fill('vsc')
  await page
    .locator('.result')
    .filter({ hasText: 'Visual Studio Code' })
    .first()
    .waitFor()
  await page.getByLabel('Universal search').fill('')
  await btn('Pinned').click()
  assert.equal(await page.locator('.tile').count(), 1)
  await btn('All workspaces').click()
  const first = await btn('Launch Development').boundingBox()
  const second = await btn('Launch Productivity').boundingBox()
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2)
  await page.mouse.down()
  await page.mouse.move(
    second.x + second.width / 2,
    second.y + second.height / 2,
    { steps: 14 },
  )
  await page.mouse.up()
  await page.waitForFunction(
    () =>
      document.querySelector('.tile-info strong')?.textContent ===
      'Productivity',
  )
  const originalOrder = await page.evaluate(async () => {
    const list = (await window.orbit.state()).workspaces
    return [list[1].id, list[0].id, ...list.slice(2).map((w) => w.id)]
  })
  await page.evaluate((ids) => window.orbit.reorder(ids), originalOrder)
  await btn('New workspace').click()
  await page.getByLabel('Workspace name', { exact: true }).fill('QA workspace')
  await btn('mint folder').click()
  await btn('Website').click()
  await page.getByLabel('Website address').fill('https://example.com')
  await page.getByLabel('Display name').fill('Example')
  await btn('Add website').click()
  await btn('Create workspace').click()
  await btn('Preview QA workspace').waitFor()
  await btn('Launch QA workspace').click({ button: 'right' })
  await page
    .getByRole('menuitem', { name: 'Duplicate workspace', exact: true })
    .click()
  await btn('Preview QA workspace copy').waitFor()
  const discovery = await page.evaluate(
    async () => (await window.orbit.library()).length,
  )
  assert.ok(discovery >= 0)
  if (discovery > 0) {
    await btn('New workspace').click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'App library' })
      .click()
    await btn('Grid view').click()
    await page.locator('.pick').first().click()
    assert.equal(await page.locator('.selected-tray button').count(), 1)
    await btn('List view').click()
    await btn('Cancel').click()
    await page.getByRole('dialog').waitFor({ state: 'hidden' })
  }
  await desktop.evaluate(({ globalShortcut }) => {
    if (!globalShortcut.register('Control+Alt+F11', () => {}))
      throw Error('Test shortcut unavailable')
  })
  const preservedShortcut = await page.evaluate(async () => {
    const { settings } = await window.orbit.state()
    try {
      await window.orbit.prefs({ ...settings, shortcut: 'Control+Alt+F11' })
      return ''
    } catch {
      return (await window.orbit.state()).settings.shortcut
    }
  })
  assert.equal(preservedShortcut, shortcut)
  await desktop.evaluate(({ globalShortcut }) =>
    globalShortcut.unregister('Control+Alt+F11'),
  )
  await page.evaluate(async () => {
    const s = await window.orbit.state()
    await window.orbit.prefs({ ...s.settings, hideAfter: false })
  })
  const id = await page.evaluate(
    async ({ marker, nodePath }) => {
      const base = {
        id: 'qa-good',
        name: 'Write launch marker',
        type: 'exe',
        target: nodePath,
        args: [
          '-e',
          'require("node:fs").writeFileSync(process.argv[1],"launched")',
          marker,
        ],
        enabled: true,
        delay: 0,
        cwd: '',
        preventDuplicate: false,
      }
      return window.orbit.save({
        id: 'qa-engine',
        name: 'Engine verification',
        glyph: 'code',
        color: 'blue',
        pinned: false,
        schedule: '',
        shortcut: '',
        items: [
          {
            ...base,
            id: 'qa-missing',
            name: 'Missing item',
            target: marker + '.missing.exe',
          },
          base,
          { ...base, id: 'qa-disabled', enabled: false },
        ],
      })
    },
    { marker, nodePath: process.execPath },
  )
  const run = await page.evaluate((id) => window.orbit.launch(id), id)
  assert.equal(run.failures.length, 1)
  assert.equal(run.opened, 1)
  for (let n = 0; n < 40; n++) {
    try {
      await access(marker)
      break
    } catch {
      await sleep(100)
    }
  }
  assert.equal(await readFile(marker, 'utf8'), 'launched')
  const scheduleId = await page.evaluate(async (id) => {
    const workspace = (await window.orbit.state()).workspaces.find(
      (w) => w.id === id,
    )
    return window.orbit.save({
      ...workspace,
      id: 'qa-scheduler',
      name: 'Scheduler verification',
      schedule: new Date(Date.now() + 16000).toTimeString().slice(0, 5),
      items: [
        {
          ...workspace.items[1],
          id: 'qa-already-running',
          preventDuplicate: true,
        },
      ],
    })
  }, id)
  let scheduled
  const deadline = Date.now() + 65000
  while (!scheduled && Date.now() < deadline) {
    const state = await page.evaluate(() => window.orbit.state())
    if (state.stats[scheduleId]?.count === 1)
      scheduled = state.activity.find(
        (a) => a.title === 'Scheduler verification',
      )
    if (!scheduled) await sleep(500)
  }
  assert.ok(scheduled, 'Scheduled launch did not complete before the timeout')
  assert.equal(scheduled.skipped, 1)
  assert.equal(scheduled.opened, 0)
  await desktop.evaluate(({ dialog }, file) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: file })
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] })
  }, backup)
  await page.evaluate(() => window.orbit.export())
  const exported = JSON.parse(await readFile(backup, 'utf8'))
  assert.equal(exported.format, 'orbit-workspaces')
  await page.evaluate(async () => {
    const items = await window.orbit.readImport()
    if (!items.length) throw Error('Empty import')
    await window.orbit.import()
  })
  const before = await page.evaluate(
    async () => (await window.orbit.state()).workspaces.length,
  )
  await writeFile(backup, '{"version":999}')
  assert.equal(
    await page.evaluate(async () => {
      try {
        await window.orbit.readImport()
        return false
      } catch {
        return true
      }
    }),
    true,
  )
  await desktop.evaluate(({ globalShortcut }, key) => {
    if (!globalShortcut.isRegistered(key))
      throw Error('Test global shortcut is unavailable')
  }, shortcut)
  await desktop.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].close(),
  )
  assert.equal(
    await desktop.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].isVisible(),
    ),
    false,
  )
  await desktop.close()
  desktop = await launch(['--login'])
  page = await desktop.firstWindow()
  await page.waitForFunction(
    () => document.querySelectorAll('.tile').length > 6,
    undefined,
    { polling: 100, timeout: 30000 },
  )
  assert.equal(
    await desktop.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].isVisible(),
    ),
    false,
  )
  const persisted = await page.evaluate(() => window.orbit.state())
  assert.equal(persisted.workspaces.length, before)
  for (const app of desktopApps) {
    assert.equal(
      persisted.workspaces.flatMap((w) => w.items).find((i) => i.id === app.id)
        ?.target,
      app.target,
    )
  }
  assert.equal(persisted.stats['qa-engine'].count, 1)
  assert.deepEqual(errors, [])
  console.log(
    JSON.stringify(
      {
        passed: true,
        application:
          executablePath ||
          (devServer
            ? 'Vite development server'
            : 'development runtime + production renderer'),
        discovered: discovery,
        desktopApps: desktopApps.map((i) => i.name),
        workspacePersistence: before,
        individualFailures: run.failures.length,
        successfulNativeLaunches: run.opened,
        scheduledDuplicateSkips: scheduled.skipped,
        silentLogin: true,
        screenshots: 'test-results',
      },
      null,
      2,
    ),
  )
} catch (error) {
  console.error('Renderer errors:', errors)
  const page = desktop?.windows()[0]
  if (page) {
    console.error(
      'Window:',
      page.url(),
      (await page.locator('body').innerText()).slice(0, 700),
    )
    await page
      .screenshot({ path: 'test-results/last-failure.png' })
      .catch(() => {})
  }
  throw error
} finally {
  if (desktop) await desktop.close()
  if (devServer) await devServer.close()
  const tempRoot = await realpath(tmpdir())
  const testPath = await realpath(profile)
  if (
    path.dirname(testPath) === tempRoot &&
    path.basename(testPath).startsWith('orbit-qa-')
  ) {
    await rm(testPath, {
      recursive: true,
      force: true,
      maxRetries: 4,
      retryDelay: 250,
    })
  }
}
