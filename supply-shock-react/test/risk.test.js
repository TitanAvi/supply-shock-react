import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { assess, assessAll, summarise } from '../src/risk.js'
import { parseCsv } from '../src/data.js'

test('worked example', () => {
  const r = assess({ stock: 600, demand: 20, leadDays: 25, delay: 15, margin: 150, safety: 100, airDays: 7, airCost: 80 })
  assert.deepEqual([r.daysShort, r.risk, r.units, r.saving], [10, 30000, 200, 14000])
})

test('sample totals match the Python app', () => {
  const data = Object.fromEntries(['products', 'suppliers', 'routes', 'sales'].map((n) =>
    [n, parseCsv(n, readFileSync(new URL(`../public/data/${n}.csv`, import.meta.url), 'utf8'))]))
  for (const [delay, short, risk, saving] of [[0, 14, 151134, 74064], [15, 29, 899945, 469273], [45, 35, 3766907, 1945967]]) {
    const t = summarise(assessAll(data, delay))
    assert.deepEqual([t.short, Math.round(t.risk), Math.round(t.saving)], [short, risk, saving])
  }
})
