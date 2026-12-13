import { useContext, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { m } from 'framer-motion'
import { Motion } from './motion'
import {
  ArrowUpRight, Check, Code2, FileText, Folder, Gamepad2, Music2,
  Palette, PenTool, BriefcaseBusiness, Clapperboard, RotateCcw, TerminalSquare,
} from 'lucide-react'

export const spaces = [
  { name: 'Coding', Glyph: Code2, color: '#b298fc',
    apps: ['VS Code','Chrome','Git Bash','File Explorer','Paint'] },
  { name: 'Editing', Glyph: Clapperboard, color: '#89e3c5',
    apps: ['Premiere Pro','Photoshop','Footage','Shot list'] },
  { name: 'Design', Glyph: PenTool, color: '#ffb888',
    apps: ['Figma','Dribbble','Behance','Design brief'] },
  { name: 'Productivity', Glyph: BriefcaseBusiness, color: '#89b9ff',
    apps: ['Calendar','Notion','Gmail','Google Drive'] },
  { name: 'Entertainment', Glyph: Music2, color: '#f79abc',
    apps: ['Spotify','YouTube','Netflix'] },
  { name: 'Fun', Glyph: Gamepad2, color: '#ffd888',
    apps: ['Steam','Discord','Twitch'] },
]

const icons: Record<string,string> = {
  'VS Code':'visual-studio-code', Chrome:'chrome', 'Git Bash':'git-icon',
  'Premiere Pro':'adobe-premiere', Photoshop:'adobe-photoshop', Figma:'figma',
  Dribbble:'dribbble-icon', Behance:'behance', Calendar:'google-calendar',
  Notion:'notion-icon', Gmail:'google-gmail', 'Google Drive':'google-drive',
  Spotify:'spotify-icon', YouTube:'youtube-icon', Netflix:'netflix-icon',
  Steam:'steam', Discord:'discord-icon', Twitch:'twitch', WhatsApp:'whatsapp-icon',
  GitHub:'github-icon',
}

export function AppIcon({ name }: {name: string}) {
  const Glyph = name === 'Paint' ? Palette :
    name === 'File Explorer' || name === 'Footage' ? Folder :
    name === 'Terminal' ? TerminalSquare : FileText
  return <span className="app-icon" aria-hidden="true">
    {icons[name] ? <img src={'./brands/'+icons[name]+'.svg'} alt="" /> : <Glyph/>}
  </span>
}

export function FolderArt({space,running=false}:{space:typeof spaces[number];running?:boolean}) {
  const {Glyph,apps} = space
  return <div className={'folder'+(running?' running':'')}>
    <div className="folder-back"/>
    {apps.slice(0,3).map(app=><AppIcon name={app} key={app}/>)}
    <div className="folder-front"><Glyph/></div>
  </div>
}

function Preview({space}: {space: typeof spaces[number]}) {
  const [count, setCount] = useState(-1)
  const {name, color, apps} = space
  const motion = useContext(Motion)
  const stage=useRef<HTMLDivElement>(null)
  const running = count >= 0 && count < apps.length
  const complete = count === apps.length
  useLayoutEffect(() => {
    if (!running) return
    if (!motion) { setCount(apps.length); return }
    const panel=stage.current!
    const folder=panel.querySelector('.folder')!.getBoundingClientRect()
    const icon=panel.querySelectorAll<HTMLElement>('li .app-icon')[count]
    const target=icon.getBoundingClientRect()
    const x=folder.left+folder.width/2-target.left-target.width/2
    const y=folder.top+folder.height*.26-target.top-target.height/2
    const flight=icon.animate([
      {transform:'translate('+x+'px,'+y+'px) scale(.6)',opacity:0},
      {transform:'translate('+x*.65+'px,'+(y*.65-52)+'px) scale(1.35) rotate(-9deg)',opacity:1,offset:.32},
      {transform:'translate(0,0) scale(1)'}
    ],{duration:410,easing:'cubic-bezier(.24,.68,.3,1)'})
    flight.onfinish=()=>setCount(c=>c+1)
    return () => { flight.onfinish=null; flight.cancel() }
  },[count, running, motion, apps])

  return <div className="stage" ref={stage} style={{'--color':color} as CSSProperties}>
    <m.div className="sample-folder" initial={motion?{opacity:0,scale:.95,y:10}:false}
      animate={{opacity:1,scale:1,y:0}} transition={motion?{type:'spring',stiffness:310,damping:27}:{duration:0}}>
      <FolderArt space={space} running={running}/>
      <h3>{name}</h3>
      <p>{apps.length} items</p>
    </m.div>
    <div className="sequence">
      <ul>{apps.map((app,i)=><li key={app} className={count===i?'flying':count>i?'landed':''}>
        <AppIcon name={app}/>{app}
        {count>i ? <Check className="check" aria-label="Opened in preview"/> :
          <span className="order">{'0'+(i+1)}</span>}
      </li>)}</ul>
      <button className="button" disabled={running}
        onClick={()=>setCount(motion ? 0 : apps.length)}>
        {running ? 'Opening '+apps[count] : complete ?
          <><RotateCcw/> Replay preview</> : <>Preview launch <ArrowUpRight/></>}
      </button>
      <span role="status" className="status">{complete ? apps.length+' items opened in this preview.' : 'Simulation only. Nothing opens on your device.'}</span>
    </div>
  </div>
}

export function Workspaces() {
  const [active, setActive]=useState(0)
  return <section id="workspaces" className="wrap section">
    <div className="section-title">
      <span className="kicker">Workspaces</span>
      <h2>What are you <em>working on?</em></h2>
      <p>Pick a folder and try a launch. Nothing opens on your device.</p>
    </div>
    <div className="choices" role="group" aria-label="Sample workspaces">
      {spaces.map(({name,Glyph,color},i)=>
        <button key={name} aria-pressed={active===i} style={{'--color':color} as CSSProperties}
          onClick={()=>setActive(i)}><Glyph/>{name}</button>)}
    </div>
    <Preview space={spaces[active]} key={active} />
  </section>
}
