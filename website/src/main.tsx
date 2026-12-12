import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight, ArrowUpRight, Check, ChevronRight, Clock3, Download, FolderOpen, Github,
  HardDrive, Menu, Moon, Play, Plus, Search, X, Pin, History,
  PanelTop, MousePointer2, CalendarClock,
} from 'lucide-react'
import { Sky } from './Sky'
import { Workspaces, AppIcon } from './Workspaces'
import './site.css'

const repo='https://github.com/IndSumit07/orbit'
const version='1.2.1'
const release=repo+'/releases/tag/v'+version
const download=repo+'/releases/download/v'+version+'/Orbit-Setup-'+version+'-x64.exe'

function Logo() {
  return <a className="logo" href="#top" aria-label="Orbit home">
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1.75">
        <ellipse cx="20" cy="20" rx="17" ry="7.4" transform="rotate(-36 20 20)"/>
        <ellipse cx="20" cy="20" rx="13.5" ry="9.9" transform="rotate(53 20 20)"/>
      </g>
      <circle cx="32.7" cy="9.9" r="3.2" fill="#b59aff" stroke="#13111e"/>
    </svg>Orbit
  </a>
}
function DownloadButton(){
  return <a className="button primary" href={download}>
    <svg aria-hidden="true" fill="currentColor" viewBox="0 0 20 20">
      <path d="M0 0h9.35v9.35H0zm10.65 0H20v9.35h-9.35zM0 10.65h9.35V20H0zm10.65 0H20V20h-9.35z"/>
    </svg>Download for Windows</a>
}

function Header(){
  const [open,setOpen]=useState(false)
  const toggle=useRef<HTMLButtonElement>(null)
  return <header onKeyDown={e=>{if(e.key==='Escape'){setOpen(false);toggle.current?.focus()}}}>
    <div className="nav-wrap" onClick={e=>{
      if((e.target as HTMLElement).closest('a')) setOpen(false)
    }}>
      <Logo/>
      <nav id="nav" className={open?'open':''} aria-label="Main">
        <a href="#workspaces">Workspaces</a><a href="#features">Features</a>
        <a href="#faq">FAQ</a><a href={repo}>GitHub <ArrowUpRight size={14}/></a>
      </nav>
      <div className="right">
        <a className="nav-download" href={download}><Download size={16}/>Download</a>
        <button aria-label={open?'Close navigation':'Open navigation'} aria-expanded={open} aria-controls="nav" ref={toggle}
          onClick={()=>setOpen(!open)} className="menu">{open?<X/>:<Menu/>}</button>
      </div>
    </div>
  </header>
}

