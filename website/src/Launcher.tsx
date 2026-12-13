import { useContext, useEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowLeft, ArrowUpRight, Check, ChevronRight, FileCode2, Folder, LayoutGrid,
  MousePointer2, Search, Terminal, Play, SkipBack, SkipForward, Pin } from 'lucide-react'
import { AppIcon, FolderArt, spaces } from './Workspaces'
import { Motion } from './motion'
import { m } from 'framer-motion'
import './launcher.css'

// Full transform keyframes let Motion run the entrance on the compositor.
const settle = [.2,.82,.24,1] as const
const resting = {opacity:1, transform:'translateY(0px) scale(1)'}
function entrance(enabled:boolean,from:string,delay:number,duration=.4) {
  return {
    initial: enabled ? {opacity:0, transform:from} : false as const,
    animate: resting,
    transition: enabled ? {duration,delay,ease:settle} : {duration:0},
  }
}

function Editor() {
  return <div className="code-screen">
    <aside><FileCode2/><Search/><Folder/><Terminal/></aside>
    <div><b>TS &nbsp; workspace.ts</b>
      <pre><i>const</i> day = <strong>new</strong> Workspace(<em>'Coding'</em>)
        {'\n\n'}<i>async function</i> <strong>start</strong>() {'{'}
        {'\n  '}<i>await</i> day.<strong>openApps</strong>()
        {'\n  '}<i>await</i> day.<strong>arrangeWindows</strong>()
        {'\n  '}<i>return</i> <em>'Ready'</em>
        {'\n'}{'}'}{'\n\n'}<span>// One click. Five apps.</span>
        {'\n'}<strong>start</strong>()<u/>
      </pre>
    </div>
  </div>
}

function Artwork({app}:{app:string}) {
  if(app==='VS Code') return <Editor/>
  if(app==='Git Bash') return <div className="console-view">
    <span>$ npm run dev</span><br/><strong>✓ Ready</strong> in 284 ms<br/>› localhost:5173 <u/>
  </div>
  if(app==='Chrome') return <div className="browser-view">
    <div>Orbit<span>✦</span></div>
    <strong>Your workspace,<br/><em>one click away.</em></strong>
  </div>
  if(app==='Spotify') return <div className="music-view">
    <div className="cover"/><strong>After hours</strong><div className="levels">
      {[4,1,5,3,2,6,1,4,3,5,2,1,6,3,2,4,1,5,3].map((n,i)=><i key={i} style={{animationDelay:-n*.17+'s'}}/>)}
    </div><div><SkipBack/><Play fill="currentColor"/><SkipForward/></div>
  </div>
  if(app==='Calendar') return <div className="week">
    {['Mon','Tue','Wed','Thu','Fri'].map(d=><div key={d}>{d}<i/><i/></div>)}
  </div>
  if(app==='Behance') return <div className="brand-view">
    <strong>Aa</strong><div>{['#b6a1ff','#ffd6bd','#ff947f','#8058bc','#28204f'].map(color=>
      <i key={color} style={{background:color}}/>)}</div>
  </div>
  if(['Dribbble','Footage','Netflix','Twitch'].includes(app))
    return <div className="gallery-view">
      {[1,2,3,4,5,6].map(i=><div key={i} className="cover"/>)}
    </div>
  if(['Notion','Gmail','Discord'].includes(app))
    return <div className="notes-view">{(app==='Notion'?['Morning review','Design sync','Project notes']:
      app==='Gmail'?['Team updates','Weekly digest','Travel plans']:['Lobby','Voice chat','Game night'])
      .map(label=><div key={label}><Check/>{label}</div>)}</div>
  if(app==='Figma') return <div className="design-view">
    <div><MousePointer2/><LayoutGrid/><FileCode2/></div>
    <div className="cover"><strong>Forma</strong><span>01 / 06</span></div>
    <div className="design-cursor"><MousePointer2 fill="#8053ff"/>You</div>
  </div>
  return <div className="art-view">
    <div className="cover"/>
    {['YouTube','Premiere Pro','Steam'].includes(app)?<Play fill="white"/>:<span/>}
    <div className="timeline"><i/><i/><i/></div>
  </div>
}

