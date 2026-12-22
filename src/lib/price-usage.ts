export type UsageCounts = Record<string, number>

/** Stable sort: frequency first, original catalog order for identical usage. */
export function rankPriceItems<T extends { item: { id: string }; index: number }>(items: T[], counts: UsageCounts) {
  return [...items].sort((a,b) => (counts[b.item.id] || 0) - (counts[a.item.id] || 0) || a.index - b.index)
}

export function mergeUsageCounts(a: UsageCounts, b: UsageCounts): UsageCounts {
  const merged = {...a}
  for (const [id,count] of Object.entries(b)) {
    if (Number.isFinite(count) && count >= 0) merged[id] = Math.max(merged[id] || 0, count)
  }
  return merged
}
