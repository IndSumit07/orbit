import test from 'node:test'
import assert from 'node:assert/strict'
import { launchBatches, launchSequence } from '../electron/launch-sequence.mjs'
import { item } from '../electron/model.mjs'
import { profileArguments } from '../electron/chrome.mjs'

const profiles = [{ id: 'Profile 1' }, { id: 'Profile 2' }]
const site = (name, profile = 2, options = {}) => item({
  id: name,
  type: 'website',
  name,
  target: 'https://example.org/' + name,
  chromeProfile: profile ? 'Profile ' + profile : '',
  ...options,
})
const run = (items, launch, options) => launchSequence(items, {
  resolveApp: (app) => app.target.toLowerCase(),
  running: new Set(),
  progress() {},
  launch,
  ...options,
})

test('one site and three sites produce two Chrome calls, including interleaved profiles', async () => {
  const a = site('one', 1)
  const b = site('two')
  const c = site('three', 2, { target: 'https://example.org/q?a=2&b=3#details' })
  const d = site('four')
  for (const list of [[a, b, c, d], [b, a, c, d]]) {
    const calls = []
    const progress = []
    const result = await run(list, (tabs) => calls.push(profileArguments(tabs, profiles)), {
      progress: (_, count) => progress.push(count),
    })
    assert.equal(calls.length, 2)
    assert.deepEqual(calls.find(([p]) => p.endsWith('Profile 1')),
      ['--profile-directory=Profile 1', a.target])
    assert.deepEqual(calls.find(([p]) => p.endsWith('Profile 2')),
      ['--profile-directory=Profile 2', b.target, c.target, d.target])
    assert.deepEqual(progress, [0, list[0] === a ? 1 : 3])
    assert.deepEqual([...result.openedIds].sort(), list.map((i) => i.id).sort())
    assert.deepEqual(result.failures, [])
  }
  assert.throws(() => profileArguments([a, b], profiles), /same Chrome profile/)
  assert.throws(() => profileArguments([b, site('default', 0)], profiles))
})

test('delay boundaries, default browser sites and installed apps stay separate', async () => {
  const log = []
  const editor = item({ name: 'Editor', type: 'exe', target: 'C:\\Code.exe' })
  await run([
    site('a'), site('b', 0), editor, site('c', 2, { delay: 2 }),
    site('d'), site('e', 1, { delay: 1 }), site('f'),
  ], (batch) => log.push(batch.map(e => e.name)), {
    wait: (ms) => log.push(ms),
  })
  assert.deepEqual(log, [['a'], ['b'], ['Editor'], 2000, ['c', 'd'], 1000, ['e'], ['f']])
})

test('duplicate checks are per URL and profile, including inside one batch', async () => {
  const original = site('a')
  const options = { target: original.target, preventDuplicate: true }
  const calls = []
  const result = await run([
    original, site('b', 1, options), site('c', 2, options),
    site('d', 2, { target: original.target }),
    item({ name: 'Editor', type: 'exe', target: 'C:\\Code.exe', preventDuplicate: true }),
  ], (batch) => calls.push(batch.map(e => e.name)), {
    running: new Set(['c:\\code.exe']),
  })
  assert.deepEqual(calls, [['a', 'd'], ['b']])
  assert.equal(result.skipped, 2)
  assert.equal(result.openedIds.length, 3)
})

test('missing profile reports each affected site and still opens other profiles', async () => {
  const result = await run([site('a', 3), site('b', 1), site('c', 3)],
    (batch) => profileArguments(batch, profiles))
  assert.deepEqual(result.openedIds, ['b'])
  assert.equal(result.failures.length, 2)
  assert.match(result.failures[0], /a — Chrome profile unavailable/)
  assert.match(result.failures[1], /c — Chrome profile unavailable/)
})

test('long URL lists split before reaching the Windows command-line limit', () => {
  const sites = Array.from({length: 16}, (_,i) => site('url'+i, 2, {
    target: 'https://example.org/' + 'a'.repeat(3600) + i,
  }))
  const batches = launchBatches(sites)
  assert.ok(batches.length > 1)
  assert.deepEqual(batches.flat(), sites)
  for (const batch of batches)
    assert.ok(profileArguments(batch, profiles).join(' ').length < 32000)
})
