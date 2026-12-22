import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { getSupabaseClient } from "@/lib/supabase"
import { mergeUsageCounts, type UsageCounts } from "@/lib/price-usage"

type Cache = { owner: string; counts: UsageCounts }
const keyFor = (owner: string) => `invoice-price-usage:${owner}`
const readCache = (owner: string): UsageCounts => {
  try {
    const data = JSON.parse(localStorage.getItem(keyFor(owner)) || "{}") as UsageCounts
    return data && typeof data === "object" && !Array.isArray(data) ? mergeUsageCounts({}, data) : {}
  } catch { return {} }
}

export function usePriceUsage(owner: string | null) {
  const [cache, setCache] = useState<Cache | null>(null)
  const warned = useRef(false)
  const counts = cache?.owner === owner ? cache.counts : {}
  useEffect(() => {
    if (!cache) return
    try { localStorage.setItem(keyFor(cache.owner), JSON.stringify(cache.counts)) } catch { /* Optional local cache. */ }
  }, [cache])

  useEffect(() => {
    if (!owner) return
    let cancelled = false
    const refresh = async () => {
      const cached = readCache(owner)
      if (!cancelled) setCache(current => ({owner, counts:mergeUsageCounts(cached,current?.owner===owner ? current.counts : {})}))
      try {
        const {data,error} = await getSupabaseClient().from("price_item_usage").select("price_item_id,usage_count").eq("owner_id", owner)
        if (error) throw error
        const remote = Object.fromEntries(data.map(row=>[row.price_item_id,Number(row.usage_count)]))
        if (!cancelled) setCache(current=>({owner, counts:mergeUsageCounts(current?.owner===owner ? current.counts : {}, remote)}))
      } catch { /* Adding an item must work even when ranking can't synchronize. */ }
    }
    void Promise.resolve().then(refresh)
    window.addEventListener("focus",refresh)
    return () => { cancelled=true; window.removeEventListener("focus",refresh) }
  }, [owner])

  const record = useCallback((itemId: string) => {
    if (!owner) return
    setCache(current => {
      const previous = current?.owner===owner ? current.counts : readCache(owner)
      return {owner,counts:{...previous,[itemId]:(previous[itemId] || 0)+1}}
    })
    // The database increments atomically, so concurrent clicks from two devices aren't lost.
    void (async () => {
      try {
        const {data,error} = await getSupabaseClient().rpc("increment_price_item_usage",{p_item_id:itemId})
        if (error) throw error
        const count = Number(data)
        setCache(current => current?.owner===owner ? {owner,counts:mergeUsageCounts(current.counts,{[itemId]:count})} : current)
        warned.current=false
      } catch {
        if (!warned.current) {
          warned.current=true
          toast.warning("Položka byla přidána, četnost je zatím uložená jen v tomto prohlížeči.")
        }
      }
    })()
  }, [owner])

  return {counts, record}
}
