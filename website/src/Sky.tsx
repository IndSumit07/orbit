import { useContext, useEffect, useRef } from 'react'
import { m, useSpring, useTransform } from 'framer-motion'
import { Motion } from './motion'

const follow={ stiffness:125, damping:22, mass:.8, restDelta:.08 }

// A seeded field makes the horizon stable when the viewport changes size.
export function Sky() {
  const stars = useRef<HTMLCanvasElement>(null)
  const enabled=useContext(Motion)
  const x=useSpring(0,follow)
  const y=useSpring(0,follow)
  const far=useTransform(()=>`translate3d(${x.get()}px,${y.get()}px,0)`)
  const near=useTransform(()=>`translate3d(${-x.get()*1.3}px,${-y.get()*1.3}px,0)`)
  useEffect(()=>{
    const hero=stars.current!.closest<HTMLElement>('.hero')!
    const desktop=matchMedia('(min-width:741px) and (pointer:fine)')
    function track(e:PointerEvent) {
      if(!desktop.matches || e.pointerType!=='mouse') return
      x.set((e.clientX/window.innerWidth-.5)*26)
      y.set((e.clientY/window.innerHeight-.5)*26)
    }
    function reset(){x.set(0);y.set(0)}
    if(!enabled) { x.jump(0); y.jump(0); return }
    hero.addEventListener('pointermove',track,{passive:true})
    hero.addEventListener('pointerleave',reset)
    return ()=>{
      hero.removeEventListener('pointermove',track)
      hero.removeEventListener('pointerleave',reset)
    }
  },[enabled,x,y])
  useEffect(() => {
    const canvas=stars.current!
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    // Rasterize the star field once, with a smaller texture on phones.
    canvas.width=window.innerWidth<741?960:1920
    canvas.height=Math.round(canvas.width*1930/3200)
    ctx.scale(canvas.width/3200,canvas.height/1930)
    let seed = 9086
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 2400; i++) {
      const x = random()*3200, y = random()*1930
      const size = Math.pow(random(), 5)
      const brightness = (0.16 + random()*.68) * Math.min(1, .12 + Math.abs(x-1600)/1050) *
        Math.max(0,Math.min(.45+y/1400,1,(1630-y)/850))
      ctx.fillStyle = 'rgba(226,218,255,'+brightness+')'
      ctx.beginPath()
      ctx.arc(x, y, .47 + 1.6*size, 0, 2*Math.PI)
      ctx.fill()
      if(size>.97 && brightness > .6) {
        const glow = ctx.createRadialGradient(x,y,0,x,y,15)
        glow.addColorStop(0,'#b3a2ff99')
        glow.addColorStop(1,'#987aff00')
        ctx.fillStyle = glow
        ctx.fillRect(x-15,y-15,30,30)
      }
    }
  }, [])
  return <div className="sky" aria-hidden="true">
    <div className="dawn" />
    <div className="planet" />
    <canvas ref={stars} width="3200" height="1930" />
    <svg className="paths" viewBox="0 0 1600 960" fill="none">
      <defs>
        <linearGradient id="line" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#baafff" stopOpacity=".035" />
          <stop offset=".47" stopColor="#c9beff" stopOpacity=".29"/>
          <stop offset="1" stopColor="#a396ff" stopOpacity=".04"/>
        </linearGradient>
        <radialGradient id="glow"><stop stopColor="#d6caff" /><stop offset="1" stopColor="#9983ff" stopOpacity="0"/></radialGradient>
        <ellipse id="route-a" cx="800" cy="590" rx="754" ry="399" transform="rotate(-15 800 590)"/>
        <ellipse id="route-b" cx="800" cy="590" rx="754" ry="399" transform="rotate(15 800 590)"/>
        <ellipse id="route-c" cx="800" cy="590" rx="895" ry="281" transform="rotate(-11 800 590)"/>
      </defs>
      <g stroke="url(#line)" strokeWidth="1">
        <use href="#route-a"/><use href="#route-b"/><use href="#route-c"/>
      </g>
      {[[395,155],[1240,421],[115,386],[1439,676],[1110,181],[326,537],[1300,249],[1369,330],[253,270]].map(([x,y])=>
        <g key={x} transform={'translate('+x+' '+y+')'}>
          <circle r="10" fill="url(#glow)" opacity={.6}/><circle r="2.2" fill="#f0ecff"/>
        </g>)}
    </svg>
    <i className="meteor"/><i className="meteor second"/>
    {['visual-studio-code','figma','spotify-icon','notion-icon'].map((name,i)=>
      <div className={'satellite satellite-'+i} key={name}>
        <m.div style={{transform:i===1||i===2?near:far}}>
          <img alt="" src={'./brands/'+name+'.svg'}/>
        </m.div>
      </div>)}
  </div>
}
