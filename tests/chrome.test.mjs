import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { readProfiles, profileArguments } from '../electron/chrome.mjs'
import { item, starters, parseBackup } from '../electron/model.mjs'
import { preferDesktopApps, starterIds } from '../electron/desktop-apps.mjs'

test('Chrome lists local named profiles in directory order and follows renames', async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), 'orbit-chrome-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const cache = {
    'Profile 10': { name: 'Personal' },
    'Profile 2': {
      name: 'Coding',
      gaia_name: 'Account',
      is_using_default_name: false,
    },
    Default: {
      name: 'Default',
      is_using_default_name: true,
      gaia_name: 'User',
    },
    'Profile 8': { name: 'Temporary', is_ephemeral: true },
    'Guest Profile': { name: 'Guest' },
  }
  for (const id of Object.keys(cache)) await mkdir(path.join(root, id))
  const save = () =>
    writeFile(
      path.join(root, 'Local State'),
      JSON.stringify({
        profile: { info_cache: { ...cache, 'Profile 7': { name: 'Missing' } } },
      }),
    )
  await save()
  assert.deepEqual(await readProfiles(root), [
    { id: 'Default', name: 'User' },
    { id: 'Profile 2', name: 'Coding' },
    { id: 'Profile 10', name: 'Personal' },
  ])
  cache['Profile 2'].name = 'Practice'
  await save()
  assert.equal((await readProfiles(root))[1].name, 'Practice')
})
test('Chrome assignments survive imports and override automatic shortcut matching', () => {
  const w = starters()[4]
  const ids = starterIds([w])
  w.items[0].chromeProfile = 'Profile 2'
  assert.equal(
    preferDesktopApps([w], ids, [
      { name: 'Spotify', type: 'exe', target: 'C:\\Spotify.exe' },
    ])[0].items[0].type,
    'website',
  )
  const [copy] = parseBackup({
    format: 'orbit-workspaces',
    version: 1,
    workspaces: [w],
  })
  assert.equal(copy.items[0].chromeProfile, 'Profile 2')
  assert.equal(copy.items[1].chromeProfile, undefined)
})
test('profile launch validates the folder and preserves URL arguments', () => {
  const site = {
    name: 'Coding',
    type: 'website',
    target: 'https://leetcode.com/problemset/?q=a&b=1#details',
    chromeProfile: 'Profile 1',
  }
  assert.deepEqual(profileArguments([item(site)], [{ id: 'Profile 1' }]), [
    '--profile-directory=Profile 1',
    site.target,
  ])
  assert.throws(
    () => profileArguments([site], [{ id: 'Default' }]),
    /unavailable/,
  )
  for (const id of [
    '../Profile 1',
    'Guest Profile',
    '--app',
    'Profile 1" --other',
    42,
    {},
  ])
    assert.throws(() => item({ ...site, chromeProfile: id }))
  assert.throws(() => item({ ...site, type: 'exe', target: 'C:\\Chrome.exe' }))
})
