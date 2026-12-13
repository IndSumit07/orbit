import { test } from 'node:test'
import assert from 'node:assert/strict'
import { workspace, parseBackup } from '../electron/model.mjs'
import { layoutPlan, copyWorkspace } from '../electron/layouts.mjs'
import { launchBatches } from '../electron/launch-sequence.mjs'

const sites = ['a','b','c','d','e'].map(id=>({
  name:id,id,type:'website',target:'https://example.com/'+id,chromeProfile:'Profile 1'
}))
const draft = {name:'Code',items:sites,activeLayout:0,layouts:[
  {name:'Focus',zones:[
    {x:0,y:0,w:600,h:1000,itemId:'c'},
    {x:600,y:0,w:400,h:500,itemId:'b'},
    {x:600,y:500,w:400,h:500,itemId:'e'},
  ]},
  {name:'Left only',maximize:false,zones:[{x:0,y:0,w:500,h:1000,itemId:'b'}]}
]}

test('any three tiles are separate, other tabs share a maximized window',()=>{
  const w=workspace(draft)
  const plan=layoutPlan(w)
  assert.deepEqual(launchBatches(w.items,plan).map(group=>group.map(i=>i.id)),
    [['a','d'],['b'],['c'],['e']])
  assert.equal(plan.get('a'),'maximize')
  assert.equal(plan.get('e').y,500)
  assert.equal(layoutPlan({...w,activeLayout:1}).size,1)
  assert.equal(layoutPlan({...w,activeLayout:-1}).size,0)
  assert.equal(launchBatches(w.items,layoutPlan({})).length,1)
})

test('backup and duplicate keep assignments with fresh IDs across multiple layouts',()=>{
  const w=workspace(draft)
  for (const copy of [copyWorkspace(w), ...parseBackup({format:'orbit-workspaces',version:1,workspaces:[w]})]) {
    assert.notEqual(copy.items[2].id,'c')
    assert.equal(copy.layouts[0].zones[0].itemId,copy.items[2].id)
    assert.equal(copy.layouts[1].zones[0].itemId,copy.items[1].id)
    assert.deepEqual(workspace(copy),copy)
  }
})

test('bad IDs, overlaps, out of bounds geometry and invalid layouts are rejected',()=>{
  for (const changes of [{x:550},{y:-1},{h:501},{w:2},{w:NaN},{x:600.5},
    {itemId:'ghost'},{itemId:'c'}]) {
    const broken=structuredClone(draft)
    Object.assign(broken.layouts[0].zones[1],changes)
    assert.throws(()=>workspace(broken))
  }
  assert.throws(()=>workspace({...draft,activeLayout:2}))
  assert.throws(()=>workspace({...draft,layouts:Array(17).fill(draft.layouts[0])}))
})
