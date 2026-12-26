import Papa from 'papaparse'

export const REQUIRED = {
  products: ['product_id', 'name', 'stock', 'safety_stock', 'margin', 'supplier_id'],
  suppliers: ['supplier_id', 'name', 'route_id', 'lead_days'],
  routes: ['route_id', 'name', 'mode', 'air_days', 'air_extra_cost'],
  sales: ['date', 'product_id', 'units_sold'],
}

export function parseCsv(name, text) {
  const { data, meta } = Papa.parse(text.trim(), { header: true, skipEmptyLines: true })
  const missing = REQUIRED[name].filter((c) => !meta.fields?.includes(c))
  if (missing.length) throw new Error(`${name}.csv is missing columns: ${missing.join(', ')}`)
  return data
}

export async function loadSample() {
  const entries = await Promise.all(Object.keys(REQUIRED).map(async (name) => {
    const res = await fetch(`/data/${name}.csv`)
    if (!res.ok) throw new Error(`Could not load the sample ${name}.csv`)
    return [name, parseCsv(name, await res.text())]
  }))
  return Object.fromEntries(entries)
}

// quote values, and stop spreadsheet apps treating text as a formula
const cell = (v) => {
  let s = String(v)
  if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = `'${s}`
  return `"${s.replaceAll('"', '""')}"`
}

export function downloadCsv(rows) {
  const head = ['Product', 'Supplier', 'Route', 'Stock', 'Days of cover', 'Days short', 'Profit at risk', 'Action', 'Units to air', 'Saving']
  const body = rows.map((r) => [r.name, r.supplier, r.route, r.stock, +r.cover.toFixed(1), +r.daysShort.toFixed(1), Math.round(r.risk), r.action, r.units, Math.round(r.saving)])
  const csv = [head, ...body].map((row) => row.map(cell).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: 'action_list.csv' })
  a.click()
  URL.revokeObjectURL(url)
}
