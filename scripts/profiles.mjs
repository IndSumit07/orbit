import { _electron } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createServer } from 'node:http'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { defaults } from '../electron/model.mjs'
import { chromeExecutable, profileArguments } from '../electron/chrome.mjs'
import { checkProfileWindows } from './profile-windows.mjs'

const root = await mkdtemp(path.join(tmpdir(), 'orbit-profile-test-'))
const orbitDir = path.join(root, 'Orbit')
const chromeDir = path.join(root, 'Google', 'Chrome', 'User Data')
const profiles = {
  'Profile 1': { name: 'Coding' },
  'Profile 2': { name: 'Personal' },
}
const saveProfiles = () =>
  writeFile(
    path.join(chromeDir, 'Local State'),
    JSON.stringify({ profile: { info_cache: profiles } }),
  )
const server = createServer((_req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html' })
  res.end(
    `<body><script>
      const seed = new URLSearchParams(location.search).get("seed")
      if (seed) localStorage.profile = seed
      document.title = "QA " + localStorage.profile
      const key = "orbit-qa"
      document.body.textContent = "profile visits " + (localStorage[key] = Number(localStorage[key] || 0) + 1)
    </script></body>`,
  )
})
let desktop
try {
  await mkdir(orbitDir)
  await mkdir('test-results', { recursive: true })
  for (const id of Object.keys(profiles))
    await mkdir(path.join(chromeDir, id), { recursive: true })
  await saveProfiles()
  await writeFile(
    path.join(orbitDir, 'orbit.json'),
    JSON.stringify({
      settings: { ...defaults, shortcut: 'Control+Shift+F9', hideAfter: false },
      workspaces: [],
    }),
  )
  await writeFile(
    path.join(orbitDir, 'application-index.json'),
    JSON.stringify({ entries: [], version: 2, updated: Date.now() }),
  )
  const env = { ...process.env, LOCALAPPDATA: root }
  delete env.ELECTRON_RUN_AS_NODE
  const executablePath = process.env.ORBIT_TEST_EXE
  desktop = await _electron.launch({
    executablePath,
    env,
    args: [
      ...(executablePath ? [] : ['.']),
      '--user-data-dir=' + orbitDir,
      '--disable-backgrounding-occluded-windows',
    ],
  })
  const page = await desktop.firstWindow()
  const button = (name) => page.getByRole('button', { name, exact: true })
  const picker = page.getByLabel('Chrome profile', { exact: true })
  await button('New workspace').click()
  await page.getByLabel('Workspace name').fill('Daily workspace')
  for (const [id, name] of [
    ['Profile 1', 'LeetCode'],
    ['Profile 2', 'WhatsApp Web'],
  ]) {
    await button('Website').click()
    await page
      .getByLabel('Website address')
      .fill(name === 'LeetCode' ? 'leetcode.com' : 'web.whatsapp.com')
    await page.getByLabel('Display name').fill(name)
    await picker.selectOption(id)
    assert.equal(
      await picker.locator('option:checked').innerText(),
      profiles[id].name + ' · ' + id,
    )
    if (id === 'Profile 2')
      await page.screenshot({ path: 'test-results/orbit-profiles.png' })
    await button('Add website').click()
  }
  await button('Create workspace').click()
  await button('Preview Daily workspace').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByText('Chrome · Coding · Profile 1').waitFor()
  await dialog.getByText('Chrome · Personal · Profile 2').waitFor()
  await button('Edit workspace').click()
  await button('Configure WhatsApp Web').click()
  await page.getByLabel('Website address').fill('leetcode.com')
  await page.getByLabel('Display name').fill('LeetCode')
  await picker.selectOption('Profile 1')
  profiles['Profile 2'].name = 'Reading'
  await saveProfiles()
  await button('Refresh Chrome profiles').click()
  await picker.selectOption({ label: 'Reading · Profile 2' })
  await button('Save changes').click()
  await dialog.waitFor({ state: 'hidden' })
  await page.getByLabel('Universal search').fill('LeetCode')
  await page.locator('.result').nth(1).waitFor()
  assert.equal(await page.locator('.result').count(), 2)
  const workspace = await page.evaluate(
    async () => (await window.orbit.state()).workspaces[0],
  )
  assert.deepEqual(
    workspace.items.map((i) => i.chromeProfile),
    ['Profile 1', 'Profile 2'],
  )
  assert.equal(workspace.items[0].target, workspace.items[1].target)
  const found = await page.evaluate(() => window.orbit.chromeProfiles())
  delete profiles['Profile 1']
  await saveProfiles()
  const missing = await page.evaluate(
    (id) => window.orbit.launchItem(id),
    workspace.items[0].id,
  )
  assert.equal(missing.opened, 0)
  assert.match(missing.failures[0], /Chrome profile unavailable/)
  await desktop.close()
  desktop = undefined
  console.log(
    'Website creation, edit, profile rename, search and missing-profile handling passed.',
  )

  // Use real Chrome with a fresh user data directory and an isolated loopback page.
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const url = 'http://127.0.0.1:' + server.address().port + '/'
  const executable = await chromeExecutable()
  for (const [index, visits] of [
    [0, 1],
    [1, 1],
    [0, 2],
    [1, 2],
  ]) {
    const args = profileArguments(
      [{ ...workspace.items[index], target: url + '?seed=' + encodeURIComponent(workspace.items[index].chromeProfile) }],
      found,
    )
    const { stdout } = await promisify(execFile)(
      executable,
      [
        '--user-data-dir=' + path.join(root, 'BrowserQA'),
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-background-networking',
        '--headless=new',
        '--dump-dom',
        ...args,
      ],
      { timeout: 45000, windowsHide: true },
    )
    assert.ok(
      stdout.includes('profile visits ' + visits),
      'Chrome profile isolation check failed for ' + args[0],
    )
  }
  console.log(
    'Chrome verified independent visit counts in two isolated profiles.',
  )
  await checkProfileWindows(executable, path.join(root, 'BrowserQA'), found, url)
} finally {
  if (desktop) await desktop.close()
  server.close()
  await rm(root, {
    recursive: true,
    force: true,
    maxRetries: 5,
    retryDelay: 300,
  })
}
