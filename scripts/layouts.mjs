import electron from 'electron'
import {createServer} from 'node:http'
import { _electron, chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, readFile, rm, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { setTimeout as sleep } from 'node:timers/promises'
import path from 'node:path'
import { defaults, workspace } from '../electron/model.mjs'
import { chromeExecutable } from '../electron/chrome.mjs'

const root = await mkdtemp(path.join(tmpdir(),'orbit-layout-'))
const chrome = path.join(root,'Browser')
const app = path.join(root,'editor.cjs')
const record = path.join(root,'bounds.txt')
const executablePath = process.env.ORBIT_TEST_EXE
const server=createServer((req,res)=>res.end('QA Window'))
let desktop, session
try {
  await mkdir('test-results',{recursive:true})
  await new Promise(done=>server.listen(0,'127.0.0.1',done))
  const url='http://127.0.0.1:'+server.address().port+'/'
  await writeFile(app,`
    const {app,BrowserWindow,screen}=require('electron')
    const fs=require('node:fs')
    const record=${JSON.stringify(record)}
    app.whenReady().then(()=>{
      const w=new BrowserWindow({title:'Orbit QA Editor',width:500,height:400})
      const area=screen.getPrimaryDisplay().workArea
      setInterval(()=>{
        if(fs.existsSync(record+'.fixed') && w.isResizable()) w.setResizable(false)
        const {width,height}=w.getBounds()
        fs.writeFileSync(record,[width,height,area.width,area.height].join(' '))
        if(fs.existsSync(record+'.stop')) app.quit()
      },300)
      setTimeout(()=>app.quit(),60000)
    })
  `)
  const browser = await chromeExecutable()
  // Use explicit executable entries so every request goes to a temporary Chrome
  // data directory, never the user's active profile or production URLs.
  const items = ['Editor','Docs','Tasks','Music','Player'].map((name,i)=> i === 0 ? {
    name, type:'exe', target:electron,
    args:[app,'--user-data-dir='+path.join(root,'Editor')]
  } : {
    name, type:'exe', target:browser,
    args:['--user-data-dir='+chrome,'--no-first-run','--no-default-browser-check',
      '--disable-background-networking','--remote-debugging-port=0','--new-window',url+i],
  })
  const w = workspace({name:'Daily setup',items})
  const blocked=workspace({name:'Compatibility',items:[
    {name:'Shell launcher',type:'exe',target:path.join(process.env.SystemRoot,'System32','cmd.exe')},
    {...items[0],name:'Previous failure',args:['--sample']}, items[1],
  ]})
  await writeFile(path.join(root,'orbit.json'),JSON.stringify({
    settings:{...defaults,shortcut:'Control+Shift+F8',hideAfter:false}, workspaces:[w,blocked],
    activity:[{failures:['Previous failure opened, but Windows could not apply its layout.']}],
  }))
  await writeFile(path.join(root,'application-index.json'),JSON.stringify({entries:[],version:2,updated:Date.now()}))
  const env={...process.env}
  delete env.ELECTRON_RUN_AS_NODE
  desktop=await _electron.launch({executablePath,env,args:[
    ...(executablePath?[]:['.']),'--user-data-dir='+root,'--disable-backgrounding-occluded-windows',
  ]})
  const page=await desktop.firstWindow()
  page.setDefaultTimeout(7000)
  page.on('pageerror',console.error)
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  await click('Preview Compatibility')
  await click('Edit workspace')
  await click('Layout')
  await click('Focus')
  const firstZone=page.getByLabel('Zone 1',{exact:true})
  const option=i=>firstZone.locator('option[value="'+blocked.items[i].id+'"]')
  assert.equal(await option(0).isDisabled(),true)
  assert.equal(await option(1).isDisabled(),true)
  assert.equal(await firstZone.inputValue(),blocked.items[2].id)
  await click('Recheck')
  await page.waitForFunction(id=>document.querySelector('option[value="'+id+'"]')?.disabled===false,blocked.items[1].id)
  assert.equal(await option(0).isDisabled(),true)
  await click('Cancel')
  console.log('Unsupported options disabled, preset skipped them and retry cleared only learned failures.')
  await click('Preview Daily setup')
  await click('Edit workspace')
  await click('Layout')
  await click('Focus')
  await page.getByLabel('Zone 3',{exact:true}).selectOption(w.items[3].id)
  await page.getByLabel('Layout name').fill('Coding')
  await click('New layout')
  await click('Custom')
  await click('Split right')
  await click('Split below')
  const handle=page.locator('.divider.x').first()
  const bounds=await handle.boundingBox()
  await page.mouse.move(bounds.x+4,bounds.y+20)
  await page.mouse.down()
  await page.mouse.move(bounds.x+23,bounds.y+20,{steps:5})
  await page.mouse.up()
  await page.getByRole('switch',{name:'Maximize other apps and websites'}).click()
  await page.getByLabel('Active layout').selectOption('0')
  await page.screenshot({path:'test-results/orbit-layout.png'})
  await click('Save changes')
  const saved=await page.evaluate(async()=> (await window.orbit.state()).workspaces[0])
  assert.equal(saved.layouts.length,2)
  assert.equal(saved.layouts[1].zones.length,3)
  assert.ok(saved.layouts[1].zones[0].w>500)
  assert.equal(saved.layouts[1].maximize,false)
  assert.equal(saved.layouts[0].zones[2].itemId,w.items[3].id)
  console.log('Preset, swaps, custom splits, divider drag, saved layouts and selection passed.')
  const begin=Date.now()
  const result=await page.evaluate(id=>window.orbit.launch(id),w.id)
  console.log('Workspace launch ms',Date.now()-begin)
  console.log(result)
  const port=(await readFile(path.join(chrome,'DevToolsActivePort'),'utf8')).split('\n')[0]
  const connection=await chromium.connectOverCDP('http://127.0.0.1:'+port)
  session=await connection.newBrowserCDPSession()
  await sleep(800)
  const {targetInfos}=await session.send('Target.getTargets')
  const positions={}
  for (const target of targetInfos.filter(t=>t.url.startsWith(url))) {
    const {bounds}=await session.send('Browser.getWindowForTarget',{targetId:target.targetId})
    positions[target.url.slice(url.length)]=bounds
  }
  const log=await readFile(record,'utf8').catch(e=>e.message)
  console.log('Native test window',log)
  const [width,height,screenWidth,screenHeight]=log.split(' ').map(Number)
  console.log({positions,width,height,screenWidth,screenHeight})
  assert.deepEqual(result.failures,[])
  assert.equal(result.opened,5)
  assert.ok(Math.abs(width/screenWidth-.6)<.05 && Math.abs(height/screenHeight-1)<.05)
  assert.equal(positions[2].windowState,'maximized')
  assert.equal(positions[4].windowState,'maximized')
  for (const i of [1,3]) {
    assert.equal(positions[i].windowState,'normal')
    assert.ok(Math.abs(positions[i].width/screenWidth-.4)<.05)
    assert.ok(Math.abs(positions[i].height/screenHeight-.5)<.05)
  }
  assert.ok(positions[1].top<positions[3].top)
  console.log('Native app and two Chrome windows tiled. Remaining windows maximized.')
  if (executablePath) {
    await writeFile(record+'.fixed','')
    await sleep(750)
    const support=await page.evaluate(items=>window.orbit.layoutSupport({items}),[w.items[0]])
    assert.match(support[w.items[0].id].reason,/Fixed-size/)
    console.log('Live fixed-size window detected.')
  }
} finally {
  server.close()
  await writeFile(record+'.stop','')
  if (!session) {
    try {
      const port=parseInt(await readFile(path.join(chrome,'DevToolsActivePort'),'utf8'))
      session=await (await chromium.connectOverCDP('http://127.0.0.1:'+port)).newBrowserCDPSession()
    } catch {}
  }
  if(session) await session.send('Browser.close').catch(()=>{})
  if(desktop) await desktop.close()
  await sleep(1000)
  await rm(root,{recursive:true,force:true,maxRetries:5,retryDelay:300})
}
