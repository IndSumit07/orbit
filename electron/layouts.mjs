import { randomUUID } from 'node:crypto'

// Coordinates are thousandths of the monitor's work area, independent of DPI.
export function validateLayouts(input, items) {
  const layouts = input.layouts ?? []
  if (!Array.isArray(layouts) || layouts.length > 16)
    throw Error('Save up to 16 layouts per workspace.')
  if (!layouts.length) return {}
  const ids = new Set(items.map(i => i.id))
  const validated = layouts.map(layout => {
    if (typeof layout?.name !== 'string' || !layout.name.trim() ||
        layout.name.length > 40 || !Array.isArray(layout.zones) ||
        !layout.zones.length || layout.zones.length > 12)
      throw Error('Give each layout a name and 1 to 12 zones.')
    const used = new Set()
    const zones = []
    for (const zone of layout.zones) {
      const { x, y, w, h, itemId } = zone ?? {}
      if (![x,y,w,h].every(Number.isInteger) || x < 0 || y < 0 ||
          w < 150 || h < 150 || x+w > 1000 || y+h > 1000 ||
          zones.some(z => x < z.x+z.w && x+w > z.x && y < z.y+z.h && y+h > z.y))
        throw Error('Layout zones must fit on screen without overlapping.')
      if (itemId && (!ids.has(itemId) || used.has(itemId)))
        throw Error('Assign each workspace item to only one zone.')
      if (itemId) used.add(itemId)
      zones.push({ x,y,w,h,itemId: itemId || '' })
    }
    return { name: layout.name.trim(), maximize: layout.maximize !== false, zones }
  })
  const index = input.activeLayout ?? -1
  if (!Number.isInteger(index) || index < -1 || index >= validated.length)
    throw Error('Select a saved layout.')
  return { layouts: validated, activeLayout: index }
}

export function copyWorkspace(w) {
  const ids = new Map(w.items.map(i => [i.id, randomUUID()]))
  const copy = { ...w, id: randomUUID(), shortcut: '', schedule: '',
    items: w.items.map(i => ({ ...i, id: ids.get(i.id) })) }
  if (w.layouts) copy.layouts = w.layouts.map(l => ({ ...l,
    zones: l.zones.map(z => ({ ...z, itemId: ids.get(z.itemId) || '' })) }))
  return copy
}

export function layoutPlan(workspace) {
  const layout = workspace.layouts?.[workspace.activeLayout]
  const plan = new Map()
  if (layout) {
    for (const zone of layout.zones)
      if (zone.itemId) plan.set(zone.itemId, zone)
    if (layout.maximize)
      for (const item of workspace.items)
        if (!plan.has(item.id) && !['file','folder'].includes(item.type))
          plan.set(item.id, 'maximize')
  }
  return plan
}
