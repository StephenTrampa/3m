import test from "node:test"
import assert from "node:assert/strict"
import {normalizeSectionOrder,moveSection} from "../src/lib/section-order.ts"
test("saved order survives new sections and invalid values",()=>{
  assert.deepEqual(normalizeSectionOrder(["done","follow","done",null,"missing"],["follow","done","new"]),["done","follow","new"])
  assert.deepEqual(normalizeSectionOrder(null,["a","b"]),["a","b"])
})
test("move before and after without dropping hidden sections",()=>{
  const initial=["follow","hidden","ready","paid"]
  assert.deepEqual(moveSection(initial,"paid","follow","before"),["paid","follow","hidden","ready"])
  assert.deepEqual(moveSection(initial,"follow","paid","after"),["hidden","ready","paid","follow"])
  assert.deepEqual(moveSection(initial,"unknown","follow","before"),initial)
  assert.deepEqual(moveSection(initial,"follow","follow","after"),initial)
  assert.deepEqual(initial,["follow","hidden","ready","paid"])
})
