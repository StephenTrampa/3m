import test from "node:test"
import assert from "node:assert/strict"
import { rankPriceItems, mergeUsageCounts } from "../src/lib/price-usage.ts"
test("popular items move first, unused items keep original order",()=>{
  const items=["fve","cestovne","backup","unused"].map((id,index)=>({item:{id},index}))
  assert.deepEqual(rankPriceItems(items,{cestovne:8,fve:3}).map(x=>x.item.id),["cestovne","fve","backup","unused"])
  assert.deepEqual(rankPriceItems(items,{cestovne:1,fve:1}).map(x=>x.item.id),["fve","cestovne","backup","unused"])
  assert.equal(items[0].item.id,"fve")
})
test("remote counters never reduce known local counts",()=>{
  assert.deepEqual(mergeUsageCounts({cestovne:4,fve:2},{cestovne:6,fve:1,backup:3}),{cestovne:6,fve:2,backup:3})
})
