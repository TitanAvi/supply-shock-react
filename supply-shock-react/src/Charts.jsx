import { Area, AreaChart, CartesianGrid, ComposedChart, Line, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export const LIME = '#d9f227'
export const COLORS = { 'Air freight': LIME, 'Find local supplier': '#ff8a7a', 'Top up safety stock': '#ffc45c', 'No action': '#b9c0b4' }
export const money = (v) => `₹${Math.round(v).toLocaleString('en-IN')}`
const short = (v) => (v >= 1e5 ? `₹${(v / 1e5).toFixed(1)}L` : v >= 1e3 ? `₹${Math.round(v / 1e3)}k` : `₹${v}`)

const tick = { fill: 'rgba(255,255,255,.55)', fontSize: 11 }
const tip = {
  contentStyle: { background: '#f6f7f1', border: 0, borderRadius: 12, fontSize: 12, color: '#15170f' },
  itemStyle: { color: '#15170f' }, labelStyle: { color: '#15170f', fontWeight: 600 },
}

export function RiskCurve({ curve, delay }) {
  const now = curve[delay]
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={curve} margin={{ top: 14, right: 10, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="risk" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={LIME} stopOpacity={0.45} />
            <stop offset="1" stopColor={LIME} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="rgba(255,255,255,.08)" />
        <XAxis dataKey="delay" type="number" domain={[0, 45]} ticks={[0, 15, 30, 45]} tick={tick} tickLine={false} axisLine={false} unit="d" />
        <YAxis tickFormatter={short} tick={tick} tickLine={false} axisLine={false} width={50} />
        <Tooltip {...tip} formatter={(v) => [money(v), 'Profit at risk']} labelFormatter={(d) => `${d} days delay`} />
        <Area dataKey="risk" stroke={LIME} strokeWidth={2.5} fill="url(#risk)" />
        <ReferenceDot x={delay} y={now.risk} r={6} fill="#fff" stroke={LIME} strokeWidth={3} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

// the hatched band is the gap between stock running out and the order arriving
export function GapChart({ rows }) {
  const data = rows.filter((r) => Number.isFinite(r.cover)).slice(0, 12).map((r) => ({
    name: r.name, cover: +r.cover.toFixed(1), lead: r.newLead,
    gap: [+Math.min(r.cover, r.newLead).toFixed(1), r.newLead],
  }))
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
        <defs>
          <pattern id="hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="4" height="9" fill={LIME} />
          </pattern>
        </defs>
        <CartesianGrid stroke="rgba(255,255,255,.08)" />
        <XAxis dataKey="name" tick={tick} tickLine={false} axisLine={false} interval="preserveStartEnd" />
        <YAxis tick={tick} tickLine={false} axisLine={false} width={34} unit="d" />
        <Tooltip {...tip} formatter={(v, n) => (Array.isArray(v) ? [`${(v[1] - v[0]).toFixed(1)} days`, 'No stock'] : [`${v} days`, n])} />
        <Area dataKey="gap" name="No stock" stroke="none" fill="url(#hatch)" />
        <Line dataKey="lead" name="Order arrives" stroke="#fff" strokeWidth={1.5} dot={{ r: 3, fill: '#fff' }} />
        <Line dataKey="cover" name="Stock lasts" stroke={LIME} strokeWidth={2} dot={{ r: 3, fill: LIME }} />
      </ComposedChart>
    </ResponsiveContainer>
  )
}

const SHADES = ['#d9f227', '#8fbf4d', '#5fb8a8', '#a78bda', '#d99a5b', '#c9cfc3']

// radial chart: each wedge's area follows that supplier's share of the risk
export function Rose({ rows }) {
  const sums = {}
  rows.forEach((r) => { sums[r.supplier] = (sums[r.supplier] || 0) + r.risk })
  const data = Object.entries(sums).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 6)
  if (!data.length) return <p className="empty">No profit at risk in this scenario.</p>
  const total = Object.values(sums).reduce((a, b) => a + b, 0)
  const step = (Math.PI * 2) / data.length
  const point = (a, r) => `${100 + r * Math.sin(a)} ${100 - r * Math.cos(a)}`
  return (
    <div className="rose">
      <svg viewBox="0 0 200 200" role="img" aria-label={`Largest share of risk: ${data[0][0]}`}>
        {[30, 60, 90].map((r) => <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="rgba(255,255,255,.14)" />)}
        {data.map(([name, v], i) => {
          const r = 24 + 68 * Math.sqrt(v / data[0][1])
          const from = i * step
          const to = from + Math.min(step, Math.PI * 2 - 0.001)
          return (
            <path key={name} d={`M100 100 L${point(from, r)} A${r} ${r} 0 ${to - from > Math.PI ? 1 : 0} 1 ${point(to, r)} Z`}
              fill={SHADES[i]} fillOpacity=".55" stroke={SHADES[i]} strokeWidth="1.5">
              <title>{`${name}: ${money(v)}`}</title>
            </path>
          )
        })}
      </svg>
      <ul>
        {data.map(([name, v], i) => (
          <li key={name}><i style={{ background: SHADES[i] }} /><span>{name}</span><b>{Math.round((v / total) * 100)}%</b></li>
        ))}
      </ul>
    </div>
  )
}
