import {createContext, useEffect, useState} from 'react'

export const Motion = createContext(true)
const media = window.matchMedia('(prefers-reduced-motion: reduce)')

export function useMotion() {
  const [reduced, setReduced] = useState(media.matches)
  const [paused, setPaused] = useState(() => {
    try { return localStorage.getItem('orbit-pause') === 'yes' }
    catch { return false }
  })
  const enabled = !paused && !reduced
  useEffect(() => {
    const change = () => setReduced(media.matches)
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])
  useEffect(() => {
    const root = document.documentElement
    root.dataset.motion = enabled ? 'on' : 'off'
    if (!enabled || !('IntersectionObserver' in window)) return

    // Animate on entry only. Content stays visible without JS or when seeking by anchor.
    const groups = ['.section-title','.choices','.stage','.arrange','.tiles article',
      '.feature-list article','.faq>div:first-child','.faq details','.bottom']
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        observer.unobserve(entry.target)
        entry.target.classList.add('arrived')
      }
    }, {rootMargin:'0px 0px -4% 0px'})
    const nodes = document.querySelectorAll<HTMLElement>(groups.join(','))
    nodes.forEach(el => {
      if (el.matches('article,details')) {
        const i=Array.from(el.parentElement!.children).indexOf(el)
        el.style.setProperty('--stagger',(i%3)*85+'ms')
      }
      observer.observe(el)
    })
    const hero = document.querySelector<HTMLElement>('.hero')!
    const sky = hero.querySelector<HTMLElement>('.sky')!
    const showcase = hero.querySelector<HTMLElement>('.showcase')!
    let frame = 0
    function render() {
      frame = 0
      const y = Math.max(0,window.scrollY)
      const progress = Math.min(1,y / Math.max(1,showcase.offsetTop-105))
      showcase.style.setProperty('--angle', (1-progress)*7+'deg')
      showcase.style.setProperty('--zoom', String(.955+.045*progress))
      sky.style.setProperty('--drift', Math.min(y*.16,160)+'px')
    }
    function scroll() {
      if (!frame && window.scrollY < 2000) frame = requestAnimationFrame(render)
    }
    function track(e:PointerEvent) {
      if(e.pointerType !== 'mouse') return
      sky.style.setProperty('--mx',String(e.clientX/window.innerWidth-.5))
      sky.style.setProperty('--my',String(e.clientY/window.innerHeight-.5))
    }
    const skyObserver = new IntersectionObserver(([entry])=>{
      sky.classList.toggle('sleep',!entry.isIntersecting)
      if(entry.isIntersecting) scroll()
    })
    skyObserver.observe(hero)
    render()
    window.addEventListener('scroll',scroll,{passive:true})
    window.addEventListener('resize',scroll)
    hero.addEventListener('pointermove',track)
    return () => {
      observer.disconnect()
      skyObserver.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll',scroll)
      window.removeEventListener('resize',scroll)
      hero.removeEventListener('pointermove',track)
    }
  },[enabled])
  function toggle() {
    try { localStorage.setItem('orbit-pause',paused?'no':'yes') } catch {}
    setPaused(!paused)
  }
  return {enabled, reduced, toggle}
}