export function Launcher(){
  const motion=useContext(Motion)
  const shell=useRef<HTMLDivElement>(null)
  const [active, setActive]=useState(-1)
  const [cue,setCue]=useState(false)
  const [manual,setManual]=useState(false)
  const back=useRef<HTMLButtonElement>(null)
  const ran=useRef(false)
  const space=spaces[active]
  useEffect(()=>{
    if (!motion || manual || ran.current || !('IntersectionObserver' in window)) return
    const observer=new IntersectionObserver(([entry])=>{
      if(entry.intersectionRatio<.28) return
      ran.current=true
      observer.disconnect()
      setCue(true)
    },{threshold:.28})
    observer.observe(shell.current!)
    return ()=>observer.disconnect()
  },[motion,manual])
  useEffect(()=>{
    if(!cue || manual) return
    if(!motion) {setCue(false);setActive(-1);return}
    const open=window.setTimeout(()=>setActive(0),1450)
    const reset=window.setTimeout(()=>{setActive(-1);setCue(false)},6800)
    return ()=>{clearTimeout(open);clearTimeout(reset)}
  },[cue,motion,manual])
  function choose(i:number) {
    setCue(false)
    setManual(true)
    setActive(i)
    requestAnimationFrame(()=>{
      if(i===-1) shell.current?.querySelectorAll<HTMLButtonElement>('.quick-folder')[active]?.focus({preventScroll:true})
      else back.current?.focus({preventScroll:true})
    })
  }
  return <m.figure className="showcase" aria-label="Interactive preview of Orbit for Windows"
    {...entrance(motion,'translateY(24px) scale(.985)',.18,.58)}>
    <div className="launcher" ref={shell} onKeyDown={e=>{if(e.key==='Escape' && space)choose(-1)}}
      onFocus={()=>{setManual(true);setCue(false)}}>
      <div className="launcher-bar">
        <img src="./orbit.png" alt=""/> Orbit
        <span>Workspace launcher</span>
        {space ? <button ref={back} aria-label="Back to folders" onClick={()=>choose(-1)}>
          <ArrowLeft/> Folders</button> : <small>Try a folder<ChevronRight/></small>}
      </div>
      <div className="scene-stack">
      {/* Keep the folder icons decoded when the desktop is shown. */}
      <m.div className={'quick-grid'+(cue && !space?' cued':'')} inert={!!space}
        initial={false} animate={space?{opacity:0,transform:'translateY(-5px) scale(.985)'}:resting}
        transition={{duration:motion?(space ? .15 : .23):0,ease:settle}}>
        {spaces.map((s,i)=><button key={s.name} className="quick-folder" aria-label={'Preview '+s.name+' workspace'}
          style={{'--color':s.color} as CSSProperties} onClick={()=>choose(i)}>
          <FolderArt space={s}/>
          <span>{s.name}<small>{s.apps.length} items</small></span>
          {i===0&&<Pin/>}<ArrowUpRight/>
        </button>)}
        {cue && !space && <div className="demo-pointer" aria-hidden="true"><MousePointer2 fill="white"/></div>}
      </m.div>
      {space &&
      <div className="desktop-scene" style={{'--color':space.color} as CSSProperties}>
        {space.apps.slice(0,3).map((app,i)=>
          <m.div className="mini-window" key={app}
            {...entrance(motion,'translateY(26px) scale(.94)',i*.065,.38)}>
            <div className="window-top"><AppIcon name={app}/>{app}<span>− &nbsp; □ &nbsp; ×</span></div>
            <Artwork app={app}/>
          </m.div>)}
      </div>}
      </div>
      <div className="launcher-status">
        {space ? <>
          <span><i/>{space.name}</span>
          <div className="launch-dock">{space.apps.map((app,i)=>
            <m.span key={app} title={app} initial={motion?{y:16,scale:.8,opacity:0}:false}
              animate={{y:0,scale:1,opacity:1}}
              transition={motion?{type:'spring',stiffness:380,damping:26,delay:i*.045}:{duration:0}}>
              <AppIcon name={app}/></m.span>)}</div>
          <span><Check/>{space.apps.length} opened</span>
        </> : <>
          <span><i/>Ready to launch</span>
          <button onClick={()=>choose(0)} aria-label="Play coding preview"><Play/>Launch Coding</button>
        </>}
      </div>
    </div>
  </m.figure>
}
