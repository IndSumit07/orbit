import test from 'node:test'
import assert from 'node:assert/strict'
import {previousFailures,observe,supportKey,constraints,filterPlan,unsupportedTarget} from '../electron/layout-support.mjs'
import {placementQueue} from '../electron/placement.mjs'

test('exclude launchers, browser apps and unknown targets from layout controls',()=>{
  for (const t of [null,{proxy:true},{path:'C:\\Windows\\System32\\cmd.exe'},{path:'Update.exe'}])
    assert.ok(unsupportedTarget(t))
  for (const t of [{path:'Code.exe'},{path:'chrome.exe'},{store:'App_x!App'}])
    assert.equal(unsupportedTarget(t),'')
})

test('only migrate unambiguous previous placement failures',()=>{
  const base={name:'First',type:'exe',target:'D:\\editor.exe'}
  const second={...base,name:'Alias',args:['other']}
  const event=label=>label+' opened, but Windows could not apply its layout.'
  const result=previousFailures([{items:[base,second,{...second,args:['different']}]}],
    [{failures:[event('First'),event('Alias'),'Other error']}])
  assert.deepEqual(Object.keys(result),[supportKey(base)])
  assert.equal(supportKey(base),supportKey({...base,name:'Renamed',target:'D:\\EDITOR.EXE'}))
})

test('fixed windows and repeated misses are excluded, transient failures recover',()=>{
  assert.ok(observe(undefined,'fixed').reason)
  for (const status of ['missing','ignored','blocked']) {
    const once=observe(undefined,status)
    assert.equal(once.reason,undefined)
    assert.ok(observe(once,status).reason)
    assert.equal(observe(observe(once,'ok'),status).reason,undefined)
  }
  assert.equal(observe(undefined,'unavailable'),undefined)
})

test('size limits depend on the current display, skip incompatible saved zones including maximize',()=>{
  const state=observe(observe(undefined,'minimum:604:0'),'minimum:0:404')
  const rule=constraints(state,{width:1200,height:800})
  assert.deepEqual(rule,{width:500,height:500,reason:''})
  assert.equal(constraints(state,{width:2400,height:1600}).width,250)
  const plan=new Map([['unknown','maximize'],['fixed','maximize'],['ok','maximize'],
    ['small',{w:450,h:700}],['short',{w:600,h:300}],['fits',{w:500,h:500}]])
  const support=new Map([...plan.keys()].slice(1).map(id=>[id,id==='fixed'?{reason:'fixed'}:rule]))
  assert.deepEqual([...filterPlan(plan,support).keys()],['ok','fits'])
})

test('launch other apps while placement waits but keep windows of one executable ordered',async()=>{
  const log=[]
  let resolve
  const slow=new Promise(done=>{resolve=done})
  let n=0
  const queue=placementQueue({
    capture:async()=>++n,
    place:async id=>id===1?slow:'ok',
    finish:async()=>log.push('done'),
  },(entry,status)=>log.push(entry+status))
  const launch=(name,path)=>queue.launch(name,{path},'maximize',async()=>log.push(name))
  await launch('a','First.exe')
  await launch('b','Second.exe')
  const last=launch('c','FIRST.exe')
  assert.deepEqual(log.filter(s=>s.length===1),['a','b'])
  resolve('missing')
  await last
  await queue.finish()
  assert.ok(log.indexOf('amissing')<log.indexOf('c'))
  assert.ok(log.includes('bok') && log.includes('cok'))
  assert.equal(log.at(-1),'done')
})
