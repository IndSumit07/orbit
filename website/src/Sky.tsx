import { useEffect, useRef } from 'react'

// A seeded field makes the horizon stable when the viewport changes size.
export function Sky() {
  const stars = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = stars.current?.getContext('2d')
    if (!ctx) return
    let seed = 9086
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 2400; i++) {
      const x = random()*3200, y = random()*1930
      const size = Math.pow(random(), 5)
      const brightness = (0.16 + random()*.68) * Math.min(1, .12 + Math.abs(x-1600)/1050)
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
      {['a','b','c'].map(route=><g key={route} className={'tracer tracer-'+route}>
        <use href={'#route-'+route} stroke="#b99aff" strokeWidth="1.3" strokeDasharray="74 3926" opacity=".35"/>
        <use href={'#route-'+route} stroke="#eee6ff" strokeWidth="2.8" strokeDasharray="2 3998" strokeLinecap="round"/>
      </g>)}
      {[[395,155],[1240,421],[115,386],[1439,676],[1110,181],[326,537],[1300,249],[1369,330],[253,270]].map(([x,y])=>
        <g key={x} className="twinkle" transform={'translate('+x+' '+y+')'}>
          <circle r="10" fill="url(#glow)" opacity={.6}/><circle r="2.2" fill="#f0ecff"/>
        </g>)}
    </svg>
    {['visual-studio-code','figma','spotify-icon','notion-icon'].map((name,i)=>
      <div className={'satellite satellite-'+i} key={name}>
        <div><img alt="" src={'./brands/'+name+'.svg'}/></div>
      </div>)}
  </div>
}
