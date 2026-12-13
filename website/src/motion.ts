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
    return () => observer.disconnect()
  },[enabled])
  function toggle() {
    try { localStorage.setItem('orbit-pause',paused?'no':'yes') } catch {}
    setPaused(!paused)
  }
  return {enabled, reduced, toggle}
}
