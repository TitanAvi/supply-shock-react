import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export const COLORS = { 'Air freight': '#64d2ff', 'Find local supplier': '#ff6961', 'Top up safety stock': '#ffb340', 'No action': '#4ade80' }
export const money = (v) => `₹${Math.round(v).toLocaleString('en-IN')}`
const short = (v) => (v >= 1e5 ? `₹${(v / 1e5).toFixed(1)}L` : v >= 1e3 ? `₹${Math.round(v / 1e3)}k` : `₹${v}`)

const tick = { fill: 'rgba(255,255,255,.65)', fontSize: 12 }
const tip = {
  contentStyle: { background: 'rgba(20,28,60,.92)', border: '1px solid rgba(255,255,255,.2)', borderRadius: 14, color: '#fff' },
  itemStyle: { color: '#fff' }, labelStyle: { color: '#fff' }, cursor: { fill: 'rgba(255,255,255,.07)' },
}

export function RiskCurve({ curve, delay }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={curve} margin={{ top: 18, right: 12, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="risk" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ff9f0a" stopOpacity={0.6} />
            <stop offset="1" stopColor="#ff9f0a" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="rgba(255,255,255,.1)" vertical={false} />
        <XAxis dataKey="delay" type="number" domain={[0, 45]} ticks={[0, 15, 30, 45]} tick={tick} tickLine={false} axisLine={false} unit="d" />
        <YAxis tickFormatter={short} tick={tick} tickLine={false} axisLine={false} width={58} />
        <Tooltip {...tip} formatter={(v, n) => [money(v), n]} labelFormatter={(d) => `${d} days delay`} />
        <Area dataKey="risk" name="Profit at risk" stroke="#ffb340" strokeWidth={3} fill="url(#risk)" />
        <Area dataKey="saving" name="Air freight saves" stroke="#64d2ff" strokeWidth={2} fill="none" />
        <ReferenceLine x={delay} stroke="#fff" strokeDasharray="4 4" />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function ActionDonut({ rows }) {
  const data = Object.keys(COLORS).map((name) => ({ name, value: rows.filter((r) => r.action === name).length }))
  return (
    <div className="donut">
      <ResponsiveContainer width="100%" height={190}>
        <PieChart>
          <Pie data={data.filter((d) => d.value)} dataKey="value" innerRadius={62} outerRadius={88} paddingAngle={3} cornerRadius={6} stroke="none">
            {data.filter((d) => d.value).map((d) => <Cell key={d.name} fill={COLORS[d.name]} />)}
          </Pie>
          <Tooltip {...tip} />
        </PieChart>
      </ResponsiveContainer>
      <ul>
        {data.map((d) => <li key={d.name}><i style={{ background: COLORS[d.name] }} />{d.name}<b>{d.value}</b></li>)}
      </ul>
    </div>
  )
}

export function SupplierBars({ rows }) {
  const sums = {}
  rows.forEach((r) => { sums[r.supplier] = (sums[r.supplier] || 0) + r.risk })
  const data = Object.entries(sums).map(([name, risk]) => ({ name, risk })).sort((a, b) => b.risk - a.risk).slice(0, 8)
  return (
    <ResponsiveContainer width="100%" height={270}>
      <BarChart data={data} layout="vertical" margin={{ right: 16 }}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="name" tick={tick} width={120} tickLine={false} axisLine={false} />
        <Tooltip {...tip} formatter={(v) => [money(v), 'Profit at risk']} />
        <Bar dataKey="risk" fill="#bf8cff" radius={10} barSize={16} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function CoverBars({ rows }) {
  const data = rows.filter((r) => Number.isFinite(r.cover)).slice(0, 8).map((r) => ({ name: r.name, 'Days of stock': +r.cover.toFixed(1), 'New lead time': r.newLead }))
  return (
    <ResponsiveContainer width="100%" height={270}>
      <BarChart data={data} barGap={3}>
        <CartesianGrid stroke="rgba(255,255,255,.1)" vertical={false} />
        <XAxis dataKey="name" tick={{ ...tick, fontSize: 11 }} interval={0} angle={-30} textAnchor="end" height={62} tickLine={false} axisLine={false} />
        <YAxis tick={tick} width={32} tickLine={false} axisLine={false} />
        <Tooltip {...tip} />
        <Bar dataKey="Days of stock" fill="#64d2ff" radius={[6, 6, 0, 0]} />
        <Bar dataKey="New lead time" fill="rgba(255,255,255,.35)" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
