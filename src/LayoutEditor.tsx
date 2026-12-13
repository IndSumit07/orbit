import { useEffect, useRef, useState } from 'react'
import { Columns2, Rows2, Plus, Trash2, Undo2 } from 'lucide-react'
import { Switch } from './ui'
import { useOrbit } from './store'
import { itemLabel, type Workspace, type Zone, type Layout } from './types'
import './layout.css'

const box = (x=0, y=0, w=1000, h=1000): Zone => ({x,y,w,h,itemId:''})
const presets = {
  Split: [box(0,0,500), box(500,0,500)],
  Stack: [box(0,0,1000,500), box(0,500,1000,500)],
  Focus: [box(0,0,600), box(600,0,400,500), box(600,500,400,500)],
  Columns: [box(0,0,333), box(333,0,334), box(667,0,333)],
  Grid: [box(0,0,500,500), box(500,0,500,500), box(0,500,500,500), box(500,500,500,500)],
  Custom: [box()],
}
const position = (z: Zone) => ({
  left: z.x/10+'%', top: z.y/10+'%', width: z.w/10+'%', height: z.h/10+'%',
})

type Axis = 'x' | 'y'
function resize(zones: Zone[], axis: Axis, line: number, next: number) {
  const size = axis === 'x' ? 'w' : 'h'
  const before = zones.filter(z => z[axis]+z[size] === line)
  const after = zones.filter(z => z[axis] === line)
  const end = Math.min(...after.map(z => z[axis]+z[size]-150))
  const start = Math.max(...before.map(z => z[axis]+150))
  const to = Math.max(start, Math.min(end, Math.round(next / 10)*10))
  return zones.map(z => before.includes(z) ? {...z, [size]: to-z[axis]} :
    after.includes(z) ? {...z, [axis]: to, [size]: z[size]+line-to} : z)
}

