import { useEffect, useState, type CSSProperties } from 'react'
import {
  ArrowUpRight, Check, Code2, FileText, Folder, Gamepad2, Music2,
  Palette, PenTool, BriefcaseBusiness, Clapperboard, RotateCcw, TerminalSquare,
} from 'lucide-react'

const spaces = [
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

function Preview({space}: {space: typeof spaces[number]}) {
  const [count, setCount] = useState(-1)
  const {name, color, Glyph, apps} = space
  const running = count >= 0 && count < apps.length
  const complete = count === apps.length
  useEffect(() => {
    if (!running) return
    const timer = window.setTimeout(()=>setCount(c=>c+1), 340)
    return () => window.clearTimeout(timer)
  },[count, running])

  return <div className="stage" style={{'--color':color} as CSSProperties}>
    <div className="sample-folder">
      <div className={'folder'+(running?' running':'')}>
        <div className="folder-back"/>
        {apps.slice(0,3).map(app=><AppIcon name={app} key={app}/>)}
        <div className="folder-front"><Glyph/></div>
      </div>
      <h3>{name}</h3>
      <p>{apps.length} items</p>
    </div>
    <div className="sequence">
      <ul>{apps.map((app,i)=><li key={app}>
        <AppIcon name={app}/>{app}
        {count>i ? <Check className="check" aria-label="Opened in preview"/> :
          <span className="order">{'0'+(i+1)}</span>}
      </li>)}</ul>
      <button className="button" disabled={running}
        onClick={()=>setCount(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? apps.length : 0)}>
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
      <h2>One folder for every routine.</h2>
      <p>Choose a workspace below and preview what a single click can open.</p>
    </div>
    <div className="choices" role="group" aria-label="Sample workspaces">
      {spaces.map(({name,Glyph,color},i)=>
        <button key={name} aria-pressed={active===i} style={{'--color':color} as CSSProperties}
          onClick={()=>setActive(i)}><Glyph/>{name}</button>)}
    </div>
    <Preview space={spaces[active]} key={active} />
  </section>
}
