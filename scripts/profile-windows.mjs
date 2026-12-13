import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { chromium } from 'playwright-core'
import { profileArguments } from '../electron/chrome.mjs'
import { launchSequence } from '../electron/launch-sequence.mjs'
import { placementWorker } from '../electron/placement.mjs'

// A real, isolated Chrome instance. Only the test browser exposes a temporary
// loopback debugging endpoint. Orbit itself never needs debugging access.
export async function checkProfileWindows(executable, dir, profiles, origin) {
  let session, browser
  const launch = async (sites, separate = false) => {
    const args = [
      '--user-data-dir=' + dir,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--remote-debugging-port=0',
      ...profileArguments(sites, profiles, separate),
    ]
    const child = spawn(executable, args, { stdio: 'ignore' })
    await once(child, 'spawn')
    child.unref()
  }
  async function connect() {
    for (let i = 0; i < 200; i++) {
      const port = await readFile(path.join(dir, 'DevToolsActivePort'), 'utf8')
        .then((text) => Number(text.split('\n')[0]), () => 0)
      if (port) {
        browser = await chromium.connectOverCDP('http://127.0.0.1:' + port)
        session = await browser.newBrowserCDPSession()
        return
      }
      await wait(100)
    }
    throw Error('Test Chrome did not start.')
  }

  const expected = new Map()
  const windows = new Map()
  try {
    for (const [round, order] of [[1, 2, 2, 2], [2, 1, 2, 2], [1, 1, 2, 1]].entries()) {
      const sites = order.map((n, i) => ({
        id: round + '-' + i,
        name: 'Tab ' + i,
        type: 'website',
        chromeProfile: 'Profile ' + n,
        target: origin + 'tabs/' + round + '/' + i,
      }))
      for (const site of sites) expected.set(site.target, site.chromeProfile)
      const result = await launchSequence(sites, {
        launch, progress() {}, running: new Set(),
      })
      assert.deepEqual(result.failures, [])
      assert.equal(result.openedIds.length, 4)
      if (!session) await connect()

      let pages
      for (let i = 0; i < 200; i++) {
        const { targetInfos } = await session.send('Target.getTargets')
        pages = targetInfos.filter((t) => t.type === 'page' && expected.has(t.url))
        if (pages.length >= expected.size && pages.every((p) => p.title.startsWith('QA ')))
          break
        await wait(100)
      }
      assert.deepEqual(pages.map((p) => p.url).sort(), [...expected.keys()].sort())
      for (const p of pages) {
        const profile = expected.get(p.url)
        assert.equal(p.title, 'QA ' + profile, 'Wrong Chrome profile for ' + p.url)
        const { windowId } = await session.send('Browser.getWindowForTarget', { targetId: p.targetId })
        if (!windows.has(profile)) windows.set(profile, windowId)
        assert.equal(windowId, windows.get(profile), profile + ' split across windows')
      }
      assert.equal(new Set(windows.values()).size, 2)
      console.log('Chrome round ' + (round + 1) + ' verified ' + pages.length + ' tabs across two profile windows.')
    }
    const worker = placementWorker()
    try {
      const group = [1,2,1,1].map((n,i)=>({
        id:'layout'+i, name:'Layout '+i, type:'website', chromeProfile:'Profile '+n,
        target:origin+'layout/'+i,
      }))
      const plan = new Map([
        ['layout0',{x:0,y:0,w:500,h:1000}],
        ['layout1',{x:500,y:0,w:500,h:1000}],
        ['layout2','maximize'],['layout3','maximize'],
      ])
      const result = await launchSequence(group, {
        plan, running:new Set(), progress(){},
        async launch(sites) {
          const snapshot=await worker.capture()
          assert.ok(snapshot)
          await launch(sites,true)
          assert.equal(await worker.place(snapshot,{path:executable,reuse:false},plan.get(sites[0].id)),'ok')
        },
      })
      assert.deepEqual(result.failures,[])
      let targets
      for (let n=0;n<100;n++) {
        const {targetInfos} = await session.send('Target.getTargets')
        targets=group.map(g=>targetInfos.find(t=>t.url===g.target))
        if (targets.every(t=>t?.title.startsWith('QA '))) break
        await wait(100)
      }
      const ids=[]
      for (const [i,target] of targets.entries()) {
        assert.equal(target.title,'QA '+group[i].chromeProfile)
        const {windowId,bounds}=await session.send('Browser.getWindowForTarget',{targetId:target.targetId})
        assert.ok(![...windows.values()].includes(windowId))
        assert.equal(bounds.windowState,i<2?'normal':'maximized')
        ids.push(windowId)
      }
      assert.equal(new Set(ids).size,3)
      assert.equal(ids[2],ids[3])
      console.log('Verified both profile identities, separate tiles and grouped maximized tabs alongside existing windows.')
    } finally { await worker.finish() }
  } finally {
    if (session) await session.send('Browser.close').catch(() => {})
    if (browser) await browser.close()
    await wait(1000)
  }
}
