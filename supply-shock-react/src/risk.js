// Same rules as the Python version. Assumes an order placed today, nothing in transit.
const blank = (v) => v === null || v === undefined || v === ''

export function assess({ stock, demand, leadDays, delay, margin, safety = 0, airDays, airCost }) {
  const newLead = leadDays + delay
  const cover = demand > 0 ? stock / demand : Infinity
  const daysShort = Math.max(0, newLead - cover)
  const risk = daysShort ? daysShort * demand * margin : 0

  let units = 0
  let saving = 0
  if (!blank(airDays) && daysShort) {
    // air freight cannot recover sales lost before it lands
    const u = Math.floor(Math.max(0, newLead - Math.max(cover, airDays)) * demand)
    const gain = u * (margin - airCost)
    if (gain > 0) { units = u; saving = gain }
  }

  const action = units ? 'Air freight'
    : daysShort ? 'Find local supplier'
    : stock < demand * newLead + safety ? 'Top up safety stock'
    : 'No action'

  return { demand, cover, newLead, daysShort, risk, units, saving, action }
}

export function assessAll({ products, suppliers, routes, sales }, seaDelay) {
  const totals = new Map()
  for (const s of sales) {
    const t = totals.get(s.product_id) || { sum: 0, n: 0 }
    t.sum += Number(s.units_sold); t.n += 1
    totals.set(s.product_id, t)
  }
  const supplierById = new Map(suppliers.map((s) => [s.supplier_id, s]))
  const routeById = new Map(routes.map((r) => [r.route_id, r]))

  return products.map((p) => {
    const supplier = supplierById.get(p.supplier_id)
    const route = supplier && routeById.get(supplier.route_id)
    if (!route) throw new Error(`Product ${p.product_id} has an unknown supplier or route.`)
    const t = totals.get(p.product_id)
    if (!t) throw new Error(`sales.csv has no rows for product ${p.product_id}.`)
    const numbers = [p.stock, p.margin, p.safety_stock, supplier.lead_days, t.sum]
    if (numbers.some((v) => blank(v) || !Number.isFinite(Number(v)))) {
      throw new Error(`Product ${p.product_id} has a missing or non-numeric value.`)
    }
    const result = assess({
      stock: Number(p.stock), demand: t.sum / t.n, leadDays: Number(supplier.lead_days),
      delay: route.mode === 'sea' ? seaDelay : 0, margin: Number(p.margin),
      safety: Number(p.safety_stock), airDays: route.air_days,
      airCost: Number(route.air_extra_cost),
    })
    return { id: p.product_id, name: p.name, supplier: supplier.name, route: route.name,
      mode: route.mode, stock: Number(p.stock), ...result }
  }).sort((a, b) => b.risk - a.risk || a.cover - b.cover)
}

export const summarise = (rows) => ({
  short: rows.filter((r) => r.daysShort > 0).length,
  risk: rows.reduce((s, r) => s + r.risk, 0),
  saving: rows.reduce((s, r) => s + r.saving, 0),
})
