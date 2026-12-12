import {
  BookOpen,
  BriefcaseBusiness,
  Code2,
  Folder,
  Gamepad2,
  Heart,
  Music,
  PenTool,
  Play,
  Sparkles,
  Star,
  Coffee,
  File,
  Globe,
  AppWindow,
} from 'lucide-react'
import type { CSSProperties } from 'react'
import { colors, type Item, type Workspace } from './types'
import { useOrbit } from './store'
export const glyphs = {
  code: Code2,
  briefcase: BriefcaseBusiness,
  pen: PenTool,
  book: BookOpen,
  play: Play,
  game: Gamepad2,
  folder: Folder,
  star: Star,
  music: Music,
  coffee: Coffee,
  heart: Heart,
  sparkles: Sparkles,
}
export function Glyph({ name, size = 16 }: { name: string; size?: number }) {
  const I = glyphs[name as keyof typeof glyphs] || Folder
  return <I size={size} strokeWidth={1.75} />
}
export function Logo() {
  return (
    <svg
      viewBox="0 0 40 40"
      width="33"
      height="33"
      aria-hidden="true"
      fill="none"
    >
      <g stroke="currentColor" strokeWidth="1.65">
        <ellipse
          cx="20"
          cy="20"
          rx="17"
          ry="7.4"
          transform="rotate(-36 20 20)"
        />
        <ellipse
          cx="20"
          cy="20"
          rx="13.5"
          ry="9.9"
          transform="rotate(53 20 20)"
        />
      </g>
      <circle cx="32.7" cy="9.9" r="2.6" fill="var(--accent)" />
    </svg>
  )
}
const brands: Record<string, string> = {
  'vscode.dev': 'visual-studio-code',
  'github.com': 'github-icon',
  'stackoverflow.com': 'stackoverflow-icon',
  'calendar.google.com': 'google-calendar',
  'notion.so': 'notion-icon',
  'mail.google.com': 'google-gmail',
  'figma.com': 'figma',
  'dribbble.com': 'dribbble-icon',
  'behance.net': 'behance',
  'khanacademy.org': 'khan-academy-icon',
  'drive.google.com': 'google-drive',
  'open.spotify.com': 'spotify-icon',
  'youtube.com': 'youtube-icon',
  'netflix.com': 'netflix-icon',
  'store.steampowered.com': 'steam',
  'discord.com': 'discord-icon',
  'twitch.tv': 'twitch',
}
export function ItemIcon({ item }: { item: Item }) {
  const cached = useOrbit(
    (s) => item.icon || s.library.find((i) => i.target === item.target)?.icon,
  )
  let host = ''
  if (item.type === 'website')
    try {
      host = new URL(item.target).hostname.replace(/^www\./, '')
    } catch {}
  const brand = brands[host],
    src = cached || (brand ? './brands/' + brand + '.svg' : '')
  const I =
    item.type === 'website'
      ? Globe
      : item.type === 'folder'
        ? Folder
        : item.type === 'file'
          ? File
          : AppWindow
  return (
    <span className={'item-icon ' + (brand ? 'brand ' + brand : '')}>
      {src ? (
        <img src={src} alt="" draggable={false} />
      ) : host === 'wikipedia.org' ? (
        <b className="wiki">W</b>
      ) : (
        <I size={17} />
      )}
    </span>
  )
}
export function FolderArt({ w }: { w: Workspace }) {
  return (
    <div
      aria-hidden="true"
      className="folder-art"
      style={{ '--folder': colors[w.color] } as CSSProperties}
    >
      <div className="folder-shadow" />
      <div className="folder-back" />
      <div className="folder-paper" />
      <div className="folder-apps">
        {w.items.slice(0, 3).map((item, i) => (
          <span key={i} className="mini">
            <ItemIcon item={item} />
          </span>
        ))}
      </div>
      <div className="folder-front">
        <div className="folder-seam" />
        <Glyph name={w.glyph} size={18} />
      </div>
    </div>
  )
}