export default function LayoutEditor({workspace, patch}: {
  workspace: Workspace; patch: (data: Partial<Workspace>) => void
}) {
  const profiles = useOrbit(s => s.profiles)
  const {layouts = [], activeLayout: index = -1} = workspace
  const current = layouts[index]
  const zones = current?.zones ?? []
  const items = workspace.items.filter(i => !['file','folder'].includes(i.type))
  type Rules=Awaited<ReturnType<typeof window.orbit.layoutSupport>>
  const [rules,setRules]=useState<Rules|null>(null)
  const [check,setCheck]=useState(0)
  const lastCheck=useRef(0)
  const [failed,setFailed]=useState(false)
  useEffect(()=>{
    let stale=false
    setRules(null)
    setFailed(false)
    const retry=check!==lastCheck.current
    lastCheck.current=check
    window.orbit.layoutSupport({items:workspace.items,retry}).then(
      data=>{ if(!stale) setRules(data) },
      ()=>{ if(!stale) setFailed(true) },
    )
    return ()=>{stale=true}
  },[workspace.items,check])
  function reason(id:string,zone?:Zone) {
    if (!id) return ''
    const item=items.find(i=>i.id===id)
    if (!item) return 'Files and folders open normally'
    if (!item.enabled) return 'Disabled in workspace'
    const rule=rules?.[id]
    if (!rule) return failed?'Check failed':'Checking window support'
    if (rule.reason) return rule.reason
    if (zone && (zone.w<rule.width || zone.h<rule.height))
      return 'Needs a larger zone'
    return ''
  }
  const unavailable=items.filter(i=>i.enabled && rules &&
    (reason(i.id) || zones.some(z=>z.itemId===i.id && reason(i.id,z))))
  function fill(template:Zone[],preferred:string[]=[]) {
    const ids=[...new Set([...preferred,...items.map(i=>i.id)])].filter(Boolean)
    return template.map(z=>{
      const at=ids.findIndex(id=>!reason(id,z))
      return {...z,itemId:at===-1?'':ids.splice(at,1)[0]}
    })
  }
  const [focus, setFocus] = useState(0)
  const [history, setHistory] = useState<Zone[][]>([])
  const [deleting, setDeleting] = useState(false)
  const select = (activeLayout: number, next = layouts) => {
    setHistory([]); setFocus(0); setDeleting(false)
    patch({ layouts: next, activeLayout })
  }
  const edit = (data: Partial<Layout>) =>
    patch({layouts: layouts.map((l,i) => i === index ? {...l,...data} : l)})
  function remember() {
    setHistory(h => [...h.slice(-29), zones])
  }
  function preset(name: string, template: Zone[]) {
    const next = fill(template,zones.map(z=>z.itemId))
    if (!current) {
      select(layouts.length, [...layouts,{name, zones: next, maximize:true}])
    } else {
      remember()
      edit({zones: next})
      setFocus(0)
    }
  }
  function split(axis: Axis) {
    const size = axis === 'x' ? 'w' : 'h'
    const source = zones[focus]
    const half = Math.floor(source[size]/2)
    const second={...source, [axis]:source[axis]+half, [size]:source[size]-half}
    const unused = items.find(i => !reason(i.id,second) && !zones.some(z => z.itemId === i.id))
    const next = [...zones]
    next.splice(focus, 1, {...source,[size]:half},
      {...second, itemId: unused?.id || ''})
    remember()
    edit({zones:next})
    setFocus(focus+1)
  }
  function assign(n: number, id: string) {
    if (reason(id,zones[n])) return
    remember()
    edit({zones: zones.map((z,i) => i === n ? {...z,itemId:id} :
      id && z.itemId === id ? {...z,itemId:reason(zones[n].itemId,z)?'':zones[n].itemId} : z)})
    setFocus(n)
  }
  return <div className="layouts">
    <div className="layout-bar">
      <select aria-label="Active layout" value={index}
        onChange={e => select(Number(e.target.value))}>
        <option value={-1}>Off · Normal launch</option>
        {layouts.map((l,i) => <option key={i} value={i}>{l.name || 'Untitled'}</option>)}
      </select>
      {current && <input aria-label="Layout name" maxLength={40} placeholder="Name layout"
        value={current.name} onChange={e => edit({name:e.target.value})}/>}
      <button className="secondary" disabled={!rules || layouts.length >= 16}
        onClick={() => select(layouts.length, [...layouts,{
          name:'Layout '+(layouts.length+1), maximize:current?.maximize ?? true,
          zones:current ? current.zones.map(z=>reason(z.itemId,z)?{...z,itemId:''}:z) : fill(presets.Split)
        }])}><Plus size={13}/>New layout</button>
      {current && <button className="icon-btn" aria-label="Delete layout" onClick={() => setDeleting(!deleting)}>
        <Trash2 size={14}/></button>}
    </div>
    {deleting && <div className="layout-bar">Remove this layout?
      <button className="secondary" onClick={() => setDeleting(false)}>Cancel</button>
      <button className="danger" onClick={() => select(-1,layouts.filter((_,i) => i !== index))}>Remove layout</button>
    </div>}
    {!current && <div className="layout-intro">
      <h3>Arrange your windows</h3>
      <p>Choose a starting layout. Assign apps or websites to the zones you want, then decide how the rest open.</p>
    </div>}
    {(!rules || unavailable.length>0 || items.some(i=>rules[i.id]?.width || rules[i.id]?.height)) &&
      <div className="layout-notice" role="status">
        <div>{!rules ? failed?'Window check failed. Check your website addresses.':'Checking window support…':
          unavailable.length ? <><strong>These items will open normally</strong>
            {unavailable.map(i=><div key={i.id}>{i.name} · {reason(i.id,zones.find(z=>z.itemId===i.id))}</div>)}</> :
          'Some apps require a larger zone.'}</div>
        {(rules || failed) && <button className="secondary" onClick={()=>setCheck(check+1)}>Recheck</button>}
      </div>}
    <div className="blueprints">
      {Object.entries(presets).map(([name,template]) =>
        <button key={name} disabled={!rules || (!current && layouts.length >= 16)}
          aria-pressed={zones.length === template.length && template.every((z,i) =>
            z.x === zones[i].x && z.y === zones[i].y && z.w === zones[i].w && z.h === zones[i].h)}
          onClick={() => preset(name,template)}>
          <span>{template.map((z,i) => <i key={i} style={position(z)}/>)}</span>{name}
        </button>)}
    </div>
    {current && <>
      <div className="layout-workbench">
        <div>
          <div className="layout-canvas">
            {zones.map((z,i) => <div className="zone" key={i} style={position(z)}>
              <button aria-label={'Select zone '+(i+1)} aria-pressed={focus===i} onClick={() => setFocus(i)}>
                <b>{i+1}</b><span>{reason(z.itemId,z)?'Unavailable':items.find(it=>it.id===z.itemId)?.name || 'Empty'}</span>
              </button>
              {(['x','y'] as const).map(axis => {
                const line = z[axis]
                if (!line) return null
                return <div key={axis} className={'divider '+axis} role="separator" tabIndex={0}
                  aria-label={'Resize zone '+(i+1)+' '+(axis==='x'?'width':'height')}
                  aria-orientation={axis==='x'?'vertical':'horizontal'} aria-valuenow={line/10}
                  onPointerDown={e => {remember(); e.currentTarget.setPointerCapture(e.pointerId)}}
                  onPointerMove={e => {
                    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
                    const rect=e.currentTarget.closest('.layout-canvas')!.getBoundingClientRect()
                    const ratio=axis==='x'?(e.clientX-rect.left)/rect.width:(e.clientY-rect.top)/rect.height
                    edit({zones:resize(zones,axis,line,ratio*1000)})
                  }}
                  onKeyDown={e => {
                    if (!['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(e.key)) return
                    e.preventDefault()
                    remember()
                    edit({zones:resize(zones,axis,line,line+(['ArrowLeft','ArrowUp'].includes(e.key)?-10:10))})
                  }}/>
              })}
            </div>)}
          </div>
          <div className="layout-tools">
            <button disabled={!rules || zones.length>=12 || zones[focus].w<300} onClick={()=>split('x')}>
              <Columns2 size={13}/>Split right</button>
            <button disabled={!rules || zones.length>=12 || zones[focus].h<300} onClick={()=>split('y')}>
              <Rows2 size={13}/>Split below</button>
            <button aria-label="Undo layout change" disabled={!rules || !history.length} onClick={()=>{
              edit({zones:history[history.length-1]}); setHistory(history.slice(0,-1)); setFocus(0)
            }}><Undo2 size={13}/></button>
          </div>
        </div>
        <div className="zone-rows">
          {zones.map((z,i)=><label key={i} className={i===focus?'focused':''}>
            <b>{i+1}</b>
            <select aria-label={'Zone '+(i+1)} disabled={!rules} value={z.itemId} onFocus={()=>setFocus(i)}
              onChange={e=>assign(i,e.target.value)}>
              <option value="">Empty</option>
              {items.map(item=><option value={item.id} key={item.id} disabled={!!reason(item.id,z)}>
                {item.name} · {reason(item.id,z) || itemLabel(item,profiles)}</option>)}
            </select>
          </label>)}
          {!items.length && <small>Add an app or website in Workspace.</small>}
        </div>
      </div>
      <div className="setting-row"><span>Maximize other apps and websites</span>
        <Switch label="Maximize other apps and websites" value={current.maximize}
          onChange={()=>edit({maximize:!current.maximize})}/></div>
      <p>Drag a divider to resize. Select a zone to split it. Tiled sites open in separate windows on your primary display. Some apps limit resizing.</p>
    </>}
    {!current && <p>Try Focus for three windows, or start with Custom and split the screen yourself. Files and folders always open normally.</p>}
  </div>
}
