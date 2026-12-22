export type DropSide = "before" | "after"

/** Keep saved ids in order; append newly introduced sections in their default order. */
export function normalizeSectionOrder(saved: unknown, available: readonly string[]): string[] {
  const valid = new Set(available)
  const result: string[] = []
  if (Array.isArray(saved)) {
    for (const id of saved) {
      if (typeof id === "string" && valid.has(id) && !result.includes(id)) result.push(id)
    }
  }
  for (const id of available) if (!result.includes(id)) result.push(id)
  return result
}

/** Move only the dragged section. Sections hidden by filters retain their relative order. */
export function moveSection(order: readonly string[], source: string, target: string, side: DropSide): string[] {
  if (source === target || !order.includes(source) || !order.includes(target)) return [...order]
  const next = order.filter(id => id !== source)
  const index = next.indexOf(target)
  next.splice(index + (side === "after" ? 1 : 0), 0, source)
  return next
}
