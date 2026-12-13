import { strict as assert } from 'node:assert'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const server = await preview({
  root: 'website',
  mode: process.argv.includes('--vercel') ? 'vercel' : 'production',
  preview: { host: '127.0.0.1', port: 0 },
})
let browser
try {
  const url = server.resolvedUrls.local[0]
  browser = await chromium.launch({ channel: 'chrome', headless: true })
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  await page.goto(url)
  await page.locator('h1').waitFor()
  await page.evaluate(() => document.fonts.ready)
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 850 })
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'Horizontal overflow at ' + width,
    )
  }
  await page.getByLabel('Open navigation').click()
  await page.getByRole('link', { name: 'FAQ' }).click()
  await page.waitForURL('**/#faq')
  await page.getByLabel('Orbit home').first().click()
  const button = (name) => page.getByRole('button', { name, exact: true })
  assert.equal(await page.locator('html').getAttribute('data-motion'),'off')
  assert.equal(await page.locator('.quick-folder').count(),6)
  for (const [name,count] of [['Coding',5],['Editing',4],['Design',4],['Productivity',4],['Entertainment',3],['Fun',3]]) {
    await button('Preview '+name+' workspace').click()
    assert.equal(await page.locator('.mini-window').count(),3)
    assert.equal(await page.locator('.launch-dock .app-icon').count(),count)
    await button('Back to folders').click()
  }
  for (const [label,count] of [['Split',2],['Grid',4],['Focus',3]]) {
    await button(label).click()
    assert.equal(await page.locator('.arrange-screen .app-icon').count(),count)
  }
  const slider=page.getByRole('slider',{name:'Width of left windows'})
  await slider.press('ArrowLeft')
  assert.equal(await slider.getAttribute('aria-valuenow'),'59')
  await slider.press('End')
  assert.equal(await slider.getAttribute('aria-valuenow'),'70')
  const grip=await slider.boundingBox()
  await page.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2)
  await page.mouse.down()
  await page.mouse.move(grip.x-60,grip.y+grip.height/2,{steps:6})
  await page.mouse.up()
  assert.ok(Number(await slider.getAttribute('aria-valuenow'))<60)
  await button('Watch demo').click()
  await page.waitForFunction(() => document.querySelector('video')?.currentTime > 0)
  await page.keyboard.press('Escape')
  await page.locator('video').waitFor({ state: 'detached' })
  const examples = ['Coding', 'Editing', 'Design', 'Productivity', 'Entertainment', 'Fun']
  for (const name of examples) {
    await button(name).click()
    await button('Preview launch').click()
    await button('Replay preview').waitFor()
    assert.equal(
      await page.locator('.check').count(),
      await page.locator('.sequence li').count(),
    )
    await page.waitForFunction(() => [...document.images].every(img => img.complete))
    assert.ok(await page.evaluate(() => [...document.images].every(img => img.naturalWidth)))
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await button('Pause animations').click()
  await page.waitForSelector('html[data-motion="off"]')
  await button('Enable animations').click()
  await page.waitForSelector('html[data-motion="on"]')
  await button('Coding').click()
  await button('Preview launch').click()
  await page.getByText('5 items opened in this preview.').waitFor({ timeout: 5000 })
  for (const item of await page.locator('summary').all()) {
    await item.click()
    assert.ok(await item.evaluate((el) => el.parentElement.open))
  }
  const links = await page.locator('a[href$=".exe"]').evaluateAll(nodes => nodes.map(a => a.href))
  assert.equal(links.length, 3)
  assert.ok(links.every(url => url === links[0]))
  assert.match(links[0], /^https:\/\/github\.com\/IndSumit07\/orbit\/releases\/download\/v([\d.]+)\/Orbit-Setup-\1-x64\.exe$/)
  await page.setViewportSize({width:1280,height:800})
  await page.goto(url+'#top')
  await page.reload()
  await page.locator('.launcher').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await page.locator('.desktop-scene').waitFor({timeout:6500})
  assert.equal(await page.locator('.launch-dock .app-icon').count(),5)
  await page.locator('.quick-grid:not([inert])').waitFor({timeout:7500})
  await button('Preview Coding workspace').click()
  await button('Back to folders').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.quick-grid:not([inert])').waitFor({timeout:3000})
  assert.deepEqual(errors, [])
  console.log('Orbit website passed layout, video, workspace, FAQ and download checks.')
} finally {
  await browser?.close()
  server.httpServer.close()
}
