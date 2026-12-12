export function match(query: string, value: string) {
  const q = query.trim().toLowerCase(),
    s = value.toLowerCase()
  if (!q) return 1
  if (s === q) return 1000
  if (s.startsWith(q)) return 500 - q.length / 100
  if (s.includes(q)) return 300 - s.indexOf(q)
  let last = -1,
    score = 100
  for (const c of q) {
    const n = s.indexOf(c, last + 1)
    if (n < 0) return 0
    score -= Math.min(5, n - last - 1)
    last = n
  }
  return Math.max(1, score)
}

export function matchApp(query: string, name: string) {
  const q = query.trim().toLowerCase()
  if (
    name.toLowerCase() === 'visual studio code' &&
    /^(vs|vs\s?code|vsc)$/.test(q)
  )
    return 1000
  return match(query, name)
}
