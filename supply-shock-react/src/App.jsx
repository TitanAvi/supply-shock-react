import { useEffect, useMemo, useState } from 'react'
import { assessAll, summarise } from './risk.js'
import { REQUIRED, downloadCsv, loadSample, parseCsv } from './data.js'
import { useTween } from './useTween.js'
import { ActionDonut, COLORS, CoverBars, RiskCurve, SupplierBars, money } from './Charts.jsx'

function Stat({ label, value, format, color }) {
  const shown = useTween(value)
  return (
    <div className="glass stat">
      <span>{label}</span>
      <strong style={{ color }}>{format(shown)}</strong>
    </div>
  )
}

// one moving shipment per route: a longer lead time means a slower trip
function Lanes({ rows }) {
  const lanes = Object.values(rows.reduce((all, r) => {
    const lane = (all[r.route] ||= { name: r.route, mode: r.mode, lead: 0, risk: 0, short: 0 })
    lane.lead = Math.max(lane.lead, r.newLead)
    lane.risk += r.risk
    lane.short += r.daysShort > 0 ? 1 : 0
    return all
  }, {}))
  return (
    <section className="glass panel">
      <h2>Your supply lanes</h2>
      {lanes.map((l) => (
        <div className="lane" key={l.name}>
          <div><b>{l.name}</b><small>up to {l.lead} days</small></div>
          <div className="track" aria-hidden="true">
            <span className="ship" style={{ animationDuration: `${Math.max(3, l.lead / 4)}s` }}>{l.mode === 'sea' ? '🚢' : '🚚'}</span>
          </div>
          <div className="right"><b>{money(l.risk)}</b><small>{l.short} items run out</small></div>
        </div>
      ))}
    </section>
  )
}

function Actions({ rows }) {
  const [filter, setFilter] = useState('Needs action')
  const [query, setQuery] = useState('')
  const view = rows.filter((r) =>
    (filter === 'All' || (filter === 'Needs action' ? r.action !== 'No action' : r.action === filter)) &&
    `${r.name} ${r.supplier}`.toLowerCase().includes(query.toLowerCase()))
  return (
    <section className="glass panel">
      <div className="toolbar">
        <h2>Action list</h2>
        <input type="search" placeholder="Search product or supplier" aria-label="Search product or supplier" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select aria-label="Filter by action" value={filter} onChange={(e) => setFilter(e.target.value)}>
          {['Needs action', 'All', ...Object.keys(COLORS)].map((f) => <option key={f}>{f}</option>)}
        </select>
        <button onClick={() => downloadCsv(view)}>Download CSV</button>
      </div>
      <div className="scroll">
        <table>
          <thead><tr><th>Product</th><th>Days of stock</th><th>Days short</th><th>Profit at risk</th><th>Action</th><th>Saves</th></tr></thead>
          <tbody>
            {view.map((r) => (
              <tr key={r.id}>
                <td><b>{r.name}</b><small>{r.supplier}</small></td>
                <td>{Number.isFinite(r.cover) ? r.cover.toFixed(0) : 'No sales'}</td>
                <td>{r.daysShort.toFixed(1)}</td>
                <td>{money(r.risk)}</td>
                <td><span className="pill" style={{ color: COLORS[r.action] }}>{r.action}{r.units ? `: ${r.units} units` : ''}</span></td>
                <td>{r.saving ? money(r.saving) : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!view.length && <p className="empty">No products match. Change the filter or search.</p>}
      </div>
    </section>
  )
}

export default function App() {
  const [data, setData] = useState(null)
  const [delay, setDelay] = useState(15)
  const [own, setOwn] = useState({})
  const [error, setError] = useState('')

  useEffect(() => { loadSample().then(setData).catch((e) => setError(e.message)) }, [])

  async function upload(event) {
    const input = event.target
    setError('')
    try {
      const next = { ...own }
      for (const file of input.files) {
        const name = file.name.toLowerCase().match(/^(products|suppliers|routes|sales)\b.*\.csv$/)?.[1]
        if (!name) throw new Error(`${file.name}: name the files products.csv, suppliers.csv, routes.csv and sales.csv.`)
        next[name] = parseCsv(name, await file.text())
      }
      if (Object.keys(next).length === 4) {
        assessAll(next, delay)
        setData(next)
      }
      setOwn(next)
    } catch (e) { setError(e.message) }
    input.value = ''
  }

  async function reset() {
    setError(''); setOwn({})
    try { setData(await loadSample()) } catch (e) { setError(e.message) }
  }

  const model = useMemo(() => {
    if (!data) return null
    try {
      const rows = assessAll(data, delay)
      const curve = Array.from({ length: 46 }, (_, d) => ({ delay: d, ...summarise(assessAll(data, d)) }))
      return { rows, curve, totals: summarise(rows) }
    } catch (e) { return { failed: e.message } }
  }, [data, delay])

  const count = Object.keys(own).length
  const waiting = Object.keys(REQUIRED).filter((n) => !own[n])

  return (
    <main>
      <header className="glass bar">
        <div>
          <h1>Supply Shock Control Tower</h1>
          <p>{count === 4 ? 'Showing your files' : 'Showing simulated sample data'}</p>
        </div>
        <div className="buttons">
          <label className="button">Upload CSVs<input type="file" accept=".csv" multiple onChange={upload} /></label>
          {count > 0 && <button onClick={reset}>Use sample</button>}
        </div>
      </header>

      {count > 0 && count < 4 && <p className="glass notice">Still needed: {waiting.map((n) => `${n}.csv`).join(', ')}</p>}
      {(error || model?.failed) && <p className="glass notice bad" role="alert">{error || model.failed}</p>}

      <section className="glass panel control">
        <label htmlFor="delay">If sea shipments are delayed by <output>{delay} days</output></label>
        <input id="delay" type="range" min="0" max="45" value={delay} style={{ '--p': `${(delay / 45) * 100}%` }} onChange={(e) => setDelay(Number(e.target.value))} />
        <div className="segments">
          {[0, 7, 15, 30, 45].map((d) => <button key={d} aria-pressed={delay === d} onClick={() => setDelay(d)}>{d ? `${d} days` : 'On time'}</button>)}
        </div>
      </section>

      {model?.rows && (
        <>
          <div className="stats">
            <Stat label="Items running out" value={model.totals.short} format={(v) => `${Math.round(v)} of ${model.rows.length}`} color="#ff8a80" />
            <Stat label="Profit at risk" value={model.totals.risk} format={money} color="#ffc266" />
            <Stat label="Air freight can save" value={model.totals.saving} format={money} color="#7ee8fa" />
          </div>
          <Lanes rows={model.rows} />
          <div className="grid">
            <section className="glass panel wide"><h2>How risk grows with delay</h2><RiskCurve curve={model.curve} delay={delay} /></section>
            <section className="glass panel"><h2>What to do</h2><ActionDonut rows={model.rows} /></section>
            <section className="glass panel"><h2>Risk by supplier</h2><SupplierBars rows={model.rows} /></section>
            <section className="glass panel wide"><h2>Most urgent: stock against lead time</h2><CoverBars rows={model.rows} /></section>
          </div>
          <Actions rows={model.rows} />
        </>
      )}
      <footer>Assumes an order placed today and no other stock in transit. A scenario tool, not a prediction.</footer>
    </main>
  )
}
