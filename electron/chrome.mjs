import path from 'node:path'
import { readFile, stat } from 'node:fs/promises'

// Chrome's stable per-profile directory is independent of the editable display name.
export function validProfileId(id) {
  return typeof id === 'string' && /^(Default|Profile [1-9]\d{0,8})$/.test(id)
}

export async function chromeExecutable() {
  const roots = [
    process.env.ProgramFiles,
    process.env['ProgramFiles(x86)'],
    process.env.LOCALAPPDATA,
  ]
  for (const root of roots.filter(Boolean)) {
    const file = path.join(
      root,
      'Google',
      'Chrome',
      'Application',
      'chrome.exe',
    )
    if (
      await stat(file).then(
        (info) => info.isFile(),
        () => false,
      )
    )
      return file
  }
  throw Error(
    'Google Chrome is unavailable. Install Chrome or choose Default browser.',
  )
}

export async function readProfiles(root) {
  const state = JSON.parse(
    await readFile(path.join(root, 'Local State'), 'utf8'),
  )
  const cache = state.profile?.info_cache ?? {}
  const results = []
  for (const [id, info] of Object.entries(cache)) {
    if (!validProfileId(id) || !info || info.is_ephemeral || info.is_omitted)
      continue
    const exists = await stat(path.join(root, id)).then(
      (file) => file.isDirectory(),
      () => false,
    )
    if (!exists) continue
    const customName = typeof info.name === 'string' ? info.name.trim() : ''
    const defaultName =
      info.is_using_default_name && typeof info.gaia_name === 'string'
        ? info.gaia_name.trim()
        : ''
    results.push({ id, name: defaultName || customName || id })
  }
  return results.sort((a, b) =>
    a.id.localeCompare(b.id, 'en', { numeric: true }),
  )
}

export async function chromeProfiles() {
  if (!process.env.LOCALAPPDATA) return []
  const root = path.join(
    process.env.LOCALAPPDATA,
    'Google',
    'Chrome',
    'User Data',
  )
  try {
    return await readProfiles(root)
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw Error(
      'Could not read Chrome profiles. Refresh the profile list and try again.',
    )
  }
}

export function profileArguments(websites, profiles, newWindow = false) {
  const profile = websites[0]?.chromeProfile
  if (
    !validProfileId(profile) ||
    !profiles.some((p) => p.id === profile)
  )
    throw Error(
      'Chrome profile unavailable. Edit this website and select a current profile.',
    )
  return [
    '--profile-directory=' + profile,
    ...(newWindow ? ['--new-window'] : []),
    ...websites.map((site) => {
      if (site.type !== 'website' || site.chromeProfile !== profile)
        throw Error('All tabs must use the same Chrome profile.')
      const url = new URL(site.target)
      if (!['http:', 'https:'].includes(url.protocol))
        throw Error('Use an HTTP or HTTPS website address.')
      return url.href
    }),
  ]
}