function Demo({close}:{close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dialog=ref.current!
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  return <dialog ref={ref} onCancel={close} aria-label="Orbit for Windows demo"
      onClick={e=>{if(e.target===ref.current)close()}}>
    <div className="player">
      <button aria-label="Close video" className="close" autoFocus onClick={close}><X/></button>
      <video src="./orbit-demo.mp4" poster="./poster.jpg" controls autoPlay playsInline aria-label="Orbit opens five apps and shows how to set up workspaces. All instructions appear on screen."/>
    </div>
  </dialog>
}

function Hero({play}:{play:()=>void}){
  return <section className="hero" aria-labelledby="headline">
    <Sky/>
    <div className="hero-copy">
      <a className="version" href={release}>
        <span/> What's new in Orbit {version} <ChevronRight size={14}/>
      </a>
      <h1 id="headline">Your workspace,<br/><em>one click away.</em></h1>
      <p>Launch your apps, websites, files and folders together with a single click on Windows.</p>
      <div className="actions">
        <DownloadButton/>
        <button className="button secondary" onClick={play}><Play fill="currentColor"/>Watch demo</button>
      </div>
    </div>
    <figure className="showcase">
      <img src="./orbit-windows.jpg" alt="Orbit’s Windows launcher with Coding, Design, Productivity, Editing, Entertainment and Fun workspaces." width="1335" height="1023" fetchPriority="high"/>
    </figure>
    <div className="footnote"><span><Check/>Windows x64</span><span><Check/>No account required</span><span><Check/>Local storage</span></div>
  </section>
}

const features = [
  [Search,'Search across everything','Find workspaces, installed apps, shortcuts and files from one search field. Press Ctrl + K to jump in.'],
  [FolderOpen,'Bring your own tools','Pick desktop or Store apps from the library. Drag files, folders and shortcuts straight from Explorer.'],
  [Pin,'Keep favourites close','Pin a workspace, drag folders into your preferred order or go back to a recent launch.'],
  [CalendarClock,'Schedule your start','Pick a daily launch time. Orbit can start quietly with Windows and wait in the system tray.'],
  [PanelTop,'Clear space to focus','Minimise unrelated windows when a workspace starts. Leave apps that are already running alone.'],
  [Moon,'Make it yours','Choose light, dark or system mode. Adjust transparency, accents, folder size and motion.'],
  [MousePointer2,'Open just one item','Use the three dots to see what’s inside a folder and launch a single item without opening the rest.'],
  [History,'Check what opened','Review launches, skipped apps and errors. If an item is missing, Orbit continues with the next one.'],
  [HardDrive,'Keep your data local','Workspaces live on your PC. Export them as JSON for a backup or import them on another machine.'],
] as const

function Features(){
  return <section id="features" className="section wrap">
    <div className="section-title">
      <span className="kicker">Features</span>
      <h2>Set it up once. <em>Launch it your way.</em></h2>
    </div>
    <div className="tiles">
      <article>
        <div className="illustration purple" aria-hidden="true">
          <div className="sample-panel">
            <div><AppIcon name="GitHub"/>github.com <b className="profile">Coding</b></div>
            <div><AppIcon name="WhatsApp"/>web.whatsapp.com <b className="profile personal">Personal</b></div>
          </div>
        </div>
        <h3>Keep Chrome tabs together</h3>
        <p>Choose a profile for each website. Orbit opens your coding tabs together and keeps personal sites in their own profile.</p>
      </article>
      <article>
        <div className="illustration blue" aria-hidden="true">
          <div className="sample-panel">
            <div><AppIcon name="VS Code"/>VS Code <small>First</small></div>
            <div><AppIcon name="Chrome"/>Chrome <small><Clock3 size={14}/>After 3s</small></div>
          </div>
        </div>
        <h3>Control the launch order</h3>
        <p>Drag items into sequence, add delays and skip running apps. Set arguments and a working directory for executables.</p>
      </article>
      <article>
        <div className="illustration pink" aria-hidden="true">
          {['Ctrl','Shift','Space'].map(key=><kbd key={key}>{key}</kbd>)}
        </div>
        <h3>Always a shortcut away</h3>
        <p>Press Ctrl + Shift + Space to bring up Orbit anywhere. Assign a shortcut to a workspace to launch it directly.</p>
      </article>
    </div>
    <div className="feature-list">
      {features.map(([Icon,title,info])=><article key={title}>
        <Icon aria-hidden="true"/><h3>{title}</h3><p>{info}</p>
      </article>)}
    </div>
  </section>
}

const questions = [
  ['How do I get started?',<>Install Orbit on a Windows x64 PC. Press <strong>Ctrl + Shift + Space</strong>, choose New workspace, then add apps, websites or files. Save the workspace and click its folder to launch everything inside.</>],
  ['Is Orbit free to use?',<>Yes. The Windows app is free to download and use without an account or subscription. You can also <a href={repo}>browse the source on GitHub</a>.</>],
  ['Why might Windows show a warning?',<>Orbit {version} is unsigned. Windows may show an unknown publisher warning. Download the installer from the <a href={release}>official GitHub release</a> and compare its SHA-256 checksum to the published value before installing. If they differ, do not run it.</>],
  ['How do I update my existing workspaces?',<>Run the latest installer on the same Windows account. Your workspaces and Chrome profile assignments carry over automatically. Version {version} groups sites for each profile without requiring you to edit them.</>],
  ['Can I use a browser other than Chrome?',<>Yes. Use Default browser for a site to follow your Windows settings. Per-site profile selection is available for locally installed Google Chrome. You can change the selection by editing the website in its workspace.</>],
  ['How do I pin or unpin a workspace?',<>Right-click the folder and choose Pin workspace or Unpin workspace. You can pin more than one folder. Open the Pinned tab to see them together.</>],
  ['Does Orbit need to stay open?',<>Closing the launcher hides it in the system tray by default. Keep Orbit running for shortcuts and scheduled launches. Your computer must be awake at the scheduled time.</>],
  ['Where are my workspaces stored?',<>Orbit saves your configuration locally in <code>%APPDATA%\Orbit</code> without a cloud account or telemetry. Back up your workspaces in Settings → Data. After importing on another PC, check paths and profiles and reassign schedules and shortcuts.</>],
] as const

function FAQ(){
  return <section className="section wrap faq" id="faq">
    <div>
      <span className="kicker">FAQ</span>
      <h2>Common questions</h2>
      <a className="guide" href={repo+'#use-the-launcher'}>Read the setup guide <ArrowRight size={16}/></a>
    </div>
    <div>{questions.map(([q,a])=><details key={q}>
      <summary>{q}<Plus size={20}/></summary><p>{a}</p>
    </details>)}</div>
  </section>
}

function App(){
  const [playing,setPlaying]=useState(false)
  const watch=()=>setPlaying(true)
  return <>
    <a className="skip" href="#main">Skip to content</a>
    <Header/>
    <main id="main">
      <Hero play={watch}/>
      <Workspaces/>
      <Features/>
      <FAQ/>
      <section className="bottom" id="download">
        <Logo/>
        <h2>Open your whole workspace.</h2>
        <p>Orbit {version} for Windows x64 · 102 MB</p>
        <DownloadButton/>
        <a className="notes" href={release}>Unsigned installer · Release notes and checksum <ArrowUpRight size={14}/></a>
      </section>
    </main>
    <footer className="wrap">
      <span>© 2026 Orbit</span>
      <a href={release}>Releases</a><a href={repo+'/issues'}>Report an issue</a>
      <a href={repo}><Github size={16}/> GitHub</a>
    </footer>
    {playing && <Demo close={()=>setPlaying(false)}/>}
  </>
}

createRoot(document.getElementById('root')!).render(<App/>)
