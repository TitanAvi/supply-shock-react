import { useEffect, useMemo, useState } from 'react'
import { assessAll, summarise } from './risk.js'
import { REQUIRED, downloadCsv, loadSample, parseCsv } from './data.js'
import { useTween } from './useTween.js'
import { COLORS, GapChart, RiskCurve, Rose, money } from './Charts.jsx'

const ICONS = {
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
  chart: 'M5 20V10M12 20V4M19 20v-7',
  lane: 'M3 7h11v9H3zM14 10h4l3 3v3h-7zM7 19a1.5 1.5 0 1 0 0-.1M17 19a1.5 1.5 0 1 0 0-.1',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.1M4 12h.1M4 18h.1',
  up: 'M12 16V5m0 0-5 5m5-5 5 5M5 20h14',
}
const Icon = ({ name }) => (
  <span className="icon" aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[name]} /></svg>
  </span>
)

const NAV = [['top', 'home', 'Dashboard'], ['analytics', 'chart', 'Analytics'], ['lanes', 'lane', 'Supply lanes'], ['actions', 'list', 'Action list']]
const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })

function Money({ value }) {
  return money(useTween(value))
}

function Lanes({ rows }) {
  const lanes = Object.values(rows.reduce((all, r) => {
    const lane = (all[r.route] ||= { name: r.route, mode: r.mode, lead: 0, risk: 0, short: 0 })
    lane.lead = Math.max(lane.lead, r.newLead)
    lane.risk += r.risk
    lane.short += r.daysShort > 0 ? 1 : 0
    return all
  }, {}))
  return lanes.map((l) => (
    <div className="lane" key={l.name}>
      <div><b>{l.name}</b><small>up to {l.lead} days</small></div>
      <div className="track" aria-hidden="true">
        <span className="ship" style={{ animationDuration: `${Math.max(3, l.lead / 4)}s` }} />
      </div>
      <div className="right"><b>{money(l.risk)}</b><small>{l.short} items run out</small></div>
    </div>
  ))
}

function Actions({ rows, query }) {
  const [filter, setFilter] = useState('Needs action')
  const view = rows.filter((r) =>
    (filter === 'All' || (filter === 'Needs action' ? r.action !== 'No action' : r.action === filter)) &&
    `${r.name} ${r.supplier}`.toLowerCase().includes(query.toLowerCase()))
  return (
    <section className="glass card" id="actions">
      <div className="head">
        <h2>Action list</h2>
        <div className="tabs">
          {['Needs action', 'All', ...Object.keys(COLORS).slice(0, 3)].map((f) => (
            <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>
          ))}
        </div>
        <button className="soft" onClick={() => downloadCsv(view)}>Download CSV</button>
      </div>
      <div className="scroll">
        <table>
          <thead><tr><th>Product</th><th>Supplier</th><th>Days of stock</th><th>Days short</th><th>Profit at risk</th><th>Action</th><th>Saves</th></tr></thead>
          <tbody>
            {view.map((r) => (
              <tr key={r.id}>
                <td><b>{r.name}</b></td>
                <td>{r.supplier}</td>
                <td>{Number.isFinite(r.cover) ? r.cover.toFixed(0) : 'No sales'}</td>
                <td>{r.daysShort.toFixed(1)}</td>
                <td>{money(r.risk)}</td>
                <td><span className="pill"><i style={{ background: COLORS[r.action] }} />{r.action}{r.units ? `, ${r.units} units` : ''}</span></td>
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
  const [query, setQuery] = useState('')
  const [page, setPage] = useState('top')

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
  const rows = model?.rows

  return (
    <div className="shell" id="top">
      <aside className="glass side">
        <div className="brand"><span className="logo" />ShockTower</div>
        <nav>
          {NAV.map(([id, icon, label]) => (
            <button key={id} className="nav" aria-current={page === id ? 'page' : undefined} onClick={() => { setPage(id); go(id) }}>
              <Icon name={icon} />{label}
            </button>
          ))}
        </nav>
        <p className="group">Your data</p>
        <label className="nav file"><Icon name="up" />Upload CSVs<input type="file" accept=".csv" multiple onChange={upload} /></label>
        {count > 0 && <button className="nav" onClick={reset}><Icon name="home" />Use sample</button>}
        <p className="hint">Select products, suppliers, routes and sales together.</p>
      </aside>

      <main>
        <header>
          <form className="glass search" onSubmit={(e) => { e.preventDefault(); go('actions') }}>
            <input type="search" placeholder="Search product or supplier" aria-label="Search product or supplier" value={query} onChange={(e) => setQuery(e.target.value)} />
          </form>
          <div className="glass chip"><span className="dot" />{count === 4 ? 'Your files' : 'Simulated sample data'}</div>
        </header>
        <h1 className="sr">Supply shock control tower</h1>

        {count > 0 && count < 4 && <p className="glass notice">Still needed: {waiting.map((n) => `${n}.csv`).join(', ')}</p>}
        {(error || model?.failed) && <p className="glass notice bad" role="alert">{error || model.failed}</p>}

        {rows && (
          <>
            <div className="row first">
              <section className="glass card">
                <h2>Profit at risk</h2>
                <strong className="big"><Money value={model.totals.risk} /></strong>
                <div className="mini">
                  <div><b>{model.totals.short} of {rows.length}</b><small>items run out</small></div>
                  <div className="lit"><b><Money value={model.totals.saving} /></b><small>air freight saves</small></div>
                </div>
              </section>
              <section className="glass card">
                <h2>Risk as delay grows</h2>
                <div className="chart small"><RiskCurve curve={model.curve} delay={delay} /></div>
              </section>
              <section className="glass card">
                <div className="head"><h2>Scenario</h2><span className="tag">Sea routes</span></div>
                <label htmlFor="delay" className="delay"><strong>{delay}</strong> days delayed</label>
                <input id="delay" type="range" min="0" max="45" value={delay} style={{ '--p': `${(delay / 45) * 100}%` }} onChange={(e) => setDelay(Number(e.target.value))} />
                <div className="tabs full">
                  {[0, 7, 15, 30, 45].map((d) => <button key={d} aria-pressed={delay === d} onClick={() => setDelay(d)}>{d}d</button>)}
                </div>
              </section>
            </div>

            <div className="row second" id="analytics">
              <section className="glass card">
                <div className="head">
                  <h2>Stock against arrival</h2>
                  <span className="key"><i style={{ background: '#d9f227' }} />Stock lasts</span>
                  <span className="key"><i style={{ background: '#fff' }} />Order arrives</span>
                </div>
                <div className="chart"><GapChart rows={rows} /></div>
              </section>
              <section className="glass card"><h2>Risk share by supplier</h2><Rose rows={rows} /></section>
            </div>

            <section className="glass card" id="lanes"><h2>Supply lanes</h2><Lanes rows={rows} /></section>
            <Actions rows={rows} query={query} />
          </>
        )}
        <footer>Assumes an order placed today and no other stock in transit. A scenario tool, not a prediction.</footer>
      </main>
    </div>
  )
}
