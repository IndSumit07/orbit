import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const {
  icons,
  width = 24,
  height = 24,
} = JSON.parse(
  await readFile(require.resolve('@iconify-json/logos/icons.json'), 'utf8'),
)
const names = [
  'visual-studio-code',
  'github-icon',
  'stackoverflow-icon',
  'google-calendar',
  'notion-icon',
  'google-gmail',
  'figma',
  'dribbble-icon',
  'behance',
  'khan-academy-icon',
  'google-drive',
  'spotify-icon',
  'youtube-icon',
  'netflix-icon',
  'steam',
  'discord-icon',
  'twitch',
]
await mkdir('public/brands', { recursive: true })
for (const name of names) {
  const i = icons[name]
  await writeFile(
    'public/brands/' + name + '.svg',
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ' +
      (i.width || width) +
      ' ' +
      (i.height || height) +
      '">' +
      i.body +
      '</svg>',
  )
}
